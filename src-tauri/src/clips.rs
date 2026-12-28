//! Batch and multi-segment MP4 clip export over recorded Corneta sessions.
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_shell::process::CommandEvent;
use tauri_plugin_shell::ShellExt;

use crate::config::Reframe;
use crate::i18n::Msg;
use crate::recorder;
use crate::session;
use crate::AppState;

const MAX_STEM_LEN: usize = 64;
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ExportLimits {
    max_clips: usize,
    max_parts: usize,
    reserve_bytes: u64,
    bytes_per_second: u64,
    /// A longer cut is copied, because encoding it again would take minutes.
    exact_ms: u64,
}
static LIMITS: std::sync::LazyLock<ExportLimits> = std::sync::LazyLock::new(|| {
    serde_json::from_str(include_str!("../../src/lib/export/limits.json"))
        .expect("valid clip limits")
});
const VERTICAL_W: u32 = 1080;
const VERTICAL_H: u32 = 1920;
/// Within this of a keyframe, a copy opens on the picture that was asked for.
const SAME_PICTURE_US: u64 = 20_000;

static BATCH_RUNNING: AtomicBool = AtomicBool::new(false);
static BATCH_CANCEL: AtomicBool = AtomicBool::new(false);
static LAST_EXPORT_DIR: Mutex<Option<PathBuf>> = Mutex::new(None);

#[derive(Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ClipSegmentSlice {
    pub path: String,
    pub start_ms: u64,
    pub end_ms: u64,
}

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct BatchClipSpec {
    pub slug: String,
    pub slices: Vec<ClipSegmentSlice>,
    pub reframe: Option<Reframe>,
}

#[derive(Deserialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub enum ClipExportFormat {
    /// The recorded bitstream as it is, from the keyframe before the requested point.
    #[default]
    Copy,
    /// Starts at the requested point. Encodes again only when copying cannot start there.
    Exact,
    Vertical,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ClipProgressEvent {
    pub done: usize,
    pub total: usize,
    pub current_name: String,
    pub active: usize,
    pub failed: usize,
    /// How much of the active clips is written, counting each whole clip as 1.
    pub partial: f64,
}

#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SavedClip {
    pub slug: String,
    pub path: String,
    #[serde(flatten)]
    pub start: ClipStart,
}

#[derive(Serialize, Clone, Copy, Debug, Default, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ClipStart {
    /// How long before the requested point the file starts.
    pub early_ms: u64,
    /// Its recording is in HDR, which is only copied.
    pub hdr: bool,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct BatchClipResult {
    pub dir: String,
    pub saved: Vec<SavedClip>,
    pub cancelled: bool,
    pub failed: usize,
    pub failures: Vec<ClipFailure>,
    /// What the disk lacks for these clips; nothing was written then.
    pub missing_bytes: Option<u64>,
}

#[derive(Serialize, Clone, Debug)]
pub struct ClipFailure {
    slug: String,
    reason: String,
}

struct RunningGuard;

impl RunningGuard {
    fn acquire() -> Result<Self, String> {
        if BATCH_RUNNING
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .is_err()
        {
            return Err(Msg::ClipsAlreadyRunning.now());
        }
        BATCH_CANCEL.store(false, Ordering::SeqCst);
        Ok(Self)
    }
}

impl Drop for RunningGuard {
    fn drop(&mut self) {
        BATCH_RUNNING.store(false, Ordering::SeqCst);
    }
}

/// Removes temporary slice/concat directories on every exit path, including cancellation.
pub(crate) struct TempDirGuard {
    path: PathBuf,
}

impl TempDirGuard {
    pub(crate) fn new(parent: &Path, tag: &str) -> std::io::Result<Self> {
        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let path = parent.join(format!(
            ".corneta-clips-{tag}-{}-{stamp}",
            std::process::id()
        ));
        std::fs::create_dir_all(&path)?;
        Ok(Self { path })
    }

    pub(crate) fn path(&self) -> &Path {
        &self.path
    }
}

impl Drop for TempDirGuard {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.path);
    }
}

enum RunError {
    Cancelled,
    Failed(String),
}

/// What the person reads when FFmpeg fails: a full disk is the one cause they can fix.
fn failure_reason(detail: &str) -> String {
    if detail.contains("No space left on device") {
        Msg::ClipsDiskLow.now()
    } else {
        Msg::ClipsExportFailed.now()
    }
}

pub fn cancel_batch() {
    BATCH_CANCEL.store(true, Ordering::SeqCst);
}

pub fn last_export_dir() -> Option<PathBuf> {
    LAST_EXPORT_DIR.lock().unwrap().clone()
}

fn is_windows_reserved(stem: &str) -> bool {
    matches!(
        stem.to_ascii_lowercase().as_str(),
        "con"
            | "prn"
            | "aux"
            | "nul"
            | "com1"
            | "com2"
            | "com3"
            | "com4"
            | "com5"
            | "com6"
            | "com7"
            | "com8"
            | "com9"
            | "lpt1"
            | "lpt2"
            | "lpt3"
            | "lpt4"
            | "lpt5"
            | "lpt6"
            | "lpt7"
            | "lpt8"
            | "lpt9"
    )
}

