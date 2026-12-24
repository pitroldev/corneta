//! Takes the floating chat from corner to corner of the screen.

use tauri::{Monitor, PhysicalPosition, WebviewWindow};
use windows::Win32::Foundation::RECT;
use windows::Win32::UI::WindowsAndMessaging::{
    GetClassNameW, GetForegroundWindow, GetWindowRect, IsZoomed,
};

/// Right side, lower half; clockwise from the upper left.
type Corner = (bool, bool);
const CORNERS: [Corner; 4] = [(false, false), (true, false), (true, true), (false, true)];

/// In logical pixels. A window this close to a corner is already in it. The taskbar, which a game
/// covers, moves the lower corners by less than this.
const NEAR: f64 = 64.0;

/// Goes to the nearest corner or, when the window is already there, to the next one.
pub fn next(window: &WebviewWindow, over_game: bool) -> tauri::Result<()> {
    if window.is_minimized()? {
        window.unminimize()?;
    }
    if window.is_maximized()? {
        window.unmaximize()?;
    }
    let Some(here) = window.current_monitor()? else {
        return Ok(());
    };
    let front = Front::now();
    // The chat follows a game to the screen it fills, but not other windows in use elsewhere.
    let there = match &front {
        Some(front) if over_game => window
            .monitor_from_point(
                f64::from(front.at.left + front.at.right) / 2.0,
                f64::from(front.at.top + front.at.bottom) / 2.0,
            )?
            .filter(|monitor| front.fills(&screen(monitor))),
        _ => None,
    }
    .unwrap_or_else(|| here.clone());
    let room = usable(&there, front.as_ref());
    let near = (NEAR * there.scale_factor()) as i32;
    let Some(corner) = pick(
        &bounds(window)?,
        &usable(&here, front.as_ref()),
        &room,
        near,
    ) else {
        return Ok(());
    };
    // A screen with another scale changes the size of the window as it arrives.
    for _ in 0..2 {
        let (x, y) = origin(corner, &bounds(window)?, &room);
        window.set_position(PhysicalPosition::new(x, y))?;
    }
    Ok(())
}

pub fn in_upper_half(window: &WebviewWindow) -> tauri::Result<bool> {
    let Some(monitor) = window.current_monitor()? else {
        return Ok(false);
    };
    let (_, lower) = nearest(&bounds(window)?, &usable(&monitor, Front::now().as_ref()));
    Ok(!lower)
}

fn bounds(window: &WebviewWindow) -> tauri::Result<RECT> {
    Ok(rect(
        window.outer_position()?.into(),
        window.outer_size()?.into(),
    ))
}

/// The window in use.
struct Front {
    at: RECT,
    class: String,
    maximized: bool,
}

impl Front {
    fn now() -> Option<Self> {
        let mut at = RECT::default();
        let mut class = [0; 16];
        // SAFETY: only reads the state of a window; one that is gone by now is an error.
        unsafe {
            let window = GetForegroundWindow();
            GetWindowRect(window, &mut at).ok()?;
            let length = GetClassNameW(window, &mut class) as usize;
            Some(Self {
                at,
                class: String::from_utf16_lossy(&class[..length]),
                maximized: IsZoomed(window).as_bool(),
            })
        }
    }

    /// As a game does. The desktop is as large, and so is a maximized window when the taskbar hides
    /// itself.
    fn fills(&self, screen: &RECT) -> bool {
        covers(&self.at, screen)
            && !self.maximized
            && !matches!(&*self.class, "Progman" | "WorkerW")
    }
}

fn screen(monitor: &Monitor) -> RECT {
    rect((*monitor.position()).into(), (*monitor.size()).into())
}

/// The whole screen under a game that fills it, or else what the taskbar leaves.
fn usable(monitor: &Monitor, front: Option<&Front>) -> RECT {
    let screen = screen(monitor);
    if front.is_some_and(|front| front.fills(&screen)) {
        return screen;
    }
    let work = monitor.work_area();
    rect(work.position.into(), work.size.into())
}

fn rect((left, top): (i32, i32), (width, height): (u32, u32)) -> RECT {
    RECT {
        left,
        top,
        right: left + width as i32,
        bottom: top + height as i32,
    }
}

fn covers(over: &RECT, under: &RECT) -> bool {
    over.left <= under.left
        && over.top <= under.top
        && over.right >= under.right
        && over.bottom >= under.bottom
}

fn nearest(window: &RECT, room: &RECT) -> Corner {
    (
        window.left + window.right >= room.left + room.right,
        window.top + window.bottom >= room.top + room.bottom,
    )
}

fn origin((right, lower): Corner, window: &RECT, room: &RECT) -> (i32, i32) {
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
fn pick(window: &RECT, from: &RECT, to: &RECT, near: i32) -> Option<Corner> {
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

    const SCREEN: RECT = RECT {
        left: 0,
        top: 0,
        right: 1920,
        bottom: 1080,
    };
    const ABOVE_TASKBAR: RECT = RECT {
        bottom: 1032,
        ..SCREEN
    };
    const LEFT_SCREEN: RECT = RECT {
        left: -2560,
        top: -200,
        right: 0,
        bottom: 1240,
    };

    fn chat(x: i32, y: i32) -> RECT {
        rect((x, y), (380, 600))
    }

    /// Where each press takes the window.
    fn presses<const N: usize>(mut window: RECT, room: RECT) -> [(i32, i32); N] {
        std::array::from_fn(|_| {
            if let Some(corner) = pick(&window, &room, &room, 64) {
                let size = (window.right - window.left, window.bottom - window.top);
                window = rect(
                    origin(corner, &window, &room),
                    (size.0 as u32, size.1 as u32),
                );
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
        let tall = rect((0, 0), (380, 1080));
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
    fn only_a_game_fills_a_screen() {
        let game = |at| Front {
            at,
            class: "UnityWndClass".into(),
            maximized: false,
        };
        assert!(game(SCREEN).fills(&SCREEN));
        assert!(game(rect((-1, -1), (1922, 1082))).fills(&SCREEN));
        assert!(!game(rect((200, 100), (1280, 720))).fills(&SCREEN));
        assert!(!game(LEFT_SCREEN).fills(&SCREEN));
        let maximized = Front {
            maximized: true,
            ..game(rect((-8, -8), (1936, 1096)))
        };
        assert!(!maximized.fills(&SCREEN));
        let desktop = Front {
            class: "Progman".into(),
            ..game(rect((-2560, -200), (4480, 1440)))
        };
        assert!(!desktop.fills(&SCREEN));
    }
}
