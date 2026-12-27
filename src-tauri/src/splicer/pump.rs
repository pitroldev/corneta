use std::collections::VecDeque;
use std::io::{BufReader, BufWriter, Read, Write};
use std::path::Path;
use std::process::{Child, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{Receiver, RecvTimeoutError, TryRecvError};
use std::sync::Arc;
use std::time::{Duration, Instant};

use tauri::{AppHandle, Manager};

use super::avc::{parse_asc, parse_video_seqhdr, seqhdr_video, tag_is_idr, Asc, AvcC};
use super::flv::{
    read_cts, read_flv_header, read_tag, tag_is_audio_seqhdr, tag_is_video_coded_frame,
    tag_is_video_seqhdr, write_ops, write_preamble, write_tag, FlvTag, WriteOp,
};
use super::slate::{
    base_cmd, build_silence, build_slate_media, ffmpeg_path, kill, map_profile, SlateMediaSpec,
    SLATE_FPS,
};
use crate::compositor::{CompositorOpts, Slate};
use crate::engine;
use crate::engine_policy::RestartBudget;
use crate::platforms::VideoCodec;
use crate::scene_crops::Program;
use crate::telemetry::AppError;
use crate::AppState;

/// Publisher restarts back off up to this wait and never give up while the live runs.
const PUBLISHER_MAX_WAIT_MS: u64 = 4_000;
const PUBLISHER_QUIET_MS: u64 = 60_000;
/// Balance transient-stall tolerance against visible freezes before switching to the slate.
const HOLD_MS: u64 = 600;
/// FFmpeg reads a command each tenth of a second, and OBS sends at once what it held back. Without
/// this wait, the first frames of the pause screen or after it keep the crop from before.
const CROP_LEAD: Duration = Duration::from_millis(150);
const RESPAWN_MS: u64 = 1500;
const INPUT_IDLE_TIMEOUT: Duration = Duration::from_secs(15);
const SETUP_DEADLINE_MS: u64 = 8_000;
/// Bound catch-up bursts after a delayed pump iteration.
const SLATE_CATCHUP_CAP: u32 = 3;
// Keep late audio contiguous for at least five seconds even at 96 kHz.
const MAX_AUDIO_CATCHUP_FRAMES: u64 = 512;
const AAC_SAMPLES_PER_FRAME: u64 = 1024;
/// MediaMTX lists a path only after two seconds of media timestamps.
const PATH_ANALYSIS_MS: u32 = 2_000;
/// Destinations start together: after a pause this long, nobody else is about to connect.
const CONNECT_SETTLE: Duration = Duration::from_millis(200);
const CONNECT_DEADLINE: Duration = Duration::from_millis(1_500);

fn capture_splicer_error(app: &AppHandle, code: &str) {
    let state = app.state::<AppState>();
    let operation_id = state.engine.lock().unwrap().operation_id.clone();
    state.telemetry.capture_error(
        AppError::new(code, "compositor", true, None),
        operation_id.as_deref(),
        true,
        "warning",
    );
}

/// FLV carries the timestamps, so copied H.264 does not need the frame rate estimate that would
/// otherwise hold back the first 40 frames.
fn short_probe(
    codec: Option<VideoCodec>,
    frames: &'static str,
) -> impl Iterator<Item = &'static str> {
    (codec == Some(VideoCodec::H264))
        .then_some(["-fpsprobesize", frames])
        .into_iter()
        .flatten()
}

fn spawn_input(ffmpeg: &Path, ingest: &str, codec: Option<VideoCodec>) -> std::io::Result<Child> {
    base_cmd(ffmpeg)
        .args(["-hide_banner", "-loglevel", "error", "-fflags", "+genpts"])
        // OBS's own timestamps tell which frame a scene change belongs to.
        .arg("-copyts")
        .args(engine::RTMP_VIDEO_INPUT_OPTIONS)
        .args(short_probe(codec, "2"))
        .args([
            "-i",
            ingest,
            "-c",
            "copy",
            "-flvflags",
            "no_duration_filesize",
            "-f",
            "flv",
            "pipe:1",
        ])
        .stdout(Stdio::piped())
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .inspect(crate::job::adopt_live)
}

fn spawn_output(ffmpeg: &Path, program_url: &str, codec: VideoCodec) -> std::io::Result<Child> {
    base_cmd(ffmpeg)
        .args(["-hide_banner", "-loglevel", "error"])
        // `open_program` has only one keyframe to repeat.
        .args(short_probe(Some(codec), "0"))
        .args([
            "-f",
            "flv",
            "-i",
            "pipe:0",
            "-c",
            "copy",
            "-flvflags",
            "no_duration_filesize",
            "-f",
            "flv",
            program_url,
        ])
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .inspect(crate::job::adopt_live)
}

struct InputTag {
    tag: FlvTag,
    video_only: bool,
}

type InputReceiver = Receiver<(u64, InputTag)>;

fn spawn_reader(child: &mut Child, gen: u64) -> (InputReceiver, std::thread::JoinHandle<()>) {
    let stdout = child
        .stdout
        .take()
        .expect("input ffmpeg has no stdout pipe");
    spawn_tag_reader(stdout, gen)
}

fn spawn_tag_reader(
    source: impl Read + Send + 'static,
    gen: u64,
) -> (InputReceiver, std::thread::JoinHandle<()>) {
    let (tx, rx) = std::sync::mpsc::sync_channel(256);
    let handle = std::thread::spawn(move || {
        let mut r = BufReader::with_capacity(1 << 16, source);
        let Ok(header) = read_flv_header(&mut r) else {
            return;
        };
        let mut video_only = header.video_only;
        while let Ok(Some(tag)) = read_tag(&mut r) {
            if video_only && tag.tag_type == 8 {
                // Never forward undeclared audio until we can check it against the published ASC.
                if !tag_is_audio_seqhdr(&tag.data) || parse_asc(&tag.data).is_none() {
                    continue;
                }
                video_only = false;
            }
            if tx.send((gen, InputTag { tag, video_only })).is_err() {
                return;
            }
        }
    });
    (rx, handle)
}

/// Queues input up to its first keyframe and returns that frame.
fn first_keyframe(
    rx: &InputReceiver,
    pending: &mut VecDeque<InputTag>,
    nal_length_size: u8,
) -> Option<FlvTag> {
    let is_keyframe =
        |input: &InputTag| input.tag.tag_type == 9 && tag_is_idr(&input.tag.data, nal_length_size);
    if let Some(input) = pending.iter().find(|input| is_keyframe(input)) {
        return Some(input.tag.clone());
    }
    let deadline = Instant::now() + Duration::from_millis(500);
    loop {
        let (_, input) = rx
            .recv_timeout(deadline.saturating_duration_since(Instant::now()))
            .ok()?;
        let keyframe = is_keyframe(&input).then(|| input.tag.clone());
        pending.push_back(input);
        if keyframe.is_some() {
            return keyframe;
        }
    }
}

/// Publishes `_program` at once by repeating the keyframe past MediaMTX's analysis window. Nobody
/// can read the path before it is listed, so no destination receives these frames.
fn open_program(
    out: &mut impl Write,
    keyframe: &FlvTag,
    avcc: &AvcC,
    silence: &bytes::Bytes,
    clock: &mut Clock,
) -> bool {
    let mut video = avcc.decorate_keyframe(&keyframe.data);
    // FFmpeg waits for a third frame when this one is shown late and the parameter sets do not say
    // how many frames can be reordered, as in H.264 from OBS's NVENC encoder.
    video[2..5].fill(0);
    let video = bytes::Bytes::from(video);
    let mut ops = Vec::with_capacity(4);
    for start_ms in [0, PATH_ANALYSIS_MS] {
        clock.skip_to(start_ms);
        ops.push(WriteOp {
            tag_type: 9,
            ts: clock.audio_ts(),
            data: video.clone(),
        });
        clock.push_audio(&mut ops, silence.clone());
    }
    clock.resume_at_next_audio_frame();
    write_ops(out, &ops)
}

