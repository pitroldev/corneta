use super::{kill_sidecar, save_native_config};
use crate::compositor::Slate;
use crate::config::{self, AppConfig};
use crate::engine;
use crate::engine_policy::{
    brb_slate_is_video, is_brb_slate_path, is_loopback_host, mediamtx_port_conflict,
    parse_mediamtx_path_codec, video_matrix, video_shape,
};
use crate::http_client as ureq;
use crate::i18n::Msg;
use crate::pause_card::{open_picture, PORTRAIT};
use crate::AppState;
use tauri::{AppHandle, Manager};
use tauri_plugin_shell::process::CommandEvent;
use tauri_plugin_shell::ShellExt;

/// Moves the local ingest to a port nothing else is using, for when another program holds it.
#[tauri::command]
pub async fn pick_ingest_port(app: AppHandle) -> Result<AppConfig, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let current = config::load(&app).ingest.port;
        let port = free_ingest_port(current).ok_or_else(|| Msg::EngineNoFreePort.now())?;
        save_native_config(&app, move |cfg| {
            cfg.ingest.port = port.into();
            // What was pasted into OBS by hand names the old port.
            cfg.settings.obs_manual = false;
        })
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

#[tauri::command]
pub async fn run_rehearsal(
    app: AppHandle,
    rehearsal_id: String,
) -> Result<crate::rehearsal::RehearsalReport, String> {
    crate::rehearsal::run(app, rehearsal_id).await
}

#[tauri::command]
pub fn cancel_rehearsal(rehearsal_id: String) {
    crate::rehearsal::cancel(rehearsal_id);
}

/// Starts the ingest server alone, for a rehearsal: the same port checks and readiness wait as a
/// live, without anything a live reports or records.
pub(crate) async fn start_rehearsal_ingest(
    app: &AppHandle,
    config: &AppConfig,
) -> Result<
    (
        tauri::async_runtime::Receiver<CommandEvent>,
        tauri_plugin_shell::process::CommandChild,
    ),
    String,
> {
    let ingest_port = u16::try_from(config.ingest.port).unwrap_or(1935);
    let mut listen_addresses = vec![("127.0.0.1", engine::MEDIAMTX_API_PORT)];
    if is_loopback_host(&config.ingest.host) {
        listen_addresses.insert(0, (config.ingest.host.as_str(), ingest_port));
    }
    let mut blocked = first_unavailable_port(&listen_addresses);
    for _ in 0..10 {
        if blocked.is_none() {
            break;
        }
        tokio::time::sleep(std::time::Duration::from_millis(150)).await;
        blocked = first_unavailable_port(&listen_addresses);
    }
    if let Some(port) = blocked {
        return Err(Msg::EngineIngestPortInUse { port }.now());
    }
    let yml = mediamtx_config_path(app).await?;
    tokio::fs::write(&yml, engine::mediamtx_config(config))
        .await
        .map_err(|error| format!("MediaMTX config: {error}"))?;
    let (mut events, child) = app
        .shell()
        .sidecar(crate::media_tools::MEDIAMTX)
        .map_err(|_| Msg::EngineMissingSidecar.now())?
        .args([yml.to_string_lossy().to_string()])
        .spawn()
        .map_err(|_| Msg::EngineMediamtxNoStart.now())?;
    crate::job::adopt_live_pid(child.pid());
    if let Err(failure) = wait_mediamtx_ready(
        &mut events,
        ingest_port,
        MEDIAMTX_READY_TIMEOUT,
        mediamtx_api_answers,
    )
    .await
    {
        kill_sidecar(child);
        return Err(failure.message().now());
    }
    Ok((events, child))
}

// Match exact paths: the compositor publisher must not count as OBS input.
// Byte counts reveal stalled input while MediaMTX still reports the publisher as ready.
pub(super) fn mediamtx_paths(ingest_name: &str, program_name: &str) -> (bool, u64, bool) {
    let (ready, bytes, prog, _) = mediamtx_paths_with_codec(ingest_name, program_name, false);
    (ready, bytes, prog)
}

