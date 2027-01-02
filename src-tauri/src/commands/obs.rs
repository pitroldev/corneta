use super::{capture_native_error, OBS_WS_HOST};
use crate::config::AppConfig;
use crate::engine::{self, EngineRuntime};
use crate::i18n::Msg;
use crate::AppState;
use serde::Serialize;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{ipc::Channel, AppHandle, Manager, State};

/// Local facts about OBS (process, settings file); it opens no connection.
#[tauri::command]
pub async fn obs_environment() -> crate::obs_env::ObsEnvironment {
    tauri::async_runtime::spawn_blocking(crate::obs_env::environment)
        .await
        .unwrap_or_default()
}

#[tauri::command]
pub async fn open_obs(app: AppHandle) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        #[cfg(target_os = "linux")]
        return crate::obs_env::open(crate::linux_desktop::focus_token(&app));
        #[cfg(not(target_os = "linux"))]
        {
            let _ = app;
            crate::obs_env::open()
        }
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

/// What the running live's own connection to OBS last read, and when.
static LIVE_GAME: Mutex<Option<(Instant, Vec<String>)>> = Mutex::new(None);
const LIVE_GAME_TTL: Duration = Duration::from_secs(30);

fn live_game() -> std::sync::MutexGuard<'static, Option<(Instant, Vec<String>)>> {
    LIVE_GAME
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner)
}

pub(super) fn remember_game(names: Vec<String>) {
    *live_game() = Some((Instant::now(), names));
}

/// What the game that the scene on air captures may be called, best name first. Empty when nobody can
/// tell.
#[tauri::command]
pub async fn obs_captured_game(app: AppHandle) -> Vec<String> {
    if let Some((at, names)) = &*live_game() {
        if at.elapsed() < LIVE_GAME_TTL {
            return names.clone();
        }
    }
    tauri::async_runtime::spawn_blocking(move || {
        let config = crate::config::load(&app);
        let (port, password) = crate::obs_env::connection(&config.settings.obs_password);
        crate::obs::captured_game(OBS_WS_HOST, port, &password).unwrap_or_default()
    })
    .await
    .unwrap_or_default()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ObsScenes {
    scenes: Vec<String>,
    on_air: Option<String>,
}

async fn ask_obs<T: Send + 'static>(
    app: AppHandle,
    task: impl FnOnce(u16, &str) -> Result<T, crate::obs::ConnErr> + Send + 'static,
) -> Result<T, crate::obs::ObsFailure> {
    tauri::async_runtime::spawn_blocking(move || {
        let config = crate::config::load(&app);
        let (port, password) = crate::obs_env::connection(&config.settings.obs_password);
        task(port, &password).map_err(Into::into)
    })
    .await
    .map_err(|e| crate::obs::ObsFailure::exchange(format!("join: {e}")))?
}

#[tauri::command]
pub async fn obs_scenes(app: AppHandle) -> Result<ObsScenes, crate::obs::ObsFailure> {
    let (scenes, on_air) = ask_obs(app, |port, password| {
        crate::obs::scenes(OBS_WS_HOST, port, password)
    })
    .await?;
    Ok(ObsScenes { scenes, on_air })
}

#[derive(Clone, Serialize)]
pub struct ScenePicture {
    scene: String,
    picture: String,
}

/// A still of each scene as a data URL, so a crop can be drawn over scenes that are not on air.
/// `overlays` says whether Corneta's own show in it.
#[tauri::command]
pub async fn obs_scene_pictures(
    app: AppHandle,
    scenes: Vec<String>,
    overlays: bool,
    on_picture: Channel<ScenePicture>,
) -> Result<(), crate::obs::ObsFailure> {
    let without = (!overlays).then(|| crate::config::load(&app).settings.overlay_port as u16);
    ask_obs(app, move |port, password| {
        let deliver = |scene: &str, picture: &str| {
            let still = ScenePicture {
                scene: scene.to_owned(),
                picture: picture.to_owned(),
            };
            on_picture.send(still).is_ok()
        };
        crate::obs::scene_pictures(OBS_WS_HOST, port, password, &scenes, without, deliver)
    })
    .await
}

const OBS_VIDEO_BACKUP: &str = "obs-video-backup.json";

