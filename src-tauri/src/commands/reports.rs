use crate::config;
use crate::i18n::Msg;
use crate::platforms::provider::MarkOutcome;
use crate::recorder;
use crate::session;
use crate::AppState;
use serde::Serialize;
use tauri::{AppHandle, Manager, State};

// Missing configured directories stay unavailable rather than being silently recreated.
fn recording_dir(app: &AppHandle) -> Option<std::path::PathBuf> {
    let cfg = config::load(app);
    recorder::resolve_dir(app, &cfg.settings.record_video_dir)
}

#[tauri::command]
pub async fn latest_session_ended_at(app: AppHandle) -> Option<u64> {
    tauri::async_runtime::spawn_blocking(move || {
        session::recover_incomplete_sessions(&app);
        session::latest_session_ended_at(&app)
    })
    .await
    .ok()
    .flatten()
}

#[tauri::command]
pub async fn list_sessions(app: AppHandle) -> Vec<session::SessionMeta> {
    let Ok(permit) = REPORT_READS.acquire().await else {
        return vec![];
    };
    tauri::async_runtime::spawn_blocking(move || {
        let _permit = permit;
        let dir = recording_dir(&app);
        let keep_gb = config::load(&app).settings.record_video_keep_gb;
        session::recover_incomplete_sessions(&app);
        session::list_sessions(&app, dir.as_deref(), keep_gb)
    })
    .await
    .unwrap_or_default()
}

/// The summary of every live, including those whose report was removed.
#[tauri::command]
pub async fn list_lives(app: AppHandle) -> Vec<session::LiveSummary> {
    let Ok(permit) = REPORT_READS.acquire().await else {
        return vec![];
    };
    tauri::async_runtime::spawn_blocking(move || {
        let _permit = permit;
        session::recover_incomplete_sessions(&app);
        session::list_lives(&app)
    })
    .await
    .unwrap_or_default()
}

/// Pinned lives stay out of the automatic cleanup.
#[tauri::command]
pub async fn set_session_pinned(app: AppHandle, id: String, pinned: bool) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let _mutation = crate::replay_commands::mutation_guard();
        session::set_pinned(&app, &id, pinned)
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

#[tauri::command]
pub async fn session_revisions(
    app: AppHandle,
    ids: Vec<String>,
) -> std::collections::HashMap<String, String> {
    let Ok(permit) = REPORT_READS.acquire().await else {
        return Default::default();
    };
    tauri::async_runtime::spawn_blocking(move || {
        let _permit = permit;
        session::session_revisions(&app, ids)
    })
    .await
    .unwrap_or_default()
}

static REPORT_READS: tokio::sync::Semaphore = tokio::sync::Semaphore::const_new(2);

#[tauri::command]
pub async fn read_session(app: AppHandle, id: String) -> Result<String, String> {
    let permit = REPORT_READS
        .acquire()
        .await
        .map_err(|_| Msg::SessionNotFound.now())?;
    tauri::async_runtime::spawn_blocking(move || {
        let _permit = permit;
        session::read_session(&app, &id).ok_or_else(|| Msg::SessionNotFound.now())
    })
    .await
    .map_err(|_| Msg::SessionNotFound.now())?
}

/// Missing chat recordings return an empty string, not a report-loading error.
#[tauri::command]
pub async fn read_session_chat(app: AppHandle, id: String) -> String {
    let Ok(permit) = REPORT_READS.acquire().await else {
        return String::new();
    };
    tauri::async_runtime::spawn_blocking(move || {
        let _permit = permit;
        session::read_chat(&app, &id).unwrap_or_default()
    })
    .await
    .unwrap_or_default()
}

#[tauri::command]
pub async fn read_session_bytes(
    app: AppHandle,
    id: String,
    chat: bool,
) -> Result<tauri::ipc::Response, String> {
    let permit = REPORT_READS
        .acquire()
        .await
        .map_err(|_| Msg::SessionNotFound.now())?;
    let bytes = tauri::async_runtime::spawn_blocking(move || {
        let _permit = permit;
        session::read_bytes(&app, &id, chat)
    })
    .await
    .map_err(|_| Msg::SessionNotFound.now())?
    .ok_or_else(|| Msg::SessionNotFound.now())?;
    Ok(tauri::ipc::Response::new(bytes))
}