/// A destination that connects between keyframes waits for the next one, often two seconds later,
/// so input stays queued while they connect to the new path.
fn hold_until_connected(
    rx: &InputReceiver,
    pending: &mut VecDeque<InputTag>,
    waiting: impl Fn() -> bool,
    readers: impl Fn() -> usize,
) {
    let start = Instant::now();
    let mut connected = (0, start);
    let mut next_check = start;
    while waiting() && start.elapsed() < CONNECT_DEADLINE {
        match rx.recv_timeout(Duration::from_millis(20)) {
            Ok((_, input)) => pending.push_back(input),
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return,
        }
        if Instant::now() < next_check {
            continue;
        }
        let count = readers();
        if count != connected.0 {
            connected = (count, Instant::now());
        } else if count > 0 && connected.1.elapsed() >= CONNECT_SETTLE {
            return;
        }
        next_check = Instant::now() + Duration::from_millis(30);
    }
}

/// Drain queued tags before joining: killing the child cannot wake a reader blocked in send.
fn drain_and_join(rx: &InputReceiver, reader: Option<std::thread::JoinHandle<()>>) {
    let Some(r) = reader else { return };
    while rx.recv().is_ok() {}
    let _ = r.join();
}

#[derive(Clone, Copy, PartialEq, Debug)]
enum State {
    Copy,
    Slate,
    HoldIncompat,
}

pub(super) struct Clock {
    pub out_dts: u32,     // Last emitted video DTS.
    pub out_pts_hwm: u32, // Video PTS high-water mark, including OBS B-frame offsets.
    pub a_idx: u64,       // Next AAC frame on the output timeline.
    pub sr: u32,
    pub frame_dt: u32, // Typical video DTS interval in milliseconds, used to bridge segments.
    pub started: bool,
    obs_audio: Option<u32>, // Timestamp of the last AAC frame read from OBS, forwarded or not.
}

impl Clock {
    pub(super) fn new(sr: u32, fps: u32) -> Self {
        Clock {
            out_dts: 0,
            out_pts_hwm: 0,
            a_idx: 0,
            sr: sr.max(7_350),
            frame_dt: (1000 / fps.clamp(1, 240)).max(1),
            started: false,
            obs_audio: None,
        }
    }

    /// Derive audio timestamps from frame count to avoid accumulated rounding drift.
    pub(super) fn audio_ts(&self) -> u32 {
        (self.a_idx.wrapping_mul(AAC_SAMPLES_PER_FRAME * 1000) / u64::from(self.sr)) as u32
    }

    /// Moves an unpublished timeline to the first audio frame at or after `ms`.
    fn skip_to(&mut self, ms: u32) {
        self.a_idx = (u64::from(ms) * u64::from(self.sr)).div_ceil(AAC_SAMPLES_PER_FRAME * 1000);
    }

    /// The next video frame starts together with the next audio frame.
    fn resume_at_next_audio_frame(&mut self) {
        self.out_dts = self.audio_ts().saturating_sub(self.frame_dt);
        self.started = true;
    }

    pub(super) fn push_audio(&mut self, ops: &mut Vec<WriteOp>, data: bytes::Bytes) {
        ops.push(WriteOp {
            tag_type: 8,
            ts: self.audio_ts(),
            data,
        });
        self.a_idx += 1;
    }

    pub(super) fn fill_audio(
        &mut self,
        ops: &mut Vec<WriteOp>,
        mut next: impl FnMut() -> bytes::Bytes,
    ) {
        let lag = self.out_dts.wrapping_sub(self.audio_ts()) as i32;
        if lag <= 0 {
            return;
        }
        let frames_for = |ms: u64| (ms * u64::from(self.sr)).div_ceil(AAC_SAMPLES_PER_FRAME * 1000);
        if frames_for(lag as u64) > MAX_AUDIO_CATCHUP_FRAMES {
            // A missing track can leave hours of history. Resume at the current slate frame.
            self.a_idx += frames_for(lag as u64 - u64::from(1000 / SLATE_FPS));
        }
        while self.out_dts.wrapping_sub(self.audio_ts()) as i32 > 0 {
            self.push_audio(ops, next());
        }
    }

    /// Where the keyframe that brings OBS back goes. Sound only lands on the grid of its own frames,
    /// so the picture moves to keep the distance OBS left between them, and silence covers the wait.
    fn resume_dts(
        &mut self,
        ops: &mut Vec<WriteOp>,
        keyframe: u32,
        mut silence: impl FnMut() -> bytes::Bytes,
    ) -> u32 {
        let audio_frame_ms = (AAC_SAMPLES_PER_FRAME * 1000) as f64 / f64::from(self.sr);
        // Input comes in timestamp order, so OBS's next sound starts within a frame of the keyframe.
        let sound_after = self
            .obs_audio
            .map(|last| f64::from(last.wrapping_sub(keyframe) as i32) + audio_frame_ms)
            .filter(|after| (-1.0..=2.0 * audio_frame_ms).contains(after))
            .unwrap_or(audio_frame_ms / 2.0)
            .round() as i64;
        self.fill_audio(ops, &mut silence);
        let earliest = if self.started {
            i64::from(self.out_dts) + i64::from(self.frame_dt / 2).max(1)
        } else {
            0
        };
        while i64::from(self.audio_ts()) - sound_after < earliest {
            self.push_audio(ops, silence());
        }
        (i64::from(self.audio_ts()) - sound_after) as u32
    }
}

enum SetupOutcome {
    Fallback(Box<CompositorOpts>),
    Done,
}

pub async fn run(
    app: AppHandle,
    running: Arc<AtomicBool>,
    has_signal: Arc<AtomicBool>,
    slate_on: Arc<AtomicBool>,
    opts: CompositorOpts,
) {
    let (app_c, run_c, sig_c, slate_c) = (
        app.clone(),
        running.clone(),
        has_signal.clone(),
        slate_on.clone(),
    );
    let outcome = tauri::async_runtime::spawn_blocking(move || {
        setup_and_pump(&app_c, &run_c, &sig_c, &slate_c, opts)
    })
    .await;
    let outcome = match outcome {
        Ok(outcome) => outcome,
        Err(_) => {
            capture_splicer_error(&app, "splicer_task_failed");
            SetupOutcome::Done
        }
    };
    // Fallback is safe only before the first program publish.
    if let SetupOutcome::Fallback(opts) = outcome {
        if !running.load(Ordering::Relaxed) {
            return;
        }
        log::warn!("splicer: setup incomplete; falling back to the compositor");
        capture_splicer_error(&app, "splicer_setup_fallback");
        crate::compositor::run(app, running, has_signal, slate_on, *opts).await;
    }
}

pub(super) fn silent_asc() -> Asc {
    Asc {
        bytes: vec![0xAF, 0x00, 0x11, 0x90, 0x56, 0xE5, 0x00],
        sample_rate: 48000,
        channels: 2,
        object_type: 2,
    }
}

fn read_headers(
    rx: &InputReceiver,
    running: &AtomicBool,
    pending: &mut VecDeque<InputTag>,
) -> Result<(AvcC, Asc), &'static str> {
    let mut avcc: Option<AvcC> = None;
    let mut asc = None;
    let mut saw_av1_keyframe = false;
    let mut video_only = false;
    let deadline = Instant::now() + Duration::from_millis(SETUP_DEADLINE_MS);
    while running.load(Ordering::Relaxed) {
        let expired = Instant::now() >= deadline;
        if video_only || asc.is_some() || expired {
            // MediaMTX can send a placeholder av1C until the first keyframe.
            if let Some(video) =
                avcc.take_if(|a| a.codec() != crate::platforms::VideoCodec::Av1 || saw_av1_keyframe)
            {
                return Ok((video, asc.unwrap_or_else(silent_asc)));
            }
        }
        if expired {
            return Err("no usable OBS video header before the setup deadline");
        }
        let input = match rx.recv_timeout(Duration::from_millis(20)) {
            Ok((_, input)) => input,
            Err(RecvTimeoutError::Timeout) => continue,
            Err(RecvTimeoutError::Disconnected) => {
                return Err("OBS disconnected before its sequence header");
            }
        };
        video_only = input.video_only;
        let tag = &input.tag;
        if tag.tag_type == 9 && tag_is_video_seqhdr(&tag.data) {
            avcc = Some(parse_video_seqhdr(&tag.data).ok_or("unreadable video sequence header")?);
        } else if tag.tag_type == 8 && tag_is_audio_seqhdr(&tag.data) {
            asc = Some(parse_asc(&tag.data).ok_or("unreadable ASC")?);
        } else if tag.tag_type == 9 || tag.tag_type == 8 {
            if tag.tag_type == 9
                && !saw_av1_keyframe
                && avcc
                    .as_ref()
                    .is_some_and(|a| a.codec() == crate::platforms::VideoCodec::Av1)
                && tag_is_idr(&tag.data, 4)
            {
                if let Some(real_avcc) = super::enhanced_flv::parse_av1_keyframe_seqhdr(&tag.data) {
                    avcc = Some(real_avcc);
                }
                saw_av1_keyframe = true;
                // Discard everything before the first usable keyframe, even if the queue filled.
                pending.clear();
            }
            if pending.len() < 512 {
                pending.push_back(input);
            }
        }
    }
    Err("setup cancelled")
}

