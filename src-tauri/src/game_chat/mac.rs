//! The chat is a panel of its own on macOS, so it already floats over apps in full screen.

use libc::c_void;
use tauri::{LogicalPosition, WebviewWindow};

use super::corner::{self, Area, Front};
pub use super::corner::{in_upper_half, next as next_corner};

unsafe extern "C" {
    fn corneta_chat_over_game(window: *mut c_void, on: bool);
    fn corneta_front_window(frame: *mut f64) -> bool;
    fn corneta_stay_behind(on: bool);
}

/// While this lives, no new page brings Corneta to the front.
pub struct Behind;

impl Behind {
    pub fn stay() -> Self {
        // SAFETY: the bridge only changes how the running app answers to a request to come to the front.
        unsafe { corneta_stay_behind(true) };
        Self
    }
}

impl Drop for Behind {
    fn drop(&mut self) {
        // SAFETY: as above.
        unsafe { corneta_stay_behind(false) };
    }
}

pub fn available() -> bool {
    true
}

pub fn draggable() -> bool {
    true
}

pub fn restyle(window: &WebviewWindow, on: bool, on_top: bool) -> tauri::Result<()> {
    // SAFETY: the window is alive, and this runs on the main thread.
    unsafe { corneta_chat_over_game(window.ns_window()?, on) };
    super::paint(window, !on)?;
    // The panel cannot take the keyboard by now, not even as it leaves the Dock.
    if on && window.is_minimized()? {
        window.unminimize()?;
    }
    if !on {
        window.set_always_on_top(on_top)?;
    }
    let at = bounds(window)?;
    let (x, y) = corner::settle(window, &at, on)?;
    if (x, y) != (at.left, at.top) {
        place(window, x, y)?;
    }
    Ok(())
}

pub fn bounds(window: &WebviewWindow) -> tauri::Result<Area> {
    let frame = crate::window_memory::frame(window).ok_or(tauri::Error::WindowNotFound)?;
    Ok(Area::from_points(
        frame.x,
        frame.y,
        frame.width,
        frame.height,
    ))
}

pub fn place(window: &WebviewWindow, x: i32, y: i32) -> tauri::Result<()> {
    window.set_position(LogicalPosition::new(x, y))
}

pub fn front(_chat: &WebviewWindow) -> Option<Front> {
    let mut frame = [0.0; 4];
    // SAFETY: the bridge writes four numbers.
    let found = unsafe { corneta_front_window(frame.as_mut_ptr()) };
    let [x, y, width, height] = frame;
    found.then(|| Front {
        at: Area::from_points(x, y, width, height),
        ordinary: false,
    })
}
