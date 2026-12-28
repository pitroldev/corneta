//! How the streamer's overlays look, as saved. `src/overlay/look.ts` knows what each option means and
//! drops what it cannot use; this side only keeps the settings bounded and safe to hand to a page.

use std::collections::{BTreeMap, HashSet};
use std::ops::RangeInclusive;

use serde::{Deserialize, Serialize};
use serde_json::{Number, Value};

use crate::config::Settings;

const MAX_OPTIONS: usize = 260;
const MAX_TEXT: usize = 80;
const MAX_SAVED: usize = 30;
const MAX_LOOK_NAME: usize = 40;
const MAX_RULES: usize = 40;
const MAX_PHRASE: usize = 200;
const MAX_EMOJI: usize = 16;
/// Long enough for a short video of the streamer.
const ALERT_SECS: RangeInclusive<u32> = 2..=60;
/// Percents of what every alert has.
const ALERT_SIZE: RangeInclusive<u32> = 50..=250;
const ALERT_LOUDNESS: RangeInclusive<u32> = 10..=200;
const MAX_HIDDEN_NAMES: usize = 200;
const MAX_HIDDEN_NAME: usize = 64;
const MAX_CHANNEL_NAME: usize = 40;

const DEFAULT_SOUND: &str = "chime";
const SILENCE: &str = "none";
/// A sound the streamer brought is named by its file.
const OWN_SOUND: &str = "file:";

/// Options the streamer changed, by name; anything else stays as Corneta draws it.
pub type Look = BTreeMap<String, Value>;

/// Overlays other than the chat, by name.
pub type SurfaceLooks = BTreeMap<String, SurfaceLook>;

/// How an overlay other than the chat relates to the channel's look.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SurfaceLook {
    /// True leaves the chat's look alone; false adds `look` on top of it.
    #[serde(default)]
    pub apart: bool,
    #[serde(default)]
    pub look: Look,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SavedLook {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub look: Look,
    /// How the other overlays went along with it.
    #[serde(default)]
    pub surfaces: SurfaceLooks,
}

/// How an alert appears and sounds, when it is not like the others.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct AlertChange {
    /// A style of its own, instead of the one the other alerts wear.
    #[serde(skip_serializing_if = "Look::is_empty")]
    pub look: Look,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub emoji: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub image: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub text: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub size: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub enter: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub party: Option<String>,
    /// Seconds on screen instead of the usual time.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub secs: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sound: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub volume: Option<u32>,
}

/// What the streamer changed for one kind of alert.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct AlertRule {
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub off: bool,
    /// Smaller amounts stay off the screen.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub min: Option<Number>,
    #[serde(flatten)]
    pub change: AlertChange,
    /// What changes on top of the rest for the large amounts.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub big: Option<BigChange>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BigChange {
    /// The smallest amount that counts as large.
    pub from: Number,
    #[serde(flatten)]
    pub change: AlertChange,
}

/// The colour and the letters of one place viewers see.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct Face {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
    /// full | plain | pixel
    #[serde(skip_serializing_if = "Option::is_none")]
    pub letters: Option<String>,
}

/// How the channel looks outside the overlays; `src/lib/channelLook.ts` draws with it.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct ChannelLook {
    #[serde(flatten)]
    pub face: Face,
    /// Empty takes the name of the account.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    /// Each place keeps its own instead of all changing together.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub apart: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pause: Option<Face>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub poster: Option<Face>,
}

pub fn default_sound() -> String {
    DEFAULT_SOUND.to_owned()
}

pub fn is_surface(name: &str) -> bool {
    matches!(name, "chat" | "alerts" | "highlight" | "counter")
}

pub fn normalize(settings: &mut Settings) {
    let mut off = HashSet::new();
    settings
        .overlay_off
        .retain(|name| is_surface(name) && off.insert(name.clone()));
    clean(&mut settings.overlay_look);
    clean_surfaces(&mut settings.overlay_surface_looks);

    let mut ids = HashSet::new();
    settings
        .overlay_saved_looks
        .retain(|saved| crate::config::valid_id(&saved.id) && ids.insert(saved.id.clone()));
    settings.overlay_saved_looks.truncate(MAX_SAVED);
    for saved in &mut settings.overlay_saved_looks {
        saved.name = plain(&saved.name, MAX_LOOK_NAME);
        clean(&mut saved.look);
        clean_surfaces(&mut saved.surfaces);
    }

    let rules = std::mem::take(&mut settings.overlay_alert_rules);
    settings.overlay_alert_rules = rules
        .into_iter()
        .filter(|(kind, _)| is_name(kind))
        .take(MAX_RULES)
        .map(|(kind, rule)| (kind, checked(rule)))
        .filter(|(_, rule)| *rule != AlertRule::default())
        .collect();
    if !is_sound(&settings.overlay_alert_sound) {
        settings.overlay_alert_sound = default_sound();
    }
    settings.overlay_alert_volume = settings.overlay_alert_volume.min(100);

    let mut seen = HashSet::new();
    let names = std::mem::take(&mut settings.overlay_chat_hidden_names);
    settings.overlay_chat_hidden_names = names
        .iter()
        .map(|name| plain(name.trim().trim_start_matches('@'), MAX_HIDDEN_NAME).to_lowercase())
        .filter(|name| !name.is_empty() && seen.insert(name.clone()))
        .take(MAX_HIDDEN_NAMES)
        .collect();
    crate::overlay_media::normalize(&mut settings.overlay_media);
    let look = std::mem::take(&mut settings.channel_look);
    settings.channel_look = checked_channel(look);
}

