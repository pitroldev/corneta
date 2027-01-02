mod alerts;
mod auth;
mod black_screen;
mod chat;
mod clips;
mod commands;
mod compositor;
mod config;
mod counters;
mod deck;
mod engine;
mod engine_policy;
mod frame_pool;
mod game_chat;
mod gpu_pipeline;
mod http_client;
mod i18n;
mod job;
mod keys;
#[cfg(target_os = "linux")]
mod linux_desktop;
#[cfg(target_os = "linux")]
mod linux_vault;
#[cfg(target_os = "macos")]
mod mac_install;
#[cfg(target_os = "macos")]
mod mac_menu;
mod media_tools;
mod obs;
mod obs_env;
mod overlay;
mod overlay_code;
mod overlay_fonts;
mod overlay_look;
mod overlay_media;
mod page_visibility;
mod pages;
mod pause_card;
mod permissions;
mod phone_camera;
mod platforms;
mod question_voice;
mod queue_probe;
mod recorder;
mod rehearsal;
mod relay;
mod renditions;
mod replay_commands;
mod replay_media;
mod resources;
mod scene_crops;
mod session;
mod shortcut;
mod silence_watch;
mod splicer;
#[cfg(windows)]
mod store_updater;
mod stream_cover;
mod stream_info;
mod studio;
mod telemetry;
mod text_size;
mod updater;
mod vaapi;
mod wake;
#[cfg(not(windows))]
mod window_memory;

// The library test harness also needs Tauri's Common Controls v6 manifest.
#[cfg(all(test, target_os = "windows", target_env = "msvc"))]
#[link(name = "resource", kind = "static", modifiers = "-bundle")]
extern "C" {}

use crate::i18n::Msg;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
#[cfg(target_os = "linux")]
use tauri::webview::PageLoadEvent;
use tauri::Manager;

struct NativeMenu {
    show: MenuItem<tauri::Wry>,
    quit: MenuItem<tauri::Wry>,
}

/// Apply language changes to native UI without waiting for an engine transition.
pub(crate) fn apply_native_language(app: &tauri::AppHandle, setting: &str) {
    let before = i18n::generation();
    let locale = i18n::apply_setting(setting);
    if before == i18n::generation() {
        return;
    }
    if let Some(menu) = app.try_state::<NativeMenu>() {
        let _ = menu.show.set_text(Msg::TrayOpen.text(locale));
        let _ = menu.quit.set_text(Msg::TrayQuit.text(locale));
    }
    #[cfg(target_os = "macos")]
    mac_menu::show(app);
    let snapshot = app
        .state::<AppState>()
        .engine
        .lock()
        .unwrap()
        .snapshot
        .clone();
    if let Some(snapshot) = snapshot {
        commands::update_tray(app, &snapshot);
    }
}

pub struct AppState {
    pub config_cache: std::sync::RwLock<Option<config::AppConfig>>,
    pub config_edits: Mutex<()>,
    pub recovery: std::sync::OnceLock<()>,
    pub active_session: std::sync::RwLock<Option<std::sync::Arc<std::path::PathBuf>>>,
    quit_dialog_open: AtomicBool,
    show_main_on_startup: AtomicBool,
    pub engine: Mutex<engine::EngineRuntime>,
    pub chat: Mutex<chat::ChatRuntime>,
    pub alerts: Mutex<alerts::AlertRuntime>,
    pub oauth: Mutex<auth::OauthConfig>,
    pub studio: Mutex<studio::StudioServer>,
    pub overlay: Mutex<overlay::OverlayServer>,
    pub counters: counters::Counters,
    pub deck: deck::DeckRuntime,
    pub phone_camera: phone_camera::PhoneCamera,
    pub telemetry: telemetry::TelemetryRuntime,
}

/// Passed by the autostart entry, so a login start opens in the tray instead of on screen.
const AUTOSTART_ARG: &str = "--autostart";

fn is_login_launch(args: impl IntoIterator<Item = impl AsRef<std::ffi::OsStr>>) -> bool {
    args.into_iter().any(|arg| arg.as_ref() == AUTOSTART_ARG)
}

