//! Takes the floating chat from corner to corner of the screen.

#[cfg(not(windows))]
use std::sync::Mutex;

use tauri::{Monitor, PhysicalPosition, PhysicalSize, WebviewWindow};

use super::system;

/// Right side, lower half; clockwise from the upper left.
type Corner = (bool, bool);
const CORNERS: [Corner; 4] = [(false, false), (true, false), (true, true), (false, true)];

/// In logical pixels. A window this close to a corner is already in it. The taskbar, which a game
/// covers, moves the lower corners by less than this.
const NEAR: f64 = 64.0;

/// A game in full screen on a MacBook leaves out the strip beside the camera.
const CAMERA: i32 = if cfg!(target_os = "macos") { 40 } else { 0 };

/// In the units that the system places windows by: pixels on Windows and points elsewhere.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Area {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

/// Where the chat was over the last game, and where it went as it left.
#[cfg(not(windows))]
static LEFT: Mutex<Option<[(i32, i32); 2]>> = Mutex::new(None);

/// The window in use.
pub struct Front {
    pub at: Area,
    /// The desktop, or a window that someone maximized. Both can be as large as the screen.
    pub ordinary: bool,
}

impl Area {
    pub fn from_points(x: f64, y: f64, width: f64, height: f64) -> Self {
        Self {
            left: x.round() as i32,
            top: y.round() as i32,
            right: (x + width).round() as i32,
            bottom: (y + height).round() as i32,
        }
    }
}

impl Front {
    /// As a game does.
    fn fills(&self, screen: &Area) -> bool {
        let below_the_camera = Area {
            top: screen.top + CAMERA,
            ..*screen
        };
        covers(&self.at, &below_the_camera) && !self.ordinary
    }
}

/// Goes to the nearest corner or, when the window is already there, to the next one. Tells whether it is
/// in the upper half of the screen now.
pub fn next(window: &WebviewWindow, over_game: bool) -> tauri::Result<bool> {
    if window.is_minimized()? {
        window.unminimize()?;
    }
    if window.is_maximized()? {
        window.unmaximize()?;
    }
    let Some(here) = window.current_monitor()? else {
        return Ok(false);
    };
    let front = system::front(window);
    // The chat follows a game to the screen it fills, but not other windows in use elsewhere.
    let there = match &front {
        Some(front) if over_game => filled_by(front, window)?,
        _ => None,
    }
    .unwrap_or_else(|| here.clone());
    let room = usable(&there, front.as_ref());
    let near = (NEAR * there.scale_factor() / pixels_per_unit(&there)) as i32;
    let Some(corner) = pick(
        &system::bounds(window)?,
        &usable(&here, front.as_ref()),
        &room,
        near,
    ) else {
        return in_upper_half(window);
    };
    // A screen with another scale changes the size of the window as it arrives.
    for _ in 0..2 {
        let (x, y) = origin(corner, &system::bounds(window)?, &room);
        system::place(window, x, y)?;
    }
    let (_, lower) = corner;
    Ok(!lower)
}

pub fn in_upper_half(window: &WebviewWindow) -> tauri::Result<bool> {
    let Some(monitor) = window.current_monitor()? else {
        return Ok(false);
    };
    let room = usable(&monitor, system::front(window).as_ref());
    let (_, lower) = nearest(&system::bounds(window)?, &room);
    Ok(!lower)
}

/// Where the window opens the first time. X11 would take the corner of all the screens together, which
/// can be under a panel or away from the game.
#[cfg(target_os = "linux")]
pub fn first(window: &WebviewWindow) -> tauri::Result<Option<(i32, i32)>> {
    let front = system::front(window);
    let mut monitor = window.current_monitor()?;
    if let Some(front) = &front {
        monitor = filled_by(front, window)?.or(monitor);
    }
    Ok(monitor.map(|monitor| {
        let room = usable(&monitor, front.as_ref());
        (room.left, room.top)
    }))
}

