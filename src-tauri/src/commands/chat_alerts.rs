use super::OBS_WS_HOST;
use crate::chat;
use crate::i18n::Msg;
use crate::AppState;
use tauri::{AppHandle, Emitter, Manager, State};

#[tauri::command]
pub fn chat_history() -> (Vec<chat::ChatMessage>, Vec<chat::Alert>) {
    chat::history()
}

#[tauri::command]
pub fn chat_start(app: AppHandle) {
    chat::start_chat(&app);
    // Main and popout webviews maintain separate local chat state.
    let _ = app.emit("chat://running", true);
}

#[tauri::command]
pub fn chat_stop(app: AppHandle) {
    chat::stop_chat(&app);
    let _ = app.emit("chat://running", false);
}

/// Initial state for a new webview; chat://running carries subsequent changes.
#[tauri::command]
pub fn chat_running(app: AppHandle) -> bool {
    let st = app.state::<AppState>();
    let running = st.chat.lock().unwrap().running.clone();
    running.load(std::sync::atomic::Ordering::Relaxed)
}

// Provider HTTP requests must not block the event loop.
#[tauri::command]
pub async fn chat_send(
    app: AppHandle,
    text: String,
    sources: Option<Vec<String>>,
    reply: Option<chat::ReplyTo>,
) -> Result<chat::SendReport, String> {
    tauri::async_runtime::spawn_blocking(move || chat::send_message(&app, &text, sources, reply))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn alerts_start(app: AppHandle) {
    crate::alerts::start_alerts(&app);
}

#[tauri::command]
pub fn alerts_stop(app: AppHandle) {
    crate::alerts::stop_alerts(&app);
}

// Webview creation must be async to avoid waiting on the Windows main thread from itself.
#[tauri::command]
pub async fn open_chat_window(app: AppHandle) -> Result<(), String> {
    crate::game_chat::set(&app, false).await?;
    if let Some(w) = app.get_webview_window("chat") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
        return Ok(());
    }
    chat_window(&app, false).map(drop)
}

/// Whether this system can draw the chat over a game, and whether it is there now.
#[tauri::command]
pub fn game_chat() -> crate::game_chat::GameChat {
    crate::game_chat::state()
}

#[tauri::command]
pub async fn set_game_chat(app: AppHandle, on: bool) -> Result<(), String> {
    crate::game_chat::set(&app, on).await
}

/// Takes effect the next time Corneta opens.
#[tauri::command]
pub fn open_through_x11(app: AppHandle, on: bool) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    crate::linux_desktop::request_x11(on.then_some(false)).map_err(|e| e.to_string())?;
    #[cfg(not(target_os = "linux"))]
    let _ = on;
    app.emit("chat://game", crate::game_chat::state())
        .map_err(|e| e.to_string())
}

/// Opens Corneta again through X11, with the chat already over the game.
#[tauri::command]
pub async fn reopen_for_game_chat(app: AppHandle) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    crate::updater::reopen(&app, || {
        crate::linux_desktop::request_x11(Some(true)).map_err(|e| e.to_string())
    })?;
    let _ = app;
    Ok(())
}

/// Over a game the window opens without taking the keyboard and already hidden from captures.
pub(crate) fn chat_window(
    app: &AppHandle,
    over_game: bool,
) -> Result<tauri::WebviewWindow, String> {
    let page = if over_game {
        "chat.html?game"
    } else {
        "chat.html"
    };
    let least = (300.0, 360.0);
    let mut window =
        tauri::WebviewWindowBuilder::new(app, "chat", tauri::WebviewUrl::App(page.into()))
            .title(Msg::WindowChatPopoutTitle.now())
            .inner_size(380.0, 600.0)
            .min_inner_size(least.0, least.1)
            .resizable(true)
            .always_on_top(true)
            .focused(!over_game)
            // The chat floats over other apps, and on macOS a click from one of them only activates it.
            .accept_first_mouse(true)
            .decorations(false)
            .background_throttling(tauri::utils::config::BackgroundThrottlingPolicy::Disabled);
    // WebView2 refuses windows of one app that start with different browser arguments.
    let main = app.config().app.windows.first();
    if let Some(args) = main.and_then(|main| main.additional_browser_args.as_deref()) {
        window = window.additional_browser_args(args);
    }
    // A window can only become see-through over a game if it was created that way, except on macOS.
    #[cfg(not(target_os = "macos"))]
    let window = window.transparent(crate::game_chat::available());
    #[cfg(windows)]
    let window = window.content_protected(over_game);
    #[cfg(target_os = "macos")]
    let behind = over_game.then(crate::game_chat::Behind::stay);
    // On Wayland, GTK takes its own frame out of the size of a window that opens visible.
    let show_later = cfg!(target_os = "linux");
    let window = window
        .visible(!show_later)
        .build()
        .map_err(|e| e.to_string())?;
    crate::permissions::grant_page_permissions(&window);
    #[cfg(target_os = "linux")]
    crate::linux_desktop::reload_after_crash(&window);
    #[cfg(not(windows))]
    crate::window_memory::restore(&window, least);
    #[cfg(target_os = "macos")]
    {
        float_over_full_screen(&window);
        // The page is created only when the main thread gets there, which is before this.
        let _ = window.run_on_main_thread(move || drop(behind));
    }
    #[cfg(not(target_os = "macos"))]
    if !over_game && crate::game_chat::available() {
        crate::game_chat::paint(&window, true).map_err(|e| e.to_string())?;
    }
    // Over a game it appears as the change of its style ends.
    if show_later && !over_game {
        window.show().map_err(|e| e.to_string())?;
    }
    Ok(window)
}