fn obs_video_backup(app: &AppHandle) -> Result<std::path::PathBuf, crate::obs::ObsFailure> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| crate::obs::ObsFailure::exchange(e.to_string()))?;
    std::fs::create_dir_all(&dir).map_err(|e| crate::obs::ObsFailure::exchange(e.to_string()))?;
    Ok(dir.join(OBS_VIDEO_BACKUP))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ObsVideoCheck {
    current: crate::obs::ObsVideo,
    proposal: Option<crate::obs::ObsVideo>,
    /// The strictest destination bitrate, for advanced output where Corneta cannot set it.
    limit_kbps: Option<u32>,
    can_undo: bool,
}

#[tauri::command]
pub async fn obs_video_check(app: AppHandle) -> Result<ObsVideoCheck, crate::obs::ObsFailure> {
    run_video_task(app, |config, backup, port, password| {
        let limits = engine::strictest_copy_limits(config);
        let current = crate::obs::read_video(OBS_WS_HOST, port, password)?;
        Ok(ObsVideoCheck {
            proposal: limits.and_then(|limits| crate::obs::fit_video(&current, &limits)),
            current,
            limit_kbps: limits.map(|limits| limits.max_kbps),
            can_undo: backup.is_file(),
        })
    })
    .await
}

async fn run_video_task<T: Send + 'static>(
    app: AppHandle,
    task: impl FnOnce(&AppConfig, &std::path::Path, u16, &str) -> Result<T, crate::obs::ObsFailure>
        + Send
        + 'static,
) -> Result<T, crate::obs::ObsFailure> {
    tauri::async_runtime::spawn_blocking(move || {
        let config = crate::config::load(&app);
        let backup = obs_video_backup(&app)?;
        let (port, password) = crate::obs_env::connection(&config.settings.obs_password);
        task(&config, &backup, port, &password)
    })
    .await
    .map_err(|e| crate::obs::ObsFailure::exchange(format!("join: {e}")))?
}

#[tauri::command]
pub async fn obs_video_apply(
    app: AppHandle,
) -> Result<crate::obs::ObsVideo, crate::obs::ObsFailure> {
    run_video_task(app, |config, backup, port, password| {
        let result = match engine::strictest_copy_limits(config) {
            Some(limits) => crate::obs::apply_fit(OBS_WS_HOST, port, password, &limits, backup),
            None => crate::obs::read_video(OBS_WS_HOST, port, password),
        };
        result.map_err(Into::into)
    })
    .await
}

#[tauri::command]
pub async fn obs_video_undo(app: AppHandle) -> Result<(), crate::obs::ObsFailure> {
    run_video_task(app, |_, backup, port, password| {
        crate::obs::undo_fit(OBS_WS_HOST, port, password, backup).map_err(Into::into)
    })
    .await
}

async fn read_obs_video(config: &AppConfig) -> Option<crate::obs::ObsVideo> {
    let configured = config.settings.obs_password.clone();
    let read = tauri::async_runtime::spawn_blocking(move || {
        let (port, password) = crate::obs_env::connection(&configured);
        crate::obs::read_video(OBS_WS_HOST, port, &password)
    });
    // A hung OBS must not hold the live back.
    match tokio::time::timeout(Duration::from_secs(2), read).await {
        Ok(Ok(Ok(video))) => Some(video),
        _ => None,
    }
}

