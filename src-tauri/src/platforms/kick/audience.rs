//! Live viewers and followers from Kick's public channel endpoint.

use serde_json::Value;

use std::time::Duration;

use crate::chat::ChannelCounts;
use crate::config::ChatSource;
use crate::http_client as ureq;
use crate::platforms::provider::AudienceReader;

fn kick_counts(slug: &str) -> ChannelCounts {
    let slug = slug.trim().trim_start_matches('@').to_lowercase();
    if slug.is_empty() {
        return ChannelCounts::default();
    }
    let url = format!("https://kick.com/api/v2/channels/{slug}");
    let Some(body) = ureq::get(&url)
        .set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36")
        .set("Accept", "application/json")
        .timeout(Duration::from_secs(6))
        .call()
        .ok()
        .and_then(|r| r.into_string().ok())
    else {
        return ChannelCounts::default();
    };
    serde_json::from_str::<Value>(&body)
        .map(|v| parse_counts(&v))
        .unwrap_or_default()
}

fn parse_counts(v: &Value) -> ChannelCounts {
    let text = |path: &str| v.pointer(path).and_then(Value::as_str).map(str::to_owned);
    let followers = v.get("followers_count").and_then(|x| x.as_u64());
    if followers.is_none() {
        log::debug!("kick: missing followers_count in channel response");
    }
    ChannelCounts {
        viewers: v
            .pointer("/livestream/viewer_count")
            .and_then(|x| x.as_u64()),
        followers,
        title: text("/livestream/session_title"),
        category: text("/livestream/categories/0/name"),
        ..Default::default()
    }
}

pub(super) struct Reader;

impl AudienceReader for Reader {
    fn read(&mut self, source: &ChatSource) -> Option<ChannelCounts> {
        Some(kick_counts(&source.value))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn one_answer_brings_the_audience_and_what_the_channel_streams() {
        let live = parse_counts(&json!({
            "followers_count": 90,
            "livestream": {
                "viewer_count": 7,
                "session_title": "Ranked",
                "categories": [{ "name": "VALORANT" }],
            },
        }));
        assert_eq!((live.viewers, live.followers), (Some(7), Some(90)));
        assert_eq!(live.title.as_deref(), Some("Ranked"));
        assert_eq!(live.category.as_deref(), Some("VALORANT"));

        let offline = parse_counts(&json!({ "followers_count": 90, "livestream": null }));
        assert_eq!((offline.viewers, offline.followers), (None, Some(90)));
        assert_eq!((offline.title, offline.category), (None, None));
    }
}
