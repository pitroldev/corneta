use super::broadcasts::{self, close_auto_broadcasts_later, close_or_notify, CurrentLive, Opened};
use super::encoders::detect_hw_encoder;
use super::ingest_slate::{
    brb_slate_file, first_unavailable_port, log_mediamtx_line, mark_port_failure,
    mediamtx_api_answers, mediamtx_config_path, mediamtx_paths_full, small_jpeg, video_picture,
    video_slate, wait_mediamtx_ready, EngineFailure, MEDIAMTX_READY_TIMEOUT,
};
use super::live_status::{
    capture_engine_error, emit, platform_check_plan, read_gpu, reaffirm_auth_error,
    set_ingest_live, set_target_reconnecting, set_target_state, set_target_waiting,
    set_watch_alert, slate_forced, spawn_platform_checks, telemetry_encoder_kind, update_obs_stats,
    update_target_metrics, update_usage, WatchAlert,
};
use super::obs::pin_smart_choices;
use super::{capture_native_error, kill_sidecar, notify, now_ms, OBS_WS_HOST};
use crate::chat;
use crate::config::{InputFeed, Target};
use crate::engine::{
    self, EncoderLine, EncoderLog, EngineRuntime, EngineSnapshot, LiveOutputs, Parking, PauseView,
    SceneSlots,
};
use crate::engine_policy::{
    brb_slate_is_video, classify_target_line, hardware_encoder_failed, is_current_live,
    is_hardware_video_codec, is_loopback_host, mediamtx_paths_changed, mediamtx_port_conflict,
    mediamtx_published_path, safe_ffmpeg_diagnostic, video_codec, FlowWatch, ProgressWatch,
    RestartBudget, TargetLine,
};
use crate::i18n::Msg;
use crate::keys;
use crate::platforms::provider::{LiveEnd, ProvisionedIngest};
use crate::platforms::reachable_targets;
use crate::recorder;
use crate::renditions::Rendition;
use crate::session;
use crate::telemetry::{self, AppError};
use crate::AppState;
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_shell::process::CommandEvent;
use tauri_plugin_shell::ShellExt;

/// Stable IPC cancellation code; the frontend suppresses its error toast.
const START_CANCELLED: &str = "corneta:start-cancelled";

/// Recheck cancellation after the timer before allowing retry work.
async fn supervisor_wait(running: &AtomicBool, duration: std::time::Duration) -> bool {
    if !running.load(Ordering::Relaxed) {
        return false;
    }
    tokio::time::sleep(duration).await;
    running.load(Ordering::Relaxed)
}

// Preserve track_caller through capture_engine_error for distinct failure fingerprints.
#[track_caller]
fn set_engine_error(app: &AppHandle, failure: EngineFailure, generation: u64) {
    // Child exits after shutdown, or from the live a quick restart replaced, must not end this one.
    if !live_is_current(app, generation) {
        log::debug!("engine: ignoring {failure} from a stopped live");
        return;
    }
    log::error!("engine: {failure}");
    let msg = failure.message().now();
    let error_id = capture_engine_error(
        app,
        failure.code(),
        failure.stage(),
        true,
        Some(msg.clone()),
    );
    if let EngineFailure::IngestPortInUse { port } = failure {
        mark_port_failure(app, port);
    }
    log::error!("engine: error_id={error_id}");
    let was_live = stop_engine_internal(app, Which::Generation(generation), Some(msg), "error");
    let end = if was_live {
        LiveEnd::Dropped
    } else {
        LiveEnd::NeverAired
    };
    close_auto_broadcasts_later(app, generation, end);
}

/// Crashes allowed within a burst before the live ends; a quiet stretch earns them back.
const MEDIAMTX_RESTARTS: u32 = 3;
const MEDIAMTX_QUIET_MS: u64 = 120_000;

pub(super) fn live_is_current(app: &AppHandle, generation: u64) -> bool {
    let state = app.state::<AppState>();
    let engine = state.engine.lock().unwrap();
    is_current_live(engine.live, engine.start_gen, generation)
}

/// Starts MediaMTX again for a running live; None when that live ended meanwhile.
fn restart_mediamtx(
    app: &AppHandle,
    yml: &std::path::Path,
    generation: u64,
) -> Result<Option<tauri::async_runtime::Receiver<CommandEvent>>, String> {
    let (events, child) = app
        .shell()
        .sidecar(crate::media_tools::MEDIAMTX)
        .map_err(|e| e.to_string())?
        .args([yml.to_string_lossy().to_string()])
        .spawn()
        .map_err(|e| e.to_string())?;
    crate::job::adopt_live_pid(child.pid());
    let state = app.state::<AppState>();
    let mut engine = state.engine.lock().unwrap();
    if !is_current_live(engine.live, engine.start_gen, generation) {
        drop(engine);
        let _ = child.kill();
        return Ok(None);
    }
    engine.mediamtx = Some(child);
    Ok(Some(events))
}

/// Smart copies OBS's signal to these, so a source codec they cannot take re-encodes them.
fn follows_source_codec(mode: &str, target: &Target) -> bool {
    mode == "hybrid"
        && target.encoding.source_feed == InputFeed::Primary
        && target
            .encoding
            .hybrid_override
            .as_deref()
            .is_none_or(str::is_empty)
        && engine::effective_action(mode, target) == "copy"
}

fn has_key(keys: &HashMap<String, String>, target_id: &str) -> bool {
    keys.get(target_id)
        .is_some_and(|key| !key.trim().is_empty())
}

fn may_use_gpu_encoder(mode: &str, target: &Target) -> bool {
    engine::effective_action(mode, target) == "transcode"
        && matches!(target.encoding.encoder.as_str(), "auto" | "vaapi")
}

/// Reserves the engine for one start before any wait, so that two never run together, and answers
/// the generation that names it from here on.
fn claim(engine: &mut EngineRuntime, operation_id: &str) -> Result<u64, String> {
    if engine.cancelled_starts.iter().any(|id| id == operation_id) {
        return Err(START_CANCELLED.into());
    }
    crate::updater::claim_start(engine)?;
    engine.start_gen = engine.start_gen.wrapping_add(1);
    engine.operation_id = Some(operation_id.to_owned());
    engine.telemetry_reconnect_count = 0;
    engine.telemetry_last_error_id = None;
    engine.last_error_code = None;
    engine.telemetry_last_error_operation_id = None;
    Ok(engine.start_gen)
}

/// What a stop is meant for. By the time it arrives, another live or a rehearsal may be running.
#[derive(Clone, Copy)]
enum Which<'a> {
    Any,
    Operation(&'a str),
    Generation(u64),
}

impl Which<'_> {
    fn runs(self, engine: &EngineRuntime) -> bool {
        match self {
            Self::Any => engine.live,
            Self::Operation(id) => {
                engine.live && !engine.rehearsing && engine.operation_id.as_deref() == Some(id)
            }
            Self::Generation(generation) => {
                is_current_live(engine.live, engine.start_gen, generation)
            }
        }
    }
}

/// More than anyone cancels while the first of their starts is still on its way.
const CANCELLED_STARTS: usize = 32;

/// Whether a stop may go on: it is for what runs, or nothing does. One that came before its own
/// start is remembered, so that the start never goes live.
fn accept_stop(engine: &mut EngineRuntime, operation_id: Option<&str>) -> bool {
    let Some(id) = operation_id else { return true };
    if Which::Operation(id).runs(engine) {
        return true;
    }
    engine.cancelled_starts.push_back(id.to_owned());
    if engine.cancelled_starts.len() > CANCELLED_STARTS {
        engine.cancelled_starts.pop_front();
    }
    !engine.live
}

// Failed or cancelled setup must release the session and clean partially started sidecars.
struct StartGuard<'a> {
    app: &'a AppHandle,
    generation: u64,
    armed: bool,
}

impl<'a> StartGuard<'a> {
    /// The engine, while this start still holds it. One cancelled or replaced during a wait must
    /// not touch what runs now.
    fn engine(&mut self) -> Result<std::sync::MutexGuard<'a, EngineRuntime>, String> {
        let engine = self.app.state::<AppState>().inner().engine.lock().unwrap();
        if Which::Generation(self.generation).runs(&engine) {
            return Ok(engine);
        }
        drop(engine);
        log::info!("engine: startup cancelled while it waited; aborting");
        self.armed = false;
        Err(START_CANCELLED.into())
    }

    fn still_mine(&mut self) -> Result<(), String> {
        self.engine().map(drop)
    }
}

impl Drop for StartGuard<'_> {
    fn drop(&mut self) {
        if self.armed {
            stop_engine_internal(self.app, Which::Generation(self.generation), None, "user");
            close_auto_broadcasts_later(self.app, self.generation, LiveEnd::NeverAired);
        }
    }
}

