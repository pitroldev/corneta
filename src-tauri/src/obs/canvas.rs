//! Corneta's pages cover the OBS canvas and look there as they do in the editor.

use super::{find_item, req_ok, request, request_with, scene_names, Socket};
use serde_json::{json, Value};

/// Width and height in pixels.
pub(super) type Size = [u32; 2];

/// The screen of the editor, where every size is in pixels of it. All pages had this size before
/// they followed the canvas.
pub(super) const FULL_HD: Size = [1920, 1080];

/// None when OBS does not say it.
pub(super) fn size(socket: &mut Socket) -> Result<Option<Size>, String> {
    let video = request(socket, "GetVideoSettings", "corneta-canvas")?;
    let side = |key: &str| {
        let side = video[key]
            .as_u64()
            .and_then(|side| u32::try_from(side).ok());
        side.filter(|side| *side > 0)
    };
    let sides = side("baseWidth").zip(side("baseHeight"));
    Ok(sides.map(|(width, height)| [width, height]))
}

/// The shape of the canvas, so that the corners meet, with the short side of the editor's screen, so
/// that everything keeps its size.
pub(super) fn page_for(canvas: Size) -> Size {
    let short = u64::from(canvas[0].min(canvas[1]));
    canvas.map(|side| (u64::from(side) * u64::from(FULL_HD[1]) / short) as u32)
}

/// Where OBS puts a new item: in the top left corner, as big as its source.
fn is_untouched(transform: &Value) -> bool {
    let is = |key: &str, value: f64| {
        // OBS keeps places relative to the canvas, so they come back slightly rounded.
        transform[key]
            .as_f64()
            .is_some_and(|now| (now - value).abs() < 0.001)
    };
    transform["boundsType"] == "OBS_BOUNDS_NONE"
        && ["scaleX", "scaleY"].iter().all(|key| is(key, 1.0))
        && ["positionX", "positionY", "rotation"]
            .iter()
            .all(|key| is(key, 0.0))
        && ["cropLeft", "cropTop", "cropRight", "cropBottom"]
            .iter()
            .all(|key| is(key, 0.0))
}

/// The size for a page that OBS already has, or None to leave it as the streamer arranged it.
pub(super) fn refit(
    socket: &mut Socket,
    (scene, item, source): (&str, &Value, &str),
    canvas: Size,
) -> Result<Option<Size>, String> {
    let answer = request_with(
        socket,
        "GetSceneItemTransform",
        "corneta-place",
        json!({ "sceneName": scene, "sceneItemId": item }),
    )?;
    let transform = &answer["d"]["responseData"]["sceneItemTransform"];
    let size =
        ["sourceWidth", "sourceHeight"].map(|key| transform[key].as_f64().unwrap_or(0.0) as u32);
    let page = page_for(canvas);
    if !is_untouched(transform) || ![FULL_HD, page].contains(&size) {
        return Ok(None);
    }
    if size != page {
        // A page has one size in every scene, and another scene may have it arranged.
        let scenes = request(socket, "GetSceneList", "corneta-scenes")?;
        for other in scene_names(&scenes) {
            if other != scene && find_item(socket, &other, source)?.is_some() {
                return Ok(Some(size));
            }
        }
    }
    Ok(Some(page))
}

/// The same as "Fit to screen" in OBS.
pub(super) fn cover(
    socket: &mut Socket,
    item: (&str, &Value),
    [width, height]: Size,
) -> Result<(), String> {
    let transform = json!({
        "boundsType": "OBS_BOUNDS_SCALE_INNER",
        "boundsWidth": width,
        "boundsHeight": height,
    });
    place(socket, item, transform)
}

/// The bottom right, where it leaves most of the scene in sight.
pub(super) fn to_corner(
    socket: &mut Socket,
    item: (&str, &Value),
    canvas: Size,
) -> Result<(), String> {
    let margin = canvas[0].min(canvas[1]) / 40;
    let [width, height] = canvas.map(|side| side * 3 / 10);
    let transform = json!({
        "positionX": canvas[0] - width - margin,
        "positionY": canvas[1] - height - margin,
        "boundsType": "OBS_BOUNDS_SCALE_INNER",
        "boundsWidth": width,
        "boundsHeight": height,
    });
    place(socket, item, transform)
}