pub(crate) fn mediamtx_paths_with_codec(
    ingest_name: &str,
    program_name: &str,
    use_program: bool,
) -> (bool, u64, bool, Option<crate::platforms::VideoCodec>) {
    let [input, program, _] = mediamtx_paths_full(ingest_name, program_name, None);
    (
        input.ready,
        input.bytes,
        program.ready,
        if use_program {
            program.codec
        } else {
            input.codec
        },
    )
}

pub(crate) fn mediamtx_paths_full(
    ingest_name: &str,
    program_name: &str,
    vertical_name: Option<&str>,
) -> [crate::engine_policy::Feed; 3] {
    let url = format!(
        "http://127.0.0.1:{}/v3/paths/list",
        engine::MEDIAMTX_API_PORT
    );
    let body = ureq::get(&url)
        .timeout(std::time::Duration::from_millis(700))
        .call()
        .ok()
        .and_then(|r| r.into_string().ok())
        .unwrap_or_default();
    crate::engine_policy::media_feeds(
        &body,
        [ingest_name, program_name, vertical_name.unwrap_or_default()],
    )
}

pub(crate) fn mediamtx_source_codec(source_url: &str) -> Option<crate::platforms::VideoCodec> {
    let after_scheme = source_url.split("://").nth(1).unwrap_or(source_url);
    let (_, path_name) = after_scheme.split_once('/')?;
    let path_name = path_name.trim_matches('/');
    if path_name.is_empty() {
        return None;
    }
    let url = format!(
        "http://127.0.0.1:{}/v3/paths/list",
        engine::MEDIAMTX_API_PORT
    );
    let body = ureq::get(&url)
        .timeout(std::time::Duration::from_millis(500))
        .call()
        .ok()?
        .into_string()
        .ok()?;
    parse_mediamtx_path_codec(&body, path_name)
}

// Retain publisher lifecycle failures without frame-grab noise.
pub(super) fn log_mediamtx_line(raw: &str) {
    let line = raw.to_lowercase();
    const KEEP: [&str; 8] = [
        "publish",
        "available",
        "online",
        "destroyed",
        "queue",
        "too slow",
        "timed out",
        "err",
    ];
    if KEEP.iter().any(|word| line.contains(word)) {
        log::warn!("mediamtx: {}", raw.trim());
    }
}

/// MediaMTX serves its API only after binding every listener, so an answer means OBS can connect.
pub(super) fn mediamtx_api_answers() -> bool {
    // Windows keeps retrying a closed port for two seconds; an open loopback port accepts at once.
    let address = std::net::SocketAddr::from(([127, 0, 0, 1], engine::MEDIAMTX_API_PORT));
    let accepts =
        std::net::TcpStream::connect_timeout(&address, std::time::Duration::from_millis(50));
    if accepts.is_err() {
        return false;
    }
    let url = format!(
        "http://127.0.0.1:{}/v3/paths/list",
        engine::MEDIAMTX_API_PORT
    );
    match ureq::get(&url)
        .timeout(std::time::Duration::from_millis(400))
        .call()
    {
        Ok(_) | Err(ureq::Error::Status(..)) => true,
        Err(_) => false,
    }
}

/// A busy PC can delay the first answer; past this, the start provisions anyway and the
/// supervisor still catches a later crash.
pub(super) const MEDIAMTX_READY_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(8);

/// Holds the start until MediaMTX answers, so no broadcast opens on a platform when the ingest
/// server already exited or lost its port.
pub(super) async fn wait_mediamtx_ready(
    events: &mut tauri::async_runtime::Receiver<CommandEvent>,
    ingest_port: u16,
    timeout: std::time::Duration,
    answers: fn() -> bool,
) -> Result<(), EngineFailure> {
    let deadline = tokio::time::Instant::now() + timeout;
    let mut probe = tokio::time::interval(std::time::Duration::from_millis(50));
    loop {
        tokio::select! {
            event = events.recv() => match event {
                Some(CommandEvent::Stdout(bytes) | CommandEvent::Stderr(bytes)) => {
                    let raw = String::from_utf8_lossy(&bytes);
                    log_mediamtx_line(&raw);
                    if let Some(port) = mediamtx_port_conflict(&raw, ingest_port) {
                        return Err(EngineFailure::IngestPortInUse { port });
                    }
                }
                Some(CommandEvent::Terminated(_)) | None => {
                    return Err(EngineFailure::MediamtxExited);
                }
                Some(_) => {}
            },
            _ = probe.tick() => {
                if tauri::async_runtime::spawn_blocking(answers).await.unwrap_or(false) {
                    return Ok(());
                }
                if tokio::time::Instant::now() >= deadline {
                    log::warn!("engine: MediaMTX API silent after {timeout:?}; provisioning anyway");
                    return Ok(());
                }
            }
        }
    }
}