/// While pinned, the chat follows whoever plays or works in full screen.
#[cfg(target_os = "macos")]
fn float_over_full_screen(window: &tauri::WebviewWindow) {
    unsafe extern "C" {
        fn corneta_float_chat(window: *mut libc::c_void);
    }
    // SAFETY: Tauri hands over the live NSWindow of this page on the main thread.
    let _ = window.with_webview(|webview| unsafe { corneta_float_chat(webview.ns_window()) });
}

/// Probe once without starting the persistent alert connection.
#[tauri::command]
pub async fn alert_test(app: AppHandle, source_id: String) -> Result<String, String> {
    let cfg = crate::config::load(&app);
    let src = cfg
        .settings
        .alert_sources
        .into_iter()
        .find(|s| s.id == source_id)
        .ok_or_else(|| Msg::AlertSourceNotFound.now())?;
    tauri::async_runtime::spawn_blocking(move || {
        let token = crate::keys::get_key(&format!("alert_{}", src.id))
            .filter(|t| !t.trim().is_empty())
            .ok_or_else(|| Msg::AlertSourcePasteTokenFirst.now())?;
        let kind = src.kind;
        crate::alerts::probe_alert(&kind, &token)
    })
    .await
    .map_err(|e| format!("join: {e}"))?
    .map(|_| Msg::AlertSourceTokenOk.now())
}

// Persisted OBS input name; changing it would create a duplicate source.
const OVERLAY_OBS_SOURCE: &str = "Corneta · Alertas";