fn setup_and_pump(
    app: &AppHandle,
    running: &Arc<AtomicBool>,
    has_signal: &Arc<AtomicBool>,
    slate_on: &Arc<AtomicBool>,
    opts: CompositorOpts,
) -> SetupOutcome {
    let Some(ffmpeg) = ffmpeg_path() else {
        log::error!("splicer: ffmpeg sidecar not found");
        return SetupOutcome::Fallback(Box::new(opts));
    };
    let cfg = opts.config.clone();
    let ingest = engine::ingest_url(&cfg);
    let program = engine::program_url(&cfg);

    // Start the setup deadline only after OBS begins publishing.
    while !has_signal.load(Ordering::Relaxed) {
        if !running.load(Ordering::Relaxed) {
            return SetupOutcome::Done;
        }
        crate::wake::wait_while(Duration::from_millis(300), || {
            running.load(Ordering::Relaxed) && !has_signal.load(Ordering::Acquire)
        });
    }

    let mut gen: u64 = 0;
    let codec = crate::commands::mediamtx_source_codec(&ingest);
    let mut in_child = match spawn_input(&ffmpeg, &ingest, codec) {
        Ok(c) => c,
        Err(e) => {
            log::error!("splicer: input ffmpeg could not start: {e}");
            return SetupOutcome::Fallback(Box::new(opts));
        }
    };
    let (mut rx, reader) = spawn_reader(&mut in_child, gen);
    let mut pending = VecDeque::new();
    let (avcc, asc) = match read_headers(&rx, running, &mut pending) {
        Ok(headers) => headers,
        Err(_) if !running.load(Ordering::Relaxed) => {
            kill(&mut in_child);
            drain_and_join(&rx, Some(reader));
            return SetupOutcome::Done;
        }
        Err(why) => return fail_setup(&mut in_child, &rx, reader, opts, why),
    };
    // Without the in-band header the real AV1 size is unknown and the slate would not match.
    if super::enhanced_flv::is_mediamtx_synthetic_av1(&avcc) {
        return fail_setup(
            &mut in_child,
            &rx,
            reader,
            opts,
            "AV1 keyframe without a sequence header",
        );
    }

    // Stream-copy splicing supports progressive 8-bit 4:2:0 H.264, HEVC, and AV1.
    let i = &avcc.info;
    let profile_ok = match avcc.codec() {
        crate::platforms::VideoCodec::H264 => map_profile(i.profile_idc).is_some(),
        crate::platforms::VideoCodec::Hevc => matches!(i.profile_idc, 1 | 2),
        crate::platforms::VideoCodec::Av1 => i.profile_idc == 0,
    };
    let gate_ok = i.chroma_format_idc == 1
        && i.frame_mbs_only == 1
        && avcc.length_size == 4
        && i.bit_depth_luma_minus8 == 0
        && i.bit_depth_chroma_minus8 == 0
        && profile_ok
        && i.width > 0
        && i.height > 0
        && matches!(asc.channels, 1 | 2)
        && asc.object_type == 2; // Generated silence is AAC-LC; delegate HE/SBR during setup.
    if !gate_ok {
        return fail_setup(
            &mut in_child,
            &rx,
            reader,
            opts,
            "unsupported OBS splicer configuration (profile/bit depth/chroma)",
        );
    }

    let mut spec = SlateMediaSpec {
        running: running.clone(),
        preview: false,
        width: opts.spec.w,
        height: opts.spec.h,
        sample_rate: asc.sample_rate,
        channels: asc.channels,
        video_kbps: opts.spec.video_kbps,
    };
    let mut pending_loop = None;
    let (mut slate, mut slate_audio) =
        if let Some(media) = super::slate::cached_media(app, &opts.slate, &avcc, &spec) {
            media
        } else {
            // A manual pause must hide both camera and microphone even during a cold video encode.
            spec.preview = matches!(opts.slate, Slate::Video { .. });
            let Some(media) = build_slate_media(
                app,
                &ffmpeg,
                &opts.slate,
                &avcc,
                opts.hw_codec.as_deref(),
                &spec,
            ) else {
                return fail_setup(&mut in_child, &rx, reader, opts, "slate preparation failed");
            };
            if spec.preview {
                spec.preview = false;
                let (app, ffmpeg, slate, obs, hw) = (
                    app.clone(),
                    ffmpeg.clone(),
                    opts.slate.clone(),
                    avcc.clone(),
                    opts.hw_codec.clone(),
                );
                let (tx, rx) = std::sync::mpsc::sync_channel(1);
                std::thread::spawn(move || {
                    if let Some(media) =
                        build_slate_media(&app, &ffmpeg, &slate, &obs, hw.as_deref(), &spec)
                    {
                        let _ = tx.send(media);
                    } else if spec.running.load(Ordering::Relaxed) {
                        log::warn!("splicer: video loop unavailable, keeping its first frame");
                    }
                });
                pending_loop = Some(rx);
            }
            media
        };
    let silence = build_silence(asc.channels);

    let mut out_child = match spawn_output(&ffmpeg, &program, avcc.codec()) {
        Ok(c) => c,
        Err(e) => {
            log::error!("splicer: output ffmpeg could not start: {e}");
            return fail_setup(
                &mut in_child,
                &rx,
                reader,
                opts,
                "output ffmpeg could not start",
            );
        }
    };
    let out_stdin = out_child
        .stdin
        .take()
        .expect("output ffmpeg has no stdin pipe");
    let mut out_stdin = BufWriter::with_capacity(64 * 1024, out_stdin);
    let mut out_child = crate::job::WatchedChild::new(out_child);
    // A blocked stdin write cannot observe cancellation; the watchdog kills the publisher.
    let mut gen_done = Arc::new(AtomicBool::new(false));
    spawn_output_watchdog(running.clone(), gen_done.clone(), out_child.clone());

    let mut clock = Clock::new(asc.sample_rate, opts.spec.fps.max(SLATE_FPS));
    // HEVC and AV1 need FFmpeg's longer probe, which a single keyframe cannot satisfy.
    let keyframe = (avcc.codec() == VideoCodec::H264)
        .then(|| first_keyframe(&rx, &mut pending, avcc.length_size))
        .flatten();
    if write_preamble(&mut out_stdin).is_err()
        || write_tag(&mut out_stdin, 9, 0, &seqhdr_video(&avcc)).is_err()
        || write_tag(&mut out_stdin, 8, 0, &asc.bytes).is_err()
        || out_stdin.flush().is_err()
        || keyframe.as_ref().is_some_and(|keyframe| {
            !open_program(&mut out_stdin, keyframe, &avcc, &silence, &mut clock)
        })
    {
        gen_done.store(true, Ordering::Relaxed);
        out_child.stop();
        return fail_setup(
            &mut in_child,
            &rx,
            reader,
            opts,
            "could not publish _program",
        );
    }

    opts.source_cache.seed(crate::gpu_pipeline::SourceVideo {
        codec: avcc.codec().as_str().into(),
        width: avcc.info.width,
        height: avcc.info.height,
    });
    log::info!(
        "splicer: ready; {}x{} profile={} {}Hz/{}ch; copying OBS to _program without re-encoding",
        avcc.info.width,
        avcc.info.height,
        avcc.info.profile_idc,
        asc.sample_rate,
        asc.channels
    );

    // No fallback after publication: incompatible input must remain on the slate.
    let mut reader = Some(reader);
    if keyframe.is_some() {
        let (ingest, program) = (
            engine::ingest_path_name(&cfg),
            engine::program_path_name(&cfg),
        );
        hold_until_connected(
            &rx,
            &mut pending,
            || running.load(Ordering::Relaxed) && !opts.force_slate.load(Ordering::Relaxed),
            || crate::commands::mediamtx_paths_full(&ingest, &program, None)[1].readers,
        );
    }
    let mut state = State::Slate;
    let mut slate_i = 0usize;
    let mut slate_a_i = 0usize;
    let mut slate_epoch: Option<Instant> = None;
    let mut slate_base_dts: u32 = 0;
    let mut slate_n: u32 = 0;
    let mut last_video_at = Instant::now();
    let mut reader_lost = false;
    let mut last_respawn = Instant::now();
    let mut need_copy_epoch = true;
    let mut v_epoch: i64 = 0;
    // Where the timeline of the current publisher starts, once it has written something.
    let mut published_from = Some(0i64);
    // OBS's offset, or None for the pause screen.
    let mut told: Option<Option<i64>> = None;
    let mut primed = false;
    let mut video_ok = true;
    let mut audio_ok = true;
    let mut skip_rasl = false;
    let pump_started = Instant::now();
    let mut publisher_budget = RestartBudget::new(u32::MAX, PUBLISHER_QUIET_MS);
    let mut publisher_down_since: Option<Instant> = None;
    let mut publisher_wait_ms = 0u64;
    let mut ops = Vec::<WriteOp>::with_capacity(16);

    loop {
        if !running.load(Ordering::Relaxed) {
            break;
        }
        let forced = opts.force_slate.load(Ordering::Relaxed);
        ops.clear();

        while let Some(tag) = pending.pop_front() {
            handle_input_tag(
                tag,
                forced,
                &avcc,
                &asc,
                &mut video_ok,
                &mut audio_ok,
                &mut state,
                &mut clock,
                &mut need_copy_epoch,
                &mut v_epoch,
                &mut last_video_at,
                &mut skip_rasl,
                &mut ops,
            );
        }

        let mut got_disconnect = false;
        loop {
            match rx.try_recv() {
                Ok((g, tag)) => {
                    if g != gen {
                        continue;
                    }
                    handle_input_tag(
                        tag,
                        forced,
                        &avcc,
                        &asc,
                        &mut video_ok,
                        &mut audio_ok,
                        &mut state,
                        &mut clock,
                        &mut need_copy_epoch,
                        &mut v_epoch,
                        &mut last_video_at,
                        &mut skip_rasl,
                        &mut ops,
                    );
                }
                Err(TryRecvError::Empty) => break,
                Err(TryRecvError::Disconnected) => {
                    got_disconnect = true;
                    break;
                }
            }
        }

        // Start slate output after the first copied frame or an explicit manual pause.
        if state == State::Copy || forced {
            primed = true;
        }

        let signal = has_signal.load(Ordering::Relaxed);
        let video_idle = last_video_at.elapsed();
        let gap = got_disconnect || video_idle > Duration::from_millis(HOLD_MS);
        if state == State::Copy && (gap || forced) {
            state = State::Slate;
        }
        // A dead publisher can leave a reader attached to its old RTMP connection without EOF.
        reader_lost |= got_disconnect || (!signal && gap);

        let showing_slate = matches!(state, State::Slate | State::HoldIncompat) && primed;
        if let Some(receiver) = &pending_loop {
            match receiver.try_recv() {
                Ok((video, audio)) => {
                    slate = video;
                    slate_audio = audio;
                    slate_i = 0;
                    slate_a_i = 0;
                    pending_loop = None;
                }
                Err(TryRecvError::Disconnected) => pending_loop = None,
                Err(TryRecvError::Empty) => {}
            }
        }
        if showing_slate {
            if slate_epoch.is_none() {
                // Delayed input audio must not consume the beginning of the slate soundtrack.
                clock.fill_audio(&mut ops, || silence.clone());
                slate_epoch = Some(Instant::now());
                slate_base_dts = clock.out_dts;
                slate_n = 0;
                slate_i = 0; // Restart at the slate IDR, never a P-frame with missing references.
                slate_a_i = 0;
            }
            let elapsed = slate_epoch.unwrap().elapsed().as_millis() as u32;
            let target = slate_base_dts.wrapping_add(elapsed);
            let mut emitted = 0u32;
            while clock.out_dts < target && emitted < SLATE_CATCHUP_CAP && !slate.is_empty() {
                // Restart audio at video loop boundaries to prevent drift between slightly different loop periods.
                if slate_i != 0 && slate_i.is_multiple_of(slate.len()) {
                    slate_a_i = 0;
                }
                let frame = &slate[slate_i % slate.len()];
                slate_i += 1;
                slate_n += 1;
                // Use fractional frame spacing; truncating every frame to 33 ms accumulates drift.
                let dts = slate_base_dts
                    .wrapping_add(((slate_n as f64) * 1000.0 / SLATE_FPS as f64).round() as u32);
                clock.out_dts = dts;
                clock.out_pts_hwm = clock.out_pts_hwm.max(dts);
                clock.started = true;
                ops.push(WriteOp {
                    tag_type: 9,
                    ts: dts,
                    data: frame.data.clone(),
                });
                clock.fill_audio(&mut ops, || {
                    if slate_audio.is_empty() {
                        silence.clone()
                    } else {
                        let a = slate_audio[slate_a_i % slate_audio.len()].clone();
                        slate_a_i += 1;
                        a
                    }
                });
                emitted += 1;
                let _ = frame.keyframe;
            }
        } else {
            slate_epoch = None;
        }
        slate_on.store(showing_slate, Ordering::Relaxed);

        // FFmpeg moves the first timestamp of a new publisher to zero.
        if published_from.is_none() && publisher_down_since.is_none() {
            published_from = ops.iter().map(|op| i64::from(op.ts)).min();
        }
        let shows = (state == State::Copy).then_some(v_epoch);
        if let (true, Some(from)) = (shows.is_some() || showing_slate, published_from) {
            if told != Some(shows) {
                let switched = told.is_some();
                told = Some(shows);
                let _ = opts.program.send(match shows {
                    Some(epoch) => {
                        let first = ops.iter().find(|op| op.tag_type == 9);
                        Program::Obs {
                            from_ms: i64::from(first.map_or(clock.out_dts, |op| op.ts)) - from,
                            offset_ms: Some(epoch - from),
                        }
                    }
                    None => Program::Pause {
                        from_ms: i64::from(slate_base_dts) + 1 - from,
                    },
                });
                if switched && opts.follows_program.load(Ordering::Relaxed) {
                    std::thread::sleep(CROP_LEAD);
                }
            }
        }

        // Destinations wait on `_program`, so a dead publisher must come back for the live to.
        if publisher_down_since.is_none() && !write_ops(&mut out_stdin, &ops) {
            log::warn!("splicer: output ffmpeg exited (broken pipe); restarting the publisher");
            gen_done.store(true, Ordering::Relaxed);
            out_child.stop();
            publisher_wait_ms = publisher_budget
                .next_delay(pump_started.elapsed().as_millis() as u64)
                .unwrap_or(PUBLISHER_MAX_WAIT_MS);
            if publisher_budget.episode_started() {
                capture_splicer_error(app, "splicer_output_died");
            }
            publisher_down_since = Some(Instant::now());
        }
        if publisher_down_since
            .is_some_and(|since| since.elapsed() >= Duration::from_millis(publisher_wait_ms))
        {
            match restart_publisher(&ffmpeg, &program, &avcc, &asc, clock.out_dts, running) {
                Some((child, stdin, done)) => {
                    out_child = child;
                    out_stdin = BufWriter::with_capacity(64 * 1024, stdin);
                    gen_done = done;
                    publisher_down_since = None;
                    published_from = None;
                    told = None;
                    // A new publish must open on a keyframe: run the slate from its IDR until OBS sends one.
                    if state == State::Copy {
                        state = State::Slate;
                    }
                    slate_epoch = None;
                    log::info!("splicer: publisher restarted");
                }
                None => {
                    publisher_wait_ms = publisher_budget
                        .next_delay(pump_started.elapsed().as_millis() as u64)
                        .unwrap_or(PUBLISHER_MAX_WAIT_MS);
                    publisher_down_since = Some(Instant::now());
                }
            }
        }

        if should_reopen_input(signal, reader_lost, video_idle, last_respawn.elapsed()) {
            log::info!("splicer: reopening the OBS reader after input loss");
            last_respawn = Instant::now();
            kill(&mut in_child);
            drain_and_join(&rx, reader.take());
            match spawn_input(&ffmpeg, &ingest, Some(avcc.codec())) {
                Ok(mut c) => {
                    gen += 1;
                    let (nrx, nreader) = spawn_reader(&mut c, gen);
                    in_child = c;
                    rx = nrx;
                    reader = Some(nreader);
                    reader_lost = false;
                    last_video_at = Instant::now();
                    need_copy_epoch = true;
                    clock.obs_audio = None;
                }
                Err(e) => log::warn!("splicer: input restart failed: {e}"),
            }
        }

        let wait = slate_epoch.map_or(Duration::from_millis(50), |epoch| {
            let next =
                Duration::from_millis(u64::from(clock.out_dts.wrapping_sub(slate_base_dts)) + 1);
            next.saturating_sub(epoch.elapsed())
                .min(Duration::from_millis(50))
        });
        if !reader_lost {
            if let Ok((generation, tag)) = rx.recv_timeout(wait) {
                if generation == gen {
                    pending.push_back(tag);
                }
            }
        } else {
            std::thread::sleep(wait);
        }
    }

    // Reap the publisher before joining readers, and drain channels to release blocked sends.
    gen_done.store(true, Ordering::Relaxed);
    kill(&mut in_child);
    out_child.stop();
    drain_and_join(&rx, reader.take());
    slate_on.store(false, Ordering::Relaxed);
    log::info!("splicer: stopped");
    SetupOutcome::Done
}

