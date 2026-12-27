//! GPU-resident decode/crop/scale/encode. NVIDIA is on by default; Quick Sync and AMD stay
//! opt-in until measured on their hardware. Unsupported codecs, CPU filters and providers retain
//! the stable path, and a destination whose GPU pipeline exits before a healthy run goes back to
//! that path for the rest of the live.
use crate::engine::CARD_FORMAT;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use tauri::AppHandle;
use tauri_plugin_shell::{process::CommandEvent, ShellExt};

const SWITCH: &str = "CORNETA_EXPERIMENTAL_GPU_PIPELINE";
const PROBE_TIMEOUT: Duration = Duration::from_millis(2500);
const MAX_HW_DIMENSION: u32 = 4096;

/// Probed video header of the active local feed (`out_source`).
#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct SourceVideo {
    pub codec: String,
    pub width: u32,
    pub height: u32,
}

#[derive(Clone, Copy, Debug, PartialEq)]
enum FilterShape {
    Scale {
        width: u32,
        height: u32,
    },
    CropScale {
        crop: CropSpec,
        width: u32,
        height: u32,
    },
}

#[derive(Clone, Copy, Debug, PartialEq)]
enum CropSpec {
    Reframe {
        ar: f64,
        x: f64,
        y: f64,
        zoom: f64,
    },
    Pixels {
        width: u32,
        height: u32,
        x: Option<u32>,
        y: Option<u32>,
    },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct ResolvedCrop {
    cw: u32,
    ch: u32,
    left: u32,
    top: u32,
    right: u32,
    bottom: u32,
}

impl SourceVideo {
    /// The size MediaMTX reads from the parameter sets. A probe would first wait for a keyframe.
    /// AV1 keeps the probe because its header can disagree with the decoded size.
    pub fn from_feed(feed: &crate::engine_policy::Feed) -> Option<Self> {
        let codec = feed
            .codec
            .filter(|codec| feed.ready && *codec != crate::platforms::VideoCodec::Av1)?;
        let (width, height) = feed.size?;
        Some(Self {
            codec: codec.as_str().into(),
            width,
            height,
        })
    }
}

/// `0` turns the pipeline off, as a support escape hatch.
pub(crate) fn enabled() -> bool {
    std::env::var(SWITCH).map_or(true, |value| value != "0")
}

/// One cache per feed and live. In-flight probes cannot repopulate a replaced input.
#[derive(Clone, Default)]
pub(crate) struct SourceCache(
    std::sync::Arc<std::sync::Mutex<std::sync::Arc<tokio::sync::OnceCell<SourceVideo>>>>,
);

impl SourceCache {
    pub fn invalidate(&self) {
        *self.0.lock().unwrap() = Default::default();
    }

