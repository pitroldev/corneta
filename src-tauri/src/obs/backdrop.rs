//! A scene as it is without Corneta's overlays, for the editor that draws them again on top.
//! OBS only photographs a whole scene or a single source, so the sources are put together here.

use super::{checked, request, request_with, ConnErr, Socket};
use base64::{engine::general_purpose::STANDARD, Engine};
use image::{codecs::jpeg::JpegEncoder, ImageFormat, Rgb, Rgb32FImage, RgbImage, RgbaImage};
use serde_json::{json, Value};

/// Groups and nested scenes can hold each other; a real collection never gets this deep.
const MAX_DEPTH: usize = 6;
const WIDTH: u32 = 960;

/// Takes a point of a source to the screen: `x' = a·x + c·y + e` and `y' = b·x + d·y + f`.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Place([f64; 6]);

impl Place {
    const SCREEN: Self = Self([1.0, 0.0, 0.0, 1.0, 0.0, 0.0]);

    /// For what is inside a group or a scene that is itself placed on the screen.
    fn within(self, outer: Self) -> Self {
        let Self([a, b, c, d, e, f]) = self;
        let Self([oa, ob, oc, od, oe, of]) = outer;
        Self([
            oa * a + oc * b,
            ob * a + od * b,
            oa * c + oc * d,
            ob * c + od * d,
            oa * e + oc * f + oe,
            ob * e + od * f + of,
        ])
    }
}

#[derive(Debug, PartialEq)]
struct Layer {
    source: String,
    size: [f64; 2],
    /// Left, top, right and bottom of what the crop leaves, in pixels of the source.
    cut: [f64; 4],
    place: Place,
}

/// OBS combines these bits per axis; without either, the item is centred.
fn aligned(alignment: u64, axis: usize, length: f64) -> f64 {
    const START: [u64; 2] = [1, 4];
    const END: [u64; 2] = [2, 8];
    if alignment & END[axis] != 0 {
        length
    } else if alignment & START[axis] != 0 {
        0.0
    } else {
        length / 2.0
    }
}

/// OBS mixes colours as light; a picture stores it along the curve of sRGB.
fn light(stored: usize) -> f32 {
    let value = stored as f32 / 255.0;
    if value <= 0.040_45 {
        value / 12.92
    } else {
        ((value + 0.055) / 1.055).powf(2.4)
    }
}

fn stored(light: f32) -> u8 {
    let value = if light <= 0.003_130_8 {
        light * 12.92
    } else {
        1.055 * light.powf(1.0 / 2.4) - 0.055
    };
    (value * 255.0).round() as u8
}

