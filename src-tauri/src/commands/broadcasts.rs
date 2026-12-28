//! The broadcasts signed-in accounts open for a live, look after and end.

use super::live::live_is_current;
use super::live_status::{lose_broadcast, set_target_message, take_lost_broadcast, target_flow};
use super::{capture_native_error, notify};
use crate::config::{Settings, Target};
use crate::engine::{EngineSnapshot, LostBroadcast};
use crate::i18n::Msg;
use crate::keys;
use crate::platforms::provider::{
    AccountProvider, Attended, AutoBroadcast, LiveEnd, ProvisionedIngest,
};
use crate::platforms::{account_destination, account_provider, destination_account};
use crate::AppState;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;
use std::time::Duration;
use tauri::{AppHandle, Manager};

pub(super) type Broadcaster = (&'static dyn AccountProvider, &'static dyn AutoBroadcast);

pub(super) fn broadcasters() -> impl Iterator<Item = Broadcaster> {
    crate::platforms::account_providers()
        .iter()
        .filter_map(|provider| Some((*provider, provider.auto_broadcast()?)))
}

/// The account that opens broadcasts on a destination's platform, when it does with these settings.
pub(super) fn broadcaster_of(target: &Target, settings: &Settings) -> Option<Broadcaster> {
    let provider = destination_account(&target.platform_id).and_then(account_provider)?;
    let auto = provider.auto_broadcast()?;
    auto.enabled(settings).then_some((provider, auto))
}

/// The accounts that open a broadcast for these destinations, each with the one it feeds.
pub(super) fn assign<'a>(
    targets: &[&'a Target],
    settings: &Settings,
) -> Vec<(Broadcaster, &'a Target)> {
    broadcasters()
        .filter(|(_, auto)| auto.enabled(settings))
        .filter_map(|broadcaster| {
            let target = account_destination(broadcaster.0.id(), targets.iter().copied())?;
            Some((broadcaster, target))
        })
        .collect()
}

/// The account that opens a broadcast for a destination joining the live, if any. One already in use
/// opens no other, so that destination needs a server and a key of its own.
pub(super) fn for_joining(
    live: &EngineSnapshot,
    target: &Target,
    key: &str,
    broadcaster: Option<Broadcaster>,
) -> Result<Option<Broadcaster>, String> {
    let broadcaster = broadcaster.filter(|_| !live.account_in_use(&target.platform_id));
    if broadcaster.is_none() && (target.ingest_url.is_empty() || key.trim().is_empty()) {
        return Err(Msg::TargetNeedsKey.now());
    }
    Ok(broadcaster)
}

/// The live a broadcast is opened for.
#[derive(Clone)]
pub(super) struct CurrentLive {
    pub(super) app: AppHandle,
    pub(super) generation: u64,
    pub(super) running: Arc<AtomicBool>,
}

/// What a destination sends to after its account was asked for a broadcast.
pub(super) enum Opened {
    Broadcast(ProvisionedIngest),
    /// The platform did not open one, and the destination's own address and key stand in.
    SavedKey,
    /// Nothing. The destination stays parked, with the reason on its card.
    Parked,
}

pub(super) async fn open(
    live: CurrentLive,
    broadcaster: Broadcaster,
    settings: Settings,
    target_id: String,
    has_saved_key: bool,
    resume: Option<bool>,
) -> Opened {
    let (provider, auto) = broadcaster;
    let (app, generation) = (live.app.clone(), live.generation);
    let opened = tauri::async_runtime::spawn_blocking(move || {
        let opening = super::dropped::opening(&app, broadcaster, resume);
        auto.open(&app, &settings, generation, opening)
    })
    .await;
    let reason = match opened {
        Ok(Ok(ingest)) => {
            log::info!("{}: broadcast provisioned automatically", provider.id());
            attend(live, auto, target_id);
            return Opened::Broadcast(ingest);
        }
        Ok(Err(reason)) => Some(reason),
        Err(_) => None,
    };
    let app = &live.app;
    if !live_is_current(app, generation) {
        return Opened::Parked;
    }
    let failure = auto.open_failure();
    let reason = reason.unwrap_or(failure.unknown_reason);
    let error_id = capture_native_error(app, failure.error_code, "oauth", true, None);
    log::warn!("automatic broadcast: error_id={error_id}");
    if let Some(saved) = failure.saved_key.filter(|_| has_saved_key) {
        // The saved key may still lack a broadcast, so the notice does not promise a live.
        notify(app, &failure.title, &saved.body);
        let message = format!("{} {reason}", saved.target_note);
        set_target_message(app, generation, &target_id, message);
        return Opened::SavedKey;
    }
    let lost = LostBroadcast {
        ended: false,
        reason: reason.clone(),
    };
    if lose_broadcast(app, generation, &target_id, lost).is_some() {
        notify(app, &failure.title, &reason);
    }
    Opened::Parked
}

struct Watched {
    live: CurrentLive,
    target_id: String,
}

impl Attended for Watched {
    fn is_flowing(&self) -> bool {
        target_flow(&self.live.app, &self.target_id)
            .is_some_and(|(state, _)| state == "live" || state == "brb")
    }

    fn wait(&self, duration: Duration) -> bool {
        crate::wake::wait(&self.live.running, duration);
        live_is_current(&self.live.app, self.live.generation)
    }
}

