//! Platforms the app knows: destination presets shared with the frontend through
//! `src/platforms/<id>/destination.json`, and the chat and account providers registered below.

pub mod categories;
pub mod cinefy;
pub mod emotes;
pub mod instagram;
pub mod kick;
pub mod provider;
pub mod twitch;
pub mod youtube;

use crate::config::{AppConfig, Target, VideoPreset};
use provider::{AccountProvider, ChatProvider};
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;

static CHAT_PROVIDERS: [&dyn ChatProvider; 4] = [
    &twitch::Twitch,
    &youtube::Youtube,
    &kick::Kick,
    &cinefy::Cinefy,
];

static ACCOUNT_PROVIDERS: [&dyn AccountProvider; 4] = [
    &twitch::Twitch,
    &youtube::Youtube,
    &kick::Kick,
    &instagram::Instagram,
];

pub fn chat_providers() -> &'static [&'static dyn ChatProvider] {
    &CHAT_PROVIDERS
}

pub fn chat_provider(id: &str) -> Option<&'static dyn ChatProvider> {
    CHAT_PROVIDERS.iter().copied().find(|p| p.id() == id)
}

pub fn account_providers() -> &'static [&'static dyn AccountProvider] {
    &ACCOUNT_PROVIDERS
}

pub fn account_provider(id: &str) -> Option<&'static dyn AccountProvider> {
    ACCOUNT_PROVIDERS.iter().copied().find(|p| p.id() == id)
}

// build.rs assembles every src/platforms/<id>/destination.json into one document.
const CATALOG: &str = include_str!(concat!(env!("OUT_DIR"), "/destinations.json"));

#[derive(Clone, Copy, Debug, Default, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum VideoCodec {
    #[default]
    H264,
    Hevc,
    Av1,
}

impl VideoCodec {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::H264 => "h264",
            Self::Hevc => "hevc",
            Self::Av1 => "av1",
        }
    }

    pub fn from_obs_encoder(encoder: &str) -> Self {
        let low = encoder.trim().to_ascii_lowercase();
        if low.contains("av1") {
            Self::Av1
        } else if low.contains("hevc") || low.contains("h265") || low.contains("x265") {
            Self::Hevc
        } else {
            Self::H264
        }
    }

    pub fn from_mediamtx_track(track: &str) -> Option<Self> {
        match track.trim().to_ascii_uppercase().as_str() {
            "H264" | "AVC" => Some(Self::H264),
            "H265" | "HEVC" => Some(Self::Hevc),
            "AV1" => Some(Self::Av1),
            _ => None,
        }
    }

    const fn bit(self) -> u8 {
        match self {
            Self::H264 => 1 << 0,
            Self::Hevc => 1 << 1,
            Self::Av1 => 1 << 2,
        }
    }
}

/// Bitmask keeping `CopyLimits: Copy` while deserializing `acceptedCodecs` arrays.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct AcceptedCodecs(u8);

impl AcceptedCodecs {
    pub const H264_ONLY: Self = Self(VideoCodec::H264.bit());

    pub const fn from_slice(codecs: &[VideoCodec]) -> Self {
        let mut mask = 0u8;
        let mut i = 0;
        while i < codecs.len() {
            mask |= codecs[i].bit();
            i += 1;
        }
        Self(if mask == 0 {
            VideoCodec::H264.bit()
        } else {
            mask
        })
    }

    pub const fn accepts(self, codec: VideoCodec) -> bool {
        (self.0 & codec.bit()) != 0
    }

    pub const fn intersect(self, other: Self) -> Self {
        Self(self.0 & other.0)
    }
}

impl Default for AcceptedCodecs {
    fn default() -> Self {
        Self::H264_ONLY
    }
}

impl<'de> Deserialize<'de> for AcceptedCodecs {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        let codecs = Vec::<VideoCodec>::deserialize(deserializer)?;
        Ok(Self::from_slice(&codecs))
    }
}

/// The most a destination takes as-is; beyond it, a copy is refused or degrades viewers.
#[derive(Clone, Copy, Debug, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CopyLimits {
    /// Limits the shorter side, so a 2560×1440 canvas counts as 1440p.
    pub max_height: u32,
    pub max_fps: u32,
    pub max_kbps: u32,
    #[serde(default)]
    pub accepted_codecs: AcceptedCodecs,
}