    pub fn seed(&self, video: SourceVideo) {
        let mut cell = self.0.lock().unwrap();
        if cell.get() != Some(&video) {
            *cell = std::sync::Arc::new(tokio::sync::OnceCell::new_with(Some(video)));
        }
    }
}

pub(crate) async fn candidate_for_live(
    cache: &SourceCache,
    app: &AppHandle,
    args: &[String],
    running: &AtomicBool,
) -> Option<Vec<String>> {
    let unmeasured = unmeasured_enabled();
    let cell = cache.0.lock().unwrap().clone();
    if !needs_source_video_for(args, unmeasured) {
        return candidate_for(args, cell.get(), unmeasured);
    }
    let source_url = input_url(args)?;
    let source = cell
        .get_or_try_init(|| async { probe_source_video(app, source_url, running).await.ok_or(()) })
        .await
        .ok()?;
    candidate_for(args, Some(source), unmeasured)
}

fn unmeasured_enabled() -> bool {
    std::env::var(SWITCH).is_ok_and(|value| value == "1")
}

fn valid_even_dim(value: u32, min: u32) -> bool {
    (min..=MAX_HW_DIMENSION).contains(&value) && value.is_multiple_of(2)
}

fn valid_output_dims(width: u32, height: u32) -> bool {
    valid_even_dim(width, 16) && valid_even_dim(height, 16)
}

fn parse_scale_dims(spec: &str) -> Option<(u32, u32)> {
    let (w, h) = spec.split_once(':')?;
    let width: u32 = w.parse().ok()?;
    let height: u32 = h.parse().ok()?;
    valid_output_dims(width, height).then_some((width, height))
}

fn parse_crop_spec(spec: &str) -> Option<CropSpec> {
    let parts: Vec<&str> = spec.split(':').collect();
    match parts.as_slice() {
        [w, h] => {
            let width: u32 = w.parse().ok()?;
            let height: u32 = h.parse().ok()?;
            (width >= 16 && height >= 16).then_some(CropSpec::Pixels {
                width,
                height,
                x: None,
                y: None,
            })
        }
        [w, h, x, y] => {
            if let (Ok(width), Ok(height), Ok(px), Ok(py)) = (
                w.parse::<u32>(),
                h.parse::<u32>(),
                x.parse::<u32>(),
                y.parse::<u32>(),
            ) {
                return (width >= 16 && height >= 16).then_some(CropSpec::Pixels {
                    width,
                    height,
                    x: Some(px),
                    y: Some(py),
                });
            }
            let inner = w.strip_prefix("min(iw\\,ih*")?.strip_suffix(')')?;
            let (z_w, ar_str) = inner.split_once('*')?;
            let z_h = h.strip_prefix("ih*")?;
            if z_w != z_h {
                return None;
            }
            let (cw_repeat, x_str) = x.strip_prefix("(iw-")?.rsplit_once(")*")?;
            let (ch_repeat, y_str) = y.strip_prefix("(ih-")?.rsplit_once(")*")?;
            if cw_repeat != *w || ch_repeat != *h {
                return None;
            }
            let zoom: f64 = z_w.parse().ok()?;
            let ar: f64 = ar_str.parse().ok()?;
            let pan_x: f64 = x_str.parse().ok()?;
            let pan_y: f64 = y_str.parse().ok()?;
            if !zoom.is_finite()
                || !ar.is_finite()
                || !pan_x.is_finite()
                || !pan_y.is_finite()
                || !(0.25..=1.0).contains(&zoom)
                || !(0.0 < ar && ar <= 16.0)
                || !(0.0..=1.0).contains(&pan_x)
                || !(0.0..=1.0).contains(&pan_y)
            {
                return None;
            }
            Some(CropSpec::Reframe {
                ar,
                x: pan_x,
                y: pan_y,
                zoom,
            })
        }
        _ => None,
    }
}

fn parse_filter_shape(vf: &str) -> Option<FilterShape> {
    if let Some(scale) = vf.strip_prefix("scale=") {
        let (width, height) = parse_scale_dims(scale)?;
        return Some(FilterShape::Scale { width, height });
    }
    let (crop_part, scale_part) = vf.rsplit_once(",scale=")?;
    let crop = parse_crop_spec(crop_part.strip_prefix("crop=")?)?;
    let (width, height) = parse_scale_dims(scale_part)?;
    Some(FilterShape::CropScale {
        crop,
        width,
        height,
    })
}

impl CropSpec {
    // Align crops to 2x2 macroblock/chroma boundaries matching FFmpeg's 4:2:0 behavior.
    fn resolve(self, src_w: u32, src_h: u32) -> Option<ResolvedCrop> {
        if !valid_even_dim(src_w, 48) || !valid_even_dim(src_h, 16) {
            return None;
        }
        let (cw, ch, left, top) = match self {
            Self::Reframe { ar, x, y, zoom } => {
                let cw_f = (src_w as f64).min((src_h as f64) * zoom * ar);
                let ch_f = (src_h as f64) * zoom;
                let cw = ((cw_f as u32) & !1).min(src_w);
                let ch = ((ch_f as u32) & !1).min(src_h);
                if cw < 16 || ch < 16 {
                    return None;
                }
                let left = ((((src_w as f64) - cw_f).max(0.0) * x) as u32 & !1).min(src_w - cw);
                let top = ((((src_h as f64) - ch_f).max(0.0) * y) as u32 & !1).min(src_h - ch);
                (cw, ch, left, top)
            }
            Self::Pixels {
                width,
                height,
                x,
                y,
            } => {
                let cw = width & !1;
                let ch = height & !1;
                if cw < 16 || ch < 16 || cw > src_w || ch > src_h {
                    return None;
                }
                let left = x.unwrap_or((src_w - cw) / 2) & !1;
                let top = y.unwrap_or((src_h - ch) / 2) & !1;
                if left + cw > src_w || top + ch > src_h {
                    return None;
                }
                (cw, ch, left, top)
            }
        };
        Some(ResolvedCrop {
            cw,
            ch,
            left,
            top,
            right: src_w - left - cw,
            bottom: src_h - top - ch,
        })
    }
}

fn input_index(args: &[String]) -> Option<usize> {
    args.iter().position(|arg| arg == "-i")
}

/// Separates the frame picker that leads every live conversion. It reads timestamps alone, so it
/// runs unchanged on frames that never leave the GPU.
fn split_picker(vf: &str) -> (&str, &str) {
    let end = if vf.starts_with("select=") {
        // Commas inside the expression are escaped.
        vf.match_indices(',')
            .find(|(at, _)| !vf[..*at].ends_with('\\'))
            .map_or(vf.len(), |(at, _)| at + 1)
    } else {
        0
    };
    vf.split_at(end)
}

/// Separates the card of the pause screen, and the choice between it and the crop, from that crop.
fn split_card(picture: &str) -> (&str, Option<&str>) {
    match picture.find(",setsar=1[s0];movie=") {
        Some(at) => (&picture[..at], Some(&picture[at + 1..])),
        None => (picture, None),
    }
}

/// Swaps the picture filter and keeps the picker in front of it and the card behind it. An empty
/// chain drops `-vf`.
fn replace_filter(
    args: &mut Vec<String>,
    index: usize,
    picker: &str,
    filter: &str,
    card: Option<&str>,
) {
    let card = card.map(|card| card.replacen(CARD_FORMAT, "format=nv12,hwupload", 1));
    let parts = [
        picker.trim_end_matches(','),
        filter,
        card.as_deref().unwrap_or_default(),
    ];
    let chain: Vec<&str> = parts.into_iter().filter(|part| !part.is_empty()).collect();
    if chain.is_empty() {
        args.drain(index..index + 2);
    } else {
        args[index + 1] = chain.join(",");
    }
}

fn input_url(args: &[String]) -> Option<&str> {
    let idx = input_index(args)?;
    args.get(idx + 1).map(String::as_str)
}

struct Conversion<'a> {
    input: usize,
    filter: usize,
    codec: &'a str,
    picker: &'a str,
    shape: FilterShape,
    card: Option<&'a str>,
}

fn inspect_args(args: &[String]) -> Option<Conversion<'_>> {
    if args
        .iter()
        .any(|arg| matches!(arg.as_str(), "-hwaccel" | "-filter_complex" | "-lavfi"))
    {
        return None;
    }
    let input = input_index(args)?;
    if args[..input].windows(2).any(|pair| pair[0] == "-c:v") {
        return None;
    }
    let after_input = args.get(input + 2..)?;
    let codec = after_input
        .windows(2)
        .find(|pair| pair[0] == "-c:v")?
        .get(1)?
        .as_str();
    let filter_rel = after_input.iter().position(|arg| arg == "-vf")?;
    let filter = input + 2 + filter_rel;
    let (picker, picture) = split_picker(args.get(filter + 1)?);
    let (crop, card) = split_card(picture);
    Some(Conversion {
        input,
        filter,
        codec,
        picker,
        shape: parse_filter_shape(crop)?,
        card,
    })
}

fn needs_source_video_for(args: &[String], unmeasured: bool) -> bool {
    let Some(Conversion { codec, shape, .. }) = inspect_args(args) else {
        return false;
    };
    matches!(
        (codec, shape),
        ("h264_nvenc", FilterShape::CropScale { .. })
            | ("h264_qsv", FilterShape::CropScale { .. }) if unmeasured || codec == "h264_nvenc"
    ) || (unmeasured && codec == "h264_amf" && matches!(shape, FilterShape::Scale { .. }))
}

fn is_cuda_supported_source(source_codec: &str) -> bool {
    source_codec.eq_ignore_ascii_case("h264")
        || source_codec.eq_ignore_ascii_case("hevc")
        || source_codec.eq_ignore_ascii_case("h265")
        || source_codec.eq_ignore_ascii_case("av1")
}