/// Strip reserved characters, control codes and Windows device names; bound to 64 chars.
pub(crate) fn sanitize_filename_stem(raw: &str) -> String {
    let mut cleaned = String::with_capacity(raw.len().min(MAX_STEM_LEN));
    let mut prev_dash = true;
    for ch in raw.chars() {
        let invalid =
            ch.is_control() || matches!(ch, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*');
        if invalid || ch.is_whitespace() {
            if !prev_dash {
                cleaned.push('-');
                prev_dash = true;
            }
            continue;
        }
        if ch == '-' {
            if !prev_dash {
                cleaned.push('-');
                prev_dash = true;
            }
            continue;
        }
        cleaned.push(ch);
        prev_dash = false;
    }
    let trimmed = cleaned.trim_matches(['-', '.', ' ']);
    let mut bounded: String = trimmed.chars().take(MAX_STEM_LEN).collect();
    while bounded.ends_with(['-', '.', ' ']) {
        bounded.pop();
    }
    if bounded.is_empty() {
        return "clip".into();
    }
    if is_windows_reserved(&bounded) {
        let mut safe = format!("{bounded}-clip");
        safe.truncate(MAX_STEM_LEN);
        return safe;
    }
    bounded
}

/// Never overwrite an existing clip in the destination folder; add `-2`, `-3`, ... on collision.
pub(crate) fn resolve_unique_mp4_path(dir: &Path, raw_stem: &str) -> PathBuf {
    let stem = sanitize_filename_stem(raw_stem);
    let direct = dir.join(format!("{stem}.mp4"));
    if !direct.exists() {
        return direct;
    }
    for n in 2..=9_999u32 {
        let suffix = format!("-{n}");
        let max_base = MAX_STEM_LEN.saturating_sub(suffix.len());
        let base: String = stem.chars().take(max_base).collect();
        let candidate = dir.join(format!("{base}{suffix}.mp4"));
        if !candidate.exists() {
            return candidate;
        }
    }
    dir.join(format!("{stem}-{}.mp4", std::process::id()))
}

/// Creates the file of a clip under a name that is free. A recording may be gone by now, and the
/// clips that do not need it are still worth saving.
fn reserve_output(dir: &Path, clip: &BatchClipSpec) -> Result<PathBuf, String> {
    for slice in &clip.slices {
        validate_slice(slice)?;
    }
    let dest = resolve_unique_mp4_path(dir, &clip.slug);
    std::fs::File::create_new(&dest).map_err(|err| {
        log::warn!("clips: could not reserve output: {err}");
        Msg::ClipsReserveFailed.now()
    })?;
    Ok(dest)
}

/// Restrict clip reads to recorded Corneta MP4 files; prevents arbitrary file reads via IPC.
pub(crate) fn validate_slice(slice: &ClipSegmentSlice) -> Result<PathBuf, String> {
    if slice.end_ms <= slice.start_ms {
        return Err(Msg::ClipsExportFailed.now());
    }
    let src = PathBuf::from(&slice.path);
    let named = src
        .file_name()
        .and_then(|n| n.to_str())
        .is_some_and(|n| session::parse_video_name(n).is_some());
    if !named {
        return Err(Msg::ClipsExportFailed.now());
    }
    if !src.is_file() {
        return Err(Msg::ClipsRecordingGone.now());
    }
    // Reject symlinks so a crafted link with a session-like name cannot read outside recordings.
    let meta = std::fs::symlink_metadata(&src).map_err(|_| Msg::ClipsRecordingGone.now())?;
    if meta.file_type().is_symlink() {
        return Err(Msg::ClipsExportFailed.now());
    }
    Ok(src)
}

/// A clip written over the recording it comes from would take the live with it.
fn is_source(dest: &Path, slices: &[ClipSegmentSlice]) -> bool {
    dest.canonicalize().is_ok_and(|dest| {
        slices.iter().any(|slice| {
            Path::new(&slice.path)
                .canonicalize()
                .is_ok_and(|src| src == dest)
        })
    })
}

pub(crate) fn escape_concat_path(path: &Path) -> String {
    let normalized = path.to_string_lossy().replace('\\', "/");
    normalized.replace('\'', "'\\''")
}

fn format_secs(ms: u64) -> String {
    format!("{:.3}", ms as f64 / 1000.0)
}

/// What a copy from the start of a slice would really start with.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
struct SourceStart {
    keyframe_us: u64,
    /// Of the whole recording, sound included.
    kbps: Option<u32>,
    /// Encoding again would wash its colors out.
    hdr: bool,
    /// Its frames are not stored in the order they are shown.
    reordered: bool,
}

/// Prints the first packet of that copy, and the facts of its source on stderr.
fn start_probe_args(slice: &ClipSegmentSlice) -> Vec<String> {
    let mut args = vec!["-hide_banner".into(), "-ss".into()];
    args.extend([format_secs(slice.start_ms), "-i".into(), slice.path.clone()]);
    args.extend(
        [
            "-map",
            "0:v:0",
            "-c",
            "copy",
            "-copyts",
            "-start_at_zero",
            "-frames:v",
            "1",
            "-f",
            "framecrc",
            "-",
        ]
        .map(String::from),
    );
    args
}

fn parse_start(packets: &str, facts: &str) -> Option<SourceStart> {
    let (num, den) = packets
        .lines()
        .find_map(|line| line.strip_prefix("#tb 0:"))?
        .trim()
        .split_once('/')?;
    let (num, den): (i128, i128) = (num.parse().ok()?, den.parse().ok()?);
    // The shell plugin ends every line twice, so there is an empty one after each.
    let packet = packets
        .lines()
        .find(|line| !line.is_empty() && !line.starts_with('#'))?;
    let time = |field| packet.split(',').nth(field)?.trim().parse::<i128>().ok();
    let pts = time(2)?;
    if num <= 0 || den <= 0 {
        return None;
    }
    // Rounded up: seeking even slightly before a keyframe lands on the previous one.
    let keyframe_us = (pts * num * 1_000_000 + den - 1).div_euclid(den).max(0);
    let kbps = facts
        .split_once("bitrate: ")
        .and_then(|(_, rest)| rest.split_whitespace().next())
        .and_then(|value| value.parse().ok());
    Some(SourceStart {
        keyframe_us: u64::try_from(keyframe_us).ok()?,
        kbps,
        hdr: is_hdr(facts),
        reordered: time(1).is_some_and(|dts| dts < pts),
    })
}

fn is_hdr(facts: &str) -> bool {
    ["smpte2084", "arib-std-b67"]
        .iter()
        .any(|curve| facts.contains(curve))
}

/// A copy from the very start skips nothing, not even the sound that comes before the picture.
fn start_of(slice: &ClipSegmentSlice, packets: &str, facts: &str) -> Option<SourceStart> {
    let start = parse_start(packets, facts);
    if slice.start_ms > 0 {
        return start;
    }
    Some(SourceStart {
        keyframe_us: 0,
        ..start.unwrap_or_default()
    })
}

/// How to write a clip whose picture is not reframed.
#[derive(Debug, PartialEq, Eq)]
enum WidePlan {
    /// One start per slice, in microseconds, and what the first one makes of the clip.
    Copy {
        starts_us: Vec<u64>,
        start: ClipStart,
    },
    Encode,
}

fn plan_wide(slices: &[ClipSegmentSlice], starts: &[SourceStart], may_encode: bool) -> WidePlan {
    let hdr = starts.iter().any(|start| start.hdr);
    let early: Vec<u64> = slices
        .iter()
        .zip(starts)
        .map(|(slice, start)| {
            let early = (slice.start_ms * 1000).saturating_sub(start.keyframe_us);
            if early > SAME_PICTURE_US {
                early
            } else {
                0
            }
        })
        .collect();
    let length_ms: u64 = slices.iter().map(|s| s.end_ms - s.start_ms).sum();
    // A copy of reordered frames ends some of them late, with a hole before the last one.
    let inexact = early.iter().any(|early| *early > 0) || starts.iter().any(|s| s.reordered);
    if may_encode && !hdr && length_ms <= LIMITS.exact_ms && inexact {
        return WidePlan::Encode;
    }
    WidePlan::Copy {
        starts_us: starts.iter().map(|start| start.keyframe_us).collect(),
        start: ClipStart {
            early_ms: early.first().map_or(0, |early| early.div_ceil(1000)),
            hdr,
        },
    }
}

pub(crate) fn single_copy_args(
    slice: &ClipSegmentSlice,
    start_us: u64,
    dest: &Path,
) -> Vec<String> {
    vec![
        "-hide_banner".into(),
        "-loglevel".into(),
        "error".into(),
        "-ss".into(),
        format!("{:.6}", start_us as f64 / 1_000_000.0),
        "-to".into(),
        format_secs(slice.end_ms),
        "-i".into(),
        slice.path.clone(),
        "-c".into(),
        "copy".into(),
        "-movflags".into(),
        "+faststart".into(),
        "-y".into(),
        dest.to_string_lossy().to_string(),
    ]
}

pub(crate) fn concat_copy_args(list_file: &Path, dest: &Path) -> Vec<String> {
    vec![
        "-hide_banner".into(),
        "-loglevel".into(),
        "error".into(),
        "-f".into(),
        "concat".into(),
        "-safe".into(),
        "0".into(),
        "-i".into(),
        list_file.to_string_lossy().to_string(),
        "-c".into(),
        "copy".into(),
        "-movflags".into(),
        "+faststart".into(),
        "-y".into(),
        dest.to_string_lossy().to_string(),
    ]
}

fn intermediate_copy_args(slice: &ClipSegmentSlice, start_us: u64, dest: &Path) -> Vec<String> {
    let mut args = single_copy_args(slice, start_us, dest);
    if let Some(i) = args.iter().position(|arg| arg == "-movflags") {
        args.drain(i..i + 2);
    }
    args
}

#[derive(Clone, Copy)]
struct Quality {
    /// For the software encoder, which aims at a look.
    crf: u32,
    /// For the hardware ones, which aim at a size.
    kbps: u32,
}

const VERTICAL_QUALITY: Quality = Quality {
    crf: 20,
    kbps: 8_000,
};

/// A second encode of a picture needs more room than the first one to look the same.
fn quality_like(source_kbps: Option<u32>) -> Quality {
    Quality {
        crf: 18,
        kbps: source_kbps.map_or(12_000, |kbps| {
            kbps.saturating_add(kbps / 2).clamp(12_000, 60_000)
        }),
    }
}

fn push_video_encode_args(args: &mut Vec<String>, codec: &str, quality: Quality) {
    let Quality { crf, kbps } = quality;
    args.extend(["-c:v".into(), codec.into()]);
    if codec == "libx264" {
        args.extend([
            "-preset".into(),
            "veryfast".into(),
            "-crf".into(),
            crf.to_string(),
        ]);
    } else {
        args.extend([
            "-b:v".into(),
            format!("{kbps}k"),
            "-maxrate".into(),
            format!("{}k", kbps + kbps / 4),
            "-bufsize".into(),
            format!("{}k", kbps * 2),
        ]);
    }
    if !crate::vaapi::is_encoder(codec) {
        args.extend(["-pix_fmt".into(), "yuv420p".into()]);
    }
}

fn push_reencode_inputs(args: &mut Vec<String>, slices: &[ClipSegmentSlice]) {
    for slice in slices {
        // Keep the preceding frame so a cut inside a gap can hold it until the next frame.
        args.extend([
            "-noaccurate_seek".into(),
            "-ss".into(),
            format_secs(slice.start_ms),
            "-i".into(),
            slice.path.clone(),
        ]);
    }
}

fn clip_timeline(slice: &ClipSegmentSlice) -> (String, String) {
    let duration = format_secs(slice.end_ms.saturating_sub(slice.start_ms));
    (
        format!("fps=source_fps:start_time=0,trim=end={duration}"),
        format!("atrim=start=0:end={duration}"),
    )
}

fn clip_concat_graph(
    slices: &[ClipSegmentSlice],
    with_audio: bool,
    video_out: &str,
    audio_out: &str,
) -> String {
    let mut filters = String::new();
    let mut inputs = String::new();
    for (index, slice) in slices.iter().enumerate() {
        let (video, audio) = clip_timeline(slice);
        filters.push_str(&format!("[{index}:v]{video}[v{index}];"));
        inputs.push_str(&format!("[v{index}]"));
        if with_audio {
            filters.push_str(&format!("[{index}:a]{audio}[a{index}];"));
            inputs.push_str(&format!("[a{index}]"));
        }
    }
    let audio_out = if with_audio { audio_out } else { "" };
    format!(
        "{filters}{inputs}concat=n={}:v=1:a={}{video_out}{audio_out}",
        slices.len(),
        u8::from(with_audio)
    )
}

pub(crate) fn vertical_clip_args(
    slices: &[ClipSegmentSlice],
    reframe: Option<&Reframe>,
    codec: &str,
    with_audio: bool,
    dest: &Path,
) -> Vec<String> {
    let mut args: Vec<String> = vec!["-hide_banner".into(), "-loglevel".into(), "error".into()];
    let upload = crate::vaapi::add_device(&mut args, codec);
    let vf = crate::vaapi::filter(
        crate::engine::reframe_filter(reframe, VERTICAL_W, VERTICAL_H),
        upload,
    );
    push_reencode_inputs(&mut args, slices);
    if let [slice] = slices {
        let (video, audio) = clip_timeline(slice);
        args.extend(["-map".into(), "0:v:0".into()]);
        if with_audio {
            args.extend(["-map".into(), "0:a:0?".into(), "-af".into(), audio]);
        }
        args.extend(["-vf".into(), format!("{video},{vf}")]);
    } else {
        let concat = clip_concat_graph(slices, with_audio, "[cv]", "[ca]");
        args.extend([
            "-filter_complex".into(),
            format!("{concat};[cv]{vf}[v]"),
            "-map".into(),
            "[v]".into(),
        ]);
        if with_audio {
            args.extend(["-map".into(), "[ca]".into()]);
        }
    }
    push_video_encode_args(&mut args, codec, VERTICAL_QUALITY);
    // Single slices also pass through atrim, which cannot be used with stream copy.
    if with_audio {
        args.extend([
            "-c:a".into(),
            "aac".into(),
            "-ar".into(),
            "48000".into(),
            "-ac".into(),
            "2".into(),
            "-b:a".into(),
            "160k".into(),
        ]);
    }
    args.extend([
        "-movflags".into(),
        "+faststart".into(),
        "-y".into(),
        dest.to_string_lossy().to_string(),
    ]);
    args
}

fn concat_reencode_args(
    slices: &[ClipSegmentSlice],
    codec: &str,
    quality: Quality,
    with_audio: bool,
    dest: &Path,
) -> Vec<String> {
    let mut args: Vec<String> = vec!["-hide_banner".into(), "-loglevel".into(), "error".into()];
    let upload = crate::vaapi::add_device(&mut args, codec);
    push_reencode_inputs(&mut args, slices);
    let video_pad = if upload { "[cv]" } else { "[v]" };
    let mut graph = clip_concat_graph(slices, with_audio, video_pad, "[a]");
    if upload {
        graph.push_str(&format!(";[cv]{}[v]", crate::vaapi::UPLOAD));
    }
    args.extend(["-filter_complex".into(), graph, "-map".into(), "[v]".into()]);
    if with_audio {
        args.extend(["-map".into(), "[a]".into()]);
    }
    push_video_encode_args(&mut args, codec, quality);
    if with_audio {
        args.extend([
            "-c:a".into(),
            "aac".into(),
            "-ar".into(),
            "48000".into(),
            "-ac".into(),
            "2".into(),
            "-b:a".into(),
            "256k".into(),
        ]);
    }
    args.extend([
        "-movflags".into(),
        "+faststart".into(),
        "-y".into(),
        dest.to_string_lossy().to_string(),
    ]);
    args
}

fn required_disk_bytes<'a>(slices: impl Iterator<Item = &'a ClipSegmentSlice>) -> u64 {
    let total_ms: u64 = slices.map(|s| s.end_ms.saturating_sub(s.start_ms)).sum();
    let est = (total_ms / 1000).saturating_mul(LIMITS.bytes_per_second);
    LIMITS.reserve_bytes.saturating_add(est)
}