pub(super) fn should_reopen_input(
    signal: bool,
    reader_lost: bool,
    video_idle: Duration,
    since_attempt: Duration,
) -> bool {
    signal
        && since_attempt >= Duration::from_millis(RESPAWN_MS)
        && (reader_lost || video_idle >= INPUT_IDLE_TIMEOUT)
}

#[allow(clippy::too_many_arguments)]
fn handle_input_tag(
    input: InputTag,
    forced: bool,
    avcc: &AvcC,
    asc: &Asc,
    video_ok: &mut bool,
    audio_ok: &mut bool,
    state: &mut State,
    clock: &mut Clock,
    need_copy_epoch: &mut bool,
    v_epoch: &mut i64,
    last_video_at: &mut Instant,
    skip_rasl: &mut bool,
    ops: &mut Vec<WriteOp>,
) {
    let InputTag { tag, video_only } = input;
    if video_only {
        // A previous reader's incompatible AAC cannot block silence in the published format.
        *audio_ok = true;
    }
    let coded_video = tag.tag_type == 9 && tag_is_video_coded_frame(&tag.data);
    if coded_video {
        // Manual standby and incompatible streams can still have a healthy input reader.
        *last_video_at = Instant::now();
    }
    // Output extradata is fixed: incompatible reconnects must hold the slate, not replace the publisher.
    if tag.tag_type == 9 && tag_is_video_seqhdr(&tag.data) {
        if let Some(new) = parse_video_seqhdr(&tag.data) {
            if avcc.codec() == crate::platforms::VideoCodec::Av1
                && super::enhanced_flv::is_mediamtx_synthetic_av1(&new)
            {
                return;
            }
            *video_ok = new.semantically_eq(avcc);
            if !*video_ok {
                if *state != State::HoldIncompat {
                    log::warn!(
                        "splicer: OBS video changed ({}x{} to {}x{}); holding BRB",
                        avcc.info.width,
                        avcc.info.height,
                        new.info.width,
                        new.info.height
                    );
                }
                *state = State::HoldIncompat;
            } else if *state == State::HoldIncompat && *audio_ok {
                log::info!(
                    "splicer: compatible OBS configuration restored; resuming at the next IDR"
                );
                *state = State::Slate;
            }
        }
        return;
    }
    if tag.tag_type == 9
        && avcc.codec() == crate::platforms::VideoCodec::Av1
        && tag_is_idr(&tag.data, avcc.length_size)
    {
        if let Some(kf_avcc) = super::enhanced_flv::parse_av1_keyframe_seqhdr(&tag.data) {
            *video_ok = kf_avcc.semantically_eq(avcc);
            if !*video_ok {
                if *state != State::HoldIncompat {
                    log::warn!(
                        "splicer: OBS video changed ({}x{} to {}x{}); holding BRB",
                        avcc.info.width,
                        avcc.info.height,
                        kf_avcc.info.width,
                        kf_avcc.info.height
                    );
                }
                *state = State::HoldIncompat;
                return;
            } else if *state == State::HoldIncompat && *audio_ok {
                log::info!(
                    "splicer: compatible OBS configuration restored; resuming at the next IDR"
                );
                *state = State::Slate;
            }
        }
    }
    if tag.tag_type == 8 && tag_is_audio_seqhdr(&tag.data) {
        // Both audio and video must match before leaving HoldIncompat, regardless of header arrival order.
        if let Some(new) = parse_asc(&tag.data) {
            *audio_ok = new.semantically_eq(asc);
            if !*audio_ok {
                if *state != State::HoldIncompat {
                    log::warn!(
                        "splicer: OBS audio changed ({}Hz/{}ch to {}Hz/{}ch); holding BRB",
                        asc.sample_rate,
                        asc.channels,
                        new.sample_rate,
                        new.channels
                    );
                }
                *state = State::HoldIncompat;
            } else if *state == State::HoldIncompat && *video_ok {
                log::info!(
                    "splicer: compatible OBS configuration restored; resuming at the next IDR"
                );
                *state = State::Slate;
            }
        }
        return;
    }
    if tag.tag_type == 8 {
        clock.obs_audio = Some(tag.ts);
    }

    match *state {
        State::HoldIncompat => {}
        State::Slate => {
            if tag.tag_type == 9 && !forced && tag_is_idr(&tag.data, avcc.length_size) {
                // Reassert OBS SPS/PPS before the return IDR.
                let silence = || build_silence(asc.channels);
                emit_resume_idr(&tag, avcc, clock, need_copy_epoch, v_epoch, silence, ops);
                *skip_rasl = avcc.codec() == crate::platforms::VideoCodec::Hevc
                    && super::enhanced_flv::hevc_is_cra(&tag.data, avcc.length_size);
                *state = State::Copy;
                log::info!("splicer: forwarding OBS video from a keyframe");
            }
        }
        State::Copy => {
            if forced {
                *state = State::Slate;
                return;
            }
            match tag.tag_type {
                9 => {
                    if coded_video
                        && !super::enhanced_flv::drop_rasl_after_cra(
                            skip_rasl,
                            &tag.data,
                            avcc.length_size,
                        )
                    {
                        emit_copy_video(tag, avcc, clock, need_copy_epoch, v_epoch, ops);
                        *last_video_at = Instant::now();
                    }
                }
                8 => clock.push_audio(ops, tag.data.into()),
                _ => {}
            }
        }
    }
    if video_only && coded_video && *state == State::Copy {
        clock.fill_audio(ops, || build_silence(asc.channels));
    }
}