fn cuvid_decoder_for(source_codec: &str) -> Option<&'static str> {
    if source_codec.eq_ignore_ascii_case("h264") {
        Some("h264_cuvid")
    } else if source_codec.eq_ignore_ascii_case("hevc") || source_codec.eq_ignore_ascii_case("h265")
    {
        Some("hevc_cuvid")
    } else {
        None
    }
}

/// A camera over the main crop, or a crop for each scene, which cuvid would fix for the whole run.
fn composes_on_cpu(picture: &str) -> bool {
    (picture.starts_with("split=2[cam][main];[cam]crop=")
        && picture.ends_with("[top][bottom]vstack=inputs=2"))
        || (picture.starts_with("split=") && picture.contains("]streamselect=inputs="))
}

fn candidate_for(
    args: &[String],
    source: Option<&SourceVideo>,
    unmeasured: bool,
) -> Option<Vec<String>> {
    if args
        .windows(2)
        .any(|w| w[0] == "-vf" && composes_on_cpu(split_picker(&w[1]).1))
        && crate::engine_policy::video_codec(args) == Some("h264_nvenc")
        && !args.iter().any(|a| a == "-hwaccel")
    {
        // Composing with CUDA falls to half of real time while a game saturates the GPU, so only decode
        // stays there. cuvid copies the same frames out and keeps up under loads that slow `-hwaccel`.
        let input = input_index(args)?;
        let decoder = source
            .filter(|video| video.width.max(video.height) <= MAX_HW_DIMENSION)
            .and_then(|video| cuvid_decoder_for(&video.codec));
        let decode = match decoder {
            Some(decoder) => vec!["-c:v", decoder],
            None => vec!["-hwaccel", "cuda", "-hwaccel_output_format", "nv12"],
        };
        let mut result = args.to_vec();
        result.splice(input..input, decode.into_iter().map(String::from));
        return Some(result);
    }
    let Conversion {
        input,
        filter: filter_index,
        codec,
        picker,
        shape,
        card,
    } = inspect_args(args)?;
    if card.is_some() && codec != "h264_nvenc" {
        return None;
    }
    // NVENC takes only frames of the device it opened on. Naming the device lets `hwupload` put the
    // card on the one that decodes, while `hwupload_cuda` would open another.
    let device = card.is_some().then_some(["-init_hw_device", "cuda"]);
    let decode = |options: &[&str]| -> Vec<String> {
        let device = device.iter().flatten();
        device.chain(options).map(|arg| (*arg).into()).collect()
    };
    if let Some(src) = source {
        if codec == "h264_nvenc" {
            if !is_cuda_supported_source(&src.codec) {
                return None;
            }
        } else if !src.codec.eq_ignore_ascii_case("h264") {
            return None;
        }
    }
    let mut result = args.to_vec();
    match (codec, shape) {
        ("h264_nvenc", FilterShape::Scale { width, height }) => {
            let filter = if source.is_some_and(|s| (s.width, s.height) == (width, height)) {
                String::new()
            } else {
                format!("scale_cuda=w={width}:h={height}:format=nv12")
            };
            replace_filter(&mut result, filter_index, picker, &filter, card);
            result.splice(
                input..input,
                decode(&["-hwaccel", "cuda", "-hwaccel_output_format", "cuda"]),
            );
            Some(result)
        }
        // scale_cuda ignores AVFrame->crop_* on CUDA surfaces; *_cuvid crops and scales in NVDEC/VRAM.
        (
            "h264_nvenc",
            FilterShape::CropScale {
                crop,
                width,
                height,
            },
        ) => {
            let src = source?;
            let resolved = crop.resolve(src.width, src.height)?;
            if let Some(decoder) = cuvid_decoder_for(&src.codec) {
                replace_filter(&mut result, filter_index, picker, "", card);
                let mut prefix = decode(&[
                    "-hwaccel",
                    "cuda",
                    "-hwaccel_output_format",
                    "cuda",
                    "-c:v",
                    decoder,
                ]);
                if resolved.top != 0
                    || resolved.bottom != 0
                    || resolved.left != 0
                    || resolved.right != 0
                {
                    prefix.push("-crop".into());
                    prefix.push(format!(
                        "{}x{}x{}x{}",
                        resolved.top, resolved.bottom, resolved.left, resolved.right
                    ));
                }
                prefix.push("-resize".into());
                prefix.push(format!("{width}x{height}"));
                result.splice(input..input, prefix);
                Some(result)
            } else if src.codec.eq_ignore_ascii_case("av1") {
                // av1_cuvid faults on pre-keyframe RTMP packets; native NVDEC hwaccel + crop + scale_cuda avoids cuvid.
                let upload = card.map_or("hwupload_cuda", |_| "hwupload");
                let filter = format!(
                    "crop={}:{}:{}:{},{upload},scale_cuda=w={width}:h={height}:format=nv12",
                    resolved.cw, resolved.ch, resolved.left, resolved.top
                );
                replace_filter(&mut result, filter_index, picker, &filter, card);
                result.splice(input..input, decode(&["-hwaccel", "cuda"]));
                Some(result)
            } else {
                None
            }
        }
        ("h264_qsv", FilterShape::Scale { width, height }) if unmeasured => {
            let filter = format!("scale_qsv=w={width}:h={height}:format=nv12");
            replace_filter(&mut result, filter_index, picker, &filter, None);
            result.splice(
                input..input,
                ["-hwaccel", "qsv", "-hwaccel_output_format", "qsv"].map(String::from),
            );
            Some(result)
        }
        (
            "h264_qsv",
            FilterShape::CropScale {
                crop,
                width,
                height,
            },
        ) if unmeasured => {
            let src = source?;
            let r = crop.resolve(src.width, src.height)?;
            let filter = format!(
                "vpp_qsv=cw={}:ch={}:cx={}:cy={}:w={width}:h={height}:format=nv12",
                r.cw, r.ch, r.left, r.top
            );
            replace_filter(&mut result, filter_index, picker, &filter, None);
            result.splice(
                input..input,
                ["-hwaccel", "qsv", "-hwaccel_output_format", "qsv"].map(String::from),
            );
            Some(result)
        }
        // scale_d3d11 rejects D3D11 decoder array textures; only 1:1 re-encodes pass textures directly to AMF.
        ("h264_amf", FilterShape::Scale { width, height }) if unmeasured => {
            let src = source?;
            if src.width != width || src.height != height {
                return None;
            }
            replace_filter(&mut result, filter_index, picker, "", None);
            result.splice(
                input..input,
                ["-hwaccel", "d3d11va", "-hwaccel_output_format", "d3d11"].map(String::from),
            );
            Some(result)
        }
        _ => None,
    }
}

