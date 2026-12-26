//! Opens each window where it was left, on macOS and Linux. On Windows the window-state plugin does it.
//!
//! The plugin keeps pixels, so on macOS a window left on a common display beside a Retina one would come
//! back at half its size or out of sight, and it takes a maximized window without a title bar for a normal
//! one. On X11 it would save a corner of the display, because Tauri can ask for the place of a window
//! before the window manager puts it there.

use std::collections::BTreeMap;
use std::io::Write as _;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, LogicalPosition, LogicalSize, Manager, Monitor, WebviewWindow};

/// A window passes through many sizes while it is dragged or grows to fill the display.
const SETTLES_IN: Duration = Duration::from_millis(500);

/// The windows that changed since their place was saved, and when.
static CHANGED: Mutex<BTreeMap<String, Instant>> = Mutex::new(BTreeMap::new());

/// Counts in points, which mean the same on every display.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Frame {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

/// `frame` is the one that a maximized window goes back to.
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
struct Place {
    frame: Option<Frame>,
    maximized: bool,
}

type Places = BTreeMap<String, Place>;

impl Frame {
    fn area_shared_with(&self, other: &Frame) -> f64 {
        let width = (self.x + self.width).min(other.x + other.width) - self.x.max(other.x);
        let height = (self.y + self.height).min(other.y + other.height) - self.y.max(other.y);
        width.max(0.0) * height.max(0.0)
    }

    /// Whether enough of the title bar shows to drag the window by it.
    fn can_be_dragged_on(&self, display: &Frame) -> bool {
        let shown = (self.x + self.width).min(display.x + display.width) - self.x.max(display.x);
        let bar_ends = self.y + 36.0;
        shown >= 120.0 && self.y >= display.y && bar_ends <= display.y + display.height
    }
}

/// Call this before the window appears. `least` is the smallest size that its page supports.
pub fn restore(window: &WebviewWindow, least: (f64, f64)) {
    let opening = window.clone();
    let _ = window.run_on_main_thread(move || {
        let place = saved(opening.app_handle())
            .remove(opening.label())
            .unwrap_or_default();
        let (Ok(size), Ok(scale)) = (opening.inner_size(), opening.scale_factor()) else {
            return;
        };
        let new = size.to_logical::<f64>(scale);
        let displays = displays(&opening);
        if let Some((frame, maximized)) = arrange(place, (new.width, new.height), least, &displays)
        {
            let _ = opening.set_size(LogicalSize::new(frame.width, frame.height));
            let _ = opening.set_position(LogicalPosition::new(frame.x, frame.y));
            if maximized {
                let _ = opening.maximize();
            }
        }
    });
}

/// Call this after the window goes to the tray. A window manager of X11 would choose a new place for it
/// when it comes back, unless GTK asks for this one.
#[cfg(target_os = "linux")]
pub fn come_back_here(window: &tauri::Window) {
    let place = saved(window.app_handle()).remove(window.label());
    if let Some(frame) = place.and_then(|place| place.frame) {
        let _ = window.set_position(LogicalPosition::new(frame.x, frame.y));
    }
}

/// Saves the place of a window once it stops changing.
pub fn changed(window: &tauri::Window) {
    let label = window.label().to_string();
    let mut windows = CHANGED.lock().unwrap();
    if windows.insert(label.clone(), Instant::now()).is_some() {
        return;
    }
    let app = window.app_handle().clone();
    tauri::async_runtime::spawn(async move {
        loop {
            let Some(last) = CHANGED.lock().unwrap().get(&label).copied() else {
                return;
            };
            let rest = SETTLES_IN.saturating_sub(last.elapsed());
            if rest.is_zero() {
                break;
            }
            tokio::time::sleep(rest).await;
        }
        let handle = app.clone();
        let _ = app.run_on_main_thread(move || keep(&handle, &label));
    });
}

/// Saves the place of a window that is about to go away. Without a change there is nothing to do.
pub fn keep(app: &AppHandle, label: &str) {
    if CHANGED.lock().unwrap().remove(label).is_none() {
        return;
    }
    let Some(current) = app.get_webview_window(label).as_ref().and_then(current) else {
        return;
    };
    let mut places = saved(app);
    let before = places.get(label).copied().unwrap_or_default();
    let place = Place {
        frame: current.frame.or(before.frame),
        ..current
    };
    if place == before {
        return;
    }
    places.insert(label.to_string(), place);
    if let Err(error) = save(app, &places) {
        log::warn!("windows: could not save where they are: {error}");
    }
}

pub fn keep_all(app: &AppHandle) {
    let windows: Vec<String> = CHANGED.lock().unwrap().keys().cloned().collect();
    for label in windows {
        keep(app, &label);
    }
}

fn file(app: &AppHandle) -> Option<PathBuf> {
    Some(app.path().app_config_dir().ok()?.join("windows.json"))
}

