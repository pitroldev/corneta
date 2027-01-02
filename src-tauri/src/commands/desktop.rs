use super::capture_native_error;
use crate::config::{self, AppConfig};
use crate::i18n::Msg;
use crate::telemetry;
use crate::AppState;
use tauri::{AppHandle, Manager};

fn build_diagnostic_report(
    version: &str,
    os: &str,
    arch: &str,
    config: &AppConfig,
    telemetry_summary: &serde_json::Value,
) -> Result<String, String> {
    // Only allowlisted structures may enter a shareable report; raw logs stay local.
    let safe_config = telemetry::diagnostic_config_summary(config);
    let config = serde_json::to_string_pretty(&safe_config).map_err(|error| error.to_string())?;
    let mut report = Msg::DiagReportHeader {
        version,
        os,
        arch,
        config: &config,
    }
    .now();
    report.push_str("\n--- telemetry-and-operations.json ---\n");
    report.push_str(
        &serde_json::to_string_pretty(telemetry_summary).map_err(|error| error.to_string())?,
    );
    report.push('\n');
    Ok(report)
}

const SUMMARY_ERRORS: usize = 6;

/// What goes along with a message that ends up in public: a few plain lines, and like the report
/// above, all of them from allowlisted structures.
fn support_lines(
    version: &str,
    os: &str,
    arch: &str,
    config: &AppConfig,
    events: &[telemetry::DiagnosticEvent],
) -> String {
    let safe = telemetry::diagnostic_config_summary(config);
    let list = |mut items: Vec<String>| {
        items.sort();
        if items.is_empty() {
            "none".to_owned()
        } else {
            items.join(", ")
        }
    };
    let entries = |key: &str| safe[key].as_object().into_iter().flatten();
    let platforms = entries("platformCounts")
        .map(|(platform, count)| format!("{platform} x{count}"))
        .collect();
    let encoders = safe["encoderKinds"].as_array().into_iter().flatten();
    let encoders = encoders
        .filter_map(|kind| kind.as_str().map(str::to_owned))
        .collect();
    let features = entries("features")
        .filter(|(_, on)| on.as_bool() == Some(true))
        .map(|(feature, _)| feature.clone())
        .collect();
    let program = match config.settings.encoder_app.as_deref() {
        None => "not chosen",
        Some("obs") => "OBS",
        Some("streamlabs") => "Streamlabs",
        Some(_) => "another",
    };
    let errors: Vec<String> = events
        .iter()
        .rev()
        .filter(|event| telemetry::is_error_code(&event.code))
        .take(SUMMARY_ERRORS)
        .map(|event| {
            let time = event.timestamp.get(11..16).unwrap_or("--:--");
            format!("{time} {} ({})", event.code, event.stage)
        })
        .collect();
    format!(
        "Corneta {version} on {os} {arch}\n\
         Program: {program}\n\
         Mode: {}\n\
         Platforms on: {}\n\
         Encoders: {}\n\
         Turned on: {}\n\
         Latest errors (UTC): {}",
        safe["mode"].as_str().unwrap_or("unknown"),
        list(platforms),
        list(encoders),
        list(features),
        if errors.is_empty() {
            "none".to_owned()
        } else {
            errors.join(", ")
        },
    )
}

/// The technical lines the About screen shows and sends along with what the streamer wrote.
#[tauri::command]
pub async fn support_summary(app: AppHandle) -> Result<String, String> {
    Ok(support_lines(
        &app.package_info().version.to_string(),
        std::env::consts::OS,
        std::env::consts::ARCH,
        &config::load(&app),
        &app.state::<AppState>().telemetry.diagnostic_events(),
    ))
}

#[cfg(all(not(corneta_store), target_os = "linux"))]
#[tauri::command]
pub fn set_autostart(app: AppHandle, enabled: bool) -> Result<(), String> {
    crate::linux_desktop::set_autostart(&app, enabled).map_err(|error| error.to_string())
}

#[cfg(all(not(corneta_store), not(target_os = "linux")))]
#[tauri::command]
pub async fn set_autostart(app: AppHandle, enabled: bool) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        use tauri_plugin_autostart::ManagerExt;
        let m = app.autolaunch();
        if enabled {
            #[cfg(target_os = "macos")]
            crate::mac_install::require_installed()?;
            m.enable().map_err(|e| e.to_string())
        } else {
            m.disable().map_err(|e| e.to_string())
        }
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