pub(super) fn emit_copy_video(
    tag: FlvTag,
    _avcc: &AvcC,
    clock: &mut Clock,
    need_epoch: &mut bool,
    v_epoch: &mut i64,
    ops: &mut Vec<WriteOp>,
) {
    if *need_epoch {
        // A new input process restarts OBS timestamps near zero; bridge onto the existing output clock.
        *v_epoch = if clock.started {
            (clock.out_dts as i64 + clock.frame_dt as i64) - tag.ts as i64
        } else {
            -(tag.ts as i64)
        };
        *need_epoch = false;
    }
    let mut dts = (tag.ts as i64).wrapping_add(*v_epoch).max(0) as u32;
    if clock.started && dts <= clock.out_dts {
        dts = clock.out_dts.wrapping_add(1);
    }
    let cts = read_cts(&tag.data);
    clock.out_dts = dts;
    clock.out_pts_hwm = clock.out_pts_hwm.max(dts.wrapping_add(cts as u32));
    clock.started = true;
    ops.push(WriteOp {
        tag_type: 9,
        ts: dts,
        data: tag.data.into(),
    });
}

pub(super) fn emit_resume_idr(
    tag: &FlvTag,
    avcc: &AvcC,
    clock: &mut Clock,
    need_epoch: &mut bool,
    v_epoch: &mut i64,
    silence: impl FnMut() -> bytes::Bytes,
    ops: &mut Vec<WriteOp>,
) {
    *need_epoch = false;
    let dts = clock.resume_dts(ops, tag.ts, silence);
    *v_epoch = i64::from(dts) - i64::from(tag.ts);
    let cts = read_cts(&tag.data);
    let data = avcc.decorate_keyframe(&tag.data);
    clock.out_dts = dts;
    clock.out_pts_hwm = clock.out_pts_hwm.max(dts.wrapping_add(cts as u32));
    clock.started = true;
    ops.push(WriteOp {
        tag_type: 9,
        ts: dts,
        data: data.into(),
    });
}

