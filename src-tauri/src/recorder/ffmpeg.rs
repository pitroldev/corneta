use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_shell::process::CommandEvent;
use tauri_plugin_shell::ShellExt;

use super::domain::{
    self, AfterSegment, RestartBudget, SegmentProgress, DISK_CHECK_EVERY, REASON_DIED, REASON_DISK,
    REASON_GIVEUP,
};
use super::{disk, RECORDER_KEY};
use crate::session;
use crate::telemetry::AppError;
use crate::AppState;

/// Preserve the recording failure's call site rather than attributing every error to this wrapper.
#[track_caller]
fn capture_recording_error(app: &AppHandle, code: &str, retryable: bool) {
    let state = app.state::<AppState>();
    let operation_id = state.engine.lock().unwrap().operation_id.clone();
    state.telemetry.capture_error(
        AppError::new(code, "recording", retryable, None),
        operation_id.as_deref(),
        true,
        "warning",
    );
}

fn toast(app: &AppHandle, kind: &str, detail: Option<String>) {
    let _ = app.emit(
        "recorder://status",
        serde_json::json!({ "kind": kind, "detail": detail }),
    );
}

/// The lookup is a blocking local HTTP call; keep it off the async worker.
async fn source_codec(source: &str) -> crate::platforms::VideoCodec {
    let source = source.to_string();
    tauri::async_runtime::spawn_blocking(move || crate::commands::mediamtx_source_codec(&source))
        .await
        .ok()
        .flatten()
        .unwrap_or_default()
}

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub(super) enum RecordingEvent {
    CheckHealth,
    Encoder(Option<CommandEvent>),
}

pub(super) async fn next_recording_event(
    events: &mut tauri::async_runtime::Receiver<CommandEvent>,
    checks: &mut tokio::time::Interval,
) -> RecordingEvent {
    tokio::select! {
        // Frequent encoder progress must not postpone disk, stall or cancellation checks.
        biased;
        _ = checks.tick() => RecordingEvent::CheckHealth,
        event = events.recv() => RecordingEvent::Encoder(event),
    }
}