impl Layer {
    /// Follows `update_item_transform` of libobs: cropped, scaled into its box and turned around its
    /// anchor. None for a source without a picture, such as a microphone or a closed game.
    fn of(source: &str, transform: &Value, outer: Place) -> Option<Self> {
        let number = |key: &str| transform[key].as_f64().unwrap_or(0.0);
        let bits = |key: &str| transform[key].as_u64().unwrap_or(0);
        let size = [number("sourceWidth"), number("sourceHeight")];
        let cut = [
            number("cropLeft"),
            number("cropTop"),
            size[0] - number("cropRight"),
            size[1] - number("cropBottom"),
        ];
        let left = [cut[2] - cut[0], cut[3] - cut[1]];
        let mut scale = [number("scaleX"), number("scaleY")];
        if left.iter().any(|side| *side <= 0.0) || scale.contains(&0.0) {
            return None;
        }

        let bounds = [number("boundsWidth"), number("boundsHeight")];
        let ratio = [0, 1].map(|axis| bounds[axis] / (left[axis] * scale[axis].abs()));
        let fit = match transform["boundsType"].as_str().unwrap_or_default() {
            "OBS_BOUNDS_STRETCH" => Some(ratio),
            "OBS_BOUNDS_SCALE_INNER" => Some([ratio[0].min(ratio[1]); 2]),
            "OBS_BOUNDS_SCALE_OUTER" => Some([ratio[0].max(ratio[1]); 2]),
            "OBS_BOUNDS_SCALE_TO_WIDTH" => Some([ratio[0]; 2]),
            "OBS_BOUNDS_SCALE_TO_HEIGHT" => Some([ratio[1]; 2]),
            "OBS_BOUNDS_MAX_ONLY" => Some([ratio[0].min(ratio[1]).min(1.0); 2]),
            _ => None,
        };
        let mut origin = [0.0; 2];
        for axis in [0, 1] {
            scale[axis] *= fit.map_or(1.0, |fit| fit[axis]);
            let drawn = left[axis] * scale[axis];
            origin[axis] = if fit.is_some() {
                aligned(bits("boundsAlignment"), axis, drawn.abs() - bounds[axis])
                    + aligned(bits("alignment"), axis, bounds[axis])
                    // Mirrored, it stays where it was.
                    + drawn.min(0.0)
            } else {
                aligned(bits("alignment"), axis, drawn)
            };
        }

        let (sin, cos) = number("rotation").to_radians().sin_cos();
        let start = [0, 1].map(|axis| -cut[axis] * scale[axis] - origin[axis]);
        let place = Place([
            cos * scale[0],
            sin * scale[0],
            -sin * scale[1],
            cos * scale[1],
            cos * start[0] - sin * start[1] + number("positionX"),
            sin * start[0] + cos * start[1] + number("positionY"),
        ]);
        Some(Self {
            source: source.to_owned(),
            size,
            cut,
            place: place.within(outer),
        })
    }

    fn photo(&self, socket: &mut Socket) -> Result<Option<RgbaImage>, ConnErr> {
        super::scene::pause_between_pictures();
        let answer = request_with(
            socket,
            "GetSourceScreenshot",
            "corneta-backdrop-picture",
            json!({
                "sourceName": self.source,
                // It keeps the transparency, and this quality is its fastest.
                "imageFormat": "png",
                "imageWidth": (self.size[0] / 2.0).round().clamp(8.0, f64::from(WIDTH)),
                "imageCompressionQuality": 90,
            }),
        )?;
        let picture = checked(answer, "GetSourceScreenshot").unwrap_or_default();
        Ok(picture["imageData"]
            .as_str()
            .and_then(|url| STANDARD.decode(url.split_once(',')?.1).ok())
            .and_then(|png| image::load_from_memory_with_format(&png, ImageFormat::Png).ok())
            .map(|photo| photo.into_rgba8()))
    }

    fn paint(&self, photo: &RgbaImage, screen: &mut Rgb32FImage, zoom: f64) {
        let Place([a, b, c, d, e, f]) = self.place;
        let area = a * d - b * c;
        let lights: [f32; 256] = std::array::from_fn(light);
        let pixel = |at: f64, axis: usize, side: u32| {
            ((at / self.size[axis] * f64::from(side)) as u32).min(side - 1)
        };
        for (x, y, out) in screen.enumerate_pixels_mut() {
            let x = (f64::from(x) + 0.5) / zoom - e;
            let y = (f64::from(y) + 0.5) / zoom - f;
            let at = [(d * x - c * y) / area, (a * y - b * x) / area];
            if (0..2).any(|axis| at[axis] < self.cut[axis] || at[axis] >= self.cut[axis + 2]) {
                continue;
            }
            let ink = photo.get_pixel(
                pixel(at[0], 0, photo.width()),
                pixel(at[1], 1, photo.height()),
            );
            // The colours come already multiplied by the transparency.
            let behind = 1.0 - f32::from(ink[3]) / 255.0;
            for channel in 0..3 {
                out[channel] = lights[usize::from(ink[channel])] + out[channel] * behind;
            }
        }
    }
}

