//! The window that OBS captures on X11.

use gtk::gio::{self, prelude::*};
use serde_json::Value;
use x11rb::properties::WmClass;

/// OBS stores the window as its number, title and class. None for a window that belongs to a program the
/// desktop lists as something else than a game: the title of a browser is nobody else's business.
pub(super) fn window_title(settings: &Value) -> Option<String> {
    let mut window = settings["capture_window"].as_str()?.split("\r\n");
    let id = window.next()?.parse().ok()?;
    let title = window.next()?.to_owned();
    let classes = classes(id).unwrap_or_else(|| window.map(str::to_owned).collect());
    (!classes.iter().any(|class| is_other_program(class))).then_some(title)
}

/// OBS keeps the first of the two names of a window, which is not always the one the desktop knows.
fn classes(window: u32) -> Option<Vec<String>> {
    let (connection, _) = x11rb::connect(None).ok()?;
    let class = WmClass::get(&connection, window).ok()?.reply().ok()??;
    let names = [class.class(), class.instance()];
    Some(
        names
            .map(|name| String::from_utf8_lossy(name).into_owned())
            .into(),
    )
}

fn is_other_program(class: &str) -> bool {
    gio::AppInfo::all()
        .into_iter()
        .filter_map(|program| program.downcast::<gio::DesktopAppInfo>().ok())
        .any(|program| {
            let id = program.id().unwrap_or_default();
            let same = belongs(class, id.trim_end_matches(".desktop"))
                || program
                    .startup_wm_class()
                    .is_some_and(|name| name.eq_ignore_ascii_case(class));
            same && program.categories().is_some_and(|all| !is_game(&all))
        })
}

/// `gnome-terminal` comes from `org.gnome.Terminal`, and `firefox` from itself.
fn belongs(class: &str, program: &str) -> bool {
    let [class, program] = [class, program].map(|name| name.replace('.', "-").to_lowercase());
    program
        .strip_suffix(&class)
        .is_some_and(|rest| !class.is_empty() && (rest.is_empty() || rest.ends_with('-')))
}

fn is_game(categories: &str) -> bool {
    categories.split(';').any(|category| category == "Game")
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn a_window_that_no_program_claims_can_be_a_game() {
        let captured = |window: &str| window_title(&json!({ "capture_window": window }));
        assert_eq!(
            captured("0\r\nMinecraft 1.21.4\r\nCorneta test game"),
            Some("Minecraft 1.21.4".into())
        );
        assert_eq!(captured(""), None);
        assert_eq!(window_title(&json!({})), None);
    }

    #[test]
    fn a_window_finds_its_program_by_either_of_its_names() {
        for (class, program) in [
            ("firefox", "firefox"),
            ("Navigator", "navigator"),
            ("Gnome-terminal", "org.gnome.Terminal"),
            ("org.gnome.Nautilus", "org.gnome.Nautilus"),
            ("konsole", "org.kde.konsole"),
        ] {
            assert!(belongs(class, program), "{class}");
        }
        for (class, program) in [
            ("fire", "crossfire"),
            ("steam_app_1245620", "steam"),
            ("", "firefox"),
        ] {
            assert!(!belongs(class, program), "{class}");
        }
    }

    #[test]
    fn only_the_game_category_makes_a_program_a_game() {
        assert!(is_game("Game;ActionGame;"));
        assert!(!is_game("Network;WebBrowser;"));
        assert!(!is_game(""));
    }
}