/// What the disk lacks to hold these slices, if it lacks anything.
fn missing_space<'a>(
    dir: &Path,
    slices: impl Iterator<Item = &'a ClipSegmentSlice>,
) -> Option<u64> {
    let free = recorder::free_bytes(dir)?;
    required_disk_bytes(slices)
        .checked_sub(free)
        .filter(|missing| *missing > 0)
}

/// Hears how much of a clip is written, from 0 to 1.
type OnPart<'a> = &'a (dyn Fn(f64) + Send + Sync);

/// Reads one line of FFmpeg's `-progress` report.
fn written_ms(line: &[u8]) -> Option<u64> {
    let time = line.strip_prefix(b"out_time_us=")?;
    let us: u64 = std::str::from_utf8(time).ok()?.trim().parse().ok()?;
    Some(us / 1000)
}

static SOFTWARE_ENCODER: tokio::sync::Semaphore = tokio::sync::Semaphore::const_new(1);
static HARDWARE_ENCODERS: tokio::sync::Semaphore = tokio::sync::Semaphore::const_new(2);
async fn run_ffmpeg_cancelable(
    app: &AppHandle,
    mut args: Vec<String>,
    watch: Option<(u64, OnPart<'_>)>,
) -> Result<(), RunError> {
    let encoder = args
        .windows(2)
        .find(|p| p[0] == "-c:v")
        .map(|p| p[1].as_str());
    let _permit = match encoder {
        None | Some("copy") => None,
        Some("libx264") => Some(
            SOFTWARE_ENCODER
                .acquire()
                .await
                .expect("permanent encoder semaphore"),
        ),
        _ => Some(
            HARDWARE_ENCODERS
                .acquire()
                .await
                .expect("permanent encoder semaphore"),
        ),
    };
    if BATCH_CANCEL.load(Ordering::Relaxed) {
        return Err(RunError::Cancelled);
    }
    if watch.is_some() {
        args.splice(0..0, ["-nostats", "-progress", "pipe:1"].map(String::from));
    }
    let (mut rx, child) = app
        .shell()
        .sidecar(crate::media_tools::FFMPEG)
        .map_err(|e| RunError::Failed(e.to_string()))?
        .args(args)
        .spawn()
        .map_err(|e| RunError::Failed(e.to_string()))?;
    crate::job::adopt_pid(child.pid());

    let mut stderr = String::new();
    let mut tick = tokio::time::interval(Duration::from_millis(120));
    tick.tick().await;
    loop {
        tokio::select! {
            ev = rx.recv() => match ev {
                Some(CommandEvent::Stderr(bytes)) => {
                    if stderr.len() < 8 * 1024 {
                        stderr.push_str(&String::from_utf8_lossy(&bytes));
                    }
                }
                Some(CommandEvent::Stdout(line)) => {
                    if let (Some((length_ms, hear)), Some(ms)) = (watch, written_ms(&line)) {
                        hear((ms as f64 / length_ms.max(1) as f64).min(1.0));
                    }
                }
                Some(CommandEvent::Terminated(payload)) => {
                    if payload.code == Some(0) {return Ok(());}
                    if BATCH_CANCEL.load(Ordering::Relaxed){return Err(RunError::Cancelled);}
                    let msg = stderr.trim().to_string();
                    return Err(RunError::Failed(if msg.is_empty() {
                        format!("ffmpeg exited with {:?}", payload.code)
                    } else {
                        msg
                    }));
                }
                None => return Err(RunError::Failed("ffmpeg exited unexpectedly".into())),
                _ => {}
            },
            _ = tick.tick() => {
                if BATCH_CANCEL.load(Ordering::Relaxed) {
                    let _=child.kill();
                    let stopped=tokio::time::timeout(Duration::from_secs(5),async {
                        while let Some(event)=rx.recv().await {
                            if let CommandEvent::Terminated(payload)=event {
                                return if payload.code==Some(0){Ok(())}else{Err(RunError::Cancelled)};
                            }
                        }
                        Err(RunError::Cancelled)
                    }).await;
                    return stopped.unwrap_or_else(|_|Err(RunError::Failed("Timed out waiting for encoder shutdown".into())));
                }
            }
        }
    }
}

struct ClipRunContext<'a> {
    format: ClipExportFormat,
    reframe: Option<&'a Reframe>,
    /// False while a live or a rehearsal needs the computer.
    may_encode: bool,
    temp_root: &'a Path,
    on_part: OnPart<'a>,
}

fn length_ms(slices: &[ClipSegmentSlice]) -> u64 {
    slices
        .iter()
        .map(|s| s.end_ms.saturating_sub(s.start_ms))
        .sum()
}

/// The hardware encoder of this computer, if any, and the software one.
async fn codecs(app: &AppHandle) -> Vec<String> {
    let mut codecs: Vec<String> = crate::commands::detect_hw_encoder(app)
        .await
        .into_iter()
        .collect();
    if !codecs.iter().any(|codec| codec == "libx264") {
        codecs.push("libx264".into());
    }
    codecs
}

async fn encode_vertical(
    app: &AppHandle,
    slices: &[ClipSegmentSlice],
    ctx: &ClipRunContext<'_>,
    dest: &Path,
) -> Result<(), RunError> {
    let watch = Some((length_ms(slices), ctx.on_part));
    let mut last_err = RunError::Failed("vertical clip encode failed".into());
    for codec in codecs(app).await {
        for with_audio in [true, false] {
            let args = vertical_clip_args(slices, ctx.reframe, &codec, with_audio, dest);
            if slices.len() == 1 && codec != "libx264" && crate::gpu_pipeline::enabled() {
                if let Some(mut gpu) = crate::gpu_pipeline::candidate_for_live(
                    &Default::default(),
                    app,
                    &args,
                    &AtomicBool::new(true),
                )
                .await
                {
                    if gpu
                        .windows(2)
                        .any(|a| a[0] == "-hwaccel_output_format" && a[1] != "nv12")
                    {
                        if let Some(i) = gpu.iter().position(|arg| arg == "-pix_fmt") {
                            gpu.drain(i..i + 2);
                        }
                    }
                    match run_ffmpeg_cancelable(app, gpu, watch).await {
                        Ok(()) => return Ok(()),
                        Err(RunError::Cancelled) => return Err(RunError::Cancelled),
                        Err(RunError::Failed(_)) => {}
                    }
                }
            }
            match run_ffmpeg_cancelable(app, args, watch).await {
                Ok(()) => return Ok(()),
                Err(RunError::Cancelled) => return Err(RunError::Cancelled),
                Err(RunError::Failed(msg)) => {
                    last_err = RunError::Failed(msg);
                    // Only retry audio-less when multi-segment concat had no audio stream.
                    if slices.len() == 1 {
                        break;
                    }
                }
            }
        }
    }
    Err(last_err)
}

