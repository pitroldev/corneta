use std::io;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, ExitStatus, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager};

use super::avc::{parse_video_seqhdr, tag_is_idr, AvcC, SpsInfo};
use super::flv::{
    read_flv_header, read_tag, tag_is_audio_seqhdr, tag_is_video_coded_frame, tag_is_video_seqhdr,
};
use crate::compositor::Slate;
use crate::platforms::VideoCodec;

pub(super) const SLATE_FPS: u32 = 30;
/// Cap cached slate duration to bound setup time and encoded-frame memory.
pub(super) const SLATE_VIDEO_MAX_SEC: u64 = 30;
pub(super) const ENCODER_STALL_TIMEOUT: Duration = Duration::from_secs(60);

pub(super) struct SlateFrame {
    pub keyframe: bool,
    pub data: bytes::Bytes, // AVC tag body: frame type, packet type, CTS, then NALUs.
}

#[derive(Clone)]
pub(super) struct SlateMediaSpec {
    pub preview: bool,
    pub running: std::sync::Arc<std::sync::atomic::AtomicBool>,
    pub width: u32,
    pub height: u32,
    pub sample_rate: u32,
    pub channels: u8,
    /// Peak video bitrate; copy destinations receive the slate's packets unchanged.
    pub video_kbps: u32,
}

pub(super) fn map_profile(profile_idc: u8) -> Option<&'static str> {
    match profile_idc {
        66 => Some("baseline"),
        77 => Some("main"),
        100 => Some("high"),
        _ => None,
    }
}

pub(super) use crate::media_tools::ffmpeg_path;

pub(super) fn base_cmd(ffmpeg: &Path) -> Command {
    let cmd = Command::new(ffmpeg);
    #[cfg(windows)]
    let mut cmd = cmd;
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    cmd
}

pub(super) fn kill(child: &mut Child) {
    let _ = child.kill();
    let _ = child.wait();
}

pub(super) fn encode_slate(
    command: &mut Command,
    output: &Path,
    running: &AtomicBool,
    stall_timeout: Duration,
    adopt: fn(&Child),
) -> io::Result<ExitStatus> {
    if !running.load(Ordering::Relaxed) {
        return Err(io::ErrorKind::Interrupted.into());
    }
    let mut child = command
        // The stall detector needs to see each muxed packet even before FFmpeg fills its buffer.
        .args(["-flush_packets", "1"])
        .arg(output)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .inspect(adopt)?;
    let mut last_change = Instant::now();
    let mut last_size = None;
    let error = loop {
        match child.try_wait() {
            Ok(Some(status)) => return Ok(status),
            Err(error) => break error,
            Ok(None) => {}
        }
        if !running.load(Ordering::Relaxed) {
            break io::ErrorKind::Interrupted.into();
        }
        // Track output progress so slow encoders can finish while a stalled driver releases setup.
        let size = std::fs::metadata(output).ok().map(|file| file.len());
        if size != last_size {
            last_size = size;
            last_change = Instant::now();
        } else if last_change.elapsed() >= stall_timeout {
            let reason = format!(
                "slate encoder output stayed at {} bytes for {stall_timeout:?}",
                size.unwrap_or(0)
            );
            log::warn!("splicer: {reason}");
            break io::Error::new(io::ErrorKind::TimedOut, reason);
        }
        std::thread::sleep(Duration::from_millis(100));
    };
    kill(&mut child);
    Err(error)
}

fn rate_args(encoder: &str, kbps: u32) -> Vec<String> {
    let mut args: Vec<String> = match encoder {
        "libx264" => vec!["-crf".into(), "23".into()],
        "libsvtav1" => vec![
            "-crf".into(),
            "35".into(),
            "-svtav1-params".into(),
            "mbr-overshoot-pct=0".into(),
        ],
        _ => vec!["-b:v".into(), format!("{}k", (kbps / 2).max(1))],
    };
    // SVT's capped CRF can overshoot its target over a short, high-motion loop.
    let peak = if encoder == "libsvtav1" {
        (u64::from(kbps) * 85 / 100).max(1)
    } else {
        u64::from(kbps)
    };
    let peak = format!("{peak}k");
    args.extend(["-maxrate".into(), peak.clone(), "-bufsize".into(), peak]);
    args
}

