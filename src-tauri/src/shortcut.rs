//! Atomic-style replacement of the app's global shortcuts, one per action, with typed IPC errors.
use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::{Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

#[cfg(target_os = "linux")]
mod portal;
#[cfg(target_os = "linux")]
pub use portal::manage_desktop_shortcuts;

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Operation {
    Status,
    Restore,
    Enable,
    Configure,
    Disable,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopResponse {
    active: bool,
    can_configure: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ErrorCode {
    Invalid,
    InUse,
    Unavailable,
    RegisterFailed,
    UnregisterFailed,
    CleanupFailed,
}

#[derive(Debug, Serialize)]
pub struct ShortcutError {
    pub code: ErrorCode,
}

impl From<ErrorCode> for ShortcutError {
    fn from(code: ErrorCode) -> Self {
        Self { code }
    }
}

/// The OS refuses a combination that is already registered, so two actions never share one.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Action {
    ToggleLive,
    MarkMoment,
    Brb,
    CounterUp,
    CounterDown,
    GameChat,
    ChatCorner,
}

pub const ACTIONS: usize = 7;

impl Action {
    const ALL: [Self; ACTIONS] = [
        Self::ToggleLive,
        Self::MarkMoment,
        Self::Brb,
        Self::CounterUp,
        Self::CounterDown,
        Self::GameChat,
        Self::ChatCorner,
    ];

    /// GNOME on Wayland leaves out the ones about the chat over a game.
    #[cfg(target_os = "linux")]
    fn offered() -> Vec<Self> {
        let over_game = crate::game_chat::available();
        let chat = [Self::GameChat, Self::ChatCorner];
        let mut offered = Self::ALL.to_vec();
        offered.retain(|action| over_game || !chat.contains(action));
        offered
    }

    fn slot(self) -> usize {
        self as usize
    }

    #[cfg(target_os = "linux")]
    fn desktop_id(self) -> &'static str {
        match self {
            Self::ToggleLive => "toggle-live",
            Self::MarkMoment => "mark-moment",
            Self::Brb => "brb",
            Self::CounterUp => "counter-up",
            Self::CounterDown => "counter-down",
            Self::GameChat => "game-chat",
            Self::ChatCorner => "chat-corner",
        }
    }

    #[cfg(target_os = "linux")]
    fn from_desktop_id(id: &str) -> Option<Self> {
        Self::ALL
            .into_iter()
            .find(|action| action.desktop_id() == id)
    }
}

#[cfg(target_os = "linux")]
pub fn from_secondary_launch(args: &[String]) -> Option<Action> {
    match args {
        [_, flag, action] if flag == "--shortcut-action" => Action::from_desktop_id(action),
        _ => None,
    }
}

pub fn uses_desktop_shortcuts() -> bool {
    #[cfg(target_os = "linux")]
    {
        std::env::var_os("DISPLAY").is_none()
            || std::env::var_os("WAYLAND_DISPLAY").is_some()
            || std::env::var("XDG_SESSION_TYPE").as_deref() == Ok("wayland")
    }
    #[cfg(not(target_os = "linux"))]
    false
}

// Normally one entry per action. Keep both tracked if rollback also fails, so a retry can recover.
static ACTIVE: Mutex<[Vec<Shortcut>; ACTIONS]> = Mutex::new([const { Vec::new() }; ACTIONS]);

/// The plugin hands every pressed shortcut to a single handler.
pub fn action_for(pressed: &Shortcut) -> Option<Action> {
    let active = ACTIVE.lock().ok()?;
    Action::ALL
        .into_iter()
        .find(|action| active[action.slot()].contains(pressed))
}

pub fn dispatch(app: &tauri::AppHandle, action: Action) {
    match action {
        Action::CounterUp => crate::counters::change_first(app, 1),
        Action::CounterDown => crate::counters::change_first(app, -1),
        Action::GameChat => crate::game_chat::toggle(app),
        Action::ChatCorner => crate::game_chat::next_corner(app),
        Action::ToggleLive | Action::MarkMoment | Action::Brb => {
            let _ = app.emit("shortcut://action", action);
        }
    }
}

pub fn register(app: &tauri::AppHandle, action: Action, value: &str) -> Result<(), ShortcutError> {
    #[cfg(target_os = "linux")]
    if uses_desktop_shortcuts() {
        // The X11 backend can report success after its connection thread exits.
        return if value.trim().is_empty() {
            Ok(())
        } else {
            Err(ErrorCode::Unavailable.into())
        };
    }
    let manager = app.global_shortcut();
    let mut active = ACTIVE.lock().map_err(|_| ErrorCode::CleanupFailed)?;
    let held = &mut active[action.slot()];
    let hold = |shortcut: Shortcut| {
        manager.register(shortcut).map_err(|error| {
            // Tauri flattens global-hotkey::Error into this string variant.
            // Its known AlreadyRegistered prefix is not translated OS text.
            match error {
                tauri_plugin_global_shortcut::Error::GlobalHotkey(message)
                    if message.starts_with("HotKey already registered:") =>
                {
                    ErrorCode::InUse
                }
                _ => ErrorCode::RegisterFailed,
            }
        })
    };
    let release = |shortcut: Shortcut| manager.unregister(shortcut).map_err(|_| ());
    replace(held, value, hold, release)?;
    // No other program gets a key while it is held, and this one does nothing without the chat.
    if action == Action::ChatCorner && app.get_webview_window("chat").is_none() {
        replace(held, "", hold, release)?;
    }
    Ok(())
}

fn replace(
    active: &mut Vec<Shortcut>,
    value: &str,
    mut register: impl FnMut(Shortcut) -> Result<(), ErrorCode>,
    mut unregister: impl FnMut(Shortcut) -> Result<(), ()>,
) -> Result<(), ErrorCode> {
    let next = if value.trim().is_empty() {
        None
    } else {
        Some(
            value
                .trim()
                .parse::<Shortcut>()
                .map_err(|_| ErrorCode::Invalid)?,
        )
    };
    let added = next.filter(|shortcut| !active.contains(shortcut));
    if let Some(shortcut) = added {
        // Do not remove a working shortcut until the candidate is accepted by the OS.
        register(shortcut)?;
        active.push(shortcut);
    }
    for previous in active.clone() {
        if Some(previous) == next {
            continue;
        }
        if unregister(previous).is_err() {
            if let Some(shortcut) = added {
                if unregister(shortcut).is_err() {
                    return Err(ErrorCode::CleanupFailed);
                }
                active.retain(|entry| *entry != shortcut);
            }
            return Err(ErrorCode::UnregisterFailed);
        }
        active.retain(|entry| *entry != previous);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_pressed_shortcut_resolves_to_the_action_that_owns_it() {
        let mark: Shortcut = "Control+Alt+KeyM".parse().unwrap();
        let unknown: Shortcut = "Control+Alt+KeyQ".parse().unwrap();
        ACTIVE.lock().unwrap()[Action::MarkMoment.slot()].push(mark);
        assert_eq!(action_for(&mark), Some(Action::MarkMoment));
        assert_eq!(action_for(&unknown), None);
        ACTIVE.lock().unwrap()[Action::MarkMoment.slot()].retain(|entry| *entry != mark);
    }
    use std::cell::RefCell;

    #[cfg(target_os = "linux")]
    #[test]
    fn only_an_exact_secondary_launch_command_dispatches_an_action() {
        let launch = |args: &[&str]| {
            from_secondary_launch(&args.iter().map(ToString::to_string).collect::<Vec<_>>())
        };
        for action in Action::ALL {
            assert_eq!(
                launch(&["corneta", "--shortcut-action", action.desktop_id()]),
                Some(action),
            );
        }
        for args in [
            &["corneta", "--shortcut-action", "unknown"][..],
            &["corneta", "--shortcut-action"],
            &["corneta", "--autostart", "--shortcut-action", "toggle-live"],
        ] {
            assert_eq!(launch(args), None);
        }
    }

    fn old() -> Shortcut {
        "Control+KeyK".parse().unwrap()
    }

    #[test]
    fn canonical_browser_codes_parse_without_accessing_the_os() {
        for value in [
            "Control+Space",
            "Control+Shift+Digit1",
            "Control+Shift+Equal",
            "Alt+NumpadAdd",
            "Super+KeyK",
            "Control+NumpadEnter",
        ] {
            assert!(value.parse::<Shortcut>().is_ok(), "{value}");
        }
    }

    #[test]
    fn the_keys_that_come_set_are_valid_and_different() {
        let settings = crate::config::Settings::default();
        let [live, game, corner] = [
            settings.live_shortcut,
            settings.game_chat_shortcut,
            settings.chat_corner_shortcut,
        ]
        .map(|key| key.parse::<Shortcut>().expect("a valid key"));
        assert!(live != game && live != corner && game != corner);
    }

    #[test]
    fn invalid_and_occupied_candidates_preserve_the_old_registration() {
        let mut active = vec![old()];
        assert_eq!(
            replace(
                &mut active,
                "Control+ ",
                |_| panic!("invalid registration"),
                |_| panic!("old removed")
            ),
            Err(ErrorCode::Invalid)
        );
        assert_eq!(
            replace(
                &mut active,
                "Control+Space",
                |_| Err(ErrorCode::InUse),
                |_| panic!("old removed")
            ),
            Err(ErrorCode::InUse)
        );
        assert_eq!(active, [old()]);
    }

    #[test]
    fn replacement_registers_first_and_repeating_the_same_key_is_idempotent() {
        let calls = RefCell::new(Vec::new());
        let mut active = vec![old()];
        replace(
            &mut active,
            "Control+Space",
            |_| {
                calls.borrow_mut().push("register");
                Ok(())
            },
            |_| {
                calls.borrow_mut().push("unregister");
                Ok(())
            },
        )
        .unwrap();
        assert_eq!(*calls.borrow(), ["register", "unregister"]);
        replace(
            &mut active,
            "Control+Space",
            |_| panic!("already registered"),
            |_| panic!("same key removed"),
        )
        .unwrap();
        assert_eq!(active.len(), 1);
    }

    #[test]
    fn failed_removal_rolls_back_candidate_without_forgetting_old_key() {
        let mut active = vec![old()];
        let result = replace(
            &mut active,
            "Control+Space",
            |_| Ok(()),
            |key| if key == old() { Err(()) } else { Ok(()) },
        );
        assert_eq!(result, Err(ErrorCode::UnregisterFailed));
        assert_eq!(active, [old()]);
    }

    #[test]
    fn failed_rollback_tracks_both_keys_for_a_later_cleanup() {
        let mut active = vec![old()];
        assert_eq!(
            replace(&mut active, "Control+Space", |_| Ok(()), |_| Err(())),
            Err(ErrorCode::CleanupFailed)
        );
        assert_eq!(active.len(), 2);
        assert_eq!(
            replace(
                &mut active,
                "",
                |_| panic!("clear registered a key"),
                |_| Err(())
            ),
            Err(ErrorCode::UnregisterFailed)
        );
        assert_eq!(active.len(), 2);
        replace(
            &mut active,
            "",
            |_| panic!("clear registered a key"),
            |_| Ok(()),
        )
        .unwrap();
        assert!(active.is_empty());
    }
}
