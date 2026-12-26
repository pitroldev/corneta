//! The streamer's own code for the overlays, as saved. It only ever runs in the frame that `overlay.rs`
//! serves; this side keeps its size bounded and hands each page the part it draws.

use std::collections::BTreeMap;
use std::ops::RangeInclusive;

use serde::{Deserialize, Serialize};

use crate::overlay_look::is_name;

/// By overlay, or by `alerts.` and a kind of alert.
pub type OverlayCode = BTreeMap<String, OwnCode>;

/// In bytes, and twice the size of the largest themes around. Matches `MAX_CODE` in
/// `src/overlay/code/options.ts`.
const MAX_TEXT: usize = 400_000;
/// Every change of the settings writes all of it again.
const MAX_ALL: usize = 2_000_000;
const MAX_CODES: usize = 24;
const WIDTH: RangeInclusive<u32> = 100..=3840;
const HEIGHT: RangeInclusive<u32> = 50..=2160;

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct CodePage {
    #[serde(skip_serializing_if = "String::is_empty")]
    pub html: String,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub css: String,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub js: String,
    /// The custom fields of a Streamlabs theme, as the JSON its author wrote.
    #[serde(skip_serializing_if = "String::is_empty")]
    pub fields: String,
}

/// Each way of using code keeps its text while another one is on.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct OwnCode {
    /// css | html | streamlabs | none. Absent leaves an overlay to Corneta, and a kind of alert to what
    /// all of them use.
    #[serde(rename = "use", skip_serializing_if = "Option::is_none")]
    pub way: Option<String>,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub css: String,
    #[serde(skip_serializing_if = "is_blank")]
    pub html: CodePage,
    #[serde(skip_serializing_if = "is_blank")]
    pub streamlabs: CodePage,
    /// The area a Streamlabs theme was drawn for, in pixels.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub width: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub height: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub show: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hide: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub letters: Option<String>,
}

fn is_blank(page: &CodePage) -> bool {
    *page == CodePage::default()
}

impl OwnCode {
    fn texts(&mut self) -> impl Iterator<Item = &mut String> {
        [&mut self.html, &mut self.streamlabs]
            .into_iter()
            .flat_map(|page| {
                [
                    &mut page.html,
                    &mut page.css,
                    &mut page.js,
                    &mut page.fields,
                ]
            })
            .chain([&mut self.css])
    }
}

/// The overlay a code belongs to, when it belongs to one.
fn surface_of(key: &str) -> Option<&str> {
    match key.split_once('.') {
        Some(("alerts", kind)) => is_name(kind).then_some("alerts"),
        Some(_) => None,
        None => matches!(key, "chat" | "alerts" | "highlight" | "counter").then_some(key),
    }
}

/// What the page of one overlay has to know.
pub fn for_page(codes: &OverlayCode, surface: &str) -> OverlayCode {
    codes
        .iter()
        .filter(|(key, _)| surface_of(key) == Some(surface))
        .map(|(key, code)| (key.clone(), code.clone()))
        .collect()
}

pub fn normalize(codes: &mut OverlayCode) {
    let mut room = MAX_ALL;
    *codes = std::mem::take(codes)
        .into_iter()
        .filter(|(key, _)| surface_of(key).is_some())
        .map(|(key, code)| (key, checked(code, &mut room)))
        .filter(|(_, code)| *code != OwnCode::default())
        .take(MAX_CODES)
        .collect();
}

fn checked(mut code: OwnCode, room: &mut usize) -> OwnCode {
    for text in code.texts() {
        text.retain(|c| c != '\0');
        // Half of a program does something nobody wrote, so what does not fit goes as a whole.
        if text.len() > MAX_TEXT || text.len() > *room {
            text.clear();
        }
        *room -= text.len();
    }
    let within = |range: RangeInclusive<u32>| move |n: u32| n.clamp(*range.start(), *range.end());
    let named = |name: &String| is_name(name);
    OwnCode {
        way: code
            .way
            .filter(|way| matches!(way.as_str(), "css" | "html" | "streamlabs" | "none")),
        width: code.width.map(within(WIDTH)),
        height: code.height.map(within(HEIGHT)),
        show: code.show.filter(named),
        hide: code.hide.filter(named),
        letters: code.letters.filter(named),
        ..code
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{json, Value};

    fn normalized(value: Value) -> OverlayCode {
        let mut codes = serde_json::from_value(value).unwrap();
        normalize(&mut codes);
        codes
    }

    #[test]
    fn code_is_kept_letter_by_letter() {
        let page = "<b>\n\t{nome}</b> \u{1f389}";
        let chosen = json!({
            "chat": { "use": "css", "css": ".msg {\r\n  color: red;\n}\n" },
            "alerts": {
                "use": "streamlabs", "width": 800, "height": 600, "show": "bounceIn",
                "hide": "fadeOut", "letters": "wiggle",
                "html": { "html": page, "js": "const a = `${1}`;" },
                "streamlabs": { "html": page, "fields": "{\"a\": 1}" }
            },
            "alerts.tip": { "use": "none" }
        });
        let codes = normalized(chosen.clone());
        assert_eq!(serde_json::to_value(codes).unwrap(), chosen);
    }

    #[test]
    fn what_belongs_to_no_overlay_is_left_out() {
        let codes = normalized(json!({
            "chat": { "use": "exe", "css": "a{}", "width": 9, "height": 9000, "show": "../x" },
            "chat.tip": { "css": "a{}" },
            "alerts.": { "css": "a{}" },
            "alerts.a b": { "css": "a{}" },
            "elsewhere": { "css": "a{}" },
            "counter": {}
        }));
        assert_eq!(
            serde_json::to_value(codes).unwrap(),
            json!({ "chat": { "css": "a{}", "width": 100, "height": 2160 } })
        );
    }

    #[test]
    fn a_text_that_does_not_fit_goes_as_a_whole() {
        let fits = "a".repeat(MAX_TEXT);
        let codes = normalized(json!({
            "chat": { "css": format!("{fits}a"), "html": { "css": "b" } },
            "alerts": { "css": fits, "html": { "html": fits, "css": fits, "js": fits } },
            "highlight": { "css": fits, "html": { "js": "c" } }
        }));
        assert_eq!(codes["chat"].css, "");
        assert_eq!(codes["chat"].html.css, "b");
        let size: usize = codes
            .into_values()
            .map(|mut code| code.texts().map(|text| text.len()).sum::<usize>())
            .sum();
        assert_eq!(size, 4 * MAX_TEXT + 2);
    }

    #[test]
    fn a_page_gets_its_own_code_and_nothing_else() {
        let codes = normalized(json!({
            "chat": { "css": "a" }, "alerts": { "css": "b" }, "alerts.tip": { "css": "c" }
        }));
        let keys = |surface| for_page(&codes, surface).into_keys().collect::<Vec<_>>();
        assert_eq!(keys("alerts"), ["alerts", "alerts.tip"]);
        assert_eq!(keys("chat"), ["chat"]);
        assert!(keys("counter").is_empty());
    }
}