fn shows_overlay(socket: &mut Socket, input: &str, overlays: u16) -> Result<bool, ConnErr> {
    let settings = request_with(
        socket,
        "GetInputSettings",
        "corneta-backdrop-input",
        json!({ "inputName": input }),
    )?;
    let settings = &checked(settings, "GetInputSettings")?["inputSettings"];
    Ok(settings["is_local_file"] != true
        && settings["url"]
            .as_str()
            .is_some_and(|url| crate::overlay::page_at(url, overlays).is_some()))
}

/// Adds what a scene shows, bottom up, and says whether an overlay was left out.
fn collect(
    socket: &mut Socket,
    (list, name): (&str, &str),
    outer: Place,
    depth: usize,
    overlays: u16,
    layers: &mut Vec<Layer>,
) -> Result<bool, ConnErr> {
    let items = request_with(
        socket,
        list,
        "corneta-backdrop-items",
        json!({ "sceneName": name }),
    )?;
    let items = checked(items, list)?;
    let mut found = false;
    for item in items["sceneItems"].as_array().into_iter().flatten() {
        if item["sceneItemEnabled"] != true {
            continue;
        }
        let Some(source) = item["sourceName"].as_str() else {
            continue;
        };
        let Some(layer) = Layer::of(source, &item["sceneItemTransform"], outer) else {
            continue;
        };
        let list = if item["isGroup"] == true {
            Some("GetGroupSceneItemList")
        } else {
            (item["sourceType"] == "OBS_SOURCE_TYPE_SCENE").then_some("GetSceneItemList")
        };
        if let Some(list) = list.filter(|_| depth > 0) {
            let before = layers.len();
            let inside = (list, source);
            if collect(socket, inside, layer.place, depth - 1, overlays, layers)? {
                found = true;
                continue;
            }
            // A single picture is closer to what OBS draws than its parts.
            layers.truncate(before);
        } else if item["inputKind"] == "browser_source" && shows_overlay(socket, source, overlays)?
        {
            found = true;
            continue;
        }
        layers.push(layer);
    }
    Ok(found)
}