fn fail_setup(
    in_child: &mut Child,
    rx: &InputReceiver,
    reader: std::thread::JoinHandle<()>,
    opts: CompositorOpts,
    why: &str,
) -> SetupOutcome {
    log::warn!("splicer: setup failed ({why}); falling back to compositor");
    kill(in_child);
    drain_and_join(rx, Some(reader));
    SetupOutcome::Fallback(Box::new(opts))
}

/// A replacement `_program` publisher primed with the stream headers, or None when it cannot start.
fn restart_publisher(
    ffmpeg: &Path,
    program: &str,
    avcc: &AvcC,
    asc: &Asc,
    headers_ts: u32,
    running: &Arc<AtomicBool>,
) -> Option<(
    crate::job::WatchedChild,
    std::process::ChildStdin,
    Arc<AtomicBool>,
)> {
    let mut child = match spawn_output(ffmpeg, program, avcc.codec()) {
        Ok(child) => child,
        Err(e) => {
            log::warn!("splicer: publisher restart failed: {e}");
            return None;
        }
    };
    let Some(mut stdin) = child.stdin.take() else {
        kill(&mut child);
        return None;
    };
    let child = crate::job::WatchedChild::new(child);
    let done = Arc::new(AtomicBool::new(false));
    spawn_output_watchdog(running.clone(), done.clone(), child.clone());
    if write_preamble(&mut stdin).is_err()
        || write_tag(&mut stdin, 9, headers_ts, &seqhdr_video(avcc)).is_err()
        || write_tag(&mut stdin, 8, headers_ts, &asc.bytes).is_err()
    {
        done.store(true, Ordering::Relaxed);
        child.stop();
        return None;
    }
    Some((child, stdin, done))
}

fn spawn_output_watchdog(
    running: Arc<AtomicBool>,
    gen_done: Arc<AtomicBool>,
    child: crate::job::WatchedChild,
) {
    std::thread::spawn(move || {
        while running.load(Ordering::Relaxed) && !gen_done.load(Ordering::Relaxed) {
            std::thread::sleep(Duration::from_millis(200));
        }
        std::thread::sleep(Duration::from_millis(1200)); // Allow normal teardown to finish first.
        if !gen_done.load(Ordering::Relaxed) {
            child.stop();
        }
    });
}

#[cfg(test)]
mod tests {
    use super::super::avc::parse_avcc;
    use super::super::tests::{sample_avcc, AV1_SEQHDR};
    use super::*;

    const INTER_FRAME: &[u8] = &[0x27, 1, 0, 0, 0, 0, 0, 0, 2, 0x41, 0x80];
    const IDR: &[u8] = &[0x17, 1, 0, 0, 0, 0, 0, 0, 3, 0x65, 0x88, 0x84];

    fn read_fixture(
        video_only: bool,
        tags: &[(u8, &[u8])],
    ) -> (InputReceiver, std::thread::JoinHandle<()>) {
        let mut bytes = Vec::new();
        write_preamble(&mut bytes).unwrap();
        if video_only {
            bytes[4] = 1;
        }
        for &(ty, data) in tags {
            write_tag(&mut bytes, ty, 0, data).unwrap();
        }
        spawn_tag_reader(std::io::Cursor::new(bytes), 0)
    }

    #[test]
    fn setup_skips_only_absent_audio_and_preserves_the_av1_keyframe_gate() {
        let headers = |video_only, tags: &[(u8, &[u8])]| {
            let (rx, reader) = read_fixture(video_only, tags);
            let result = read_headers(&rx, &AtomicBool::new(true), &mut VecDeque::new());
            drain_and_join(&rx, Some(reader));
            result
        };
        let video = seqhdr_video(&parse_avcc(&sample_avcc()).unwrap());
        let (_, silent) = headers(true, &[(9, &video)]).unwrap();
        assert_eq!((silent.sample_rate, silent.channels), (48000, 2));
        assert!(headers(false, &[(9, &video)]).is_err());
        let (_, real) = headers(
            false,
            &[(9, &video), (9, INTER_FRAME), (8, &[0xAF, 0, 0x12, 0x08])],
        )
        .unwrap();
        assert_eq!((real.sample_rate, real.channels), (44100, 1));
        assert!(headers(true, &[(9, &AV1_SEQHDR)]).is_err());
    }

    #[test]
    fn undeclared_audio_needs_a_valid_header_before_replacing_silence() {
        let asc = silent_asc();
        let audio = build_silence(2);
        let (rx, reader) = read_fixture(
            true,
            &[
                (8, &audio),
                (8, &[0xAF, 0]),
                (9, INTER_FRAME),
                (8, &asc.bytes),
                (8, &audio),
                (9, INTER_FRAME),
            ],
        );
        let tags: Vec<_> = rx
            .into_iter()
            .map(|(_, t)| (t.tag.tag_type, t.video_only))
            .collect();
        reader.join().unwrap();
        assert_eq!(tags, [(9, true), (8, false), (8, false), (9, false)]);
    }

    fn collect_input(
        tags: impl Iterator<Item = InputTag>,
        avcc: &AvcC,
        asc: &Asc,
        mut state: State,
        mut audio_ok: bool,
    ) -> (Clock, Vec<WriteOp>) {
        let mut clock = Clock::new(asc.sample_rate, 30);
        clock.started = state == State::HoldIncompat;
        let mut video_ok = true;
        let (mut need_epoch, mut epoch) = (true, 0);
        let mut last_video_at = Instant::now();
        let mut skip_rasl = false;
        let mut ops = Vec::new();
        for tag in tags {
            handle_input_tag(
                tag,
                false,
                avcc,
                asc,
                &mut video_ok,
                &mut audio_ok,
                &mut state,
                &mut clock,
                &mut need_epoch,
                &mut epoch,
                &mut last_video_at,
                &mut skip_rasl,
                &mut ops,
            );
        }
        assert_eq!(state, State::Copy);
        (clock, ops)
    }