fn within_software_av1_budget(frames: &[SlateFrame], kbps: u32) -> bool {
    let bits = frames
        .iter()
        .map(|frame| frame.data.len() as u64 * 8)
        .sum::<u64>();
    bits * u64::from(SLATE_FPS) <= u64::from(kbps) * 1000 * frames.len() as u64
}

pub(super) fn slate_encoder_candidates(
    obs: &AvcC,
    hw_codec: Option<&str>,
    gop: &str,
    kbps: u32,
) -> Option<Vec<Vec<String>>> {
    let hardware = |enc: &str| -> Vec<String> {
        let mut args: Vec<String> = ["-c:v", enc, "-g", gop, "-bf", "0"]
            .map(String::from)
            .to_vec();
        if !crate::vaapi::is_encoder(enc) {
            args.extend(["-pix_fmt", "yuv420p"].map(String::from));
        }
        args.extend(rate_args(enc, kbps));
        args
    };
    let hardware_candidates = |order: [&str; 3], vaapi: &str| {
        let mut list: Vec<_> = order.into_iter().map(hardware).collect();
        if crate::vaapi::device().is_some() {
            if hw_codec == Some(crate::vaapi::H264_CODEC) {
                list.insert(0, hardware(vaapi));
            } else {
                list.push(hardware(vaapi));
            }
        }
        list
    };
    match obs.codec() {
        VideoCodec::H264 => {
            let profile = map_profile(obs.info.profile_idc)?;
            let mut args: Vec<String> = [
                "-c:v",
                "libx264",
                "-profile:v",
                profile,
                "-preset",
                "veryfast",
                "-pix_fmt",
                "yuv420p",
                "-x264-params",
                &format!("keyint={gop}:min-keyint={gop}:scenecut=0"),
                "-bf",
                "0",
            ]
            .map(String::from)
            .to_vec();
            args.extend(rate_args("libx264", kbps));
            Some(vec![args])
        }
        // Use only hardware HEVC encoders; fall back to the H.264 compositor when unavailable.
        VideoCodec::Hevc => {
            if cfg!(target_os = "macos") || hw_codec == Some("h264_videotoolbox") {
                return Some(vec![hardware("hevc_videotoolbox")]);
            }
            let order = match hw_codec {
                Some("h264_qsv") => ["hevc_qsv", "hevc_nvenc", "hevc_amf"],
                Some("h264_amf") => ["hevc_amf", "hevc_nvenc", "hevc_qsv"],
                _ => ["hevc_nvenc", "hevc_qsv", "hevc_amf"],
            };
            Some(hardware_candidates(order, "hevc_vaapi"))
        }
        VideoCodec::Av1 => {
            let hw_order = match hw_codec {
                Some("h264_qsv") => ["av1_qsv", "av1_nvenc", "av1_amf"],
                Some("h264_amf") => ["av1_amf", "av1_nvenc", "av1_qsv"],
                _ => ["av1_nvenc", "av1_qsv", "av1_amf"],
            };
            let mut list = hardware_candidates(hw_order, "av1_vaapi");
            let mut software: Vec<String> = [
                "-c:v",
                "libsvtav1",
                "-preset",
                "12",
                "-g",
                gop,
                "-pix_fmt",
                "yuv420p",
            ]
            .map(String::from)
            .to_vec();
            software.extend(rate_args("libsvtav1", kbps));
            list.push(software);
            Some(list)
        }
    }
}

/// Gives a picture of `shape` the size and the colours of OBS. Any other colours make FFmpeg build the
/// filters of each conversion again, which ends the ones whose frames are on the GPU.
pub(super) fn like_obs(obs: &SpsInfo, shape: Option<f64>, from_matrix: &str) -> String {
    const UNSPECIFIED: u8 = 2;
    let range = match obs.colours.full_range {
        None => "unspecified",
        Some(false) => "tv",
        Some(true) => "pc",
    };
    let [primaries, transfer, matrix] = obs.colours.codes.unwrap_or([UNSPECIFIED; 3]);
    let colours = format!(
        ":in_color_matrix={from_matrix}:out_color_matrix={}:out_range={}",
        // Players take an unspecified matrix as BT.709.
        if matrix == UNSPECIFIED { 1 } else { matrix },
        if range == "pc" { range } else { "tv" },
    );
    format!(
        "{},setparams=range={range}:colorspace={matrix}:color_primaries={primaries}:color_trc={transfer}",
        crate::engine::fit_frame(shape, obs.width, obs.height, &colours),
    )
}

