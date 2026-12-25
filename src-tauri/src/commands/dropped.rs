//! A live that fell instead of being ended, and the broadcast its viewers may still be watching.

use super::broadcasts::{broadcasters, close_auto_broadcasts, Broadcaster};
use super::{notify, now_ms};
use crate::engine::EngineActivityGuard;
use crate::i18n::Msg;
use crate::platforms::provider::{LiveEnd, Opening};
use crate::session;
use crate::AppState;
use serde::Serialize;
use std::collections::BTreeMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Manager};

/// Past this the viewers have gone, and the next live is another one.
const WINDOW_MS: u64 = 60 * 60 * 1000;
const LOOK_EVERY: Duration = Duration::from_secs(60);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DroppedLive {
    platform: &'static str,
    /// Epoch milliseconds.
    dropped_at: u64,
    /// None when the platform does not say.
    viewers: Option<u64>,
}

/// Accounts whose last live ended since Corneta opened, and when. The report of that live takes a
/// moment to close, and the streamer can start again before that.
static OFF_AIR: Mutex<BTreeMap<&str, u64>> = Mutex::new(BTreeMap::new());

fn off_air() -> std::sync::MutexGuard<'static, BTreeMap<&'static str, u64>> {
    OFF_AIR
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner)
}

pub(super) fn went_off_air<'a>(platforms: impl Iterator<Item = &'a String>) {
    let now = now_ms() as u64;
    off_air()
        .extend(platforms.filter_map(|id| Some((crate::platforms::destination_account(id)?, now))));
}

/// When the last live that reached this account went off the air. A crash counts from its last
/// reading, and a start that never got a signal does not count.
fn off_air_since(app: &AppHandle, account: &str) -> Option<u64> {
    if let Some(ended_at) = off_air().get(account) {
        return Some(*ended_at);
    }
    session::recover_incomplete_sessions(app);
    session::list_lives(app)
        .into_iter()
        .find(|live| {
            live.air_sec > 0
                && live.platforms.iter().any(|platform| {
                    crate::platforms::destination_account(&platform.platform_id) == Some(account)
                })
        })
        .map(|live| live.ended_at)
}

fn just_dropped(dropped_at: u64, now: u64) -> bool {
    now.saturating_sub(dropped_at) <= WINDOW_MS
}

fn left_recently(app: &AppHandle, (provider, auto): Broadcaster) -> bool {
    auto.left_open()
        && off_air_since(app, provider.id())
            .is_some_and(|dropped_at| just_dropped(dropped_at, now_ms() as u64))
}

/// `resume` is the streamer's choice. Without one, a live started right after a drop goes back.
pub(super) fn opening(app: &AppHandle, broadcaster: Broadcaster, resume: Option<bool>) -> Opening {
    if resume.unwrap_or_else(|| left_recently(app, broadcaster)) {
        Opening::Resume
    } else {
        Opening::New
    }
}

/// Closing Corneta to fix what dropped the live must not send the viewers away.
pub(crate) fn live_end_on_quit(app: &AppHandle, was_on_air: bool) -> LiveEnd {
    if !was_on_air && broadcasters().any(|broadcaster| left_recently(app, broadcaster)) {
        LiveEnd::NeverAired
    } else {
        LiveEnd::Finished
    }
}

fn is_live(app: &AppHandle) -> bool {
    app.state::<AppState>().engine.lock().unwrap().live
}

/// The generation of the last live, held so that no update installs meanwhile. None during a live.
fn between_lives(app: &AppHandle) -> Option<(u64, EngineActivityGuard)> {
    let state = app.state::<AppState>();
    let engine = state.engine.lock().unwrap();
    (!engine.live).then(|| (engine.start_gen, engine.begin_pending_activity()))
}

/// When the live that left this broadcast open fell. Once nobody is coming back, ends it instead.
fn waiting_since(app: &AppHandle, (provider, auto): Broadcaster) -> Option<u64> {
    if is_live(app) || !auto.left_open() {
        return None;
    }
    let dropped_at = off_air_since(app, provider.id())?;
    if just_dropped(dropped_at, now_ms() as u64) {
        return Some(dropped_at);
    }
    let (generation, _activity) = between_lives(app)?;
    log::info!("{}: ending a broadcast nobody came back to", provider.id());
    if auto.close(app, generation, LiveEnd::Finished).is_err() {
        let (title, body) = auto.close_failure();
        notify(app, &title, &body);
    }
    None
}

/// Ends what a dropped live left open even when no window is there to offer it.
pub(crate) fn watch_dropped_live(app: &AppHandle) {
    static WATCHING: AtomicBool = AtomicBool::new(false);
    if WATCHING.swap(true, Ordering::AcqRel) {
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        // A live or a rehearsal in between does not settle what was left open.
        while is_live(&app)
            || broadcasters().any(|broadcaster| waiting_since(&app, broadcaster).is_some())
        {
            std::thread::sleep(LOOK_EVERY);
        }
        WATCHING.store(false, Ordering::Release);
    });
}

/// The live that fell and can go on in the same broadcast.
#[tauri::command]
pub async fn dropped_live(app: AppHandle) -> Option<DroppedLive> {
    tauri::async_runtime::spawn_blocking(move || find(&app))
        .await
        .ok()
        .flatten()
}

fn find(app: &AppHandle) -> Option<DroppedLive> {
    let config = crate::config::load(app);
    broadcasters().find_map(|(provider, auto)| {
        let dropped_at = waiting_since(app, (provider, auto))?;
        let destination = crate::platforms::account_destination(provider.id(), &config.targets);
        if destination.is_none() || !auto.enabled(&config.settings) {
            return None;
        }
        let waiting = auto.waiting(app)?;
        Some(DroppedLive {
            platform: provider.id(),
            dropped_at,
            viewers: waiting.viewers,
        })
    })
}

/// Ends it on the platform instead of going back.
#[tauri::command]
pub async fn end_dropped_live(app: AppHandle) -> Result<(), String> {
    let (generation, activity) = between_lives(&app).ok_or_else(|| Msg::EngineAlreadyLive.now())?;
    let failures = tauri::async_runtime::spawn_blocking(move || {
        let _activity = activity;
        close_auto_broadcasts(&app, generation, LiveEnd::Finished)
    })
    .await
    .map_err(|error| error.to_string())?;
    match failures.into_iter().next() {
        Some((_, body)) => Err(body),
        None => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use super::{just_dropped, WINDOW_MS};

    #[test]
    fn a_live_can_go_on_for_an_hour_after_it_fell() {
        assert!(just_dropped(5_000, 5_000));
        assert!(just_dropped(5_000, 5_000 + WINDOW_MS));
        assert!(!just_dropped(5_000, 5_001 + WINDOW_MS));
        assert!(just_dropped(6_000, 5_000), "the clock went back");
    }
}