fn mediamtx_ingest_ready(config: &AppConfig) -> bool {
    let (ready, _, _) = mediamtx_paths(
        &engine::ingest_path_name(config),
        &engine::program_path_name(config),
    );
    ready
}

pub(super) async fn mediamtx_config_path(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    tokio::fs::create_dir_all(&dir)
        .await
        .map_err(|e| e.to_string())?;
    Ok(dir.join("mediamtx.yml"))
}

// Generated and custom slates share this namespace; only one file should exist.
pub(super) fn brb_slate_file(app: &AppHandle) -> Option<std::path::PathBuf> {
    let dir = app.path().app_config_dir().ok()?;
    for entry in std::fs::read_dir(&dir).ok()?.flatten() {
        let p = entry.path();
        if is_brb_slate_path(&p) && p.is_file() {
            return Some(p);
        }
    }
    None
}

fn remove_brb_slate_files(dir: &std::path::Path) {
    if let Ok(entries) = std::fs::read_dir(dir.join("slate-cache")) {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.extension().is_some_and(|e| e == "flv") {
                let _ = std::fs::remove_file(p);
            }
        }
    }
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            let p = entry.path();
            if is_brb_slate_path(&p) && p.is_file() {
                let _ = std::fs::remove_file(&p);
            }
        }
    }
    let _ = std::fs::remove_file(dir.join(PORTRAIT));
}

/// What FFmpeg says of a file after it reads the headers alone.
async fn probe(app: &AppHandle, path: &str) -> String {
    let Ok(cmd) = app.shell().sidecar(crate::media_tools::FFMPEG) else {
        return String::new();
    };
    // An input-only probe exits with an error but still lists streams on stderr.
    let output = cmd.args(["-hide_banner", "-i", path]).output().await;
    output.map_or_else(
        |_| String::new(),
        |output| String::from_utf8_lossy(&output.stderr).into_owned(),
    )
}

/// Chooses real audio or silence and takes the colours and the shape as they are.
pub(super) async fn video_slate(app: &AppHandle, path: String) -> Slate {
    let probe = probe(app, &path).await;
    Slate::Video {
        path,
        has_audio: probe.contains("Audio:"),
        matrix: video_matrix(&probe),
        shape: video_shape(&probe),
    }
}

const GENERATED_SLATE_MARKER: &str = "generated-slate.version";

#[tauri::command]
pub async fn brb_slate_needs_refresh(app: AppHandle, generation: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Ok(dir) = app.path().app_config_dir() else {
            return true;
        };
        let marker = std::fs::read_to_string(dir.join(GENERATED_SLATE_MARKER)).unwrap_or_default();
        marker.trim() != generation
            || !dir.join("brb-slate.png").is_file()
            || !dir.join(PORTRAIT).is_file()
    })
    .await
    .map_err(|_| "Background task failed".to_owned())
}

#[tauri::command]
pub async fn save_brb_slate(
    app: AppHandle,
    data: String,
    portrait: String,
    generation: Option<String>,
) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        use base64::Engine;
        let decode = |png: &str| {
            base64::engine::general_purpose::STANDARD
                .decode(png.trim())
                .map_err(|e| e.to_string())
        };
        let (bytes, portrait) = (decode(&data)?, decode(&portrait)?);
        let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        remove_brb_slate_files(&dir);
        std::fs::write(dir.join("brb-slate.png"), bytes).map_err(|e| e.to_string())?;
        std::fs::write(dir.join(PORTRAIT), portrait).map_err(|e| e.to_string())?;
        if let Some(generation) = generation {
            std::fs::write(dir.join(GENERATED_SLATE_MARKER), generation)
                .map_err(|e| e.to_string())?;
        }
        Ok(())
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BrbSlateInfo {
    kind: String,
    file_name: String,
}

