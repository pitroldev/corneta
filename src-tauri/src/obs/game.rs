//! Which game the scene on air captures, by the title of its window.

use super::{checked, connect_identify, request, request_with, ConnErr, Socket};
use serde_json::{json, Value};

/// Groups and nested scenes can hold each other; a real collection never gets this deep.
const MAX_LISTS: usize = 16;

/// Something visible in a scene that may lead to a captured game.
#[derive(Debug, PartialEq)]
enum Shown {
    /// A game capture that is getting a picture, by input name.
    Game(String),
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
            let width = item.pointer("/sceneItemTransform/sourceWidth")?.as_f64()?;
            (item["inputKind"] == "game_capture" && width > 0.0).then_some(Shown::Game(name))
        })
        .collect()
}

/// Only a capture set to one window knows which game it shows. OBS stores that window as
/// `title:class:executable`, with these two characters escaped.
fn window_title(settings: &Value) -> Option<String> {
    let settings = settings.get("inputSettings")?;
    if settings["capture_mode"] != "window" {
        return None;
    }
    let title = settings.get("window")?.as_str()?.split(':').next()?;
    let title = title.replace("#3A", ":").replace("#22", "#");
    let title = title.trim();
    (!title.is_empty()).then(|| title.to_owned())
}

pub(super) fn read(socket: &mut Socket) -> Result<Option<String>, ConnErr> {
    let scene = request(socket, "GetCurrentProgramScene", "corneta-game-scene")?;
    let scene = scene
        .get("sceneName")
        .or_else(|| scene.get("currentProgramSceneName"))
        .and_then(Value::as_str);
    let Some(scene) = scene else {
        return Ok(None);
    };
    let mut waiting = vec![Shown::Scene(scene.to_owned())];
    for _ in 0..MAX_LISTS {
        let (request_type, name) = match waiting.pop() {
            None => return Ok(None),
            Some(Shown::Scene(name)) => ("GetSceneItemList", name),
            Some(Shown::Group(name)) => ("GetGroupSceneItemList", name),
            Some(Shown::Game(name)) => {
                let settings = request_with(
                    socket,
                    "GetInputSettings",
                    "corneta-game-input",
                    json!({ "inputName": name }),
                )?;
                let title = window_title(&checked(settings, "GetInputSettings")?);
                if title.is_some() {
                    return Ok(title);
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
    Ok(None)
}

/// Title of the game window the scene on air captures.
pub fn captured_game(host: &str, port: u16, password: &str) -> Result<Option<String>, ConnErr> {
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
            input("Closed game", "game_capture", 0.0),
            hidden, nested, group,
        ] });
        assert_eq!(
            shown(&items),
            [
                Shown::Group("Overlay".into()),
                Shown::Scene("Game scene".into()),
                Shown::Game("Game".into()),
            ]
        );
        assert!(shown(&Value::Null).is_empty());
    }

    #[test]
    fn the_title_comes_from_a_capture_set_to_one_window() {
        let title = |settings: Value| window_title(&json!({ "inputSettings": settings }));
        assert_eq!(
            title(json!({
                "capture_mode": "window",
                "window": "Call of Duty#3A Warzone #221:IW8:cod.exe",
            })),
            Some("Call of Duty: Warzone #1".into())
        );
        // OBS keeps the last window after the capture goes back to any fullscreen game.
        assert_eq!(
            title(json!({ "window": "Minecraft:GLFW30:javaw.exe" })),
            None
        );
        assert_eq!(
            title(json!({ "capture_mode": "window", "window": ":Shell:explorer.exe" })),
            None
        );
    }
}
