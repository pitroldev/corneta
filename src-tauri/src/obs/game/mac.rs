//! OBS on macOS keeps only the number of the window it captures, or the identifier of the app.

use std::ffi::{c_char, CStr, CString};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde_json::{json, Value};

use super::super::{checked, request_with, Socket};

/// How the sources call their ways of capturing. The one left out takes a whole display.
const WINDOW: i64 = 1;
const APPLICATION: i64 = 2;
/// OBS goes through every window on the computer to answer, and a title seldom changes.
const ASK_AGAIN: Duration = Duration::from_secs(60);

struct Titled {
    window: u32,
    title: String,
    at: Instant,
}

static LAST: Mutex<Option<Titled>> = Mutex::new(None);

pub(super) fn names(socket: &mut Socket, input: &str, settings: &Value) -> Vec<String> {
    let window = settings["window"]
        .as_u64()
        .and_then(|id| u32::try_from(id).ok());
    let old_source = settings["window_name"].as_str();
    let kind = if old_source.is_some() {
        WINDOW
    } else {
        settings["type"].as_i64().unwrap_or_default()
    };
    match (kind, window) {
        (WINDOW, Some(window)) => {
            let Some(app) = app_name(None, window) else {
                return Vec::new();
            };
            let title = match old_source {
                Some(title) => Some(title.to_owned()),
                None => title(socket, input, window),
            };
            title.into_iter().chain([app]).collect()
        }
        (APPLICATION, _) => {
            let app = settings["application"].as_str();
            app.and_then(|app| app_name(Some(app), 0))
                .into_iter()
                .collect()
        }
        _ => Vec::new(),
    }
}

/// The title of a window, which macOS tells only to programs that may record the screen, such as OBS.
/// OBS leaves out a game in full screen while the streamer is on another desktop, and then the last
/// title is still right.
fn title(socket: &mut Socket, input: &str, window: u32) -> Option<String> {
    let mut last = LAST
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner);
    last.take_if(|last| last.window != window);
    if last
        .as_ref()
        .is_none_or(|last| last.at.elapsed() > ASK_AGAIN)
    {
        if let Some(title) = listed(socket, input, window) {
            *last = Some(Titled {
                window,
                title,
                at: Instant::now(),
            });
        }
    }
    last.as_ref().map(|last| last.title.clone())
}

fn listed(socket: &mut Socket, input: &str, window: u32) -> Option<String> {
    const LIST: &str = "GetInputPropertiesListPropertyItems";
    let answer = request_with(
        socket,
        LIST,
        "corneta-game-window",
        json!({ "inputName": input, "propertyName": "window" }),
    )
    .ok()?;
    let answer = checked(answer, LIST).ok()?;
    let items = answer.get("propertyItems")?.as_array()?;
    let item = items.iter().find(|item| item["itemValue"] == window)?;
    // `[App] Title`
    let (_, title) = item["itemName"].as_str()?.split_once("] ")?;
    Some(title.to_owned())
}

/// The name of the app that owns the window, or that has this identifier. None for one that is gone and
/// for one that says it is not a game: the title of a browser is nobody else's business.
fn app_name(identifier: Option<&str>, window: u32) -> Option<String> {
    unsafe extern "C" {
        fn corneta_captured_app(identifier: *const c_char, window: u32) -> *mut c_char;
    }
    let identifier = identifier.map(CString::new).transpose().ok()?;
    // SAFETY: the identifier outlives the call, and the bridge returns null or an owned string from
    // strdup, copied before it is freed.
    unsafe {
        let name = corneta_captured_app(
            identifier
                .as_ref()
                .map_or(std::ptr::null(), |id| id.as_ptr()),
            window,
        );
        if name.is_null() {
            return None;
        }
        let copied = CStr::from_ptr(name).to_string_lossy().into_owned();
        libc::free(name.cast());
        Some(copied)
    }
}