fn checked_channel(look: ChannelLook) -> ChannelLook {
    let own = |face: Option<Face>| {
        face.map(checked_face)
            .filter(|face| look.apart && *face != Face::default())
    };
    ChannelLook {
        face: checked_face(look.face),
        name: look
            .name
            .map(|name| plain(&name, MAX_CHANNEL_NAME))
            .filter(|name| !name.is_empty()),
        apart: look.apart,
        pause: own(look.pause),
        poster: own(look.poster),
    }
}

fn checked_face(face: Face) -> Face {
    Face {
        color: face.color.filter(|color| is_color(color)),
        letters: face
            .letters
            .filter(|letters| matches!(letters.as_str(), "full" | "plain" | "pixel")),
    }
}

fn checked(rule: AlertRule) -> AlertRule {
    AlertRule {
        off: rule.off,
        min: rule.min.filter(is_amount),
        change: checked_change(rule.change),
        big: rule
            .big
            .filter(|big| is_amount(&big.from))
            .map(|big| BigChange {
                from: big.from,
                change: checked_change(big.change),
            }),
    }
}

fn checked_change(mut change: AlertChange) -> AlertChange {
    let within = |range: RangeInclusive<u32>| move |n: u32| n.clamp(*range.start(), *range.end());
    clean(&mut change.look);
    AlertChange {
        look: change.look,
        // Cutting an emoji in the middle would leave another one.
        emoji: change
            .emoji
            .map(|emoji| emoji.trim().to_owned())
            .filter(|emoji| (1..=MAX_EMOJI).contains(&emoji.chars().count()) && is_plain(emoji)),
        image: change
            .image
            .filter(|file| crate::overlay_media::is_picture(file)),
        text: change
            .text
            .map(|text| plain(&text, MAX_PHRASE))
            .filter(|text| !text.is_empty()),
        color: change.color.filter(|color| is_color(color)),
        size: change.size.map(within(ALERT_SIZE)),
        enter: change.enter.filter(|name| is_name(name)),
        party: change.party.filter(|name| is_name(name)),
        secs: change.secs.map(within(ALERT_SECS)),
        sound: change
            .sound
            .filter(|sound| sound == SILENCE || is_sound(sound)),
        volume: change.volume.map(within(ALERT_LOUDNESS)),
    }
}

fn clean(look: &mut Look) {
    look.retain(|option, value| is_name(option) && is_value(value));
    while look.len() > MAX_OPTIONS {
        look.pop_last();
    }
}

fn clean_surfaces(looks: &mut SurfaceLooks) {
    looks.retain(|surface, _| matches!(surface.as_str(), "alerts" | "highlight" | "counter"));
    for own in looks.values_mut() {
        clean(&mut own.look);
    }
}

fn is_value(value: &Value) -> bool {
    match value {
        Value::Bool(_) | Value::Number(_) => true,
        Value::String(text) => text.chars().count() <= MAX_TEXT && is_plain(text),
        Value::Null | Value::Array(_) | Value::Object(_) => false,
    }
}

fn is_amount(amount: &Number) -> bool {
    amount.as_f64().is_some_and(|amount| amount > 0.0)
}

/// Names of options, sounds and the like, which `src/overlay` gives a meaning to.
pub fn is_name(name: &str) -> bool {
    (1..=32).contains(&name.len()) && name.bytes().all(|b| b.is_ascii_alphanumeric())
}

fn is_sound(sound: &str) -> bool {
    match sound.strip_prefix(OWN_SOUND) {
        Some(file) => crate::overlay_media::is_sound(file),
        None => is_name(sound) && sound != SILENCE,
    }
}

