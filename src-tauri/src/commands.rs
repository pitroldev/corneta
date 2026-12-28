mod broadcasts;
mod chat_alerts;
mod config_vault;
mod desktop;
mod dropped;
mod encoders;
mod ingest_slate;
mod live;
mod live_status;
mod obs;
mod reports;

pub(crate) use broadcasts::close_auto_broadcasts;
pub use chat_alerts::*;
pub(crate) use config_vault::save_native_config;
pub use config_vault::*;
pub use desktop::*;
pub use dropped::*;
pub(crate) use dropped::{live_end_on_quit, watch_dropped_live};
pub(crate) use encoders::detect_hw_encoder;
pub use encoders::*;
pub use ingest_slate::*;
pub(crate) use ingest_slate::{ingest_frame, jpeg_bytes, start_rehearsal_ingest};
pub(crate) use live::kill_engine_for_shutdown;
pub use live::*;
pub(crate) use live_status::set_recording;
pub use live_status::*;
pub use obs::*;
pub use reports::*;

use crate::engine::EngineSnapshot;
use crate::engine_policy::{quality_of, tray_tooltip};
use crate::i18n::Msg;
use crate::telemetry::AppError;
use crate::AppState;
use tauri::{AppHandle, Manager};

pub(crate) const OBS_WS_HOST: &str = "127.0.0.1";

fn output_dialog(app: &AppHandle) -> tauri_plugin_dialog::FileDialogBuilder<tauri::Wry> {
    use tauri_plugin_dialog::DialogExt;
    let dialog = app.dialog().file();
    // GTK starts in the working directory, and an AppImage works from its own read-only folder.
    #[cfg(target_os = "linux")]
    let dialog = match app.path().home_dir() {
        Ok(home) => dialog.set_directory(home),
        Err(_) => dialog,
    };
    dialog
}

pub(crate) async fn choose_save_path(
    app: &AppHandle,
    name: &str,
    label: &str,
    ext: &str,
) -> Result<Option<std::path::PathBuf>, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    output_dialog(app)
        .add_filter(label, &[ext])
        .set_file_name(name)
        .save_file(move |path| {
            let _ = tx.send(path);
        });
    let path = rx
        .await
        .map_err(|e| e.to_string())?
        .map(|path| path.into_path().map_err(|e| e.to_string()))
        .transpose()?;
    #[cfg(target_os = "linux")]
    let path = path.map(|path| crate::linux_desktop::with_extension(path, ext));
    Ok(path)
}

/// None means that the dialog was closed without a choice.
pub(crate) async fn choose_file(
    app: &AppHandle,
    label: &str,
    extensions: &[&str],
) -> Result<Option<std::path::PathBuf>, String> {
    // GTK tells capital letters apart, and many cameras write names such as IMG_1.JPG.
    #[cfg(target_os = "linux")]
    let capitals: Vec<_> = extensions.iter().map(|ext| ext.to_uppercase()).collect();
    #[cfg(target_os = "linux")]
    let either: Vec<_> = capitals.iter().map(String::as_str).collect();
    #[cfg(target_os = "linux")]
    let extensions = &[extensions, &either].concat();
    let (tx, rx) = tokio::sync::oneshot::channel();
    output_dialog(app)
        .add_filter(label, extensions)
        .pick_file(move |file| {
            let _ = tx.send(file);
        });
    let file = rx.await.map_err(|e| format!("join: {e}"))?;
    file.map(|file| file.into_path().map_err(|e| e.to_string()))
        .transpose()
}

fn now_ms() -> u128 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

// Hide console windows for blocking utilities such as nvidia-smi.
fn quiet_command(program: &str) -> std::process::Command {
    #[allow(unused_mut)]
    let mut cmd = std::process::Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    cmd
}

fn current_operation_id(app: &AppHandle) -> Option<String> {
    app.state::<AppState>()
        .engine
        .lock()
        .unwrap()
        .operation_id
        .clone()
}

#[track_caller]
fn capture_native_error(
    app: &AppHandle,
    code: &str,
    stage: &str,
    retryable: bool,
    source: Option<String>,
) -> String {
    let operation_id = current_operation_id(app);
    app.state::<AppState>().telemetry.capture_error(
        AppError::new(code, stage, retryable, source),
        operation_id.as_deref(),
        true,
        "error",
    )
}

/// Tauri sidecars only; std::process children also require wait() to be reaped.
pub(crate) fn kill_sidecar(child: tauri_plugin_shell::process::CommandChild) {
    let _ = child.kill();
}