#[cfg(corneta_store)]
#[tauri::command]
pub async fn set_autostart(enabled: bool) -> Result<(), String> {
    use windows::ApplicationModel::{StartupTask, StartupTaskState};
    let result = async {
        let task = StartupTask::GetAsync(&windows::core::HSTRING::from("CornetaStartup"))?.await?;
        if enabled {
            let state = task.RequestEnableAsync()?.await?;
            if !matches!(
                state,
                StartupTaskState::Enabled | StartupTaskState::EnabledByPolicy
            ) {
                return Err(windows::core::Error::new(
                    windows::core::HRESULT(0x80070005_u32 as i32),
                    "Windows has disabled this startup task. Enable Corneta in Windows Startup Apps settings.",
                ));
            }
        } else {
            task.Disable()?;
        }
        Ok(())
    };
    result
        .await
        .map_err(|error: windows::core::Error| error.to_string())
}

// Enforce HTTPS here rather than exposing unrestricted shell URLs to webviews.
#[tauri::command]
pub async fn open_external(app: AppHandle, url: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let web = url.starts_with("https://") || crate::auth::is_local_setup_api(&url);
        if !web || url.len() > 2_048 || url.chars().any(char::is_whitespace) {
            return Err(Msg::OpenExternalRefused.now());
        }
        open_in_default_app(&app, &url).map_err(|e| Msg::OpenExternalFailed { e: &e }.now())
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

#[tauri::command]
pub async fn open_logs_dir(app: AppHandle) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = app.path().app_log_dir().map_err(|e| e.to_string())?;
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        open_folder(&app, &dir)
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

pub(super) fn open_folder(app: &AppHandle, dir: &std::path::Path) -> Result<(), String> {
    // Launchers on Linux fail out of sight when the folder is gone.
    dir.metadata().map_err(|e| e.to_string())?;
    open_in_default_app(app, &dir.to_string_lossy())
}

#[cfg(target_os = "linux")]
fn open_in_default_app(app: &AppHandle, target: &str) -> Result<(), String> {
    let focus = crate::linux_desktop::focus_token(app);
    crate::linux_desktop::open(target, focus).map_err(|e| e.to_string())
}

#[cfg(not(target_os = "linux"))]
fn open_in_default_app(app: &AppHandle, target: &str) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    app.opener()
        .open_url(target, None::<&str>)
        .map_err(|e| e.to_string())
}

/// Export allowlisted support data without raw logs, free-text identifiers, or credentials.
#[tauri::command]
pub async fn export_diagnostics(
    app: AppHandle,
    include_telemetry_id: Option<bool>,
) -> Result<bool, String> {
    let cfg = config::load(&app);
    let telemetry_state = &app.state::<AppState>().telemetry;
    let status = telemetry_state.status();
    let telemetry_id = if include_telemetry_id.unwrap_or(false) {
        status.installation_id.clone()
    } else {
        status
            .installation_id
            .as_ref()
            .map(|_| "<omitted; include only with explicit consent>".into())
    };
    let telemetry_summary = serde_json::json!({
        "schemaVersion": status.schema_version,
        "noticeVersion": status.notice_version,
        "usage": status.usage,
        "crashReports": status.crash_reports,
        "installationId": telemetry_id,
        "buildSha": option_env!("CORNETA_BUILD_SHA").unwrap_or("dev"),
        "structuredEvents": telemetry_state.diagnostic_events(),
    });
    let report = build_diagnostic_report(
        &app.package_info().version.to_string(),
        std::env::consts::OS,
        std::env::consts::ARCH,
        &cfg,
        &telemetry_summary,
    )?;
    let Some(path) = super::choose_save_path(
        &app,
        "corneta-diagnostico.txt",
        &Msg::DiagFilePickerFilter.now(),
        "txt",
    )
    .await?
    else {
        let mut properties = serde_json::Map::new();
        properties.insert(
            "outcome".into(),
            serde_json::Value::String("cancelled".into()),
        );
        let _ = telemetry_state.capture("diagnostics_exported", properties);
        return Ok(false);
    };
    if let Err(error) = tauri::async_runtime::spawn_blocking(move || std::fs::write(path, report))
        .await
        .map_err(|_| "File writer failed".to_owned())?
    {
        let mut properties = serde_json::Map::new();
        properties.insert("outcome".into(), serde_json::Value::String("failed".into()));
        let _ = telemetry_state.capture("diagnostics_exported", properties);
        capture_native_error(
            &app,
            "diagnostics_write_failed",
            "diagnostics",
            true,
            Some(error.to_string()),
        );
        return Err(error.to_string());
    }
    let mut properties = serde_json::Map::new();
    properties.insert("outcome".into(), serde_json::Value::String("saved".into()));
    let _ = telemetry_state.capture("diagnostics_exported", properties);
    Ok(true)
}

