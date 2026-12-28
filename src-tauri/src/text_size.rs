//! The size of the letters: how much the main window is zoomed, which its own size holds back.

use std::sync::Mutex;

use tauri::{AppHandle, Emitter, Manager};

pub const NORMAL: &str = "normal";

/// The least a screen needs to show everything, in its own pixels.
const LEAST: (f64, f64) = (830.0, 540.0);

struct Zoom {
    wanted: f64,
    applied: f64,
    held_back: bool,
}

static ZOOM: Mutex<Zoom> = Mutex::new(Zoom {
    wanted: 1.0,
    applied: 1.0,
    held_back: false,
});

fn zoom() -> std::sync::MutexGuard<'static, Zoom> {
    ZOOM.lock().unwrap_or_else(|error| error.into_inner())
}

fn zoom_of(size: &str) -> Option<f64> {
    match size {
        NORMAL => Some(1.0),
        "larger" => Some(1.15),
        "largest" => Some(1.3),
        _ => None,
    }
}

pub fn is_known(size: &str) -> bool {
    zoom_of(size).is_some()
}

/// Whether the window is too small for the chosen size.
pub fn held_back() -> bool {
    zoom().held_back
}

/// As much of the zoom as this window has room for.
fn fitting(wanted: f64, (width, height): (f64, f64)) -> f64 {
    let room = (width / LEAST.0).min(height / LEAST.1);
    // Hundredths, so that dragging the edge of the window does not redraw at every pixel.
    wanted.min((room * 100.0).floor() / 100.0).max(1.0)
}

/// Any thread can save the settings, and it must not wait for the one that draws the window.
pub fn choose(app: &AppHandle, size: &str) {
    zoom().wanted = zoom_of(size).unwrap_or(1.0);
    let handle = app.clone();
    if let Err(error) = app.run_on_main_thread(move || fit(&handle)) {
        log::warn!("window: could not schedule the size of the letters: {error}");
    }
}

/// Zooms the main window to the chosen size, or to what fits in it now.
pub fn fit(app: &AppHandle) {
    let wanted = {
        let zoom = zoom();
        if zoom.wanted == 1.0 && zoom.applied == 1.0 && !zoom.held_back {
            return;
        }
        zoom.wanted
    };
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let (Ok(inner), Ok(scale)) = (window.inner_size(), window.scale_factor()) else {
        return;
    };
    // A minimized window has no size on Windows.
    if inner.width == 0 || inner.height == 0 {
        return;
    }
    let inner = inner.to_logical::<f64>(scale);
    let next = fitting(wanted, (inner.width, inner.height));
    let held_back = next < wanted;
    let (before, was_held_back) = {
        let mut zoom = zoom();
        (
            std::mem::replace(&mut zoom.applied, next),
            std::mem::replace(&mut zoom.held_back, held_back),
        )
    };
    if held_back != was_held_back {
        let _ = app.emit_to("main", "text-size://held-back", held_back);
    }
    if next == before {
        return;
    }
    // Not while holding the zoom: a change of size on the way comes back to this function.
    if let Err(error) = window.set_zoom(next) {
        zoom().applied = before;
        log::warn!("window: could not change the size of the letters: {error}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_first_window_has_room_for_every_size() {
        for size in [NORMAL, "larger", "largest"] {
            let wanted = zoom_of(size).unwrap();
            assert_eq!(fitting(wanted, (1080.0, 800.0)), wanted, "{size}");
        }
        assert!(!is_known("enormous"));
    }

    #[test]
    fn a_small_window_holds_the_letters_back_and_never_shrinks_them() {
        let smallest = (920.0, 600.0);
        assert_eq!(fitting(1.0, smallest), 1.0);
        assert_eq!(fitting(1.15, smallest), 1.1);
        assert_eq!(fitting(1.3, smallest), 1.1);
        assert_eq!(fitting(1.3, (1920.0, 600.0)), 1.11);
        assert_eq!(fitting(1.3, (640.0, 480.0)), 1.0);
    }
}