/// Lets the account look after its broadcast, and parks the destination if the platform ends it.
fn attend(live: CurrentLive, auto: &'static dyn AutoBroadcast, target_id: String) {
    let watched = Watched { live, target_id };
    std::thread::spawn(move || {
        let Watched { live, target_id } = &watched;
        let Some(reason) = auto.attend(live.generation, &watched) else {
            return;
        };
        let lost = LostBroadcast {
            ended: true,
            reason: reason.clone(),
        };
        if let Some(name) = lose_broadcast(&live.app, live.generation, target_id, lost) {
            log::info!("automatic broadcast: over before the live");
            let title = Msg::NotifyBroadcastEndedTitle { name: &name }.now();
            notify(&live.app, &title, &reason);
        }
    });
}

/// Where a destination sends after the user asked to try again.
pub(super) struct Retried {
    pub(super) url: String,
    pub(super) key: String,
    /// The account's broadcast, whose key a later retry must not replace with the saved one.
    pub(super) provisioned: bool,
}

/// None when the destination had no broadcast to lose, and when it stays parked.
pub(super) async fn reopen(live: CurrentLive, target_id: &str) -> Option<Retried> {
    let lost = take_lost_broadcast(&live.app, target_id)?;
    let config = crate::config::load(&live.app);
    // The user may have signed in, or typed an address and a key, since it was lost.
    let target = config.targets.iter().find(|target| target.id == target_id);
    let id = target_id.to_owned();
    let key = tauri::async_runtime::spawn_blocking(move || keys::get_key(&id))
        .await
        .ok()
        .flatten();
    let saved = target.zip(key).and_then(|(target, key)| {
        (!target.ingest_url.is_empty() && !key.trim().is_empty()).then(|| Retried {
            url: target.ingest_url.clone(),
            key,
            provisioned: false,
        })
    });
    let broadcaster = target.and_then(|target| broadcaster_of(target, &config.settings));
    let Some(broadcaster) = broadcaster else {
        if saved.is_none() {
            lose_broadcast(&live.app, live.generation, target_id, lost);
        }
        return saved;
    };
    let id = target_id.to_owned();
    let opened = open(
        live,
        broadcaster,
        config.settings.clone(),
        id,
        saved.is_some(),
        None,
    );
    match opened.await {
        Opened::Broadcast(ingest) => Some(Retried {
            url: ingest.url,
            key: ingest.key,
            provisioned: true,
        }),
        Opened::SavedKey => saved,
        Opened::Parked => None,
    }
}

/// Settles the broadcasts accounts used for that live. Each failure is a title and body for the
/// user, and stays recoverable on the next start.
pub(crate) fn close_auto_broadcasts(
    app: &AppHandle,
    generation: u64,
    end: LiveEnd,
) -> Vec<(String, String)> {
    std::thread::scope(|scope| {
        let closing: Vec<_> = broadcasters()
            .map(|(provider, auto)| {
                scope.spawn(move || {
                    auto.close(app, generation, end).is_err().then(|| {
                        log::warn!("{}: automatic broadcast cleanup_pending", provider.id());
                        auto.close_failure()
                    })
                })
            })
            .collect();
        closing
            .into_iter()
            .filter_map(|closed| closed.join().ok().flatten())
            .collect()
    })
}

pub(super) fn close_or_notify(app: &AppHandle, generation: u64, end: LiveEnd) {
    for (title, body) in close_auto_broadcasts(app, generation, end) {
        notify(app, &title, &body);
    }
    if end != LiveEnd::Finished {
        super::dropped::watch_dropped_live(app);
    }
}

/// Platform autostop is off so broadcasts survive reconnects; a live that ends without the stop
/// button, by an error or an aborted start, must still settle what it opened.
pub(super) fn close_auto_broadcasts_later(app: &AppHandle, generation: u64, end: LiveEnd) {
    let activity = app
        .state::<AppState>()
        .engine
        .lock()
        .unwrap()
        .begin_pending_activity();
    let app = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let _activity = activity;
        close_or_notify(&app, generation, end);
    });
}

#[cfg(test)]
mod tests {
    use super::{broadcasters, destination_account, for_joining};
    use crate::config::{AppConfig, Target};
    use crate::engine::EngineSnapshot;

    #[test]
    fn a_second_destination_of_an_account_joins_only_with_a_key_of_its_own() {
        for broadcaster in broadcasters() {
            let platform = crate::platforms::destinations()
                .iter()
                .find(|one| destination_account(&one.id) == Some(broadcaster.0.id()))
                .unwrap();
            let destination = |id: &str| -> Target {
                serde_json::from_value(serde_json::json!({
                    "id": id, "platformId": platform.id, "name": id, "enabled": true,
                    "protocol": "rtmp", "ingestUrl": "rtmp://127.0.0.1/app", "hasKey": true,
                    "encoding": { "action": "copy", "encoder": "auto" },
                }))
                .unwrap()
            };
            let (first, guest) = (destination("first"), destination("guest"));
            let opens = |live: &EngineSnapshot, key: &str| {
                for_joining(live, &guest, key, Some(broadcaster)).map(|account| account.is_some())
            };
            let free = EngineSnapshot::stopped();
            assert_eq!(opens(&free, ""), Ok(true));

            let config = AppConfig {
                targets: vec![first],
                ..Default::default()
            };
            let taken = EngineSnapshot::live(&config, 1);
            assert!(opens(&taken, " ").is_err());
            assert_eq!(opens(&taken, "a-key-of-its-own"), Ok(false));
        }
    }
}