impl CopyLimits {
    pub const fn accepts_codec(&self, codec: VideoCodec) -> bool {
        self.accepted_codecs.accepts(codec)
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Destination {
    pub id: String,
    order: u32,
    /// Account provider that can sign in and fill this destination.
    #[serde(default)]
    account: Option<String>,
    pub recommended: VideoPreset,
    #[serde(default)]
    pub copy_limits: Option<CopyLimits>,
    /// Custom ingests may need OBS-style publisher metadata and a separate playpath.
    #[serde(default)]
    pub publisher_compat: bool,
    /// Stands in for destination ids the catalog no longer knows.
    #[serde(default)]
    fallback: bool,
    /// The platform's own test mode, which receives a stream without showing it on the channel.
    #[serde(default)]
    pub rehearsal: Option<RehearsalKey>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RehearsalKey {
    /// Query parameter appended to the stream key.
    pub test_flag: String,
    /// Ingest domains where that parameter is honoured.
    pub hosts: Vec<String>,
}

#[derive(Deserialize)]
struct Catalog {
    destinations: Vec<Destination>,
}

fn catalog() -> &'static [Destination] {
    static DESTINATIONS: OnceLock<Vec<Destination>> = OnceLock::new();
    DESTINATIONS.get_or_init(|| {
        let mut destinations = serde_json::from_str::<Catalog>(CATALOG)
            .expect("destination.json files are embedded at build time and covered by tests")
            .destinations;
        destinations.sort_by(|a, b| a.order.cmp(&b.order).then_with(|| a.id.cmp(&b.id)));
        destinations
    })
}

fn fallback() -> &'static Destination {
    catalog()
        .iter()
        .find(|d| d.fallback)
        .expect("the catalog has a fallback destination")
}

pub fn destination(id: &str) -> Option<&'static Destination> {
    catalog().iter().find(|d| d.id == id)
}

#[cfg(test)]
pub fn destinations() -> &'static [Destination] {
    catalog()
}

pub fn is_destination(id: &str) -> bool {
    destination(id).is_some()
}

/// Unknown ids fall back to the fallback destination's preset.
pub fn recommended_preset(id: &str) -> VideoPreset {
    destination(id).unwrap_or_else(fallback).recommended.clone()
}

/// A catalog id safe to report; anything else is reported as the fallback destination.
pub fn known_destination_id(id: &str) -> &'static str {
    destination(id).unwrap_or_else(fallback).id.as_str()
}

pub fn destination_account(id: &str) -> Option<&'static str> {
    destination(id).and_then(|d| d.account.as_deref())
}

/// The destination an account's broadcast feeds: the first enabled one on its platform.
pub fn account_destination<'a>(
    account: &str,
    targets: impl IntoIterator<Item = &'a Target>,
) -> Option<&'a Target> {
    targets
        .into_iter()
        .find(|target| target.enabled && destination_account(&target.platform_id) == Some(account))
}

/// Whether a signed-in account opens the broadcast that feeds this destination.
pub fn comes_with_account(target: &Target, config: &AppConfig) -> bool {
    destination_account(&target.platform_id)
        .and_then(account_provider)
        .is_some_and(|provider| {
            provider
                .auto_broadcast()
                .is_some_and(|auto| auto.enabled(&config.settings))
                && account_destination(provider.id(), &config.targets)
                    .is_some_and(|first| first.id == target.id)
        })
}

/// The destinations a live can send to. One without an address of its own needs its account.
pub fn reachable_targets(config: &AppConfig) -> Vec<&Target> {
    config
        .targets
        .iter()
        .filter(|target| {
            target.enabled && (!target.ingest_url.is_empty() || comes_with_account(target, config))
        })
        .collect()
}

pub fn copy_limits(id: &str) -> Option<CopyLimits> {
    destination(id).and_then(|d| d.copy_limits)
}

/// Custom RTMP servers accept Enhanced RTMP as-is; catalog platforms accept H.264 unless listed in `acceptedCodecs`.
pub fn accepts_codec(id: &str, codec: VideoCodec) -> bool {
    match destination(id) {
        Some(d) if d.fallback => true,
        Some(d) => {
            d.copy_limits
                .is_some_and(|limits| limits.accepts_codec(codec))
                || codec == VideoCodec::H264
        }
        None => true,
    }
}

pub fn is_vertical(id: &str) -> bool {
    let preset = recommended_preset(id);
    preset.height > preset.width
}