/// Encode slate media once during setup; live forwarding remains stream copy.
pub(super) type Media = (Vec<SlateFrame>, Vec<bytes::Bytes>);

fn cache_path(
    app: &AppHandle,
    slate: &Slate,
    obs: &AvcC,
    spec: &SlateMediaSpec,
) -> Option<PathBuf> {
    use sha2::{Digest, Sha256};
    let mut hash = Sha256::new();
    hash.update(format!(
        "v4/{:?}/{}/{}/{}/{}/{}",
        obs.info, spec.width, spec.height, spec.sample_rate, spec.channels, spec.video_kbps
    ));
    hash.update(&obs.raw);
    match slate {
        Slate::Still(frame) => hash.update(frame),
        Slate::Video {
            path, has_audio, ..
        } => {
            let meta = std::fs::metadata(path).ok()?;
            hash.update(format!(
                "{path}/{has_audio}/{}/{:?}",
                meta.len(),
                meta.modified().ok()?
            ));
        }
    }
    Some(
        app.path()
            .app_config_dir()
            .ok()?
            .join("slate-cache")
            .join(format!(
                "{:x}.flv",
                bytes::Bytes::copy_from_slice(&hash.finalize())
            )),
    )
}

pub(super) fn cached_media(
    app: &AppHandle,
    slate: &Slate,
    obs: &AvcC,
    spec: &SlateMediaSpec,
) -> Option<Media> {
    let path = cache_path(app, slate, obs, spec)?;
    let meta = std::fs::symlink_metadata(&path).ok()?;
    if !meta.is_file() {
        return None;
    }
    if meta.len() <= 64 * 1024 * 1024 {
        let flv = std::fs::read(&path).ok()?;
        if let Some(media) =
            extract_slate_media(&flv).filter(|m| m.0.first().is_some_and(|f| f.keyframe))
        {
            if let Ok(file) = std::fs::OpenOptions::new().write(true).open(&path) {
                let _ = file.set_modified(std::time::SystemTime::now());
            }
            return Some(media);
        }
    }
    let _ = std::fs::remove_file(path);
    None
}

fn trim_cache(dir: &Path, latest: &Path, budget: u64) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    let mut cached = Vec::new();
    let mut total = 0u64;
    for entry in entries.flatten() {
        let file = entry.path();
        if file.extension().is_none_or(|e| e != "flv")
            || !file
                .file_stem()
                .and_then(|n| n.to_str())
                .is_some_and(|s| s.len() == 64 && s.bytes().all(|b| b.is_ascii_hexdigit()))
        {
            continue;
        }
        let Ok(meta) = entry.metadata() else { continue };
        if !meta.is_file() {
            continue;
        }
        total = total.saturating_add(meta.len());
        if file != latest {
            cached.push((meta.modified().ok(), file, meta.len()));
        }
    }
    cached.sort_unstable();
    for (_, file, len) in cached {
        if total <= budget {
            break;
        }
        if std::fs::remove_file(file).is_ok() {
            total = total.saturating_sub(len);
        }
    }
}

fn cache_encoded(app: &AppHandle, source: &Path, slate: &Slate, obs: &AvcC, spec: &SlateMediaSpec) {
    let Some(dest) = cache_path(app, slate, obs, spec) else {
        return;
    };
    let Some(dir) = dest.parent() else { return };
    if std::fs::create_dir_all(dir).is_err() {
        return;
    }
    // Both directories are local to this profile. Publish only a fully parsed encode.
    if std::fs::metadata(source).is_ok_and(|m| m.len() <= 64 * 1024 * 1024)
        && std::fs::rename(source, &dest).is_ok()
    {
        trim_cache(dir, &dest, 192 * 1024 * 1024);
    }
}

pub(super) fn build_slate_media(
    app: &AppHandle,
    ffmpeg: &Path,
    slate: &Slate,
    obs: &AvcC,
    hw_codec: Option<&str>,
    spec: &SlateMediaSpec,
) -> Option<Media> {
    match slate {
        Slate::Still(still) => {
            let frames = build_slate_still(app, ffmpeg, still, spec, obs, hw_codec)?;
            Some((frames, Vec::new()))
        }
        Slate::Video { .. } => build_slate_video(app, ffmpeg, slate, obs, hw_codec, spec),
    }
}