fn is_color(color: &str) -> bool {
    color
        .strip_prefix('#')
        .is_some_and(|hex| hex.len() == 6 && hex.bytes().all(|b| b.is_ascii_hexdigit()))
}

fn is_plain(text: &str) -> bool {
    !text.chars().any(char::is_control)
}

/// Text on one line, no longer than what fits.
pub fn plain(text: &str, max: usize) -> String {
    let kept: String = text.chars().filter(|c| !c.is_control()).take(max).collect();
    kept.trim().to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const PICTURE: &str = "0123456789abcdef0123456789abcdef.gif";
    const SOUND: &str = "0123456789abcdef0123456789abcdef.mp3";
    const FAMILY: &str = "\u{1f469}\u{200d}\u{1f469}\u{200d}\u{1f467}\u{200d}\u{1f466}";

    fn normalized(edit: impl FnOnce(&mut Settings)) -> Settings {
        let mut settings = Settings::default();
        edit(&mut settings);
        normalize(&mut settings);
        settings
    }

    fn look(value: Value) -> Look {
        serde_json::from_value(value).unwrap()
    }

    #[test]
    fn a_look_keeps_its_values_as_they_were_written() {
        let chosen = look(json!({
            "accent": "#ff4fa3", "outline": 2.5, "size": 100, "caps": "upper", "avatar": true,
            "font": "local:Trebuchet MS", "after": "💬"
        }));
        let settings = normalized(|s| s.overlay_look = chosen.clone());
        assert_eq!(settings.overlay_look, chosen);
        assert_eq!(settings.overlay_look["size"].to_string(), "100");
    }

    #[test]
    fn only_overlays_there_are_can_be_taken_off() {
        let settings = normalized(|s| {
            s.overlay_off = ["alerts", "banner", "alerts", "chat"]
                .map(String::from)
                .to_vec()
        });
        assert_eq!(settings.overlay_off, ["alerts", "chat"]);
    }

    #[test]
    fn what_no_option_could_hold_is_left_out() {
        let settings = normalized(|s| {
            s.overlay_look = look(json!({
                "accent": "#ff4fa3",
                "bad key": "x",
                "nested": { "a": 1 },
                "list": [1],
                "nothing": null,
                "long": "x".repeat(MAX_TEXT + 1),
                "broken": "a\u{0}b",
            }));
            s.overlay_surface_looks = BTreeMap::from([
                ("alerts".into(), SurfaceLook::default()),
                ("chat".into(), SurfaceLook::default()),
                ("elsewhere".into(), SurfaceLook::default()),
            ]);
        });
        assert_eq!(settings.overlay_look, look(json!({ "accent": "#ff4fa3" })));
        assert_eq!(settings.overlay_surface_looks.len(), 1);
        assert!(settings.overlay_surface_looks.contains_key("alerts"));

        let crowded = normalized(|s| {
            s.overlay_look = (0..1000).map(|i| (format!("o{i}"), json!(i))).collect();
        });
        assert_eq!(crowded.overlay_look.len(), MAX_OPTIONS);
    }

    #[test]
    fn saved_looks_need_their_own_id_and_a_short_name() {
        let saved = |id: &str, name: &str| SavedLook {
            id: id.into(),
            name: name.into(),
            look: look(json!({ "accent": "#ff4fa3" })),
            surfaces: BTreeMap::from([
                ("alerts".into(), SurfaceLook::default()),
                ("elsewhere".into(), SurfaceLook::default()),
            ]),
        };
        let settings = normalized(|s| {
            s.overlay_saved_looks = vec![
                saved("look_1", "  Halloween\n "),
                saved("look_1", "Copy"),
                saved("../x", "Bad"),
            ];
            s.overlay_saved_looks
                .extend((2..60).map(|i| saved(&format!("look_{i}"), &"n".repeat(90))));
        });
        assert_eq!(settings.overlay_saved_looks.len(), MAX_SAVED);
        assert_eq!(settings.overlay_saved_looks[0].name, "Halloween");
        assert_eq!(settings.overlay_saved_looks[0].surfaces.len(), 1);
        assert_eq!(settings.overlay_saved_looks[1].id, "look_2");
        assert_eq!(settings.overlay_saved_looks[1].name.len(), MAX_LOOK_NAME);
    }

    #[test]
    fn alert_rules_keep_what_fits_and_forget_empty_ones() {
        let settings = normalized(|s| {
            s.overlay_alert_rules = serde_json::from_value(json!({
                "follow": { "off": true },
                "sub": {
                    "emoji": FAMILY, "text": " {name} is here! ", "color": "#00ff88",
                    "min": 10, "sound": format!("file:{SOUND}"), "image": PICTURE
                },
                "raid": {
                    "emoji": "x".repeat(40), "color": "red", "min": -1, "sound": "file:../a.mp3",
                    "image": SOUND, "text": "   "
                },
                "tip": { "sound": "none", "secs": 900 },
                "bits": { "sound": "video", "secs": 12 },
                "bad kind": { "off": true }
            }))
            .unwrap();
        });
        let rules = &settings.overlay_alert_rules;
        assert_eq!(
            rules.keys().collect::<Vec<_>>(),
            ["bits", "follow", "sub", "tip"]
        );
        let sub = &rules["sub"].change;
        assert_eq!(sub.emoji.as_deref(), Some(FAMILY));
        assert_eq!(sub.text.as_deref(), Some("{name} is here!"));
        assert_eq!(sub.image.as_deref(), Some(PICTURE));
        assert_eq!(
            serde_json::to_value(&rules["sub"]).unwrap()["min"],
            json!(10)
        );
        assert_eq!(rules["tip"].change.sound.as_deref(), Some("none"));
        assert_eq!(rules["tip"].change.secs, Some(60));
        assert_eq!(rules["bits"].change.sound.as_deref(), Some("video"));
        assert_eq!(rules["bits"].change.secs, Some(12));
    }

    #[test]
    fn a_kind_of_alert_can_have_a_style_and_a_larger_version_of_its_own() {
        let tip = json!({
            "look": { "shape": "ticket", "tilt": -2.5 }, "size": 120, "enter": "drop",
            "party": "coins", "volume": 80,
            "big": {
                "from": 50.5, "look": { "shape": "burst" }, "size": 200, "enter": "spin",
                "party": "fireworks", "sound": "tada", "volume": 150, "secs": 12
            }
        });
        let settings = normalized(|s| {
            s.overlay_alert_rules = serde_json::from_value(json!({
                "tip": tip,
                "raid": {
                    "look": { "bad key": 1 }, "size": 900, "volume": 1, "enter": "../x",
                    "party": "", "big": { "from": 10, "size": 1, "look": { "list": [1] } }
                },
                "bits": { "big": { "from": 0, "size": 200 } }
            }))
            .unwrap();
        });
        let rules = serde_json::to_value(&settings.overlay_alert_rules).unwrap();
        assert_eq!(rules["tip"], tip);
        assert_eq!(
            rules["raid"],
            json!({ "size": 250, "volume": 10, "big": { "from": 10, "size": 50 } })
        );
        assert!(rules.get("bits").is_none());
    }

    #[test]
    fn an_unknown_default_sound_goes_back_to_the_chime() {
        for (sound, kept) in [
            ("coin", "coin".to_owned()),
            ("", default_sound()),
            ("none", default_sound()),
            ("../../x", default_sound()),
            ("file:x.mp3", default_sound()),
        ] {
            let settings = normalized(|s| {
                s.overlay_alert_sound = sound.into();
                s.overlay_alert_volume = 400;
            });
            assert_eq!(settings.overlay_alert_sound, kept, "{sound:?}");
            assert_eq!(settings.overlay_alert_volume, 100);
        }
        let own = format!("file:{SOUND}");
        let settings = normalized(|s| s.overlay_alert_sound = own.clone());
        assert_eq!(settings.overlay_alert_sound, own);
    }

    #[test]
    fn a_channel_look_keeps_what_can_be_drawn() {
        let of = |value: Value| {
            let settings = normalized(|s| s.channel_look = serde_json::from_value(value).unwrap());
            serde_json::to_value(&settings.channel_look).unwrap()
        };
        assert_eq!(of(json!({})), json!({}));
        let whole = json!({
            "color": "#ff4fa3", "letters": "pixel", "name": "Seu Canal", "apart": true,
            "pause": { "color": "#2fd6c3" }, "poster": { "letters": "plain" }
        });
        assert_eq!(of(whole.clone()), whole);
        assert_eq!(
            of(json!({
                "color": "red", "letters": "comic", "name": format!(" {}\n", "n".repeat(90)),
                "apart": true, "pause": { "color": "#12345" }
            })),
            json!({ "name": "n".repeat(39), "apart": true })
        );
        assert_eq!(
            of(json!({ "name": "  ", "pause": { "color": "#2fd6c3" } })),
            json!({})
        );
    }

    #[test]
    fn hidden_names_are_compared_the_way_people_write_them() {
        let settings = normalized(|s| {
            s.overlay_chat_hidden_names = ["@Nightbot", " nightbot ", "", "@", "Maria Ávila"]
                .map(String::from)
                .into();
        });
        assert_eq!(
            settings.overlay_chat_hidden_names,
            ["nightbot", "maria ávila"]
        );
    }
}