#[tauri::command]
pub async fn start_engine(
    app: AppHandle,
    state: State<'_, AppState>,
    operation_id: Option<String>,
    resume: Option<bool>,
) -> Result<(), String> {
    let operation_id = telemetry::normalize_or_new_id(operation_id);

    let claimed = {
        let mut engine = state.engine.lock().unwrap();
        claim(&mut engine, &operation_id)
            .map(|generation| (generation, engine.begin_pending_activity()))
    };
    let (generation, _startup_activity) = match claimed {
        Ok(claimed) => claimed,
        // An expected refusal must not replace the snapshot of what holds the engine.
        Err(refusal) if refusal != START_CANCELLED => {
            log::info!("engine: start refused");
            return Err(if refusal == crate::updater::START_UPDATE_BLOCKED {
                Msg::UpdateInProgress.now()
            } else {
                refusal
            });
        }
        Err(cancelled) => {
            capture_start_failure(&app, &operation_id, true);
            return Err(cancelled);
        }
    };
    super::encoders::interrupt_upload();

    let result =
        start_engine_inner(app.clone(), state, operation_id.clone(), resume, generation).await;
    if let Err(error) = &result {
        capture_start_failure(&app, &operation_id, error == START_CANCELLED);
    }
    match result {
        Err(error) if error != START_CANCELLED => {
            // Reuse a stage-specific error ID when one was already reported.
            let (existing_error_id, error_code) = {
                let state = app.state::<AppState>();
                let engine = state.engine.lock().unwrap();
                if engine.telemetry_last_error_operation_id.as_deref()
                    == Some(operation_id.as_str())
                {
                    (
                        engine.telemetry_last_error_id.clone(),
                        engine.last_error_code.clone(),
                    )
                } else {
                    (None, None)
                }
            };
            let error_id = existing_error_id.unwrap_or_else(|| {
                app.state::<AppState>().telemetry.capture_error(
                    AppError::new("engine_start_failed", "native", true, Some(error.clone())),
                    Some(&operation_id),
                    true,
                    "error",
                )
            });
            // StartGuard has cleaned up; publish failure details without reclaiming the session.
            let mut snapshot = EngineSnapshot::stopped();
            snapshot.state = "error".into();
            snapshot.message = Some(error.clone());
            snapshot.operation_id = Some(operation_id.clone());
            snapshot.error_id = Some(error_id.clone());
            snapshot.error_code = error_code;
            let last_to_run = {
                let state = app.state::<AppState>();
                let mut engine = state.engine.lock().unwrap();
                let last_to_run = !engine.live && engine.start_gen == generation;
                if last_to_run {
                    engine.snapshot = Some(snapshot.clone());
                }
                last_to_run
            };
            if last_to_run {
                emit(&app, &snapshot);
            }
            Err(format!(
                "{error}\n(error_id: {error_id}; operation_id: {operation_id})"
            ))
        }
        other => other,
    }
}

fn capture_start_failure(app: &AppHandle, operation_id: &str, cancelled: bool) {
    let (stage, error_code) = if cancelled {
        ("shutdown", "start_cancelled")
    } else {
        ("native", "engine_start_failed")
    };
    let mut properties = serde_json::Map::new();
    properties.insert("operation_id".into(), operation_id.into());
    properties.insert("stage".into(), stage.into());
    properties.insert("error_code".into(), error_code.into());
    properties.insert("cancelled".into(), cancelled.into());
    properties.insert("retryable".into(), true.into());
    let _ = app
        .state::<AppState>()
        .telemetry
        .capture("live_start_failed", properties);
}

