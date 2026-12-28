use super::hybrid::effective_action;
use crate::config::{AppConfig, InputFeed, Target};
use crate::platforms::provider::{PlatformHealth, PlatformIssue};
use serde::Serialize;
use std::collections::HashMap;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct TargetStatus {
    pub target_id: String,
    pub name: String,
    /// Kept with the status so the live panel lists what is streaming even after config edits.
    pub platform_id: String,
    /// copy | transcode, as this live sends it; a re-encode requested mid-live switches it.
    pub action: String,
    /// The user asked mid-live to re-encode what OBS sent, so platform warnings may lag behind.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub reencoded: bool,
    /// It is the channel of its platform's account, for as long as the live lasts. Another one from
    /// the same platform is a channel Corneta only has the key of.
    pub own_channel: bool,
    /// It sends the separate vertical input, encoded apart from the picture OBS tells about.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub vertical_feed: bool,
    pub state: String, // idle | connecting | live | reconnecting | error | paused | waiting | signal-lost | brb
    pub bitrate_kbps: u32,
    pub fps: u32,
    pub dropped_frames: u32,
    pub uptime_sec: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,
    /// What the platform itself reports about this destination's live, when it can be asked.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub platform: Option<PlatformCheck>,
    /// Set while the destination has no broadcast to send to; trying again opens one.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub broadcast: Option<LostBroadcast>,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct LostBroadcast {
    /// The platform ended it, after it had opened.
    pub ended: bool,
    #[serde(skip)]
    pub reason: String,
}