async fn encode_wide(
    app: &AppHandle,
    slices: &[ClipSegmentSlice],
    quality: Quality,
    ctx: &ClipRunContext<'_>,
    dest: &Path,
) -> Result<(), RunError> {
    let watch = Some((length_ms(slices), ctx.on_part));
    let mut last_err = RunError::Failed("clip encode failed".into());
    for codec in codecs(app).await {
        for with_audio in [true, false] {
            let args = concat_reencode_args(slices, &codec, quality, with_audio, dest);
            match run_ffmpeg_cancelable(app, args, watch).await {
                Ok(()) => return Ok(()),
                Err(RunError::Cancelled) => return Err(RunError::Cancelled),
                Err(e) => last_err = e,
            }
        }
    }
    Err(last_err)
}

async fn copy_wide(
    app: &AppHandle,
    slices: &[ClipSegmentSlice],
    starts_us: &[u64],
    ctx: &ClipRunContext<'_>,
    dest: &Path,
) -> Result<(), RunError> {
    if let ([slice], [start_us]) = (slices, starts_us) {
        let args = single_copy_args(slice, *start_us, dest);
        return run_ffmpeg_cancelable(app, args, None).await;
    }
    let tmp =
        TempDirGuard::new(ctx.temp_root, "seg").map_err(|e| RunError::Failed(e.to_string()))?;
    let mut list_body = String::new();
    for (idx, (slice, start_us)) in slices.iter().zip(starts_us).enumerate() {
        let part = tmp.path().join(format!("part-{idx:02}.mp4"));
        let args = intermediate_copy_args(slice, *start_us, &part);
        run_ffmpeg_cancelable(app, args, None).await?;
        list_body.push_str(&format!("file '{}'\n", escape_concat_path(&part)));
    }
    let list_file = tmp.path().join("concat.txt");
    tokio::fs::write(&list_file, list_body)
        .await
        .map_err(|e| RunError::Failed(e.to_string()))?;
    run_ffmpeg_cancelable(app, concat_copy_args(&list_file, dest), None).await
}

async fn source_start(app: &AppHandle, slice: &ClipSegmentSlice) -> Result<SourceStart, RunError> {
    let out = app
        .shell()
        .sidecar(crate::media_tools::FFMPEG)
        .map_err(|e| RunError::Failed(e.to_string()))?
        .args(start_probe_args(slice))
        .output()
        .await
        .map_err(|e| RunError::Failed(e.to_string()))?;
    let facts = String::from_utf8_lossy(&out.stderr);
    start_of(slice, &String::from_utf8_lossy(&out.stdout), &facts)
        .ok_or_else(|| RunError::Failed(format!("no picture at the requested start: {facts}")))
}

/// Whether every cut of a recorded file is a copy, which starts and ends where it can.
pub async fn only_copied(app: &AppHandle, path: String) -> Result<bool, String> {
    let slice = tauri::async_runtime::spawn_blocking(move || {
        let first = ClipSegmentSlice {
            path,
            start_ms: 0,
            end_ms: 1,
        };
        validate_slice(&first).map(|_| first)
    })
    .await
    .map_err(|e| e.to_string())??;
    match source_start(app, &slice).await {
        Ok(start) => Ok(start.hdr),
        Err(RunError::Failed(msg)) => Err(failure_reason(&msg)),
        Err(RunError::Cancelled) => Ok(false),
    }
}

async fn export_one_clip(
    app: &AppHandle,
    slices: &[ClipSegmentSlice],
    ctx: &ClipRunContext<'_>,
    dest: &Path,
) -> Result<ClipStart, RunError> {
    let as_asked = |()| ClipStart::default();
    if ctx.format == ClipExportFormat::Vertical {
        return encode_vertical(app, slices, ctx, dest).await.map(as_asked);
    }
    let mut starts = Vec::with_capacity(slices.len());
    for slice in slices {
        starts.push(source_start(app, slice).await?);
    }
    let quality = quality_like(starts.iter().find_map(|start| start.kbps));
    let exact = ctx.format == ClipExportFormat::Exact;
    match plan_wide(slices, &starts, exact && ctx.may_encode) {
        WidePlan::Encode => encode_wide(app, slices, quality, ctx, dest)
            .await
            .map(as_asked),
        WidePlan::Copy { starts_us, start } => {
            match copy_wide(app, slices, &starts_us, ctx, dest).await {
                Ok(()) => Ok(start),
                // Incompatible segments across a reconnection fall back to filter concat.
                Err(RunError::Failed(_)) if slices.len() > 1 && ctx.may_encode => {
                    encode_wide(app, slices, quality, ctx, dest)
                        .await
                        .map(as_asked)
                }
                Err(error) => Err(error),
            }
        }
    }
}

/// What the page hears while clips are being written.
struct Progress {
    app: AppHandle,
    total: usize,
    state: Mutex<ProgressState>,
}

#[derive(Default)]
struct ProgressState {
    done: usize,
    failed: usize,
    name: String,
    /// How much of each active clip is written.
    parts: HashMap<usize, f64>,
}

impl Progress {
    fn new(app: &AppHandle, total: usize) -> Arc<Self> {
        Arc::new(Self {
            app: app.clone(),
            total,
            state: Mutex::default(),
        })
    }

    fn update(&self, change: impl FnOnce(&mut ProgressState)) {
        let event = {
            let mut state = self.state.lock().unwrap();
            change(&mut state);
            ClipProgressEvent {
                done: state.done,
                total: self.total,
                current_name: state.name.clone(),
                active: state.parts.len(),
                failed: state.failed,
                partial: state.parts.values().sum(),
            }
        };
        let _ = self.app.emit("clips://progress", event);
    }

    fn start(&self, index: usize, name: String) {
        self.update(|state| {
            state.parts.insert(index, 0.0);
            state.name = name;
        });
    }

    fn write(&self, index: usize, part: f64) {
        self.update(|state| {
            state.parts.insert(index, part);
        });
    }

    fn finish(&self, index: usize, done: usize, failed: usize) {
        self.update(|state| {
            state.parts.remove(&index);
            state.name.clear();
            state.done = done;
            state.failed = failed;
        });
    }
}

/// Export a single clip to a place chosen in the save dialog; None means no place was chosen.
pub async fn export_single_slices(
    app: AppHandle,
    slices: Vec<ClipSegmentSlice>,
    format: ClipExportFormat,
    reframe: Option<Reframe>,
    name: Option<String>,
) -> Result<Option<SavedClip>, String> {
    if slices.is_empty() || slices.len() > LIMITS.max_parts {
        return Err(Msg::SessionNotFound.now());
    }
    let slices = tauri::async_runtime::spawn_blocking(move || {
        for slice in &slices {
            validate_slice(slice)?;
        }
        Ok::<_, String>(slices)
    })
    .await
    .map_err(|e| e.to_string())??;
    if format == ClipExportFormat::Vertical && busy_on_air(&app) {
        return Err(Msg::ClipsLiveBusy.now());
    }
    let slug = sanitize_filename_stem(name.as_deref().unwrap_or("corneta-clipe"));
    let Some(dest) =
        crate::commands::choose_save_path(&app, &format!("{slug}.mp4"), "MP4", "mp4").await?
    else {
        return Ok(None);
    };
    if is_source(&dest, &slices) {
        return Err(Msg::ClipsOverRecording.now());
    }
    let _running = RunningGuard::acquire()?;
    // The dialog may have stayed open while a live started.
    let (on_air, _activity) = claim_activity(&app, format)?;

    let temp_root = dest
        .parent()
        .map(Path::to_path_buf)
        .unwrap_or_else(std::env::temp_dir);
    if missing_space(&temp_root, slices.iter()).is_some() {
        return Err(Msg::ClipsDiskLow.now());
    }
    let progress = Progress::new(&app, 1);
    progress.start(0, slug.clone());
    let ctx = ClipRunContext {
        format,
        reframe: reframe.as_ref(),
        may_encode: !on_air,
        temp_root: &temp_root,
        on_part: &|part| progress.write(0, part),
    };
    match export_one_clip(&app, &slices, &ctx, &dest).await {
        Ok(start) => {
            *LAST_EXPORT_DIR.lock().unwrap() = Some(temp_root);
            Ok(Some(SavedClip {
                slug,
                path: dest.to_string_lossy().to_string(),
                start,
            }))
        }
        Err(RunError::Cancelled) => {
            let _ = tokio::fs::remove_file(&dest).await;
            Ok(None)
        }
        Err(RunError::Failed(msg)) => {
            log::warn!("clips: failed to export a clip: {msg}");
            let _ = tokio::fs::remove_file(&dest).await;
            Err(failure_reason(&msg))
        }
    }
}

fn busy_on_air(app: &AppHandle) -> bool {
    let state = app.state::<AppState>();
    let eng = state.engine.lock().unwrap();
    eng.live || eng.rehearsing
}

/// Streaming comes before auxiliary tasks, so nothing is reframed during a live or a rehearsal.
fn claim_activity(
    app: &AppHandle,
    format: ClipExportFormat,
) -> Result<(bool, crate::engine::EngineActivityGuard), String> {
    let state = app.state::<AppState>();
    let eng = state.engine.lock().unwrap();
    let on_air = eng.live || eng.rehearsing;
    if on_air && format == ClipExportFormat::Vertical {
        return Err(Msg::ClipsLiveBusy.now());
    }
    Ok((on_air, eng.begin_pending_activity()))
}

/// The system's folder of videos, where people look for theirs.
fn videos_dir(app: &AppHandle) -> Option<PathBuf> {
    let paths = app.path();
    let dir = paths
        .video_dir()
        .or_else(|_| paths.home_dir().map(|home| home.join("Videos")))
        .ok()?;
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir)
}