/// Where the window belongs as it goes over a game or leaves it. Without the game, the menu bar or a panel
/// comes back over the buttons of a chat that is in the corner of the screen.
#[cfg(not(windows))]
pub fn settle(window: &WebviewWindow, at: &Area, over_game: bool) -> tauri::Result<(i32, i32)> {
    let here = (at.left, at.top);
    let last = LEFT.lock().unwrap().take();
    if over_game {
        let same = last.filter(|[_, after]| *after == here);
        return Ok(same.map_or(here, |[before, _]| before));
    }
    let Some(monitor) = window.current_monitor()? else {
        return Ok(here);
    };
    let free = within(at, &usable(&monitor, None));
    *LEFT.lock().unwrap() = Some([here, free]);
    Ok(free)
}

/// The screen under a game that fills it.
fn filled_by(front: &Front, window: &WebviewWindow) -> tauri::Result<Option<Monitor>> {
    let mut monitors = window.available_monitors()?.into_iter();
    Ok(monitors
        .find(|monitor| has_middle_of(&screen(monitor), &front.at))
        .filter(|monitor| front.fills(&screen(monitor))))
}

fn screen(monitor: &Monitor) -> Area {
    area(*monitor.position(), *monitor.size(), monitor)
}

/// The whole screen under a game that fills it, or else what the taskbar, panels or Dock leave.
fn usable(monitor: &Monitor, front: Option<&Front>) -> Area {
    let screen = screen(monitor);
    if let Some(front) = front.filter(|front| front.fills(&screen)) {
        return Area {
            top: front.at.top.max(screen.top),
            ..screen
        };
    }
    let work = monitor.work_area();
    area(work.position, work.size, monitor)
}

fn pixels_per_unit(monitor: &Monitor) -> f64 {
    if cfg!(windows) {
        1.0
    } else {
        monitor.scale_factor()
    }
}

fn area(at: PhysicalPosition<i32>, size: PhysicalSize<u32>, monitor: &Monitor) -> Area {
    let units = pixels_per_unit(monitor);
    let in_units = |pixels: f64| pixels / units;
    Area::from_points(
        in_units(at.x.into()),
        in_units(at.y.into()),
        in_units(size.width.into()),
        in_units(size.height.into()),
    )
}

fn has_middle_of(screen: &Area, window: &Area) -> bool {
    let (x, y) = (
        (window.left + window.right) / 2,
        (window.top + window.bottom) / 2,
    );
    (screen.left..screen.right).contains(&x) && (screen.top..screen.bottom).contains(&y)
}

fn covers(over: &Area, under: &Area) -> bool {
    over.left <= under.left
        && over.top <= under.top
        && over.right >= under.right
        && over.bottom >= under.bottom
}

/// The closest place where the whole window shows or, if it is too large, its upper left corner.
#[cfg(any(test, not(windows)))]
fn within(window: &Area, room: &Area) -> (i32, i32) {
    let (width, height) = (window.right - window.left, window.bottom - window.top);
    (
        window.left.min(room.right - width).max(room.left),
        window.top.min(room.bottom - height).max(room.top),
    )
}

fn nearest(window: &Area, room: &Area) -> Corner {
    (
        window.left + window.right >= room.left + room.right,
        window.top + window.bottom >= room.top + room.bottom,
    )
}

fn origin((right, lower): Corner, window: &Area, room: &Area) -> (i32, i32) {
    (
        if right {
            room.right - (window.right - window.left)
        } else {
            room.left
        },
        if lower {
            room.bottom - (window.bottom - window.top)
        } else {
            room.top
        },
    )
}