fn show_main(app: &tauri::AppHandle) {
    #[cfg(target_os = "macos")]
    let _ = app.show();
    if let Some(w) = app.get_webview_window("main") {
        // Drawing resumes first, so the window does not open on a blank page.
        page_visibility::set(&w, true);
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

fn request_main_window(app: &tauri::AppHandle) {
    // A second launch can reach the single-instance listener before Tauri creates the main window.
    app.state::<AppState>()
        .show_main_on_startup
        .store(true, Ordering::Release);
    let handle = app.clone();
    if let Err(error) = app.run_on_main_thread(move || show_main(&handle)) {
        log::warn!("desktop: could not schedule the window reopening: {error}");
    }
}

/// Use actual engine liveness; a cached error snapshot does not imply an active stream.
fn engine_live(app: &tauri::AppHandle) -> bool {
    let st = app.state::<AppState>();
    let eng = st.engine.lock().unwrap();
    eng.live
}

fn request_quit(app: &tauri::AppHandle) {
    use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};
    if !engine_live(app) {
        shutdown_engine(app);
        app.exit(0);
        return;
    }
    if app
        .state::<AppState>()
        .quit_dialog_open
        .swap(true, Ordering::Relaxed)
    {
        return;
    }
    let handle = app.clone();
    app.dialog()
        .message(Msg::ExitLiveWarning.now())
        .title(Msg::ExitTitle.now())
        .buttons(MessageDialogButtons::OkCancelCustom(
            Msg::ExitConfirm.now(),
            Msg::ExitCancel.now(),
        ))
        .show(move |confirmed| {
            if confirmed {
                shutdown_engine(&handle);
                handle.exit(0);
            } else {
                handle
                    .state::<AppState>()
                    .quit_dialog_open
                    .store(false, Ordering::Relaxed);
            }
        });
}

fn shutdown_engine(app: &tauri::AppHandle) {
    let generation = app.state::<AppState>().engine.lock().unwrap().start_gen;
    // Capture liveness before shutdown; the exit marker and flush run only on ExitRequested.
    app.state::<AppState>()
        .telemetry
        .note_exit_live(engine_live(app));
    studio::stop(&app.state::<AppState>().studio);
    overlay::stop(&app.state::<AppState>().overlay);
    deck::shutdown(app);
    let was_on_air = commands::kill_engine_for_shutdown(app);
    let end = commands::live_end_on_quit(app, was_on_air);
    commands::close_auto_broadcasts(app, generation, end);
}

fn record_exit(app: &tauri::AppHandle) {
    #[cfg(not(windows))]
    window_memory::keep_all(app);
    let telemetry = &app.state::<AppState>().telemetry;
    telemetry.record_clean_exit(app, engine_live(app));
    telemetry.shutdown();
}

/// Cmd+Q, Quit in the menu bar or the Dock, and a logout end the app through AppKit, which Tauri
/// reports only when it is too late to ask about a live.
#[cfg(target_os = "macos")]
fn answer_native_quit(app: &tauri::AppHandle) {
    static APP: std::sync::OnceLock<tauri::AppHandle> = std::sync::OnceLock::new();
    extern "C" fn may_quit() -> libc::c_int {
        let Some(app) = APP.get() else { return 1 };
        if engine_live(app) {
            request_quit(app);
            return 0;
        }
        shutdown_engine(app);
        record_exit(app);
        1
    }
    unsafe extern "C" {
        fn corneta_answer_quit(may_quit: extern "C" fn() -> libc::c_int);
    }
    let _ = APP.set(app.clone());
    // SAFETY: setup runs on the main thread, where AppKit later calls the static function.
    unsafe { corneta_answer_quit(may_quit) }
}

/// Versions up to 0.13 downloaded OCR models for the removed privacy guard; delete only those files.
fn remove_retired_ocr_models(app: &tauri::AppHandle) {
    let Ok(dir) = app.path().app_config_dir().map(|d| d.join("ocr-models")) else {
        return;
    };
    for name in [
        "pp-ocrv6_tiny_det.onnx",
        "pp-ocrv6_tiny_det.part",
        "pp-ocrv6_tiny_rec.onnx",
        "pp-ocrv6_tiny_rec.part",
        "ppocrv6_tiny_dict.txt",
        "ppocrv6_tiny_dict.part",
    ] {
        let _ = std::fs::remove_file(dir.join(name));
    }
    // Fails while anything else remains, so unknown files are left alone.
    let _ = std::fs::remove_dir(&dir);
}

/// Explain the first tray hide, and always confirm that an active stream continues.
fn tray_hide_hint(app: &tauri::AppHandle, live: bool) {
    let marker = app
        .path()
        .app_config_dir()
        .ok()
        .map(|d| d.join("tray-hint-shown"));
    let first = marker.as_ref().map(|m| !m.exists()).unwrap_or(false);
    if live {
        commands::notify(
            app,
            &Msg::TrayLiveHintTitle.now(),
            &Msg::TrayLiveHintBody.now(),
        );
    } else if first {
        commands::notify(
            app,
            &Msg::TrayIdleHintTitle.now(),
            &Msg::TrayIdleHintBody.now(),
        );
    }
    if first {
        if let Some(m) = marker {
            let _ = std::fs::write(m, "1");
        }
    }
}

/// Visibility is decided at startup: a login start stays in the tray.
#[cfg(windows)]
const REMEMBERED_WINDOW: tauri_plugin_window_state::StateFlags =
    tauri_plugin_window_state::StateFlags::all()
        .difference(tauri_plugin_window_state::StateFlags::VISIBLE);

/// Until its frame is worked out again, a window created hidden still counts the title bar it does
/// not have. A size set before that gives the window the height of the bar at every start.
#[cfg(windows)]
fn restore_main_window(w: &tauri::WebviewWindow) {
    use tauri_plugin_window_state::WindowExt;
    use windows::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER,
    };
    if let Ok(hwnd) = w.hwnd() {
        let only_frame = SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE;
        // SAFETY: setup runs on the thread that owns this live window, and no memory is passed.
        let _ = unsafe { SetWindowPos(hwnd, None, 0, 0, 0, 0, only_frame) };
    }
    if let Err(error) = w.restore_state(REMEMBERED_WINDOW) {
        log::warn!("window: could not restore its size and place: {error}");
    }
}