    #[test]
    #[ignore = "requires verified FFmpeg in the disposable Contributor checkout"]
    fn video_only_input_switches_from_silence_to_late_aac_without_losing_sync() {
        use super::super::tests::{ff, read_flv_all};

        let dir = tempfile::tempdir().unwrap();
        let source = dir.path().join("source.flv");
        let output = dir.path().join("program.flv");
        let sound = dir.path().join("program.pcm");
        assert!(ff(&[
            "-f",
            "lavfi",
            "-i",
            "testsrc2=size=320x180:rate=30",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=440:sample_rate=48000",
            "-t",
            "2",
            "-c:v",
            "libx264",
            "-g",
            "30",
            "-bf",
            "0",
            "-c:a",
            "aac",
            "-ac",
            "2",
            source.to_str().unwrap(),
        ]));
        let (video, audio, tags) = read_flv_all(&std::fs::read(source).unwrap());
        let mut input = Vec::new();
        write_preamble(&mut input).unwrap();
        input[4] = 1;
        write_tag(&mut input, 9, 0, &seqhdr_video(&video)).unwrap();
        let mut announced = false;
        for tag in tags {
            if tag.tag_type == 8 && !announced {
                if tag.ts < 1000 {
                    continue;
                }
                write_tag(&mut input, 8, tag.ts, &audio).unwrap();
                announced = true;
            }
            write_tag(&mut input, tag.tag_type, tag.ts, &tag.data).unwrap();
        }
        let (rx, reader) = spawn_tag_reader(std::io::Cursor::new(input), 0);
        let mut pending = VecDeque::new();
        let (avcc, asc) = read_headers(&rx, &AtomicBool::new(true), &mut pending).unwrap();
        let tags = pending
            .into_iter()
            .chain(rx.into_iter().map(|(_, tag)| tag));
        let (clock, ops) = collect_input(tags, &avcc, &asc, State::Slate, true);
        reader.join().unwrap();
        assert_eq!(ops.iter().filter(|op| op.tag_type == 9).count(), 60);
        for (i, frame) in ops.iter().filter(|op| op.tag_type == 8).enumerate() {
            assert_eq!(frame.ts, (i as u32 * 1024 * 1000) / 48_000);
        }
        assert!(clock.audio_ts().abs_diff(clock.out_dts) < 60);
        let mut flv = Vec::new();
        write_preamble(&mut flv).unwrap();
        write_tag(&mut flv, 9, 0, &seqhdr_video(&avcc)).unwrap();
        write_tag(&mut flv, 8, 0, &asc.bytes).unwrap();
        assert!(write_ops(&mut flv, &ops));
        std::fs::write(&output, flv).unwrap();
        assert!(ff(&[
            "-xerror",
            "-i",
            output.to_str().unwrap(),
            "-map",
            "0:v:0",
            "-f",
            "null",
            "-",
            "-map",
            "0:a:0",
            "-ac",
            "1",
            "-f",
            "s16le",
            sound.to_str().unwrap(),
        ]));
        let pcm = std::fs::read(sound).unwrap();
        let second = 48_000 * 2;
        assert!(pcm[..second * 9 / 10].iter().all(|&b| b == 0));
        assert!(pcm[second * 11 / 10..].iter().any(|&b| b != 0));
    }

    #[test]
    fn only_h264_skips_the_frame_rate_estimate() {
        let args = |codec| short_probe(codec, "2").collect::<Vec<_>>();
        assert_eq!(args(Some(VideoCodec::H264)), ["-fpsprobesize", "2"]);
        for codec in [Some(VideoCodec::Hevc), Some(VideoCodec::Av1), None] {
            assert!(args(codec).is_empty(), "{codec:?}");
        }
    }

    #[test]
    fn finding_the_first_keyframe_keeps_every_tag_queued() {
        let nal_length_size = parse_avcc(&sample_avcc()).unwrap().length_size;
        let silence = build_silence(2);
        let (rx, reader) = read_fixture(
            false,
            &[(8, &silence), (9, INTER_FRAME), (9, IDR), (9, INTER_FRAME)],
        );
        let mut pending = VecDeque::new();
        let mut find = || {
            let keyframe = first_keyframe(&rx, &mut pending, nal_length_size);
            (keyframe.map(|tag| tag.data), pending.len())
        };
        assert_eq!(find(), (Some(IDR.to_vec()), 3));
        assert_eq!(find(), (Some(IDR.to_vec()), 3), "a queued one is enough");
        drain_and_join(&rx, Some(reader));

        let (rx, reader) = read_fixture(false, &[(9, INTER_FRAME), (8, &silence)]);
        let mut pending = VecDeque::new();
        assert!(first_keyframe(&rx, &mut pending, nal_length_size).is_none());
        assert_eq!(pending.len(), 2);
        drain_and_join(&rx, Some(reader));
    }

    fn read_tags(mut flv: &[u8]) -> Vec<FlvTag> {
        std::iter::from_fn(|| read_tag(&mut flv).unwrap()).collect()
    }

    #[test]
    fn the_program_opens_past_the_analysis_window_and_continues_on_the_same_clock() {
        let avcc = parse_avcc(&sample_avcc()).unwrap();
        let mut keyframe = FlvTag {
            tag_type: 9,
            ts: 7_000,
            data: IDR.to_vec(),
        };
        keyframe.data[4] = 66;
        for sample_rate in [44_100, 48_000] {
            let mut clock = Clock::new(sample_rate, 30);
            let mut out = Vec::new();
            let silence = build_silence(2);
            assert!(open_program(
                &mut out, &keyframe, &avcc, &silence, &mut clock
            ));
            let tags = read_tags(&out);
            let kinds: Vec<_> = tags.iter().map(|tag| tag.tag_type).collect();
            assert_eq!(kinds, [9, 8, 9, 8]);
            assert_eq!((tags[0].ts, tags[1].ts), (0, 0));
            assert_eq!(tags[2].ts, tags[3].ts);
            assert!((PATH_ANALYSIS_MS..PATH_ANALYSIS_MS + 24).contains(&tags[2].ts));
            for video in [&tags[0].data, &tags[2].data] {
                assert!(tag_is_idr(video, avcc.length_size));
                assert_eq!(read_cts(video), 0);
            }
            // Whatever comes next, OBS or the pause screen, starts both tracks together.
            assert!(clock.started);
            assert_eq!(clock.out_dts + clock.frame_dt, clock.audio_ts());
            assert!((21..=24).contains(&(clock.audio_ts() - tags[3].ts)));
        }
    }

    /// Four seconds of OBS, in timestamp order. Each frame ends with its position in the list.
    fn obs_tags(fps: u32, sound_lead: u32) -> Vec<FlvTag> {
        let video = (0..4 * fps).map(|i| {
            let mut data = if i % fps == 0 { IDR } else { INTER_FRAME }.to_vec();
            data[8] += 2;
            (7_000 + i * 1000 / fps, 9, data)
        });
        let audio = (0..187).map(|i| (7_000 - sound_lead + i * 64 / 3, 8, vec![0xAF, 1]));
        let mut tags: Vec<_> = video.chain(audio).collect();
        tags.sort_by_key(|&(ts, tag_type, _)| (ts, tag_type));
        let marked = tags.into_iter().enumerate();
        marked
            .map(|(i, (ts, tag_type, mut data))| {
                data.extend((i as u16).to_be_bytes());
                FlvTag { tag_type, ts, data }
            })
            .collect()
    }