/// Recording failures must not change the live stream's state.
pub async fn run(
    app: AppHandle,
    source: String,
    dir: PathBuf,
    session_path: PathBuf,
    id: String,
    running: Arc<AtomicBool>,
    _activity: crate::engine::EngineActivityGuard,
) {
    // A retry in the same session must not overwrite earlier segments.
    let mut seg: u32 = domain::next_segment(&disk::file_names(&dir), &id);
    let mut budget = RestartBudget::default();
    // Source waiting is measured across attempts, not reset by each encoder spawn.
    let started_at = Instant::now();
    let mut warned_waiting = false;

    while running.load(Ordering::Relaxed) {
        let free = disk::free_bytes(&dir);
        if domain::blocks_start(free) {
            log::warn!(
                "recording: insufficient free space ({} bytes); refusing to start",
                free.unwrap_or(0)
            );
            capture_recording_error(&app, "recording_disk_low", true);
            session::record_rec_end(&session_path, seg, REASON_DISK);
            toast(&app, "diskFull", None);
            return;
        }
        let out = domain::video_path(&dir, &id, seg);
        let spawned = app
            .shell()
            .sidecar(crate::media_tools::FFMPEG)
            .and_then(|c| c.args(domain::record_args(&source, &out)).spawn());
        let (mut rx, child) = match spawned {
            Ok(v) => v,
            Err(e) => {
                log::error!("recording: ffmpeg sidecar unavailable: {e}");
                capture_recording_error(&app, "recording_ffmpeg_spawn_failed", true);
                session::record_rec_end(&session_path, seg, REASON_GIVEUP);
                toast(&app, "failed", Some(e.to_string()));
                return;
            }
        };
        let pid = child.pid();
        crate::job::adopt_pid(pid);
        {
            let st = app.state::<AppState>();
            let children = &mut st.engine.lock().unwrap().ffmpegs;
            put_recorder(children, child, |child| child.pid());
        }
        // Stop may drain the child map between spawn and insert; kill a child inserted after cancellation.
        if !running.load(Ordering::Relaxed) {
            take_and_kill(&app, &running, pid);
            break;
        }

        let spawn_at = Instant::now();
        let mut progress = SegmentProgress::default();
        let mut last_advance = Instant::now();
        let mut last_disk = Instant::now();
        let mut reason = REASON_DIED;

        let mut checks = tokio::time::interval(Duration::from_secs(2));
        checks.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        loop {
            match next_recording_event(&mut rx, &mut checks).await {
                RecordingEvent::Encoder(Some(CommandEvent::Stdout(b))) => {
                    let text = String::from_utf8_lossy(&b);
                    for line in text.lines() {
                        let Some(out_ms) = domain::parse_out_time_ms(line) else {
                            continue;
                        };
                        let act = progress.observe(out_ms);
                        if act.advanced {
                            last_advance = Instant::now();
                        }
                        if let Some(anchor_out) = act.anchor_out_ms {
                            let anchor_ms = now_ms().saturating_sub(anchor_out);
                            let codec = source_codec(&source).await;
                            session::record_recording(
                                &session_path,
                                seg,
                                anchor_ms,
                                &out.to_string_lossy(),
                                codec.as_str(),
                                false,
                            );
                            crate::commands::set_recording(&app, &running, true);
                            budget.earned();
                        }
                        if let Some(sync_out) = act.sync_out_ms {
                            session::record_rec_sync(&session_path, seg, sync_out);
                        }
                    }
                }
                RecordingEvent::Encoder(Some(CommandEvent::Stderr(b))) => {
                    let raw = String::from_utf8_lossy(&b);
                    let t = raw.trim();
                    if !t.is_empty() {
                        log::warn!("recording/ffmpeg: {t}");
                    }
                }
                RecordingEvent::Encoder(Some(CommandEvent::Terminated(_)))
                | RecordingEvent::Encoder(None) => break,
                RecordingEvent::Encoder(Some(_)) => {}
                RecordingEvent::CheckHealth => {
                    if !running.load(Ordering::Relaxed) {
                        reason = domain::REASON_STOP;
                        break;
                    }
                    if domain::is_stalled(progress.anchored(), last_advance.elapsed().as_millis()) {
                        log::warn!(
                            "recording: no progress for {}ms; treating encoder as stalled",
                            domain::STALL_MS
                        );
                        break;
                    }
                    if !progress.anchored()
                        && domain::should_estimate_anchor(
                            progress.anchored(),
                            spawn_at.elapsed().as_millis(),
                            disk::file_len(&out),
                        )
                    {
                        let anchor_ms =
                            now_ms().saturating_sub(spawn_at.elapsed().as_millis() as u64);
                        let codec = source_codec(&source).await;
                        session::record_recording(
                            &session_path,
                            seg,
                            anchor_ms,
                            &out.to_string_lossy(),
                            codec.as_str(),
                            true,
                        );
                        crate::commands::set_recording(&app, &running, true);
                        progress.estimate_anchor();
                        toast(&app, "estimatedAnchor", None);
                    }
                    if last_disk.elapsed() >= DISK_CHECK_EVERY {
                        last_disk = Instant::now();
                        if domain::hit_floor(disk::free_bytes(&dir)) {
                            log::warn!("recording: free space reached the floor; stopping cleanly");
                            reason = REASON_DISK;
                            break;
                        }
                    }
                }
            }
        }

        take_and_kill(&app, &running, pid);
        let stopping = !running.load(Ordering::Relaxed);
        let closed_with = domain::final_reason(stopping, reason);
        let outcome =
            budget.after_segment(seg, stopping, closed_with, started_at.elapsed().as_millis());

        if let AfterSegment::WaitingForSource { .. } = outcome {
            // A missing source produces no segment: omit empty replay entries.
            let _ = std::fs::remove_file(&out);
        } else {
            session::record_rec_end(&session_path, seg, closed_with);
            // Interrupted fragments remain playable. Replay preparation can index them on demand.
            if matches!(outcome, AfterSegment::Stop) {
                finalize(&app, &session_path, seg, &out).await;
            }
        }

        match outcome {
            AfterSegment::Stop => break,
            AfterSegment::DiskFull => {
                toast(&app, "diskFull", None);
                break;
            }
            AfterSegment::GiveUp => {
                log::error!(
                    "recording: giving up after {} unsuccessful restarts",
                    domain::MAX_RESTARTS
                );
                capture_recording_error(&app, "recording_gave_up", false);
                session::record_rec_end(&session_path, seg, REASON_GIVEUP);
                toast(&app, "gaveUp", None);
                break;
            }
            AfterSegment::WaitingForSource {
                seg: same,
                backoff_ms,
            } => {
                // Warn only once after a grace period to avoid noise during normal OBS startup.
                if !warned_waiting && started_at.elapsed().as_secs() >= 10 {
                    warned_waiting = true;
                    log::info!("recording: waiting for OBS to start sending");
                    toast(&app, "waitingSource", None);
                }
                tokio::time::sleep(Duration::from_millis(backoff_ms)).await;
                seg = same;
            }
            AfterSegment::Resume {
                seg: next,
                backoff_ms,
            } => {
                toast(&app, "resumed", None);
                tokio::time::sleep(Duration::from_millis(backoff_ms)).await;
                seg = next;
            }
        }
    }
}