/// Whether the desktop shows the icon of a window that hides on close.
#[tauri::command]
pub async fn has_tray() -> bool {
    #[cfg(target_os = "linux")]
    {
        crate::linux_desktop::has_tray().await
    }
    #[cfg(not(target_os = "linux"))]
    true
}

/// Wayland leaves it to the desktop to keep a window on top.
#[tauri::command]
pub fn can_pin_windows() -> bool {
    #[cfg(target_os = "linux")]
    {
        !crate::linux_desktop::uses_wayland()
    }
    #[cfg(not(target_os = "linux"))]
    true
}

#[tauri::command]
pub fn open_window_menu(window: tauri::WebviewWindow, x: f64, y: f64) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    {
        crate::linux_desktop::open_window_menu(&window, x, y).map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = (window, x, y);
        Ok(())
    }
}

#[tauri::command]
pub fn register_shortcut(
    app: AppHandle,
    shortcut: String,
    action: Option<crate::shortcut::Action>,
) -> Result<(), crate::shortcut::ShortcutError> {
    let action = action.unwrap_or(crate::shortcut::Action::ToggleLive);
    crate::shortcut::register(&app, action, &shortcut)
}

#[tauri::command]
pub fn uses_desktop_shortcuts() -> bool {
    crate::shortcut::uses_desktop_shortcuts()
}

#[tauri::command]
pub fn text_held_back() -> bool {
    crate::text_size::held_back()
}

#[tauri::command]
pub async fn manage_desktop_shortcuts(
    app: AppHandle,
    operation: crate::shortcut::Operation,
    labels: [String; crate::shortcut::ACTIONS],
) -> Result<crate::shortcut::DesktopResponse, crate::shortcut::ShortcutError> {
    #[cfg(target_os = "linux")]
    {
        crate::shortcut::manage_desktop_shortcuts(app, operation, labels).await
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = (app, operation, labels);
        Err(crate::shortcut::ErrorCode::Unavailable.into())
    }
}

#[tauri::command]
pub fn deck_status(app: AppHandle) -> crate::deck::DeckStatus {
    crate::deck::status(&app)
}

#[tauri::command]
pub async fn deck_pair_start(app: AppHandle) -> Result<crate::deck::PairTicket, String> {
    tauri::async_runtime::spawn_blocking(move || crate::deck::pair_start(&app))
        .await
        .map_err(|_| "Background task failed".to_owned())?
}

#[tauri::command]
pub async fn deck_pair_answer(
    app: AppHandle,
    request_id: String,
    allow: bool,
) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || crate::deck::pair_answer(&app, &request_id, allow))
        .await
        .map_err(|_| "Background task failed".to_owned())?
}

#[tauri::command]
pub async fn deck_device_remove(app: AppHandle, id: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || crate::deck::remove_device(&app, &id))
        .await
        .map_err(|_| "Background task failed".to_owned())?
}

/// The main window reports how a start or stop asked by the phone went. `message` says why it
/// failed; one that worked may carry a code there, which the phone words by itself.
#[tauri::command]
pub fn deck_request_done(app: AppHandle, id: String, ok: bool, message: Option<String>) {
    let message = message.map(|text| text.chars().take(400).collect::<String>());
    let outcome = if ok {
        Ok(serde_json::json!(message))
    } else {
        Err(message.unwrap_or_default())
    };
    crate::deck::desktop_done(&app, &id, outcome);
}

#[tauri::command]
pub fn camera_status(app: AppHandle) -> crate::phone_camera::CameraStatus {
    crate::phone_camera::status(&app)
}

#[tauri::command]
pub async fn camera_link(app: AppHandle) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || crate::phone_camera::link(&app))
        .await
        .map_err(|_| "Background task failed".to_owned())?
}

#[tauri::command]
pub async fn camera_replace_link(app: AppHandle) -> Result<(), String> {
    crate::phone_camera::replace_link(app).await
}