async fn start_engine_inner(
    app: AppHandle,
    state: State<'_, AppState>,
    operation_id: String,
    resume: Option<bool>,
    my_gen: u64,
) -> Result<(), String> {
    let mut start_guard = StartGuard {
        app: &app,
        generation: my_gen,
        armed: true,
    };
    let priority = crate::job::LivePriority::hold();

    let mut config = crate::config::load(&app);
    pin_smart_choices(&mut config).await;
    // The frontend blocks going live with a destination that has nowhere to send; never start one.
    let enabled = reachable_targets(&config);
    {
        let mut eng = start_guard.engine()?;
        eng.target_platforms = enabled
            .iter()
            .map(|target| {
                (
                    target.id.clone(),
                    crate::platforms::known_destination_id(&target.platform_id).to_string(),
                )
            })
            .collect();
        eng.telemetry_encoder_kind = telemetry_encoder_kind(&config);
    }
    if enabled.is_empty() {
        return Err(Msg::EngineNoPlatformEnabled.now());
    }

    // Publish progress before blocking orphan cleanup so startup responds immediately.
    let started = now_ms();
    let mut snap = EngineSnapshot::starting(&config, started);
    snap.operation_id = Some(operation_id);
    {
        let mut eng = start_guard.engine()?;
        eng.snapshot = Some(snap.clone());
        eng.started_ms = started;
        eng.telemetry_start_requested_ms = started;
    }
    emit(&app, &snap);

    for provider in crate::platforms::account_providers() {
        provider.before_go_live(&app);
    }

    let ids = enabled
        .iter()
        .map(|target| target.id.clone())
        .collect::<Vec<_>>();
    let key_task = tauri::async_runtime::spawn_blocking(move || {
        ids.into_iter()
            .filter_map(|id| keys::get_key(&id).map(|key| (id, key)))
            .collect::<HashMap<_, _>>()
    });
    let ingest_port = u16::try_from(config.ingest.port).unwrap_or(1935);
    let mut listen_addresses = vec![("127.0.0.1", engine::MEDIAMTX_API_PORT)];
    // Listening on a LAN address would make Windows Firewall prompt for Corneta itself; MediaMTX's
    // own bind error still reports a taken LAN ingest port.
    if is_loopback_host(&config.ingest.host) {
        listen_addresses.insert(0, (config.ingest.host.as_str(), ingest_port));
    }
    let mut blocked = first_unavailable_port(&listen_addresses);
    // Stopping does not wait for the process tree, so the previous MediaMTX may still hold a port.
    for _ in 0..10 {
        if blocked.is_none() {
            break;
        }
        tokio::time::sleep(std::time::Duration::from_millis(150)).await;
        blocked = first_unavailable_port(&listen_addresses);
    }
    start_guard.still_mine()?;
    if let Some(port) = blocked {
        let message = Msg::EngineIngestPortInUse { port }.now();
        capture_engine_error(
            &app,
            "ingest_port_in_use",
            "mediamtx",
            true,
            Some(message.clone()),
        );
        mark_port_failure(&app, port);
        return Err(message);
    }
    let yml = mediamtx_config_path(&app).await;
    start_guard.still_mine()?;
    let yml = yml.inspect_err(|error| {
        capture_engine_error(
            &app,
            "mediamtx_config_path_failed",
            "config",
            true,
            Some(error.clone()),
        );
    })?;
    let written = tokio::fs::write(&yml, engine::mediamtx_config(&config)).await;
    start_guard.still_mine()?;
    written.map_err(|error| {
        capture_engine_error(
            &app,
            "mediamtx_config_write_failed",
            "config",
            true,
            Some(error.to_string()),
        );
        format!("MediaMTX config: {error}")
    })?;

    let (mut mtx_rx, mtx_child) = app
        .shell()
        .sidecar(crate::media_tools::MEDIAMTX)
        .map_err(|e| {
            // Keep raw sidecar details in logs and actionable localized errors in the UI.
            log::error!("MediaMTX sidecar unavailable: {e}");
            capture_engine_error(
                &app,
                "mediamtx_sidecar_missing",
                "mediamtx",
                false,
                Some(e.to_string()),
            );
            Msg::EngineMissingSidecar.now()
        })?
        .args([yml.to_string_lossy().to_string()])
        .spawn()
        .map_err(|e| {
            log::error!("MediaMTX failed to start: {e}");
            capture_engine_error(
                &app,
                "mediamtx_spawn_failed",
                "mediamtx",
                true,
                Some(e.to_string()),
            );
            Msg::EngineMediamtxNoStart.now()
        })?;
    crate::job::adopt_live_pid(mtx_child.pid());

    let running = Arc::new(AtomicBool::new(true));
    let has_signal = Arc::new(AtomicBool::new(false));
    let input_aac = Arc::new(AtomicBool::new(false));
    let observed_aac = input_aac.clone();
    let has_vertical_signal = Arc::new(AtomicBool::new(false));
    let prog_ready = Arc::new(AtomicBool::new(false));
    let slate_on = Arc::new(AtomicBool::new(false));
    let compositor_on = config.settings.brb_enabled;
    // Avoid probing hardware unless a compositor or automatic transcode needs it.
    let needs_hw = compositor_on
        || enabled
            .iter()
            .any(|target| may_use_gpu_encoder(&config.mode, target));
    let media_setup = tauri::async_runtime::spawn({
        let app = app.clone();
        let spec = compositor_on.then(|| engine::program_spec(&config));
        async move {
            let hw = async {
                if needs_hw {
                    detect_hw_encoder(&app).await
                } else {
                    None
                }
            };
            let prepare_slate = async {
                let spec = spec?;
                let handle = app.clone();
                let (file, view) = tauri::async_runtime::spawn_blocking(move || {
                    let file = brb_slate_file(&handle);
                    let view = crate::pause_card::prepare(&handle, file.as_deref());
                    (file, view)
                })
                .await
                .ok()?;
                let video = file.as_deref().filter(|file| brb_slate_is_video(file));
                let (slate, picture) = if let Some(path) = video {
                    let path = path.to_string_lossy().into_owned();
                    (video_slate(&app, path).await, None)
                } else {
                    let handle = app.clone();
                    tauri::async_runtime::spawn_blocking(move || {
                        let frame =
                            crate::compositor::load_slate_still(&handle, &spec, file.as_deref());
                        let slate = crate::compositor::Slate::still(&frame);
                        (slate, small_jpeg(&frame.into()))
                    })
                    .await
                    .ok()?
                };
                let view = match &slate {
                    crate::compositor::Slate::Video { shape, .. } => PauseView::Whole(*shape),
                    crate::compositor::Slate::Still(_) => view,
                };
                Some((spec, slate, view, picture))
            };
            tokio::join!(hw, prepare_slate)
        }
    });
    let (app_session, session_config) = (app.clone(), config.clone());
    let session_path = tauri::async_runtime::spawn_blocking(move || {
        session::recover_incomplete_sessions(&app_session);
        session::start_session(&app_session, &session_config)
    })
    .await
    .ok()
    .flatten();
    let pause_flags: HashMap<String, Arc<AtomicBool>> = enabled
        .iter()
        .map(|t| (t.id.clone(), Arc::new(AtomicBool::new(false))))
        .collect();
    // Terminal authentication failures stay paused until an explicit retry clears the flag.
    let parking: HashMap<String, Arc<Parking>> = enabled
        .iter()
        .map(|t| (t.id.clone(), Arc::default()))
        .collect();
    let reencode_flags: HashMap<String, Arc<AtomicBool>> = enabled
        .iter()
        .map(|t| (t.id.clone(), Arc::new(AtomicBool::new(false))))
        .collect();
    {
        let mut eng = match start_guard.engine() {
            Ok(eng) => eng,
            Err(cancelled) => {
                let _ = mtx_child.kill();
                // This session never went live, so its newly created report has no replay value.
                if let Some(p) = session_path {
                    let _ = std::fs::remove_file(p);
                }
                return Err(cancelled);
            }
        };
        chat::reset_msg_counts();
        session::set_chat_recording(config.settings.record_chat);
        eng.mediamtx = Some(mtx_child);
        snap.session_id = session_path
            .as_deref()
            .and_then(|path| path.file_stem()?.to_str())
            .map(str::to_owned);
        eng.snapshot = Some(snap.clone());
        eng.started_ms = started;
        eng.running = running.clone();
        *state.active_session.write().unwrap() = session_path.clone().map(Arc::new);
        eng.session_path = session_path;
        eng.paused = pause_flags.clone();
        eng.parking = parking.clone();
        eng.reencode = reencode_flags.clone();
    }
    emit(&app, &snap);

    let ready = wait_mediamtx_ready(
        &mut mtx_rx,
        ingest_port,
        MEDIAMTX_READY_TIMEOUT,
        mediamtx_api_answers,
    )
    .await;
    // Cancelling ends MediaMTX too, which must not read as a failure.
    start_guard.still_mine()?;
    if let Err(failure) = ready {
        log::error!("engine: {failure} before provisioning");
        let message = failure.message().now();
        capture_engine_error(
            &app,
            failure.code(),
            failure.stage(),
            true,
            Some(message.clone()),
        );
        return Err(message);
    }
    let keymap = key_task
        .await
        .map_err(|_| "Failed to read destination credentials".to_owned())?;
    start_guard.still_mine()?;

    // Provision only after local startup succeeds to avoid broadcasts orphaned by setup failure.
    let current = CurrentLive {
        app: app.clone(),
        generation: my_gen,
        running: running.clone(),
    };
    let openings: Vec<_> = broadcasts::assign(&enabled, &config.settings)
        .into_iter()
        .map(|(broadcaster, target)| {
            let has_saved_key = !target.ingest_url.is_empty() && has_key(&keymap, &target.id);
            let opening = broadcasts::open(
                current.clone(),
                broadcaster,
                config.settings.clone(),
                target.id.clone(),
                has_saved_key,
                resume,
            );
            (target.id.clone(), tauri::async_runtime::spawn(opening))
        })
        .collect();
    let mut provisioned: HashMap<String, ProvisionedIngest> = HashMap::new();
    for (target_id, opening) in openings {
        if let Ok(Opened::Broadcast(ingest)) = opening.await {
            provisioned.insert(target_id, ingest);
        }
    }

    log::info!("engine: starting MediaMTX ingest and FFmpeg fan-out");

    let app_m = app.clone();
    let yml_m = yml.clone();
    let paths_changed = Arc::new(AtomicBool::new(false));
    let paths_changed_m = paths_changed.clone();
    let (published, _) = tokio::sync::broadcast::channel(16);
    let published_m = published.clone();
    tauri::async_runtime::spawn(async move {
        // OBS reconnects to a restarted ingest server on its own, and so do the outputs, so a
        // crash mid-live costs a few seconds instead of the whole live.
        let mut budget = RestartBudget::new(MEDIAMTX_RESTARTS, MEDIAMTX_QUIET_MS);
        'supervise: loop {
            while let Some(ev) = mtx_rx.recv().await {
                match ev {
                    CommandEvent::Stdout(b) | CommandEvent::Stderr(b) => {
                        let raw = String::from_utf8_lossy(&b);
                        log_mediamtx_line(&raw);
                        if let Some(path) = mediamtx_published_path(&raw) {
                            let _ = published_m.send(path.to_owned());
                        }
                        if mediamtx_paths_changed(&raw) {
                            paths_changed_m.store(true, Ordering::Release);
                            crate::wake::notify();
                        }
                        if let Some(port) = mediamtx_port_conflict(&raw, ingest_port) {
                            set_engine_error(
                                &app_m,
                                EngineFailure::IngestPortInUse { port },
                                my_gen,
                            );
                        }
                    }
                    CommandEvent::Terminated(_) => break,
                    _ => {}
                }
            }
            // A port conflict or a stop already ended the live; there is nothing to restart.
            loop {
                if !live_is_current(&app_m, my_gen) {
                    break 'supervise;
                }
                let Some(wait_ms) = budget.next_delay(now_ms() as u64) else {
                    set_engine_error(&app_m, EngineFailure::MediamtxExited, my_gen);
                    break 'supervise;
                };
                if budget.episode_started() {
                    capture_native_error(
                        &app_m,
                        "mediamtx_died",
                        "mediamtx",
                        true,
                        Some("restarting".into()),
                    );
                }
                log::warn!("engine: MediaMTX exited mid-live; restarting in {wait_ms} ms");
                tokio::time::sleep(std::time::Duration::from_millis(wait_ms)).await;
                match restart_mediamtx(&app_m, &yml_m, my_gen) {
                    Ok(Some(events)) => {
                        mtx_rx = events;
                        log::info!("engine: MediaMTX restarted");
                        notify(
                            &app_m,
                            &Msg::NotifyIngestRestartedTitle.now(),
                            &Msg::NotifyIngestRestartedBody.now(),
                        );
                        crate::deck::notice(&app_m, crate::deck::DeckNotice::IngestRestarted);
                        continue 'supervise;
                    }
                    Ok(None) => break 'supervise,
                    Err(error) => log::warn!("engine: MediaMTX restart failed: {error}"),
                }
            }
        }
    });

    // Listening before OBS starts to stream is what tells exactly when its timestamps begin.
    let follow_scenes = Arc::new(AtomicBool::new(
        enabled.iter().any(|t| SceneSlots::of(t, None).is_some()),
    ));
    let (app_s, run_s, follow_s) = (app.clone(), running.clone(), follow_scenes.clone());
    let obs_password = config.settings.obs_password.clone();
    std::thread::spawn(move || {
        crate::scene_crops::follow_obs(&app_s, &obs_password, &run_s, &follow_s);
    });

    let run_sig = running.clone();
    let (updates, feed_changes) =
        tokio::sync::watch::channel([crate::engine_policy::Feed::default(); 2]);
    let sources = [
        crate::gpu_pipeline::SourceCache::default(),
        crate::gpu_pipeline::SourceCache::default(),
    ];
    let observed_sources = sources.clone();
    let sig = has_signal.clone();
    let v_sig = has_vertical_signal.clone();
    let prog_sig = prog_ready.clone();
    let app_sig = app.clone();
    let ingest_name = engine::ingest_path_name(&config);
    let program_name = engine::program_path_name(&config);
    let vertical_name = engine::vertical_ingest_path_name(&config);
    let reads_vertical = Arc::new(AtomicBool::new(engine::has_vertical_feed(&config)));
    let vertical_wanted = reads_vertical.clone();
    let follow_codec: Arc<Mutex<Vec<(String, String)>>> = Arc::new(Mutex::new(
        enabled
            .iter()
            .filter(|target| follows_source_codec(&config.mode, target))
            .map(|target| (target.id.clone(), target.platform_id.clone()))
            .collect(),
    ));
    let codec_followers = follow_codec.clone();
    let brb_for_codec = config.settings.brb_enabled;
    std::thread::spawn(move || {
        let _priority = priority;
        let mut flow = FlowWatch::default();
        let mut vertical_flow = FlowWatch::default();
        let mut checked_codec = false;
        while run_sig.load(Ordering::Relaxed) {
            // Cleared before reading, so a change during the request is read again right away.
            paths_changed.store(false, Ordering::Release);
            let vertical_path = vertical_wanted
                .load(Ordering::Relaxed)
                .then_some(vertical_name.as_str());
            let [input, program, vertical] =
                mediamtx_paths_full(&ingest_name, &program_name, vertical_path);
            let prog = program.ready;
            let primary = if brb_for_codec { program } else { input };
            let source_codec = primary.codec;
            let now = std::time::Instant::now();
            let live = flow.live(&input, now);
            let vertical_live = vertical_path
                .is_some()
                .then(|| vertical_flow.live(&vertical, now));
            let source_ready = if brb_for_codec { prog } else { live };
            // Before the signals below, because outputs start on them.
            for (cache, feed) in [
                source_ready.then_some((&observed_sources[0], &primary)),
                (vertical_live == Some(true)).then_some((&observed_sources[1], &vertical)),
            ]
            .into_iter()
            .flatten()
            {
                if let Some(video) = crate::gpu_pipeline::SourceVideo::from_feed(feed) {
                    cache.seed(video);
                }
            }
            if vertical_live.is_some_and(|live| v_sig.swap(live, Ordering::Relaxed) && !live) {
                observed_sources[1].invalidate();
            }
            if source_ready && !checked_codec {
                if let Some(codec) = source_codec {
                    checked_codec = true;
                    if codec != crate::platforms::VideoCodec::H264 {
                        let followers = codec_followers.lock().unwrap().clone();
                        for (tid, pid) in followers {
                            if !engine::destination_accepts_codec(&pid, codec) {
                                let _ = reencode_target(app_sig.clone(), tid);
                            }
                        }
                    }
                }
            }
            if !source_ready {
                checked_codec = false;
            }
            observed_aac.store(input.aac, Ordering::Relaxed);
            let was_live = sig.swap(live, Ordering::Release);
            if was_live != live {
                crate::wake::notify();
            }
            let was_prog = prog_sig.swap(prog, Ordering::Relaxed);
            if (if brb_for_codec { was_prog } else { was_live }) && !source_ready {
                observed_sources[0].invalidate();
            }
            updates.send_replace([primary, vertical]);
            set_ingest_live(&app_sig, live, vertical_live);
            crate::wake::wait_while(std::time::Duration::from_millis(700), || {
                run_sig.load(Ordering::Relaxed) && !paths_changed.load(Ordering::Acquire)
            });
        }
    });

    let picture_alerts = crate::black_screen::Alerts {
        black: config.settings.black_screen_alert,
        frozen: config.settings.frozen_frame_alert,
    };
    let watch_ffmpeg = (picture_alerts.any() || config.settings.silent_audio_alert)
        .then(crate::compositor::ffmpeg_path)
        .flatten();
    if let Some(ffmpeg) = watch_ffmpeg.clone().filter(|_| picture_alerts.any()) {
        let (app_b, run_b, sig_b) = (app.clone(), running.clone(), has_signal.clone());
        let url = engine::ingest_url(&config);
        std::thread::spawn(move || {
            let app_p = app_b.clone();
            crate::black_screen::run(
                &ffmpeg,
                run_b,
                sig_b,
                url,
                picture_alerts,
                move || slate_forced(&app_p),
                move |alert, on| set_watch_alert(&app_b, alert.into(), on),
            );
        });
    }
    if let Some(ffmpeg) = watch_ffmpeg.filter(|_| config.settings.silent_audio_alert) {
        let (app_s, run_s, sig_s) = (app.clone(), running.clone(), has_signal.clone());
        let url = engine::ingest_url(&config);
        std::thread::spawn(move || {
            let app_p = app_s.clone();
            crate::silence_watch::run(
                &ffmpeg,
                run_s,
                sig_s,
                url,
                move || slate_forced(&app_p),
                move |on| set_watch_alert(&app_s, WatchAlert::Silent, on),
            );
        });
    }

    // A continuous program feed keeps output connections alive while the input is replaced.
    let out_source = if compositor_on {
        engine::program_url(&config)
    } else {
        engine::ingest_url(&config)
    };
    log::info!(
        "engine: compositor={compositor_on} output-source={}",
        if compositor_on { "_program" } else { "live" }
    );

    // Record the actual output source: _program does not exist without a compositor.
    // Recording failures are best-effort and must not abort stream startup.
    if config.settings.record_video {
        let sess = {
            let eng = state.engine.lock().unwrap();
            eng.session_path.clone()
        };
        let (app, config, running, out_source) = (
            app.clone(),
            config.clone(),
            running.clone(),
            out_source.clone(),
        );
        tauri::async_runtime::spawn_blocking(move || {
            let state = app.state::<AppState>();
            if !running.load(Ordering::Relaxed) {
                return;
            }
            match (
                recorder::resolve_dir(&app, &config.settings.record_video_dir),
                sess,
            ) {
                (Some(dir), Some(sp)) => {
                    // Prune before recording to preserve headroom; unrecognized files are not ours to delete.
                    let leftover = session::prune_videos(
                        &app,
                        Some(&dir),
                        config.settings.record_video_keep_gb,
                    );
                    if leftover > 0 {
                        log::warn!(
                        "recording: unrecognized files exceed the storage limit by {leftover} bytes"
                    );
                    }
                    let free = recorder::free_bytes(&dir);
                    if free.is_some_and(|f| f < recorder::DISK_START_FLOOR) {
                        log::warn!(
                            "recording: insufficient disk space at {}; skipping recording",
                            dir.display()
                        );
                        session::record_rec_end(&sp, 1, recorder::REASON_DISK);
                        let _ = app.emit(
                            "recorder://status",
                            serde_json::json!({ "kind": "diskFull", "detail": null }),
                        );
                    } else {
                        let id = sp
                            .file_stem()
                            .and_then(|s| s.to_str())
                            .unwrap_or_default()
                            .to_string();
                        let launch = engine::RecorderLaunch {
                            source: out_source.clone(),
                            dir,
                            session_path: sp,
                            id,
                        };
                        let activity = {
                            let mut eng = state.engine.lock().unwrap();
                            if !eng.live
                                || eng.start_gen != my_gen
                                || !running.load(Ordering::Relaxed)
                            {
                                return;
                            }
                            eng.recorder_launch = Some(launch.clone());
                            eng.begin_pending_activity()
                        };
                        let (a, run) = (app.clone(), running.clone());
                        tauri::async_runtime::spawn(recorder::run(
                            a,
                            launch.source,
                            launch.dir,
                            launch.session_path,
                            launch.id,
                            run,
                            activity,
                        ));
                    }
                }
                (None, sp) => {
                    // Do not silently recreate or substitute a missing configured recording directory.
                    log::warn!("recording: directory unavailable; streaming without recording");
                    if let Some(sp) = sp {
                        session::record_rec_end(&sp, 1, recorder::REASON_NO_DIR);
                    }
                    let _ = app.emit(
                        "recorder://status",
                        serde_json::json!({ "kind": "noDir", "detail": null }),
                    );
                }
                (_, None) => {}
            }
        });
    } else {
        // The space limit also applies to a live that records nothing.
        let (app, settings) = (app.clone(), config.settings.clone());
        tauri::async_runtime::spawn_blocking(move || {
            let dir = recorder::resolve_dir(&app, &settings.record_video_dir);
            session::prune_videos(&app, dir.as_deref(), settings.record_video_keep_gb);
        });
    }
    let (hw_codec, prepared_slate) = media_setup.await.unwrap_or_default();
    // Recheck after slow provisioning and probes, before starting new supervisors.
    if let Err(cancelled) = start_guard.still_mine() {
        // A stop during provisioning ran before the broadcast existed.
        close_auto_broadcasts_later(&app, my_gen, LiveEnd::NeverAired);
        return Err(cancelled);
    }
    let follows_program = Arc::new(AtomicBool::new(
        enabled.iter().any(|t| engine::crops_main_canvas(t)),
    ));
    let mut pause_view = None;
    if compositor_on {
        let (spec, slate, view, picture) =
            prepared_slate.ok_or_else(|| "Failed to prepare the pause screen".to_owned())?;
        pause_view = Some(view);
        let force_brb = Arc::new(AtomicBool::new(false));
        let (program, shows) = std::sync::mpsc::channel();
        {
            let mut eng = state.engine.lock().unwrap();
            eng.force_brb = Some(force_brb.clone());
            eng.pause_picture = picture;
            eng.scene_crops.spliced = true;
        }
        if let crate::compositor::Slate::Video { path, .. } = &slate {
            // Going live does not wait for it.
            let (app, path) = (app.clone(), path.clone());
            tauri::async_runtime::spawn(async move {
                let picture = video_picture(&app, path).await;
                let state = app.state::<AppState>();
                let mut eng = state.engine.lock().unwrap();
                if eng.live && eng.start_gen == my_gen {
                    eng.pause_picture = picture;
                }
            });
        }
        let (app_p, run_p) = (app.clone(), running.clone());
        std::thread::spawn(move || crate::scene_crops::follow_program(&app_p, &shows, &run_p));
        let opts = crate::compositor::CompositorOpts {
            input_aac,
            source_cache: sources[0].clone(),
            spec,
            hw_codec: hw_codec.clone(),
            slate,
            force_slate: force_brb,
            config: config.clone(),
            program,
            follows_program: follows_program.clone(),
        };
        let (app_c, run_c, sig_c, slate_c) = (
            app.clone(),
            running.clone(),
            has_signal.clone(),
            slate_on.clone(),
        );
        // The splicer copies the OBS bitstream and falls back to the compositor when it cannot.
        tauri::async_runtime::spawn(async move {
            crate::splicer::run(app_c, run_c, sig_c, slate_c, opts).await;
        });
    }

    let vertical_source = engine::vertical_ingest_url(&config);
    let shared_signal = if compositor_on {
        &prog_ready
    } else {
        &has_signal
    };
    let mut conversions = config.clone();
    conversions.mode = "per-platform".into();
    for target in &mut conversions.targets {
        target.enabled &= engine::effective_action(&config.mode, target) == "copy";
    }
    let alternate = crate::renditions::plan(
        &conversions,
        &out_source,
        &vertical_source,
        hw_codec.as_deref(),
        pause_view.as_ref(),
    );
    let inputs = crate::renditions::Inputs {
        running: &running,
        signals: [shared_signal, &has_vertical_signal],
        sources: &sources,
        feeds: &feed_changes,
        published: &published,
    };
    let converted_renditions = crate::renditions::start(&app, alternate, &inputs, "switch");
    let shared_renditions = crate::renditions::start(
        &app,
        crate::renditions::plan(
            &config,
            &out_source,
            &vertical_source,
            hw_codec.as_deref(),
            pause_view.as_ref(),
        ),
        &inputs,
        "base",
    );

    let live = LiveOutputs {
        generation: my_gen,
        config: Arc::new(config.clone()),
        running: running.clone(),
        urls: [out_source, vertical_source],
        signals: [shared_signal.clone(), has_vertical_signal.clone()],
        sources,
        feeds: feed_changes,
        slate_on,
        hw_codec,
        reads_vertical,
        follow_codec,
        follow_scenes,
        follows_program,
        pause_view,
    };
    for &t in &enabled {
        let mut target = t.clone();
        let mut key = keymap.get(&t.id).cloned().unwrap_or_default();
        let ingest = provisioned.get(&t.id);
        if let Some(ingest) = ingest {
            target.ingest_url = ingest.url.clone();
            key = ingest.key.clone();
        }
        supervise(
            &app,
            &live,
            Destination {
                target,
                key,
                provisioned: ingest.is_some(),
                flags: OutputFlags {
                    paused: pause_flags.get(&t.id).cloned().unwrap_or_default(),
                    parking: parking.get(&t.id).cloned().unwrap_or_default(),
                    reencode: reencode_flags.get(&t.id).cloned().unwrap_or_default(),
                },
                rendition: shared_renditions.get(&t.id).cloned(),
                converted: converted_renditions.get(&t.id).cloned(),
            },
        );
    }
    {
        let mut eng = state.engine.lock().unwrap();
        if is_current_live(eng.live, eng.start_gen, my_gen) {
            eng.outputs = Some(live);
        }
    }

    let app_u = app.clone();
    let run_u = running.clone();
    std::thread::spawn(move || {
        let mut sampler = crate::resources::ResourceSampler::new();
        // Disable the NVIDIA utility fallback for this session after a failed sample.
        let mut fallback_gpu_ok = !cfg!(target_os = "macos");
        let mut fallback_gpu = None;
        let mut fallback_sampled_at: Option<std::time::Instant> = None;
        while run_u.load(Ordering::Relaxed) {
            std::thread::sleep(sysinfo::MINIMUM_CPU_UPDATE_INTERVAL);
            let mut usage = sampler.sample();
            // An AMD processor with graphics must not hide the NVIDIA card that runs the game.
            if fallback_gpu_ok && (usage.gpu.is_none() || cfg!(target_os = "linux")) {
                if fallback_sampled_at
                    .is_none_or(|last| last.elapsed() >= std::time::Duration::from_secs(10))
                {
                    fallback_gpu = read_gpu(&run_u);
                    fallback_sampled_at = Some(std::time::Instant::now());
                    if fallback_gpu.is_none() {
                        fallback_gpu_ok = false;
                    }
                }
                usage.gpu = usage
                    .gpu
                    .into_iter()
                    .chain(fallback_gpu)
                    .max_by(f64::total_cmp);
            }
            update_usage(&app_u, usage);
            crate::wake::wait(&run_u, std::time::Duration::from_secs(2));
        }
    });

    let app_o = app.clone();
    let run_o = running.clone();
    let configured = config.settings.obs_password.clone();
    std::thread::spawn(move || {
        let mut attempts = crate::obs::StatsAttempts::default();
        while run_o.load(Ordering::Relaxed) {
            let (port, obs_pw) = crate::obs_env::connection(&configured);
            attempts.log(crate::obs::poll_stats(
                OBS_WS_HOST,
                port,
                &obs_pw,
                &run_o,
                |stats| update_obs_stats(&app_o, stats),
                super::obs::remember_game,
            ));
            crate::wake::wait(&run_o, std::time::Duration::from_secs(5));
        }
    });

    let platform_checks = platform_check_plan(&enabled, &keymap, &provisioned);
    if !platform_checks.is_empty() {
        spawn_platform_checks(app.clone(), my_gen, running.clone(), platform_checks);
    }

    start_guard.armed = false;
    Ok(())
}