fn build_slate_still(
    app: &AppHandle,
    ffmpeg: &Path,
    still: &bytes::Bytes,
    spec: &SlateMediaSpec,
    obs: &AvcC,
    hw_codec: Option<&str>,
) -> Option<Vec<SlateFrame>> {
    let gop = (SLATE_FPS * 2).to_string();
    let candidates = slate_encoder_candidates(obs, hw_codec, &gop, spec.video_kbps)?;
    let dir = app.path().app_config_dir().ok()?.join("splice-tmp");
    let _ = std::fs::create_dir_all(&dir);
    let src = dir.join("slate_src.yuv");
    let out = dir.join("slate.flv");
    std::fs::write(&src, still).ok()?;
    let shape = f64::from(spec.width) / f64::from(spec.height);
    let mut frames_out = None;
    for enc_args in candidates {
        let software_av1 = enc_args.iter().any(|arg| arg == "libsvtav1");
        let mut args = Vec::new();
        let upload = crate::vaapi::add_device(&mut args, &enc_args[1]);
        args.extend([
            "-hide_banner".into(),
            "-loglevel".into(),
            "error".into(),
            "-y".into(),
            "-f".into(),
            "rawvideo".into(),
            "-pix_fmt".into(),
            "yuv420p".into(),
            "-s".into(),
            format!("{}x{}", spec.width, spec.height),
            "-framerate".into(),
            SLATE_FPS.to_string(),
            "-stream_loop".into(),
            "-1".into(),
            "-i".into(),
            src.to_string_lossy().to_string(),
            "-t".into(),
            "2".into(),
            "-vf".into(),
            crate::vaapi::filter(like_obs(&obs.info, Some(shape), "bt709"), upload),
        ]);
        args.extend(enc_args);
        args.extend(["-an", "-f", "flv"].map(String::from));
        let ok = encode_slate(
            base_cmd(ffmpeg).args(args),
            &out,
            &spec.running,
            ENCODER_STALL_TIMEOUT,
            crate::job::adopt_live,
        )
        .is_ok_and(|s| s.success());
        if !ok {
            continue;
        }
        if let Ok(flv) = std::fs::read(&out) {
            if let Some((frames, _audio)) = extract_slate_media(&flv) {
                if software_av1 && !within_software_av1_budget(&frames, spec.video_kbps) {
                    continue;
                }
                if frames.first().is_some_and(|f| f.keyframe) {
                    cache_encoded(app, &out, &Slate::Still(still.clone()), obs, spec);
                    frames_out = Some(frames);
                    break;
                }
            }
        }
    }
    let _ = std::fs::remove_file(&src);
    let _ = std::fs::remove_file(&out);
    frames_out
}

/// Disable B-frames to keep slate CTS zero across loop boundaries.
fn build_slate_video(
    app: &AppHandle,
    ffmpeg: &Path,
    slate: &Slate,
    obs: &AvcC,
    hw_codec: Option<&str>,
    spec: &SlateMediaSpec,
) -> Option<Media> {
    let Slate::Video {
        path,
        has_audio,
        matrix,
        shape,
    } = slate
    else {
        return None;
    };
    let (sr, ch) = (spec.sample_rate, spec.channels);
    let gop = (SLATE_FPS * 2).to_string();
    let candidates = slate_encoder_candidates(obs, hw_codec, &gop, spec.video_kbps)?;
    let dir = app.path().app_config_dir().ok()?.join("splice-tmp");
    let _ = std::fs::create_dir_all(&dir);
    let out = dir.join(format!("slate-{}.flv", uuid::Uuid::new_v4()));
    let original = std::fs::metadata(path).ok()?.modified().ok()?;
    let mut media_out = None;
    for enc_args in candidates {
        let software_av1 = enc_args.iter().any(|arg| arg == "libsvtav1");
        let mut args = Vec::new();
        let upload = crate::vaapi::add_device(&mut args, &enc_args[1]);
        args.extend([
            "-hide_banner".into(),
            "-loglevel".into(),
            "error".into(),
            "-y".into(),
            "-i".into(),
            path.into(),
            "-t".into(),
            SLATE_VIDEO_MAX_SEC.to_string(),
            "-vf".into(),
            crate::vaapi::filter(
                format!("{},fps={SLATE_FPS}", like_obs(&obs.info, *shape, matrix)),
                upload,
            ),
        ]);
        args.extend(enc_args);
        if spec.preview {
            args.extend(["-frames:v", "1", "-an"].map(String::from));
        } else if *has_audio {
            // Match OBS's out-of-band AAC-LC configuration, sample rate, and channel count.
            args.extend(
                [
                    "-c:a",
                    "aac",
                    "-ar",
                    &sr.to_string(),
                    "-ac",
                    &ch.to_string(),
                    "-b:a",
                    "160k",
                ]
                .map(String::from),
            );
        } else {
            args.push("-an".into());
        }
        args.extend(["-f", "flv"].map(String::from));
        let ok = encode_slate(
            base_cmd(ffmpeg).args(args),
            &out,
            &spec.running,
            ENCODER_STALL_TIMEOUT,
            // The live waits only for the first frame; the full loop is encoded behind it.
            if spec.preview {
                crate::job::adopt_live
            } else {
                crate::job::adopt
            },
        )
        .is_ok_and(|s| s.success());
        if !ok {
            continue;
        }
        if let Ok(flv) = std::fs::read(&out) {
            if let Some(media) = extract_slate_media(&flv) {
                if software_av1 && !within_software_av1_budget(&media.0, spec.video_kbps) {
                    continue;
                }
                if media.0.first().is_some_and(|f| f.keyframe) {
                    if !spec.preview
                        && std::fs::metadata(path).and_then(|m| m.modified()).ok() == Some(original)
                    {
                        cache_encoded(app, &out, slate, obs, spec);
                    }
                    media_out = Some(media);
                    break;
                }
            }
        }
    }
    let _ = std::fs::remove_file(&out);
    media_out
}

