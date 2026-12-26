//! Which game the scene on air captures, by the names its category can be found with.

use super::{checked, connect_identify, request, request_with, ConnErr, Socket};
use serde_json::{json, Value};

#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "macos")]
mod mac;
#[cfg(any(target_os = "linux", test))]
mod steam;

/// Groups and nested scenes can hold each other; a real collection never gets this deep.
const MAX_LISTS: usize = 16;

/// The sources that take their picture from another program, on Windows, macOS and Linux.
const CAPTURES: [&str; 8] = [
    "game_capture",
    "screen_capture",
    "window_capture",
    "xcomposite_input",
    "vkcapture-source",
    "pipewire-desktop-capture-source",
    "pipewire-screen-capture-source",
    "pipewire-window-capture-source",
];

/// Something visible in a scene that may lead to a captured game.
#[derive(Debug, PartialEq)]
enum Shown {
    /// A capture that is getting a picture.
    Capture {
        kind: String,
        input: String,
    },
    Scene(String),
    Group(String),
}

/// Topmost first; OBS lists scene items from the bottom up.
fn shown(items: &Value) -> Vec<Shown> {
    let items = items.get("sceneItems").and_then(Value::as_array);
    items
        .into_iter()
        .flatten()
        .rev()
        .filter(|item| item["sceneItemEnabled"] == true)
        .filter_map(|item| {
            let name = item.get("sourceName")?.as_str()?.to_owned();
            if item["isGroup"] == true {
                return Some(Shown::Group(name));
            }
            if item["sourceType"] == "OBS_SOURCE_TYPE_SCENE" {
                return Some(Shown::Scene(name));
            }
            let kind = item.get("inputKind")?.as_str()?;
            let width = item.pointer("/sceneItemTransform/sourceWidth")?.as_f64()?;
            (CAPTURES.contains(&kind) && width > 0.0).then(|| Shown::Capture {
                kind: kind.to_owned(),
                input: name,
            })
        })
        .collect()
}

/// Only a capture set to one window knows which game it shows. OBS on Windows stores that window as
/// `title:class:executable`, with these two characters escaped.
fn game_capture_title(settings: &Value) -> Option<String> {
    if settings["capture_mode"] != "window" {
        return None;
    }
    let title = settings.get("window")?.as_str()?.split(':').next()?;
    Some(title.replace("#3A", ":").replace("#22", "#"))
}

/// What the game in a capture may be called, best name first. Empty for a capture that shows something
/// else or that cannot tell.
fn names(socket: &mut Socket, kind: &str, input: &str) -> Result<Vec<String>, ConnErr> {
    let settings = request_with(
        socket,
        "GetInputSettings",
        "corneta-game-input",
        json!({ "inputName": input }),
    )?;
    let settings = checked(settings, "GetInputSettings")?;
    let settings = &settings["inputSettings"];
    let names = match kind {
        "game_capture" => game_capture_title(settings).into_iter().collect(),
        #[cfg(target_os = "macos")]
        "screen_capture" | "window_capture" => mac::names(socket, input, settings),
        #[cfg(target_os = "linux")]
        "xcomposite_input" => linux::window_title(settings).into_iter().collect(),
        #[cfg(target_os = "linux")]
        "vkcapture-source"
        | "pipewire-desktop-capture-source"
        | "pipewire-screen-capture-source"
        | "pipewire-window-capture-source" => steam::running_game().into_iter().collect(),
        _ => Vec::new(),
    };
    Ok(tidy(names))
}

fn tidy(names: Vec<String>) -> Vec<String> {
    let mut tidy: Vec<String> = names.iter().map(|name| name.trim().to_owned()).collect();
    tidy.retain(|name| !name.is_empty());
    tidy.dedup();
    tidy
}