/// Keep the borderless window reachable on small displays.
#[cfg(not(target_os = "macos"))]
fn clamp_window_to_screen(w: &tauri::WebviewWindow) {
    let (Ok(Some(monitor)), Ok(size)) = (w.current_monitor(), w.inner_size()) else {
        return;
    };
    let fitted = fit_to_screen(
        size,
        monitor.size().height,
        monitor.work_area(),
        monitor.scale_factor(),
    );
    if let Some((fitted, position)) = fitted.filter(|_| !w.is_maximized().unwrap_or(false)) {
        let _ = w.set_size(fitted);
        // Centering would use the size from before, because GTK applies the new one later.
        let _ = w.set_position(position);
        #[cfg(target_os = "linux")]
        if size.width > monitor.size().width || size.height > monitor.size().height {
            linux_desktop::place_again(w);
        }
    }
}

/// The size and place of a window that does not fit beside the taskbar or panels.
#[cfg(not(target_os = "macos"))]
fn fit_to_screen(
    size: tauri::PhysicalSize<u32>,
    screen_height: u32,
    free: &tauri::PhysicalRect<i32, u32>,
    scale: f64,
) -> Option<(tauri::PhysicalSize<u32>, tauri::PhysicalPosition<i32>)> {
    // Wayland counts its panels as free space, so part of the height always stays out.
    let panels = (72.0 * scale) as u32;
    let height = free.size.height.min(screen_height.saturating_sub(panels));
    let fitted = tauri::PhysicalSize::new(
        size.width.min(free.size.width),
        size.height.min(height.max((480.0 * scale) as u32)),
    );
    let middle = |room: u32, used: u32| (room.saturating_sub(used) / 2) as i32;
    (fitted != size).then(|| {
        let position = tauri::PhysicalPosition::new(
            free.position.x + middle(free.size.width, fitted.width),
            free.position.y + middle(free.size.height, fitted.height),
        );
        (fitted, position)
    })
}