/// Set from outside while a destination is live; its supervisor reacts.
#[derive(Clone, Default)]
struct OutputFlags {
    paused: Arc<AtomicBool>,
    parking: Arc<Parking>,
    reencode: Arc<AtomicBool>,
}

struct Destination {
    target: Target,
    key: String,
    /// Broadcast credentials override the vault and must survive retries.
    provisioned: bool,
    flags: OutputFlags,
    /// Encoders shared with destinations that want the same video, now and after a re-encode.
    rendition: Option<Rendition>,
    converted: Option<Rendition>,
}

/// Keeps one destination connected until the live ends.
fn supervise(app: &AppHandle, live: &LiveOutputs, destination: Destination) {
    let Destination {
        mut target,
        mut key,
        provisioned: mut has_provisioned,
        flags:
            OutputFlags {
                paused: pause_flag,
                parking,
                reencode: reencode_flag,
            },
        rendition,
        converted,
    } = destination;
    let my_gen = live.generation;
    let cfg = live.config.clone();
    let auto_bitrate = cfg.settings.auto_bitrate;
    let is_transcode = engine::effective_action(&cfg.mode, &target) == "transcode";
    let base_kbps = engine::effective_preset(&target).video_bitrate_kbps;
    let floor_kbps = ((base_kbps as f64 * 0.4) as u32).max(800);
    let target_id = target.id.clone();
    let target_name = target.name.clone();
    let app_t = app.clone();
    let run_flag = live.running.clone();
    let current = CurrentLive {
        app: app.clone(),
        generation: my_gen,
        running: live.running.clone(),
    };
    let is_vertical_feed = target.encoding.source_feed == InputFeed::Vertical;
    // Dedicated vertical feeds monitor `{key}_vertical` independently so primary destinations stay unaffected.
    let input = usize::from(is_vertical_feed);
    let signal = live.signals[input].clone();
    let out_source = live.urls[input].clone();
    let source_cache = live.sources[input].clone();
    let mut changes = live.feeds.clone();
    let brb_flag = live.slate_on.clone();
    let pause_view = live.pause_view.clone();
    let auto_codec = live.hw_codec.clone();
    // A mid-live re-encode follows the destination's preset, as per-platform mode would.
    let mut reencode_cfg = (*cfg).clone();
    reencode_cfg.mode = "per-platform".into();
    tauri::async_runtime::spawn(async move {
        // Preserve bitrate adaptation across FFmpeg restarts.
        let mut abr = engine::AutoBitrate::new(base_kbps, floor_kbps);
        // Notify once per degradation episode, not once per bitrate step.
        let mut drop_notified = false;
        let mut gpu_pipeline = crate::gpu_pipeline::enabled();
        // The start probes GPU encoders only when something encodes; a re-encode probes then.
        let mut auto_codec = auto_codec;
        let mut probed = auto_codec.is_some();
        // After a GPU encoder fails, this destination stays on x264 until the live ends.
        let mut software_encoder = false;
        let mut software_target = target.clone();
        software_target.encoding.encoder = "software".into();
        while run_flag.load(Ordering::Relaxed) {
            if pause_flag.load(Ordering::Relaxed) {
                set_target_state(&app_t, &target_id, "paused");
                if !supervisor_wait(&run_flag, std::time::Duration::from_millis(300)).await {
                    break;
                }
                continue;
            }

            // Keep terminal errors stable until explicit retry, including after pause/resume.
            if parking.is_parked() {
                reaffirm_auth_error(&app_t, &target_id);
                if !supervisor_wait(&run_flag, std::time::Duration::from_millis(300)).await {
                    break;
                }
                continue;
            }
            if parking.take_retry() {
                if let Some(next) = broadcasts::reopen(current.clone(), &target_id).await {
                    target.ingest_url = next.url;
                    software_target.ingest_url.clone_from(&target.ingest_url);
                    key = next.key;
                    has_provisioned = next.provisioned;
                } else if !has_provisioned {
                    // A retry may follow a credential edit made while the stream stayed live.
                    let tid = target_id.clone();
                    if let Ok(Some(k)) =
                        tauri::async_runtime::spawn_blocking(move || keys::get_key(&tid)).await
                    {
                        key = k;
                    }
                }
                continue;
            }

            if !signal.load(Ordering::Relaxed) {
                set_target_waiting(&app_t, &target_id);
                if changes.changed().await.is_err() {
                    break;
                }
                continue;
            }

            let reencoding = !is_transcode && reencode_flag.load(Ordering::Relaxed);
            let shared = (if reencoding { &converted } else { &rendition })
                .as_ref()
                .filter(|rendition| {
                    abr.current() == base_kbps && !rendition.failed.load(Ordering::Relaxed)
                });
            let _lease = shared.map(|rendition| rendition.acquire());
            if let Some(rendition) = shared {
                let transition = rendition.changed.notified();
                if rendition.failed.load(Ordering::Acquire) {
                    continue;
                }
                if !rendition.ready.load(Ordering::Acquire) {
                    tokio::select! {
                        _ = transition=>{},
                        _ = changes.changed()=>{},
                    }
                    continue;
                }
            }
            if reencoding && !probed && shared.is_none() {
                probed = true;
                auto_codec = detect_hw_encoder(&app_t).await;
            }
            let transcoding = is_transcode || reencoding;
            let feed = changes.borrow()[input];
            let pause = pause_view.as_ref().map(PauseView::usable);
            let mut args = if let Some(shared) = shared {
                let codec = if transcoding {
                    Some(crate::platforms::VideoCodec::H264)
                } else {
                    feed.codec
                };
                engine::ffmpeg_args_for_relay(&target, &key, &shared.url, codec)
            } else if !transcoding && !cfg.settings.loudness_normalize && feed.aac {
                engine::ffmpeg_args_for_relay(&target, &key, &out_source, feed.codec)
            } else {
                engine::ffmpeg_args_for_target(
                    if reencoding { &reencode_cfg } else { &cfg },
                    if software_encoder {
                        &software_target
                    } else {
                        &target
                    },
                    &key,
                    Some(abr.current()),
                    &out_source,
                    auto_codec.as_deref(),
                    pause,
                )
            };
            let accelerated = if gpu_pipeline {
                crate::gpu_pipeline::candidate_for_live(&source_cache, &app_t, &args, &run_flag)
                    .await
            } else {
                None
            };
            if !run_flag.load(Ordering::Relaxed) {
                break;
            }
            if pause_flag.load(Ordering::Relaxed) || !signal.load(Ordering::Relaxed) {
                continue;
            }
            let used_gpu_pipeline = accelerated.is_some();
            if let Some(accelerated) = accelerated {
                args = accelerated;
            }
            engine::shorten_conversion_probe(&mut args, feed.codec);
            // A shared encoder changes crops for the destinations that only relay it.
            let scenes = (transcoding && shared.is_none())
                .then(|| SceneSlots::of(&target, pause))
                .flatten()
                .map(|scenes| {
                    let state = app_t.state::<AppState>();
                    let slot = state.engine.lock().unwrap().scene_crops.slot(&scenes);
                    engine::accept_scene_changes(&mut args, slot);
                    (scenes, slot)
                });
            let mut scene_log = scenes.is_some().then(EncoderLog::default);
            // A failing GPU pipeline is retried without it first; only plain GPU encoding
            // failures move the destination to x264.
            let hardware_codec = video_codec(&args)
                .filter(|codec| !used_gpu_pipeline && is_hardware_video_codec(codec))
                .map(str::to_owned);
            let spawned = app_t
                .shell()
                .sidecar(crate::media_tools::FFMPEG)
                .and_then(|c| c.args(args).spawn());
            let (mut rx, child) = match spawned {
                Ok(v) => v,
                Err(e) => {
                    log::error!("FFmpeg sidecar unavailable: {e}");
                    set_engine_error(&app_t, EngineFailure::FfmpegUnavailable, my_gen);
                    break;
                }
            };
            crate::job::adopt_live_pid(child.pid());
            {
                let st = app_t.state::<AppState>();
                let mut eng = st.engine.lock().unwrap();
                eng.ffmpegs.insert(target_id.clone(), child);
                if let Some((scenes, slot)) = scenes {
                    eng.scene_crops.add(target_id.clone(), scenes, slot);
                }
            }
            // Stop can drain the map before this insert; its flag is written under the same lock.
            // Kill any late child rather than allowing it to transmit after shutdown.
            if !run_flag.load(Ordering::Relaxed) {
                let leftover = {
                    let st = app_t.state::<AppState>();
                    let removed = st.engine.lock().unwrap().ffmpegs.remove(&target_id);
                    removed
                };
                if let Some(c) = leftover {
                    kill_sidecar(c);
                }
                break;
            }
            abr.on_reconnect();
            let mut rebitrate = false;
            let mut signal_lost = false;
            let mut paused_kill = false;
            let mut parked = false;
            let mut stalled = false;
            let mut encoder_failed = false;
            let mut reencode_restart = false;
            let mut progress = ProgressWatch::new(now_ms() as u64);
            let connected = std::time::Instant::now();
            let mut recent_speed = crate::engine_policy::SpeedWindow::default();
            // Release the output promptly if its input stalls or it is paused.
            let mut watchdog = tokio::time::interval(std::time::Duration::from_millis(250));
            watchdog.tick().await; // Skip the interval's immediate first tick.
            loop {
                tokio::select! {
                    ev = rx.recv() => {
                        let Some(ev) = ev else { break };
                        match ev {
                            CommandEvent::Stdout(b) | CommandEvent::Stderr(b) => {
                                let mut line = String::from_utf8_lossy(&b);
                                match scene_log.as_mut().map(|log| log.read(&line, std::time::Instant::now())) {
                                    None => {}
                                    Some(EncoderLine::Show(shown)) => line = shown.into(),
                                    Some(EncoderLine::Skip) => continue,
                                    Some(EncoderLine::Start(ms)) => {
                                        crate::scene_crops::encoder_started(&app_t, &target_id, ms);
                                        continue;
                                    }
                                    Some(EncoderLine::Rebuilt) => {
                                        crate::scene_crops::encoder_rebuilt(&app_t, &target_id);
                                        continue;
                                    }
                                }
                                let kind = classify_target_line(&line);
                                let mut windowed = None;
                                if let TargetLine::Stats{written_kb,media_secs,..} = &kind {
                                    progress.on_stats(*written_kb, now_ms() as u64);
                                    if auto_bitrate && transcoding {
                                        windowed = recent_speed.on_stats(*media_secs,connected.elapsed().as_millis() as u64);
                                    }
                                } else {
                                    if let Some(diagnostic) = safe_ffmpeg_diagnostic(&line,&key) { log::warn!("target FFmpeg: {diagnostic}"); }
                                    if let Some(codec) = hardware_codec.as_deref() {
                                        encoder_failed |= hardware_encoder_failed(&line.to_lowercase(),codec);
                                    }
                                }
                                // The pause screen only covers the main program.
                                let on_break = brb_flag.load(Ordering::Relaxed) && !is_vertical_feed;
                                update_target_metrics(&app_t,&target_id,kind,signal.load(Ordering::Relaxed),on_break);
                                if let Some(speed) = windowed {
                                        match abr.on_speed(speed) {
                                            engine::BitrateAction::Down(kbps) => {
                                                log::info!("auto-bitrate: reducing target to {kbps} kbps");
                                                if !drop_notified {
                                                    drop_notified = true;
                                                    notify(
                                                        &app_t,
                                                        &Msg::NotifyBitrateDownTitle.now(),
                                                        &Msg::NotifyBitrateDownBody { target_name: &target_name }.now(),
                                                    );
                                                }
                                                rebitrate = true;
                                                break;
                                            }
                                            engine::BitrateAction::Up(kbps) => {
                                                log::info!("auto-bitrate: increasing target to {kbps} kbps");
                                                if kbps >= base_kbps && drop_notified {
                                                    drop_notified = false;
                                                    notify(
                                                        &app_t,
                                                        &Msg::NotifyBitrateUpTitle.now(),
                                                        &Msg::NotifyBitrateUpBody { target_name: &target_name }.now(),
                                                    );
                                                }
                                                rebitrate = true;
                                                break;
                                            }
                                            engine::BitrateAction::Hold => {}
                                        }
                                }
                            }
                            CommandEvent::Terminated(_) => break,
                            _ => {}
                        }
                    }
                    _ = watchdog.tick() => {
                        // Pause may arrive between spawn and insertion, before set_target_paused sees the handle.
                        if pause_flag.load(Ordering::Relaxed) {
                            paused_kill = true;
                            break;
                        }
                        // The platform may end the broadcast without closing the connection.
                        if parking.must_stop() {
                            parked = true;
                            break;
                        }
                        if !signal.load(Ordering::Relaxed) {
                            signal_lost = true;
                            break;
                        }
                        if shared.is_some_and(|rendition| !rendition.ready.load(Ordering::Relaxed)) {
                            signal_lost = true;
                            break;
                        }
                        if progress.stalled(now_ms() as u64) {
                            stalled = true;
                            break;
                        }
                        if !reencoding && !is_transcode && reencode_flag.load(Ordering::Relaxed) {
                            reencode_restart = true;
                            break;
                        }
                    }
                }
            }
            let leftover = {
                let st = app_t.state::<AppState>();
                let mut eng = st.engine.lock().unwrap();
                eng.scene_crops.remove(&target_id);
                eng.ffmpegs.remove(&target_id)
            };
            let killed =
                rebitrate || signal_lost || paused_kill || parked || stalled || reencode_restart;
            if killed {
                if let Some(c) = leftover {
                    kill_sidecar(c);
                }
            }
            if !run_flag.load(Ordering::Relaxed) {
                break;
            }
            let unexpected_exit =
                !rebitrate && !signal_lost && !paused_kill && !parked && !reencode_restart;
            let mut gpu_fallback_retry = false;
            if used_gpu_pipeline && unexpected_exit && !progress.healthy_run() {
                gpu_pipeline = false;
                if !progress.wrote_any() && !stalled && !parking.must_stop() {
                    log::info!(
                        "target GPU pipeline exited before output; retrying on standard decode"
                    );
                    gpu_fallback_retry = true;
                }
            }
            if encoder_failed && !killed && !software_encoder {
                software_encoder = true;
                log::warn!("target GPU encoder failed; this destination moves to x264");
                capture_native_error(&app_t, "target_encoder_fallback", "encoder", true, None);
                notify(
                    &app_t,
                    &Msg::NotifyEncoderFallbackTitle.now(),
                    &Msg::NotifyEncoderFallbackBody {
                        target_name: &target_name,
                    }
                    .now(),
                );
            }
            if pause_flag.load(Ordering::Relaxed) {
                continue;
            }
            // Bitrate, encoder and re-encode changes do not need the network-reconnect backoff.
            if rebitrate
                || reencode_restart
                || gpu_fallback_retry
                || (encoder_failed && software_encoder && !stalled)
            {
                continue;
            }
            if stalled {
                log::warn!("target FFmpeg is not writing; reconnecting");
                capture_native_error(&app_t, "target_output_stalled", "target", true, None);
            }
            if !signal.load(Ordering::Relaxed) {
                continue;
            }
            // Terminal errors remain parked instead of becoming reconnect notifications.
            if parking.must_stop() {
                continue;
            }
            log::warn!("target FFmpeg exited; reconnecting in 2s");
            set_target_reconnecting(&app_t, &target_id);
            if !supervisor_wait(&run_flag, std::time::Duration::from_secs(2)).await {
                break;
            }
        }
    });
}