#[tauri::command]
pub async fn overlay_start(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<crate::overlay::OverlayInfo, String> {
    let port = crate::config::load(&app).settings.overlay_port as u16;
    crate::overlay::start(&state.overlay, Some(&app), port)
        .await
        .map_err(|error| error.message(crate::i18n::locale()))
}

#[tauri::command]
pub fn overlay_stop(state: State<'_, AppState>) {
    crate::overlay::stop(&state.overlay);
}

#[tauri::command]
pub fn overlay_status(state: State<'_, AppState>) -> Option<crate::overlay::OverlayInfo> {
    crate::overlay::info(&state.overlay)
}

// Preview alerts bypass session recording and the main alert panel.
#[tauri::command]
pub fn overlay_test(state: State<'_, AppState>, alert: Option<chat::Alert>) {
    let demo = alert.unwrap_or_else(|| chat::Alert {
        id: "overlay-test".into(),
        platform: "twitch".into(),
        source: Msg::OverlayDemoSource.now(),
        kind: "subgift".into(),
        user: "fulano_dtal".into(),
        amount: Some(5.0),
        currency: None,
        tier: None,
        message: Some(Msg::OverlayDemoAlertMessage.now()),
        fragments: Vec::new(),
        ts: 0,
        ..Default::default()
    });
    crate::overlay::push(&state.overlay, &demo);
}

#[tauri::command]
pub fn overlay_chat_test(state: State<'_, AppState>) {
    let ts = chat::now_ms();
    let demo = chat::ChatMessage {
        // A page shows each message once, and the streamer tests again after every change.
        id: format!("overlay-chat-test-{ts}"),
        platform: "twitch".into(),
        source: Msg::OverlayDemoSource.now(),
        author: "fulano_dtal".into(),
        author_id: None,
        native_id: None,
        color: Some("#ffb323".into()),
        text: Msg::OverlayDemoChatText.now(),
        fragments: vec![
            chat::ChatFragment {
                kind: "text".into(),
                text: Some(Msg::OverlayDemoChatTextFragment.now()),
                url: None,
                ..Default::default()
            },
            chat::ChatFragment {
                kind: "emote".into(),
                text: Some("Kappa".into()),
                url: Some("https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/2.0".into()),
                ..Default::default()
            },
        ],
        badges: vec![chat::ChatBadge {
            label: "sub".into(),
            kind: "subscriber".into(),
            ..Default::default()
        }],
        ts,
        ..Default::default()
    };
    crate::overlay::push_chat(&state.overlay, &demo);
}

#[tauri::command]
pub fn overlay_highlight_message(
    app: AppHandle,
    state: State<'_, AppState>,
    message: chat::ChatMessage,
) -> chat::ChatMessage {
    let dur_secs = crate::config::load(&app)
        .settings
        .overlay_highlight_duration_secs;
    let duration_ms = (dur_secs > 0).then_some(dur_secs.saturating_mul(1000));
    let shown = crate::overlay::show_highlight(&state.overlay, message, duration_ms);
    let _ = app.emit("overlay://highlight", Some(&shown));
    crate::overlay::expire_highlight(&app, duration_ms);
    crate::deck::notify_highlight_changed(&app);
    shown
}

#[tauri::command]
pub fn overlay_clear_highlight(app: AppHandle, state: State<'_, AppState>) {
    crate::overlay::clear_highlight(&state.overlay);
    let _ = app.emit("overlay://highlight", Option::<chat::ChatMessage>::None);
    crate::deck::notify_highlight_changed(&app);
}

#[tauri::command]
pub fn overlay_active_highlight(state: State<'_, AppState>) -> Option<chat::ChatMessage> {
    crate::overlay::active_highlight(&state.overlay)
}

#[tauri::command]
pub fn overlay_highlight_test(app: AppHandle, state: State<'_, AppState>) {
    let demo = chat::ChatMessage {
        id: "overlay-highlight-test".into(),
        platform: "twitch".into(),
        source: Msg::OverlayDemoSource.now(),
        author: "fulano_dtal".into(),
        author_id: None,
        native_id: None,
        color: Some("#ffb323".into()),
        text: Msg::OverlayDemoChatText.now(),
        fragments: vec![
            chat::ChatFragment {
                kind: "text".into(),
                text: Some(Msg::OverlayDemoChatTextFragment.now()),
                url: None,
                ..Default::default()
            },
            chat::ChatFragment {
                kind: "emote".into(),
                text: Some("Kappa".into()),
                url: Some("https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/2.0".into()),
                ..Default::default()
            },
        ],
        badges: vec![chat::ChatBadge {
            label: "sub".into(),
            kind: "subscriber".into(),
            ..Default::default()
        }],
        ts: 0,
        ..Default::default()
    };
    let _ = overlay_highlight_message(app, state, demo);
}

#[tauri::command]
pub fn list_counters(app: AppHandle) -> Vec<crate::counters::CounterState> {
    crate::counters::list(&app, &crate::config::load(&app))
}

#[tauri::command]
pub async fn change_counter(app: AppHandle, id: String, delta: i64) -> Result<u32, String> {
    update_counter(app, id, crate::counters::Change::By(delta)).await
}

#[tauri::command]
pub async fn set_counter(app: AppHandle, id: String, value: u32) -> Result<u32, String> {
    update_counter(app, id, crate::counters::Change::To(value)).await
}

async fn update_counter(
    app: AppHandle,
    id: String,
    change: crate::counters::Change,
) -> Result<u32, String> {
    tauri::async_runtime::spawn_blocking(move || crate::counters::change(&app, &id, change))
        .await
        .map_err(|e| e.to_string())?
}

/// How many sources in OBS had this overlay under an older address.
#[tauri::command]
pub async fn overlay_obs_update_source(app: AppHandle, url: String) -> Result<usize, String> {
    let configured = crate::config::load(&app).settings.obs_password;
    tauri::async_runtime::spawn_blocking(move || {
        let (port, password) = crate::obs_env::connection(&configured);
        crate::obs::update_browser_sources(OBS_WS_HOST, port, &password, &url)
    })
    .await
    .map_err(|e| format!("join: {e}"))?
}

#[tauri::command]
pub async fn overlay_obs_add_source(
    app: AppHandle,
    state: State<'_, AppState>,
    url: String,
    source_name: Option<String>,
) -> Result<(), String> {
    let configured = crate::config::load(&app).settings.obs_password;
    let name = source_name
        .filter(|n| !n.trim().is_empty())
        .unwrap_or_else(|| OVERLAY_OBS_SOURCE.to_string());
    let page = url.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let (port, password) = crate::obs_env::connection(&configured);
        // The chat overlay used to be added under the alerts' name.
        let path = tauri::Url::parse(&url)
            .map(|url| url.path().to_owned())
            .unwrap_or_default();
        if path == crate::overlay::CHAT_PATH && name != OVERLAY_OBS_SOURCE {
            crate::obs::rename_browser_source(
                OBS_WS_HOST,
                port,
                &password,
                OVERLAY_OBS_SOURCE,
                &name,
                &path,
            )?;
        }
        crate::obs::add_or_update_browser_source(
            OBS_WS_HOST,
            port,
            &password,
            &name,
            &url,
            1920,
            1080,
        )
    })
    .await
    .map_err(|e| format!("join: {e}"))??;
    if cfg!(target_os = "macos") {
        crate::overlay::added_to_obs(&state.overlay, &page);
    }
    Ok(())
}