fn place(
    socket: &mut Socket,
    (scene, item): (&str, &Value),
    transform: Value,
) -> Result<(), String> {
    let answer = request_with(
        socket,
        "SetSceneItemTransform",
        "corneta-cover",
        json!({ "sceneName": scene, "sceneItemId": item, "sceneItemTransform": transform }),
    )?;
    if !req_ok(&answer) {
        log::warn!(
            "OBS did not fit a page to its canvas: {}",
            answer["d"]["requestStatus"]
        );
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::obs::{add_or_update_browser_source, add_phone_camera, tests::fake_obs};

    const HD: Size = [1280, 720];
    const VERTICAL: Size = [1080, 1920];
    const URL: &str = "http://127.0.0.1:7393/chat";

    #[test]
    fn a_page_has_the_shape_of_the_canvas_and_the_height_of_the_editor() {
        for (canvas, page) in [
            (FULL_HD, FULL_HD),
            (HD, FULL_HD),
            ([1366, 768], FULL_HD),
            ([2560, 1440], FULL_HD),
            ([3840, 2160], FULL_HD),
            ([1440, 900], [1728, 1080]),
            ([3440, 1440], [2580, 1080]),
            (VERTICAL, VERTICAL),
            ([720, 1280], VERTICAL),
        ] {
            assert_eq!(page_for(canvas), page, "{canvas:?}");
        }
    }

    /// An OBS that has the chat in its only scene, where nobody moved it.
    fn with_chat([width, height]: Size) -> Value {
        json!({
            "GetInputList": { "inputs": [
                { "inputName": "Chat", "inputKind": "browser_source" },
            ] },
            "GetSceneItemId": { "sceneItemId": 4 },
            "GetSceneList": { "scenes": [{ "sceneName": "Live", "sceneIndex": 0 }] },
            "GetSceneItemTransform": { "sceneItemTransform": {
                "sourceWidth": width, "sourceHeight": height,
                "positionX": 0.0, "positionY": 0.000_06, "rotation": 0.0,
                "scaleX": 1.0, "scaleY": 1.0,
                "boundsType": "OBS_BOUNDS_NONE", "boundsWidth": 0.0, "boundsHeight": 0.0,
                "cropLeft": 0, "cropTop": 0, "cropRight": 0, "cropBottom": 0,
            } },
        })
    }

    /// Adds the chat and says how big the page became, and which item covers the canvas now.
    fn add(canvas: Size, mut answers: Value) -> (Option<[u64; 2]>, Option<u64>) {
        answers["GetCurrentProgramScene"] = json!({ "currentProgramSceneName": "Live" });
        answers["GetVideoSettings"] = json!({ "baseWidth": canvas[0], "baseHeight": canvas[1] });
        answers["CreateInput"] = json!({ "sceneItemId": 7 });
        answers["CreateSceneItem"] = json!({ "sceneItemId": 8 });
        let (port, obs) = fake_obs(answers);
        add_or_update_browser_source("127.0.0.1", port, "", "Chat", URL).unwrap();
        let requests = obs.join().unwrap();

        let source = requests
            .iter()
            .map(|request| &request["requestData"]["inputSettings"])
            .find(|settings| settings.is_object())
            .unwrap();
        assert_eq!(source["url"], URL);
        let page = source["width"].as_u64().zip(source["height"].as_u64());
        let cover = requests
            .iter()
            .find(|request| request["requestType"] == "SetSceneItemTransform")
            .map(|request| &request["requestData"]);
        if let Some(cover) = cover {
            assert_eq!(cover["sceneName"], "Live");
            assert_eq!(
                cover["sceneItemTransform"],
                json!({
                    "boundsType": "OBS_BOUNDS_SCALE_INNER",
                    "boundsWidth": canvas[0], "boundsHeight": canvas[1],
                })
            );
        }
        (
            page.map(|(width, height)| [width, height]),
            cover.map(|cover| cover["sceneItemId"].as_u64().unwrap()),
        )
    }

    #[test]
    fn a_new_page_covers_the_canvas() {
        assert_eq!(add(HD, json!({})), (Some([1920, 1080]), Some(7)));
        assert_eq!(add([2560, 1440], json!({})), (Some([1920, 1080]), Some(7)));
        assert_eq!(add([1440, 900], json!({})), (Some([1728, 1080]), Some(7)));
        // At the size of the canvas, OBS already puts it in place.
        assert_eq!(add(FULL_HD, json!({})), (Some([1920, 1080]), None));
        assert_eq!(add(VERTICAL, json!({})), (Some([1080, 1920]), None));
    }

    #[test]
    fn a_page_from_an_older_version_covers_the_canvas_when_added_again() {
        assert_eq!(add(HD, with_chat(FULL_HD)), (Some([1920, 1080]), Some(4)));
        assert_eq!(add(FULL_HD, with_chat(FULL_HD)), (Some([1920, 1080]), None));
        assert_eq!(
            add(VERTICAL, with_chat(FULL_HD)),
            (Some([1080, 1920]), None)
        );
        // Another scene may have it arranged for the shape it has now.
        let mut two_scenes = with_chat(FULL_HD);
        two_scenes["GetSceneList"]["scenes"] =
            json!([{ "sceneName": "Break" }, { "sceneName": "Live" }]);
        assert_eq!(add(VERTICAL, two_scenes), (Some([1920, 1080]), Some(4)));
    }

    #[test]
    fn a_page_of_another_scene_covers_the_canvas_in_this_one_too() {
        let mut elsewhere = with_chat(FULL_HD);
        elsewhere["GetSceneItemId"] = Value::Null;
        assert_eq!(add(HD, elsewhere), (Some([1920, 1080]), Some(8)));
    }

    #[test]
    fn a_page_the_streamer_arranged_stays_as_it_is() {
        assert_eq!(add(HD, with_chat(HD)), (None, None), "a size of their own");
        for (key, value) in [
            ("positionX", json!(12.0)),
            ("positionY", json!(-3.0)),
            ("rotation", json!(90.0)),
            ("scaleX", json!(0.667)),
            ("scaleY", json!(-1.0)),
            ("cropBottom", json!(40)),
            ("boundsType", json!("OBS_BOUNDS_SCALE_INNER")),
        ] {
            let mut arranged = with_chat(FULL_HD);
            arranged["GetSceneItemTransform"]["sceneItemTransform"][key] = value;
            assert_eq!(add(HD, arranged), (None, None), "{key}");
        }
    }

    #[test]
    fn a_page_is_added_even_when_obs_does_not_say_its_canvas() {
        let (port, obs) = fake_obs(json!({
            "GetCurrentProgramScene": { "currentProgramSceneName": "Live" },
            "CreateInput": { "sceneItemId": 7 },
        }));
        add_or_update_browser_source("127.0.0.1", port, "", "Chat", URL).unwrap();
        let last = obs.join().unwrap().pop().unwrap();
        assert_eq!(last["requestType"], "CreateInput");
        assert_eq!(last["requestData"]["inputSettings"]["width"], 1920);
    }

    /// Adds the phone's camera and says what changed in OBS.
    fn add_camera(canvas: Size, mut answers: Value) -> Vec<Value> {
        const URL: &str = "http://127.0.0.1:7398/camera";
        answers["GetCurrentProgramScene"] = json!({ "currentProgramSceneName": "Live" });
        answers["GetVideoSettings"] = json!({ "baseWidth": canvas[0], "baseHeight": canvas[1] });
        answers["GetInputSettings"] = json!({ "inputSettings": { "url": URL } });
        answers["CreateInput"] = json!({ "sceneItemId": 7 });
        answers["CreateSceneItem"] = json!({ "sceneItemId": 8 });
        let (port, obs) = fake_obs(answers);
        add_phone_camera("127.0.0.1", port, "", "Phone", URL).unwrap();
        let mut changes = obs.join().unwrap();
        changes.retain(|request| {
            let kind = request["requestType"].as_str().unwrap();
            kind.starts_with("Create") || kind.starts_with("Set")
        });
        changes
            .into_iter()
            .map(|mut change| change["requestData"].take())
            .collect()
    }

    fn corner(item: u32, [x, y]: Size, [width, height]: Size) -> Value {
        json!({ "sceneName": "Live", "sceneItemId": item, "sceneItemTransform": {
            "positionX": x, "positionY": y,
            "boundsType": "OBS_BOUNDS_SCALE_INNER", "boundsWidth": width, "boundsHeight": height,
        } })
    }

    #[test]
    fn a_new_phone_camera_goes_to_the_bottom_right() {
        for (canvas, page, place, size) in [
            (FULL_HD, FULL_HD, [1317, 729], [576, 324]),
            (HD, FULL_HD, [878, 486], [384, 216]),
            (VERTICAL, VERTICAL, [729, 1317], [324, 576]),
        ] {
            let source = json!({
                "sceneName": "Live",
                "inputName": "Phone",
                "inputKind": "browser_source",
                "inputSettings": {
                    "url": "http://127.0.0.1:7398/camera", "width": page[0], "height": page[1],
                },
                "sceneItemEnabled": true,
            });
            assert_eq!(
                add_camera(canvas, json!({})),
                [source, corner(7, place, size)],
                "{canvas:?}"
            );
        }
    }

    #[test]
    fn a_phone_camera_obs_already_has_keeps_its_name_and_its_place() {
        let mut answers = json!({
            "GetInputList": { "inputs": [
                { "inputName": "Webcam", "inputKind": "dshow_input" },
                { "inputName": "Hands", "inputKind": "browser_source" },
            ] },
            "GetSceneItemId": { "sceneItemId": 4 },
        });
        assert!(add_camera(FULL_HD, answers.clone()).is_empty());

        // The scene that is open now does not have it yet.
        answers["GetSceneItemId"] = Value::Null;
        let here = json!({ "sceneName": "Live", "sourceName": "Hands", "sceneItemEnabled": true });
        assert_eq!(
            add_camera(FULL_HD, answers),
            [here, corner(8, [1317, 729], [576, 324])]
        );
    }
}