/// Export a batch of planned moment clips with progress and cancellation. Without a directory they
/// go to the system's folder of videos.
pub async fn export_batch(
    app: AppHandle,
    dir: String,
    clips: Vec<BatchClipSpec>,
    format: ClipExportFormat,
    reframe: Option<Reframe>,
) -> Result<BatchClipResult, String> {
    if clips.is_empty() || clips.len() > LIMITS.max_clips {
        return Err(Msg::ClipsEmpty.now());
    }
    let _running = RunningGuard::acquire()?;

    let handle = app.clone();
    let (clips, dest_dir, missing_bytes) = tauri::async_runtime::spawn_blocking(move || {
        let dest_dir = match crate::config::media_directory(&dir) {
            "" => videos_dir(&handle).ok_or_else(|| Msg::ClipsInvalidDir.now())?,
            chosen => PathBuf::from(chosen),
        };
        if !recorder::check_dir(&dest_dir).ok {
            return Err(Msg::ClipsInvalidDir.now());
        }
        let missing = missing_space(&dest_dir, clips.iter().flat_map(|clip| &clip.slices));

        if clips
            .iter()
            .any(|clip| clip.slices.is_empty() || clip.slices.len() > LIMITS.max_parts)
        {
            return Err(Msg::SessionNotFound.now());
        }

        Ok::<_, String>((clips, dest_dir, missing))
    })
    .await
    .map_err(|e| e.to_string())??;
    if missing_bytes.is_some() {
        return Ok(BatchClipResult {
            dir: dest_dir.to_string_lossy().to_string(),
            saved: vec![],
            cancelled: false,
            failed: 0,
            failures: vec![],
            missing_bytes,
        });
    }
    let (on_air, _activity) = claim_activity(&app, format)?;

    let total = clips.len();
    let mut saved = Vec::with_capacity(total);
    let mut failures = Vec::new();
    let mut slugs = HashMap::new();
    let mut cancelled = false;

    // The encoders have limits of their own, so clips that turn out to need one wait there.
    let limit = match format {
        _ if on_air => 1,
        ClipExportFormat::Vertical => 2,
        ClipExportFormat::Copy | ClipExportFormat::Exact => 3,
    };
    let mut jobs = tokio::task::JoinSet::new();
    let mut queue = clips.into_iter().enumerate();
    let mut completed = 0;
    let progress = Progress::new(&app, total);
    loop {
        while jobs.len() < limit && !BATCH_CANCEL.load(Ordering::Relaxed) {
            let Some((index, clip)) = queue.next() else {
                break;
            };
            let (directory, wanted) = (dest_dir.clone(), clip.clone());
            let reservation =
                tauri::async_runtime::spawn_blocking(move || reserve_output(&directory, &wanted))
                    .await
                    .map_err(|e| e.to_string())?;
            let dest = match reservation {
                Ok(dest) => dest,
                Err(reason) => {
                    failures.push(ClipFailure {
                        slug: clip.slug,
                        reason,
                    });
                    completed += 1;
                    progress.finish(index, completed, failures.len());
                    continue;
                }
            };
            let file_name = dest
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("clip.mp4")
                .to_string();
            progress.start(index, file_name.clone());
            let (app, reframe, dest_dir, hear) = (
                app.clone(),
                clip.reframe.clone().or_else(|| reframe.clone()),
                dest_dir.clone(),
                progress.clone(),
            );
            let slug = clip.slug.clone();
            let handle = jobs.spawn(async move {
                let ctx = ClipRunContext {
                    format,
                    reframe: reframe.as_ref(),
                    may_encode: !on_air,
                    temp_root: &dest_dir,
                    on_part: &|part| hear.write(index, part),
                };
                let result = export_one_clip(&app, &clip.slices, &ctx, &dest).await;
                (index, dest, file_name, result)
            });
            slugs.insert(handle.id(), (index, slug));
        }
        let Some(job) = jobs.join_next_with_id().await else {
            break;
        };
        let (task, (index, dest, file_name, result)) = match job {
            Ok(out) => out,
            Err(error) => {
                let (index, slug) = slugs.remove(&error.id()).unwrap_or_default();
                failures.push(ClipFailure {
                    slug,
                    reason: Msg::ClipsExportFailed.now(),
                });
                completed += 1;
                progress.finish(index, completed, failures.len());
                continue;
            }
        };
        let (_, slug) = slugs.remove(&task).unwrap_or_default();
        match result {
            Ok(start) => {
                let path = dest.to_string_lossy().to_string();
                saved.push((index, SavedClip { slug, path, start }));
                completed += 1;
            }
            Err(error) => {
                let reason = match error {
                    RunError::Cancelled => {
                        cancelled = true;
                        None
                    }
                    RunError::Failed(msg) => {
                        log::warn!("clips: failed to export {file_name}: {msg}");
                        Some(failure_reason(&msg))
                    }
                };
                let cleanup = tokio::fs::remove_file(&dest).await;
                let reason = if cleanup.is_err_and(|e| e.kind() != std::io::ErrorKind::NotFound) {
                    Some(Msg::ClipsCleanupFailed.now())
                } else {
                    reason
                };
                if let Some(reason) = reason {
                    failures.push(ClipFailure { slug, reason });
                    completed += 1;
                }
            }
        }
        progress.finish(index, completed, failures.len());
    }
    cancelled |= BATCH_CANCEL.load(Ordering::Relaxed) && completed < total;
    saved.sort_unstable_by_key(|(i, _)| *i);
    let saved: Vec<_> = saved.into_iter().map(|(_, clip)| clip).collect();
    if !saved.is_empty() {
        *LAST_EXPORT_DIR.lock().unwrap() = Some(dest_dir.clone());
    }

    Ok(BatchClipResult {
        dir: dest_dir.to_string_lossy().to_string(),
        saved,
        cancelled,
        failed: failures.len(),
        failures,
        missing_bytes: None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::CropBox;

    #[test]
    fn sanitizes_windows_filenames_and_reserved_device_names() {
        assert_eq!(
            sanitize_filename_stem("01-00h18m42s-clutch: <1v4>?*"),
            "01-00h18m42s-clutch-1v4"
        );
        assert_eq!(sanitize_filename_stem("CON"), "CON-clip");
        assert_eq!(sanitize_filename_stem("nul"), "nul-clip");
        assert_eq!(sanitize_filename_stem("AUX"), "AUX-clip");
        assert_eq!(sanitize_filename_stem("   ...   "), "clip");
        assert!(sanitize_filename_stem(&"x".repeat(120)).len() <= MAX_STEM_LEN);
    }

    #[test]
    fn resolves_filename_collisions_without_overwriting() {
        let root =
            std::env::temp_dir().join(format!("corneta-clips-collision-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(&root).unwrap();
        let first = resolve_unique_mp4_path(&root, "01-clutch");
        assert_eq!(first.file_name().unwrap(), "01-clutch.mp4");
        std::fs::write(&first, b"a").unwrap();

        let second = resolve_unique_mp4_path(&root, "01-clutch");
        assert_eq!(second.file_name().unwrap(), "01-clutch-2.mp4");
        std::fs::write(&second, b"b").unwrap();

        let third = resolve_unique_mp4_path(&root, "01-clutch");
        assert_eq!(third.file_name().unwrap(), "01-clutch-3.mp4");
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn a_clip_never_goes_over_the_recording_it_comes_from() {
        let root = TempDirGuard::new(&std::env::temp_dir(), "over").unwrap();
        let recording = root.path().join("1721400000000.mp4");
        std::fs::write(&recording, b"ok").unwrap();
        let slices = [ClipSegmentSlice {
            path: recording.to_string_lossy().into(),
            start_ms: 0,
            end_ms: 5_000,
        }];
        assert!(is_source(&recording, &slices));
        let around = root
            .path()
            .join("..")
            .join(root.path().file_name().unwrap());
        assert!(is_source(&around.join("1721400000000.mp4"), &slices));
        #[cfg(windows)]
        assert!(is_source(&root.path().join("1721400000000.MP4"), &slices));
        assert!(!is_source(&root.path().join("clutch.mp4"), &slices));
        std::fs::write(root.path().join("clutch.mp4"), b"ok").unwrap();
        assert!(!is_source(&root.path().join("clutch.mp4"), &slices));
    }

    #[test]
    fn a_recording_that_is_gone_only_costs_the_clips_that_need_it() {
        let root = TempDirGuard::new(&std::env::temp_dir(), "gone").unwrap();
        let recorded = |name: &str| ClipSegmentSlice {
            path: root.path().join(name).to_string_lossy().into(),
            start_ms: 0,
            end_ms: 5_000,
        };
        let clip = |parts: &[&str]| BatchClipSpec {
            slug: "clutch".into(),
            slices: parts.iter().map(|part| recorded(part)).collect(),
            reframe: None,
        };
        std::fs::write(root.path().join("1721400000000.mp4"), b"ok").unwrap();

        let kept = reserve_output(root.path(), &clip(&["1721400000000.mp4"])).unwrap();
        assert!(kept.ends_with("clutch.mp4") && kept.is_file());

        let gone = clip(&["1721400000000.mp4", "1721400000000.p2.mp4"]);
        assert_eq!(
            reserve_output(root.path(), &gone),
            Err(Msg::ClipsRecordingGone.now())
        );
        assert!(!root.path().join("clutch-2.mp4").exists());
    }

    #[test]
    fn rejects_paths_outside_corneta_recording_pattern_and_invalid_ranges() {
        let root =
            std::env::temp_dir().join(format!("corneta-clips-validate-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(&root).unwrap();

        let foreign = root.join("secret.mp4");
        std::fs::write(&foreign, b"nope").unwrap();
        assert!(validate_slice(&ClipSegmentSlice {
            path: foreign.to_string_lossy().into(),
            start_ms: 0,
            end_ms: 1000,
        })
        .is_err());

        let valid_rec = root.join("1721400000000.mp4");
        std::fs::write(&valid_rec, b"ok").unwrap();
        assert!(validate_slice(&ClipSegmentSlice {
            path: valid_rec.to_string_lossy().into(),
            start_ms: 1000,
            end_ms: 1000,
        })
        .is_err());
        assert!(validate_slice(&ClipSegmentSlice {
            path: valid_rec.to_string_lossy().into(),
            start_ms: 0,
            end_ms: 1500,
        })
        .is_ok());

        let seg2 = root.join("1721400000000.p2.mp4");
        std::fs::write(&seg2, b"ok").unwrap();
        assert!(validate_slice(&ClipSegmentSlice {
            path: seg2.to_string_lossy().into(),
            start_ms: 500,
            end_ms: 2500,
        })
        .is_ok());

        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn temp_dir_guard_removes_intermediate_files_on_drop() {
        let parent =
            std::env::temp_dir().join(format!("corneta-clips-guard-{}", std::process::id()));
        std::fs::create_dir_all(&parent).unwrap();
        let created;
        {
            let guard = TempDirGuard::new(&parent, "cancel").unwrap();
            created = guard.path().to_path_buf();
            std::fs::write(created.join("part-00.mp4"), b"partial").unwrap();
            assert!(created.exists());
        }
        assert!(!created.exists());
        let _ = std::fs::remove_dir_all(&parent);
    }

    fn slice(start_ms: u64, end_ms: u64) -> ClipSegmentSlice {
        ClipSegmentSlice {
            path: "1721400000000.mp4".into(),
            start_ms,
            end_ms,
        }
    }

    fn starting_at(keyframe_us: u64) -> SourceStart {
        SourceStart {
            keyframe_us,
            ..Default::default()
        }
    }

    /// What the shell plugin hands the app: it keeps the end of a line and adds another.
    fn as_the_app_reads(printed: &str) -> String {
        printed.replace('\n', "\n\n")
    }

    #[test]
    fn reads_where_a_copy_would_start_and_what_its_source_is_like() {
        let packets = "#software: Lavf62\n#tb 0: 1/16000\n#media_type 0: video\n\
                       0,     256000,     256528,      256,    31144, 0xe387aa21\n";
        let facts = "  Duration: 00:02:00.03, start: 0.000000, bitrate: 3048 kb/s\n\
                     Stream #0:0: Video: h264 (High), yuv420p(tv, bt709), 1280x720";
        let start = Some(SourceStart {
            keyframe_us: 16_033_000,
            kbps: Some(3048),
            hdr: false,
            reordered: true,
        });
        assert_eq!(parse_start(packets, facts), start);
        assert_eq!(
            parse_start(&as_the_app_reads(packets), &as_the_app_reads(facts)),
            start
        );
        // 16.0333… s: rounding down would seek to the keyframe before this one.
        let thirds = "#tb 0: 1/90000\n0, 1443000, 1443000, 1500, 9, 0x0\n";
        let hdr = "Video: hevc (Main 10), yuv420p10le(tv, bt2020nc/bt2020/smpte2084)";
        assert_eq!(
            parse_start(thirds, hdr),
            Some(SourceStart {
                keyframe_us: 16_033_334,
                kbps: None,
                hdr: true,
                reordered: false,
            })
        );
        assert_eq!(parse_start("#tb 0: 1/16000\n", facts), None);
        assert_eq!(parse_start("", ""), None);

        let from_the_start = start.map(|start| SourceStart {
            keyframe_us: 0,
            ..start
        });
        assert_eq!(start_of(&slice(5, 9), packets, facts), start);
        assert_eq!(start_of(&slice(5, 9), "", ""), None);
        assert_eq!(start_of(&slice(0, 9), packets, facts), from_the_start);
        assert_eq!(start_of(&slice(0, 9), "", ""), Some(starting_at(0)));
    }

    #[test]
    fn a_wide_cut_is_encoded_only_when_a_copy_cannot_start_where_it_was_asked() {
        let cut = [slice(17_300, 48_700)];
        let copy = |starts_us: Vec<u64>, early_ms| WidePlan::Copy {
            starts_us,
            start: ClipStart {
                early_ms,
                hdr: false,
            },
        };
        assert_eq!(
            plan_wide(&cut, &[starting_at(17_290_000)], true),
            copy(vec![17_290_000], 0)
        );
        let early = [starting_at(16_033_000)];
        assert_eq!(plan_wide(&cut, &early, true), WidePlan::Encode);
        // During a live, and for every cut that is only copied, the file tells how early it starts.
        assert_eq!(
            plan_wide(&cut, &early, false),
            copy(vec![16_033_000], 1_267)
        );
        let hdr = [SourceStart {
            hdr: true,
            ..early[0]
        }];
        assert_eq!(
            plan_wide(&cut, &hdr, true),
            WidePlan::Copy {
                starts_us: vec![16_033_000],
                start: ClipStart {
                    early_ms: 1_267,
                    hdr: true,
                },
            }
        );
        let long = [slice(17_300, 17_300 + LIMITS.exact_ms + 1)];
        assert_eq!(
            plan_wide(&long, &early, true),
            copy(vec![16_033_000], 1_267)
        );
        // From a keyframe, but the copy would not end where it was asked.
        let reordered = [SourceStart {
            reordered: true,
            ..starting_at(17_300_000)
        }];
        assert_eq!(plan_wide(&cut, &reordered, true), WidePlan::Encode);
        assert_eq!(
            plan_wide(&cut, &reordered, false),
            copy(vec![17_300_000], 0)
        );
        let two_files = [slice(17_300, 20_000), slice(0, 5_000)];
        let starts = [early[0], starting_at(0)];
        assert_eq!(plan_wide(&two_files, &starts, true), WidePlan::Encode);
        assert_eq!(
            plan_wide(&two_files, &starts, false),
            copy(vec![16_033_000, 0], 1_267)
        );
    }

    #[test]
    fn a_second_encode_gets_more_room_than_the_recording_within_reason() {
        let kbps = |source| quality_like(source).kbps;
        assert_eq!(kbps(None), 12_000);
        assert_eq!(kbps(Some(3_000)), 12_000);
        assert_eq!(kbps(Some(20_000)), 30_000);
        assert_eq!(kbps(Some(u32::MAX)), 60_000);
    }

    #[test]
    fn reads_how_much_is_written_and_why_a_clip_failed() {
        assert_eq!(written_ms(b"out_time_us=1500000\r\n"), Some(1_500));
        assert_eq!(written_ms(b"out_time_us=N/A\n"), None);
        assert_eq!(written_ms(b"out_time=00:00:01.500000\n"), None);
        let full = "Error writing trailer of a.mp4: No space left on device";
        assert_eq!(failure_reason(full), Msg::ClipsDiskLow.now());
        assert_eq!(failure_reason("Invalid data"), Msg::ClipsExportFailed.now());
    }

    #[test]
    fn formats_have_the_names_the_page_sends() {
        let read = |name: &str| serde_json::from_value::<ClipExportFormat>(name.into()).unwrap();
        assert_eq!(read("copy"), ClipExportFormat::Copy);
        assert_eq!(read("exact"), ClipExportFormat::Exact);
        assert_eq!(read("vertical"), ClipExportFormat::Vertical);
    }

    #[test]
    fn builds_vertical_single_and_split_filter_graphs_across_multiple_slices() {
        let slices = vec![
            ClipSegmentSlice {
                path: "1721400000000.mp4".into(),
                start_ms: 10_000,
                end_ms: 15_000,
            },
            ClipSegmentSlice {
                path: "1721400000000.p2.mp4".into(),
                start_ms: 0,
                end_ms: 8_000,
            },
        ];
        let out = Path::new("clip.mp4");
        assert!(
            !intermediate_copy_args(&slices[0], 10_000_000, out).contains(&"+faststart".to_owned())
        );
        let single = vertical_clip_args(&slices[..1], None, "libx264", true, out);
        assert!(single
            .windows(2)
            .any(|a| a == ["-af", "atrim=start=0:end=5.000"]));
        assert!(single.windows(2).any(|a| a == ["-c:a", "aac"]));
        let split_reframe = Reframe {
            x: 0.5,
            y: 0.5,
            zoom: 0.9,
            layout: Some("split".into()),
            top: Some(CropBox {
                x: 0.1,
                y: 0.1,
                zoom: 0.35,
            }),
            split_ratio: Some(0.35),
        };
        let args = vertical_clip_args(
            &slices,
            Some(&split_reframe),
            "libx264",
            true,
            Path::new("out.mp4"),
        );
        let joined = args.join(" ");
        assert!(joined.contains("-filter_complex"));
        assert!(joined.contains("concat=n=2:v=1:a=1[cv][ca];[cv]split=2[cam][main]"));
        assert!(joined.contains("vstack=inputs=2[v]"));
        assert!(joined.contains("-map [v] -map [ca]"));
        assert!(joined.contains("-preset veryfast"));
    }

    /// A recording whose frames carry their own number, as twelve black or white rows from the
    /// lowest bit on, with a beep at every second.
    fn numbered_recording(path: &Path, seconds: u32, gop_seconds: u32, b_frames: u32) {
        let gop = (gop_seconds * 30).to_string();
        let made = std::process::Command::new("ffmpeg")
            .args([
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-f",
                "lavfi",
                "-i",
            ])
            .arg(format!(
                "color=black:size=320x180:rate=30:duration={seconds},\
                 geq=lum='16+219*mod(floor(N/pow(2\\,floor(Y*12/H)))\\,2)':cb=128:cr=128"
            ))
            .args(["-f", "lavfi", "-i"])
            .arg(format!(
                "aevalsrc='if(lt(mod(t\\,1)\\,0.1)\\,0.5*sin(2*PI*1000*t)\\,0)':s=48000:d={seconds}"
            ))
            .args([
                "-c:v",
                "libx264",
                "-preset",
                "ultrafast",
                "-pix_fmt",
                "yuv420p",
            ])
            .args(["-g", &gop, "-keyint_min", &gop, "-sc_threshold", "0"])
            .args(["-bf", &b_frames.to_string(), "-b_strategy", "0"])
            .args(["-c:a", "aac"])
            .arg(path)
            .status()
            .expect("generate a numbered recording");
        assert!(made.success(), "generate a numbered recording");
    }

    fn output(program: &str, args: &[&str], file: &Path) -> Vec<u8> {
        let out = std::process::Command::new(program)
            .args(args.iter().map(|arg| {
                if *arg == "FILE" {
                    file.to_string_lossy().into_owned()
                } else {
                    (*arg).to_string()
                }
            }))
            .output()
            .expect("read an exported clip");
        assert!(out.status.success(), "{program} reads {}", file.display());
        out.stdout
    }

    /// The numbers of the first and of the last frame, and how many there are.
    fn frame_numbers(clip: &Path, before_input: &[&str]) -> (u32, u32, usize) {
        let mut args = vec!["-loglevel", "error"];
        args.extend(before_input);
        args.extend(["-i", "FILE", "-map", "0:v:0", "-fps_mode", "passthrough"]);
        args.extend([
            "-vf",
            "scale=1:12:flags=area,format=gray",
            "-f",
            "rawvideo",
            "-",
        ]);
        let numbers: Vec<u32> = output("ffmpeg", &args, clip)
            .chunks_exact(12)
            .map(|rows| {
                rows.iter()
                    .enumerate()
                    .map(|(bit, row)| u32::from(*row > 127) << bit)
                    .sum()
            })
            .collect();
        assert!(
            numbers.windows(2).all(|pair| pair[1] == pair[0] + 1),
            "every frame once and in order: {numbers:?}"
        );
        (numbers[0], *numbers.last().unwrap(), numbers.len())
    }

    /// When the first beep starts, in seconds from the start of the clip.
    fn first_beep(clip: &Path) -> f64 {
        let args = [
            "-loglevel",
            "error",
            "-i",
            "FILE",
            "-ac",
            "1",
            "-ar",
            "8000",
            "-f",
            "s16le",
            "-",
        ];
        let samples = output("ffmpeg", &args, clip);
        let loud = samples
            .chunks_exact(2)
            .position(|s| i16::from_le_bytes([s[0], s[1]]).unsigned_abs() > 4_000);
        loud.expect("a beep") as f64 / 8_000.0
    }

    /// Width, height and duration in seconds.
    fn shape(clip: &Path) -> (u64, u64, f64) {
        let args = [
            "-v",
            "error",
            "-show_entries",
            "stream=width,height:format=duration",
            "-of",
            "json",
            "FILE",
        ];
        let facts: serde_json::Value =
            serde_json::from_slice(&output("ffprobe", &args, clip)).expect("read FFprobe output");
        let video = &facts["streams"][0];
        (
            video["width"].as_u64().unwrap(),
            video["height"].as_u64().unwrap(),
            facts["format"]["duration"]
                .as_str()
                .unwrap()
                .parse()
                .unwrap(),
        )
    }

    /// `export_one_clip`, with the FFmpeg on PATH instead of the bundled one.
    fn cut(
        slices: &[ClipSegmentSlice],
        format: ClipExportFormat,
        may_encode: bool,
        dest: &Path,
    ) -> u64 {
        let run = |args: Vec<String>| {
            let done = std::process::Command::new("ffmpeg")
                .args(args)
                .output()
                .expect("run FFmpeg");
            let read = |printed: &[u8]| as_the_app_reads(&String::from_utf8_lossy(printed));
            let facts = read(&done.stderr);
            assert!(done.status.success(), "{facts}");
            (read(&done.stdout), facts)
        };
        if format == ClipExportFormat::Vertical {
            run(vertical_clip_args(slices, None, "libx264", true, dest));
            return 0;
        }
        let starts: Vec<SourceStart> = slices
            .iter()
            .map(|slice| {
                let (packets, facts) = run(start_probe_args(slice));
                start_of(slice, &packets, &facts).expect("find the keyframe")
            })
            .collect();
        match plan_wide(
            slices,
            &starts,
            format == ClipExportFormat::Exact && may_encode,
        ) {
            WidePlan::Encode => {
                let quality = quality_like(starts[0].kbps);
                run(concat_reencode_args(slices, "libx264", quality, true, dest));
                0
            }
            WidePlan::Copy { starts_us, start } => {
                run(single_copy_args(&slices[0], starts_us[0], dest));
                start.early_ms
            }
        }
    }

    #[test]
    #[ignore = "requires verified ffmpeg and ffprobe on PATH in a disposable contributor checkout"]
    fn e2e_a_cut_has_exactly_the_frames_and_the_sound_that_were_asked_for() {
        use ClipExportFormat::{Copy, Exact, Vertical};

        let dir = tempfile::tempdir().expect("create disposable clip fixture");
        // One player of Windows shows a copy from its keyframe on, whatever the file asks for.
        let as_windows = ["-ignore_editlist", "1"];
        for gop in [2, 4] {
            let first = dir.path().join(format!("172140000000{gop}.mp4"));
            let second = dir.path().join(format!("172140000000{gop}.p2.mp4"));
            numbered_recording(&first, 20, gop, 0);
            numbered_recording(&second, 8, gop, 0);
            let part = |path: &Path, start_ms, end_ms| ClipSegmentSlice {
                path: path.to_string_lossy().into_owned(),
                start_ms,
                end_ms,
            };
            let clip = dir.path().join("clip.mp4");
            let keyframe = 7 / gop * gop;
            let early_ms = u64::from(7_300 - keyframe * 1000);
            // Between keyframes; then the same with the encoder busy, on a keyframe, and vertical.
            for (from_ms, format, may_encode, starts_ms) in [
                (7_300, Exact, true, 7_300),
                (7_300, Exact, false, 7_300 - early_ms),
                (7_300, Copy, true, 7_300 - early_ms),
                (8_000, Exact, true, 8_000),
                (7_300, Vertical, true, 7_300),
            ] {
                let case =
                    format!("{format:?} from {from_ms} ms, GOP {gop} s, encode {may_encode}");
                let early = cut(&[part(&first, from_ms, 17_900)], format, may_encode, &clip);
                assert_eq!(early, from_ms - starts_ms, "{case}");
                let first_frame = (starts_ms * 30 / 1000) as u32;
                let count = ((17_900 - starts_ms) * 30 / 1000) as usize;
                let (opens, closes, frames) = frame_numbers(&clip, &[]);
                assert_eq!(opens, first_frame, "{case}");
                assert!(
                    closes.abs_diff(17_900 * 30 / 1000 - 1) <= 1,
                    "{case}: ends at {closes}"
                );
                assert!(frames.abs_diff(count) <= 1, "{case}: {frames} frames");
                assert_eq!(frame_numbers(&clip, &as_windows).0, first_frame, "{case}");
                let beep = (1_000 - starts_ms % 1_000) % 1_000;
                let heard = first_beep(&clip);
                assert!(
                    (heard - beep as f64 / 1000.0).abs() < 0.04,
                    "{case}: beep at {heard}"
                );
                let (width, height, seconds) = shape(&clip);
                let expected = (17_900 - starts_ms) as f64 / 1000.0;
                assert!((seconds - expected).abs() < 0.07, "{case}: {seconds} s");
                let size = if format == Vertical {
                    (1080, 1920)
                } else {
                    (320, 180)
                };
                assert_eq!((width, height), size, "{case}");
            }

            // Across two files: the end of one and the start of the next.
            let both = [part(&first, 15_500, 20_000), part(&second, 0, 3_000)];
            assert_eq!(cut(&both, Exact, true, &clip), 0);
            let args = [
                "-loglevel",
                "error",
                "-i",
                "FILE",
                "-map",
                "0:v:0",
                "-vf",
                "scale=1:12:flags=area,format=gray",
                "-f",
                "rawvideo",
                "-",
            ];
            let frames = output("ffmpeg", &args, &clip).len() / 12;
            assert!(
                frames.abs_diff(225) <= 1,
                "GOP {gop} s: {frames} frames in two files"
            );
            assert!((first_beep(&clip) - 0.5).abs() < 0.04, "GOP {gop} s");
        }
    }

    #[test]
    #[ignore = "requires verified ffmpeg and ffprobe on PATH in a disposable contributor checkout"]
    fn e2e_a_cut_of_reordered_frames_ends_where_it_was_asked() {
        let dir = tempfile::tempdir().expect("create disposable clip fixture");
        let recording = dir.path().join("1721400000000.mp4");
        numbered_recording(&recording, 12, 2, 3);
        let clip = dir.path().join("clip.mp4");
        // The very start, a keyframe and the middle of a group of frames.
        for start_ms in [0, 4_000, 4_300] {
            let part = ClipSegmentSlice {
                path: recording.to_string_lossy().into_owned(),
                start_ms,
                end_ms: 9_100,
            };
            assert_eq!(cut(&[part], ClipExportFormat::Exact, true, &clip), 0);
            let (opens, closes, _) = frame_numbers(&clip, &[]);
            assert_eq!(opens, (start_ms * 30 / 1000) as u32);
            let last = 9_100 * 30 / 1000 - 1;
            assert!(
                closes.abs_diff(last) <= 1,
                "from {start_ms}: ends at {closes}"
            );
        }
    }

    #[test]
    #[ignore = "requires verified ffmpeg and ffprobe on PATH in a disposable contributor checkout"]
    fn e2e_a_recording_in_hdr_is_only_copied() {
        let dir = tempfile::tempdir().expect("create disposable clip fixture");
        let plain = dir.path().join("1721400000000.mp4");
        numbered_recording(&plain, 12, 2, 0);
        let clip = dir.path().join("clip.mp4");
        let early = |recording: &Path| {
            let part = ClipSegmentSlice {
                path: recording.to_string_lossy().into_owned(),
                start_ms: 7_300,
                end_ms: 9_000,
            };
            cut(&[part], ClipExportFormat::Exact, true, &clip)
        };
        assert_eq!(early(&plain), 0);
        // The two curves of HDR: PQ and HLG.
        for curve in [16, 18] {
            let hdr = dir.path().join(format!("17214000000{curve}.mp4"));
            let tagged = std::process::Command::new("ffmpeg")
                .args(["-loglevel", "error", "-i"])
                .arg(&plain)
                .args(["-c", "copy", "-bsf:v"])
                .arg(format!(
                    "h264_metadata=colour_primaries=9:transfer_characteristics={curve}:matrix_coefficients=9"
                ))
                .arg(&hdr)
                .status()
                .expect("tag a recording as HDR");
            assert!(tagged.success(), "tag a recording as HDR");
            assert_eq!(early(&hdr), 1_300, "curve {curve}");
        }
    }

    #[test]
    #[ignore = "requires verified ffmpeg and ffprobe on PATH in a disposable contributor checkout"]
    fn e2e_reencoded_clips_keep_audio_and_video_aligned_across_a_frame_gap() {
        use std::process::Command;

        let dir = tempfile::tempdir().expect("create disposable clip fixture");
        let input = dir.path().join("1721400000000.mp4");
        let generated = Command::new("ffmpeg")
            .args(["-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i"])
            .arg("testsrc2=size=320x180:rate=30:duration=4")
            .args(["-f", "lavfi", "-i", "sine=sample_rate=48000:duration=4"])
            .args([
                "-vf",
                "select=eq(n\\,0)+gte(t\\,2)",
                "-fps_mode",
                "vfr",
                "-c:v",
                "libx264",
                "-preset",
                "ultrafast",
                "-g",
                "120",
                "-c:a",
                "aac",
            ])
            .arg(&input)
            .status()
            .expect("generate media with a video gap");
        assert!(generated.success(), "generate media with a video gap");

        let first = ClipSegmentSlice {
            path: input.to_string_lossy().into_owned(),
            start_ms: 1_000,
            end_ms: 2_500,
        };
        let second = ClipSegmentSlice {
            start_ms: 2_500,
            end_ms: 3_500,
            ..first.clone()
        };
        let single = dir.path().join("vertical.mp4");
        let batch = dir.path().join("vertical-concat.mp4");
        let concat = dir.path().join("horizontal-concat.mp4");
        let slices = [first.clone(), second];

        for (path, args, expected) in [
            (
                &single,
                vertical_clip_args(&[first], None, "libx264", true, &single),
                1.5,
            ),
            (
                &batch,
                vertical_clip_args(&slices, None, "libx264", true, &batch),
                2.5,
            ),
            (
                &concat,
                concat_reencode_args(&slices, "libx264", quality_like(None), true, &concat),
                2.5,
            ),
        ] {
            let exported = Command::new("ffmpeg")
                .args(args)
                .status()
                .expect("run clip export");
            assert!(exported.success(), "export {}", path.display());
            let probe = Command::new("ffprobe")
                .args([
                    "-v",
                    "error",
                    "-show_entries",
                    "stream=codec_type,start_time,duration",
                    "-of",
                    "json",
                ])
                .arg(path)
                .output()
                .expect("probe exported clip");
            assert!(probe.status.success(), "probe {}", path.display());
            let report: serde_json::Value =
                serde_json::from_slice(&probe.stdout).expect("read FFprobe output");
            let tracks = report["streams"].as_array().expect("read clip tracks");
            assert_eq!(tracks.len(), 2, "expected video and audio: {tracks:?}");
            for kind in ["video", "audio"] {
                let track = tracks
                    .iter()
                    .find(|track| track["codec_type"] == kind)
                    .expect("find clip track");
                let start: f64 = track["start_time"].as_str().unwrap().parse().unwrap();
                let duration: f64 = track["duration"].as_str().unwrap().parse().unwrap();
                assert!(
                    start.abs() < 0.06 && (duration - expected).abs() < 0.06,
                    "{kind} in {} starts at {start}, runs for {duration}, expected {expected}s from zero",
                    path.display()
                );
            }
        }
    }

    #[test]
    #[ignore = "requires verified ffmpeg and ffprobe on PATH in a disposable contributor checkout"]
    fn e2e_concatenates_two_mp4_segments_in_copy_and_vertical_split_modes() {
        use std::process::Command;

        let dir = std::env::temp_dir().join(format!("corneta-clips-e2e-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();

        let seg1 = dir.join("1721400000000.mp4");
        let seg2 = dir.join("1721400000000.p2.mp4");
        for (target, freq) in [(&seg1, "440"), (&seg2, "660")] {
            let ok = Command::new("ffmpeg")
                .args(["-y", "-hide_banner", "-loglevel", "error"])
                .args(["-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=30:d=3"])
                .args([
                    "-f",
                    "lavfi",
                    "-i",
                    &format!("sine=frequency={freq}:sample_rate=48000:duration=3"),
                ])
                .args([
                    "-c:v",
                    "libx264",
                    "-preset",
                    "ultrafast",
                    "-g",
                    "30",
                    "-pix_fmt",
                    "yuv420p",
                    "-c:a",
                    "aac",
                    "-ar",
                    "48000",
                    "-ac",
                    "2",
                    "-b:a",
                    "128k",
                ])
                .arg(target)
                .status()
                .is_ok_and(|s| s.success());
            assert!(ok, "generate fixture {}", target.display());
        }

        let slices = vec![
            ClipSegmentSlice {
                path: seg1.to_string_lossy().into(),
                start_ms: 1000,
                end_ms: 3000,
            },
            ClipSegmentSlice {
                path: seg2.to_string_lossy().into(),
                start_ms: 0,
                end_ms: 2000,
            },
        ];

        // 1. Copy concat across two segments using TempDirGuard.
        let copy_out = dir.join("concat-copy.mp4");
        {
            let tmp = TempDirGuard::new(&dir, "e2e").unwrap();
            let mut list = String::new();
            for (i, s) in slices.iter().enumerate() {
                let part = tmp.path().join(format!("p{i}.mp4"));
                let ok = Command::new("ffmpeg")
                    .args(single_copy_args(s, s.start_ms * 1000, &part))
                    .status()
                    .is_ok_and(|st| st.success());
                assert!(ok, "slice copy {i}");
                list.push_str(&format!("file '{}'\n", escape_concat_path(&part)));
            }
            let list_file = tmp.path().join("list.txt");
            std::fs::write(&list_file, list).unwrap();
            let ok = Command::new("ffmpeg")
                .args(concat_copy_args(&list_file, &copy_out))
                .status()
                .is_ok_and(|st| st.success());
            assert!(ok, "concat copy");
        }
        assert!(copy_out.is_file() && std::fs::metadata(&copy_out).unwrap().len() > 10_000);

        // 2. Vertical 9:16 split (camera over gameplay) concat across two segments.
        let split_out = dir.join("concat-split.mp4");
        let split_reframe = Reframe {
            x: 0.5,
            y: 0.5,
            zoom: 0.9,
            layout: Some("split".into()),
            top: Some(CropBox {
                x: 0.15,
                y: 0.15,
                zoom: 0.35,
            }),
            split_ratio: Some(0.35),
        };
        let ok = Command::new("ffmpeg")
            .args(vertical_clip_args(
                &slices,
                Some(&split_reframe),
                "libx264",
                true,
                &split_out,
            ))
            .status()
            .is_ok_and(|st| st.success());
        assert!(ok, "vertical split concat");

        let probe = Command::new("ffprobe")
            .args([
                "-hide_banner",
                "-v",
                "error",
                "-select_streams",
                "v:0",
                "-show_entries",
                "stream=width,height",
                "-of",
                "compact",
            ])
            .arg(&split_out)
            .output()
            .expect("probe split output");
        let meta = String::from_utf8_lossy(&probe.stdout);
        assert!(meta.contains("width=1080"), "expected 1080 width: {meta}");
        assert!(meta.contains("height=1920"), "expected 1920 height: {meta}");

        let _ = std::fs::remove_dir_all(&dir);
    }
}