/// None means cancellation; the frontend persists brb_slate_kind separately.
#[tauri::command]
pub async fn set_brb_slate(app: AppHandle) -> Result<Option<BrbSlateInfo>, String> {
    use tauri_plugin_dialog::DialogExt;
    let app2 = app.clone();
    let (tx, rx) = tokio::sync::oneshot::channel();
    app2.dialog()
        .file()
        // A single filter keeps both supported media types visible.
        .add_filter(
            Msg::BrbFilePickerFilter.now(),
            &[
                "png", "jpg", "jpeg", "webp", "gif", "bmp", "mp4", "mov", "mkv", "webm", "m4v",
            ],
        )
        .pick_file(move |file| {
            let _ = tx.send(file);
        });
    let picked = rx.await.map_err(|e| format!("join: {e}"))?;
    let Some(file) = picked else {
        return Ok(None);
    };
    tauri::async_runtime::spawn_blocking(move || {
        let src = file.into_path().map_err(|e| e.to_string())?;
        let ext = src
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_ascii_lowercase())
            .filter(|e| !e.is_empty())
            .ok_or_else(|| Msg::BrbFileNoExtension.now())?;
        let file_name = src
            .file_name()
            .and_then(|n| n.to_str())
            .map(str::to_owned)
            .unwrap_or_else(|| Msg::BrbFileNameFallback.now());
        let video = brb_slate_is_video(&src);
        // The screen in use is deleted next, and one that does not open airs as a solid colour.
        if !video && open_picture(&src).is_err() {
            return Err(Msg::BrbPictureUnreadable.now());
        }
        let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        remove_brb_slate_files(&dir);
        let _ = std::fs::remove_file(dir.join(GENERATED_SLATE_MARKER));
        let dest = dir.join(format!("brb-slate.{ext}"));
        std::fs::copy(&src, &dest).map_err(|e| Msg::BrbCopyFailed { e: &e.to_string() }.now())?;
        let kind = if video { "video" } else { "image" }.to_string();
        Ok(Some(BrbSlateInfo { kind, file_name }))
    })
    .await
    .map_err(|e| e.to_string())?
}

pub(super) fn small_jpeg(picture: &image::DynamicImage) -> Option<Vec<u8>> {
    let mut jpeg = std::io::Cursor::new(Vec::new());
    let small = picture.thumbnail(480, 480).to_rgb8();
    small.write_to(&mut jpeg, image::ImageFormat::Jpeg).ok()?;
    Some(jpeg.into_inner())
}

fn as_text(jpeg: Option<Vec<u8>>) -> String {
    use base64::Engine;
    jpeg.map(|jpeg| base64::engine::general_purpose::STANDARD.encode(jpeg))
        .unwrap_or_default()
}

/// The pause screen of the live on the air, which goes on with it even after another one is chosen:
/// a base64 JPEG, or an empty string when there is none.
#[tauri::command]
pub fn live_pause_picture(app: AppHandle) -> String {
    let state = app.state::<AppState>();
    let picture = state.engine.lock().unwrap().pause_picture.clone();
    as_text(picture)
}

/// Returns a base64 JPEG, or an empty string when no preview is available.
#[tauri::command]
pub async fn get_brb_slate_preview(app: AppHandle) -> Result<String, String> {
    let handle = app.clone();
    let Some(src) = tauri::async_runtime::spawn_blocking(move || brb_slate_file(&handle))
        .await
        .map_err(|e| e.to_string())?
    else {
        return Ok(String::new());
    };
    if !brb_slate_is_video(&src) {
        // The live opens it the same way. FFmpeg cannot read an animated WebP.
        return tauri::async_runtime::spawn_blocking(move || {
            as_text(open_picture(&src).ok().as_ref().and_then(small_jpeg))
        })
        .await
        .map_err(|e| e.to_string());
    }
    let path = src.to_string_lossy().into_owned();
    Ok(as_text(video_picture(&app, path).await))
}