fn strip_parenthesized(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut depth = 0u32;
    for ch in input.chars() {
        match ch {
            '(' => depth = depth.saturating_add(1),
            ')' => depth = depth.saturating_sub(1),
            _ if depth == 0 => out.push(ch),
            _ => {}
        }
    }
    out
}

pub(crate) fn parse_source_video(stderr: &str) -> Option<SourceVideo> {
    let mut source_codec = None;
    let mut size = None;
    for line in stderr.lines() {
        let Some(stream) = line.trim_start().strip_prefix("Stream #0:") else {
            continue;
        };
        let Some((_, rest)) = stream.split_once(": Video: ") else {
            continue;
        };
        let cleaned = strip_parenthesized(rest);
        let mut fields = cleaned.split(',');
        let codec = fields
            .next()?
            .split_whitespace()
            .next()?
            .trim()
            .to_ascii_lowercase();
        // The probe maps 0:v:0. Audio may arrive before its first keyframe, leaving the
        // input header without a size until FFmpeg describes the decoded output.
        if codec == "wrapped_avframe" {
            if source_codec.is_none() {
                continue;
            }
        } else if source_codec.is_none() {
            source_codec = Some(codec);
        } else {
            continue;
        }
        for field in fields {
            let token = field.split_whitespace().next().unwrap_or("");
            let mut nums = token.split(|ch: char| !ch.is_ascii_digit());
            let (Some(Ok(width)), Some(Ok(height)), None) = (
                nums.next().map(str::parse::<u32>),
                nums.next().map(str::parse::<u32>),
                nums.next(),
            ) else {
                continue;
            };
            if width >= 16 && height >= 16 && token == format!("{width}x{height}") {
                size = Some((width, height));
                break;
            }
        }
    }
    let (width, height) = size?;
    Some(SourceVideo {
        codec: source_codec?,
        width,
        height,
    })
}

fn observe_probe(output: &mut String, bytes: &[u8]) -> Option<SourceVideo> {
    if output.len() + bytes.len() > 32 * 1024 {
        return None;
    }
    output.push_str(&String::from_utf8_lossy(bytes));
    output.push('\n');
    let video = parse_source_video(output)?;
    // Some AV1 streams report a different coded size before the first decoded frame.
    (!video.codec.eq_ignore_ascii_case("av1") || output.contains("Video: wrapped_avframe,"))
        .then_some(video)
}

