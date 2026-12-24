//! Numbers the streamer changes by hand and viewers see, such as deaths in a game.
//! The values stay out of the settings file: a window saving an older copy of the settings would
//! undo a count made from the phone or a shortcut.

use std::collections::{BTreeMap, HashSet};
use std::io::Write;
use std::path::PathBuf;
use std::sync::{LazyLock, Mutex};

use serde::Serialize;
use serde_json::json;
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::watch;

use crate::config::{AppConfig, Counter, Settings};
use crate::i18n::{Locale, Msg};

pub const MAX_COUNTERS: usize = 6;
pub const MAX_VALUE: u32 = 99_999;
const MAX_NAME: usize = 24;
const ICONS: [&str; 4] = ["skull", "trophy", "flag", "star"];
const FALLBACK_ICON: &str = "star";

type Values = BTreeMap<String, u32>;

#[derive(Default)]
pub struct Counters {
    /// Read from disk on first use.
    values: Mutex<Option<Values>>,
    writing: Mutex<()>,
}

/// A counter with its current value, for the windows, the phone and the stream.
#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CounterState {
    pub id: String,
    pub name: String,
    pub icon: String,
    pub shown: bool,
    pub value: u32,
}

#[derive(Clone, Copy, Debug)]
pub enum Change {
    By(i64),
    To(u32),
}

impl Change {
    fn apply(self, value: u32) -> u32 {
        match self {
            Self::By(delta) => i64::from(value)
                .saturating_add(delta)
                .clamp(0, i64::from(MAX_VALUE)) as u32,
            Self::To(next) => next.min(MAX_VALUE),
        }
    }
}

/// A picture without counters.
pub const EMPTY_SCREEN: &str = r#"{"counters":[]}"#;

/// What the overlay page draws; it always gets the whole picture, so a late page is never behind.
static SCREEN: LazyLock<watch::Sender<String>> =
    LazyLock::new(|| watch::channel(EMPTY_SCREEN.to_owned()).0);

pub fn screen() -> watch::Receiver<String> {
    SCREEN.subscribe()
}

pub fn normalize(counters: &mut Vec<Counter>, locale: Locale) {
    let mut ids = HashSet::new();
    counters.retain(|c| crate::deck::valid_key_id(&c.id) && ids.insert(c.id.clone()));
    counters.truncate(MAX_COUNTERS);
    for counter in counters {
        let name: String = counter.name.trim().chars().take(MAX_NAME).collect();
        counter.name = match name.trim() {
            "" => Msg::CounterDefaultName.text(locale),
            name => name.to_owned(),
        };
        if !ICONS.contains(&counter.icon.as_str()) {
            counter.icon = FALLBACK_ICON.into();
        }
    }
}

fn states(settings: &Settings, values: &Values) -> Vec<CounterState> {
    settings
        .counters
        .iter()
        .map(|counter| CounterState {
            id: counter.id.clone(),
            name: counter.name.clone(),
            icon: counter.icon.clone(),
            shown: counter.shown,
            value: values.get(&counter.id).copied().unwrap_or(0),
        })
        .collect()
}

fn screen_json(settings: &Settings, counters: &[CounterState]) -> String {
    let shown: Vec<&CounterState> = counters.iter().filter(|c| c.shown).collect();
    json!({
        "position": settings.overlay_counter_position,
        "scale": settings.overlay_counter_scale,
        "counters": shown,
    })
    .to_string()
}

/// The counter a keyboard shortcut changes: the first one viewers see.
fn first(settings: &Settings) -> Option<&Counter> {
    settings
        .counters
        .iter()
        .find(|c| c.shown)
        .or(settings.counters.first())
}

fn path(app: &AppHandle) -> Option<PathBuf> {
    Some(app.path().app_config_dir().ok()?.join("counters.json"))
}

fn read(path: Option<PathBuf>) -> Values {
    path.and_then(|path| std::fs::read(path).ok())
        .and_then(|bytes| serde_json::from_slice::<Values>(&bytes).ok())
        .unwrap_or_default()
}

fn with_values<T>(app: &AppHandle, use_values: impl FnOnce(&mut Values) -> T) -> T {
    let state = app.state::<crate::AppState>();
    let mut values = state.counters.values.lock().unwrap();
    use_values(values.get_or_insert_with(|| read(path(app))))
}

pub fn list(app: &AppHandle, config: &AppConfig) -> Vec<CounterState> {
    with_values(app, |values| states(&config.settings, values))
}

/// Shows the current counters everywhere: the windows, the phone and the stream.
pub fn publish(app: &AppHandle, config: &AppConfig) {
    let counters = list(app, config);
    let screen = screen_json(&config.settings, &counters);
    SCREEN.send_if_modified(|current| {
        let changed = *current != screen;
        *current = screen;
        changed
    });
    let _ = app.emit("counters://changed", counters);
    crate::deck::engine_changed(app);
}

