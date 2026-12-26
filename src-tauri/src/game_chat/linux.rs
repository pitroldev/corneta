//! Each kind of Linux desktop has a way of its own to keep the chat above a game in full screen.

use std::sync::OnceLock;

use gtk::prelude::WidgetExt as _;
use tauri::WebviewWindow;

use super::corner;

mod layer;
mod x11;

pub use x11::{bounds, front, place};

#[derive(Clone, Copy, PartialEq)]
enum Way {
    X11,
    Layer,
}

static WAY: OnceLock<Option<Way>> = OnceLock::new();

/// Must run on the main thread, the only one where GTK answers, before anything asks for the chat.
pub fn look_at_desktop() {
    let way = if !crate::linux_desktop::uses_wayland() {
        Some(Way::X11)
    } else {
        layer::supported().then_some(Way::Layer)
    };
    let _ = WAY.set(way);
}

fn way() -> Option<Way> {
    WAY.get().copied().flatten()
}

pub fn available() -> bool {
    way().is_some()
}

/// What opens the way on a desktop that leaves none, such as GNOME on Wayland.
pub fn opens_through_x11() -> Option<bool> {
    // A desktop with a way of its own never needs it, unless Corneta already opened like this.
    if way() == Some(Way::Layer) {
        return None;
    }
    crate::linux_desktop::opens_through_x11()
}

pub fn draggable() -> bool {
    way() != Some(Way::Layer)
}

/// Takes the chat off the screen, which has to happen before `restyle`.
pub async fn withdraw(window: &WebviewWindow) -> Result<(), String> {
    match way() {
        Some(Way::X11) => x11::withdraw(window).await,
        _ => Ok(()),
    }
}

pub fn restyle(window: &WebviewWindow, on: bool, on_top: bool) -> tauri::Result<()> {
    match way() {
        Some(Way::Layer) if on => layer::put_over(window),
        Some(Way::Layer) => {
            layer::take_back(window)?;
            super::paint(window, true)?;
            window.gtk_window().map(|chat| chat.show_all())
        }
        _ => x11::restyle(window, on, on_top),
    }
}

/// Gives the window its page back, without which it cannot close.
pub fn before_close(window: &WebviewWindow) {
    if way() == Some(Way::Layer) {
        let _ = layer::take_back(window);
    }
}

pub fn next_corner(window: &WebviewWindow, over_game: bool) -> tauri::Result<bool> {
    match way() {
        Some(Way::Layer) => Ok(layer::next_corner()),
        _ => corner::next(window, over_game),
    }
}

pub fn in_upper_half(window: &WebviewWindow) -> tauri::Result<bool> {
    match way() {
        Some(Way::Layer) => Ok(layer::in_upper_half()),
        _ => corner::in_upper_half(window),
    }
}