/// The first moment of a pause screen that is a video.
pub(super) async fn video_picture(app: &AppHandle, path: String) -> Option<Vec<u8>> {
    let probe = probe(app, &path).await;
    // A JPEG is always BT.601.
    let colours = format!(
        ":in_color_matrix={}:out_color_matrix=bt601",
        video_matrix(&probe)
    );
    let args: Vec<String> = vec![
        "-y".into(),
        "-hide_banner".into(),
        "-loglevel".into(),
        "error".into(),
        "-i".into(),
        path,
        "-an".into(),
        "-sn".into(),
        "-frames:v".into(),
        "1".into(),
        "-vf".into(),
        engine::fit_frame(video_shape(&probe), 480, 270, &colours),
        "-q:v".into(),
        "5".into(),
        "-f".into(),
        "image2pipe".into(),
        "-vcodec".into(),
        "mjpeg".into(),
        "pipe:1".into(),
    ];
    let command = app.shell().sidecar(crate::media_tools::FFMPEG).ok()?;
    jpeg_bytes(command.args(args)).await
}

#[tauri::command]
pub async fn clear_brb_slate(app: AppHandle) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
        remove_brb_slate_files(&dir);
        let _ = std::fs::remove_file(dir.join(GENERATED_SLATE_MARKER));
        Ok(())
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

pub(crate) async fn jpeg_bytes(command: tauri_plugin_shell::process::Command) -> Option<Vec<u8>> {
    use tauri_plugin_shell::process::CommandEvent;
    let (mut events, child) = command.set_raw_out(true).spawn().ok()?;
    let mut bytes = Vec::new();
    let deadline = tokio::time::sleep(std::time::Duration::from_secs(10));
    tokio::pin!(deadline);
    loop {
        let event = tokio::select! {
            _ = &mut deadline => break,
            event=events.recv()=> event,
        };
        match event {
            Some(CommandEvent::Stdout(chunk)) if bytes.len() + chunk.len() <= 16 * 1024 * 1024 => {
                bytes.extend_from_slice(&chunk)
            }
            Some(CommandEvent::Terminated(status)) => {
                return (status.code == Some(0)
                    && bytes.starts_with(&[0xff, 0xd8])
                    && bytes.ends_with(&[0xff, 0xd9]))
                .then_some(bytes)
            }
            Some(CommandEvent::Stdout(_) | CommandEvent::Error(_)) | None => break,
            _ => {}
        }
    }
    let _ = child.kill();
    None
}

pub(crate) async fn ingest_frame(
    app: &AppHandle,
    config: &AppConfig,
    thumbnail: bool,
) -> Result<Vec<u8>, String> {
    let url = engine::ingest_url(config);
    let mut command = app
        .shell()
        .sidecar(crate::media_tools::FFMPEG)
        .map_err(|e| e.to_string())?
        .args([
            "-nostdin",
            "-hide_banner",
            "-loglevel",
            "error",
            "-rw_timeout",
            "5000000",
            "-rtmp_enhanced_codecs",
            "hvc1,av01",
            "-analyzeduration",
            "500000",
            "-probesize",
            "524288",
            "-i",
            &url,
            "-map",
            "0:v:0",
            "-frames:v",
            "1",
        ]);
    if thumbnail {
        command = command.args(["-vf", "scale=480:-2"]);
    }
    let (mut events, child) = command
        .args([
            "-q:v",
            if thumbnail { "5" } else { "3" },
            "-c:v",
            "mjpeg",
            "-f",
            "image2pipe",
            "pipe:1",
        ])
        .set_raw_out(true)
        .spawn()
        .map_err(|e| e.to_string())?;
    crate::job::adopt_pid(child.pid());
    let timeout = if thumbnail { 8 } else { 15 };
    let frame = tokio::time::timeout(std::time::Duration::from_secs(timeout), async {
        let mut bytes = Vec::new();
        while let Some(event) = events.recv().await {
            match event {
                CommandEvent::Stdout(chunk) => {
                    if bytes.len() + chunk.len()
                        >= (if thumbnail { 600_000 } else { 16 * 1024 * 1024 })
                    {
                        break;
                    }
                    bytes.extend_from_slice(&chunk);
                }
                CommandEvent::Terminated(exit) => {
                    return (exit.code == Some(0)
                        && bytes.starts_with(&[0xff, 0xd8])
                        && bytes.ends_with(&[0xff, 0xd9]))
                    .then_some(bytes);
                }
                CommandEvent::Error(_) => break,
                _ => {}
            }
        }
        None
    })
    .await;
    if let Ok(Some(bytes)) = frame {
        return Ok(bytes);
    }
    kill_sidecar(child);
    Err(Msg::FrameGrabFailed.now())
}