pub(super) fn read(socket: &mut Socket) -> Result<Vec<String>, ConnErr> {
    let scene = request(socket, "GetCurrentProgramScene", "corneta-game-scene")?;
    let scene = scene
        .get("sceneName")
        .or_else(|| scene.get("currentProgramSceneName"))
        .and_then(Value::as_str);
    let Some(scene) = scene else {
        return Ok(Vec::new());
    };
    let mut waiting = vec![Shown::Scene(scene.to_owned())];
    for _ in 0..MAX_LISTS {
        let (request_type, name) = match waiting.pop() {
            None => break,
            Some(Shown::Scene(name)) => ("GetSceneItemList", name),
            Some(Shown::Group(name)) => ("GetGroupSceneItemList", name),
            Some(Shown::Capture { kind, input }) => {
                let names = names(socket, &kind, &input)?;
                if !names.is_empty() {
                    return Ok(names);
                }
                continue;
            }
        };
        let items = request_with(
            socket,
            request_type,
            "corneta-game-items",
            json!({ "sceneName": name }),
        )?;
        waiting.extend(shown(&checked(items, request_type)?).into_iter().rev());
    }
    Ok(Vec::new())
}

/// What the game that the scene on air captures may be called, best name first.
pub fn captured_game(host: &str, port: u16, password: &str) -> Result<Vec<String>, ConnErr> {
    let mut socket = connect_identify(host, port, password)?;
    let game = read(&mut socket);
    let _ = socket.close(None);
    game
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(name: &str, kind: &str, width: f64) -> Value {
        json!({
            "sourceName": name,
            "sourceType": "OBS_SOURCE_TYPE_INPUT",
            "inputKind": kind,
            "isGroup": null,
            "sceneItemEnabled": true,
            "sceneItemTransform": { "sourceWidth": width },
        })
    }

    fn capture(kind: &str, input: &str) -> Shown {
        Shown::Capture {
            kind: kind.into(),
            input: input.into(),
        }
    }

    #[test]
    fn only_visible_captures_with_a_picture_can_be_the_game() {
        let mut hidden = input("Hidden", "game_capture", 1920.0);
        hidden["sceneItemEnabled"] = json!(false);
        let group = json!({
            "sourceName": "Overlay", "sourceType": "OBS_SOURCE_TYPE_SCENE", "inputKind": null,
            "isGroup": true, "sceneItemEnabled": true, "sceneItemTransform": { "sourceWidth": 0.0 },
        });
        let mut nested = group.clone();
        nested["sourceName"] = json!("Game scene");
        nested["isGroup"] = json!(false);
        let items = json!({ "sceneItems": [
            input("Camera", "dshow_input", 1280.0),
            input("Game", "game_capture", 1920.0),
            input("Mac game", "screen_capture", 1920.0),
            input("Linux game", "xcomposite_input", 1920.0),
            input("Linux camera", "pipewire-camera-source", 1280.0),
            input("Closed game", "game_capture", 0.0),
            hidden, nested, group,
        ] });
        assert_eq!(
            shown(&items),
            [
                Shown::Group("Overlay".into()),
                Shown::Scene("Game scene".into()),
                capture("xcomposite_input", "Linux game"),
                capture("screen_capture", "Mac game"),
                capture("game_capture", "Game"),
            ]
        );
        assert!(shown(&Value::Null).is_empty());
    }

    #[test]
    fn the_title_comes_from_a_capture_set_to_one_window() {
        assert_eq!(
            game_capture_title(&json!({
                "capture_mode": "window",
                "window": "Call of Duty#3A Warzone #221:IW8:cod.exe",
            })),
            Some("Call of Duty: Warzone #1".into())
        );
        // OBS keeps the last window after the capture goes back to any fullscreen game.
        assert_eq!(
            game_capture_title(&json!({ "window": "Minecraft:GLFW30:javaw.exe" })),
            None
        );
    }

    #[test]
    fn a_name_with_nothing_in_it_is_no_name() {
        let names = ["", " Hollow Knight ", "Hollow Knight", "java"];
        assert_eq!(
            tidy(names.map(String::from).into()),
            ["Hollow Knight", "java"]
        );
        assert!(tidy(vec![" ".into()]).is_empty());
    }
}