/// None when the scene has none of the overlays on that port: OBS's own picture of it will do.
pub(super) fn picture(
    socket: &mut Socket,
    scene: &str,
    overlays: u16,
) -> Result<Option<String>, ConnErr> {
    let mut layers = Vec::new();
    let top = ("GetSceneItemList", scene);
    if !collect(socket, top, Place::SCREEN, MAX_DEPTH, overlays, &mut layers)? {
        return Ok(None);
    }
    let video = request(socket, "GetVideoSettings", "corneta-backdrop-video")?;
    let side = |key: &str| video[key].as_f64().filter(|side| *side > 0.0);
    let (Some(width), Some(height)) = (side("baseWidth"), side("baseHeight")) else {
        return Ok(None);
    };
    let zoom = f64::from(WIDTH) / width;
    let mut screen = Rgb32FImage::new(WIDTH, (height * zoom).round() as u32);
    for layer in &layers {
        if let Some(photo) = layer.photo(socket)? {
            layer.paint(&photo, &mut screen, zoom);
        }
    }
    let screen = RgbImage::from_fn(screen.width(), screen.height(), |x, y| {
        Rgb(screen.get_pixel(x, y).0.map(stored))
    });
    let mut jpeg = Vec::new();
    let encoded = JpegEncoder::new_with_quality(&mut jpeg, 80).encode_image(&screen);
    Ok(encoded
        .is_ok()
        .then(|| format!("data:image/jpeg;base64,{}", STANDARD.encode(jpeg))))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A source of 200×100 pixels at 50,20, as obs-websocket describes it.
    fn transform(changes: Value) -> Value {
        let mut transform = json!({
            "sourceWidth": 200.0, "sourceHeight": 100.0,
            "positionX": 50.0, "positionY": 20.0, "rotation": 0.0,
            "scaleX": 1.0, "scaleY": 1.0, "alignment": 5,
            "boundsType": "OBS_BOUNDS_NONE", "boundsAlignment": 0,
            "boundsWidth": 0.0, "boundsHeight": 0.0,
            "cropLeft": 0, "cropTop": 0, "cropRight": 0, "cropBottom": 0,
        });
        for (key, value) in changes.as_object().unwrap() {
            transform[key] = value.clone();
        }
        transform
    }

    /// Where the first and the last corner of what is left of the source are on the screen.
    fn corners(changes: Value) -> [i64; 4] {
        let Layer { place, cut, .. } =
            Layer::of("Source", &transform(changes), Place::SCREEN).unwrap();
        let Place([a, b, c, d, e, f]) = place;
        let at = |x: f64, y: f64| [a * x + c * y + e, b * x + d * y + f].map(|v| v.round() as i64);
        let (first, last) = (at(cut[0], cut[1]), at(cut[2], cut[3]));
        [first[0], first[1], last[0], last[1]]
    }

    #[test]
    fn sources_are_placed_as_obs_places_them() {
        assert_eq!(corners(json!({})), [50, 20, 250, 120]);
        assert_eq!(
            corners(json!({ "scaleX": 2.0, "scaleY": 0.5 })),
            [50, 20, 450, 70]
        );
        let cropped = json!({ "cropLeft": 40, "cropBottom": 50 });
        assert_eq!(corners(cropped), [50, 20, 210, 70]);
        // Anchored by its bottom right corner, by its centre, and turned around each anchor.
        assert_eq!(corners(json!({ "alignment": 10 })), [-150, -80, 50, 20]);
        assert_eq!(corners(json!({ "alignment": 0 })), [-50, -30, 150, 70]);
        assert_eq!(corners(json!({ "rotation": 90.0 })), [50, 20, -50, 220]);
        let turned = json!({ "rotation": 180.0, "alignment": 0 });
        assert_eq!(corners(turned), [150, 70, -50, -30]);
    }

    #[test]
    fn a_source_in_a_box_follows_its_fit() {
        let fit = |kind: &str, changes: Value| {
            let mut all = json!({
                "boundsType": format!("OBS_BOUNDS_{kind}"), "boundsWidth": 400.0,
                "boundsHeight": 400.0, "positionX": 0.0, "positionY": 0.0,
            });
            all.as_object_mut()
                .unwrap()
                .extend(changes.as_object().unwrap().clone());
            corners(all)
        };
        assert_eq!(fit("STRETCH", json!({})), [0, 0, 400, 400]);
        assert_eq!(fit("SCALE_INNER", json!({})), [0, 100, 400, 300]);
        assert_eq!(fit("SCALE_OUTER", json!({})), [-200, 0, 600, 400]);
        assert_eq!(fit("SCALE_TO_WIDTH", json!({})), [0, 100, 400, 300]);
        assert_eq!(fit("SCALE_TO_HEIGHT", json!({})), [-200, 0, 600, 400]);
        assert_eq!(fit("MAX_ONLY", json!({})), [100, 150, 300, 250]);
        assert_eq!(
            fit("MAX_ONLY", json!({ "scaleX": 4.0, "scaleY": 4.0 }))[2],
            400
        );
        let mirrored = json!({ "scaleX": -1.0, "boundsAlignment": 5 });
        assert_eq!(fit("SCALE_INNER", mirrored), [400, 0, 0, 200]);
    }

    #[test]
    fn nothing_is_drawn_for_a_source_without_a_picture() {
        for changes in [
            json!({ "sourceWidth": 0.0 }),
            json!({ "cropLeft": 200 }),
            json!({ "scaleY": 0.0 }),
        ] {
            let transform = transform(changes);
            assert_eq!(Layer::of("Mic", &transform, Place::SCREEN), None);
        }
        assert_eq!(Layer::of("Mic", &Value::Null, Place::SCREEN), None);
    }

    fn item(name: &str, kind: &str, changes: Value) -> Value {
        json!({
            "sourceName": name, "sourceType": "OBS_SOURCE_TYPE_INPUT", "inputKind": kind,
            "isGroup": null, "sceneItemEnabled": true, "sceneItemTransform": transform(changes),
        })
    }

    /// Reads "Live" from an OBS whose browser sources show `url`.
    fn collected(items: Value, group: Value, url: &str) -> (bool, Vec<(String, Place)>) {
        let (port, obs) = crate::obs::tests::fake_obs(json!({
            "GetSceneItemList": { "sceneItems": items },
            "GetGroupSceneItemList": { "sceneItems": group },
            "GetInputSettings": { "inputSettings": { "url": url } },
        }));
        let mut socket = super::super::connect_identify("127.0.0.1", port, "")
            .ok()
            .unwrap();
        let mut layers = Vec::new();
        let live = ("GetSceneItemList", "Live");
        let found = collect(&mut socket, live, Place::SCREEN, 2, 7393, &mut layers).ok();
        let _ = socket.close(None);
        drop(socket);
        obs.join().unwrap();
        let layers = layers.into_iter().map(|layer| (layer.source, layer.place));
        (found.unwrap(), layers.collect())
    }

    #[test]
    fn only_corneta_overlays_are_left_out_of_the_scene() {
        const CHAT: &str = "http://127.0.0.1:7393/chat?pos=bottom";
        let mut hidden = item("Old camera", "dshow_input", json!({}));
        hidden["sceneItemEnabled"] = json!(false);
        let mut group = item("Extras", "", json!({ "scaleX": 2.0, "scaleY": 2.0 }));
        group["isGroup"] = json!(true);
        let items = json!([
            item(
                "Game",
                "game_capture",
                json!({ "positionX": 0.0, "positionY": 0.0 })
            ),
            hidden,
            group,
            item("Camera", "dshow_input", json!({})),
        ]);
        let inside = json!([
            item("Chat", "browser_source", json!({})),
            item(
                "Frame",
                "image_source",
                json!({ "positionX": 10.0, "positionY": 5.0 })
            ),
        ]);

        let (found, layers) = collected(items.clone(), inside.clone(), CHAT);
        assert!(found);
        let names: Vec<_> = layers.iter().map(|(name, _)| name.as_str()).collect();
        assert_eq!(names, ["Game", "Frame", "Camera"]);
        // The group doubles what is in it and starts at 50,20.
        assert_eq!(layers[1].1, Place([2.0, 0.0, 0.0, 2.0, 70.0, 30.0]));

        // Any other page belongs to the scene, and its group is kept whole.
        for other in ["https://example.invalid/chat", "http://localhost:8080/chat"] {
            let (found, layers) = collected(items.clone(), inside.clone(), other);
            assert!(!found, "{other}");
            let names: Vec<_> = layers.iter().map(|(name, _)| name.as_str()).collect();
            assert_eq!(names, ["Game", "Extras", "Camera"], "{other}");
        }
    }

    #[test]
    fn layers_are_mixed_by_their_transparency() {
        let mut screen = Rgb32FImage::from_pixel(4, 2, Rgb([light(100); 3]));
        // Its left half is solid red; the other, half of a white already multiplied.
        let photo = RgbaImage::from_fn(2, 1, |x, _| {
            image::Rgba([[255, 0, 0, 255], [128, 128, 128, 128]][x as usize])
        });
        let whole = json!({ "positionX": 0.0, "positionY": 0.0, "cropBottom": 50 });
        let layer = Layer::of("Frame", &transform(whole), Place::SCREEN).unwrap();
        layer.paint(&photo, &mut screen, 0.02);
        let row = |y| [0, 1, 2, 3].map(|x| screen.get_pixel(x, y).0.map(stored));
        let mixed = [144; 3];
        assert_eq!(row(0), [[255, 0, 0], [255, 0, 0], mixed, mixed]);
        assert_eq!(row(1), [[100; 3]; 4], "the crop left it out");
    }
}
