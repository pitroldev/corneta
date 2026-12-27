//! One local encoder per identical effective configuration, independent network
//! egresses. ABR can leave/rejoin the baseline rendition without affecting peers.
use crate::engine::{EncoderLine, EncoderLog, PauseView, SceneSlots};
use crate::{config::AppConfig, engine, AppState};
use std::collections::HashMap;
use std::sync::{
    atomic::{AtomicBool, AtomicUsize, Ordering},
    Arc,
};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager};
use tauri_plugin_shell::{process::CommandEvent, ShellExt};
use tokio::sync::{broadcast, watch};

const PROGRESS_TIMEOUT: Duration = Duration::from_secs(8);
const HEALTHY_RUN: Duration = Duration::from_secs(30);
/// MediaMTX lists a path only after two seconds of timestamps. Moving everything behind the first
/// packet of each track that far ahead lists it at once, before anybody can read the gap.
const LIST_AT_ONCE: &str = "setts=pts=PTS+gt(N\\,0)*2/TB:dts=DTS+gt(N\\,0)*2/TB";
/// Destinations get video from the next keyframe on, so the ones arriving at the start find it soon.
const EARLY_KEYFRAMES: &str =
    "expr:if(isnan(prev_forced_t),1,lt(n_forced,6)*gte(t,prev_forced_t+0.5))";

/// Logs arriving is not proof of progress: a stuck encoder can keep printing
/// the same frame count. Only strictly advancing, finite counters renew its lease.
struct ProgressWatchdog {
    frames: f64,
    last_advance: Instant,
    healthy_since: Option<Instant>,
}

impl ProgressWatchdog {
    fn new(now: Instant) -> Self {
        Self {
            frames: 0.0,
            last_advance: now,
            healthy_since: None,
        }
    }

    fn observe(&mut self, line: &str, now: Instant) -> bool {
        let Some(frames) = crate::engine_policy::parse_kv(line, "frame=") else {
            return false;
        };
        if !frames.is_finite() || frames <= self.frames {
            return false;
        }
        if self.timed_out(now) {
            self.healthy_since = None;
        }
        self.healthy_since.get_or_insert(now);
        self.frames = frames;
        self.last_advance = now;
        true
    }

    /// The second frame carries the timestamps that make MediaMTX list the path. This covers a
    /// missed announcement, up to half a second later.
    fn listed(&self) -> bool {
        self.frames >= 2.0
    }

    fn timed_out(&self, now: Instant) -> bool {
        now.saturating_duration_since(self.last_advance) >= PROGRESS_TIMEOUT
    }

    fn healthy_run(&self) -> bool {
        self.healthy_since
            .is_some_and(|since| self.last_advance.saturating_duration_since(since) >= HEALTHY_RUN)
    }
}

fn record_failure(failures: &mut u8, progress: &ProgressWatchdog) -> bool {
    // Process uptime includes time spent hung. Reset retries only after actual
    // sustained progress, so repeated hangs still reach independent conversion.
    if progress.healthy_run() {
        *failures = 0;
    }
    *failures = failures.saturating_add(1);
    *failures >= 3
}

pub(crate) struct Plan {
    pub targets: Vec<String>,
    pub url: String,
    pub is_vertical: bool,
    args: Vec<String>,
    scenes: Option<SceneSlots>,
}

/// What two destinations must have in common to share an encoder.
type Encoding = (bool, Vec<String>, Option<SceneSlots>);

