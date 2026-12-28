//! A continuously paced program encoder keeps destination connections alive while OBS reconnects.
//! Each emitted frame consumes matching PCM; buffered video and audio drain together.
//! Use binary process pipes rather than the line-oriented Tauri shell; audio enters over loopback TCP.

use std::collections::VecDeque;
use std::io::{Read, Write};
use std::net::TcpListener;
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{Receiver, RecvTimeoutError, SyncSender, TryRecvError, TrySendError};
use std::sync::Arc;
use std::time::{Duration, Instant};

use bytes::Bytes;
use tauri::{AppHandle, Emitter, Manager};

use crate::engine::{self, ProgramSpec};
use crate::queue_probe::{QueueProbe, Timed};
use crate::scene_crops::Program;
use crate::telemetry::AppError;
use crate::AppState;

fn capture_compositor_error(app: &AppHandle, code: &str, retryable: bool) {
    let state = app.state::<AppState>();
    let operation_id = state.engine.lock().unwrap().operation_id.clone();
    state.telemetry.capture_error(
        AppError::new(code, "compositor", retryable, None),
        operation_id.as_deref(),
        true,
        "error",
    );
}

/// Briefly freeze the last frame to bridge small input stalls before showing the slate.
const HOLD_MS: u64 = 500;
const RESPAWN_MS: u64 = 1500;

#[derive(Clone)]
pub enum Slate {
    /// A pre-rasterized yuv420p frame.
    Still(Bytes),
    Video {
        path: String,
        has_audio: bool,
        /// The matrix of its colours, as the `scale` filter takes it.
        matrix: &'static str,
        /// Its width over its height, or None when FFmpeg did not say.
        shape: Option<f64>,
    },
}

impl Slate {
    pub fn still(frame: &image::RgbImage) -> Self {
        Self::Still(rgb_to_yuv420(frame).into())
    }
}

pub struct CompositorOpts {
    pub input_aac: Arc<AtomicBool>,
    pub source_cache: crate::gpu_pipeline::SourceCache,
    pub spec: ProgramSpec,
    pub hw_codec: Option<String>,
    pub slate: Slate,
    /// Manual pause replaces program audio as well as video, preventing microphone exposure.
    pub force_slate: Arc<AtomicBool>,
    /// The config the stream started with; a save during the stream must not move the ingest.
    pub config: crate::config::AppConfig,
    pub program: std::sync::mpsc::Sender<Program>,
    /// Some encoder changes its crop with the program, so it needs that news before the picture.
    pub follows_program: Arc<AtomicBool>,
}

/// OBS leaves up to 250 frames between keyframes on its own, more than ten seconds at 24 fps.
const FIRST_PICTURE_TIMEOUT: Duration = Duration::from_secs(20);

enum GenExit {
    Stop,
    EncoderDied,
    VideoStalled,
    SetupFailed,
}

pub(crate) use crate::media_tools::ffmpeg_path;