pub(super) fn extract_slate_media(flv: &[u8]) -> Option<Media> {
    let mut r = flv;
    read_flv_header(&mut r).ok()?;
    let mut avcc: Option<AvcC> = None;
    let mut frames = Vec::new();
    let mut audio = Vec::new();
    while !r.is_empty() {
        let tag = read_tag(&mut r).ok()??;
        if tag.tag_type == 8 {
            if !tag_is_audio_seqhdr(&tag.data) {
                audio.push(tag.data.into());
            }
            continue;
        }
        if tag.tag_type != 9 {
            continue;
        }
        if tag_is_video_seqhdr(&tag.data) {
            avcc = parse_video_seqhdr(&tag.data);
            continue;
        }
        if !tag_is_video_coded_frame(&tag.data) {
            continue;
        }
        let Some(cfg) = &avcc else { continue };
        let is_key = tag_is_idr(&tag.data, cfg.length_size);
        let data = if is_key {
            cfg.decorate_keyframe(&tag.data)
        } else {
            tag.data
        };
        frames.push(SlateFrame {
            keyframe: is_key,
            data: data.into(),
        });
    }
    if frames.is_empty() || avcc.is_none() {
        return None;
    }
    // Remove AAC encoder priming for cleaner loops, without emptying a one-frame track.
    if audio.len() > 1 {
        audio.remove(0);
    }
    Some((frames, audio))
}

pub(super) fn build_silence(channels: u8) -> bytes::Bytes {
    // FLV AAC-LC raw access units are independent of the rate in the sequence header.
    bytes::Bytes::from_static(match channels {
        1 => &[0xAF, 0x01, 0x01, 0x18, 0x20, 0x07],
        2 => &[0xAF, 0x01, 0x21, 0x10, 0x04, 0x60, 0x8C, 0x1C],
        _ => unreachable!("splicer accepts only mono and stereo"),
    })
}

#[test]
fn keeps_hot_slates_within_the_byte_limit() {
    let dir = std::env::temp_dir().join(uuid::Uuid::new_v4().to_string());
    std::fs::create_dir(&dir).unwrap();
    let entry = |id: u32| dir.join(format!("{id:064x}.flv"));
    for i in 1..=3 {
        std::fs::write(entry(i), [0; 16]).unwrap();
    }
    std::fs::File::options()
        .write(true)
        .open(entry(2))
        .unwrap()
        .set_modified(std::time::UNIX_EPOCH)
        .unwrap();
    trim_cache(&dir, &entry(3), 32);
    assert!(entry(1).exists() && entry(3).exists());
    assert!(!entry(2).exists());
    std::fs::remove_file(entry(1)).unwrap();
    std::fs::remove_file(entry(3)).unwrap();
    std::fs::remove_dir(dir).unwrap();
}