/// What OBS is set to send and what compresses it, even with OBS closed: a live can start before Corneta
/// opens it. `None` when nothing on this PC tells.
async fn obs_signal(config: &AppConfig) -> Option<crate::obs_env::StreamSent> {
    let chosen = config.settings.encoder_app.clone();
    let profile = tauri::async_runtime::spawn_blocking(move || {
        (!crate::obs_env::sent_by_another_program(chosen.as_deref()))
            .then(crate::obs_env::stream_profile)
    })
    .await
    .ok()??;
    let video = read_obs_video(config).await;
    crate::obs_env::stream_sent(video.as_ref(), profile.as_ref())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ObsStream {
    width: u32,
    height: u32,
    fps: f64,
    video_codec: crate::platforms::VideoCodec,
    /// Unknown while OBS aims for a quality instead of a bitrate.
    kbps: Option<u32>,
    /// Unknown when OBS was left to pick one and does not answer.
    encoder: Option<&'static str>,
    x264_preset: Option<&'static str>,
    audio_kbps: Option<u32>,
    /// Destinations that Smart would re-encode because of this picture.
    smart_transcodes: Vec<String>,
}

#[tauri::command]
pub async fn obs_stream(app: AppHandle) -> Option<ObsStream> {
    let config = crate::config::load(&app);
    let crate::obs_env::StreamSent {
        signal,
        encoder,
        audio_kbps,
    } = obs_signal(&config).await?;
    Some(ObsStream {
        width: signal.width,
        height: signal.height,
        fps: signal.fps,
        video_codec: signal.video_codec,
        kbps: signal.video_kbps,
        encoder: encoder.kind,
        x264_preset: encoder.x264_preset,
        audio_kbps,
        smart_transcodes: engine::smart_transcodes(&config, &signal),
    })
}

/// Smart reads what OBS sends before planning outputs.
pub(super) async fn pin_smart_choices(config: &mut AppConfig) {
    if config.mode != "hybrid" {
        return;
    }
    let Some(crate::obs_env::StreamSent { signal, .. }) = obs_signal(config).await else {
        return;
    };
    let pinned = engine::apply_source_signal(config, &signal);
    if !pinned.is_empty() {
        log::info!(
            "smart mode: transcoding {} for the OBS signal {}x{} ({})",
            pinned.join(", "),
            signal.width,
            signal.height,
            signal.video_codec.as_str()
        );
    }
}

#[tauri::command]
pub async fn obs_autoconfigure(app: AppHandle) -> Result<(), crate::obs::ObsFailure> {
    let cfg = crate::config::load(&app);
    // OBS expects the stream key separately from the server URL.
    let server = format!(
        "{}://{}:{}/{}",
        cfg.ingest.protocol, cfg.ingest.host, cfg.ingest.port, cfg.ingest.app
    );
    let key = cfg.ingest.key.clone();
    let configured = cfg.settings.obs_password.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let (port, password) = crate::obs_env::connection(&configured);
        crate::obs::autoconfigure(OBS_WS_HOST, port, &password, &server, &key)
    })
    .await
    .map_err(|e| crate::obs::ObsFailure::exchange(format!("join: {e}")))?
    .map_err(crate::obs::ObsFailure::from)
}

/// Whether an order still stands once OBS is ready for it. It belongs to one live, and by then
/// another live or a rehearsal may be using the same OBS.
fn order_stands(engine: &EngineRuntime, start: bool, operation_id: Option<&str>) -> bool {
    if !engine.live {
        return !start;
    }
    !engine.rehearsing && operation_id.is_none_or(|id| engine.operation_id.as_deref() == Some(id))
}

/// What became of an order to OBS, unless it did not answer.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ObsOrder {
    Done,
    /// OBS sends the picture somewhere else, so it was left alone.
    Elsewhere,
    /// OBS would not do it, and asking again could open the same prompt in it twice.
    Refused,
}

#[tauri::command]
pub async fn obs_set_stream(
    app: AppHandle,
    start: bool,
    operation_id: Option<String>,
) -> Result<ObsOrder, String> {
    let config = crate::config::load(&app);
    let handle = app.clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        let (port, password) = crate::obs_env::connection(&config.settings.obs_password);
        let url = engine::ingest_url(&config);
        crate::obs::set_stream(OBS_WS_HOST, port, &password, &url, start, || {
            let state = handle.state::<AppState>();
            let engine = state.engine.lock().unwrap();
            order_stands(&engine, start, operation_id.as_deref())
        })
    })
    .await;
    match result {
        Ok(Ok(crate::obs::StreamChange::TooLate)) if start => Err(Msg::BrbStreamNotLive.now()),
        Ok(Ok(crate::obs::StreamChange::Elsewhere)) => Ok(ObsOrder::Elsewhere),
        Ok(Ok(_)) => Ok(ObsOrder::Done),
        Ok(Err(error)) => {
            let report = !error.is_user_setup();
            let refused = error.is_refusal();
            let kind = error.to_string();
            let error = String::from(error);
            if report {
                capture_native_error(
                    &app,
                    if start {
                        "obs_start_failed"
                    } else {
                        "obs_stop_failed"
                    },
                    "obs",
                    true,
                    Some(error.clone()),
                );
            } else {
                let action = if start { "start" } else { "stop" };
                log::info!("obs: stream {action} failed with {kind}");
            }
            if refused {
                Ok(ObsOrder::Refused)
            } else {
                Err(error)
            }
        }
        Err(error) => {
            let error = format!("join: {error}");
            capture_native_error(
                &app,
                "obs_stream_task_failed",
                "obs",
                true,
                Some(error.clone()),
            );
            Err(error)
        }
    }
}