fn spawn_ff(
    ffmpeg: &std::path::Path,
    args: &[String],
    pipe_out: bool,
    tag: Option<&'static str>,
) -> std::io::Result<Child> {
    let mut cmd = Command::new(ffmpeg);
    cmd.args(args);
    if pipe_out {
        cmd.stdout(Stdio::piped()).stdin(Stdio::null());
    } else {
        cmd.stdin(Stdio::piped()).stdout(Stdio::null());
    }
    let pcm = args.last().is_some_and(|arg| arg == "pipe:2");
    if tag.is_some() || pcm {
        cmd.stderr(Stdio::piped());
    } else {
        cmd.stderr(Stdio::null());
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    let mut child = cmd.spawn()?;
    crate::job::adopt_live(&child);
    if let Some(tag) = tag {
        let Some(err) = child.stderr.take() else {
            return Ok(child);
        };
        std::thread::spawn(move || {
            use std::io::BufRead;
            for line in std::io::BufReader::new(err).lines().map_while(Result::ok) {
                let t = line.trim();
                if !t.is_empty() {
                    log::warn!("compositor/{tag}: {t}");
                }
            }
        });
    }
    Ok(child)
}

fn kill(child: &mut Child) {
    let _ = child.kill();
    let _ = child.wait();
}

struct FrameSource {
    rx: Receiver<Timed<Bytes>>,
    child: Child,
}

struct ByteSource {
    rx: Receiver<Timed<Bytes>>,
    child: Option<Child>,
}
impl Drop for ByteSource {
    fn drop(&mut self) {
        if let Some(child) = &mut self.child {
            kill(child)
        }
    }
}
impl Drop for FrameSource {
    fn drop(&mut self) {
        kill(&mut self.child)
    }
}

fn spawn_frame_source(
    ffmpeg: &std::path::Path,
    args: &[String],
    fsize: usize,
    tag: Option<&'static str>,
) -> std::io::Result<FrameSource> {
    let mut child = spawn_ff(ffmpeg, args, true, tag)?;
    let mut out = child.stdout.take().unwrap();
    let (tx, rx) = std::sync::mpsc::sync_channel(4);
    let probe = QueueProbe::new("decoder/video");
    let pool = crate::frame_pool::FramePool::new(fsize, 8);
    std::thread::spawn(move || loop {
        let mut frame = pool.take();
        if out.read_exact(frame.as_mut_slice()).is_err() {
            return;
        }
        if tx.send(probe.track(frame.freeze())).is_err() {
            return;
        }
    });
    Ok(FrameSource { rx, child })
}

fn spawn_byte_source(ffmpeg: &std::path::Path, args: &[String]) -> std::io::Result<ByteSource> {
    let mut child = spawn_ff(ffmpeg, args, true, None)?;
    let out = child.stdout.take().unwrap();
    Ok(pcm_source(out, Some(child)))
}

fn pcm_source(mut out: impl Read + Send + 'static, child: Option<Child>) -> ByteSource {
    let (tx, rx) = std::sync::mpsc::sync_channel(64);
    let probe = QueueProbe::new("decoder/audio");
    std::thread::spawn(move || {
        let pool = crate::frame_pool::FramePool::new(4096, 16);
        loop {
            let mut buf = pool.take();
            match out.read(buf.as_mut_slice()) {
                Ok(0) | Err(_) => return,
                Ok(n) => {
                    if tx.send(probe.track(buf.freeze().slice(..n))).is_err() {
                        return;
                    }
                }
            }
        }
    });
    ByteSource { rx, child }
}

fn spawn_input(
    ffmpeg: &std::path::Path,
    cfg: &crate::config::AppConfig,
    spec: &ProgramSpec,
    paired: bool,
) -> std::io::Result<(FrameSource, Option<ByteSource>)> {
    let mut video = spawn_frame_source(
        ffmpeg,
        &engine::ffmpeg_args_for_decoder(cfg, spec, paired),
        spec.frame_size(),
        (!paired).then_some("decoder"),
    )?;
    let audio = if paired {
        Some(pcm_source(
            video.child.stderr.take().expect("PCM pipe"),
            None,
        ))
    } else {
        spawn_byte_source(ffmpeg, &engine::ffmpeg_args_for_audio_decoder(cfg)).ok()
    };
    Ok((video, audio))
}

fn drain_frames(src: &mut Option<FrameSource>, mut on_frame: impl FnMut(Bytes)) -> (usize, bool) {
    let Some(s) = src.as_mut() else {
        return (0, false);
    };
    let mut got = 0usize;
    let mut dead = false;
    loop {
        match s.rx.try_recv() {
            Ok(f) => {
                got += 1;
                on_frame(f.into_inner());
            }
            Err(TryRecvError::Empty) => break,
            Err(TryRecvError::Disconnected) => {
                dead = true;
                break;
            }
        }
    }
    if dead {
        drop(src.take());
    }
    (got, dead)
}

/// Keeps the sound of the newest `pictures`, `frame` bytes each. Returns how many older ones lost theirs
/// and whether the source ended.
fn drain_audio(
    src: &mut Option<ByteSource>,
    fifo: &mut VecDeque<u8>,
    frame: usize,
    pictures: usize,
) -> (usize, bool) {
    let Some(s) = src.as_mut() else {
        return (0, false);
    };
    let mut dead = false;
    loop {
        match s.rx.try_recv() {
            Ok(chunk) => fifo.extend(chunk.into_inner()),
            Err(TryRecvError::Empty) => break,
            Err(TryRecvError::Disconnected) => {
                dead = true;
                break;
            }
        }
    }
    let lost = fifo.len().div_ceil(frame).saturating_sub(pictures);
    fifo.drain(..lost * frame);
    if dead {
        drop(src.take());
    }
    (lost, dead)
}

/// Program sound and the picture each part of it belongs to. The decoder repeats its first picture over
/// the time it waited for a keyframe, so the two stay together by position alone.
struct Pairing {
    /// Sound of one picture, in bytes.
    frame: usize,
    /// Pictures whose sound is kept. Three seconds absorb decoder jitter.
    kept: usize,
    /// Pictures still to come whose sound was dropped. They are skipped too.
    lost: usize,
}

impl Pairing {
    fn read(&mut self, src: &mut Option<ByteSource>, fifo: &mut VecDeque<u8>) -> bool {
        let (lost, dead) = drain_audio(src, fifo, self.frame, self.kept);
        self.lost += lost;
        dead
    }

    /// Whether the picture that just came still has its sound.
    fn has_sound(&mut self) -> bool {
        match self.lost.checked_sub(1) {
            Some(rest) => {
                self.lost = rest;
                false
            }
            None => true,
        }
    }

    /// The next picture to show. FFmpeg stops at whichever pipe nobody empties, and a keyframe can be
    /// seconds away, so the wait reads the sound as well.
    fn wait(
        &mut self,
        video: &Receiver<Timed<Bytes>>,
        audio: &mut Option<ByteSource>,
        fifo: &mut VecDeque<u8>,
    ) -> Result<Timed<Bytes>, RecvTimeoutError> {
        loop {
            self.read(audio, fifo);
            let picture = video.recv_timeout(Duration::from_millis(150))?;
            if self.has_sound() {
                return Ok(picture);
            }
        }
    }

    /// Starts over with `pictures` in the buffer after either decoder respawns.
    fn repair(&mut self, fifo: &mut VecDeque<u8>, pictures: usize) {
        fifo.resize(pictures * self.frame, 0);
        self.lost = 0;
    }
}

fn take_audio(fifo: &mut VecDeque<u8>, pool: &crate::frame_pool::FramePool) -> Bytes {
    let mut frame = pool.take();
    let out = frame.as_mut_slice();
    let n = out.len();
    let avail = fifo.len().min(n);
    if avail > 0 {
        let (front, back) = fifo.as_slices();
        let front_len = front.len().min(avail);
        out[..front_len].copy_from_slice(&front[..front_len]);
        let back_len = avail - front_len;
        if back_len > 0 {
            out[front_len..avail].copy_from_slice(&back[..back_len]);
        }
        fifo.drain(..avail);
    }
    out[avail..].fill(0);
    frame.freeze()
}

/// Limited-range YUV black: Y=16, U=V=128.
fn black_frame(spec: &ProgramSpec) -> Vec<u8> {
    let ysize = (spec.w as usize) * (spec.h as usize);
    let mut f = vec![128u8; spec.frame_size()];
    for p in f.iter_mut().take(ysize) {
        *p = 16;
    }
    f
}

/// Convert a slate once to BT.709 limited-range yuv420p, the colours OBS sends by default.
fn rgb_to_yuv420(rgb: &image::RgbImage) -> Vec<u8> {
    let (w, h) = (rgb.width() as usize, rgb.height() as usize);
    let mut out = vec![0u8; w * h * 3 / 2];
    let (cw, ch) = (w / 2, h / 2);
    let y_size = w * h;
    let c_size = cw * ch;
    let pixels = rgb.as_raw();
    for (luma, p) in out[..y_size].iter_mut().zip(pixels.chunks_exact(3)) {
        *luma = (0.183 * p[0] as f32 + 0.614 * p[1] as f32 + 0.062 * p[2] as f32 + 16.0)
            .clamp(16.0, 235.0) as u8;
    }
    for cy in 0..ch {
        for cx in 0..cw {
            let (mut rs, mut gs, mut bs) = (0f32, 0f32, 0f32);
            for dy in 0..2 {
                for dx in 0..2 {
                    let p = &pixels[((cy * 2 + dy) * w + cx * 2 + dx) * 3..];
                    rs += p[0] as f32;
                    gs += p[1] as f32;
                    bs += p[2] as f32;
                }
            }
            let (r, g, b) = (rs / 4.0, gs / 4.0, bs / 4.0);
            let u = (-0.101 * r - 0.338 * g + 0.439 * b + 128.0).clamp(16.0, 240.0) as u8;
            let v = (0.439 * r - 0.399 * g - 0.040 * b + 128.0).clamp(16.0, 240.0) as u8;
            out[y_size + cy * cw + cx] = u;
            out[y_size + c_size + cy * cw + cx] = v;
        }
    }
    out
}

/// The pause screen as viewers get it.
pub fn load_slate_still(
    app: &AppHandle,
    spec: &ProgramSpec,
    path: Option<&std::path::Path>,
) -> image::RgbImage {
    let candidate = path.map(|p| p.to_path_buf()).or_else(|| {
        app.path()
            .app_config_dir()
            .ok()
            .map(|d| d.join("brb-slate.png"))
    });
    if let Some(p) = candidate {
        if let Ok(img) = crate::pause_card::open_picture(&p) {
            return img
                .resize_to_fill(spec.w, spec.h, image::imageops::FilterType::Triangle)
                .to_rgb8();
        }
    }
    log::warn!("compositor: missing or invalid slate; using a solid color");
    image::RgbImage::from_pixel(spec.w, spec.h, image::Rgb([20, 16, 10]))
}

/// Wait for real OBS content before first publishing; keep output continuous afterward.
pub async fn run(
    app: AppHandle,
    running: Arc<AtomicBool>,
    has_signal: Arc<AtomicBool>,
    slate_on: Arc<AtomicBool>,
    opts: CompositorOpts,
) {
    let _ = tauri::async_runtime::spawn_blocking(move || {
        let Some(ffmpeg) = ffmpeg_path() else {
            log::error!("compositor: ffmpeg sidecar not found");
            capture_compositor_error(&app, "compositor_ffmpeg_missing", false);
            return;
        };
        let cfg = opts.config.clone();
        let spec = opts.spec;
        log::info!(
            "compositor: {}x{}@{} {}kbps hw={:?} slate={}",
            spec.w,
            spec.h,
            spec.fps,
            spec.video_kbps,
            opts.hw_codec,
            match &opts.slate {
                Slate::Still(_) => "image",
                Slate::Video { .. } => "video",
            },
        );

        let still = match &opts.slate {
            Slate::Still(f) => f.clone(),
            Slate::Video { .. } => {
                let solid = image::RgbImage::from_pixel(spec.w, spec.h, image::Rgb([20, 16, 10]));
                rgb_to_yuv420(&solid).into()
            }
        };

        let mut restarts = VecDeque::new();
        while running.load(Ordering::Relaxed) {
            let exit = generation(
                &ffmpeg,
                &cfg,
                &spec,
                &opts,
                &still,
                &running,
                &has_signal,
                &slate_on,
            );
            match exit {
                GenExit::Stop => break,
                GenExit::EncoderDied | GenExit::VideoStalled => {
                    let delay = next_restart(&mut restarts, Instant::now());
                    if matches!(exit, GenExit::VideoStalled) {
                        let _ = app.emit("engine://video-stalled", ());
                    }
                    log::warn!("compositor: program encoder exited, restarting in {delay:?}");
                    capture_compositor_error(&app, "compositor_encoder_died", true);
                    crate::wake::wait(&running, delay);
                }
                GenExit::SetupFailed => {
                    capture_compositor_error(&app, "compositor_setup_failed", true);
                    std::thread::sleep(Duration::from_secs(2));
                }
            }
        }
        slate_on.store(false, Ordering::Relaxed);
        log::info!("compositor: stopped");
    })
    .await;
}

fn next_restart(restarts: &mut VecDeque<Instant>, now: Instant) -> Duration {
    const WINDOW: Duration = Duration::from_secs(60);
    const MAX_RESTARTS: usize = 5;
    while restarts
        .front()
        .is_some_and(|t| now.duration_since(*t) >= WINDOW)
    {
        restarts.pop_front();
    }
    let mut next = now + Duration::from_millis(500 << restarts.len().min(4));
    if restarts.len() == MAX_RESTARTS {
        next = next.max(restarts.pop_front().unwrap() + WINDOW);
    }
    restarts.push_back(next);
    next.duration_since(now)
}

fn video_capacity(bytes: usize, fps: usize) -> usize {
    fps.min((96 * 1024 * 1024) / bytes.max(1)).max(1)
}

fn video_stalled(elapsed_ms: u64, dropped: u64, fps: u64) -> bool {
    elapsed_ms >= 5000 && dropped >= fps
}

#[allow(clippy::too_many_arguments)]
fn generation(
    ffmpeg: &std::path::Path,
    cfg: &crate::config::AppConfig,
    spec: &ProgramSpec,
    opts: &CompositorOpts,
    still: &Bytes,
    running: &Arc<AtomicBool>,
    has_signal: &AtomicBool,
    slate_on: &AtomicBool,
) -> GenExit {
    let fsize = spec.frame_size();
    let abpf = spec.audio_bytes_per_frame();
    let mut pairing = Pairing {
        frame: abpf,
        kept: 3 * spec.fps as usize,
        lost: 0,
    };

    while !has_signal.load(Ordering::Relaxed) {
        if !running.load(Ordering::Relaxed) {
            return GenExit::Stop;
        }
        crate::wake::wait_while(Duration::from_secs(1), || {
            running.load(Ordering::Relaxed) && !has_signal.load(Ordering::Acquire)
        });
    }

    // Do not publish before receiving the first real frame.
    let mut paired = opts.input_aac.load(Ordering::Acquire);
    let (video, mut asrc) = match spawn_input(ffmpeg, cfg, spec, paired) {
        Ok(pair) => pair,
        Err(e) => {
            log::warn!("compositor: decoder could not start: {e}");
            return GenExit::SetupFailed;
        }
    };
    let mut vsrc = Some(video);
    let mut a_spawned_at = Instant::now();
    let mut a_fast_deaths = 0u32;
    let mut afifo: VecDeque<u8> = VecDeque::new();

    let first = {
        let mut deadline = Instant::now() + FIRST_PICTURE_TIMEOUT;
        loop {
            if !running.load(Ordering::Relaxed) {
                drop(vsrc.take());
                drop(asrc.take());
                return GenExit::Stop;
            }
            match vsrc
                .as_ref()
                .map(|s| pairing.wait(&s.rx, &mut asrc, &mut afifo))
            {
                Some(Ok(f)) => break f,
                Some(Err(RecvTimeoutError::Timeout)) => {
                    if Instant::now() > deadline {
                        log::warn!("compositor: decoder produced no frame in time; retrying");
                        drop(vsrc.take());
                        drop(asrc.take());
                        return GenExit::SetupFailed;
                    }
                }
                _ if paired => {
                    drop(vsrc.take());
                    drop(asrc.take());
                    paired = false;
                    let Ok((video, audio)) = spawn_input(ffmpeg, cfg, spec, false) else {
                        return GenExit::SetupFailed;
                    };
                    vsrc = Some(video);
                    asrc = audio;
                    pairing.repair(&mut afifo, 0);
                    deadline = Instant::now() + FIRST_PICTURE_TIMEOUT;
                }
                _ => {
                    log::warn!("compositor: decoder exited before the first frame; retrying");
                    drop(vsrc.take());
                    drop(asrc.take());
                    return GenExit::SetupFailed;
                }
            }
        }
    };
    log::info!("compositor: first OBS frame received; starting program encoder");

    let listener = match TcpListener::bind(("127.0.0.1", 0)) {
        Ok(l) => l,
        Err(e) => {
            log::error!("compositor: audio listener failed: {e}");
            drop(vsrc.take());
            drop(asrc.take());
            return GenExit::SetupFailed;
        }
    };
    let port = listener.local_addr().map(|a| a.port()).unwrap_or(0);
    let enc_args = engine::ffmpeg_args_for_encoder(cfg, spec, opts.hw_codec.as_deref(), port);
    let mut enc = match spawn_ff(ffmpeg, &enc_args, false, Some("encoder")) {
        Ok(c) => c,
        Err(e) => {
            log::error!("compositor: encoder could not start: {e}");
            drop(vsrc.take());
            drop(asrc.take());
            return GenExit::SetupFailed;
        }
    };
    // Separate audio/video writers avoid deadlock while FFmpeg probes inputs sequentially.
    let mut ein = enc.stdin.take().unwrap();
    let output_clock = Instant::now();
    let last_written = Arc::new(std::sync::atomic::AtomicU64::new(0));
    let written = last_written.clone();
    let mut dropped_pairs = 0u64;
    let enc = crate::job::WatchedChild::new(enc);
    let (vtx, vrx): (SyncSender<Bytes>, Receiver<Bytes>) = std::sync::mpsc::sync_channel(8);
    std::thread::spawn(move || {
        for f in vrx {
            if ein.write_all(&f).is_err() {
                return;
            }
            written.store(output_clock.elapsed().as_millis() as u64, Ordering::Relaxed);
        }
    });
    // A blocked pipe write cannot observe cancellation; the watchdog kills a stalled encoder.
    let gen_done = Arc::new(AtomicBool::new(false));
    {
        let (run_w, done_w, enc_killer) = (running.clone(), gen_done.clone(), enc.clone());
        std::thread::spawn(move || {
            while run_w.load(Ordering::Relaxed) && !done_w.load(Ordering::Relaxed) {
                std::thread::sleep(Duration::from_millis(200));
            }
            std::thread::sleep(Duration::from_millis(1200)); // Allow normal teardown to finish first.
            if !done_w.load(Ordering::Relaxed) {
                enc_killer.stop();
            }
        });
    }
    // FFmpeg opens video before audio; accept must stay nonblocking until video starts flowing.
    // Catch-up silence aligns audio PTS zero with frames emitted before the connection.
    let _ = listener.set_nonblocking(true);
    let mut audio_tx: Option<SyncSender<Bytes>> = None;
    let mut audio_backlog_frames: u64 = 0; // Frames emitted before audio connected.
    let accept_deadline = Instant::now() + Duration::from_secs(15);

    let tick_ns: u64 = 1_000_000_000 / (spec.fps as u64);
    let frame_limit = video_capacity(fsize, spec.fps as usize);
    let mut frames: VecDeque<Bytes> = VecDeque::with_capacity(frame_limit + 8);
    let mut slate_afifo: VecDeque<u8> = VecDeque::new();
    let mut slate_vsrc: Option<FrameSource> = None;
    let mut slate_asrc: Option<ByteSource> = None;
    let mut slate_frame = still.clone();
    let mut last_out = Bytes::from(black_frame(spec));
    let mut last_arrival = Instant::now();
    let mut last_respawn = Instant::now();
    let mut last_slate_spawn: Option<Instant> = None;
    let mut brb_active = false;
    let mut drift_logged = false;

    frames.push_back(first.into_inner());

    let clock = Instant::now();
    let mut emitted: u64 = 0;
    // The encoder counts the time of the program in the frames it gets.
    let mut sent: u64 = 0;
    let tell = |paused: bool, sent: u64| {
        let from_ms = (sent * 1000 / u64::from(spec.fps)) as i64;
        let _ = opts.program.send(if paused {
            Program::Pause { from_ms }
        } else {
            Program::Obs {
                from_ms,
                offset_ms: None,
            }
        });
    };
    tell(false, sent);
    let silence = Bytes::from(vec![0; abpf]);
    let pcm = crate::frame_pool::FramePool::new(abpf, 16);

    let exit = 'generation: loop {
        if !running.load(Ordering::Relaxed) {
            break GenExit::Stop;
        }

        if audio_tx.is_none() {
            match listener.accept() {
                Ok((s, _)) => {
                    // Windows accepts inherit nonblocking mode; reset it before write_all under load.
                    let _ = s.set_nonblocking(false);
                    let _ = s.set_nodelay(true);
                    let mut sock = s;
                    // Ten seconds absorb encoder stalls; overflowing this queue restarts the generation.
                    let (tx, rx): (SyncSender<Bytes>, Receiver<Bytes>) =
                        std::sync::mpsc::sync_channel(10 * spec.fps as usize);
                    std::thread::spawn(move || {
                        for chunk in rx {
                            if sock.write_all(&chunk).is_err() {
                                return;
                            }
                        }
                    });
                    let silence = vec![0u8; (audio_backlog_frames as usize) * abpf];
                    if !silence.is_empty() {
                        let _ = tx.send(silence.into());
                    }
                    audio_tx = Some(tx);
                    log::info!("compositor: encoder connected; program is live");
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    if Instant::now() > accept_deadline {
                        log::error!("compositor: encoder did not connect to audio within 15s");
                        break GenExit::EncoderDied;
                    }
                }
                Err(e) => {
                    log::error!("compositor: audio accept failed: {e}");
                    break GenExit::EncoderDied;
                }
            }
        }

        let (got, v_dead) = drain_frames(&mut vsrc, |f| {
            if pairing.has_sound() {
                frames.push_back(f);
            }
        });
        if got > 0 {
            last_arrival = Instant::now();
        }
        let a_dead = pairing.read(&mut asrc, &mut afifo);
        // Trim the oldest video/audio pair together when clock drift exceeds buffer headroom.
        while frames.len() > frame_limit {
            frames.pop_front();
            let audio_to_drop = abpf.min(afifo.len());
            if audio_to_drop > 0 {
                afifo.drain(..audio_to_drop);
            }
            if !drift_logged {
                drift_logged = true;
                log::info!("compositor: trimming buffered clock drift");
            }
        }

        // Back off repeated immediate audio exits, which may indicate input without an audio track.
        if paired && (a_dead || v_dead) {
            drop(vsrc.take());
            drop(asrc.take());
            paired = false;
        }
        if a_dead {
            if a_spawned_at.elapsed() < Duration::from_secs(2) {
                a_fast_deaths = a_fast_deaths.saturating_add(1);
            } else {
                a_fast_deaths = 0;
            }
        }
        let sig_now = has_signal.load(Ordering::Relaxed);
        if vsrc.is_none() && sig_now && last_respawn.elapsed() >= Duration::from_millis(RESPAWN_MS)
        {
            last_respawn = Instant::now();
            vsrc = spawn_frame_source(
                ffmpeg,
                &engine::ffmpeg_args_for_decoder(cfg, spec, false),
                fsize,
                Some("decoder"),
            )
            .ok();
            pairing.repair(&mut afifo, frames.len());
        }
        let a_wait = if a_fast_deaths >= 2 {
            Duration::from_secs(30)
        } else {
            Duration::from_millis(RESPAWN_MS)
        };
        if asrc.is_none() && sig_now && a_spawned_at.elapsed() >= a_wait {
            a_spawned_at = Instant::now();
            asrc = spawn_byte_source(ffmpeg, &engine::ffmpeg_args_for_audio_decoder(cfg)).ok();
            pairing.repair(&mut afifo, frames.len());
        }

        let forced = opts.force_slate.load(Ordering::Relaxed);
        let want_slate_media = brb_active || forced;
        if let Slate::Video {
            path,
            has_audio,
            shape,
            ..
        } = &opts.slate
        {
            if want_slate_media
                && slate_vsrc.is_none()
                && last_slate_spawn.is_none_or(|t| t.elapsed() >= Duration::from_secs(2))
            {
                last_slate_spawn = Some(Instant::now());
                slate_vsrc = spawn_frame_source(
                    ffmpeg,
                    &engine::ffmpeg_args_for_slate_video(path, *shape, spec),
                    fsize,
                    Some("slate"),
                )
                .ok();
                if *has_audio {
                    slate_asrc =
                        spawn_byte_source(ffmpeg, &engine::ffmpeg_args_for_slate_audio(path)).ok();
                }
                slate_afifo.clear();
            }
            if !want_slate_media && slate_vsrc.is_some() {
                drop(slate_vsrc.take());
                drop(slate_asrc.take());
                slate_afifo.clear();
            }
            let _ = drain_frames(&mut slate_vsrc, |f| slate_frame = f);
            let _ = drain_audio(&mut slate_asrc, &mut slate_afifo, abpf, spec.fps as usize);
        }

        let due = (clock.elapsed().as_nanos() as u64) / tick_ns;
        if due.saturating_sub(emitted) > spec.fps as u64 {
            // Skip a long scheduling gap instead of issuing an unbounded catch-up burst.
            log::warn!("compositor: output scheduling delayed; skipping ahead");
            emitted = due;
        }
        while emitted < due {
            emitted += 1;
            let gap = last_arrival.elapsed();
            let popped = frames.pop_front();

            let (frame_out, audio_out, brb_now): (Bytes, Bytes, bool) = match &popped {
                Some(f) => {
                    if forced {
                        afifo.drain(..abpf.min(afifo.len()));
                        // Keep consuming paired program audio during pause so resuming does not replay private content.
                        let slate_audio = if matches!(
                            &opts.slate,
                            Slate::Video {
                                has_audio: true,
                                ..
                            }
                        ) {
                            take_audio(&mut slate_afifo, &pcm)
                        } else {
                            silence.clone()
                        };
                        (slate_frame.clone(), slate_audio, true)
                    } else {
                        (f.clone(), take_audio(&mut afifo, &pcm), false)
                    }
                }
                // Keep the slate until real frames resume so a stale image is never shown.
                None if forced || brb_active || gap.as_millis() as u64 >= HOLD_MS => {
                    let audio = if matches!(
                        &opts.slate,
                        Slate::Video {
                            has_audio: true,
                            ..
                        }
                    ) {
                        take_audio(&mut slate_afifo, &pcm)
                    } else {
                        silence.clone()
                    };
                    (slate_frame.clone(), audio, true)
                }
                None => (last_out.clone(), silence.clone(), false),
            };

            if brb_now != brb_active {
                brb_active = brb_now;
                slate_on.store(brb_active, Ordering::Relaxed);
                tell(brb_active, sent);
                log::info!(
                    "compositor: BRB {}",
                    if brb_active {
                        "ON AIR (destination connections preserved)"
                    } else {
                        "off; input signal restored"
                    }
                );
            } else {
                slate_on.store(brb_active, Ordering::Relaxed);
            }

            // A full video queue skips the whole A/V pair; a full audio queue means the encoder stalled.
            match vtx.try_send(frame_out) {
                Ok(()) => {
                    sent += 1;
                    if dropped_pairs >= spec.fps as u64 {
                        log::warn!("compositor: video queue recovered after dropping {dropped_pairs} pairs");
                    }
                    dropped_pairs = 0;
                    let aud_ok = match audio_tx.as_ref() {
                        Some(tx) => tx.try_send(audio_out).is_ok(),
                        None => {
                            audio_backlog_frames += 1;
                            true
                        }
                    };
                    if !aud_ok {
                        log::error!("compositor: audio queue overflowed (encoder stalled)");
                        break 'generation GenExit::EncoderDied;
                    }
                }
                Err(TrySendError::Full(_)) => {
                    dropped_pairs += 1;
                    let blocked_for = (output_clock.elapsed().as_millis() as u64)
                        .saturating_sub(last_written.load(Ordering::Relaxed));
                    if audio_tx.is_some()
                        && video_stalled(blocked_for, dropped_pairs, spec.fps as u64)
                    {
                        log::error!("compositor: no video write for {blocked_for} ms, dropped {dropped_pairs} pairs");
                        break 'generation GenExit::VideoStalled;
                    }
                }
                Err(TrySendError::Disconnected(_)) => {
                    break 'generation GenExit::EncoderDied;
                }
            }
            if let Some(f) = popped {
                last_out = f;
            }
        }

        let next_tick = Duration::from_nanos((emitted + 1) * tick_ns);
        std::thread::sleep(
            next_tick
                .saturating_sub(clock.elapsed())
                .min(Duration::from_millis(50)),
        );
    };

    gen_done.store(true, Ordering::Relaxed); // Disarm the watchdog before this PID can be recycled.
    enc.stop();
    drop(vsrc.take());
    drop(asrc.take());
    drop(slate_vsrc.take());
    drop(slate_asrc.take());
    slate_on.store(false, Ordering::Relaxed);
    exit
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A second of sound at a time fills its queue long before the first keyframe.
    #[test]
    fn a_late_first_keyframe_keeps_each_picture_with_its_sound() {
        let probe = QueueProbe::new("test");
        let (pcm, rx) = std::sync::mpsc::sync_channel(64);
        let (pictures, video) = std::sync::mpsc::sync_channel(4);
        std::thread::spawn(move || {
            // The pipe cuts the sound anywhere.
            let sound: Vec<u8> = (0..200u8).flat_map(|n| [n; 4]).collect();
            for part in sound.chunks(7) {
                pcm.send(probe.track(Bytes::copy_from_slice(part))).unwrap();
            }
            for n in 0..200u8 {
                pictures.send(probe.track(Bytes::from(vec![n]))).unwrap();
            }
        });
        let mut audio = Some(ByteSource { rx, child: None });
        let mut fifo = VecDeque::new();
        let mut pairing = Pairing {
            frame: 4,
            kept: 90,
            lost: 0,
        };
        let pool = crate::frame_pool::FramePool::new(4, 2);
        let mut shown = Vec::new();
        loop {
            match pairing.wait(&video, &mut audio, &mut fifo) {
                Ok(picture) => {
                    let picture = picture.into_inner()[0];
                    assert_eq!(take_audio(&mut fifo, &pool), vec![picture; 4]);
                    shown.push(picture);
                }
                Err(RecvTimeoutError::Timeout) => assert!(shown.is_empty()),
                Err(RecvTimeoutError::Disconnected) => break,
            }
        }
        assert!((110..=111).contains(&shown[0]), "{shown:?}");
        assert_eq!(shown, (shown[0]..200).collect::<Vec<_>>());
    }

    #[test]
    #[ignore = "requires ffmpeg on PATH"]
    fn paired_decoder_delivers_independent_binary_streams() {
        let spec = crate::engine::ProgramSpec {
            w: 160,
            h: 90,
            fps: 10,
            video_kbps: 500,
        };
        let mut args = crate::engine::ffmpeg_args_for_decoder(&Default::default(), &spec, true);
        let input = args.iter().position(|a| a == "-i").unwrap();
        let options = args.iter().position(|a| a == "-hwaccel").unwrap();
        args.splice(
            options..=input + 1,
            [
                "-f",
                "lavfi",
                "-i",
                "testsrc2=s=160x90:r=10:d=1[out0];anullsrc=r=48000:cl=stereo:d=1[out1]",
            ]
            .map(String::from),
        );
        let mut video = super::spawn_frame_source(
            std::path::Path::new("ffmpeg"),
            &args,
            spec.frame_size(),
            None,
        )
        .unwrap();
        let audio = super::pcm_source(video.child.stderr.take().unwrap(), None);
        let pcm = std::thread::spawn(move || {
            audio
                .rx
                .iter()
                .flat_map(|buf| buf.into_inner())
                .collect::<Vec<_>>()
        });
        let frames = video
            .rx
            .iter()
            .map(|f| f.into_inner().len())
            .collect::<Vec<_>>();
        let pcm = pcm.join().unwrap();
        assert_eq!(frames, vec![spec.frame_size(); 10]);
        assert_eq!(pcm.len(), 10 * spec.audio_bytes_per_frame());
        assert!(pcm.iter().all(|sample| *sample == 0));
    }

    #[test]
    fn take_audio_copies_wrapped_fifo_and_pads_silence() {
        let mut fifo = VecDeque::with_capacity(5);
        fifo.extend([1, 2, 3, 4, 5]);
        fifo.pop_front();
        fifo.pop_front();
        fifo.extend([6, 7]);

        assert_eq!(
            take_audio(&mut fifo, &crate::frame_pool::FramePool::new(7, 2)),
            vec![3, 4, 5, 6, 7, 0, 0]
        );
        assert!(fifo.is_empty());
    }

    #[test]
    fn take_audio_leaves_remaining_samples_in_order() {
        let mut fifo = VecDeque::from([10, 11, 12, 13]);
        assert_eq!(
            take_audio(&mut fifo, &crate::frame_pool::FramePool::new(2, 2)),
            vec![10, 11]
        );
        assert_eq!(fifo, VecDeque::from([12, 13]));
    }
}

#[test]
fn video_headroom_is_bounded_by_time_and_size() {
    assert_eq!(video_capacity(1920 * 1080 * 3 / 2, 60), 32);
    assert_eq!(video_capacity(1280 * 720 * 3 / 2, 30), 30);
    assert!(!video_stalled(4999, 300, 60));
    assert!(!video_stalled(5001, 1, 60));
    assert!(video_stalled(5001, 300, 60));
}

#[test]
fn rapid_encoder_failures_allow_only_five_restarts_per_minute() {
    let mut restarts = VecDeque::new();
    let mut now = Instant::now();
    let mut times = Vec::new();
    for _ in 0..20 {
        now += next_restart(&mut restarts, now);
        times.push(now);
    }
    for burst in times.windows(6) {
        assert!(burst[5].duration_since(burst[0]) >= Duration::from_secs(60));
    }
    assert_eq!(
        next_restart(&mut restarts, now + Duration::from_secs(61)),
        Duration::from_millis(500)
    );
}
