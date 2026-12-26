//! Windows leaves the chat out of every capture and keeps it above a game in a borderless window.

use tauri::{PhysicalPosition, WebviewWindow};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, RECT, WPARAM};
use windows::Win32::UI::Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass};
use windows::Win32::UI::WindowsAndMessaging::{
    GetClassNameW, GetForegroundWindow, GetWindowRect, IsZoomed, SWP_NOACTIVATE, WINDOWPOS,
    WM_WINDOWPOSCHANGING,
};

pub use super::corner::{in_upper_half, next as next_corner};
use super::corner::{Area, Front};

/// Windows 10 2004 was the first to hide a window from captures instead of painting it black.
pub fn available() -> bool {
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

pub fn draggable() -> bool {
    true
}

pub fn restyle(window: &WebviewWindow, on: bool, on_top: bool) -> tauri::Result<()> {
    let _keep = Keep::on(window);
    if on && window.is_minimized()? {
        window.unminimize()?;
    }
    super::paint(window, !on)?;
    window.set_always_on_top(on || on_top)?;
    window.set_shadow(!on)?;
    window.set_focusable(!on)?;
    window.set_ignore_cursor_events(on)
}

pub fn bounds(window: &WebviewWindow) -> tauri::Result<Area> {
    let (at, size) = (window.outer_position()?, window.outer_size()?);
    Ok(Area {
        left: at.x,
        top: at.y,
        right: at.x + size.width as i32,
        bottom: at.y + size.height as i32,
    })
}

pub fn place(window: &WebviewWindow, x: i32, y: i32) -> tauri::Result<()> {
    window.set_position(PhysicalPosition::new(x, y))
}

pub fn front(_chat: &WebviewWindow) -> Option<Front> {
    let mut at = RECT::default();
    let mut class = [0; 16];
    // SAFETY: only reads the state of a window; one that is gone by now is an error.
    let (length, maximized) = unsafe {
        let window = GetForegroundWindow();
        GetWindowRect(window, &mut at).ok()?;
        (
            GetClassNameW(window, &mut class) as usize,
            IsZoomed(window).as_bool(),
        )
    };
    let desktop = matches!(
        &*String::from_utf16_lossy(&class[..length]),
        "Progman" | "WorkerW"
    );
    Some(Front {
        at: Area {
            left: at.left,
            top: at.top,
            right: at.right,
            bottom: at.bottom,
        },
        ordinary: desktop || maximized,
    })
}

const ID: usize = 0x6743;

/// The window library shows the window again after each change of style. Windows would then give it
/// the keyboard, and some games minimize when they lose it.
pub struct Keep(HWND);

impl Keep {
    /// Must run on the window's own thread, like the changes it covers.
    pub fn on(window: &WebviewWindow) -> Option<Self> {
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