/// A live can start while the recorder of the last one still closes its file. That one leaves the
/// shared key, and stays within reach of the task that waits for it.
pub(super) fn put_recorder<C>(
    children: &mut HashMap<String, C>,
    child: C,
    pid: impl Fn(&C) -> u32,
) {
    if let Some(older) = children.insert(RECORDER_KEY.into(), child) {
        children.insert(format!("{RECORDER_KEY}:{}", pid(&older)), older);
    }
}

pub(super) fn take_recorder<C>(
    children: &mut HashMap<String, C>,
    own: u32,
    pid: impl Fn(&C) -> u32,
) -> Option<C> {
    let retired = format!("{RECORDER_KEY}:{own}");
    let key = [RECORDER_KEY, retired.as_str()]
        .into_iter()
        .find(|key| children.get(*key).is_some_and(|child| pid(child) == own))?;
    children.remove(key)
}

fn take_and_kill(app: &AppHandle, running: &Arc<AtomicBool>, pid: u32) {
    crate::commands::set_recording(app, running, false);
    let child = {
        let st = app.state::<AppState>();
        let children = &mut st.engine.lock().unwrap().ffmpegs;
        take_recorder(children, pid, |child| child.pid())
    };
    if let Some(c) = child {
        crate::commands::kill_sidecar(c);
    }
}

/// A failed remux leaves the fragmented MP4 playable, with less reliable seeking.
async fn finalize(app: &AppHandle, session_path: &Path, seg: u32, src: &Path) {
    if disk::file_len(src) == 0 {
        let _ = std::fs::remove_file(src);
        return;
    }
    super::replay::finalize(app, session_path, seg, src).await;
}

pub async fn test_record(app: &AppHandle, dir: &Path) -> Result<String, String> {
    let preview = reserve_test_recording(dir).map_err(|e| e.to_string())?;
    let cmd = app
        .shell()
        .sidecar(crate::media_tools::FFMPEG)
        .map_err(|e| e.to_string())?
        .args(domain::test_args(&preview));
    let res = cmd.output().await.map_err(|e| e.to_string())?;
    if !res.status.success() {
        return Err(String::from_utf8_lossy(&res.stderr).trim().to_string());
    }
    let saved = preview.keep().map_err(|e| e.to_string())?;
    Ok(saved.to_string_lossy().into_owned())
}

pub(super) fn reserve_test_recording(dir: &Path) -> std::io::Result<tempfile::TempPath> {
    // Reserve the final filename exclusively. Some removable volumes cannot rename exclusively or hard-link.
    let reserve = |name: &str| {
        tempfile::Builder::new()
            .prefix(name)
            .rand_bytes(0)
            .tempfile_in(dir)
    };
    let file = match reserve(domain::TEST_VIDEO) {
        Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => {
            let id = uuid::Uuid::new_v4().simple();
            reserve(&format!("corneta-teste-{id}.mp4"))
        }
        result => result,
    }?;
    Ok(file.into_temp_path())
}
