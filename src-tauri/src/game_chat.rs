//! The floating chat drawn over a game: only the messages show, clicks reach the game and viewers do
//! not see it. Only Windows can leave one window out of every capture, so the others do not offer it.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::window::Color;
use tauri::{AppHandle, Emitter, Manager, Webview, WebviewWindow};

use crate::commands::chat_window;

#[cfg(windows)]
mod corner;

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
}

pub fn state() -> GameChat {
    let over = OVER.lock().unwrap();
    GameChat {
        available: available(),
        on: over.is_some(),
        upper: over.as_ref().is_some_and(|over| over.upper),
    }
}

pub fn is_on() -> bool {
    OVER.lock().unwrap().is_some()
}

/// Windows 10 2004 was the first to hide a window from captures instead of painting it black.
#[cfg(windows)]
fn available() -> bool {
    use std::sync::LazyLock;
    use winreg::{enums::HKEY_LOCAL_MACHINE, RegKey};
    static BUILD: LazyLock<Option<u32>> = LazyLock::new(|| {
        RegKey::predef(HKEY_LOCAL_MACHINE)
            .open_subkey(r"SOFTWARE\Microsoft\Windows NT\CurrentVersion")
            .and_then(|key| key.get_value::<String, _>("CurrentBuildNumber"))
            .ok()?
            .parse()
            .ok()
    });
    BUILD.is_some_and(|build| build >= 19041)
}

#[cfg(not(windows))]
fn available() -> bool {
    false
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
    let (tx, rx) = tokio::sync::oneshot::channel();
    let target = window.clone();
    window
        .run_on_main_thread(move || {
            let _ = tx.send(restyle(&target, on, on_top));
        })
        .map_err(text)?;
    rx.await.map_err(text)?.map_err(text)?;
    if !on {
        window.set_content_protected(false).map_err(text)?;
    }
    Ok(())
}

fn text(error: impl std::fmt::Display) -> String {
    error.to_string()
}

fn restyle(window: &WebviewWindow, on: bool, on_top: bool) -> tauri::Result<()> {
    #[cfg(windows)]
    let _keep = keyboard::Keep::on(window);
    if on && window.is_minimized()? {
        window.unminimize()?;
    }
    paint(window, !on)?;
    window.set_always_on_top(on || on_top)?;
    window.set_shadow(!on)?;
    window.set_focusable(!on)?;
    window.set_ignore_cursor_events(on)?;
    #[cfg(windows)]
    note_change(window)?;
    Ok(())
}

#[cfg(windows)]
fn note_change(window: &WebviewWindow) -> tauri::Result<()> {
    let upper = corner::in_upper_half(window)?;
    if let Some(over) = OVER.lock().unwrap().as_mut() {
        over.upper = upper;
        over.changed = Instant::now();
    }
    Ok(())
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
#[cfg(windows)]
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
#[cfg(windows)]
pub fn next_corner(app: &AppHandle) {
    let Some(window) = app.get_webview_window("chat") else {
        return;
    };
    let target = window.clone();
    let _ = window.run_on_main_thread(move || {
        let _keep = keyboard::Keep::on(&target);
        if let Err(error) = corner::next(&target, is_on()).and_then(|()| note_change(&target)) {
            log::warn!("game chat: could not move the window: {error}");
        }
        let _ = target.emit("chat://game", state());
    });
}

/// Over a game the window never takes the keyboard by itself, so this is the streamer choosing it in
/// the taskbar.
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
    #[cfg(windows)]
    let _ = crate::shortcut::register(app, crate::shortcut::Action::ChatCorner, "");
    if OVER.lock().unwrap().take().is_some() {
        let _ = app.emit("chat://game", state());
    }
}

/// Before the window closes or the app quits, on the main thread. The size kept for the next time is
/// the one of the page, and over a game the page also covers the frame of the window: the chat would
/// come back larger each time.
pub fn restore_frame(app: &AppHandle) {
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
        let _ = window.close();
    }
}

/// The window library shows the window again after each change of style. Windows would then give it
/// the keyboard, and some games minimize when they lose it.
#[cfg(windows)]
mod keyboard {
    use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
    use windows::Win32::UI::Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass};
    use windows::Win32::UI::WindowsAndMessaging::{
        SWP_NOACTIVATE, WINDOWPOS, WM_WINDOWPOSCHANGING,
    };

    const ID: usize = 0x6743;

    pub struct Keep(HWND);

    impl Keep {
        /// Must run on the window's own thread, like the changes it covers.
        pub fn on(window: &tauri::WebviewWindow) -> Option<Self> {
            let hwnd = window.hwnd().ok()?;
            // SAFETY: the window is alive, belongs to this thread, and `drop` removes the hook before
            // the thread handles anything else.
            unsafe { SetWindowSubclass(hwnd, Some(without_activation), ID, 0) }
                .as_bool()
                .then_some(Self(hwnd))
        }
    }

    impl Drop for Keep {
        fn drop(&mut self) {
            // SAFETY: same window, thread and hook as in `on`.
            let _ = unsafe { RemoveWindowSubclass(self.0, Some(without_activation), ID) };
        }
    }

    unsafe extern "system" fn without_activation(
        hwnd: HWND,
        message: u32,
        wparam: WPARAM,
        lparam: LPARAM,
        _id: usize,
        _data: usize,
    ) -> LRESULT {
        if message == WM_WINDOWPOSCHANGING {
            // SAFETY: this message always carries a WINDOWPOS that the receiver may change.
            unsafe { (*(lparam.0 as *mut WINDOWPOS)).flags |= SWP_NOACTIVATE };
        }
        // SAFETY: hands the untouched arguments to the window's own procedure.
        unsafe { DefSubclassProc(hwnd, message, wparam, lparam) }
    }
}