pub(crate) fn plan(
    config: &AppConfig,
    primary_source: &str,
    vertical_source: &str,
    codec: Option<&str>,
    pause: Option<&PauseView>,
) -> Vec<Plan> {
    let mut groups: HashMap<Encoding, Vec<String>> = HashMap::new();
    let mut encoding_config = config.clone();
    encoding_config.mode = "per-platform".into();
    for target in config.targets.iter().filter(|target| {
        target.enabled
            && (config.settings.loudness_normalize
                || engine::effective_action(&config.mode, target) == "transcode")
    }) {
        encoding_config.mode = if engine::effective_action(&config.mode, target) == "copy" {
            "passthrough"
        } else {
            "per-platform"
        }
        .into();
        let mut local = target.clone();
        local.encoding.preset = Some(engine::effective_preset(target));
        local.platform_id = "rendition".into();
        local.ingest_url = "rtmp://127.0.0.1/placeholder".into();
        let is_vertical = target.encoding.source_feed == crate::config::InputFeed::Vertical;
        let source = if is_vertical {
            vertical_source
        } else {
            primary_source
        };
        let mut args = engine::ffmpeg_args_for_target(
            &encoding_config,
            &local,
            "",
            None,
            source,
            codec,
            pause,
        );
        args.pop(); // Destination URL is transport, not an encoding parameter.
                    // The same crops may belong to different scenes.
        let scenes = args
            .iter()
            .any(|arg| arg == "-vf")
            .then(|| SceneSlots::of(&local, pause))
            .flatten();
        groups
            .entry((is_vertical, args, scenes))
            .or_default()
            .push(target.id.clone());
    }
    let mut groups: Vec<_> = groups
        .into_iter()
        .filter(|(_, targets)| targets.len() > 1)
        .collect();
    groups.sort_by(|left, right| left.1[0].cmp(&right.1[0]));
    groups
        .into_iter()
        .enumerate()
        .map(|(index, ((is_vertical, mut args, scenes), targets))| {
            let url = format!("{}_rendition_{index}", engine::program_url(config));
            args.extend(["-bsf:v", LIST_AT_ONCE, "-bsf:a", LIST_AT_ONCE].map(String::from));
            if matches!(
                crate::engine_policy::video_codec(&args),
                Some("h264_nvenc" | "libx264")
            ) {
                args.extend(["-force_key_frames", EARLY_KEYFRAMES].map(String::from));
            }
            args.push(url.clone());
            Plan {
                targets,
                url,
                is_vertical,
                args,
                scenes,
            }
        })
        .collect()
}

fn is_path_of(url: &str, path: &str) -> bool {
    url.strip_suffix(path)
        .is_some_and(|host| host.ends_with('/'))
}

#[derive(Clone)]
pub(crate) struct Rendition {
    pub url: String,
    pub ready: Arc<AtomicBool>,
    pub failed: Arc<AtomicBool>,
    pub changed: Arc<tokio::sync::Notify>,
    demand_ready: Arc<tokio::sync::Notify>,
    demand: Arc<AtomicUsize>,
}

pub(crate) struct Lease(Arc<AtomicUsize>);
impl Drop for Lease {
    fn drop(&mut self) {
        self.0.fetch_sub(1, Ordering::Relaxed);
    }
}
impl Rendition {
    pub fn acquire(&self) -> Lease {
        if self.demand.fetch_add(1, Ordering::Relaxed) == 0 {
            self.demand_ready.notify_one();
        }
        Lease(self.demand.clone())
    }

    fn mark_ready(&self) {
        if !self.ready.swap(true, Ordering::Release) {
            self.changed.notify_waiters();
        }
    }
}

/// What the shared encoders of one live follow; arrays hold the primary and the vertical input.
pub(crate) struct Inputs<'a> {
    pub running: &'a Arc<AtomicBool>,
    pub signals: [&'a Arc<AtomicBool>; 2],
    pub sources: &'a [crate::gpu_pipeline::SourceCache; 2],
    pub feeds: &'a watch::Receiver<[crate::engine_policy::Feed; 2]>,
    /// Paths as MediaMTX starts to list them.
    pub published: &'a broadcast::Sender<String>,
}