impl TargetStatus {
    pub fn connecting(mode: &str, target: &Target) -> Self {
        Self {
            target_id: target.id.clone(),
            name: target.name.clone(),
            platform_id: target.platform_id.clone(),
            action: effective_action(mode, target).to_string(),
            reencoded: false,
            own_channel: false,
            vertical_feed: target.encoding.source_feed == InputFeed::Vertical,
            state: "connecting".into(),
            // Do not seed metrics from presets: only measured output may appear healthy.
            bitrate_kbps: 0,
            fps: 0,
            dropped_frames: 0,
            uptime_sec: 0.0,
            message: None,
            platform: None,
            broadcast: None,
        }
    }
}

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum PlatformCheckState {
    Confirmed,
    NotLive,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PlatformCheck {
    pub state: PlatformCheckState,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub health: Option<PlatformHealth>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub issues: Vec<PlatformIssue>,
}

/// How long ago something began, told when the snapshot leaves. A date tells another time once someone
/// sets the clock of the computer; this one does not.
#[derive(Clone, Copy, Debug)]
pub struct Ago(std::time::Instant);

impl Ago {
    pub fn now() -> Self {
        Self(std::time::Instant::now())
    }

    pub fn secs(self) -> f64 {
        self.0.elapsed().as_secs_f64()
    }
}

impl Serialize for Ago {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_u64(self.0.elapsed().as_millis() as u64)
    }
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct EngineSnapshot {
    pub state: String, // stopped | starting | live | error
    pub started_at: Option<u128>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub live_ms: Option<Ago>,
    /// The report of this live.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub session_id: Option<String>,
    /// OBS input can be live even when no destination accepts output.
    pub ingest_live: bool,
    /// Present only when an enabled destination reads from the separate vertical ingest.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub vertical_ingest_live: Option<bool>,
    /// Opaque attempt ID, safe to include in copied diagnostics.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub operation_id: Option<String>,
    /// Set only for a native failure already recorded and redacted.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_id: Option<String>,
    /// Stable code of that failure, so the UI can offer the fix that fits the cause.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_code: Option<String>,
    /// The failure ended a live that was on the air, instead of keeping one from starting.
    pub dropped: bool,
    pub targets: HashMap<String, TargetStatus>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,
    /// CPU and GPU usage are percentages.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cpu: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub gpu: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub memory_pct: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub obs: Option<ObsStats>,
    /// Manual slate activation, independent of input loss.
    pub forced_brb: bool,
    /// When that pause began, in this PC's clock. Absent outside one.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub brb_since: Option<u128>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub brb_ms: Option<Ago>,
    /// The OBS picture has stayed fully black long enough to warn; set only with the opt-in watch.
    pub black_screen: bool,
    /// The OBS picture has not moved long enough to warn; set only with the opt-in watch.
    pub frozen_screen: bool,
    /// OBS has sent no audible sound long enough to warn; set only with the opt-in watch.
    pub silent_audio: bool,
    /// The recorder is writing this live to the disk, whatever the setting says now.
    pub recording: bool,
}

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct ObsStats {
    pub active_fps: f64,
    pub avg_render_ms: f64,
    pub render_skipped: u32,
    pub output_skipped: u32,
    /// Output congestion as a ratio in 0..1.
    pub congestion: f64,
}

impl EngineSnapshot {
    pub fn stopped() -> Self {
        EngineSnapshot {
            state: "stopped".into(),
            started_at: None,
            live_ms: None,
            session_id: None,
            ingest_live: false,
            vertical_ingest_live: None,
            operation_id: None,
            error_id: None,
            error_code: None,
            dropped: false,
            targets: HashMap::new(),
            message: None,
            cpu: None,
            gpu: None,
            memory_pct: None,
            obs: None,
            forced_brb: false,
            brb_since: None,
            brb_ms: None,
            black_screen: false,
            frozen_screen: false,
            silent_audio: false,
            recording: false,
        }
    }

    /// Asking for a pause that is already on keeps the time it began.
    pub fn force_brb(&mut self, on: bool, now: u128) {
        self.brb_since = on.then(|| self.brb_since.unwrap_or(now));
        self.brb_ms = on.then(|| self.brb_ms.unwrap_or_else(Ago::now));
        self.forced_brb = on;
    }

    pub fn starting(config: &AppConfig, started_at: u128) -> Self {
        let mut s = Self::live(config, started_at);
        s.state = "starting".into();
        s
    }

    /// Whether an account already serves another destination of this live.
    pub fn account_in_use(&self, platform_id: &str) -> bool {
        let account = crate::platforms::destination_account(platform_id);
        account.is_some()
            && self.targets.values().any(|other| {
                other.own_channel
                    && crate::platforms::destination_account(&other.platform_id) == account
            })
    }

    /// An account serves the first destination of its platform to come in, until the live ends.
    pub fn take_in(&mut self, mode: &str, target: &Target) {
        let mut status = TargetStatus::connecting(mode, target);
        status.own_channel = crate::platforms::destination_account(&target.platform_id).is_some()
            && !self.account_in_use(&target.platform_id);
        self.targets.insert(target.id.clone(), status);
    }

    pub fn live(config: &AppConfig, started_at: u128) -> Self {
        let mut live = EngineSnapshot {
            state: "live".into(),
            started_at: Some(started_at),
            live_ms: Some(Ago::now()),
            session_id: None,
            ingest_live: false,
            vertical_ingest_live: super::has_vertical_feed(config).then_some(false),
            operation_id: None,
            error_id: None,
            error_code: None,
            dropped: false,
            targets: HashMap::new(),
            message: None,
            cpu: None,
            gpu: None,
            memory_pct: None,
            obs: None,
            forced_brb: false,
            brb_since: None,
            brb_ms: None,
            black_screen: false,
            frozen_screen: false,
            silent_audio: false,
            recording: false,
        };
        for target in crate::platforms::reachable_targets(config) {
            live.take_in(&config.mode, target);
        }
        live
    }
}

#[derive(Clone)]
pub struct RecorderLaunch {
    /// Must match the source read by destinations, whether live or composited.
    pub source: String,
    pub dir: std::path::PathBuf,
    pub session_path: std::path::PathBuf,
    pub id: String,
}

/// What the destinations of one live share, kept so that another can join it. Pairs hold the
/// primary and the vertical input.
#[derive(Clone)]
pub struct LiveOutputs {
    pub generation: u64,
    /// The live's own copy: settings as it started, and every destination it sends to.
    pub config: Arc<AppConfig>,
    pub running: Arc<AtomicBool>,
    pub urls: [String; 2],
    pub signals: [Arc<AtomicBool>; 2],
    pub(crate) sources: [crate::gpu_pipeline::SourceCache; 2],
    pub(crate) feeds: tokio::sync::watch::Receiver<[crate::engine_policy::Feed; 2]>,
    pub slate_on: Arc<AtomicBool>,
    /// The GPU encoder found at the start, which looks for one only when something encodes.
    pub hw_codec: Option<String>,
    /// Whether a destination reads the vertical input.
    pub reads_vertical: Arc<AtomicBool>,
    /// Destinations that copy OBS's signal and are re-encoded when they cannot take its codec.
    pub follow_codec: Arc<Mutex<Vec<(String, String)>>>,
    /// Whether a destination has a crop for some OBS scene.
    pub follow_scenes: Arc<AtomicBool>,
    /// Whether a destination changes its crop when the pause screen comes and goes.
    pub follows_program: Arc<AtomicBool>,
    /// What portrait destinations show during the pause screen. None when it is off.
    pub(crate) pause_view: Option<super::PauseView>,
}

#[derive(Default)]
pub struct EngineRuntime {
    pub ffmpegs: HashMap<String, tauri_plugin_shell::process::CommandChild>,
    pub mediamtx: Option<tauri_plugin_shell::process::CommandChild>,
    /// Claim under the engine mutex before startup work; release on stop/fatal error to prevent double starts.
    pub live: bool,
    /// Set while a rehearsal holds the `live` claim, so a refused start can say why.
    pub rehearsing: bool,
    /// Hold from updater download through restart; startup checks the same engine mutex.
    pub update_in_progress: bool,
    /// Background work can outlive `live`; reserve under the mutex before exposing stopped state.
    pub pending_activity: std::sync::Arc<std::sync::atomic::AtomicUsize>,
    pub running: std::sync::Arc<std::sync::atomic::AtomicBool>,
    pub snapshot: Option<EngineSnapshot>,
    pub started_ms: u128,
    /// Cached to avoid redrawing an unchanged tray icon.
    pub tray_quality: String,
    pub tray_tooltip: String,
    /// Cached to avoid a window-title update on every metric emission.
    pub win_title: String,
    pub session_path: Option<std::path::PathBuf>,
    /// Retry must reuse the original source, not recompute a possibly changed compositor decision.
    pub recorder_launch: Option<RecorderLaunch>,
    /// A true flag prevents the target supervisor from respawning FFmpeg.
    pub paused: HashMap<String, std::sync::Arc<std::sync::atomic::AtomicBool>>,
    pub parking: HashMap<String, std::sync::Arc<Parking>>,
    /// Set by reencode_target: the destination stops copying OBS's signal until the live ends.
    pub reencode: HashMap<String, std::sync::Arc<std::sync::atomic::AtomicBool>>,
    /// Set once the live's destinations are running.
    pub outputs: Option<LiveOutputs>,
    pub scene_crops: crate::scene_crops::SceneCrops,
    /// Available only while the compositor is running.
    pub force_brb: Option<std::sync::Arc<std::sync::atomic::AtomicBool>>,
    /// A small JPEG of the pause screen this live loaded, which a new one does not change.
    pub pause_picture: Option<Vec<u8>>,
    /// Revalidate `live` and this generation after awaits so stopped/superseded setup cannot install children.
    pub start_gen: u64,
    /// Throttle metrics in milliseconds without suppressing state transitions.
    pub last_emit_ms: u128,
    /// Random operation ID; never derive it from target names or IDs.
    pub operation_id: Option<String>,
    /// Stops that came for something else than what runs. Commands run in parallel, so the start
    /// that one of them cancels may still be on its way.
    pub cancelled_starts: std::collections::VecDeque<String>,
    /// Map target IDs to safe platform enums; target IDs must not enter telemetry.
    pub target_platforms: HashMap<String, String>,
    pub telemetry_encoder_kind: String,
    /// Aggregate off the hot path and emit only at session end.
    pub telemetry_reconnect_count: u32,
    /// Request time in Unix ms; unlike started_ms, it is not reset when output first goes live.
    pub telemetry_start_requested_ms: u128,
    /// Reference the existing setup error without capturing the exception twice.
    pub telemetry_last_error_id: Option<String>,
    /// What the error snapshot tells the UI; narrower than the telemetry code for a taken port.
    pub last_error_code: Option<String>,
    /// Bind the last error to its operation so stale diagnostics cannot attach to a new start.
    pub telemetry_last_error_operation_id: Option<String>,
}

/// Holds a destination after a failure only the user can clear, until they ask to try again. The
/// request may come before the supervisor notices the failure, so it waits there to be taken.
#[derive(Default)]
pub struct Parking(std::sync::atomic::AtomicU8);

impl Parking {
    const DRIVING: u8 = 0;
    const PARKED: u8 = 1;
    const RETRY: u8 = 2;

    fn change(&self, from: u8, to: u8) -> bool {
        use std::sync::atomic::Ordering::Relaxed;
        self.0.compare_exchange(from, to, Relaxed, Relaxed).is_ok()
    }

    /// A late error of the connection a retry will replace does not cancel that retry.
    pub fn park(&self) {
        self.change(Self::DRIVING, Self::PARKED);
    }

    pub fn ask_retry(&self) {
        self.change(Self::PARKED, Self::RETRY);
    }

    /// True once for each request.
    pub fn take_retry(&self) -> bool {
        self.change(Self::RETRY, Self::DRIVING)
    }

    pub fn is_parked(&self) -> bool {
        self.0.load(std::sync::atomic::Ordering::Relaxed) == Self::PARKED
    }

    /// The connection in use is over, asked to try again or not.
    pub fn must_stop(&self) -> bool {
        self.0.load(std::sync::atomic::Ordering::Relaxed) != Self::DRIVING
    }
}

/// Keep updates excluded until background work ends; cancellation releases without locking the engine.
#[must_use = "Keep the activity guard alive until all reserved work finishes"]
pub struct EngineActivityGuard {
    pending: std::sync::Arc<std::sync::atomic::AtomicUsize>,
}

impl EngineRuntime {
    /// Call only while holding the engine mutex, before releasing/spawning the work.
    pub fn begin_pending_activity(&self) -> EngineActivityGuard {
        self.pending_activity
            .fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        EngineActivityGuard {
            pending: self.pending_activity.clone(),
        }
    }
}

impl Drop for EngineActivityGuard {
    fn drop(&mut self) {
        self.pending
            .fetch_sub(1, std::sync::atomic::Ordering::Release);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_pause_keeps_the_time_it_began_until_it_is_over() {
        let since = |live: &EngineSnapshot| {
            let told = serde_json::to_value(live).unwrap();
            assert_eq!(told["forcedBrb"], !told["brbSince"].is_null());
            told["brbSince"].as_u64()
        };
        let mut live = EngineSnapshot::live(&AppConfig::default(), 1_000);
        assert_eq!(since(&live), None);
        live.force_brb(true, 5_000);
        live.force_brb(true, 9_000);
        assert_eq!(since(&live), Some(5_000), "asking again is the same pause");
        live.force_brb(false, 12_000);
        assert_eq!(since(&live), None);
        live.force_brb(true, 20_000);
        assert_eq!(since(&live), Some(20_000));
        assert_eq!(since(&EngineSnapshot::stopped()), None);
    }

    #[test]
    fn a_snapshot_tells_how_long_ago_the_live_and_its_pause_began() {
        let told = |live: &EngineSnapshot| serde_json::to_value(live).unwrap();
        let brief = || std::thread::sleep(std::time::Duration::from_millis(30));
        // The dates are of a clock that was set since then.
        let started = std::time::Instant::now();
        let mut live = EngineSnapshot::live(&AppConfig::default(), 1_000);
        assert!(told(&live)["brbMs"].is_null());
        brief();
        let paused = std::time::Instant::now();
        live.force_brb(true, 5_000);
        brief();
        live.force_brb(true, 9_000);
        let now = told(&live);
        let ago = |key: &str| u128::from(now[key].as_u64().unwrap());
        assert!((50..=started.elapsed().as_millis()).contains(&ago("liveMs")));
        assert!((25..=paused.elapsed().as_millis()).contains(&ago("brbMs")));
        live.force_brb(false, 12_000);
        assert!(told(&live)["brbMs"].is_null());
        assert!(told(&EngineSnapshot::stopped())["liveMs"].is_null());
    }

    #[test]
    fn an_account_serves_the_first_destination_of_its_platform_until_the_live_ends() {
        let destination = |id: &str, platform: &str| -> Target {
            serde_json::from_value(serde_json::json!({
                "id": id, "platformId": platform, "name": id, "enabled": true,
                "protocol": "rtmp", "ingestUrl": "rtmp://127.0.0.1/app", "hasKey": true,
                "encoding": { "action": "copy", "encoder": "auto" },
            }))
            .unwrap()
        };
        let platform = |has_account: bool| {
            crate::platforms::destinations()
                .iter()
                .find(|one| crate::platforms::destination_account(&one.id).is_some() == has_account)
                .unwrap()
        };
        let (with_account, without) = (platform(true), platform(false));
        let mut config = AppConfig {
            targets: vec![
                destination("free", &without.id),
                destination("mine", &with_account.id),
                destination("guest", &with_account.id),
            ],
            ..Default::default()
        };
        let mut live = EngineSnapshot::live(&config, 1);
        let owners = |live: &EngineSnapshot| {
            let mut owners: Vec<_> = live
                .targets
                .values()
                .filter(|target| target.own_channel)
                .map(|target| target.target_id.clone())
                .collect();
            owners.sort();
            owners
        };
        assert_eq!(owners(&live), ["mine"]);
        assert!(live.account_in_use(&with_account.id) && !live.account_in_use(&without.id));
        // Whoever comes in later is a guest, wherever the list has it.
        live.take_in("passthrough", &destination("late", &with_account.id));
        assert_eq!(owners(&live), ["mine"]);

        config.targets.retain(|target| target.id == "free");
        let mut live = EngineSnapshot::live(&config, 1);
        live.take_in("passthrough", &destination("late", &with_account.id));
        assert_eq!(owners(&live), ["late"]);
    }

    #[test]
    fn a_retry_asked_before_the_supervisor_looked_is_not_lost() {
        let parking = Parking::default();
        parking.ask_retry();
        assert!(!parking.must_stop(), "nothing failed");
        parking.park();
        assert!(parking.is_parked() && parking.must_stop());
        assert!(!parking.take_retry(), "nobody asked");

        parking.ask_retry();
        parking.park();
        assert!(!parking.is_parked() && parking.must_stop());
        assert!(parking.take_retry());
        assert!(!parking.take_retry() && !parking.must_stop());
    }

    #[test]
    fn pending_activity_outlives_stopped_state_until_every_owner_finishes() {
        use std::sync::atomic::Ordering;
        use std::sync::Mutex;

        let engine = Mutex::new(EngineRuntime::default());
        let (cleanup, recording, pending) = {
            let mut runtime = engine.lock().unwrap();
            runtime.live = true;
            let cleanup = runtime.begin_pending_activity();
            let recording = runtime.begin_pending_activity();
            runtime.live = false;
            runtime.snapshot = Some(EngineSnapshot::stopped());
            (cleanup, recording, runtime.pending_activity.clone())
        };
        assert_eq!(pending.load(Ordering::Acquire), 2);
        drop(cleanup);
        assert_eq!(pending.load(Ordering::Acquire), 1);
        drop(recording);
        assert_eq!(pending.load(Ordering::Acquire), 0);
    }

    #[test]
    fn unpolled_activity_is_reserved_and_released_when_cancelled() {
        use std::sync::atomic::Ordering;
        use std::sync::Mutex;

        let engine = Mutex::new(EngineRuntime::default());
        let (activity, pending) = {
            let runtime = engine.lock().unwrap();
            (
                runtime.begin_pending_activity(),
                runtime.pending_activity.clone(),
            )
        };
        let task = async move {
            let _activity = activity;
            std::future::pending::<()>().await;
        };
        assert_eq!(pending.load(Ordering::Acquire), 1);
        drop(task);
        assert_eq!(pending.load(Ordering::Acquire), 0);
    }

    #[tokio::test]
    async fn aborting_pending_activity_releases_its_reservation() {
        use std::sync::atomic::Ordering;
        use std::sync::Mutex;

        let engine = Mutex::new(EngineRuntime::default());
        let (activity, pending) = {
            let runtime = engine.lock().unwrap();
            (
                runtime.begin_pending_activity(),
                runtime.pending_activity.clone(),
            )
        };
        let (ready, waiting) = tokio::sync::oneshot::channel();
        let task = tokio::spawn(async move {
            let _activity = activity;
            ready.send(()).unwrap();
            std::future::pending::<()>().await;
        });
        waiting.await.unwrap();
        assert_eq!(pending.load(Ordering::Acquire), 1);
        task.abort();
        assert!(task.await.unwrap_err().is_cancelled());
        assert_eq!(pending.load(Ordering::Acquire), 0);
    }
}