pub fn needs_publisher_compat(id: &str) -> bool {
    destination(id).is_some_and(|d| d.publisher_compat)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn catalog_parses_with_unique_ids_and_a_custom_fallback() {
        let ids: Vec<&str> = catalog().iter().map(|d| d.id.as_str()).collect();
        let unique: std::collections::HashSet<&str> = ids.iter().copied().collect();
        assert_eq!(ids.len(), unique.len(), "{ids:?}");
        // Folders load in any order; the catalog sorts them by `order`.
        let orders: Vec<u32> = catalog().iter().map(|d| d.order).collect();
        assert!(
            orders.windows(2).all(|pair| pair[0] <= pair[1]),
            "{orders:?}"
        );
        assert_eq!(ids.first(), Some(&"twitch"));
        assert_eq!(catalog().iter().filter(|d| d.fallback).count(), 1);
        assert_eq!(
            recommended_preset("nao-existe"),
            recommended_preset("custom")
        );
        assert_eq!(known_destination_id("kick"), "kick");
        assert_eq!(known_destination_id("nao-existe"), "custom");
    }

    #[test]
    fn presets_and_limits_keep_their_values() {
        let p = recommended_preset("youtube");
        assert_eq!(
            (
                p.width,
                p.height,
                p.fps,
                p.video_bitrate_kbps,
                p.audio_bitrate_kbps,
                p.keyframe_sec
            ),
            (1920, 1080, 60, 9000, 192, 2)
        );
        assert_eq!(
            copy_limits("twitch"),
            Some(CopyLimits {
                max_height: 1080,
                max_fps: 60,
                max_kbps: 6000,
                accepted_codecs: AcceptedCodecs::H264_ONLY,
            })
        );
        assert_eq!(copy_limits("kick").map(|l| l.max_kbps), Some(8000));
        assert_eq!(copy_limits("facebook").map(|l| l.max_kbps), Some(9000));
        assert_eq!(copy_limits("youtube").map(|l| l.max_height), Some(2160));
        assert_eq!(copy_limits("tiktok"), None);
        for codec in [VideoCodec::H264, VideoCodec::Hevc, VideoCodec::Av1] {
            assert!(accepts_codec("youtube", codec));
            assert!(accepts_codec("custom", codec));
        }
        for legacy in ["twitch", "kick", "facebook", "tiktok", "instagram", "x"] {
            assert!(accepts_codec(legacy, VideoCodec::H264), "{legacy} h264");
            assert!(!accepts_codec(legacy, VideoCodec::Hevc), "{legacy} hevc");
            assert!(!accepts_codec(legacy, VideoCodec::Av1), "{legacy} av1");
        }
    }

    fn target(id: &str, platform: &str, enabled: bool, ingest_url: &str) -> Target {
        serde_json::from_value(serde_json::json!({
            "id": id, "platformId": platform, "name": id, "enabled": enabled,
            "protocol": "rtmp", "ingestUrl": ingest_url, "hasKey": false,
            "encoding": { "action": "copy", "encoder": "auto" },
        }))
        .unwrap()
    }

    #[test]
    fn an_account_feeds_the_first_enabled_destination_of_its_platform() {
        let targets = [
            target("off", "youtube", false, "rtmp://example.test/app"),
            target("other", "twitch", true, "rtmp://example.test/app"),
            target("first", "youtube", true, "rtmp://example.test/app"),
            target("second", "youtube", true, "rtmp://example.test/app"),
        ];
        let fed = |account| account_destination(account, &targets).map(|t| t.id.as_str());
        assert_eq!(fed("youtube"), Some("first"));
        assert_eq!(fed("twitch"), Some("other"));
        assert_eq!(fed("kick"), None);
    }

    #[test]
    fn a_live_leaves_out_what_is_off_and_what_has_no_address() {
        let config = AppConfig {
            targets: vec![
                target("ready", "twitch", true, "rtmp://example.test/app"),
                target("off", "twitch", false, "rtmp://example.test/app"),
                target("no-address", "tiktok", true, ""),
            ],
            ..Default::default()
        };
        let ids: Vec<_> = reachable_targets(&config)
            .into_iter()
            .map(|target| target.id.as_str())
            .collect();
        assert_eq!(ids, ["ready"]);
    }

    #[test]
    fn every_destination_account_has_a_provider() {
        for destination in catalog() {
            if let Some(account) = destination.account.as_deref() {
                assert!(account_provider(account).is_some(), "{account}");
            }
        }
    }

    #[test]
    fn verticality_and_publisher_compat_come_from_the_catalog() {
        assert!(is_vertical("tiktok"));
        assert!(is_vertical("instagram"));
        assert!(!is_vertical("x"));
        assert!(!is_vertical("twitch"));
        assert!(needs_publisher_compat("custom"));
        assert!(!needs_publisher_compat("twitch"));
    }
}
