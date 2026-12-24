//! Live viewers and followers from Twitch's public GraphQL endpoint.

use serde_json::{json, Value};

use std::time::Duration;

use crate::chat::ChannelCounts;
use crate::config::ChatSource;
use crate::http_client as ureq;
use crate::platforms::provider::AudienceReader;

fn twitch_counts(channel: &str) -> ChannelCounts {
    let ch = channel.trim().trim_start_matches('#').to_lowercase();
    if ch.is_empty() {
        return ChannelCounts::default();
    }
    let body = json!({
        "query": format!(
            "query {{ user(login: \"{ch}\") {{ followers {{ totalCount }} stream {{ viewersCount title game {{ name }} }} }} }}"
        )
    })
    .to_string();
    let Some(resp) = ureq::post("https://gql.twitch.tv/gql")
        .set("Client-Id", "kimne78kx3ncx6brgo4mv6wki5h1ko")
        .set("Content-Type", "application/json")
        .timeout(Duration::from_secs(6))
        .send_string(&body)
        .ok()
        .and_then(|r| r.into_string().ok())
    else {
        return ChannelCounts::default();
    };
    serde_json::from_str::<Value>(&resp)
        .map(|v| parse_counts(&v))
        .unwrap_or_default()
}

fn parse_counts(v: &Value) -> ChannelCounts {
    let text = |path: &str| v.pointer(path).and_then(Value::as_str).map(str::to_owned);
    ChannelCounts {
        // Offline stream is null, but followers may still be available.
        viewers: v
            .pointer("/data/user/stream/viewersCount")
            .and_then(|x| x.as_u64()),
        followers: v
            .pointer("/data/user/followers/totalCount")
            .and_then(|x| x.as_u64()),
        title: text("/data/user/stream/title"),
        category: text("/data/user/stream/game/name"),
        ..Default::default()
    }
}

pub(super) struct Reader;

impl AudienceReader for Reader {
    fn read(&mut self, source: &ChatSource) -> Option<ChannelCounts> {
        Some(twitch_counts(&source.value))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn one_answer_brings_the_audience_and_what_the_channel_streams() {
        let user = |stream: Value| {
            parse_counts(&json!({ "data": { "user": {
                "followers": { "totalCount": 310 },
                "stream": stream,
            } } }))
        };
        let live =
            user(json!({ "viewersCount": 42, "title": "Ranked", "game": { "name": "VALORANT" } }));
        assert_eq!((live.viewers, live.followers), (Some(42), Some(310)));
        assert_eq!(live.title.as_deref(), Some("Ranked"));
        assert_eq!(live.category.as_deref(), Some("VALORANT"));

        let without_game = user(json!({ "viewersCount": 1, "title": "Oi", "game": null }));
        assert_eq!(without_game.category, None);

        let offline = user(Value::Null);
        assert_eq!((offline.viewers, offline.followers), (None, Some(310)));
        assert_eq!((offline.title, offline.category), (None, None));
    }
}