#[tauri::command]
pub async fn capture_frame(app: AppHandle) -> Result<String, String> {
    use base64::Engine;
    let handle = app.clone();
    let Some(cfg) = tauri::async_runtime::spawn_blocking(move || {
        let cfg = crate::config::load(&handle);
        mediamtx_ingest_ready(&cfg).then_some(cfg)
    })
    .await
    .map_err(|e| e.to_string())?
    else {
        return Err(Msg::FrameNoSignal.now());
    };
    let bytes = ingest_frame(&app, &cfg, false).await?;
    Ok(base64::engine::general_purpose::STANDARD.encode(bytes))
}

#[derive(Clone, Copy, Debug)]
pub(super) enum EngineFailure {
    IngestPortInUse { port: u16 },
    MediamtxExited,
    FfmpegUnavailable,
}

impl EngineFailure {
    pub(super) fn code(self) -> &'static str {
        match self {
            Self::IngestPortInUse { .. } => "ingest_port_in_use",
            Self::MediamtxExited => "mediamtx_died",
            Self::FfmpegUnavailable => "ffmpeg_spawn_failed",
        }
    }

    pub(super) fn stage(self) -> &'static str {
        match self {
            Self::IngestPortInUse { .. } | Self::MediamtxExited => "mediamtx",
            Self::FfmpegUnavailable => "encoder",
        }
    }

    pub(super) fn message(self) -> Msg<'static> {
        match self {
            Self::IngestPortInUse { port } => Msg::EngineIngestPortInUse { port },
            Self::MediamtxExited => Msg::EngineMediamtxDied,
            Self::FfmpegUnavailable => Msg::EngineMissingSidecar,
        }
    }
}

impl std::fmt::Display for EngineFailure {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "code={} stage={}", self.code(), self.stage())
    }
}

/// Probes listen addresses before MediaMTX starts: the error kind does not depend on the Windows
/// display language, unlike the text MediaMTX would log.
pub(super) fn first_unavailable_port(addresses: &[(&str, u16)]) -> Option<u16> {
    addresses.iter().find_map(
        |&(host, port)| match std::net::TcpListener::bind((host, port)) {
            Ok(_) => None,
            Err(error)
                if matches!(
                    error.kind(),
                    std::io::ErrorKind::AddrInUse | std::io::ErrorKind::PermissionDenied
                ) =>
            {
                Some(port)
            }
            Err(_) => None,
        },
    )
}

/// The code the UI reads for a taken port that is not the ingest's.
const LOCAL_PORT_IN_USE: &str = "local_port_in_use";

/// The UI offers to move the ingest port, which frees nothing when another local port is the taken
/// one, so that case gets its own code in the error snapshot.
pub(super) fn mark_port_failure(app: &AppHandle, taken: u16) {
    if u32::from(taken) == config::load(app).ingest.port {
        return;
    }
    let state = app.state::<AppState>();
    state.engine.lock().unwrap().last_error_code = Some(LOCAL_PORT_IN_USE.into());
}

/// Ports tried before an arbitrary free one, so the address pasted into OBS stays recognizable.
const INGEST_PORT_ALTERNATIVES: [u16; 4] = [1936, 1937, 1938, 1939];

fn free_ingest_port(current: u32) -> Option<u16> {
    INGEST_PORT_ALTERNATIVES
        .into_iter()
        .filter(|port| u32::from(*port) != current)
        .find(|port| first_unavailable_port(&[("127.0.0.1", *port)]).is_none())
        .or_else(|| {
            let listener = std::net::TcpListener::bind(("127.0.0.1", 0)).ok()?;
            Some(listener.local_addr().ok()?.port())
        })
}