// Blocking process cleanup stays off the event loop; the stopped state is published first.
#[tauri::command]
pub async fn stop_engine(app: AppHandle, operation_id: Option<String>) -> Result<(), String> {
    if operation_id
        .as_deref()
        .is_some_and(|value| uuid::Uuid::parse_str(value).is_err())
    {
        return Err("invalid operationId".into());
    }
    let (generation, activity) = {
        let state = app.state::<AppState>();
        let mut engine = state.engine.lock().unwrap();
        if !accept_stop(&mut engine, operation_id.as_deref()) {
            log::info!("engine: ignoring a stop for a live that is not the one running");
            return Ok(());
        }
        (engine.start_gen, engine.begin_pending_activity())
    };
    let app2 = app.clone();
    let was_live = tauri::async_runtime::spawn_blocking(move || {
        stop_engine_internal(&app2, Which::Generation(generation), None, "user")
    })
    .await
    .map_err(|e| e.to_string())?;
    let end = if was_live {
        LiveEnd::Finished
    } else {
        LiveEnd::NeverAired
    };
    // Platform autostop is disabled for reconnects; failed cleanup stays recoverable.
    let app3 = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let _activity = activity;
        close_or_notify(&app3, generation, end);
    });
    Ok(())
}

/// Sends the running live to one more destination. The others keep their connections.
#[tauri::command]
pub async fn join_target(app: AppHandle, target_id: String) -> Result<(), String> {
    let saved = crate::config::load(&app);
    let mut target = saved
        .targets
        .iter()
        .find(|target| target.id == target_id)
        .cloned()
        .ok_or_else(|| Msg::TargetNotFound.now())?;
    target.enabled = true;
    let broadcaster = broadcasts::broadcaster_of(&target, &saved.settings);
    let mut live = {
        let state = app.state::<AppState>();
        let eng = state.engine.lock().unwrap();
        if !eng.live {
            return Err(Msg::BrbStreamNotLive.now());
        }
        eng.outputs
            .clone()
            .ok_or_else(|| Msg::TargetJoinTooEarly.now())?
    };
    let mode = live.config.mode.clone();
    let mut alone = (*live.config).clone();
    alone.targets = vec![target];
    pin_smart_choices(&mut alone).await;
    let mut target = alone.targets.remove(0);
    if live.hw_codec.is_none() && may_use_gpu_encoder(&mode, &target) {
        live.hw_codec = detect_hw_encoder(&app).await;
    }
    let id = target_id.clone();
    let mut key = tauri::async_runtime::spawn_blocking(move || keys::get_key(&id))
        .await
        .map_err(|e| e.to_string())?
        .unwrap_or_default();

    let flags = OutputFlags::default();
    let (snapshot, config, session_path, broadcaster) = {
        let state = app.state::<AppState>();
        let mut guard = state.engine.lock().unwrap();
        let eng = &mut *guard;
        let (true, Some(outputs), Some(snapshot)) = (
            is_current_live(eng.live, eng.start_gen, live.generation),
            eng.outputs.as_mut(),
            eng.snapshot.as_mut(),
        ) else {
            return Err(Msg::BrbStreamNotLive.now());
        };
        if snapshot.targets.contains_key(&target_id) {
            return Ok(());
        }
        let broadcaster = broadcasts::for_joining(snapshot, &target, &key, broadcaster)?;
        let config = Arc::make_mut(&mut outputs.config);
        config.targets.retain(|other| other.id != target_id);
        config.targets.push(target.clone());
        snapshot.take_in(&mode, &target);
        eng.paused.insert(target_id.clone(), flags.paused.clone());
        eng.parking.insert(target_id.clone(), flags.parking.clone());
        eng.reencode
            .insert(target_id.clone(), flags.reencode.clone());
        eng.target_platforms.insert(
            target_id.clone(),
            crate::platforms::known_destination_id(&target.platform_id).to_string(),
        );
        (
            snapshot.clone(),
            outputs.config.clone(),
            eng.session_path.clone(),
            broadcaster,
        )
    };
    log::info!("engine: one more destination joins the live");
    emit(&app, &snapshot);
    if let Some(path) = session_path {
        session::record_platforms(&path, &config);
    }

    let mut provisioned = HashMap::new();
    if let Some(broadcaster) = broadcaster {
        let current = CurrentLive {
            app: app.clone(),
            generation: live.generation,
            running: live.running.clone(),
        };
        let has_saved_key = !target.ingest_url.is_empty() && !key.trim().is_empty();
        let settings = saved.settings.clone();
        let id = target_id.clone();
        let opened =
            broadcasts::open(current, broadcaster, settings, id, has_saved_key, None).await;
        if !live_is_current(&app, live.generation) {
            // A stop during provisioning ran before the broadcast existed.
            close_auto_broadcasts_later(&app, live.generation, LiveEnd::NeverAired);
            return Ok(());
        }
        if let Opened::Broadcast(ingest) = opened {
            target.ingest_url = ingest.url.clone();
            key = ingest.key.clone();
            provisioned.insert(target_id.clone(), ingest);
        }
    }

    if target.encoding.source_feed == InputFeed::Vertical {
        live.reads_vertical.store(true, Ordering::Relaxed);
        crate::wake::notify();
    }
    if SceneSlots::of(&target, None).is_some() {
        live.follow_scenes.store(true, Ordering::Relaxed);
        crate::wake::notify();
    }
    if engine::crops_main_canvas(&target) {
        live.follows_program.store(true, Ordering::Relaxed);
    }
    if follows_source_codec(&mode, &target) {
        live.follow_codec
            .lock()
            .unwrap()
            .push((target_id.clone(), target.platform_id.clone()));
        let codec = live.feeds.borrow()[0].codec;
        if codec.is_some_and(|codec| !engine::destination_accepts_codec(&target.platform_id, codec))
        {
            let _ = reencode_target(app.clone(), target_id.clone());
        }
    }
    let everyone: Vec<&Target> = config.targets.iter().filter(|t| t.enabled).collect();
    let keys = HashMap::from([(target_id.clone(), key.clone())]);
    let mut checks = platform_check_plan(&everyone, &keys, &provisioned);
    checks.retain(|check| check.target_id == target_id);
    supervise(
        &app,
        &live,
        Destination {
            target,
            key,
            provisioned: !provisioned.is_empty(),
            flags,
            rendition: None,
            converted: None,
        },
    );
    if !checks.is_empty() {
        spawn_platform_checks(app.clone(), live.generation, live.running.clone(), checks);
    }
    Ok(())
}