/// The first corner that moves the window. One as tall or as wide as the screen has corners in
/// common, and one that fills the screen has nowhere to go.
fn pick(window: &Area, from: &Area, to: &Area, near: i32) -> Option<Corner> {
    let start = CORNERS
        .iter()
        .position(|&corner| corner == nearest(window, from))?;
    (start..start + CORNERS.len())
        .map(|index| CORNERS[index % CORNERS.len()])
        .find(|&corner| {
            let (x, y) = origin(corner, window, to);
            (x - window.left).abs() > near || (y - window.top).abs() > near
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    const SCREEN: Area = Area {
        left: 0,
        top: 0,
        right: 1920,
        bottom: 1080,
    };
    const ABOVE_TASKBAR: Area = Area {
        bottom: 1032,
        ..SCREEN
    };
    const LEFT_SCREEN: Area = Area {
        left: -2560,
        top: -200,
        right: 0,
        bottom: 1240,
    };

    fn sized((left, top): (i32, i32), (width, height): (i32, i32)) -> Area {
        Area {
            left,
            top,
            right: left + width,
            bottom: top + height,
        }
    }

    fn chat(x: i32, y: i32) -> Area {
        sized((x, y), (380, 600))
    }

    /// Where each press takes the window.
    fn presses<const N: usize>(mut window: Area, room: Area) -> [(i32, i32); N] {
        std::array::from_fn(|_| {
            if let Some(corner) = pick(&window, &room, &room, 64) {
                let size = (window.right - window.left, window.bottom - window.top);
                window = sized(origin(corner, &window, &room), size);
            }
            (window.left, window.top)
        })
    }

    #[test]
    fn a_loose_window_goes_to_the_nearest_corner_and_then_around() {
        assert_eq!(
            presses(chat(900, 700), SCREEN),
            [(1540, 480), (0, 480), (0, 0), (1540, 0), (1540, 480)]
        );
        assert_eq!(
            presses(chat(-1500, 100), LEFT_SCREEN),
            [(-2560, -200), (-380, -200), (-380, 640), (-2560, 640)]
        );
    }

    #[test]
    fn the_taskbar_going_under_a_game_does_not_cost_a_press() {
        let resting = chat(1540, 432);
        assert_eq!(nearest(&resting, &ABOVE_TASKBAR), (true, true));
        assert_eq!(pick(&resting, &SCREEN, &SCREEN, 64), Some((false, true)));
    }

    #[test]
    fn a_window_as_tall_as_the_screen_only_changes_sides() {
        let tall = sized((0, 0), (380, 1080));
        assert_eq!(presses(tall, SCREEN), [(1540, 0), (0, 0), (1540, 0)]);
    }

    #[test]
    fn a_window_that_fills_the_screen_stays() {
        assert_eq!(pick(&SCREEN, &SCREEN, &SCREEN, 64), None);
    }

    #[test]
    fn the_chat_keeps_its_corner_when_it_follows_the_game_to_another_screen() {
        let corner = pick(&chat(-380, 640), &LEFT_SCREEN, &SCREEN, 64);
        assert_eq!(corner, Some((true, true)));
    }

    #[test]
    fn a_chat_that_leaves_a_game_shows_whole_beside_the_bars() {
        let room = Area {
            top: 25,
            bottom: 1010,
            ..SCREEN
        };
        assert_eq!(within(&chat(1540, 0), &room), (1540, 25));
        assert_eq!(within(&chat(0, 480), &room), (0, 410));
        assert_eq!(within(&chat(700, 200), &room), (700, 200));
        assert_eq!(within(&chat(-100, 1900), &room), (0, 410));
        assert_eq!(within(&sized((0, 0), (380, 1080)), &room), (0, 25));
    }

    #[test]
    fn only_a_game_fills_a_screen() {
        let game = |at| Front {
            at,
            ordinary: false,
        };
        assert!(game(SCREEN).fills(&SCREEN));
        assert!(game(sized((-1, -1), (1922, 1082))).fills(&SCREEN));
        assert!(!game(sized((200, 100), (1280, 720))).fills(&SCREEN));
        assert!(!game(LEFT_SCREEN).fills(&SCREEN));
        let maximized = Front {
            at: sized((-8, -8), (1936, 1096)),
            ordinary: true,
        };
        assert!(!maximized.fills(&SCREEN));
        let below_the_camera = game(sized((0, 38), (1920, 1042)));
        assert_eq!(below_the_camera.fills(&SCREEN), cfg!(target_os = "macos"));
    }

    #[test]
    fn a_game_belongs_to_the_screen_that_has_its_middle() {
        let game = sized((-100, 0), (1920, 1080));
        assert!(has_middle_of(&SCREEN, &game));
        assert!(!has_middle_of(&LEFT_SCREEN, &game));
        assert!(has_middle_of(&LEFT_SCREEN, &LEFT_SCREEN));
    }
}