pub(crate) fn notify(app: &AppHandle, title: &str, body: &str) {
    use tauri_plugin_notification::NotificationExt;
    let _ = app.notification().builder().title(title).body(body).show();
}

#[cfg(target_os = "macos")]
pub(crate) fn notify_in_front() {
    unsafe extern "C" {
        fn corneta_notify_in_front();
    }
    // SAFETY: the bridge only adds a method to a class of this binary.
    unsafe { corneta_notify_in_front() }
}

pub(crate) fn update_tray(app: &AppHandle, snap: &EngineSnapshot) {
    // Compare rendered titles so language changes update an otherwise unchanged state.
    let title = match snap.state.as_str() {
        "live" => Msg::WindowTitleLive,
        "starting" => Msg::WindowTitleStarting,
        "error" => Msg::WindowTitleError,
        _ => Msg::WindowTitleIdle,
    }
    .now();
    let quality = quality_of(snap);
    let tooltip = tray_tooltip(snap, crate::i18n::locale());
    let (title_changed, changed, tooltip_changed) = {
        let state = app.state::<AppState>();
        let mut eng = state.engine.lock().unwrap();
        let changed = (
            eng.win_title != title,
            eng.tray_quality != quality,
            eng.tray_tooltip != tooltip,
        );
        if changed.0 {
            eng.win_title.clone_from(&title);
        }
        if changed.1 {
            quality.clone_into(&mut eng.tray_quality);
        }
        if changed.2 {
            eng.tray_tooltip.clone_from(&tooltip);
        }
        changed
    };
    if title_changed {
        if let Some(w) = app.get_webview_window("main") {
            let _ = w.set_title(&title);
        }
    }

    if !changed && !tooltip_changed {
        return;
    }
    let Some(tray) = app.tray_by_id("corneta-tray") else {
        return;
    };
    if changed {
        let bytes: &[u8] = match quality {
            "good" => include_bytes!("../icons/tray-good.png"),
            "warn" => include_bytes!("../icons/tray-warn.png"),
            "bad" => include_bytes!("../icons/tray-bad.png"),
            _ => include_bytes!("../icons/tray-idle.png"),
        };
        if let Ok(img) = tauri::image::Image::from_bytes(bytes) {
            let _ = tray.set_icon(Some(img));
        }
    }
    if tooltip_changed {
        let _ = tray.set_tooltip(Some(tooltip));
    }
}

#[cfg(test)]
mod vault_contract_tests {
    // Source-level guard because emitting commands require an AppHandle.
    #[test]
    fn every_config_changed_event_follows_secret_presence_refresh() {
        let sources = [
            ("commands.rs", include_str!("commands.rs")),
            (
                "commands/chat_alerts.rs",
                include_str!("commands/chat_alerts.rs"),
            ),
            (
                "commands/config_vault.rs",
                include_str!("commands/config_vault.rs"),
            ),
            ("commands/desktop.rs", include_str!("commands/desktop.rs")),
            ("commands/encoders.rs", include_str!("commands/encoders.rs")),
            (
                "commands/ingest_slate.rs",
                include_str!("commands/ingest_slate.rs"),
            ),
            ("commands/live.rs", include_str!("commands/live.rs")),
            (
                "commands/live_status.rs",
                include_str!("commands/live_status.rs"),
            ),
            ("commands/obs.rs", include_str!("commands/obs.rs")),
            ("commands/reports.rs", include_str!("commands/reports.rs")),
        ];
        let mut emitters = 0;

        for (file, source) in sources {
            let lines: Vec<&str> = source.lines().collect();
            for (n, line) in lines.iter().enumerate() {
                if !line.contains("emit(\"config://changed\"") {
                    continue;
                }
                emitters += 1;
                let start = n.saturating_sub(12);
                let has_refresh = lines[start..n]
                    .iter()
                    .any(|previous| previous.contains("refresh_secret_presence("));
                assert!(
                    has_refresh,
                    "{file}:{}: emits config://changed without refresh_secret_presence in the \
                     preceding 12 lines; receiving webviews would lose credential-presence indicators",
                    n + 1
                );
            }
        }

        // Fail if the event pattern stops matching rather than passing without checking emitters.
        assert!(
            emitters >= 2,
            "expected config://changed emitters, found {emitters}; \
             check whether the event was renamed and the source pattern no longer matches"
        );
    }
}