    #[test]
    fn sound_and_picture_keep_the_distance_obs_gave_them() {
        let avcc = parse_avcc(&sample_avcc()).unwrap();
        let asc = silent_asc();
        let silence = build_silence(2);
        let cases = [30, 60].into_iter().flat_map(|fps| {
            (1..=22).flat_map(move |lead| [1_100, 1_137, 1_174].map(|pause| (fps, lead, pause)))
        });
        for (fps, sound_lead, pause) in cases {
            let case = format!("{fps} fps, sound {sound_lead} ms ahead, paused at {pause} ms");
            let tags = obs_tags(fps, sound_lead);
            let sent: Vec<_> = tags.iter().map(|tag| i64::from(tag.ts)).collect();
            let keyframe = tags.iter().find(|tag| tag.tag_type == 9).unwrap();
            let mut clock = Clock::new(48_000, fps);
            assert!(open_program(
                &mut Vec::new(),
                keyframe,
                &avcc,
                &silence,
                &mut clock
            ));
            let first_audio = clock.a_idx;
            let (mut video_ok, mut audio_ok, mut state) = (true, true, State::Slate);
            let (mut need_epoch, mut epoch, mut skip_rasl) = (true, 0, false);
            let mut last_video_at = Instant::now();
            let (mut before, mut ops) = (Vec::new(), Vec::new());
            for tag in tags {
                let at = tag.ts.saturating_sub(7_000);
                let forced = (pause..2_500).contains(&at);
                if forced && tag.tag_type == 9 {
                    clock.fill_audio(&mut ops, || silence.clone());
                    clock.out_dts += 1000 / fps;
                    ops.push(WriteOp {
                        tag_type: 9,
                        ts: clock.out_dts,
                        data: silence.clone(),
                    });
                    clock.fill_audio(&mut ops, || silence.clone());
                }
                if at >= 2_500 && before.is_empty() {
                    before = std::mem::take(&mut ops);
                }
                let video_only = false;
                handle_input_tag(
                    InputTag { tag, video_only },
                    forced,
                    &avcc,
                    &asc,
                    &mut video_ok,
                    &mut audio_ok,
                    &mut state,
                    &mut clock,
                    &mut need_epoch,
                    &mut epoch,
                    &mut last_video_at,
                    &mut skip_rasl,
                    &mut ops,
                );
            }

            let of = |tag_type| {
                let both = before.iter().chain(&ops);
                both.filter(move |op| op.tag_type == tag_type)
                    .map(|op| op.ts)
                    .collect::<Vec<_>>()
            };
            for pair in of(9).windows(2) {
                let step = pair[1].saturating_sub(pair[0]);
                assert!((8..=50).contains(&step), "{case}: picture jumps {pair:?}");
            }
            for (i, ts) in (first_audio..).zip(of(8)) {
                assert_eq!(u64::from(ts), i * 64 / 3, "{case}: sound has a hole");
            }
            for part in [&before, &ops] {
                let moved = |tag_type| {
                    let frames = part
                        .iter()
                        .filter(|op| op.tag_type == tag_type && op.data != silence);
                    let moves = frames.map(|op| {
                        let mark = u16::from_be_bytes(*op.data.last_chunk().unwrap());
                        i64::from(op.ts) - sent[usize::from(mark)]
                    });
                    let moves: Vec<_> = moves.collect();
                    assert!(moves.len() >= 30, "{case}: {} frames", moves.len());
                    (*moves.iter().min().unwrap(), *moves.iter().max().unwrap())
                };
                let (picture, sound) = (moved(9), moved(8));
                assert!(
                    sound.0 >= picture.1 - 2 && sound.1 <= picture.0 + 2,
                    "{case}: picture moved {picture:?} ms and sound {sound:?} ms"
                );
            }
        }
    }

    #[test]
    fn input_waits_until_the_destinations_have_connected() {
        let (tx, rx) = std::sync::mpsc::sync_channel(8);
        for ts in 1..=3 {
            let tag = FlvTag {
                tag_type: 9,
                ts,
                data: INTER_FRAME.to_vec(),
            };
            let video_only = false;
            tx.send((0, InputTag { tag, video_only })).unwrap();
        }
        let mut pending = VecDeque::new();
        let checks = std::cell::Cell::new(0);
        let start = Instant::now();
        hold_until_connected(
            &rx,
            &mut pending,
            || true,
            || {
                checks.set(checks.get() + 1);
                usize::from(checks.get() > 1) + usize::from(checks.get() > 3)
            },
        );
        assert!((CONNECT_SETTLE..CONNECT_DEADLINE).contains(&start.elapsed()));
        assert!(checks.get() > 4, "the second destination counts too");
        let queued: Vec<_> = pending.iter().map(|input| input.tag.ts).collect();
        assert_eq!(queued, [1, 2, 3]);

        let start = Instant::now();
        hold_until_connected(&rx, &mut pending, || false, || 0);
        assert!(
            start.elapsed() < CONNECT_SETTLE,
            "a stopped live waits for nobody"
        );
        hold_until_connected(&rx, &mut pending, || true, || 0);
        assert!(start.elapsed() >= CONNECT_DEADLINE);
        drop(tx);
    }

    #[test]
    #[ignore = "requires verified FFmpeg in the disposable Contributor checkout"]
    fn the_publisher_forwards_the_opening_frames_without_waiting_for_more_input() {
        use super::super::tests::{ff, read_flv_all};

        // Parameter sets that announce reordered frames, and ones that do not.
        for b_frames in ["2", "0"] {
            let dir = tempfile::tempdir().unwrap();
            let source = dir.path().join("source.flv");
            assert!(ff(&[
                "-f",
                "lavfi",
                "-i",
                "testsrc2=size=320x180:rate=30:duration=0.5",
                "-f",
                "lavfi",
                "-i",
                "sine=sample_rate=48000:duration=0.5",
                "-c:v",
                "libx264",
                "-bf",
                b_frames,
                "-c:a",
                "aac",
                "-ac",
                "2",
                source.to_str().unwrap(),
            ]));
            let (avcc, asc, tags) = read_flv_all(&std::fs::read(source).unwrap());
            let mut keyframe = tags
                .into_iter()
                .find(|tag| tag.tag_type == 9 && tag_is_idr(&tag.data, avcc.length_size))
                .unwrap();
            keyframe.data[4] = 66;

            let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
            let address = listener.local_addr().unwrap();
            let (tx, received) = std::sync::mpsc::channel();
            std::thread::spawn(move || {
                let mut socket = BufReader::new(listener.accept().unwrap().0);
                read_flv_header(&mut socket).unwrap();
                while let Ok(Some(tag)) = read_tag(&mut socket) {
                    if tag_is_video_coded_frame(&tag.data) && tag.tag_type == 9 {
                        let _ = tx.send(tag.ts);
                    }
                }
            });
            let mut publisher = spawn_output(
                Path::new("ffmpeg"),
                &format!("tcp://{address}"),
                VideoCodec::H264,
            )
            .unwrap();
            let mut stdin = publisher.stdin.take().unwrap();
            write_preamble(&mut stdin).unwrap();
            write_tag(&mut stdin, 9, 0, &seqhdr_video(&avcc)).unwrap();
            write_tag(&mut stdin, 8, 0, &asc).unwrap();
            let mut clock = Clock::new(48_000, 30);
            let opened = open_program(&mut stdin, &keyframe, &avcc, &build_silence(2), &mut clock);
            let next = || received.recv_timeout(Duration::from_secs(10));
            let times = (next(), next());
            kill(&mut publisher);
            assert!(opened);
            let (Ok(first), Ok(second)) = times else {
                panic!(
                    "the publisher held the opening frames back: {b_frames} B-frames, {times:?}"
                );
            };
            assert!(second - first >= PATH_ANALYSIS_MS, "{first} {second}");
        }
    }

    #[test]
    fn video_only_reconnect_recovers_from_an_audio_mismatch_at_the_next_idr() {
        let avcc = parse_avcc(&sample_avcc()).unwrap();
        let asc = parse_asc(&[0xAF, 0, 0x12, 0x08]).unwrap();
        let (rx, reader) = read_fixture(
            true,
            &[
                (9, &seqhdr_video(&avcc)),
                (9, INTER_FRAME),
                (9, IDR),
                (8, &silent_asc().bytes),
                (8, &build_silence(2)),
                (9, IDR),
                (8, &asc.bytes),
                (9, INTER_FRAME),
                (9, IDR),
                (8, &build_silence(1)),
            ],
        );
        let (_, ops) = collect_input(
            rx.into_iter().map(|(_, tag)| tag),
            &avcc,
            &asc,
            State::HoldIncompat,
            false,
        );
        reader.join().unwrap();
        let video: Vec<_> = ops.iter().filter(|op| op.tag_type == 9).collect();
        assert_eq!(video.len(), 2);
        assert!(video
            .iter()
            .all(|op| tag_is_idr(&op.data, avcc.length_size)));
        let audio: Vec<_> = ops.iter().filter(|op| op.tag_type == 8).collect();
        assert_eq!(
            audio.len(),
            5,
            "two silent frames for each return, then OBS"
        );
        assert!(audio.iter().all(|op| op.data == build_silence(1)));
    }
}