#[tauri::command]
pub async fn obs_check(app: AppHandle) -> Result<crate::obs::ObsCheck, String> {
    let config = crate::config::load(&app);
    let result = tauri::async_runtime::spawn_blocking(move || {
        let (port, password) = crate::obs_env::connection(&config.settings.obs_password);
        let url = engine::ingest_url(&config);
        crate::obs::check(OBS_WS_HOST, port, &password, &url)
    })
    .await;
    let check = match result {
        Ok(check) => check,
        Err(error) => {
            let error = format!("join: {error}");
            capture_native_error(
                &app,
                "obs_check_task_failed",
                "obs",
                true,
                Some(error.clone()),
            );
            return Err(error);
        }
    };

    Ok(check)
}

#[tauri::command]
pub async fn camera_obs_add_source(app: AppHandle) -> Result<(), String> {
    let configured = crate::config::load(&app).settings.obs_password;
    tauri::async_runtime::spawn_blocking(move || {
        let (port, password) = crate::obs_env::connection(&configured);
        let name = Msg::PhoneCameraSourceName.now();
        let url = crate::phone_camera::obs_url();
        crate::obs::add_phone_camera(OBS_WS_HOST, port, &password, &name, &url)?;
        if !crate::phone_camera::status(&app).in_obs {
            crate::phone_camera::reload_in_obs(&app);
        }
        if cfg!(target_os = "macos") {
            crate::phone_camera::added_to_obs(&app);
        }
        Ok(())
    })
    .await
    .map_err(|e| format!("join: {e}"))?
}

const MESA_OBS_SOURCE: &str = "Corneta · Mesa";

#[tauri::command]
pub async fn mesa_start_server(
    state: State<'_, AppState>,
) -> Result<crate::studio::MesaServerInfo, String> {
    crate::studio::start(&state.studio).await
}

#[tauri::command]
pub fn mesa_stop_server(state: State<'_, AppState>) {
    crate::studio::stop(&state.studio);
}

#[tauri::command]
pub async fn mesa_obs_add_source(
    app: AppHandle,
    state: State<'_, AppState>,
    url: String,
) -> Result<(), String> {
    let configured = crate::config::load(&app).settings.obs_password;
    tauri::async_runtime::spawn_blocking(move || {
        let (port, password) = crate::obs_env::connection(&configured);
        crate::obs::add_or_update_browser_source(
            OBS_WS_HOST,
            port,
            &password,
            MESA_OBS_SOURCE,
            &url,
        )
    })
    .await
    .map_err(|e| format!("join: {e}"))??;
    if cfg!(target_os = "macos") {
        crate::studio::added_to_obs(&state.studio);
    }
    Ok(())
}

/// Whether OBS has to start again before the Mesa appears in it.
#[tauri::command]
pub fn mesa_obs_asleep(state: State<'_, AppState>) -> bool {
    crate::studio::is_asleep_in_obs(&state.studio)
}

#[tauri::command]
pub async fn mesa_obs_remove_source(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let configured = crate::config::load(&app).settings.obs_password;
    tauri::async_runtime::spawn_blocking(move || {
        let (port, password) = crate::obs_env::connection(&configured);
        crate::obs::remove_input(OBS_WS_HOST, port, &password, MESA_OBS_SOURCE)
    })
    .await
    .map_err(|e| format!("join: {e}"))??;
    crate::studio::removed_from_obs(&state.studio);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::order_stands;
    use crate::engine::EngineRuntime;

    #[test]
    fn an_order_to_obs_only_stands_for_the_live_that_gave_it() {
        let order = |engine: &EngineRuntime, live: Option<&str>| {
            [true, false].map(|start| order_stands(engine, start, live))
        };
        let mut engine = EngineRuntime {
            live: true,
            operation_id: Some("second".into()),
            ..Default::default()
        };
        assert_eq!(order(&engine, Some("second")), [true, true]);
        assert_eq!(order(&engine, None), [true, true]);
        // The first live ended, and its orders only reach OBS now.
        assert_eq!(order(&engine, Some("first")), [false, false]);

        engine.rehearsing = true;
        engine.operation_id = None;
        assert_eq!(order(&engine, Some("second")), [false, false]);
        assert_eq!(order(&engine, None), [false, false]);

        // OBS may still have to stop after its live is over, but never to start.
        engine = EngineRuntime::default();
        assert_eq!(order(&engine, Some("second")), [false, true]);
    }
}