// Keep OS settings destinations allowlisted outside the webview.
#[tauri::command]
pub fn open_privacy_settings(app: AppHandle, which: String) -> Result<(), String> {
    let uri: Option<&str> = match which.as_str() {
        #[cfg(target_os = "macos")]
        "camera" => Some("x-apple.systempreferences:com.apple.preference.security?Privacy_Camera"),
        #[cfg(target_os = "macos")]
        "microphone" => {
            Some("x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone")
        }
        #[cfg(windows)]
        "camera" => Some("ms-settings:privacy-webcam"),
        #[cfg(windows)]
        "microphone" => Some("ms-settings:privacy-microphone"),
        _ => None,
    };
    open_in_default_app(&app, uri.ok_or_else(|| Msg::PrivacySettingsUnknown.now())?)
}

#[cfg(test)]
mod diagnostic_export_tests {
    use super::{build_diagnostic_report, support_lines, SUMMARY_ERRORS};
    use crate::config::{ChatSource, Target, TargetEncoding};
    use crate::telemetry::DiagnosticEvent;

    const SECRETS: [&str; 4] = [
        "canalSentinela19",
        "fonteSentinela27",
        "destinoSentinela31",
        "videoSentinela43",
    ];

    fn config_with_secrets() -> crate::config::AppConfig {
        let [channel, source, destination, video_id] = SECRETS;
        let mut config = crate::config::AppConfig::default();
        config.settings.stream_title = channel.into();
        config.settings.chat_sources.push(ChatSource {
            id: source.into(),
            platform: "youtube".into(),
            value: video_id.into(),
            name: channel.into(),
            enabled: true,
            has_send_token: false,
        });
        config.targets.push(Target {
            id: destination.into(),
            platform_id: "custom".into(),
            name: destination.into(),
            enabled: true,
            protocol: "rtmp".into(),
            ingest_url: format!("rtmp://example.invalid/live/{channel}"),
            has_key: false,
            encoding: TargetEncoding {
                action: "copy".into(),
                preset: None,
                encoder: "auto".into(),
                hybrid_override: None,
                reframe: None,
                scene_reframes: Vec::new(),
                source_feed: crate::config::InputFeed::Primary,
            },
        });
        config
    }

    fn event(code: &str, time: &str) -> DiagnosticEvent {
        DiagnosticEvent {
            timestamp: format!("2026-12-27T{time}:07.123Z"),
            code: code.into(),
            stage: "target".into(),
            operation_id: Some("operacaoSentinela59".into()),
            error_id: None,
            request_id: None,
        }
    }

    #[test]
    fn support_summary_is_short_and_omits_what_the_streamer_typed() {
        let mut config = config_with_secrets();
        config.settings.record_video_dir = r"C:\Users\pessoaSentinela67\Videos".into();
        config.settings.obs_password = "senhaSentinela71".into();
        config.settings.encoder_app = Some("programaSentinela73".into());
        let events = [
            event("live_start_requested", "18:30"),
            event("signal_lost", "18:42"),
            event("none", "18:43"),
        ];
        let summary = support_lines("0.0.0-test", "test-os", "test-arch", &config, &events);
        assert!(!summary.contains("Sentinela"), "{summary}");
        assert!(summary.starts_with("Corneta 0.0.0-test on test-os test-arch\n"));
        assert!(summary.contains("Program: another\n"));
        assert!(summary.contains("custom x1"), "{summary}");
        assert!(summary.ends_with("Latest errors (UTC): 18:42 signal_lost (target)"));
        assert_eq!(summary.lines().count(), 7);
    }

    #[test]
    fn support_summary_keeps_only_the_latest_errors_first() {
        let events: Vec<_> = (10..30)
            .map(|minute| event("signal_lost", &format!("18:{minute}")))
            .collect();
        let config = crate::config::AppConfig::default();
        let summary = support_lines("0", "os", "arch", &config, &events);
        assert_eq!(summary.matches("signal_lost").count(), SUMMARY_ERRORS);
        assert!(summary.contains("(UTC): 18:29 signal_lost (target), 18:28"));
        let none = support_lines("0", "os", "arch", &config, &[]);
        assert!(none.ends_with("Latest errors (UTC): none"));
    }

    #[test]
    fn exported_diagnostic_omits_channel_destination_and_video_identifiers() {
        let config = config_with_secrets();
        let report = build_diagnostic_report(
            "0.0.0-test",
            "test-os",
            "test-arch",
            &config,
            &serde_json::json!({
                "schemaVersion": 1,
                "structuredEvents": [],
            }),
        )
        .unwrap();

        for forbidden in SECRETS {
            assert!(
                !report.contains(forbidden),
                "free-text identifier leaked into diagnostics: {forbidden}\n{report}"
            );
        }
        assert!(report.contains("telemetry-and-operations.json"));
        assert!(!report.contains("local-log-"));
    }
}