/// WebSocket TLS (Twitch, Kick, Cinefy, alerts) builds its rustls config from the process default.
/// The updater installs one only when it checks, which can come after chat connects.
fn install_tls_provider() {
    let _ = rustls::crypto::ring::default_provider().install_default();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let startup_started = std::time::Instant::now();
    let context = tauri::generate_context!();
    #[cfg(target_os = "linux")]
    let with_game_chat = linux_desktop::prepare_display(&context.config().identifier);
    #[cfg(not(target_os = "linux"))]
    let with_game_chat = false;
    #[cfg(target_os = "linux")]
    linux_desktop::prepare_graphics();
    install_tls_provider();
    let builder = tauri::Builder::default()
        // Register first to prevent competing ingest listeners or duplicate engines.
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            #[cfg(target_os = "linux")]
            if let Some(action) = shortcut::from_secondary_launch(&argv) {
                shortcut::dispatch(app, action);
                return;
            }
            if !is_login_launch(argv) {
                request_main_window(app);
            }
        }))
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(log::LevelFilter::Info)
                .max_file_size(5 * 1024 * 1024)
                .rotation_strategy(tauri_plugin_log::RotationStrategy::KeepSome(5))
                // `target` adds to a default file called Corneta, the same one where names ignore case.
                .targets([
                    tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::Stdout),
                    tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::LogDir {
                        file_name: Some("corneta".into()),
                    }),
                ])
                .build(),
        )
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init());
    #[cfg(windows)]
    let builder = builder.plugin(
        tauri_plugin_window_state::Builder::default()
            .with_state_flags(REMEMBERED_WINDOW)
            .skip_initial_state("main")
            .build(),
    );
    #[cfg(not(target_os = "linux"))]
    let builder = builder.plugin(tauri_plugin_autostart::init(
        tauri_plugin_autostart::MacosLauncher::LaunchAgent,
        Some(vec![AUTOSTART_ARG]),
    ));
    let builder = if shortcut::uses_desktop_shortcuts() {
        builder
    } else {
        builder.plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state == tauri_plugin_global_shortcut::ShortcutState::Pressed {
                        if let Some(action) = shortcut::action_for(shortcut) {
                            shortcut::dispatch(app, action);
                        }
                    }
                })
                .build(),
        )
    };
    // Store and contributor builds must not replace themselves with an NSIS release.
    #[cfg(not(any(corneta_contributor, corneta_store)))]
    let builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
    #[cfg(target_os = "macos")]
    let builder = builder
        .enable_macos_default_menu(false)
        .on_menu_event(mac_menu::run);
    // Wayland knows the display of a window only once it is on screen.
    #[cfg(target_os = "linux")]
    let builder = builder.on_page_load(|webview, load| {
        let main = webview.label() == "main" && load.event() == PageLoadEvent::Finished;
        if main && linux_desktop::uses_wayland() {
            let window = webview.get_webview_window("main");
            if let Some(window) = window.filter(|w| w.is_visible().unwrap_or(false)) {
                clamp_window_to_screen(&window);
            }
        }
    });
    builder
        .manage(AppState {
            config_cache: Default::default(),
            config_edits: Default::default(),
            recovery: Default::default(),
            active_session: Default::default(),
            show_main_on_startup: AtomicBool::new(
                with_game_chat || !is_login_launch(std::env::args_os()),
            ),
            quit_dialog_open: AtomicBool::new(false),
            engine: Mutex::new(engine::EngineRuntime::default()),
            chat: Mutex::new(chat::ChatRuntime::default()),
            alerts: Mutex::new(alerts::AlertRuntime::default()),
            oauth: Mutex::new(auth::OauthConfig::default()),
            studio: Mutex::new(studio::StudioServer::default()),
            overlay: Mutex::new(overlay::OverlayServer::default()),
            counters: counters::Counters::default(),
            deck: deck::DeckRuntime::default(),
            phone_camera: phone_camera::PhoneCamera::default(),
            telemetry: telemetry::TelemetryRuntime::default(),
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_config,
            commands::take_config_notice,
            commands::obs_environment,
            commands::obs_captured_game,
            commands::obs_scenes,
            commands::obs_scene_pictures,
            commands::open_obs,
            commands::pick_ingest_port,
            commands::run_rehearsal,
            commands::cancel_rehearsal,
            commands::save_config,
            commands::set_key,
            commands::clear_key,
            commands::forget_key,
            commands::has_key,
            commands::detect_encoders,
            commands::test_upload,
            commands::set_autostart,
            commands::obs_autoconfigure,
            commands::obs_stream,
            commands::obs_video_check,
            commands::obs_video_apply,
            commands::obs_video_undo,
            commands::start_engine,
            commands::stop_engine,
            updater::install_update,
            updater::check_store_update,
            updater::install_store_update,
            updater::notify_update_available,
            updater::update_installing,
            commands::join_target,
            commands::set_target_paused,
            commands::retry_target,
            commands::reencode_target,
            commands::set_force_brb,
            commands::latest_session_ended_at,
            commands::dropped_live,
            commands::end_dropped_live,
            commands::list_sessions,
            commands::list_lives,
            commands::set_session_pinned,
            commands::session_revisions,
            commands::read_session,
            commands::read_session_chat,
            commands::read_session_bytes,
            commands::set_session_aside,
            commands::delete_session,
            commands::open_sessions_dir,
            commands::record_check_dir,
            commands::record_pick_dir,
            commands::record_test,
            commands::record_retry,
            replay_commands::record_video_url,
            replay_commands::release_record_video,
            replay_commands::record_video_stats,
            replay_commands::recording_replay_status,
            replay_commands::prepare_recording_replay,
            commands::set_session_offset,
            commands::delete_session_recordings,
            commands::open_recording_folder,
            commands::add_session_marker,
            commands::clip_only_copied,
            commands::export_clip_slices,
            commands::export_clips_batch,
            commands::cancel_clips_batch,
            commands::open_clips_export_folder,
            commands::open_external,
            commands::chat_history,
            question_voice::read_question,
            question_voice::set_question_listening,
            commands::chat_start,
            commands::chat_stop,
            commands::chat_running,
            commands::chat_send,
            auth::set_oauth_config,
            auth::account_save_own_credentials,
            auth::account_clear_own_credentials,
            auth::account_use_official,
            auth::account_use_own_credentials,
            auth::auth_status,
            auth::account_chat_channels,
            auth::account_login_start,
            auth::account_logout,
            auth::account_fetch_stream_key,
            platforms::youtube::account::youtube_broadcast_recovery_status,
            platforms::youtube::account::youtube_retry_broadcast_cleanup,
            platforms::youtube::account::youtube_acknowledge_unknown_broadcast,
            stream_info::set_stream_info,
            stream_info::stream_tags,
            stream_cover::pick_stream_cover,
            stream_cover::stream_cover,
            auth::search_stream_categories,
            auth::chat_moderate,
            commands::alerts_start,
            commands::alerts_stop,
            commands::open_chat_window,
            commands::game_chat,
            commands::set_game_chat,
            commands::open_through_x11,
            commands::reopen_for_game_chat,
            commands::obs_set_stream,
            commands::test_target,
            platforms::youtube::chat::youtube_key_check,
            commands::alert_test,
            commands::open_logs_dir,
            commands::export_diagnostics,
            commands::support_summary,
            commands::register_shortcut,
            commands::uses_desktop_shortcuts,
            commands::text_held_back,
            commands::has_tray,
            commands::can_pin_windows,
            commands::open_window_menu,
            commands::manage_desktop_shortcuts,
            commands::obs_check,
            commands::mark_moment,
            commands::deck_status,
            commands::deck_pair_start,
            commands::deck_pair_answer,
            commands::deck_device_remove,
            commands::deck_request_done,
            commands::camera_status,
            commands::camera_link,
            commands::camera_replace_link,
            commands::camera_obs_add_source,
            commands::export_config,
            commands::import_config,
            commands::save_text_file,
            commands::save_brb_slate,
            commands::brb_slate_needs_refresh,
            commands::set_brb_slate,
            commands::clear_brb_slate,
            commands::get_brb_slate_preview,
            commands::live_pause_picture,
            commands::capture_frame,
            commands::mesa_start_server,
            commands::mesa_stop_server,
            commands::mesa_obs_add_source,
            commands::mesa_obs_asleep,
            commands::mesa_obs_remove_source,
            commands::overlay_start,
            commands::overlay_stop,
            commands::overlay_status,
            commands::overlay_test,
            commands::overlay_chat_test,
            commands::overlay_highlight_message,
            commands::overlay_clear_highlight,
            commands::overlay_active_highlight,
            commands::overlay_highlight_test,
            commands::overlay_obs_add_source,
            commands::overlay_obs_update_source,
            overlay_fonts::installed_fonts,
            overlay_media::overlay_media_pick,
            overlay_media::overlay_media,
            commands::list_counters,
            commands::change_counter,
            commands::set_counter,
            commands::open_privacy_settings,
            telemetry::telemetry_status,
            telemetry::telemetry_set_consent,
            telemetry::telemetry_regenerate_id,
        ])
        .setup(move |app| {
            #[cfg(target_os = "linux")]
            game_chat::look_at_desktop();
            i18n::apply_setting(&config::load(app.handle()).settings.language);
            let previous_exit = telemetry::mark_boot_started(app.handle());
            let telemetry_state = &app.state::<AppState>().telemetry;
            telemetry_state.initialize(app.handle());
            telemetry::install_panic_hook(app.handle().clone());
            telemetry_state.capture_app_started(&previous_exit, startup_started.elapsed());
            // Collect orphaned recordings after interrupted sessions, without blocking startup on disk I/O.
            {
                let handle = app.handle().clone();
                // Read before the window can delete anything: that one still has its way back.
                let left = session::left_aside(&handle);
                std::thread::spawn(move || {
                    session::recover_incomplete_sessions(&handle);
                    commands::watch_dropped_live(&handle);
                    remove_retired_ocr_models(&handle);
                    let cfg = config::load(&handle);
                    stream_cover::remove_unused(&handle, &cfg);
                    overlay_media::remove_unused(&handle, &cfg);
                    let dir = recorder::resolve_dir(&handle, &cfg.settings.record_video_dir);
                    if let Some(dir) = dir.as_deref() {
                        recorder::remove_orphan_temporaries(dir);
                    }
                    session::delete_left_aside(&handle, left);
                    // Only going live applies the space limit: Reports first warns about what leaves.
                    session::prune_videos(&handle, dir.as_deref(), u64::MAX);
                });
            }
            #[cfg(target_os = "macos")]
            {
                mac_menu::show(app.handle());
                answer_native_quit(app.handle());
                commands::notify_in_front();
                job::work_in_background();
            }
            #[cfg(target_os = "linux")]
            if let Some(name) = linux_desktop::graphics_variable() {
                log::info!("graphics: {name}=1 because of the NVIDIA driver");
            }
            #[cfg(target_os = "linux")]
            if linux_desktop::opens_through_x11() == Some(true) {
                let wayland = linux_desktop::uses_wayland();
                log::info!(
                    "display: asked for X11, to keep the chat over a game; Wayland: {wayland}"
                );
            }
            if let Some(w) = app.get_webview_window("main") {
                permissions::grant_page_permissions(&w);
                #[cfg(target_os = "linux")]
                linux_desktop::reload_after_crash(&w);
                #[cfg(windows)]
                {
                    restore_main_window(&w);
                    clamp_window_to_screen(&w);
                }
                #[cfg(not(windows))]
                {
                    let main = app.config().app.windows.first();
                    let least = main.and_then(|main| main.min_width.zip(main.min_height));
                    window_memory::restore(&w, least.unwrap_or_default());
                }
                // Before the window shows, so that it does not open at one size and jump to another.
                let settings = config::load(app.handle()).settings;
                text_size::choose(app.handle(), &settings.text_size);
            }
            if app
                .state::<AppState>()
                .show_main_on_startup
                .load(Ordering::Acquire)
            {
                show_main(app.handle());
            } else if let Some(w) = app.get_webview_window("main") {
                page_visibility::sync(&w);
            }
            #[cfg(not(corneta_store))]
            if config::load(app.handle()).settings.autostart {
                #[cfg(target_os = "linux")]
                if let Err(error) = commands::set_autostart(app.handle().clone(), true) {
                    log::warn!("autostart: could not refresh the login entry: {error}");
                }
                #[cfg(not(target_os = "linux"))]
                {
                    use tauri_plugin_autostart::ManagerExt;
                    let handle = app.handle().clone();
                    std::thread::spawn(move || {
                        #[cfg(target_os = "macos")]
                        let outdated = mac_install::login_entry_is_outdated(&handle);
                        #[cfg(not(target_os = "macos"))]
                        let outdated = matches!(handle.autolaunch().is_enabled(), Ok(false));
                        if outdated && config::load(&handle).settings.autostart {
                            if let Err(error) = handle.autolaunch().enable() {
                                log::warn!(
                                    "autostart: could not register the login entry: {error}"
                                );
                            }
                        }
                    });
                }
            }
            // Start enabled overlays at boot so persisted OBS sources reconnect before a stream begins.
            {
                let cfg = config::load(app.handle());
                overlay::publish_style(&cfg.settings);
                counters::publish(app.handle(), &cfg);
                if cfg.settings.overlay_enabled {
                    let handle = app.handle().clone();
                    let port = cfg.settings.overlay_port as u16;
                    tauri::async_runtime::spawn(async move {
                        let st = handle.state::<AppState>();
                        if let Err(e) = overlay::start(&st.overlay, Some(&handle), port).await {
                            log::warn!("overlay: {e}");
                        }
                    });
                }
            }
            // What phones reach opens on the home network only when the streamer turned it on.
            tauri::async_runtime::spawn(deck::sync(app.handle().clone()));
            tauri::async_runtime::spawn(phone_camera::sync(app.handle().clone()));
            // The frontend registers shortcuts so registration errors can be shown to the user.
            if let Some(icon) = app.default_window_icon().cloned() {
                let show = MenuItem::with_id(app, "show", Msg::TrayOpen.now(), true, None::<&str>)?;
                let quit = MenuItem::with_id(app, "quit", Msg::TrayQuit.now(), true, None::<&str>)?;
                let menu = Menu::with_items(app, &[&show, &quit])?;
                app.manage(NativeMenu { show, quit });

                TrayIconBuilder::with_id("corneta-tray")
                    .icon(icon)
                    .tooltip("Corneta")
                    .menu(&menu)
                    .show_menu_on_left_click(false)
                    .on_menu_event(|app, event| match event.id.as_ref() {
                        "show" => show_main(app),
                        "quit" => request_quit(app),
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            show_main(tray.app_handle());
                        }
                    })
                    .build(app)?;
            }
            if with_game_chat {
                game_chat::toggle(app.handle());
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            #[cfg(not(windows))]
            match event {
                tauri::WindowEvent::Resized(_) | tauri::WindowEvent::Moved(_) => {
                    window_memory::changed(window);
                }
                tauri::WindowEvent::CloseRequested { .. } => {
                    window_memory::keep(window.app_handle(), window.label());
                }
                _ => {}
            }
            if window.label() == "main"
                && matches!(
                    event,
                    tauri::WindowEvent::Resized(_) | tauri::WindowEvent::ScaleFactorChanged { .. }
                )
            {
                text_size::fit(window.app_handle());
            }
            // Minimizing and restoring arrive as size changes; leaving the tray, only as focus.
            if matches!(
                event,
                tauri::WindowEvent::Resized(_) | tauri::WindowEvent::Focused(true)
            ) {
                if let Some(webview) = window.get_webview_window(window.label()) {
                    page_visibility::sync(&webview);
                }
            }
            if window.label() == "chat" {
                match event {
                    tauri::WindowEvent::Focused(true) => game_chat::focused(window.app_handle()),
                    tauri::WindowEvent::Destroyed => game_chat::closed(window.app_handle()),
                    tauri::WindowEvent::CloseRequested { api, .. } if game_chat::is_on() => {
                        // The size to keep may have been read by now, so it closes in a second try.
                        api.prevent_close();
                        game_chat::close(window.app_handle());
                    }
                    _ => {}
                }
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                // Only the main window hides to the tray; the floating chat closes normally.
                if window.label() != "main" {
                    return;
                }
                api.prevent_close();
                let app = window.app_handle();
                let cfg = config::load(app);
                if cfg.settings.minimize_to_tray
                    && tauri::async_runtime::block_on(commands::has_tray())
                {
                    let _ = window.hide();
                    #[cfg(target_os = "linux")]
                    window_memory::come_back_here(window);
                    if let Some(webview) = window.get_webview_window(window.label()) {
                        page_visibility::sync(&webview);
                    }
                    tray_hide_hint(app, engine_live(app));
                } else {
                    // An open chat would keep Corneta running with no way back to this window.
                    request_quit(app);
                }
            }
        })
        .build(context)
        .expect("failed to start Corneta")
        .run(|app, event| match event {
            #[cfg(target_os = "macos")]
            tauri::RunEvent::Reopen { .. } => request_main_window(app),
            tauri::RunEvent::ExitRequested { .. } => {
                game_chat::restore_frame(app);
                record_exit(app);
            }
            _ => {}
        });
}