// Emit the pause state before blocking process cleanup.
#[tauri::command]
pub async fn set_target_paused(
    app: AppHandle,
    target_id: String,
    paused: bool,
) -> Result<(), String> {
    // Publish the flag and remove its child under one lock; release it before awaiting cleanup.
    let child = {
        let state = app.state::<AppState>();
        let mut eng = state.engine.lock().unwrap();
        match eng.paused.get(&target_id) {
            Some(flag) => flag.store(paused, Ordering::Relaxed),
            None => return Err(Msg::TargetNotLive.now()),
        }
        if paused {
            eng.ffmpegs.remove(&target_id)
        } else {
            None
        }
    };

    let out = {
        let state = app.state::<AppState>();
        let mut eng = state.engine.lock().unwrap();
        eng.snapshot.as_mut().map(|snap| {
            if let Some(st) = snap.targets.get_mut(&target_id) {
                st.state = if paused { "paused" } else { "connecting" }.into();
                st.message = None;
            }
            snap.clone()
        })
    };
    if let Some(out) = out {
        emit(&app, &out);
    }

    if let Some(child) = child {
        tauri::async_runtime::spawn_blocking(move || {
            kill_sidecar(child);
        })
        .await
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// The supervisor reloads credentials after an explicit retry of a terminal failure.
#[tauri::command]
pub fn retry_target(app: AppHandle, target_id: String) -> Result<(), String> {
    let state = app.state::<AppState>();
    let mut eng = state.engine.lock().unwrap();
    eng.parking
        .get(&target_id)
        .ok_or_else(|| Msg::TargetNotInThisStream.now())?
        .ask_retry();
    let out = eng.snapshot.as_mut().map(|snap| {
        if let Some(st) = snap.targets.get_mut(&target_id) {
            st.state = "connecting".into();
            st.message = None;
        }
        snap.clone()
    });
    drop(eng);
    if let Some(out) = out {
        emit(&app, &out);
    }
    Ok(())
}

/// Re-encodes a destination that receives OBS's signal as-is, until the live ends, so its
/// keyframes, bitrate and frame rate follow its preset. OBS's encoder settings are out of
/// obs-websocket's reach, so this is the fix Corneta can apply mid-live.
#[tauri::command]
pub fn reencode_target(app: AppHandle, target_id: String) -> Result<(), String> {
    let state = app.state::<AppState>();
    let mut eng = state.engine.lock().unwrap();
    let Some(flag) = eng.reencode.get(&target_id).cloned() else {
        return Err(Msg::TargetNotInThisStream.now());
    };
    let out = eng.snapshot.as_mut().and_then(|snap| {
        let st = snap.targets.get_mut(&target_id)?;
        if st.action == "transcode" {
            return None;
        }
        flag.store(true, Ordering::Relaxed);
        st.action = "transcode".into();
        st.reencoded = true;
        // The platform's verdict described the copied signal; the next check describes this one.
        st.platform = None;
        Some(snap.clone())
    });
    drop(eng);
    if let Some(out) = out {
        log::info!("engine: re-encoding a destination until the live ends");
        emit(&app, &out);
    }
    Ok(())
}

/// Manual BRB requires a compositor, which runs only when BRB was enabled at start.
#[tauri::command]
pub fn set_force_brb(app: AppHandle, on: bool) -> Result<(), String> {
    let state = app.state::<AppState>();
    let mut eng = state.engine.lock().unwrap();
    if !eng.live {
        return Err(Msg::BrbStreamNotLive.now());
    }
    let Some(flag) = &eng.force_brb else {
        return Err(Msg::BrbNotArmed.now());
    };
    flag.store(on, Ordering::Relaxed);
    let out = eng.snapshot.as_mut().map(|snap| {
        snap.force_brb(on, now_ms());
        snap.clone()
    });
    drop(eng);
    if let Some(out) = out {
        emit(&app, &out);
    }
    Ok(())
}

pub(crate) fn kill_engine_for_shutdown(app: &AppHandle) -> bool {
    stop_engine_internal(app, Which::Any, None, "app_exit")
}

/// Tells whether the live was on the air.
// First shutdown wins; duplicate errors must not replace the terminal snapshot or kill twice.
fn stop_engine_internal(
    app: &AppHandle,
    which: Which<'_>,
    error: Option<String>,
    reason: &str,
) -> bool {
    let state = app.state::<AppState>();
    let (children, session_path, out, telemetry_end, target_transitions, _cleanup_activity) = {
        let mut eng = state.engine.lock().unwrap();
        // Checked where `live` is cleared, so nothing that starts meanwhile is ended instead.
        if !which.runs(&eng) {
            return false;
        }
        let cleanup_activity = eng.begin_pending_activity();
        eng.live = false;
        log::info!(
            "engine: stopping{}",
            if error.is_some() { " (error)" } else { "" }
        );
        // Signal stop before draining under the insertion lock so late children can detect shutdown.
        crate::wake::stop(&eng.running);
        let was_live = eng
            .snapshot
            .as_ref()
            .is_some_and(|snapshot| snapshot.state == "live");
        if was_live {
            super::dropped::went_off_air(eng.target_platforms.values());
        }
        let operation_id = eng.operation_id.clone();
        let last_error_id = eng.telemetry_last_error_id.clone();
        let last_error_code = eng.last_error_code.clone();
        let duration = now_ms().saturating_sub(eng.started_ms);
        let reconnect_count = eng.telemetry_reconnect_count;
        let target_transitions: Vec<_> = eng
            .snapshot
            .as_ref()
            .map(|snapshot| {
                snapshot
                    .targets
                    .iter()
                    .filter_map(|(target_id, target)| {
                        eng.target_platforms
                            .get(target_id)
                            .cloned()
                            .map(|platform| (platform, target.state.clone()))
                    })
                    .collect()
            })
            .unwrap_or_default();
        let mut out = match &error {
            Some(msg) => {
                let mut s = EngineSnapshot::stopped();
                s.state = "error".into();
                s.message = Some(msg.clone());
                s.error_id = last_error_id;
                s.error_code = last_error_code;
                s.dropped = was_live;
                s
            }
            None => EngineSnapshot::stopped(),
        };
        out.operation_id = operation_id.clone();
        eng.snapshot = Some(out.clone());
        eng.paused.clear();
        eng.parking.clear();
        eng.reencode.clear();
        eng.outputs = None;
        eng.scene_crops = Default::default();
        eng.force_brb = None;
        eng.pause_picture = None;
        eng.target_platforms.clear();
        eng.operation_id = None;
        *state.active_session.write().unwrap() = None;
        let session_path = eng.session_path.take();
        // Let FFmpeg flush the recording trailer; failed stdin writes fall back to forced cleanup.
        let recorder_stopping_gracefully = eng
            .ffmpegs
            .get_mut(recorder::RECORDER_KEY)
            .is_some_and(|child| child.write(b"q\n").is_ok());
        let recorder_child = recorder_stopping_gracefully
            .then(|| eng.ffmpegs.remove(recorder::RECORDER_KEY))
            .flatten();
        let mut children: Vec<tauri_plugin_shell::process::CommandChild> =
            eng.ffmpegs.drain().map(|(_, child)| child).collect();
        if let Some(child) = recorder_child {
            // The recorder supervisor owns termination and remux without blocking the stop command.
            eng.ffmpegs.insert(recorder::RECORDER_KEY.into(), child);
        }
        if let Some(m) = eng.mediamtx.take() {
            children.push(m);
        }
        (
            children,
            session_path,
            out,
            (was_live, operation_id, duration, reconnect_count),
            target_transitions,
            cleanup_activity,
        )
    };
    // Publish the terminal state before slow process-tree cleanup.
    emit(app, &out);

    let (was_live, operation_id, duration_ms, reconnect_count) = telemetry_end;
    for (platform, previous) in target_transitions {
        state.telemetry.capture_target_transition(
            operation_id.as_deref(),
            &platform,
            &previous,
            "stopped",
            None,
        );
    }
    if was_live {
        if let Some(operation_id) = operation_id {
            let mut properties = serde_json::Map::new();
            properties.insert(
                "operation_id".into(),
                serde_json::Value::String(operation_id),
            );
            properties.insert(
                "reason".into(),
                serde_json::Value::String(
                    if error.is_some() {
                        "engine_error"
                    } else {
                        reason
                    }
                    .into(),
                ),
            );
            properties.insert(
                "duration_bucket".into(),
                serde_json::Value::String(
                    telemetry::duration_bucket(std::time::Duration::from_millis(
                        duration_ms.min(u64::MAX as u128) as u64,
                    ))
                    .into(),
                ),
            );
            properties.insert(
                "reconnect_count_bucket".into(),
                serde_json::Value::String(telemetry::reconnect_bucket(reconnect_count).into()),
            );
            let _ = state.telemetry.capture("live_ended", properties);
        }
    }

    for child in children {
        kill_sidecar(child);
    }
    session::set_chat_recording(false);
    if let Some(path) = session_path {
        session::end_session(&path);
        if reason != "app_exit" {
            session::summarize_later(app.clone(), path);
        }
    }
    was_live
}

#[cfg(test)]
mod supervisor_wait_tests {
    use super::supervisor_wait;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::time::Duration;

    #[tokio::test]
    async fn stopped_supervisors_do_not_resume_retry_work() {
        let running = AtomicBool::new(false);
        assert!(!supervisor_wait(&running, Duration::from_secs(60)).await);
        running.store(true, Ordering::Relaxed);
        let (resumed, ()) =
            tokio::join!(supervisor_wait(&running, Duration::from_millis(5)), async {
                tokio::task::yield_now().await;
                running.store(false, Ordering::Relaxed);
            });
        assert!(!resumed);
    }

    #[tokio::test]
    async fn independent_timers_keep_runtime_free_and_allow_retry() {
        let running = AtomicBool::new(true);
        let retry = AtomicBool::new(false);
        let (first, second, ()) = tokio::join!(
            supervisor_wait(&running, Duration::from_millis(2)),
            supervisor_wait(&running, Duration::from_millis(2)),
            async {
                tokio::task::yield_now().await;
                retry.store(true, Ordering::Relaxed);
            }
        );
        assert!(first && second && retry.load(Ordering::Relaxed));
    }
}

#[cfg(test)]
mod owner_tests {
    use super::{accept_stop, claim, Which, CANCELLED_STARTS, START_CANCELLED};
    use crate::engine::EngineRuntime;
    use crate::i18n::Msg;

    #[test]
    fn a_start_that_arrives_after_its_own_cancel_never_goes_live() {
        let mut engine = EngineRuntime::default();
        assert!(accept_stop(&mut engine, Some("first")));
        assert_eq!(claim(&mut engine, "first"), Err(START_CANCELLED.into()));
        assert!(!engine.live);

        // Only that one was cancelled.
        assert!(claim(&mut engine, "second").is_ok());
        assert!(engine.live);
        // A stop during the live ends it, and says nothing about the next start.
        assert!(accept_stop(&mut engine, Some("second")));
        engine.live = false;
        assert_eq!(engine.cancelled_starts, ["first"]);
        assert!(claim(&mut engine, "third").is_ok());
    }

    #[test]
    fn every_cancel_that_overtook_its_start_is_remembered() {
        let mut engine = EngineRuntime::default();
        for id in ["first", "second"] {
            assert!(accept_stop(&mut engine, Some(id)));
        }
        for id in ["first", "second"] {
            assert_eq!(claim(&mut engine, id), Err(START_CANCELLED.into()));
        }
        // The list never grows without end, and only the oldest are forgotten.
        for i in 0..CANCELLED_STARTS {
            accept_stop(&mut engine, Some(&i.to_string()));
        }
        assert_eq!(engine.cancelled_starts.len(), CANCELLED_STARTS);
        assert_eq!(claim(&mut engine, "0"), Err(START_CANCELLED.into()));
    }

    #[test]
    fn a_late_stop_or_failure_leaves_the_next_live_alone() {
        let mut engine = EngineRuntime::default();
        let first = claim(&mut engine, "first").unwrap();
        assert!(Which::Generation(first).runs(&engine));
        engine.live = false;
        let second = claim(&mut engine, "second").unwrap();

        assert!(!Which::Generation(first).runs(&engine));
        assert!(!accept_stop(&mut engine, Some("first")));
        assert!(engine.live && engine.operation_id.as_deref() == Some("second"));
        assert!(Which::Generation(second).runs(&engine));
        assert!(accept_stop(&mut engine, Some("second")));
        // Closing Corneta ends whatever runs, and so does a stop that names nothing.
        assert!(Which::Any.runs(&engine) && accept_stop(&mut engine, None));
        engine.live = false;
        assert!(!Which::Any.runs(&engine) && !Which::Generation(second).runs(&engine));
    }

    #[test]
    fn a_late_stop_leaves_a_rehearsal_alone() {
        let mut engine = EngineRuntime {
            live: true,
            rehearsing: true,
            operation_id: Some("last".into()),
            ..Default::default()
        };
        assert!(!accept_stop(&mut engine, Some("last")));
        assert!(!accept_stop(&mut engine, Some("next")));
        assert!(engine.live);
        // The one asked for during the rehearsal is still cancelled when it finally arrives.
        engine.live = false;
        assert_eq!(claim(&mut engine, "next"), Err(START_CANCELLED.into()));
    }

    #[test]
    fn a_refused_start_changes_nothing_about_what_runs() {
        let mut engine = EngineRuntime::default();
        let first = claim(&mut engine, "first").unwrap();
        engine.last_error_code = Some("kept".into());
        assert_eq!(
            claim(&mut engine, "second"),
            Err(Msg::EngineAlreadyLive.now())
        );
        assert_eq!(engine.start_gen, first);
        assert_eq!(engine.operation_id.as_deref(), Some("first"));
        assert_eq!(engine.last_error_code.as_deref(), Some("kept"));
    }
}

#[cfg(test)]
mod source_codec_tests {
    use super::{follows_source_codec, may_use_gpu_encoder};
    use crate::config::Target;

    fn target(platform: &str, extra: serde_json::Value) -> Target {
        let mut encoding = serde_json::json!({ "action": "copy", "encoder": "auto" });
        for (key, value) in extra.as_object().unwrap() {
            encoding[key] = value.clone();
        }
        serde_json::from_value(serde_json::json!({
            "id": platform, "platformId": platform, "name": platform, "enabled": true,
            "protocol": "rtmp", "ingestUrl": "rtmp://127.0.0.1/app", "hasKey": true,
            "encoding": encoding,
        }))
        .unwrap()
    }

    #[test]
    fn only_smart_copies_of_the_main_input_follow_its_codec() {
        let free = target("custom", serde_json::json!({}));
        assert!(follows_source_codec("hybrid", &free));
        assert!(!follows_source_codec("passthrough", &free));
        assert!(!follows_source_codec("per-platform", &free));
        for choice in [
            serde_json::json!({ "hybridOverride": "copy" }),
            serde_json::json!({ "hybridOverride": "transcode" }),
            serde_json::json!({ "sourceFeed": "vertical" }),
        ] {
            assert!(!follows_source_codec("hybrid", &target("custom", choice)));
        }
    }

    #[test]
    fn a_gpu_encoder_is_looked_for_only_when_the_destination_may_use_it() {
        let by_hand = serde_json::json!({ "encoder": "software" });
        assert!(may_use_gpu_encoder(
            "per-platform",
            &target("custom", serde_json::json!({}))
        ));
        assert!(!may_use_gpu_encoder(
            "per-platform",
            &target("custom", by_hand)
        ));
        assert!(!may_use_gpu_encoder(
            "passthrough",
            &target("custom", serde_json::json!({}))
        ));
    }
}