#[cfg(test)]
mod engine_failure_tests {
    use super::{first_unavailable_port, free_ingest_port, EngineFailure};
    use crate::i18n::{Locale, Msg};

    #[test]
    fn the_ingest_moves_to_a_port_that_is_free_and_not_the_current_one() {
        let port = free_ingest_port(1936).expect("a free port");
        assert_ne!(port, 1936);
        assert_eq!(first_unavailable_port(&[("127.0.0.1", port)]), None);
    }

    #[test]
    fn a_taken_local_port_is_found_before_mediamtx_starts() {
        let taken = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let port = taken.local_addr().unwrap().port();
        assert_eq!(
            first_unavailable_port(&[("127.0.0.1", 0), ("127.0.0.1", port)]),
            Some(port)
        );
        drop(taken);
        assert_eq!(first_unavailable_port(&[("127.0.0.1", port)]), None);
    }

    #[test]
    fn engine_failures_keep_stable_diagnostics_and_localized_ui_messages() {
        for (failure, code, stage, message) in [
            (
                EngineFailure::IngestPortInUse { port: 9997 },
                "ingest_port_in_use",
                "mediamtx",
                Msg::EngineIngestPortInUse { port: 9997 },
            ),
            (
                EngineFailure::MediamtxExited,
                "mediamtx_died",
                "mediamtx",
                Msg::EngineMediamtxDied,
            ),
            (
                EngineFailure::FfmpegUnavailable,
                "ffmpeg_spawn_failed",
                "encoder",
                Msg::EngineMissingSidecar,
            ),
        ] {
            assert_eq!(failure.code(), code);
            assert_eq!(failure.stage(), stage);
            let diagnostic = format!("engine: {failure}");
            assert_eq!(diagnostic, format!("engine: code={code} stage={stage}"));
            for locale in Locale::ALL {
                let text = failure.message().text(locale);
                assert_eq!(text, message.text(locale));
                assert!(!diagnostic.contains(&text));
            }
        }
    }
}

#[cfg(test)]
mod mediamtx_ready_tests {
    use super::{wait_mediamtx_ready, CommandEvent, EngineFailure};
    use std::time::Duration;
    use tauri_plugin_shell::process::TerminatedPayload;

    fn silent() -> bool {
        false
    }
    fn answering() -> bool {
        true
    }

    #[tokio::test]
    async fn an_exit_before_the_api_answers_fails_the_start() {
        let (events, mut rx) = tauri::async_runtime::channel(4);
        events
            .send(CommandEvent::Terminated(TerminatedPayload {
                code: Some(1),
                signal: None,
            }))
            .await
            .unwrap();
        let result = wait_mediamtx_ready(&mut rx, 1935, Duration::from_secs(5), silent).await;
        assert!(matches!(result, Err(EngineFailure::MediamtxExited)));
    }

    #[tokio::test]
    async fn a_taken_port_fails_the_start_with_that_port() {
        let (events, mut rx) = tauri::async_runtime::channel(4);
        let line = "2026/11/15 03:13:42 ERR listen tcp 127.0.0.1:19351: bind: Only one usage of each socket address (protocol/network address/port) is normally permitted.";
        events
            .send(CommandEvent::Stderr(line.as_bytes().to_vec()))
            .await
            .unwrap();
        let result = wait_mediamtx_ready(&mut rx, 1935, Duration::from_secs(5), silent).await;
        assert!(matches!(
            result,
            Err(EngineFailure::IngestPortInUse { port: 19351 })
        ));
    }

    #[tokio::test]
    async fn an_answering_api_lets_the_start_provision() {
        let (_events, mut rx) = tauri::async_runtime::channel::<CommandEvent>(4);
        let result = wait_mediamtx_ready(&mut rx, 1935, Duration::from_secs(5), answering).await;
        assert!(result.is_ok());
    }

    #[tokio::test]
    async fn a_silent_but_running_server_does_not_hold_the_start_forever() {
        let (_events, mut rx) = tauri::async_runtime::channel::<CommandEvent>(4);
        let result = wait_mediamtx_ready(&mut rx, 1935, Duration::from_millis(300), silent).await;
        assert!(result.is_ok());
    }
}