fn on_air(app: &AppHandle, id: &str) -> bool {
    let state = app.state::<AppState>();
    let running = state.active_session.read().unwrap();
    running
        .as_ref()
        .and_then(|path| path.file_stem())
        .is_some_and(|running| running == id)
}

/// Hides a live, or only its recording, until it is deleted or comes back. Answers the videos that
/// the deletion will not touch.
#[tauri::command]
pub async fn set_session_aside(
    app: AppHandle,
    id: String,
    part: session::Part,
    aside: bool,
) -> Result<Vec<session::Stays>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let _mutation = crate::replay_commands::mutation_guard();
        if aside && on_air(&app, &id) {
            return Err(Msg::SessionOnAir.now());
        }
        if aside && recorder::preparing_session(&id) {
            return Err(Msg::RecordingPreparationBusy.now());
        }
        let stays = if aside {
            let chosen = &config::load(&app).settings.record_video_dir;
            let dir = recorder::chosen_dir(&app, chosen)
                .ok_or_else(|| Msg::SessionDirUnavailable.now())?;
            session::set_aside(&app, &id, part, &dir)
        } else {
            session::bring_back(&app, &id, part).map(|()| vec![])
        };
        // Also when it is refused: what was already deleted leaves the screen.
        session::lists_changed(&app);
        stays
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

/// Deletes a live that was set aside and did not come back.
#[tauri::command]
pub async fn delete_session(app: AppHandle, id: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let _mutation = crate::replay_commands::mutation_guard();
        let deleted = session::delete_aside(&app, &id, session::Part::Live);
        session::lists_changed(&app);
        deleted
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

// A real write probe is required; permission attributes alone are unreliable on Windows.
#[tauri::command]
pub async fn record_check_dir(app: AppHandle, dir: String) -> Result<recorder::DirCheck, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = config::media_directory(&dir);
        let path = if dir.is_empty() {
            session::sessions_dir(&app).unwrap_or_default()
        } else {
            std::path::PathBuf::from(dir)
        };
        recorder::check_dir(&path)
    })
    .await
    .map_err(|_| "Background task failed".to_owned())
}

/// None means the folder picker was cancelled or could not return a path.
#[tauri::command]
pub async fn record_pick_dir(app: AppHandle) -> Option<String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    super::output_dialog(&app).pick_folder(move |p| {
        let _ = tx.send(p);
    });
    rx.await
        .ok()
        .flatten()
        .and_then(|p| p.into_path().ok())
        .map(|p| p.to_string_lossy().to_string())
}

/// Resume segment numbering within the current session without overwriting prior recordings.
#[tauri::command]
pub fn record_retry(app: AppHandle, state: State<AppState>) -> Result<(), String> {
    let (launch, running, activity) = {
        let eng = state.engine.lock().unwrap();
        if !eng.live {
            return Err(Msg::RecordRetryNotLive.now());
        }
        // Duplicate recorders would share output paths and overwrite a child handle.
        if eng.ffmpegs.contains_key(recorder::RECORDER_KEY) {
            return Err(Msg::RecordRetryAlreadyRunning.now());
        }
        (
            eng.recorder_launch.clone(),
            eng.running.clone(),
            eng.begin_pending_activity(),
        )
    };
    let launch = launch.ok_or_else(|| Msg::RecordRetryUnavailable.now())?;
    log::info!("recording: manual retry requested");
    tauri::async_runtime::spawn(recorder::run(
        app,
        launch.source,
        launch.dir,
        launch.session_path,
        launch.id,
        running,
        activity,
    ));
    Ok(())
}