fn saved(app: &AppHandle) -> Places {
    file(app)
        .and_then(|path| std::fs::read(path).ok())
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

fn save(app: &AppHandle, places: &Places) -> std::io::Result<()> {
    let path = file(app).ok_or(std::io::ErrorKind::NotFound)?;
    std::fs::create_dir_all(path.parent().ok_or(std::io::ErrorKind::InvalidInput)?)?;
    let bytes = serde_json::to_vec_pretty(places)?;
    crate::config::replace_file(&path, |file| file.write_all(&bytes))
}

/// Nothing for a window that nobody sees: its size and place may be the ones from before it appeared.
fn current(window: &WebviewWindow) -> Option<Place> {
    let out_of_sight =
        !window.is_visible().ok()? || window.is_minimized().ok()? || window.is_fullscreen().ok()?;
    if out_of_sight {
        return None;
    }
    let maximized = window.is_maximized().ok()?;
    let frame = if maximized { None } else { frame(window) };
    // Wayland does not tell where a window is. Out of every display, it opens in the middle once Corneta
    // goes through X11, instead of in a corner.
    #[cfg(target_os = "linux")]
    let frame = if crate::linux_desktop::uses_wayland() {
        frame.map(|frame| Frame {
            x: -frame.width,
            y: -frame.height,
            ..frame
        })
    } else {
        frame
    };
    Some(Place { frame, maximized })
}

#[cfg(target_os = "macos")]
pub fn frame(window: &WebviewWindow) -> Option<Frame> {
    let scale = window.scale_factor().ok()?;
    let place = window.outer_position().ok()?.to_logical::<f64>(scale);
    let size = window.inner_size().ok()?.to_logical::<f64>(scale);
    Some(Frame {
        x: place.x,
        y: place.y,
        width: size.width,
        height: size.height,
    })
}

/// Tauri answers with what GTK told it during the last change, which can come before the window manager
/// puts the window in its place.
#[cfg(target_os = "linux")]
pub fn frame(window: &WebviewWindow) -> Option<Frame> {
    use gtk::prelude::GtkWindowExt as _;

    let window = window.gtk_window().ok()?;
    let ((x, y), (width, height)) = (window.position(), window.size());
    Some(Frame {
        x: x.into(),
        y: y.into(),
        width: width.into(),
        height: height.into(),
    })
}

/// The free part of each display, with the main one first.
fn displays(window: &WebviewWindow) -> Vec<Frame> {
    let mut displays = window.available_monitors().unwrap_or_default();
    #[cfg(target_os = "linux")]
    if crate::linux_desktop::uses_wayland() {
        // The desktop chooses the display, so a window keeps any size that fits on one of them.
        let area = |display: &Monitor| {
            let size = display.size().to_logical::<f64>(display.scale_factor());
            size.width * size.height
        };
        let largest = displays.iter().max_by(|a, b| area(a).total_cmp(&area(b)));
        return largest.map(free_part).into_iter().collect();
    }
    let main = window.primary_monitor().ok().flatten();
    let main = main.map(|display| *display.position());
    displays.sort_by_key(|display| Some(*display.position()) != main);
    displays.iter().map(free_part).collect()
}

fn free_part(display: &Monitor) -> Frame {
    // Wayland counts its panels as free space, so part of the height always stays out.
    #[cfg(target_os = "linux")]
    let panels = f64::from(crate::linux_desktop::uses_wayland()) * 72.0;
    #[cfg(target_os = "macos")]
    let panels = 0.0;
    let scale = display.scale_factor();
    let whole = display.size().to_logical::<f64>(scale);
    let place = display.work_area().position.to_logical::<f64>(scale);
    let size = display.work_area().size.to_logical::<f64>(scale);
    Frame {
        x: place.x,
        y: place.y,
        width: size.width,
        height: size.height.min(whole.height - panels),
    }
}

/// Where a window opens and whether it is maximized. Nothing when it can stay as it was created, with the
/// size `new`.
fn arrange(
    place: Place,
    new: (f64, f64),
    least: (f64, f64),
    displays: &[Frame],
) -> Option<(Frame, bool)> {
    let shown_on = |display: &Frame| {
        place
            .frame
            .map_or(0.0, |frame| frame.area_shared_with(display))
    };
    let display = displays.iter().reduce(|best, display| {
        if shown_on(display) > shown_on(best) {
            display
        } else {
            best
        }
    })?;
    let wanted = place.frame.map_or(new, |frame| {
        (frame.width.max(least.0), frame.height.max(least.1))
    });
    let (mut width, mut height) = (wanted.0.min(display.width), wanted.1.min(display.height));
    let fills = (width, height) == (display.width, display.height);
    if place.frame.is_none() && !place.maximized && (width, height) == new && !fills {
        return None;
    }
    if fills {
        // The button that restores the window needs a smaller size to go back to.
        width = least.0.min(display.width);
        height = least.1.min(display.height);
    }
    let mut opened = Frame {
        x: display.x + ((display.width - width) / 2.0).floor(),
        y: display.y + ((display.height - height) / 2.0).floor(),
        width,
        height,
    };
    if let Some(frame) = place.frame.filter(|_| shown_on(display) > 0.0 && !fills) {
        let kept = (frame.width, frame.height) == (width, height);
        (opened.x, opened.y) = if kept && frame.can_be_dragged_on(display) {
            (frame.x, frame.y)
        } else {
            let within = |at: f64, start: f64, room: f64| at.min(start + room).max(start);
            (
                within(frame.x, display.x, display.width - width),
                within(frame.y, display.y, display.height - height),
            )
        };
    }
    Some((opened, place.maximized || fills))
}

#[cfg(test)]
mod tests {
    use super::*;

    const NEW: (f64, f64) = (1080.0, 800.0);
    const LEAST: (f64, f64) = (920.0, 600.0);
    /// A MacBook with its menu bar and Dock, and a common display to the right of it.
    const MACBOOK: Frame = frame(0.0, 38.0, 1470.0, 843.0);
    const BESIDE: Frame = frame(1470.0, -100.0, 1920.0, 1080.0);
    /// The same MacBook in the mode with the largest text.
    const LARGE_TEXT: Frame = frame(0.0, 31.0, 1024.0, 677.0);

    const fn frame(x: f64, y: f64, width: f64, height: f64) -> Frame {
        Frame {
            x,
            y,
            width,
            height,
        }
    }

    fn opened(place: Option<Frame>, displays: &[Frame]) -> Option<(Frame, bool)> {
        let place = Place {
            frame: place,
            maximized: false,
        };
        arrange(place, NEW, LEAST, displays)
    }

    #[test]
    fn a_window_comes_back_on_the_display_where_it_was() {
        assert_eq!(opened(None, &[MACBOOK, BESIDE]), None);
        for left in [
            frame(120.0, 60.0, 1000.0, 640.0),
            frame(1600.0, 20.0, 1400.0, 900.0),
            // Someone parked it with only a part of its bar in view.
            frame(3100.0, 700.0, 1000.0, 640.0),
        ] {
            assert_eq!(
                opened(Some(left), &[MACBOOK, BESIDE]),
                Some((left, false)),
                "{left:?}"
            );
        }
    }

    #[test]
    fn a_window_whose_display_changed_opens_inside_the_one_that_is_left() {
        let beside = frame(1600.0, 20.0, 1400.0, 1000.0);
        assert_eq!(
            opened(Some(beside), &[MACBOOK]),
            Some((frame(35.0, 38.0, 1400.0, 843.0), false))
        );
        let low = frame(500.0, 860.0, 1000.0, 640.0);
        assert_eq!(
            opened(Some(low), &[MACBOOK]),
            Some((frame(470.0, 241.0, 1000.0, 640.0), false))
        );
        let above = frame(100.0, 10.0, 1000.0, 640.0);
        assert_eq!(
            opened(Some(above), &[MACBOOK]),
            Some((frame(100.0, 38.0, 1000.0, 640.0), false))
        );
        assert_eq!(opened(Some(above), &[]), None);
    }

    #[test]
    fn a_window_that_fills_a_small_display_can_still_be_restored() {
        let smaller = (frame(52.0, 69.0, 920.0, 600.0), true);
        assert_eq!(opened(None, &[LARGE_TEXT]), Some(smaller));
        let larger = frame(0.0, 38.0, 1300.0, 843.0);
        assert_eq!(opened(Some(larger), &[LARGE_TEXT]), Some(smaller));
        let tiny = frame(0.0, 0.0, 800.0, 528.0);
        assert_eq!(opened(None, &[tiny]), Some((tiny, true)));
    }

    #[test]
    fn a_maximized_window_keeps_the_size_that_it_goes_back_to() {
        let left = frame(120.0, 60.0, 1000.0, 640.0);
        let maximized = |frame| Place {
            frame,
            maximized: true,
        };
        assert_eq!(
            arrange(maximized(Some(left)), NEW, LEAST, &[MACBOOK]),
            Some((left, true))
        );
        assert_eq!(
            arrange(maximized(None), NEW, LEAST, &[MACBOOK]),
            Some((frame(195.0, 59.0, 1080.0, 800.0), true))
        );
    }

    #[test]
    fn a_window_never_opens_smaller_than_its_page_supports() {
        assert_eq!(
            opened(Some(frame(800.0, 50.0, 540.0, 400.0)), &[MACBOOK]),
            Some((frame(550.0, 50.0, 920.0, 600.0), false))
        );
    }

    #[test]
    fn places_are_saved_by_window() {
        let places = Places::from([(
            "chat".to_string(),
            Place {
                frame: Some(frame(-300.0, 25.5, 380.0, 600.0)),
                maximized: false,
            },
        )]);
        let bytes = serde_json::to_vec(&places).unwrap();
        assert_eq!(serde_json::from_slice::<Places>(&bytes).unwrap(), places);
    }
}
