//! The floating chat drawn over a game: only the messages show and clicks reach the game. Windows also
//! leaves it out of every capture; elsewhere, viewers see it when OBS captures the whole screen.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::window::Color;
use tauri::{AppHandle, Emitter, Manager, Webview, WebviewWindow};

use crate::commands::chat_window;

mod corner;
#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "macos")]
mod mac;
#[cfg(windows)]
mod win;

#[cfg(target_os = "linux")]
use linux as system;
#[cfg(target_os = "macos")]
use mac as system;
#[cfg(windows)]
use win as system;

#[cfg(target_os = "linux")]
pub use linux::look_at_desktop;
#[cfg(target_os = "macos")]
pub use mac::Behind;
pub use system::available;

/// Same tone as the page behind the normal chat.
const PANEL: Color = Color(11, 8, 5, 255);
/// Focus that arrives this soon comes from the change itself, not from the streamer.
const SETTLE: Duration = Duration::from_secs(1);

struct Over {
    /// The last change made here, and not by the streamer.
    changed: Instant,
    /// Whether the window was on top of the others before.
    on_top: bool,
    upper: bool,
}

static OVER: Mutex<Option<Over>> = Mutex::new(None);

#[derive(Clone, Serialize)]
pub struct GameChat {
    available: bool,
    on: bool,
    /// In the upper half of the screen, where the messages start at the top of the window.
    upper: bool,
    /// Over a game it stays where the streamer left the window, instead of only in the corners.
    draggable: bool,
    /// Whether Corneta opens through X11, on a desktop where only that keeps the chat over a game.
    x11: Option<bool>,
}

pub fn state() -> GameChat {
    let over = OVER.lock().unwrap();
    GameChat {
        available: available(),
        on: over.is_some(),
        upper: over.as_ref().is_some_and(|over| over.upper),
        draggable: system::draggable(),
        #[cfg(target_os = "linux")]
        x11: linux::opens_through_x11(),
        #[cfg(not(target_os = "linux"))]
        x11: None,
    }
}

pub fn is_on() -> bool {
    OVER.lock().unwrap().is_some()
}

/// Puts the chat over the game, opening it without taking the keyboard from the game, or brings the
/// normal window back.
pub async fn set(app: &AppHandle, on: bool) -> Result<(), String> {
    if !available() || is_on() == on {
        return Ok(());
    }
    let open = app.get_webview_window("chat");
    let on_top = match (OVER.lock().unwrap().as_ref(), &open) {
        (Some(over), _) => over.on_top,
        (None, Some(window)) => window.is_always_on_top().unwrap_or(true),
        (None, None) => true,
    };
    // A new page asks for the state as soon as it loads.
    *OVER.lock().unwrap() = on.then(|| Over {
        changed: Instant::now(),
        on_top,
        upper: false,
    });
    let window = match open {
        Some(window) => Ok(window),
        None => chat_window(app, true),
    };
    let applied = match window {
        Ok(window) => apply(&window, on, on_top).await,
        Err(error) => Err(error),
    };
    if applied.is_err() {
        *OVER.lock().unwrap() = None;
    }
    let _ = app.emit("chat://game", state());
    applied
}

async fn apply(window: &WebviewWindow, on: bool, on_top: bool) -> Result<(), String> {
    // Hidden from captures for as long as it covers the game, including both changes.
    if on {
        window.set_content_protected(true).map_err(text)?;
    }
    #[cfg(target_os = "linux")]
    linux::withdraw(window).await?;
    on_main_thread(window, move |window| {
        system::restyle(window, on, on_top)?;
        note_change(system::in_upper_half(window)?);
        Ok(())
    })
    .await?;
    if !on {
        window.set_content_protected(false).map_err(text)?;
    }
    Ok(())
}

fn text(error: impl std::fmt::Display) -> String {
    error.to_string()
}

async fn on_main_thread<T: Send + 'static>(
    window: &WebviewWindow,
    work: impl FnOnce(&WebviewWindow) -> tauri::Result<T> + Send + 'static,
) -> Result<T, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    let target = window.clone();
    window
        .run_on_main_thread(move || {
            let _ = tx.send(work(&target));
        })
        .map_err(text)?;
    rx.await.map_err(text)?.map_err(text)
}

fn note_change(upper: bool) {
    if let Some(over) = OVER.lock().unwrap().as_mut() {
        over.upper = upper;
        over.changed = Instant::now();
    }
}

/// An opaque page lets the browser smooth its text for the screen, so only the chat over a game goes
/// without one.
pub fn paint(window: &WebviewWindow, opaque: bool) -> tauri::Result<()> {
    let Color(r, g, b, _) = PANEL;
    AsRef::<Webview>::as_ref(window).set_background_color(Some(Color(
        r,
        g,
        b,
        if opaque { 255 } else { 0 },
    )))
}

/// For the keyboard shortcut: creating a window must not happen on the thread that runs it.
pub fn toggle(app: &AppHandle) {
    change(app, !is_on());
}

fn change(app: &AppHandle, on: bool) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        if let Err(error) = set(&app, on).await {
            log::warn!("game chat: could not change the window: {error}");
        }
    });
}

/// For the keyboard shortcut, so the game keeps the keyboard here too.
pub fn next_corner(app: &AppHandle) {
    let Some(window) = app.get_webview_window("chat") else {
        return;
    };
    let target = window.clone();
    let _ = window.run_on_main_thread(move || {
        #[cfg(windows)]
        let _keep = win::Keep::on(&target);
        match system::next_corner(&target, is_on()) {
            Ok(upper) => note_change(upper),
            Err(error) => log::warn!("game chat: could not move the window: {error}"),
        }
        let _ = target.emit("chat://game", state());
    });
}

/// Over a game the window never takes the keyboard by itself, so this is the streamer choosing it in
/// the taskbar of Windows.
pub fn focused(app: &AppHandle) {
    let settled = OVER
        .lock()
        .unwrap()
        .as_ref()
        .is_some_and(|over| over.changed.elapsed() > SETTLE);
    if settled {
        change(app, false);
    }
}

pub fn closed(app: &AppHandle) {
    let _ = crate::shortcut::register(app, crate::shortcut::Action::ChatCorner, "");
    if OVER.lock().unwrap().take().is_some() {
        let _ = app.emit("chat://game", state());
    }
}

/// Before the window closes or the app quits, on the main thread. The size kept for the next time is
/// the one of the page, and over a game the page also covers the frame of the window: the chat would
/// come back larger each time. Only Windows gives this window a frame.
pub fn restore_frame(app: &AppHandle) {
    if !cfg!(windows) {
        return;
    }
    if let (true, Some(window)) = (is_on(), app.get_webview_window("chat")) {
        let _ = window.hide();
        let _ = window.set_shadow(true);
    }
}

/// Closes the chat that is over a game.
pub fn close(app: &AppHandle) {
    restore_frame(app);
    closed(app);
    if let Some(window) = app.get_webview_window("chat") {
        #[cfg(target_os = "linux")]
        linux::before_close(&window);
        let _ = window.close();
    }
}