pub(crate) fn start(
    app: &AppHandle,
    plans: Vec<Plan>,
    inputs: &Inputs,
    group: &'static str,
) -> HashMap<String, Rendition> {
    let mut targets = HashMap::new();
    let generation = app.state::<AppState>().engine.lock().unwrap().start_gen;
    for (index, mut plan) in plans.into_iter().enumerate() {
        plan.url = format!("{}_{group}_{generation}", plan.url);
        if let Some(output) = plan.args.last_mut() {
            *output = plan.url.clone();
        }
        let rendition = Rendition {
            url: plan.url,
            ready: Arc::new(AtomicBool::new(false)),
            failed: Arc::new(AtomicBool::new(false)),
            changed: Default::default(),
            demand_ready: Default::default(),
            demand: Arc::new(AtomicUsize::new(0)),
        };
        for target in plan.targets {
            targets.insert(target, rendition.clone());
        }
        let app = app.clone();
        let input = usize::from(plan.is_vertical);
        let running = inputs.running.clone();
        let cache = inputs.sources[input].clone();
        let signal = inputs.signals[input].clone();
        let feeds = inputs.feeds.clone();
        let published = inputs.published.clone();
        tauri::async_runtime::spawn(async move {
            let id = format!("__rendition_{group}_{generation}_{index}");
            let mut failures = 0;
            let mut gpu_pipeline = crate::gpu_pipeline::enabled();
            while running.load(Ordering::Relaxed) && !rendition.failed.load(Ordering::Relaxed) {
                if !signal.load(Ordering::Relaxed) || rendition.demand.load(Ordering::Relaxed) == 0
                {
                    tokio::select! { _=rendition.demand_ready.notified()=>{}, _=tokio::time::sleep(Duration::from_millis(700))=>{} }
                    continue;
                }
                let accelerated = if gpu_pipeline {
                    crate::gpu_pipeline::candidate_for_live(&cache, &app, &plan.args, &running)
                        .await
                } else {
                    None
                };
                if !running.load(Ordering::Relaxed)
                    || !signal.load(Ordering::Relaxed)
                    || rendition.demand.load(Ordering::Relaxed) == 0
                {
                    continue;
                }
                let used_gpu_pipeline = accelerated.is_some();
                let mut args = accelerated.unwrap_or_else(|| plan.args.clone());
                engine::shorten_conversion_probe(&mut args, feeds.borrow()[input].codec);
                let mut scene_log = None;
                let mut slot = 0;
                if let Some(scenes) = &plan.scenes {
                    slot = app
                        .state::<AppState>()
                        .engine
                        .lock()
                        .unwrap()
                        .scene_crops
                        .slot(scenes);
                    engine::accept_scene_changes(&mut args, slot);
                    scene_log = Some(EncoderLog::default());
                }
                let mut published = published.subscribe();
                let spawned = app
                    .shell()
                    .sidecar(crate::media_tools::FFMPEG)
                    .and_then(|command| command.args(args).spawn());
                let Ok((mut events, child)) = spawned else {
                    rendition.failed.store(true, Ordering::Release);
                    rendition.changed.notify_waiters();
                    break;
                };
                crate::job::adopt_live_pid(child.pid());
                {
                    let state = app.state::<AppState>();
                    let mut engine = state.engine.lock().unwrap();
                    engine.ffmpegs.insert(id.clone(), child);
                    if let Some(scenes) = &plan.scenes {
                        engine.scene_crops.add(id.clone(), scenes.clone(), slot);
                    }
                }
                let mut progress = ProgressWatchdog::new(Instant::now());
                let mut idle_since = None;
                let mut expected_stop = false;
                let mut watchdog = tokio::time::interval(Duration::from_millis(100));
                loop {
                    tokio::select! {
                        event = events.recv() => match event {
                            Some(CommandEvent::Stdout(bytes) | CommandEvent::Stderr(bytes)) => {
                                let line = String::from_utf8_lossy(&bytes);
                                match scene_log.as_mut().map(|log| log.read(&line, Instant::now())) {
                                    Some(EncoderLine::Start(ms)) => crate::scene_crops::encoder_started(&app, &id, ms),
                                    Some(EncoderLine::Rebuilt) => crate::scene_crops::encoder_rebuilt(&app, &id),
                                    _ => {}
                                }
                                if progress.observe(&line, Instant::now()) && progress.listed() {
                                    rendition.mark_ready();
                                }
                            }
                            Some(CommandEvent::Terminated(_)) | None => break,
                            _ => {}
                        },
                        Ok(path) = published.recv() => {
                            if is_path_of(&rendition.url, &path) { rendition.mark_ready(); }
                        }
                        _ = watchdog.tick() => {
                            if !running.load(Ordering::Relaxed) || !signal.load(Ordering::Relaxed) { expected_stop = true; break; }
                            if rendition.demand.load(Ordering::Relaxed) == 0 {
                                if idle_since.get_or_insert_with(Instant::now).elapsed() >= Duration::from_secs(2) { expected_stop = true; break; }
                            } else { idle_since = None; }
                            if progress.timed_out(Instant::now()) {
                                log::warn!("shared encoder made no progress for 8s; restarting conversion");
                                break;
                            }
                        }
                    }
                }
                rendition.ready.store(false, Ordering::Relaxed);
                let child = {
                    let state = app.state::<AppState>();
                    let mut engine = state.engine.lock().unwrap();
                    engine.scene_crops.remove(&id);
                    engine.ffmpegs.remove(&id)
                };
                if let Some(child) = child {
                    let _ = tauri::async_runtime::spawn_blocking(move || {
                        crate::commands::kill_sidecar(child)
                    })
                    .await;
                }
                if !expected_stop {
                    if used_gpu_pipeline && !progress.healthy_run() {
                        gpu_pipeline = false;
                        log::info!("shared GPU pipeline exited before a healthy run; retrying on standard decode");
                        continue;
                    }
                    if record_failure(&mut failures, &progress) {
                        rendition.failed.store(true, Ordering::Release);
                        rendition.changed.notify_waiters();
                        log::warn!("shared encoder unavailable; destinations reverting to independent conversion");
                    }
                    tokio::time::sleep(Duration::from_secs(1)).await;
                }
            }
        });
    }
    targets
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn watchdog_bounds_both_startup_and_a_stall_after_readiness() {
        let start = Instant::now();
        let mut progress = ProgressWatchdog::new(start);
        assert!(!progress.timed_out(start + PROGRESS_TIMEOUT - Duration::from_millis(1)));
        assert!(progress.timed_out(start + PROGRESS_TIMEOUT));
        assert!(progress.observe("frame=   1 fps=0.0", start + Duration::from_secs(1)));
        assert!(!progress.listed(), "one frame carries no gap to list");
        assert!(!progress.timed_out(start + PROGRESS_TIMEOUT));
        assert!(progress.timed_out(start + PROGRESS_TIMEOUT + Duration::from_secs(1)));
    }

    #[test]
    fn repeated_invalid_and_regressing_counters_do_not_mask_a_hang() {
        let start = Instant::now();
        let mut progress = ProgressWatchdog::new(start);
        assert!(progress.observe("frame=30 fps=30.0", start));
        for line in [
            "frame=30 fps=30.0",
            "frame=29 fps=30.0",
            "frame=0",
            "frame=-1",
            "frame=NaN",
            "frame=inf",
            "frame=N/A",
            "warning: still running",
        ] {
            assert!(
                !progress.observe(line, start + Duration::from_secs(7)),
                "{line}"
            );
        }
        assert!(progress.timed_out(start + PROGRESS_TIMEOUT));
    }

    #[test]
    fn advancing_video_renews_the_deadline_and_a_restart_resets_it() {
        let start = Instant::now();
        let mut progress = ProgressWatchdog::new(start);
        for second in 1..=60 {
            let now = start + Duration::from_secs(second);
            assert!(progress.observe(&format!("frame={}", second * 30), now));
            assert!(progress.listed());
            assert!(!progress.timed_out(now));
        }
        assert!(progress.healthy_run());
        let restart = start + Duration::from_secs(70);
        let mut progress = ProgressWatchdog::new(restart);
        assert!(!progress.healthy_run());
        assert!(progress.observe("frame=1", restart));
        assert!(progress.timed_out(restart + PROGRESS_TIMEOUT));
    }

    #[test]
    fn repeated_hangs_reach_fallback_even_if_the_process_lived_for_minutes() {
        let start = Instant::now();
        let mut failures = 0;
        for attempt in 1..=3 {
            let mut progress = ProgressWatchdog::new(start);
            progress.observe("frame=1", start + Duration::from_secs(1));
            assert!(progress.timed_out(start + Duration::from_secs(120)));
            assert_eq!(record_failure(&mut failures, &progress), attempt == 3);
        }
    }

    #[test]
    fn only_sustained_progress_resets_the_failure_budget() {
        let start = Instant::now();
        let mut progress = ProgressWatchdog::new(start);
        let mut failures = 2;
        for second in 0..=30 {
            progress.observe(
                &format!("frame={}", second + 1),
                start + Duration::from_secs(second),
            );
        }
        assert!(!record_failure(&mut failures, &progress));
        assert_eq!(failures, 1);
        progress.observe("frame=100", start + Duration::from_secs(60));
        assert!(
            !progress.healthy_run(),
            "a long gap must break the healthy streak"
        );
    }

    #[test]
    fn demand_leases_are_independent_and_release_on_every_exit() {
        let rendition = Rendition {
            url: "local".into(),
            ready: Arc::new(AtomicBool::new(true)),
            failed: Arc::new(AtomicBool::new(false)),
            changed: Default::default(),
            demand_ready: Default::default(),
            demand: Arc::new(AtomicUsize::new(0)),
        };
        let a = rendition.acquire();
        let b = rendition.acquire();
        drop(a);
        assert_eq!(rendition.demand.load(Ordering::Relaxed), 1);
        assert!(rendition.ready.load(Ordering::Relaxed));
        drop(b);
        assert_eq!(rendition.demand.load(Ordering::Relaxed), 0);
    }

    #[test]
    fn a_published_path_belongs_only_to_its_own_rendition() {
        let url = "rtmp://127.0.0.1:1935/live/obs_program_rendition_1_base_7";
        assert!(is_path_of(url, "live/obs_program_rendition_1_base_7"));
        for other in [
            "live/obs_program_rendition_1_base_70",
            "live/obs_program_rendition_1_switch_7",
            "live/obs_program",
            "e/obs_program_rendition_1_base_7",
        ] {
            assert!(!is_path_of(url, other), "{other}");
        }
    }

    fn converted(id: &str) -> crate::config::Target {
        use crate::config::{InputFeed, Target, TargetEncoding, VideoPreset};
        Target {
            id: id.into(),
            platform_id: "twitch".into(),
            name: id.into(),
            enabled: true,
            protocol: "rtmp".into(),
            ingest_url: "rtmp://127.0.0.1/unused".into(),
            has_key: true,
            encoding: TargetEncoding {
                action: "transcode".into(),
                encoder: "auto".into(),
                preset: Some(VideoPreset {
                    width: 320,
                    height: 180,
                    fps: 30,
                    video_bitrate_kbps: 800,
                    audio_bitrate_kbps: 160,
                    keyframe_sec: 2,
                }),
                hybrid_override: None,
                reframe: None,
                scene_reframes: Vec::new(),
                source_feed: InputFeed::Primary,
            },
        }
    }

    #[test]
    fn shared_encoders_are_listed_at_once_and_start_with_close_keyframes() {
        let config = AppConfig {
            mode: "per-platform".into(),
            targets: vec![converted("a"), converted("b")],
            ..AppConfig::default()
        };
        // Quick Sync and AMF were not measured with forced keyframes.
        for (codec, early_keyframes) in [
            (Some("h264_nvenc"), true),
            (None, true),
            (Some("h264_qsv"), false),
            (Some("h264_amf"), false),
        ] {
            let plans = plan(&config, "source", "vertical", codec, None);
            let args = &plans[0].args;
            let value = |flag: &str| {
                let at = args.iter().position(|arg| arg == flag)?;
                args.get(at + 1).map(String::as_str)
            };
            assert_eq!(value("-bsf:v"), Some(LIST_AT_ONCE));
            assert_eq!(value("-bsf:a"), Some(LIST_AT_ONCE));
            assert_eq!(
                value("-force_key_frames"),
                early_keyframes.then_some(EARLY_KEYFRAMES),
                "{codec:?}"
            );
            assert_eq!(args.last(), Some(&plans[0].url));
        }
    }

    #[test]
    fn destinations_share_an_encoder_only_when_each_scene_gets_the_same_crop() {
        let portrait = |id: &str, scene: &str| {
            let mut target = converted(id);
            let preset = target.encoding.preset.as_mut().unwrap();
            (preset.width, preset.height) = (180, 320);
            target.encoding.scene_reframes = vec![serde_json::from_value(serde_json::json!({
                "scene": scene, "x": 0.0, "y": 0.5, "zoom": 1.0,
            }))
            .unwrap()];
            target
        };
        let shared = |second: &str| {
            let config = AppConfig {
                mode: "per-platform".into(),
                targets: vec![portrait("a", "Jogo"), portrait("b", second)],
                ..AppConfig::default()
            };
            plan(&config, "source", "vertical", None, None)
        };
        assert!(
            shared("Papo").is_empty(),
            "the crops are equal, the scenes are not"
        );
        let plans = shared("Jogo");
        assert_eq!(plans.len(), 1);
        assert_eq!(plans[0].scenes.as_ref().unwrap().slot(Some("Jogo")), 1);
    }

    #[test]
    fn a_shared_portrait_has_the_pause_screen_too() {
        let portrait = |id: &str| {
            let mut target = converted(id);
            let preset = target.encoding.preset.as_mut().unwrap();
            (preset.width, preset.height) = (180, 320);
            target
        };
        let config = AppConfig {
            mode: "per-platform".into(),
            targets: vec![portrait("a"), portrait("b"), converted("c"), converted("d")],
            ..AppConfig::default()
        };
        let plans = plan(
            &config,
            "source",
            "vertical",
            None,
            Some(&PauseView::Whole(None)),
        );
        let slots: Vec<_> = plans
            .iter()
            .map(|plan| plan.scenes.as_ref().map(SceneSlots::pause))
            .collect();
        assert_eq!(slots, [Some(1), None], "only the portrait crops the canvas");
    }

    #[test]
    #[cfg(any(windows, target_os = "macos"))]
    fn bundled_ffmpeg_encodes_once_and_egresses_preserve_audio_and_video() {
        use std::process::Command;
        let ffmpeg = crate::tests::bundled_ffmpeg();
        let dir = std::env::temp_dir().join(format!(
            "corneta-rendition-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir(&dir).unwrap();
        let run = |args: &[String]| {
            let mut command = Command::new(&ffmpeg);
            #[cfg(windows)]
            std::os::windows::process::CommandExt::creation_flags(&mut command, 0x0800_0000);
            let result = command.args(args).output().unwrap();
            assert!(
                result.status.success(),
                "FFmpeg integration failed: {}",
                String::from_utf8_lossy(&result.stderr)
            );
            result
        };
        let source = dir.join("source.flv").to_string_lossy().into_owned();
        let encoded = dir.join("encoded.flv").to_string_lossy().into_owned();
        let mut generate: Vec<String> = [
            "-hide_banner",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=size=320x180:rate=30",
            "-f",
            "lavfi",
            "-i",
            "sine=sample_rate=32000",
            "-t",
            "1",
            "-c:v",
            "libx264",
            "-threads",
            "2",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-f",
            "flv",
        ]
        .map(String::from)
        .to_vec();
        generate.push(source.clone());
        run(&generate);
        let first = converted("a");
        let mut config = AppConfig {
            mode: "per-platform".into(),
            targets: vec![first.clone(), converted("b")],
            ..AppConfig::default()
        };
        config.settings.loudness_normalize = true;
        let mut plans = plan(&config, &source, &source, None, None);
        assert_eq!(plans.len(), 1);
        *plans[0].args.last_mut().unwrap() = encoded.clone();
        run(&plans[0].args);
        // Timestamps in milliseconds, and whether each packet is a keyframe.
        let packets = |track: &str| -> Vec<(i64, bool)> {
            let list = run(&[
                "-v", "error", "-i", &encoded, "-map", track, "-c", "copy", "-f", "framecrc", "-",
            ]
            .map(String::from))
            .stdout;
            String::from_utf8(list)
                .unwrap()
                .lines()
                .filter(|line| !line.starts_with('#'))
                .map(|line| {
                    let dts = line.split(',').nth(1).unwrap().trim().parse().unwrap();
                    (dts, !line.contains("F=0x0"))
                })
                .collect()
        };
        for track in ["0:v", "0:a"] {
            let packets = packets(track);
            assert!(
                packets[1].0 - packets[0].0 >= 2_000,
                "MediaMTX would not list {track} at once: {packets:?}"
            );
            assert!(
                packets[1..]
                    .windows(2)
                    .all(|pair| (1..100).contains(&(pair[1].0 - pair[0].0))),
                "{track} has another gap: {packets:?}"
            );
        }
        let keyframes: Vec<i64> = packets("0:v")
            .into_iter()
            .filter_map(|(dts, key)| key.then_some(dts))
            .collect();
        let steps: Vec<i64> = keyframes.windows(2).map(|pair| pair[1] - pair[0]).collect();
        assert_eq!(steps.first(), Some(&2_500), "half a second and the gap");
        assert!(steps[1..].iter().all(|step| *step == 500), "{steps:?}");
        let decoded_hashes = |input: &str, track: &str| {
            run(&[
                "-v", "error", "-i", input, "-map", track, "-f", "framemd5", "-",
            ]
            .map(String::from))
            .stdout
        };
        let video = decoded_hashes(&encoded, "0:v");
        let audio = decoded_hashes(&encoded, "0:a");
        for name in ["first", "reconnected"] {
            let output = dir
                .join(format!("{name}.flv"))
                .to_string_lossy()
                .into_owned();
            let mut args = engine::ffmpeg_args_for_relay(
                &first,
                "",
                &encoded,
                Some(crate::platforms::VideoCodec::H264),
            );
            *args.last_mut().unwrap() = output.clone();
            run(&args);
            assert_eq!(decoded_hashes(&output, "0:v"), video);
            assert_eq!(decoded_hashes(&output, "0:a"), audio);
        }
        // Only files generated in this unique test directory are removed.
        for name in ["source.flv", "encoded.flv", "first.flv", "reconnected.flv"] {
            std::fs::remove_file(dir.join(name)).unwrap();
        }
        std::fs::remove_dir(dir).unwrap();
    }
}