#[cfg(test)]
mod tests {
    #[cfg(any(windows, target_os = "macos"))]
    pub(crate) fn bundled_ffmpeg() -> std::path::PathBuf {
        std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("binaries")
            .join(format!(
                "ffmpeg-{}{}",
                env!("CORNETA_BUILD_TARGET"),
                std::env::consts::EXE_SUFFIX
            ))
    }

    #[cfg(not(target_os = "macos"))]
    #[test]
    fn a_window_larger_than_the_screen_fits_beside_its_panels() {
        use tauri::{PhysicalPosition, PhysicalRect, PhysicalSize};
        let fit = |size: (u32, u32), screen_height, free: (i32, i32, u32, u32), scale| {
            super::fit_to_screen(
                PhysicalSize::new(size.0, size.1),
                screen_height,
                &PhysicalRect {
                    position: PhysicalPosition::new(free.0, free.1),
                    size: PhysicalSize::new(free.2, free.3),
                },
                scale,
            )
            .map(|(size, place)| (place.x, place.y, size.width, size.height))
        };
        let full_hd = (0, 0, 1920, 1040);
        assert_eq!(fit((1080, 800), 1080, full_hd, 1.0), None);
        // Windows keeps its margin above the taskbar.
        let laptop = (0, 0, 1366, 728);
        assert_eq!(
            fit((1080, 800), 768, laptop, 1.0),
            Some((143, 16, 1080, 696))
        );
        // Wayland reports the whole display, here the second one.
        let whole = (1920, 0, 1366, 768);
        assert_eq!(
            fit((1080, 800), 768, whole, 1.0),
            Some((2063, 36, 1080, 696))
        );
        let tiny = (0, 25, 800, 400);
        assert_eq!(fit((1080, 800), 500, tiny, 1.0), Some((0, 25, 800, 480)));
    }

    #[test]
    fn websocket_tls_has_a_crypto_provider() {
        super::install_tls_provider();
        let _ = rustls::ClientConfig::builder();
    }
}