#[tauri::command]
pub async fn record_test(app: AppHandle, dir: String) -> Result<String, String> {
    let handle = app.clone();
    let path = tauri::async_runtime::spawn_blocking(move || {
        let dir = config::media_directory(&dir);
        let path = if dir.is_empty() {
            session::sessions_dir(&handle).ok_or_else(|| Msg::SessionDirUnavailable.now())?
        } else {
            std::path::PathBuf::from(dir)
        };
        let check = recorder::check_dir(&path);
        if !check.ok {
            return Err(Msg::RecordDirUnusable.now());
        }
        Ok::<_, String>(path)
    })
    .await
    .map_err(|_| "Background task failed".to_owned())??;
    recorder::test_record(&app, &path).await
}

/// Persist the manual replay offset in milliseconds, bounded to +/-30 seconds.
#[tauri::command]
pub async fn set_session_offset(app: AppHandle, id: String, ms: i64) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        if !session::valid_session_id(&id) {
            return Err(Msg::SessionInvalidId.now());
        }
        let dir = session::sessions_dir(&app).ok_or_else(|| Msg::SessionDirUnavailable.now())?;
        session::record_offset(&dir.join(format!("{id}.ndjson")), ms.clamp(-30_000, 30_000));
        Ok(())
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

/// The same for its recording alone; the report and the chat stay.
#[tauri::command]
pub async fn delete_session_recordings(app: AppHandle, id: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let _mutation = crate::replay_commands::mutation_guard();
        let deleted = session::delete_aside(&app, &id, session::Part::Recording);
        session::lists_changed(&app);
        deleted
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

/// t is the replayed timestamp, not the wall-clock time when the marker is created.
#[tauri::command]
pub async fn add_session_marker(
    app: AppHandle,
    id: String,
    t: u64,
    label: String,
) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        if !session::valid_session_id(&id) {
            return Err(Msg::SessionInvalidId.now());
        }
        let dir = session::sessions_dir(&app).ok_or_else(|| Msg::SessionDirUnavailable.now())?;
        let clean: String = label.trim().chars().take(80).collect();
        session::record_marker_at(&dir.join(format!("{id}.ndjson")), t, &clean);
        Ok(())
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

/// Whether cuts of a recorded file are always copies, for the page to tell before saving one.
#[tauri::command]
pub async fn clip_only_copied(app: AppHandle, path: String) -> Result<bool, String> {
    crate::clips::only_copied(&app, path).await
}

/// Saves one clip where the person chooses; None means the save dialog was cancelled.
#[tauri::command]
pub async fn export_clip_slices(
    app: AppHandle,
    slices: Vec<crate::clips::ClipSegmentSlice>,
    format: Option<crate::clips::ClipExportFormat>,
    reframe: Option<crate::config::Reframe>,
    name: Option<String>,
) -> Result<Option<crate::clips::SavedClip>, String> {
    crate::clips::export_single_slices(app, slices, format.unwrap_or_default(), reframe, name).await
}

#[tauri::command]
pub async fn export_clips_batch(
    app: AppHandle,
    dir: String,
    clips: Vec<crate::clips::BatchClipSpec>,
    format: Option<crate::clips::ClipExportFormat>,
    reframe: Option<crate::config::Reframe>,
) -> Result<crate::clips::BatchClipResult, String> {
    crate::clips::export_batch(app, dir, clips, format.unwrap_or_default(), reframe).await
}

#[tauri::command]
pub fn cancel_clips_batch() {
    crate::clips::cancel_batch();
}

#[tauri::command]
pub async fn open_clips_export_folder(app: AppHandle) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = crate::clips::last_export_dir().ok_or_else(|| Msg::ClipsNoFolder.now())?;
        if !dir.is_dir() {
            return Err(Msg::ClipsInvalidDir.now());
        }
        super::desktop::open_folder(&app, &dir)
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

#[tauri::command]
pub async fn open_recording_folder(app: AppHandle) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = recording_dir(&app).ok_or_else(|| Msg::RecordingFolderUnavailable.now())?;
        super::desktop::open_folder(&app, &dir)
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

#[tauri::command]
pub async fn open_sessions_dir(app: AppHandle) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = session::sessions_dir(&app).ok_or_else(|| Msg::SessionDirUnavailable.now())?;
        super::desktop::open_folder(&app, &dir)
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformMark {
    platform: &'static str,
    outcome: MarkOutcome,
}

/// Platforms that refused markers during this live; asking again would only repeat the warning.
static MARK_REFUSED: std::sync::Mutex<(u64, Vec<&'static str>)> =
    std::sync::Mutex::new((0, Vec::new()));

fn mark_refused(generation: u64, platform: &'static str) -> bool {
    let refused = MARK_REFUSED.lock().unwrap();
    refused.0 == generation && refused.1.contains(&platform)
}

fn remember_mark_refusal(generation: u64, platform: &'static str) {
    let mut refused = MARK_REFUSED.lock().unwrap();
    if refused.0 != generation {
        *refused = (generation, Vec::new());
    }
    refused.1.push(platform);
}

/// The report marker is written before any platform call, so it keeps the instant the streamer asked for.
#[tauri::command]
pub async fn mark_moment(
    app: AppHandle,
    label: Option<String>,
) -> Result<Vec<PlatformMark>, String> {
    let label = label.unwrap_or_else(|| Msg::SessionDefaultMarkerLabel.now());
    let (path, generation, on_air) = {
        let st = app.state::<AppState>();
        let eng = st.engine.lock().unwrap();
        let on_air: Vec<&'static str> = eng
            .snapshot
            .iter()
            .flat_map(|snap| snap.targets.values())
            .filter(|target| target.state == "live" || target.state == "brb")
            .filter_map(|target| eng.target_platforms.get(&target.target_id))
            .filter_map(|platform| crate::platforms::destination_account(platform))
            .collect();
        (eng.session_path.clone(), eng.start_gen, on_air)
    };
    let path = path.ok_or_else(|| Msg::SessionNotRecording.now())?;
    session::record_marker(&path, &label);
    crate::deck::moment_marked(&app, &label);
    let mut marks = Vec::new();
    for &provider in crate::platforms::account_providers() {
        let platform = provider.id();
        if !on_air.contains(&platform) || mark_refused(generation, platform) {
            continue;
        }
        let (app, label) = (app.clone(), label.clone());
        let outcome = tauri::async_runtime::spawn_blocking(move || {
            provider
                .signed_in()
                .then(|| provider.mark_moment(&app, &label))
                .flatten()
        })
        .await
        .ok()
        .flatten();
        let Some(outcome) = outcome else {
            continue;
        };
        if outcome == MarkOutcome::Unavailable {
            remember_mark_refusal(generation, platform);
        }
        marks.push(PlatformMark { platform, outcome });
    }
    Ok(marks)
}

/// Write the page's bytes unchanged, including any BOM; false means cancellation.
#[tauri::command]
pub async fn save_text_file(
    app: AppHandle,
    request: tauri::ipc::Request<'_>,
) -> Result<bool, String> {
    use base64::Engine as _;
    #[derive(serde::Deserialize)]
    struct FileMeta {
        name: String,
        label: String,
        ext: String,
    }
    let header = request
        .headers()
        .get("x-corneta-file")
        .ok_or("Missing file metadata")?;
    let meta = base64::engine::general_purpose::STANDARD
        .decode(header.as_bytes())
        .map_err(|e| e.to_string())?;
    let FileMeta { name, label, ext } = serde_json::from_slice(&meta).map_err(|e| e.to_string())?;
    let tauri::ipc::InvokeBody::Raw(content) = request.body() else {
        return Err("Expected file bytes".to_owned());
    };
    let content = content.clone();
    let Some(path) = super::choose_save_path(&app, &name, &label, &ext).await? else {
        return Ok(false);
    };
    tauri::async_runtime::spawn_blocking(move || std::fs::write(path, content))
        .await
        .map_err(|_| "File writer failed".to_owned())?
        .map_err(|e| e.to_string())?;
    Ok(true)
}