/// Applies the change, shows it and then saves it; the caller must be able to wait for the disk.
pub fn change(app: &AppHandle, id: &str, change: Change) -> Result<u32, String> {
    let config = crate::config::load(app);
    if !config.settings.counters.iter().any(|c| c.id == id) {
        return Err(Msg::CounterNotFound.now());
    }
    let value = with_values(app, |values| {
        let slot = values.entry(id.to_owned()).or_default();
        *slot = change.apply(*slot);
        *slot
    });
    publish(app, &config);
    if let Err(error) = save(app, &config.settings) {
        log::warn!("counters: could not save the values: {}", error.kind());
    }
    Ok(value)
}

pub fn change_first(app: &AppHandle, delta: i64) {
    let Some(id) = first(&crate::config::load(app).settings).map(|c| c.id.clone()) else {
        return;
    };
    let app = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let _ = change(&app, &id, Change::By(delta));
    });
}

fn save(app: &AppHandle, settings: &Settings) -> std::io::Result<()> {
    let state = app.state::<crate::AppState>();
    // Taps can overlap; each write takes the values as they are when its turn comes.
    let _turn = state.counters.writing.lock().unwrap();
    let Some(path) = path(app) else {
        return Ok(());
    };
    let kept: Values = with_values(app, |values| {
        values
            .iter()
            .filter(|(id, _)| settings.counters.iter().any(|c| &c.id == *id))
            .map(|(id, value)| (id.clone(), *value))
            .collect()
    });
    let bytes = serde_json::to_vec_pretty(&kept)?;
    crate::config::replace_file(&path, |file| file.write_all(&bytes))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn counter(id: &str, name: &str, shown: bool) -> Counter {
        Counter {
            id: id.into(),
            name: name.into(),
            icon: "skull".into(),
            shown,
        }
    }

    #[test]
    fn a_value_stays_between_zero_and_what_fits_on_screen() {
        assert_eq!(Change::By(1).apply(27), 28);
        assert_eq!(Change::By(-1).apply(0), 0);
        assert_eq!(Change::By(i64::MAX).apply(5), MAX_VALUE);
        assert_eq!(Change::By(i64::MIN).apply(5), 0);
        assert_eq!(Change::To(u32::MAX).apply(5), MAX_VALUE);
    }

    #[test]
    fn broken_duplicate_and_extra_counters_do_not_reach_the_screen() {
        let mut counters = vec![
            counter("k_one", "  Deaths by falling off the same ledge  ", true),
            counter("k_one", "Copy", true),
            counter("bad id!", "Bad", true),
            Counter {
                icon: "nope".into(),
                ..counter("k_blank", "   ", true)
            },
        ];
        counters.extend((0..10).map(|i| counter(&format!("k_{i:02}"), "More", false)));
        normalize(&mut counters, Locale::En);
        assert_eq!(counters.len(), MAX_COUNTERS);
        assert!(counters[0].name.chars().count() <= MAX_NAME);
        assert!(counters[0].name.starts_with("Deaths by falling"));
        assert_eq!(counters[1].name, "Counter");
        assert_eq!(counters[1].icon, FALLBACK_ICON);
    }

    #[test]
    fn only_shown_counters_go_on_stream_and_the_first_one_answers_the_keyboard() {
        let mut settings = Settings {
            counters: vec![
                counter("k_off", "Wins", false),
                counter("k_on", "Deaths", true),
            ],
            ..Settings::default()
        };
        let values = Values::from([("k_on".to_owned(), 27)]);
        let listed = states(&settings, &values);
        assert_eq!(listed[0].value, 0);
        assert_eq!(listed[1].value, 27);
        let screen: serde_json::Value =
            serde_json::from_str(&screen_json(&settings, &listed)).unwrap();
        assert_eq!(screen["position"], "top-right");
        assert_eq!(screen["counters"].as_array().unwrap().len(), 1);
        assert_eq!(screen["counters"][0]["name"], "Deaths");
        assert_eq!(first(&settings).unwrap().id, "k_on");
        settings.counters[1].shown = false;
        assert_eq!(first(&settings).unwrap().id, "k_off");
        settings.counters.clear();
        assert!(first(&settings).is_none());
    }

    #[test]
    fn unreadable_values_start_from_zero() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("counters.json");
        assert!(read(Some(path.clone())).is_empty());
        std::fs::write(&path, b"{ broken").unwrap();
        assert!(read(Some(path.clone())).is_empty());
        std::fs::write(&path, br#"{ "k_one": 12 }"#).unwrap();
        assert_eq!(read(Some(path))["k_one"], 12);
    }
}
