//! Instagram: the signed-in professional account and the broadcast it opens for each live.

mod account;
mod broadcast;
mod graph;

use serde_json::{json, Map, Value};
use tauri::AppHandle;

use super::account_destination;
use super::provider::{
    status_fields, AccountProvider, Attended, AutoBroadcast, AutoBroadcastFailure, LiveEnd,
    LoginOptions, Opening, PlatformReading, ProvisionedIngest, SignOutOutcome,
};
use crate::auth::{bootstrap_enabled, AccountChannel, OauthConfig};
use crate::config::Settings;
use crate::i18n::Msg;
use crate::stream_info::{Sent, StreamInfo};
use broadcast::State;

pub struct Instagram;

fn broadcast_title(settings: &Settings) -> &str {
    settings
        .stream_overrides
        .get("instagram")
        .and_then(|own| own.title.as_deref())
        .unwrap_or(&settings.stream_title)
        .trim()
}

impl AccountProvider for Instagram {
    fn id(&self) -> &'static str {
        "instagram"
    }

    fn signed_in(&self) -> bool {
        account::signed_in()
    }

    fn login_start(&self, app: &AppHandle, _options: LoginOptions) {
        account::login_start(app.clone());
    }

    fn logout(&self, app: &AppHandle) -> Result<SignOutOutcome, String> {
        account::logout(app)
    }

    fn status(&self, _app: &AppHandle, cfg: &OauthConfig) -> Map<String, Value> {
        status_fields(json!({
            "instagram": self.signed_in(),
            "instagramLogin": account::username(),
            "instagramReady": account::login_ready(cfg),
        }))
    }

    fn signed_out_status(&self) -> Map<String, Value> {
        status_fields(json!({
            "instagram": false,
            "instagramLogin": null,
            "instagramReady": false,
        }))
    }

    fn apply_bootstrap(&self, entry: &Value, config: &mut OauthConfig) {
        config.instagram_ready = bootstrap_enabled(entry);
    }

    fn account_channel(&self, _app: &AppHandle) -> Option<AccountChannel> {
        account::username().map(|username| AccountChannel {
            platform: "instagram",
            value: username,
            aliases: Vec::new(),
            name: String::new(),
        })
    }

    fn auto_broadcast(&self) -> Option<&dyn AutoBroadcast> {
        Some(self)
    }

    fn before_go_live(&self, app: &AppHandle) {
        account::renew_in_background(app);
    }

    /// `attend` already reads it, so this asks Meta nothing.
    fn live_status(
        &self,
        _app: &AppHandle,
        _channel: &AccountChannel,
        _stream_key: Option<&str>,
    ) -> Option<Result<PlatformReading, String>> {
        account::broadcast_state().map(|state| {
            Ok(PlatformReading {
                live: state == State::Started,
                ..Default::default()
            })
        })
    }

    fn live_status_interval_ms(&self) -> u64 {
        5_000
    }

    /// Instagram takes a title only as the broadcast is created, and nothing else.
    fn set_stream_info(&self, app: &AppHandle, info: &StreamInfo) -> Result<Sent, String> {
        let running = account::broadcast_state().is_some_and(|state| state != State::Over);
        Ok(if info.title.is_none() {
            Sent::Nothing
        } else if running {
            Sent::Warned(Msg::StreamInfoInstagramMidLive.now())
        } else if account_destination(self.id(), &crate::config::load(app).targets).is_some() {
            Sent::WithTheLive
        } else {
            Sent::Nothing
        })
    }
}

impl AutoBroadcast for Instagram {
    fn enabled(&self, _settings: &Settings) -> bool {
        self.signed_in()
    }

    fn open(
        &self,
        app: &AppHandle,
        settings: &Settings,
        generation: u64,
        _opening: Opening,
    ) -> Result<ProvisionedIngest, String> {
        let created = account::open_broadcast(app, broadcast_title(settings), generation)?;
        Ok(ProvisionedIngest {
            url: created.url,
            key: created.key,
        })
    }

    fn attend(&self, generation: u64, live: &dyn Attended) -> Option<String> {
        account::attend(generation, live)
    }

    /// A live that fell ends here too: Meta does not say how long a broadcast waits for video.
    fn close(&self, _app: &AppHandle, generation: u64, _end: LiveEnd) -> Result<(), String> {
        account::close_broadcast(generation)
    }

    fn open_failure(&self) -> AutoBroadcastFailure {
        AutoBroadcastFailure {
            error_code: "instagram_auto_provision_failed",
            title: Msg::NotifyInstagramOpenFailedTitle.now(),
            unknown_reason: Msg::InstagramUnreachable.now(),
            // Instagram gives each live a key of its own, so a saved one belongs to an old live.
            saved_key: None,
        }
    }

    fn close_failure(&self) -> (String, String) {
        (
            Msg::NotifyInstagramCleanupFailedTitle.now(),
            Msg::NotifyInstagramCleanupFailedBody.now(),
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::stream_info::PlatformStreamInfo;

    #[test]
    fn its_own_title_wins_over_the_shared_one() {
        let mut settings = Settings {
            stream_title: " geral ".into(),
            ..Default::default()
        };
        assert_eq!(broadcast_title(&settings), "geral");
        let own = PlatformStreamInfo {
            title: Some("só no Instagram".into()),
            ..Default::default()
        };
        settings.stream_overrides.insert("instagram".into(), own);
        assert_eq!(broadcast_title(&settings), "só no Instagram");
        assert_eq!(broadcast_title(&Settings::default()), "");
    }
}