async fn probe_source_video(
    app: &AppHandle,
    source_url: &str,
    running: &AtomicBool,
) -> Option<SourceVideo> {
    let command = app.shell().sidecar(crate::media_tools::FFMPEG).ok()?;
    let mut args = vec!["-hide_banner".to_string()];
    if source_url.contains("://") {
        args.extend(["-rw_timeout".into(), "1500000".into()]);
    }
    if source_url.starts_with("rtmp://") || source_url.starts_with("rtmps://") {
        args.extend(["-rtmp_enhanced_codecs".into(), "hvc1,av01".into()]);
    }
    args.extend([
        "-analyzeduration".into(),
        "500000".into(),
        "-probesize".into(),
        "262144".into(),
        "-i".into(),
        source_url.to_string(),
        "-map".into(),
        "0:v:0".into(),
        "-frames:v".into(),
        "1".into(),
        "-an".into(),
        "-sn".into(),
        "-f".into(),
        "null".into(),
        "-".into(),
    ]);
    let (mut events, child) = command.args(args).spawn().ok()?;
    crate::job::adopt_live_pid(child.pid());

    let mut output = String::new();
    let deadline = tokio::time::Instant::now() + PROBE_TIMEOUT;
    let mut poll = tokio::time::interval(Duration::from_millis(100));
    poll.tick().await;
    let (terminated, result) = loop {
        tokio::select! {
            ev = events.recv() => match ev {
                Some(CommandEvent::Stdout(bytes) | CommandEvent::Stderr(bytes)) => {
                    if let Some(video) = observe_probe(&mut output, &bytes) {
                        break (false, Some(video));
                    }
                }
                Some(CommandEvent::Terminated(_)) | None => break (true, parse_source_video(&output)),
                _ => {}
            },
            _ = poll.tick() => {
                if !running.load(Ordering::Relaxed) || tokio::time::Instant::now() >= deadline {
                    break (false, None);
                }
            }
        }
    };
    if !terminated {
        let _ = tauri::async_runtime::spawn_blocking(move || {
            crate::commands::kill_sidecar(child);
        })
        .await;
    }
    result.filter(|_| running.load(Ordering::Relaxed))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn args(codec: &str, filter: &str) -> Vec<String> {
        ["-i", "input", "-vf", filter, "-c:v", codec, "out"]
            .map(String::from)
            .to_vec()
    }

    fn h264_1080p() -> SourceVideo {
        SourceVideo {
            codec: "h264".into(),
            width: 1920,
            height: 1080,
        }
    }

    #[test]
    fn keeps_supported_landscape_and_portrait_scales_on_one_device() {
        for (filter, expected_cuda, expected_qsv) in [
            (
                "scale=1280:720",
                "scale_cuda=w=1280:h=720:format=nv12",
                "scale_qsv=w=1280:h=720:format=nv12",
            ),
            (
                "scale=720:1280",
                "scale_cuda=w=720:h=1280:format=nv12",
                "scale_qsv=w=720:h=1280:format=nv12",
            ),
            (
                "scale=1080:1920",
                "scale_cuda=w=1080:h=1920:format=nv12",
                "scale_qsv=w=1080:h=1920:format=nv12",
            ),
        ] {
            let nvenc = candidate_for(&args("h264_nvenc", filter), None, false).unwrap();
            assert!(nvenc.windows(2).any(|pair| pair == ["-hwaccel", "cuda"]));
            assert!(nvenc.iter().any(|arg| arg == expected_cuda));

            let qsv = candidate_for(&args("h264_qsv", filter), None, true).unwrap();
            assert!(qsv.windows(2).any(|pair| pair == ["-hwaccel", "qsv"]));
            assert!(qsv.iter().any(|arg| arg == expected_qsv));
            assert!(candidate_for(&args("h264_qsv", filter), None, false).is_none());
        }
    }

    #[test]
    fn composed_portraits_keep_cpu_filters_and_decode_on_the_gpu() {
        let scenes = "split=2[i0][i1];[i0]crop=608:1080:0:0[c0];[i1]crop=608:1080:1312:0[c1];[c0][c1]streamselect=inputs=2:map=1,scale=720:1280,setsar=1";
        let split = "split=2[cam][main];[cam]crop=min(ih*0.3000\\,iw/1.6071)*1.6071:min(ih*0.3000\\,iw/1.6071):(iw-min(ih*0.3000\\,iw/1.6071)*1.6071)*1.0000:(ih-min(ih*0.3000\\,iw/1.6071))*1.0000,scale=720:448,setsar=1[top];[main]crop=min(ih*1.0000\\,iw/0.8654)*0.8654:min(ih*1.0000\\,iw/0.8654):(iw-min(ih*1.0000\\,iw/0.8654)*0.8654)*0.5000:(ih-min(ih*1.0000\\,iw/0.8654))*0.5000,scale=720:832,setsar=1[bottom];[top][bottom]vstack=inputs=2";
        let sized = |codec: &str, width, height| SourceVideo {
            codec: codec.into(),
            width,
            height,
        };
        for filter in [split, scenes] {
            let filter = format!("{},{filter}", crate::engine::pick_frames(30));
            let original = args("h264_nvenc", &filter);
            for (source, decode) in [
                (Some(h264_1080p()), &["-c:v", "h264_cuvid"][..]),
                (Some(sized("hevc", 3840, 2160)), &["-c:v", "hevc_cuvid"]),
                (Some(sized("av1", 1920, 1080)), &SHARED_DECODE),
                (Some(sized("h264", 5120, 1440)), &SHARED_DECODE),
                (None, &SHARED_DECODE),
            ] {
                let mut nvenc = candidate_for(&original, source.as_ref(), false).unwrap();
                let input = input_index(&nvenc).unwrap();
                assert_eq!(&nvenc[..input], decode, "{source:?}");
                nvenc.drain(..input);
                assert_eq!(nvenc, original, "only the decoder changes");
            }
            assert!(candidate_for(&args("h264_qsv", &filter), Some(&h264_1080p()), true).is_none());
            assert!(!needs_source_video_for(&original, true));
        }
    }

    #[test]
    fn a_card_for_the_pause_screen_waits_on_the_device_that_decodes() {
        let sized = |codec: &str| SourceVideo {
            codec: codec.into(),
            ..h264_1080p()
        };
        let picker = crate::engine::pick_frames(30);
        let crop = "crop=608:1080:656:0,scale=720:1280";
        let card = |format: &str| {
            format!("setsar=1[s0];movie=filename=card.png:f=png_pipe,scale=720:1280,crop=720:1280,setsar=1,{format},loop=-1:1,setpts=N*1000000/TB[s1];[s0][s1]streamselect=inputs=2:map=0")
        };
        let original = args(
            "h264_nvenc",
            &format!("{picker},{crop},{}", card(CARD_FORMAT)),
        );
        assert!(needs_source_video_for(&original, false));
        let (cuvid, native) = (
            [
                "-init_hw_device",
                "cuda",
                "-hwaccel",
                "cuda",
                "-hwaccel_output_format",
                "cuda",
            ],
            ["-init_hw_device", "cuda", "-hwaccel", "cuda"],
        );
        for (codec, decode, on_gpu) in [
            ("h264", &cuvid[..], ""),
            ("hevc", &cuvid, ""),
            (
                "av1",
                &native,
                "crop=608:1080:656:0,hwupload,scale_cuda=w=720:h=1280:format=nv12,",
            ),
        ] {
            let result = candidate_for(&original, Some(&sized(codec)), false).unwrap();
            assert!(result.iter().zip(decode).all(|(a, b)| a == b), "{result:?}");
            let vf = result.iter().position(|arg| arg == "-vf").unwrap();
            assert_eq!(
                result[vf + 1],
                format!("{picker},{on_gpu}{}", card("format=nv12,hwupload"))
            );
        }
        let quick_sync = args("h264_qsv", &format!("{crop},{}", card(CARD_FORMAT)));
        assert!(candidate_for(&quick_sync, Some(&h264_1080p()), true).is_none());
    }

    const SHARED_DECODE: [&str; 4] = ["-hwaccel", "cuda", "-hwaccel_output_format", "nv12"];

    #[test]
    fn frames_are_picked_before_every_gpu_filter() {
        let src = h264_1080p();
        let picker = crate::engine::pick_frames(30);
        let crop = "crop=608:1080:656:0,scale=720:1280";
        for (codec, filter, on_gpu) in [
            (
                "h264_nvenc",
                "scale=1280:720",
                "scale_cuda=w=1280:h=720:format=nv12",
            ),
            ("h264_nvenc", "scale=1920:1080", ""),
            ("h264_nvenc", crop, ""),
            (
                "h264_qsv",
                "scale=1280:720",
                "scale_qsv=w=1280:h=720:format=nv12",
            ),
            (
                "h264_qsv",
                crop,
                "vpp_qsv=cw=608:ch=1080:cx=656:cy=0:w=720:h=1280:format=nv12",
            ),
            ("h264_amf", "scale=1920:1080", ""),
        ] {
            let picked = args(codec, &format!("{picker},{filter}"));
            let result = candidate_for(&picked, Some(&src), true).unwrap();
            let vf = result.iter().position(|arg| arg == "-vf").unwrap();
            let chain = [picker.as_str(), on_gpu].join(",");
            assert_eq!(
                result[vf + 1],
                chain.trim_end_matches(','),
                "{codec} {filter}"
            );

            let mut plain = candidate_for(&args(codec, filter), Some(&src), true).unwrap();
            if on_gpu.is_empty() {
                plain.splice(vf..vf, ["-vf".into(), picker.clone()]);
            } else {
                plain[vf + 1] = result[vf + 1].clone();
            }
            assert_eq!(result, plain, "the picker changes nothing else");
        }
    }

    #[test]
    fn only_a_leading_picker_is_separated_from_the_picture_filter() {
        for (vf, parts) in [
            (
                "select=if(gt(t\\,1)\\,1),scale=2:2",
                ("select=if(gt(t\\,1)\\,1),", "scale=2:2"),
            ),
            ("select=gt(t\\,1)", ("select=gt(t\\,1)", "")),
            ("scale=2:2", ("", "scale=2:2")),
            ("scale=2:2,select=1", ("", "scale=2:2,select=1")),
        ] {
            assert_eq!(split_picker(vf), parts);
        }
    }

    #[test]
    fn the_ingest_feed_replaces_the_probe_when_it_knows_the_picture() {
        use crate::{engine_policy::Feed, platforms::VideoCodec};
        let feed = |ready, codec, size| Feed {
            ready,
            codec,
            size,
            ..Default::default()
        };
        let full_hd = Some((1920, 1080));
        assert_eq!(
            SourceVideo::from_feed(&feed(true, Some(VideoCodec::H264), full_hd)),
            Some(h264_1080p())
        );
        let hevc = SourceVideo::from_feed(&feed(true, Some(VideoCodec::Hevc), full_hd)).unwrap();
        assert_eq!(cuvid_decoder_for(&hevc.codec), Some("hevc_cuvid"));
        for unknown in [
            feed(false, Some(VideoCodec::H264), full_hd),
            feed(true, None, full_hd),
            feed(true, Some(VideoCodec::H264), None),
            feed(true, Some(VideoCodec::Av1), full_hd),
        ] {
            assert_eq!(SourceVideo::from_feed(&unknown), None, "{unknown:?}");
        }
    }

    #[test]
    fn a_cache_seeded_on_every_poll_is_replaced_only_by_another_picture() {
        let cache = SourceCache::default();
        let cell = || cache.0.lock().unwrap().clone();
        cache.seed(h264_1080p());
        let first = cell();
        cache.seed(h264_1080p());
        assert!(std::sync::Arc::ptr_eq(&first, &cell()));
        let resized = SourceVideo {
            width: 1280,
            height: 720,
            ..h264_1080p()
        };
        cache.seed(resized.clone());
        assert_eq!(cell().get(), Some(&resized));
        assert_eq!(first.get(), Some(&h264_1080p()));
        cache.invalidate();
        assert_eq!(cell().get(), None);
    }

    #[test]
    fn resolves_vertical_reframe_crops_on_cuda_and_qsv_when_source_is_known() {
        let reframe = "crop=min(iw\\,ih*0.8000*0.5625):ih*0.8000:(iw-min(iw\\,ih*0.8000*0.5625))*0.2500:(ih-ih*0.8000)*0.5000,scale=720:1280";
        let src = h264_1080p();

        // Without source dimensions, CUDA refuses to guess rather than squishing 16:9 into 9:16.
        assert!(candidate_for(&args("h264_nvenc", reframe), None, false).is_none());
        assert!(needs_source_video_for(&args("h264_nvenc", reframe), false));

        // 1920x1080 at z=0.8, ar=0.5625, x=0.25, y=0.5 -> cw=486, ch=864, left=358, right=1076, top=108, bottom=108.
        let nvenc = candidate_for(&args("h264_nvenc", reframe), Some(&src), false).unwrap();
        assert!(nvenc.windows(2).any(|pair| pair == ["-c:v", "h264_cuvid"]));
        assert!(nvenc
            .windows(2)
            .any(|pair| pair == ["-crop", "108x108x358x1076"]));
        assert!(nvenc.windows(2).any(|pair| pair == ["-resize", "720x1280"]));
        assert!(!nvenc.iter().any(|arg| arg == "-vf"));
        assert_eq!(
            crate::engine_policy::video_codec(&nvenc),
            Some("h264_nvenc")
        );

        let qsv = candidate_for(&args("h264_qsv", reframe), Some(&src), true).unwrap();
        assert!(qsv.windows(2).any(|pair| pair == ["-hwaccel", "qsv"]));
        assert!(qsv
            .iter()
            .any(|arg| { arg == "vpp_qsv=cw=486:ch=864:cx=358:cy=108:w=720:h=1280:format=nv12" }));
        assert!(candidate_for(&args("h264_qsv", reframe), Some(&src), false).is_none());
    }

    #[test]
    fn enables_d3d11va_for_amf_only_on_matching_resolution_when_opted_in() {
        let src = h264_1080p();
        assert!(candidate_for(&args("h264_amf", "scale=1920:1080"), Some(&src), false).is_none());
        assert!(candidate_for(&args("h264_amf", "scale=1280:720"), Some(&src), true).is_none());
        assert!(candidate_for(&args("h264_amf", "scale=1920:1080"), None, true).is_none());

        let amf = candidate_for(&args("h264_amf", "scale=1920:1080"), Some(&src), true).unwrap();
        assert!(amf.windows(2).any(|pair| pair == ["-hwaccel", "d3d11va"]));
        assert!(amf
            .windows(2)
            .any(|pair| pair == ["-hwaccel_output_format", "d3d11"]));
        assert!(!amf.iter().any(|arg| arg == "-vf"));
    }

    #[test]
    fn leaves_copy_software_non_h264_inputs_and_unsupported_filters_untouched() {
        let src = h264_1080p();
        for codec in ["copy", "libx264", "h264_videotoolbox"] {
            assert!(candidate_for(&args(codec, "scale=1280:720"), Some(&src), true).is_none());
        }
        let hevc_src = SourceVideo {
            codec: "hevc".into(),
            width: 1920,
            height: 1080,
        };
        let nvenc_hevc = candidate_for(
            &args("h264_nvenc", "crop=608:1080:656:0,scale=720:1280"),
            Some(&hevc_src),
            false,
        )
        .unwrap();
        assert!(nvenc_hevc
            .windows(2)
            .any(|pair| pair == ["-c:v", "hevc_cuvid"]));
        assert!(
            candidate_for(&args("h264_qsv", "scale=1280:720"), Some(&hevc_src), true).is_none()
        );

        let av1_src = SourceVideo {
            codec: "av1".into(),
            width: 1920,
            height: 1080,
        };
        let nvenc_av1 = candidate_for(
            &args("h264_nvenc", "crop=608:1080:656:0,scale=720:1280"),
            Some(&av1_src),
            false,
        )
        .unwrap();
        assert!(nvenc_av1
            .windows(2)
            .any(|pair| pair == ["-hwaccel", "cuda"]));
        assert!(nvenc_av1.iter().any(|arg| {
            arg == "crop=608:1080:656:0,hwupload_cuda,scale_cuda=w=720:h=1280:format=nv12"
        }));
        assert!(candidate_for(&args("h264_qsv", "scale=1280:720"), Some(&av1_src), true).is_none());
        let vp9_src = SourceVideo {
            codec: "vp9".into(),
            width: 1920,
            height: 1080,
        };
        assert!(candidate_for(
            &args("h264_nvenc", "crop=608:1080:656:0,scale=720:1280"),
            Some(&vp9_src),
            true
        )
        .is_none());

        for filter in [
            "scale=1281:720",
            "scale=720:1281",
            "scale=14:1280",
            "scale=1280:720,fps=30",
            "crop=iw/2:ih:0:0,scale=720:1280",
            "split=2[a][b];[a]scale=720:1280[out]",
        ] {
            assert!(
                candidate_for(&args("h264_nvenc", filter), Some(&src), true).is_none(),
                "must reject {filter}"
            );
        }

        let mut complex = args("h264_nvenc", "scale=720:1280");
        complex.push("-filter_complex".into());
        complex.push("null".into());
        assert!(candidate_for(&complex, Some(&src), true).is_none());
    }

    #[test]
    fn audio_first_probe_recovers_dimensions_without_changing_the_source_codec() {
        let mut log = String::new();
        let header = b"  Stream #0:0: Video: h264, none, 1k tbr, 1k tbn";
        assert!(observe_probe(&mut log, header).is_none());
        assert!(observe_probe(&mut log, b"  Stream #0:1: Audio: aac, 48000 Hz").is_none());
        let decoded = b"  Stream #0:0: Video: wrapped_avframe, yuv420p(progressive), 1920x1080";
        let source = observe_probe(&mut log, decoded).unwrap();
        assert_eq!(source, h264_1080p());
        let candidate = candidate_for(
            &args("h264_nvenc", "crop=600:1080,scale=540:960"),
            Some(&source),
            false,
        )
        .unwrap();
        assert!(candidate.windows(2).any(|p| p == ["-c:v", "h264_cuvid"]));

        log.clear();
        let warning = b"Could not find codec parameters for stream 0 (Video: h264, none)";
        assert!(observe_probe(&mut log, warning).is_none());
        assert!(observe_probe(&mut log, decoded).is_none());
        log.clear();
        assert!(observe_probe(&mut log, header).is_none());
        assert!(observe_probe(&mut log, b"  Stream #0:1: Video: hevc, 640x480").is_none());
    }

    #[test]
    fn probe_returns_early_video_and_waits_for_decoded_av1_size() {
        let mut log = String::new();
        let video =
            observe_probe(&mut log, b"  Stream #0:0: Video: h264, yuv420p, 1920x1080").unwrap();
        assert_eq!(video, h264_1080p());
        assert!(candidate_for(
            &args("h264_nvenc", "crop=600:1080,scale=540:960"),
            Some(&video),
            false
        )
        .is_some());
        log.clear();
        assert!(
            observe_probe(&mut log, b"  Stream #0:0: Video: av1, yuv420p, 1920x1080").is_none()
        );
        assert!(observe_probe(
            &mut log,
            b"  Stream #0:0 -> #0:0 (av1 (libdav1d) -> wrapped_avframe (native))",
        )
        .is_none());
        let video = observe_probe(
            &mut log,
            b"  Stream #0:0: Video: wrapped_avframe, yuv420p, 1280x720",
        )
        .unwrap();
        assert_eq!(
            (video.codec.as_str(), video.width, video.height),
            ("av1", 1280, 720)
        );
    }

    #[test]
    fn parses_ffmpeg_stream_headers_ignoring_hex_tags_and_color_tuples() {
        let stderr = "\
Input #0, flv, from 'rtmp://127.0.0.1:1935/live/stream':
  Duration: N/A, start: 0.033000, bitrate: 6160 kb/s
  Stream #0:0: Video: h264 (High), 1 reference frame ([7][0][0][0] / 0x0007), yuv420p(tv, bt709/bt709/bt709, progressive), 1920x1080 [SAR 1:1 DAR 16:9], 6000 kb/s, 60 fps, 60 tbr, 1k tbn
  Stream #0:1: Audio: aac (LC), 48000 Hz, stereo, fltp, 160 kb/s";
        assert_eq!(parse_source_video(stderr), Some(h264_1080p()));

        let av1_stderr = "\
Input #0, flv, from 'rtmp://127.0.0.1:1935/live/av1':
  Stream #0:0: Video: av1 (libdav1d) (Main), yuv420p(tv), 1920x1080, 30 fps
Output #0, null, to 'pipe:':
  Stream #0:0: Video: wrapped_avframe, yuv420p(tv, progressive), 1280x720 [SAR 1:1 DAR 16:9], q=2-31, 200 kb/s, 30 fps";
        assert_eq!(
            parse_source_video(av1_stderr),
            Some(SourceVideo {
                codec: "av1".into(),
                width: 1280,
                height: 720,
            })
        );
    }

    #[test]
    fn handles_portrait_inputs_4k_inputs_and_rejects_dimensions_above_hardware_limit() {
        let reframe_center = "crop=min(iw\\,ih*1.0000*0.5625):ih*1.0000:(iw-min(iw\\,ih*1.0000*0.5625))*0.5000:(ih-ih*1.0000)*0.5000,scale=1080:1920";
        let portrait_src = SourceVideo {
            codec: "h264".into(),
            width: 1080,
            height: 1920,
        };
        let portrait_out = candidate_for(
            &args("h264_nvenc", reframe_center),
            Some(&portrait_src),
            false,
        )
        .unwrap();
        assert!(!portrait_out.iter().any(|arg| arg == "-crop"));
        assert!(portrait_out
            .windows(2)
            .any(|pair| pair == ["-resize", "1080x1920"]));

        let uhd_src = SourceVideo {
            codec: "h264".into(),
            width: 3840,
            height: 2160,
        };
        let uhd_out =
            candidate_for(&args("h264_nvenc", reframe_center), Some(&uhd_src), false).unwrap();
        assert!(uhd_out
            .windows(2)
            .any(|pair| pair == ["-crop", "0x0x1312x1314"]));

        let ultrawide_src = SourceVideo {
            codec: "h264".into(),
            width: 5120,
            height: 1440,
        };
        assert!(
            candidate_for(
                &args("h264_nvenc", reframe_center),
                Some(&ultrawide_src),
                true
            )
            .is_none(),
            "inputs wider than 4096 exceed CUVID limits and must stay on the standard path"
        );
    }

    #[test]
    #[ignore = "requires verified ffmpeg and ffprobe on PATH in a disposable contributor checkout"]
    fn e2e_rtmp_vertical_gpu_pipeline_and_fallback() {
        use crate::config::{AppConfig, Reframe, Target, TargetEncoding, VideoPreset};
        use std::process::{Command, Stdio};

        let dir = std::env::temp_dir().join(format!(
            "corneta-gpu-pipeline-e2e-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let src_flv = dir.join("obs_1080p.flv");
        let out_flv = dir.join("vertical_out.flv");

        let gen_ok = Command::new("ffmpeg")
            .args(["-y", "-hide_banner", "-loglevel", "error"])
            .args(["-f", "lavfi", "-i", "smptehdbars=size=1920x1080:rate=30"])
            .args(["-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000"])
            .args([
                "-t", "5", "-c:v", "libx264", "-preset", "veryfast", "-g", "30",
            ])
            .args([
                "-pix_fmt",
                "yuv420p",
                "-color_range",
                "tv",
                "-colorspace",
                "bt709",
            ])
            .args(["-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "128k"])
            .args(["-f", "flv"])
            .arg(&src_flv)
            .status()
            .is_ok_and(|s| s.success());
        assert!(gen_ok, "generate 5s synthetic 1080p source");

        let probe_out = Command::new("ffmpeg")
            .args(["-hide_banner", "-i"])
            .arg(&src_flv)
            .output()
            .expect("probe synthetic source");
        let probed = parse_source_video(&String::from_utf8_lossy(&probe_out.stderr))
            .expect("parse source video header");
        assert_eq!(probed, h264_1080p());

        let cfg = AppConfig {
            mode: "per-platform".into(),
            ..Default::default()
        };
        let make_target = |encoder: &str, url: String| Target {
            id: "vertical_test".into(),
            platform_id: "custom".into(),
            name: "Vertical Test".into(),
            enabled: true,
            protocol: "rtmp".into(),
            ingest_url: url,
            has_key: false,
            encoding: TargetEncoding {
                action: "transcode".into(),
                preset: Some(VideoPreset {
                    width: 720,
                    height: 1280,
                    fps: 30,
                    video_bitrate_kbps: 3000,
                    audio_bitrate_kbps: 128,
                    keyframe_sec: 2,
                }),
                encoder: encoder.into(),
                hybrid_override: None,
                source_feed: crate::config::InputFeed::Primary,
                reframe: Some(Reframe {
                    x: 0.25,
                    y: 0.5,
                    zoom: 0.8,
                    layout: None,
                    top: None,
                    split_ratio: None,
                }),
                scene_reframes: Vec::new(),
            },
        };

        let send_over_ephemeral_rtmp = |args: &[String]| -> bool {
            let port = std::net::TcpListener::bind("127.0.0.1:0")
                .and_then(|listener| listener.local_addr())
                .unwrap()
                .port();
            let rtmp_url = format!("rtmp://127.0.0.1:{port}/live/vertical");
            let mut receiver = Command::new("ffmpeg")
                .args([
                    "-y",
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-listen",
                    "1",
                    "-i",
                    &rtmp_url,
                ])
                .args(["-c", "copy", "-f", "flv"])
                .arg(&out_flv)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .unwrap();
            std::thread::sleep(Duration::from_millis(300));

            let mut patched = args.to_vec();
            if let Some(last) = patched.last_mut() {
                *last = rtmp_url;
            }
            let status = Command::new("ffmpeg")
                .args(&patched)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status();
            let ok = status.is_ok_and(|s| s.success());
            if !ok {
                let _ = receiver.kill();
            }
            let _ = receiver.wait();
            ok
        };

        let src_str = src_flv.to_string_lossy().into_owned();
        let nvenc_base = crate::engine::ffmpeg_args_for_target(
            &cfg,
            &make_target("nvenc", "rtmp://127.0.0.1/live/vertical".into()),
            "",
            None,
            &src_str,
            None,
            None,
        );
        let nvenc_gpu = candidate_for(&nvenc_base, Some(&probed), false)
            .expect("vertical NVENC args must produce a GPU candidate");

        // Verify that an unavailable GPU candidate exits quickly and falls back cleanly on every host.
        let mut forced_missing_gpu = nvenc_gpu.clone();
        let input_pos = forced_missing_gpu.iter().position(|a| a == "-i").unwrap();
        forced_missing_gpu.splice(
            input_pos..input_pos,
            ["-hwaccel_device".into(), "99".into()],
        );
        assert!(!send_over_ephemeral_rtmp(&forced_missing_gpu));

        // Run the real GPU candidate; on GPU-less CI runners, verify clean fallback to software.
        if !send_over_ephemeral_rtmp(&nvenc_gpu) {
            let sw_fallback = crate::engine::ffmpeg_args_for_target(
                &cfg,
                &make_target("software", "rtmp://127.0.0.1/live/vertical".into()),
                "",
                None,
                &src_str,
                None,
                None,
            );
            assert!(
                send_over_ephemeral_rtmp(&sw_fallback),
                "software fallback must succeed over ephemeral local RTMP"
            );
        }

        let probe_stream = Command::new("ffprobe")
            .args([
                "-hide_banner",
                "-v",
                "error",
                "-select_streams",
                "v:0",
                "-show_entries",
                "stream=width,height,sample_aspect_ratio,color_range",
                "-of",
                "compact",
            ])
            .arg(&out_flv)
            .output()
            .expect("ffprobe received RTMP output");
        assert!(probe_stream.status.success());
        let meta = String::from_utf8_lossy(&probe_stream.stdout);
        let _ = std::fs::remove_dir_all(&dir);
        assert!(meta.contains("width=720"), "unexpected width: {meta}");
        assert!(meta.contains("height=1280"), "unexpected height: {meta}");
        assert!(
            meta.contains("color_range=tv"),
            "limited color range must be preserved: {meta}"
        );
    }
}
