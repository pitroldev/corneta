//! Persisted configuration contract shared with src/lib/types.ts.
use crate::i18n::{self, Locale, Msg};
use crate::overlay_code::OverlayCode;
use crate::overlay_look::{AlertRule, ChannelLook, Look, SavedLook, SurfaceLook};
use crate::overlay_media::MediaFile;
use crate::stream_info::StreamOverrides;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::io::{self, Read, Seek, Write};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

pub const CURRENT_SCHEMA_VERSION: u32 = 1;
const MAX_TARGETS: usize = 32;
const MAX_PROFILES: usize = 20;
/// Every crop of a destination stays loaded in its encoder.
const MAX_SCENE_REFRAMES: usize = 24;
const MAX_SCENE_NAME_BYTES: usize = 512;
// Bound the setting at the Windows extended-path limit without truncating a folder name.
const MAX_MEDIA_DIR_UTF16: usize = 32_767;
pub(crate) const MAX_CONFIG_BYTES: u64 = 2 * 1024 * 1024;

#[derive(Debug)]
pub(crate) enum ConfigReadError {
    TooLarge,
    Io(std::io::Error),
}

impl std::fmt::Display for ConfigReadError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::TooLarge => f.write_str(&Msg::ConfigImportTooBig.now()),
            Self::Io(error) => error.fmt(f),
        }
    }
}

/// Bound actual reads, including files that grow after being opened.
fn read_config_bytes(reader: impl Read) -> Result<String, ConfigReadError> {
    let mut bytes = Vec::new();
    reader
        .take(MAX_CONFIG_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(ConfigReadError::Io)?;
    if bytes.len() as u64 > MAX_CONFIG_BYTES {
        return Err(ConfigReadError::TooLarge);
    }
    String::from_utf8(bytes).map_err(|error| {
        ConfigReadError::Io(std::io::Error::new(std::io::ErrorKind::InvalidData, error))
    })
}

pub(crate) fn read_config_file(path: &std::path::Path) -> Result<String, ConfigReadError> {
    read_config_bytes(std::fs::File::open(path).map_err(ConfigReadError::Io)?)
}

pub(crate) fn valid_id(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 80
        && value
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_'))
}

/// Render the field label in the same locale as its enclosing validation message.
fn limited(l: Locale, label: Msg<'_>, value: &str, max: usize) -> Result<(), String> {
    if value.len() > max {
        Err(Msg::ConfigLimitExceeded {
            label: &label.text(l),
            max,
        }
        .text(l))
    } else {
        Ok(())
    }
}

/// Account tokens share the vault service with stream keys, which are named by destination ID.
fn names_account_secret(value: &str) -> bool {
    ["oauth_", "twitch_", "youtube_", "kick_", "instagram_"]
        .iter()
        .any(|prefix| value.starts_with(prefix))
}

/// A destination ID is its stream key's vault entry, so it must not name any other secret.
fn valid_target_id(value: &str) -> bool {
    valid_id(value)
        && !names_account_secret(value)
        && !value.starts_with("alert_")
        && !value.starts_with("chat_send_")
}

pub fn validate_secret_namespace(value: &str) -> Result<(), String> {
    let id = value
        .strip_prefix("alert_")
        .or_else(|| value.strip_prefix("chat_send_"))
        .unwrap_or(value);
    if valid_id(id) && !names_account_secret(value) {
        Ok(())
    } else {
        Err(Msg::ConfigInvalidSecretNamespace.now())
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DeckDevice {
    pub id: String,
    pub name: String,
    /// Unix ms.
    #[serde(default)]
    pub paired_at: u64,
}

/// One step of a phone deck combo; only the fields its action uses are set.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct DeckComboStep {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub required: Option<bool>,
    /// mark | brb | mic | scene | say | pause | wait
    pub action: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub label: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub on: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub muted: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub scene: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub text: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub platform: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub paused: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seconds: Option<u32>,
}

/// A named list of steps the phone runs in order, shared by every paired phone.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DeckCombo {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub steps: Vec<DeckComboStep>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct VideoPreset {
    pub width: u32,
    pub height: u32,
    pub fps: u32,
    pub video_bitrate_kbps: u32,
    pub audio_bitrate_kbps: u32,
    pub keyframe_sec: u32,
}

/// x/y pan across available space (0..1); zoom is the crop height fraction.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CropBox {
    pub x: f64,
    pub y: f64,
    pub zoom: f64,
}

/// x/y pan across available space (0..1); zoom is the crop height fraction (0.25..1).
/// The root crop is the whole portrait frame, or its lower region when split.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Reframe {
    pub x: f64,
    pub y: f64,
    pub zoom: f64,
    /// `split` stacks a camera region over the root crop; absent or `single` keeps one frame.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub layout: Option<String>,
    /// The camera region when split.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub top: Option<CropBox>,
    /// Share of the output height the camera region takes when split.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub split_ratio: Option<f64>,
}

impl Reframe {
    /// The camera region and its height share, when this reframe stacks two regions.
    pub fn split(&self) -> Option<(CropBox, f64)> {
        (self.layout.as_deref() == Some("split")).then(|| {
            (
                self.top.unwrap_or(DEFAULT_SPLIT_TOP),
                self.split_ratio.unwrap_or(DEFAULT_SPLIT_RATIO),
            )
        })
    }
}

/// The crop one OBS scene uses instead of the general one, found by the scene's name.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct SceneReframe {
    pub scene: String,
    #[serde(flatten)]
    pub reframe: Reframe,
}

/// A webcam usually sits in a corner of the canvas.
pub const DEFAULT_SPLIT_TOP: CropBox = CropBox {
    x: 1.0,
    y: 1.0,
    zoom: 0.35,
};
pub const DEFAULT_SPLIT_RATIO: f64 = 0.35;

/// Which local RTMP ingest supplies a destination's input stream.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub enum InputFeed {
    #[default]
    Primary,
    Vertical,
}

impl InputFeed {
    pub fn is_primary(&self) -> bool {
        matches!(self, Self::Primary)
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct TargetEncoding {
    /// copy or transcode in per-platform mode; hybrid uses hybrid_override or automatic selection.
    pub action: String,
    #[serde(default)]
    pub preset: Option<VideoPreset>,
    /// auto | nvenc | qsv | amf | videotoolbox | vaapi | software
    pub encoder: String,
    /// None lets hybrid mode select copy or transcode automatically.
    #[serde(default)]
    pub hybrid_override: Option<String>,
    /// None centers the portrait crop.
    #[serde(default)]
    pub reframe: Option<Reframe>,
    /// Scenes with a crop of their own; every other scene keeps `reframe`.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub scene_reframes: Vec<SceneReframe>,
    /// Separate vertical canvas ingest (`{key}_vertical`) skips reframing and allows zero-GPU copy.
    #[serde(default, skip_serializing_if = "InputFeed::is_primary")]
    pub source_feed: InputFeed,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Target {
    pub id: String,
    pub platform_id: String,
    pub name: String,
    pub enabled: bool,
    pub protocol: String,
    pub ingest_url: String,
    pub has_key: bool,
    pub encoding: TargetEncoding,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct IngestConfig {
    pub protocol: String,
    pub host: String,
    pub port: u32,
    pub app: String,
    pub key: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub minimize_to_tray: bool,
    pub autostart: bool,
    /// Empty means unauthenticated obs-websocket access.
    #[serde(default)]
    pub obs_password: String,
    #[serde(default = "default_true")]
    pub auto_start_obs: bool,
    /// The user confirmed pasting the server and key into OBS by hand.
    #[serde(default)]
    pub obs_manual: bool,
    /// The program the user said they stream with; `None` until they answer.
    #[serde(default)]
    pub encoder_app: Option<String>,
    #[serde(default = "default_live_shortcut")]
    pub live_shortcut: String,
    /// Empty until chosen: an update must not grab global keys the user never asked for.
    #[serde(default)]
    pub mark_moment_shortcut: String,
    #[serde(default)]
    pub brb_shortcut: String,
    #[serde(default)]
    pub youtube_api_key: String,
    #[serde(default)]
    pub chat_sources: Vec<ChatSource>,
    /// Aggregator credentials live in the keyring, not these source records.
    #[serde(default)]
    pub alert_sources: Vec<AlertSource>,
    #[serde(default = "default_true")]
    pub chat_show_emotes: bool,
    #[serde(default = "default_true")]
    pub chat_show_badges: bool,
    #[serde(default = "default_true")]
    pub chat_show_platform: bool,
    #[serde(default)]
    pub chat_show_source: bool,
    #[serde(default)]
    pub chat_show_timestamps: bool,
    #[serde(default = "default_true")]
    pub chat_show_viewers: bool,
    #[serde(default = "default_theme")]
    pub theme: String,
    #[serde(default = "default_text_size")]
    pub text_size: String,
    /// auto | pt-BR | en | es; auto follows the OS locale, including native user-facing errors.
    #[serde(default = "default_language")]
    pub language: String,
    /// Pixel size; also accepts persisted legacy sm/md/lg values.
    #[serde(default = "default_font", deserialize_with = "de_font")]
    pub chat_font_size: u32,
    #[serde(default = "default_font", deserialize_with = "de_font")]
    pub alert_font_size: u32,
    /// auto | row | col
    #[serde(default = "default_both_layout")]
    pub chat_both_layout: String,
    #[serde(default)]
    pub chat_both_alerts_first: bool,
    /// Percentage occupied by the alerts panel (15..75).
    #[serde(default = "default_both_split")]
    pub chat_both_split: u32,
    #[serde(default)]
    pub brb_enabled: bool,
    /// auto | image | video; custom files are stored as brb-slate.*.
    #[serde(default = "default_brb_slate_kind")]
    pub brb_slate_kind: String,
    /// Adaptive bitrate applies only to transcoded destinations.
    #[serde(default = "default_true")]
    pub auto_bitrate: bool,
    /// Opt-in: single-pass loudness correction may pump or conflict with normalization in OBS.
    #[serde(default)]
    pub loudness_normalize: bool,
    /// Integrated loudness target in LUFS.
    #[serde(default = "default_loudness_target")]
    pub loudness_target_lufs: f64,
    /// Opt-in: a dark game scene can look like a failed capture.
    #[serde(default)]
    pub black_screen_alert: bool,
    /// Opt-in: holding scenes and menus sit still on purpose.
    #[serde(default)]
    pub frozen_frame_alert: bool,
    /// Opt-in: a quiet stretch behind a noise gate can read as no sound.
    #[serde(default)]
    pub silent_audio_alert: bool,
    #[serde(default = "default_true")]
    pub youtube_auto_live: bool,
    /// Privacy of the broadcast the auto-live creates; one of `YOUTUBE_PRIVACY`.
    #[serde(default = "default_youtube_privacy")]
    pub youtube_privacy: String,
    /// Sent as selfDeclaredMadeForKids; YouTube then turns the live chat off.
    #[serde(default)]
    pub youtube_made_for_kids: bool,
    #[serde(default)]
    pub stream_title: String,
    /// Last category applied or picked; Twitch and Kick names are not localized.
    #[serde(default)]
    pub stream_category: String,
    #[serde(default)]
    pub stream_overrides: StreamOverrides,
    #[serde(default = "default_true")]
    pub chat_auto_connect: bool,
    #[serde(default = "default_popout_tab")]
    pub chat_popout_tab: String,
    /// Opt-in: chat and alerts in panels of their own instead of one mixed feed.
    #[serde(default)]
    pub chat_popout_split: bool,
    #[serde(default)]
    pub chat_show_alerts_panel: bool,
    /// Loopback-only server with a stable URL between restarts.
    #[serde(default)]
    pub overlay_enabled: bool,
    /// Overlays taken off the screen without touching OBS, by name.
    #[serde(default)]
    pub overlay_off: Vec<String>,
    #[serde(default = "default_true")]
    pub overlay_sound: bool,
    /// top | bottom | center | top-left | top-right | bottom-left | bottom-right
    #[serde(default = "default_overlay_position")]
    pub overlay_position: String,
    #[serde(default = "default_overlay_port")]
    pub overlay_port: u32,
    /// Opt-in: the phone deck listens on the home network only while this is on.
    #[serde(default)]
    pub deck_enabled: bool,
    #[serde(default = "default_deck_port")]
    pub deck_port: u32,
    /// Deck action ids in key order; empty means the built-in layout.
    #[serde(default)]
    pub deck_layout: Vec<String>,
    /// Combos the streamer built on the phone; the layout refers to them as `combo:<id>`.
    #[serde(default)]
    pub deck_combos: Vec<DeckCombo>,
    /// Paired phones. Only native code adds or removes them; each verifier lives in the vault.
    #[serde(default)]
    pub deck_devices: Vec<DeckDevice>,
    /// Opt-in: a phone on the home network can be a camera only while this is on.
    #[serde(default)]
    pub phone_camera_enabled: bool,
    /// bottom | top
    #[serde(default = "default_overlay_chat_position")]
    pub overlay_chat_position: String,
    #[serde(default = "default_overlay_duration")]
    pub overlay_duration_secs: u32,
    /// sm | md | lg
    #[serde(default = "default_overlay_scale")]
    pub overlay_scale: String,
    #[serde(default = "default_true")]
    pub overlay_show_follows: bool,
    #[serde(default = "default_overlay_chat_size")]
    pub overlay_chat_size: u32,
    #[serde(default = "default_overlay_chat_max")]
    pub overlay_chat_max: u32,
    #[serde(default = "default_true")]
    pub overlay_chat_badges: bool,
    #[serde(default = "default_true")]
    pub overlay_chat_platform: bool,
    #[serde(default)]
    pub overlay_chat_hide_commands: bool,
    /// Zero disables message fading.
    #[serde(default)]
    pub overlay_chat_fade_secs: u32,
    /// Chat source ids the stream overlay leaves out; the app still reads them.
    #[serde(default)]
    pub overlay_chat_hidden: Vec<String>,
    #[serde(default = "default_overlay_chat_position")]
    pub overlay_highlight_position: String,
    /// Zero keeps the highlighted message on screen until manually cleared.
    #[serde(default)]
    pub overlay_highlight_duration_secs: u32,
    #[serde(default = "default_theme")]
    pub overlay_highlight_theme: String,
    /// What the streamer changed in how the chat is drawn on stream; empty is Corneta's own drawing.
    #[serde(default)]
    pub overlay_look: Look,
    /// The other overlays wear the chat's look with their own changes: alerts | highlight | counter.
    #[serde(default)]
    pub overlay_surface_looks: BTreeMap<String, SurfaceLook>,
    #[serde(default)]
    pub overlay_saved_looks: Vec<SavedLook>,
    /// By alert kind.
    #[serde(default)]
    pub overlay_alert_rules: BTreeMap<String, AlertRule>,
    #[serde(default)]
    pub overlay_code: OverlayCode,
    /// A sound of `src/overlay/sounds.ts`, or `file:` and a name in `overlay_media`.
    #[serde(default = "crate::overlay_look::default_sound")]
    pub overlay_alert_sound: String,
    #[serde(default = "default_overlay_volume")]
    pub overlay_alert_volume: u32,
    #[serde(default)]
    pub overlay_chat_hide_bots: bool,
    /// People whose messages stay off the stream; the app still shows them.
    #[serde(default)]
    pub overlay_chat_hidden_names: Vec<String>,
    /// Pictures and sounds of the streamer; the files stay in `overlay-media`.
    #[serde(default)]
    pub overlay_media: Vec<MediaFile>,
    /// Colour, letters and name on the pause screen and on the pictures to post; empty until chosen.
    #[serde(default)]
    pub channel_look: ChannelLook,
    /// Changes to the look reach a live as they are made, instead of waiting for the streamer.
    #[serde(default)]
    pub look_straight_on_air: bool,
    #[serde(default)]
    pub counters: Vec<Counter>,
    /// top-left | top | top-right | bottom-left | bottom | bottom-right
    #[serde(default = "default_overlay_counter_position")]
    pub overlay_counter_position: String,
    /// sm | md | lg
    #[serde(default = "default_overlay_scale")]
    pub overlay_counter_scale: String,
    /// Change the first counter on screen; empty until chosen, like the other added shortcuts.
    #[serde(default)]
    pub counter_up_shortcut: String,
    #[serde(default)]
    pub counter_down_shortcut: String,
    /// These two come set: nothing on the chat can be clicked while it is over a game.
    #[serde(default = "default_game_chat_shortcut")]
    pub game_chat_shortcut: String,
    #[serde(default = "default_chat_corner_shortcut")]
    pub chat_corner_shortcut: String,
    /// Display-only original filename; the stored file is renamed to brb-slate.*.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub brb_slate_file_name: Option<String>,
    #[serde(default)]
    pub record_video: bool,
    /// Empty resolves to the current session directory, keeping exported settings portable.
    #[serde(default)]
    pub record_video_dir: String,
    #[serde(default = "default_record_keep_gb")]
    pub record_video_keep_gb: u64,
    /// Separate consent: video consumes disk; chat stores other people's personal data.
    #[serde(default)]
    pub record_chat: bool,
}

fn default_record_keep_gb() -> u64 {
    20
}

fn default_true() -> bool {
    true
}
fn default_loudness_target() -> f64 {
    -14.0
}
pub const YOUTUBE_PRIVACY: [&str; 3] = ["public", "unlisted", "private"];
fn default_youtube_privacy() -> String {
    "public".to_string()
}
fn default_popout_tab() -> String {
    "both".to_string()
}
fn default_overlay_position() -> String {
    "top".to_string()
}
fn default_overlay_port() -> u32 {
    7393
}
fn default_deck_port() -> u32 {
    7394
}
fn default_overlay_chat_position() -> String {
    "bottom".to_string()
}
fn default_overlay_counter_position() -> String {
    "top-right".to_string()
}
fn default_overlay_duration() -> u32 {
    6
}
fn default_overlay_scale() -> String {
    "md".to_string()
}
fn default_overlay_chat_size() -> u32 {
    22
}
fn default_overlay_chat_max() -> u32 {
    12
}
fn default_overlay_volume() -> u32 {
    100
}
fn default_brb_slate_kind() -> String {
    "auto".to_string()
}
fn default_live_shortcut() -> String {
    "CommandOrControl+Alt+L".to_string()
}
/// AltGr is Ctrl+Alt on Windows, and these two letters type nothing with it on most keyboards. Others
/// that would be easier to remember, like G, belong to programs that run in the background.
fn default_game_chat_shortcut() -> String {
    "Control+Alt+KeyH".to_string()
}
fn default_chat_corner_shortcut() -> String {
    "Control+Alt+KeyY".to_string()
}
fn default_theme() -> String {
    "dark".to_string()
}
fn default_text_size() -> String {
    crate::text_size::NORMAL.to_string()
}
fn default_language() -> String {
    "auto".to_string()
}
fn default_font() -> u32 {
    14
}
/// Accept pixel values and persisted legacy sm/md/lg labels.
fn de_font<'de, D: serde::Deserializer<'de>>(d: D) -> Result<u32, D::Error> {
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Sz {
        N(u32),
        S(String),
    }
    Ok(match Sz::deserialize(d)? {
        Sz::N(n) => n.clamp(8, 44),
        Sz::S(s) => match s.as_str() {
            "sm" => 12,
            "lg" => 16,
            _ => 14,
        },
    })
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ChatSource {
    pub id: String,
    pub platform: String, // twitch | youtube | kick | cinefy
    pub value: String,    // channel, slug, or video identifier
    #[serde(default)]
    pub name: String,
    pub enabled: bool,
    /// Recomputed from chat_send_<id> in the vault during get_config.
    #[serde(default)]
    pub has_send_token: bool,
}

/// A number on the stream; `counters.json` keeps its value.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Counter {
    pub id: String,
    pub name: String,
    /// skull | trophy | flag | star
    pub icon: String,
    /// Whether viewers see it.
    #[serde(default = "default_true")]
    pub shown: bool,
}

/// Credentials remain in alert_<id>; get_config recomputes has_token from the vault.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct AlertSource {
    pub id: String,
    pub kind: String, // streamlabs | streamelements
    #[serde(default)]
    pub name: String,
    pub enabled: bool,
    #[serde(default)]
    pub has_token: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            minimize_to_tray: true,
            autostart: false,
            obs_password: String::new(),
            auto_start_obs: true,
            obs_manual: false,
            encoder_app: None,
            live_shortcut: default_live_shortcut(),
            mark_moment_shortcut: String::new(),
            brb_shortcut: String::new(),
            youtube_api_key: String::new(),
            chat_sources: Vec::new(),
            alert_sources: Vec::new(),
            chat_show_emotes: true,
            chat_show_badges: true,
            chat_show_platform: true,
            chat_show_source: false,
            chat_show_timestamps: false,
            chat_show_viewers: true,
            theme: default_theme(),
            text_size: default_text_size(),
            language: default_language(),
            chat_font_size: default_font(),
            alert_font_size: default_font(),
            chat_both_layout: default_both_layout(),
            chat_both_alerts_first: false,
            chat_both_split: default_both_split(),
            brb_enabled: true,
            brb_slate_kind: default_brb_slate_kind(),
            auto_bitrate: true,
            loudness_normalize: false,
            loudness_target_lufs: -14.0,
            black_screen_alert: false,
            frozen_frame_alert: false,
            silent_audio_alert: false,
            youtube_auto_live: true,
            youtube_privacy: default_youtube_privacy(),
            youtube_made_for_kids: false,
            stream_title: String::new(),
            stream_category: String::new(),
            stream_overrides: StreamOverrides::new(),
            chat_auto_connect: true,
            chat_popout_tab: default_popout_tab(),
            chat_popout_split: false,
            chat_show_alerts_panel: false,
            overlay_enabled: false,
            overlay_off: Vec::new(),
            overlay_sound: true,
            overlay_position: default_overlay_position(),
            overlay_port: default_overlay_port(),
            deck_enabled: false,
            deck_port: default_deck_port(),
            deck_layout: Vec::new(),
            deck_combos: Vec::new(),
            deck_devices: Vec::new(),
            phone_camera_enabled: false,
            overlay_chat_position: default_overlay_chat_position(),
            overlay_duration_secs: default_overlay_duration(),
            overlay_scale: default_overlay_scale(),
            overlay_show_follows: true,
            overlay_chat_size: default_overlay_chat_size(),
            overlay_chat_max: default_overlay_chat_max(),
            overlay_chat_badges: true,
            overlay_chat_platform: true,
            overlay_chat_hide_commands: false,
            overlay_chat_fade_secs: 0,
            overlay_chat_hidden: Vec::new(),
            overlay_highlight_position: default_overlay_chat_position(),
            overlay_highlight_duration_secs: 0,
            overlay_highlight_theme: default_theme(),
            overlay_look: Look::new(),
            overlay_surface_looks: BTreeMap::new(),
            overlay_saved_looks: Vec::new(),
            overlay_alert_rules: BTreeMap::new(),
            overlay_code: OverlayCode::new(),
            overlay_alert_sound: crate::overlay_look::default_sound(),
            overlay_alert_volume: default_overlay_volume(),
            overlay_chat_hide_bots: false,
            overlay_chat_hidden_names: Vec::new(),
            overlay_media: Vec::new(),
            channel_look: ChannelLook::default(),
            look_straight_on_air: false,
            counters: Vec::new(),
            overlay_counter_position: default_overlay_counter_position(),
            overlay_counter_scale: default_overlay_scale(),
            counter_up_shortcut: String::new(),
            counter_down_shortcut: String::new(),
            game_chat_shortcut: default_game_chat_shortcut(),
            chat_corner_shortcut: default_chat_corner_shortcut(),
            brb_slate_file_name: None,
            // Both require explicit consent: disk usage and third-party personal data are independent choices.
            record_video: false,
            record_video_dir: String::new(),
            record_video_keep_gb: default_record_keep_gb(),
            record_chat: false,
        }
    }
}

fn default_both_split() -> u32 {
    35
}
fn default_both_layout() -> String {
    "auto".to_string()
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub mode: String,
    pub targets: Vec<Target>,
    /// The live context the profile restores with its destinations; absent in older profiles.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub stream_title: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub stream_category: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub stream_overrides: Option<StreamOverrides>,
    /// One of `YOUTUBE_PRIVACY`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub youtube_privacy: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    #[serde(default)]
    pub schema_version: u32,
    #[serde(default)]
    pub revision: u64,
    pub ingest: IngestConfig,
    /// per-platform | passthrough | hybrid
    pub mode: String,
    pub targets: Vec<Target>,
    #[serde(default)]
    pub settings: Settings,
    #[serde(default)]
    pub profiles: Vec<Profile>,
    #[serde(default)]
    pub active_profile_id: String,
}

impl Default for AppConfig {
    fn default() -> Self {
        AppConfig {
            schema_version: CURRENT_SCHEMA_VERSION,
            revision: 0,
            ingest: IngestConfig {
                protocol: "rtmp".into(),
                host: "127.0.0.1".into(),
                port: 1935,
                app: "live".into(),
                key: "obs".into(),
            },
            mode: "hybrid".into(),
            targets: vec![],
            settings: Settings::default(),
            profiles: vec![],
            active_profile_id: String::new(),
        }
    }
}

impl AppConfig {
    pub fn validate_and_normalize(self) -> Result<Self, String> {
        // Capture one locale so a concurrent language change cannot mix validation messages.
        self.validate_and_normalize_for_locale(i18n::locale())
    }

    fn validate_and_normalize_for_locale(mut self, l: Locale) -> Result<Self, String> {
        if self.schema_version > CURRENT_SCHEMA_VERSION {
            return Err(Msg::ConfigSchemaTooNew {
                n: self.schema_version,
            }
            .text(l));
        }
        self.schema_version = CURRENT_SCHEMA_VERSION;
        if self.targets.len() > MAX_TARGETS || self.profiles.len() > MAX_PROFILES {
            return Err(Msg::ConfigTooManyTargetsOrProfiles.text(l));
        }
        if self.ingest.protocol != "rtmp" {
            return Err(Msg::ConfigIngestMustBeRtmp.text(l));
        }
        self.ingest.host = match self.ingest.host.trim().to_ascii_lowercase().as_str() {
            "127.0.0.1" | "localhost" => "127.0.0.1".into(),
            _ => return Err(Msg::ConfigIngestMustBeLoopback.text(l)),
        };
        if !(1..=65_535).contains(&self.ingest.port) {
            return Err(Msg::ConfigInvalidIngestPort.text(l));
        }
        for (label, value) in [
            (Msg::ConfigLabelIngestApp, &self.ingest.app),
            (Msg::ConfigLabelIngestKey, &self.ingest.key),
        ] {
            if !valid_id(value) {
                return Err(Msg::ConfigInvalidValue {
                    label: &label.text(l),
                }
                .text(l));
            }
        }
        if !matches!(
            self.mode.as_str(),
            "per-platform" | "passthrough" | "hybrid"
        ) {
            return Err(Msg::ConfigInvalidEncodingMode.text(l));
        }

        for target in &mut self.targets {
            normalize_target(target, l)?;
        }
        for profile in &mut self.profiles {
            if !valid_id(&profile.id) || profile.targets.len() > MAX_TARGETS {
                return Err(Msg::ConfigInvalidProfile.text(l));
            }
            limited(l, Msg::ConfigLabelProfileName, &profile.name, 120)?;
            if !matches!(
                profile.mode.as_str(),
                "per-platform" | "passthrough" | "hybrid"
            ) {
                return Err(Msg::ConfigInvalidProfileMode.text(l));
            }
            for target in &mut profile.targets {
                target.has_key = false;
            }
            profile.stream_title = profile
                .stream_title
                .take()
                .map(|title| title.chars().take(200).collect());
            profile.stream_category = profile
                .stream_category
                .take()
                .map(|category| category.chars().take(100).collect());
            if let Some(overrides) = &mut profile.stream_overrides {
                crate::stream_info::normalize(overrides);
            }
            if profile
                .youtube_privacy
                .as_deref()
                .is_some_and(|privacy| !YOUTUBE_PRIVACY.contains(&privacy))
            {
                profile.youtube_privacy = None;
            }
        }
        if !self.active_profile_id.is_empty() && !valid_id(&self.active_profile_id) {
            return Err(Msg::ConfigInvalidActiveProfile.text(l));
        }
        let s = &mut self.settings;
        s.obs_password = s.obs_password.chars().take(512).collect();
        s.youtube_api_key = s.youtube_api_key.chars().take(512).collect();
        s.stream_title = s.stream_title.chars().take(200).collect();
        s.stream_category = s.stream_category.chars().take(100).collect();
        crate::stream_info::normalize(&mut s.stream_overrides);
        if !YOUTUBE_PRIVACY.contains(&s.youtube_privacy.as_str()) {
            s.youtube_privacy = default_youtube_privacy();
        }
        s.chat_sources.truncate(32);
        s.alert_sources.truncate(16);
        for source in &mut s.chat_sources {
            source.has_send_token = false;
            // The Twitch channel is written into an IRC line; CR/LF would start a new command.
            source.value.retain(|c| !c.is_control());
            source.name.retain(|c| !c.is_control());
        }
        for source in &mut s.alert_sources {
            source.has_token = false;
        }
        if !(1..=65_535).contains(&s.overlay_port) {
            return Err(Msg::ConfigInvalidOverlayPort.text(l));
        }
        // Privileged ports need elevation on some systems, and the overlay port is loopback-only.
        if !(1024..=65_535).contains(&s.deck_port) || s.deck_port == s.overlay_port {
            s.deck_port = default_deck_port();
        }
        crate::deck::normalize_combos(&mut s.deck_combos);
        crate::counters::normalize(&mut s.counters, l);
        let mut seen = std::collections::HashSet::new();
        s.deck_layout.retain(|action| {
            crate::deck::is_layout_key(action, &s.deck_combos, &s.counters)
                && seen.insert(action.clone())
        });
        s.deck_layout.truncate(crate::deck::MAX_KEYS);
        let mut device_ids = std::collections::HashSet::new();
        s.deck_devices
            .retain(|device| valid_id(&device.id) && device_ids.insert(device.id.clone()));
        for device in &mut s.deck_devices {
            device.name =
                crate::deck::device_name(&device.name, &Msg::DeckDefaultDeviceName.text(l));
        }
        s.deck_devices.truncate(crate::deck::MAX_DEVICES);
        s.overlay_duration_secs = s.overlay_duration_secs.clamp(1, 60);
        s.overlay_chat_size = s.overlay_chat_size.clamp(8, 72);
        s.overlay_chat_max = s.overlay_chat_max.clamp(1, 100);
        let chat_ids: std::collections::HashSet<&str> =
            s.chat_sources.iter().map(|c| c.id.as_str()).collect();
        let mut hidden = std::collections::HashSet::new();
        s.overlay_chat_hidden
            .retain(|id| chat_ids.contains(id.as_str()) && hidden.insert(id.clone()));
        s.overlay_highlight_duration_secs = s.overlay_highlight_duration_secs.clamp(0, 300);
        if !matches!(
            s.overlay_highlight_position.as_str(),
            "bottom" | "bottom-left" | "bottom-right" | "top"
        ) {
            s.overlay_highlight_position = default_overlay_chat_position();
        }
        if !matches!(
            s.overlay_counter_position.as_str(),
            "top-left" | "top" | "top-right" | "bottom-left" | "bottom" | "bottom-right"
        ) {
            s.overlay_counter_position = default_overlay_counter_position();
        }
        if !matches!(s.overlay_counter_scale.as_str(), "sm" | "md" | "lg") {
            s.overlay_counter_scale = default_overlay_scale();
        }
        if !matches!(s.overlay_highlight_theme.as_str(), "dark" | "light") {
            s.overlay_highlight_theme = default_theme();
        }
        crate::overlay_look::normalize(s);
        crate::overlay_code::normalize(&mut s.overlay_code);
        s.chat_font_size = s.chat_font_size.clamp(8, 44);
        s.alert_font_size = s.alert_font_size.clamp(8, 44);
        s.chat_both_split = s.chat_both_split.clamp(15, 75);
        // FFmpeg's loudnorm rejects targets outside -70..-5 LUFS, which would fail every transcode.
        if !(-70.0..=-5.0).contains(&s.loudness_target_lufs) {
            s.loudness_target_lufs = default_loudness_target();
        }
        if !matches!(s.theme.as_str(), "dark" | "light") {
            s.theme = default_theme();
        }
        if !crate::text_size::is_known(&s.text_size) {
            s.text_size = default_text_size();
        }
        s.record_video_keep_gb = s.record_video_keep_gb.clamp(1, 2048);
        let directory = media_directory(&s.record_video_dir);
        if directory.encode_utf16().count() > MAX_MEDIA_DIR_UTF16 {
            return Err(Msg::RecordDirUnusable.text(l));
        }
        s.record_video_dir = directory.to_owned();
        Ok(self)
    }
}

fn normalize_target(target: &mut Target, l: Locale) -> Result<(), String> {
    if !valid_target_id(&target.id) || !crate::platforms::is_destination(&target.platform_id) {
        return Err(Msg::ConfigInvalidTarget.text(l));
    }
    limited(l, Msg::ConfigLabelTargetName, &target.name, 120)?;
    if !matches!(target.protocol.as_str(), "rtmp" | "rtmps") {
        return Err(Msg::ConfigUnsupportedProtocol.text(l));
    }
    // A NUL cannot be passed in a process argument, so FFmpeg would fail to spawn at all.
    target
        .ingest_url
        .retain(|c| c.is_whitespace() || !c.is_control());
    // A destination is saved as soon as it is added, before its URL is filled in. The
    // frontend blocks going live with it, and the engine skips it.
    if !target.ingest_url.is_empty() {
        let protocol = if target
            .ingest_url
            .get(..8)
            .is_some_and(|prefix| prefix.eq_ignore_ascii_case("rtmps://"))
        {
            "rtmps"
        } else if target
            .ingest_url
            .get(..7)
            .is_some_and(|prefix| prefix.eq_ignore_ascii_case("rtmp://"))
        {
            "rtmp"
        } else {
            return Err(Msg::ConfigInvalidIngestUrl { name: &target.name }.text(l));
        };
        target.protocol = protocol.into();
        let scheme_len = protocol.len() + 3;
        if target.ingest_url.len() > 2_048
            || target.ingest_url[scheme_len..].trim_matches('/').is_empty()
            || target.ingest_url.chars().any(char::is_whitespace)
        {
            return Err(Msg::ConfigInvalidIngestUrl { name: &target.name }.text(l));
        }
    }
    if !matches!(target.encoding.action.as_str(), "copy" | "transcode")
        || !matches!(
            target.encoding.encoder.as_str(),
            "auto" | "nvenc" | "qsv" | "amf" | "videotoolbox" | "vaapi" | "software"
        )
        || target
            .encoding
            .hybrid_override
            .as_deref()
            .is_some_and(|v| !matches!(v, "copy" | "transcode"))
        || target
            .encoding
            .reframe
            .iter()
            .chain(target.encoding.scene_reframes.iter().map(|s| &s.reframe))
            .filter_map(|r| r.layout.as_deref())
            .any(|v| !matches!(v, "single" | "split"))
    {
        return Err(Msg::ConfigInvalidEncodingIn { name: &target.name }.text(l));
    }
    if let Some(p) = &target.encoding.preset {
        if !(160..=7_680).contains(&p.width)
            || !(160..=4_320).contains(&p.height)
            || !(1..=120).contains(&p.fps)
            || !(100..=100_000).contains(&p.video_bitrate_kbps)
            || !(32..=1_536).contains(&p.audio_bitrate_kbps)
            || !(1..=10).contains(&p.keyframe_sec)
        {
            return Err(Msg::ConfigPresetOutOfRange { name: &target.name }.text(l));
        }
    }
    let mut scenes = std::collections::HashSet::new();
    target.encoding.scene_reframes.retain(|s| {
        (1..=MAX_SCENE_NAME_BYTES).contains(&s.scene.len()) && scenes.insert(s.scene.clone())
    });
    target.encoding.scene_reframes.truncate(MAX_SCENE_REFRAMES);
    target.has_key = false;
    Ok(())
}

fn has_duplicates<'a>(ids: impl IntoIterator<Item = &'a str>) -> bool {
    let mut seen = std::collections::HashSet::new();
    ids.into_iter().any(|id| !seen.insert(id))
}

fn url_has_userinfo(url: &str) -> bool {
    url.split_once("://").is_some_and(|(_, rest)| {
        rest.split(['/', '?', '#'])
            .next()
            .is_some_and(|authority| authority.contains('@'))
    })
}

pub(crate) fn media_directory(value: &str) -> &str {
    // A trailing space can distinguish two folders returned by the macOS picker.
    if cfg!(unix) && Path::new(value).is_absolute() {
        value
    } else {
        value.trim()
    }
}

/// Only a plain absolute path on a local drive; an empty value selects the session directory.
fn is_local_absolute_dir(value: &str) -> bool {
    use std::path::{Component, Path};
    if value.is_empty() {
        return true;
    }
    if value.starts_with("//") || value.chars().any(char::is_control) {
        return false;
    }
    let path = Path::new(value);
    let mut components = path.components();
    let rooted = match components.next() {
        #[cfg(windows)]
        Some(Component::Prefix(prefix)) => {
            matches!(prefix.kind(), std::path::Prefix::Disk(_))
                && components.next() == Some(Component::RootDir)
        }
        #[cfg(not(windows))]
        Some(Component::RootDir) => true,
        _ => false,
    };
    rooted
        && path
            .components()
            .all(|c| !matches!(c, Component::ParentDir | Component::CurDir))
}

/// The active settings and every profile that keeps its own.
pub(crate) fn stream_overrides(config: &AppConfig) -> impl Iterator<Item = &StreamOverrides> {
    config
        .profiles
        .iter()
        .filter_map(|profile| profile.stream_overrides.as_ref())
        .chain([&config.settings.stream_overrides])
}

/// A settings file is untrusted input. Credentials and machine-local paths stay as they are on
/// this machine: exports blank the credentials, and Corneta stats and prunes the recording folder.
pub(crate) fn config_from_import(
    raw: &str,
    current: &AppConfig,
    l: Locale,
) -> Result<AppConfig, String> {
    let imported: AppConfig = serde_json::from_str(raw)
        .map_err(|e| Msg::ConfigImportInvalidJson { e: &e.to_string() }.text(l))?;
    let mut cfg = imported.validate_and_normalize_for_locale(l)?;
    for profile in &mut cfg.profiles {
        for target in &mut profile.targets {
            normalize_target(target, l)?;
        }
    }
    // Target IDs key the vault entry and the running FFmpeg; a duplicate would share both.
    let target_lists = std::iter::once(&cfg.targets).chain(cfg.profiles.iter().map(|p| &p.targets));
    for targets in target_lists {
        if has_duplicates(targets.iter().map(|t| t.id.as_str())) {
            return Err(Msg::ConfigInvalidTarget.text(l));
        }
        if let Some(target) = targets.iter().find(|t| url_has_userinfo(&t.ingest_url)) {
            return Err(Msg::ConfigInvalidIngestUrl { name: &target.name }.text(l));
        }
    }
    if has_duplicates(cfg.profiles.iter().map(|p| p.id.as_str())) {
        return Err(Msg::ConfigInvalidProfile.text(l));
    }
    // The file names a cover without carrying the picture, which only this machine may have.
    let covers: std::collections::HashSet<String> = stream_overrides(current)
        .flat_map(|overrides| overrides.values().filter_map(|own| own.cover.clone()))
        .collect();
    for overrides in cfg
        .profiles
        .iter_mut()
        .filter_map(|profile| profile.stream_overrides.as_mut())
        .chain([&mut cfg.settings.stream_overrides])
    {
        for own in overrides.values_mut() {
            own.cover = own.cover.take().filter(|name| covers.contains(name));
        }
        crate::stream_info::normalize(overrides);
    }
    let s = &mut cfg.settings;
    let mut chat_ids = std::collections::HashSet::new();
    s.chat_sources
        .retain(|source| valid_id(&source.id) && chat_ids.insert(source.id.clone()));
    let mut alert_ids = std::collections::HashSet::new();
    s.alert_sources
        .retain(|source| valid_id(&source.id) && alert_ids.insert(source.id.clone()));
    s.obs_password = current.settings.obs_password.clone();
    s.youtube_api_key = current.settings.youtube_api_key.clone();
    // An imported file cannot pair phones; pairing only happens through the PC prompt.
    s.deck_devices = current.settings.deck_devices.clone();
    if !is_local_absolute_dir(&s.record_video_dir) {
        s.record_video_dir = current.settings.record_video_dir.clone();
    }
    cfg.revision = current.revision.saturating_add(1);
    Ok(cfg)
}

fn config_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("config dir: {e}"))?;
    std::fs::create_dir_all(&dir).map_err(|e| format!("mkdir: {e}"))?;
    Ok(dir.join("config.json"))
}

#[derive(Debug, PartialEq, Eq)]
enum ConfigLoadError {
    Structure,
    Validation,
}

impl std::fmt::Display for ConfigLoadError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(match self {
            Self::Structure => "invalid_structure",
            Self::Validation => "invalid_values",
        })
    }
}

#[cfg(test)]
fn config_from_value(
    value: serde_json::Value,
    locale: Locale,
) -> Result<AppConfig, ConfigLoadError> {
    serde_json::from_value::<AppConfig>(value)
        .map_err(|_| ConfigLoadError::Structure)?
        .validate_and_normalize_for_locale(locale)
        .map_err(|_| ConfigLoadError::Validation)
}

pub fn load(app: &AppHandle) -> AppConfig {
    let state = app.state::<crate::AppState>();
    if let Some(config) = state.config_cache.read().unwrap().as_ref() {
        return config.clone();
    }
    let cfg = read_disk(app);
    let cached = state
        .config_cache
        .write()
        .unwrap()
        .get_or_insert(cfg)
        .clone();
    cached
}

fn read_disk(app: &AppHandle) -> AppConfig {
    let path = match config_path(app) {
        Ok(p) => p,
        Err(_) => return AppConfig::default(),
    };
    match read_config_file(&path) {
        Ok(raw) => match serde_json::from_str::<AppConfig>(&raw) {
            Ok(value) => {
                let old_schema = value.schema_version;
                match value
                    .validate_and_normalize_for_locale(i18n::locale())
                    .map_err(|_| ConfigLoadError::Validation)
                {
                    Ok(cfg) => {
                        if old_schema < CURRENT_SCHEMA_VERSION {
                            let backup =
                                path.with_extension(format!("schema-{old_schema}.json.bak"));
                            let _ = std::fs::copy(&path, backup);
                            if let Err(e) = save(app, &cfg) {
                                log::warn!("could not persist configuration migration: {e}");
                            }
                        }
                        cfg
                    }
                    Err(e) => {
                        log::error!("config.json rejected ({e}); preserving it and using defaults");
                        set_aside(&path, "rejected");
                        AppConfig::default()
                    }
                }
            }
            Err(e) => {
                let (reason, label) = if e.is_data() {
                    (ConfigLoadError::Structure.to_string(), "rejected")
                } else {
                    ("invalid_json".to_string(), "corrupt")
                };
                log::error!("config.json rejected ({reason}); preserving it and using defaults");
                set_aside(&path, label);
                AppConfig::default()
            }
        },
        Err(ConfigReadError::TooLarge) => {
            log::error!("config.json exceeds the 2 MiB limit; preserving it and using defaults");
            set_aside(&path, "oversized");
            AppConfig::default()
        }
        Err(_) => AppConfig::default(),
    }
}

static SET_ASIDE: std::sync::Mutex<Option<String>> = std::sync::Mutex::new(None);

/// The next save would replace a file the app could not use, so it is kept under another name.
fn set_aside(path: &std::path::Path, label: &str) {
    let ts = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let kept = path.with_extension(format!("{label}-{ts}.json"));
    if std::fs::rename(path, &kept).is_ok() {
        if let Some(name) = kept.file_name().and_then(|name| name.to_str()) {
            *SET_ASIDE.lock().unwrap() = Some(name.to_string());
        }
    }
}

/// The file name set aside by the last failed load, handed out once for the user notice.
pub fn take_set_aside_notice() -> Option<String> {
    SET_ASIDE.lock().unwrap().take()
}

pub fn save(app: &AppHandle, config: &AppConfig) -> Result<(), String> {
    write_settings(&config_path(app)?, config).map_err(|e| e.to_string())?;
    stored(app, config);
    Ok(())
}

fn stored(app: &AppHandle, config: &AppConfig) {
    *app.state::<crate::AppState>().config_cache.write().unwrap() = Some(config.clone());
    crate::deck::config_saved(app, config);
    crate::phone_camera::config_saved(app, config);
    crate::chat::config_saved(app, config);
    crate::overlay::publish_style(&config.settings);
    crate::counters::publish(app, config);
    crate::text_size::choose(app, &config.settings.text_size);
}

/// Readers see the old file or the new one, never a partial write.
pub(crate) fn replace_file(
    path: &Path,
    write: impl FnOnce(&mut std::fs::File) -> io::Result<()>,
) -> io::Result<()> {
    let dir = path.parent().ok_or(io::ErrorKind::InvalidInput)?;
    let mut tmp = tempfile::NamedTempFile::new_in(dir)?;
    write(tmp.as_file_mut())?;
    tmp.as_file().sync_all()?;
    tmp.persist(path)?;
    Ok(())
}

fn write_settings(path: &Path, config: &AppConfig) -> io::Result<()> {
    let bytes = serde_json::to_vec_pretty(config)?;
    replace_file(path, |file| file.write_all(&bytes))
}

fn import_at(path: &Path, content: &str, locale: Locale) -> Result<AppConfig, String> {
    let backup_error = |_| Msg::ConfigImportBackupFailed.text(locale);
    let mut previous = match std::fs::metadata(path) {
        Ok(info) if info.is_file() => Some(std::fs::File::open(path).map_err(backup_error)?),
        Ok(_) => return Err(Msg::ConfigImportBackupFailed.text(locale)),
        Err(error) if error.kind() == io::ErrorKind::NotFound => None,
        Err(error) => return Err(backup_error(error)),
    };
    // Normal startup migrates or sets aside older files. Import must preserve their original bytes first.
    let mut current = AppConfig::default();
    if let Some(file) = &mut previous {
        match read_config_bytes(&mut *file) {
            Ok(raw) => {
                current = serde_json::from_str::<AppConfig>(&raw)
                    .ok()
                    .and_then(|value| value.validate_and_normalize_for_locale(locale).ok())
                    .unwrap_or_default();
            }
            Err(ConfigReadError::TooLarge) => {}
            Err(ConfigReadError::Io(e)) if e.kind() == io::ErrorKind::InvalidData => {}
            Err(ConfigReadError::Io(e)) => return Err(backup_error(e)),
        }
        file.rewind().map_err(backup_error)?;
    }
    let imported = config_from_import(content, &current, locale)?;
    let backup = path.with_file_name("corneta-backup-antes-do-import.json");
    replace_file(&backup, |file| match previous {
        Some(mut source) => io::copy(&mut source, file).map(|_| ()),
        None => file.write_all(&serde_json::to_vec_pretty(&current)?),
    })
    .map_err(backup_error)?;
    write_settings(path, &imported).map_err(|e| e.to_string())?;
    Ok(imported)
}

pub(crate) fn import(app: &AppHandle, content: &str) -> Result<AppConfig, String> {
    let imported = import_at(&config_path(app)?, content, i18n::locale())?;
    stored(app, &imported);
    Ok(imported)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn import_requires_a_recovery_copy_before_replacing_settings() {
        let dir = tempfile::tempdir().unwrap();
        let active = dir.path().join("config.json");
        let backup = dir.path().join("corneta-backup-antes-do-import.json");
        let current = AppConfig::default();
        let incoming = serde_json::to_string(&current).unwrap();
        let mut old_json = serde_json::to_value(&current).unwrap();
        old_json["legacyField"] = serde_json::json!("preserve");
        old_json["schemaVersion"] = serde_json::json!(0);
        old_json["revision"] = serde_json::json!(8);
        let old_bytes = serde_json::to_vec(&old_json).unwrap();
        std::fs::write(&active, &old_bytes).unwrap();
        std::fs::create_dir(&backup).unwrap();
        assert_eq!(
            import_at(&active, &incoming, Locale::En).unwrap_err(),
            Msg::ConfigImportBackupFailed.text(Locale::En)
        );
        assert_eq!(std::fs::read(&active).unwrap(), old_bytes);
        assert_eq!(std::fs::read_dir(dir.path()).unwrap().count(), 2);

        std::fs::remove_dir(&backup).unwrap();
        std::fs::write(&backup, b"older backup").unwrap();
        assert!(import_at(&active, "{", Locale::En).is_err());
        assert_eq!(std::fs::read(&backup).unwrap(), b"older backup");
        assert_eq!(std::fs::read(&active).unwrap(), old_bytes);
        let imported = import_at(&active, &incoming, Locale::En).unwrap();
        assert_eq!(imported.revision, 9);
        assert_eq!(std::fs::read(&backup).unwrap(), old_bytes);
        assert_eq!(
            std::fs::read(&active).unwrap(),
            serde_json::to_vec_pretty(&imported).unwrap()
        );
    }

    #[test]
    fn incomplete_settings_writes_leave_the_existing_file_intact() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("settings.json");
        std::fs::write(&path, b"original").unwrap();
        let result = replace_file(&path, |file| {
            file.write_all(b"partial")?;
            Err(io::ErrorKind::StorageFull.into())
        });
        assert_eq!(result.unwrap_err().kind(), io::ErrorKind::StorageFull);
        assert_eq!(std::fs::read(&path).unwrap(), b"original");
        assert_eq!(std::fs::read_dir(dir.path()).unwrap().count(), 1);
    }

    #[test]
    fn first_import_backs_up_the_effective_default_settings() {
        let dir = tempfile::tempdir().unwrap();
        let active = dir.path().join("config.json");
        let current = AppConfig::default();
        let incoming = serde_json::to_string(&current).unwrap();
        let imported = import_at(&active, &incoming, Locale::En).unwrap();
        assert_eq!(imported.revision, 1);
        let bytes = std::fs::read(dir.path().join("corneta-backup-antes-do-import.json")).unwrap();
        assert_eq!(bytes, serde_json::to_vec_pretty(&current).unwrap());
        assert_eq!(
            std::fs::read(&active).unwrap(),
            serde_json::to_vec_pretty(&imported).unwrap()
        );
    }

    #[test]
    fn importing_over_damaged_settings_preserves_their_original_bytes() {
        let dir = tempfile::tempdir().unwrap();
        let active = dir.path().join("config.json");
        std::fs::write(&active, [0xff, 0xfe]).unwrap();
        let incoming = serde_json::to_string(&AppConfig::default()).unwrap();
        assert_eq!(
            import_at(&active, &incoming, Locale::En).unwrap().revision,
            1
        );
        assert_eq!(
            std::fs::read(dir.path().join("corneta-backup-antes-do-import.json")).unwrap(),
            [0xff, 0xfe]
        );
    }

    #[test]
    fn config_load_diagnostics_do_not_reuse_localized_validation_or_user_values() {
        for locale in Locale::ALL {
            let mut config = AppConfig::default();
            config.ingest.host = "private-fixture.invalid".into();
            let message = config
                .clone()
                .validate_and_normalize_for_locale(locale)
                .unwrap_err();
            assert_eq!(message, Msg::ConfigIngestMustBeLoopback.text(locale));
            let error =
                config_from_value(serde_json::to_value(config).unwrap(), locale).unwrap_err();
            assert_eq!(error, ConfigLoadError::Validation);
            assert_eq!(error.to_string(), "invalid_values");
            assert!(!error.to_string().contains(&message));

            let error = config_from_value(
                serde_json::json!({ "ingest": "segredo private-fixture" }),
                locale,
            )
            .unwrap_err();
            assert_eq!(error, ConfigLoadError::Structure);
            assert_eq!(error.to_string(), "invalid_structure");
            assert!(!error.to_string().contains("private-fixture"));
        }
    }

    #[test]
    fn config_read_limits_actual_bytes_and_rejects_invalid_utf8() {
        assert_eq!(read_config_bytes(&b"{}"[..]).unwrap(), "{}");
        let exact = vec![b' '; MAX_CONFIG_BYTES as usize];
        assert_eq!(
            read_config_bytes(exact.as_slice()).unwrap().len(),
            exact.len()
        );
        assert!(matches!(
            read_config_bytes(std::io::repeat(b' ')),
            Err(ConfigReadError::TooLarge)
        ));
        assert!(matches!(
            read_config_bytes(&[0xff][..]),
            Err(ConfigReadError::Io(error)) if error.kind() == std::io::ErrorKind::InvalidData
        ));
    }

    #[test]
    fn config_reader_never_consumes_more_than_limit_plus_one() {
        struct GrowingReader(u64);
        impl Read for GrowingReader {
            fn read(&mut self, output: &mut [u8]) -> std::io::Result<usize> {
                output.fill(b' ');
                self.0 += output.len() as u64;
                Ok(output.len())
            }
        }
        let mut reader = GrowingReader(0);
        assert!(matches!(
            read_config_bytes(&mut reader),
            Err(ConfigReadError::TooLarge)
        ));
        assert_eq!(reader.0, MAX_CONFIG_BYTES + 1);
    }

    #[test]
    fn rejects_network_listener_and_unsupported_protocol() {
        let mut cfg = AppConfig::default();
        cfg.ingest.host = "0.0.0.0".into();
        assert!(cfg.validate_and_normalize().is_err());

        let mut cfg = AppConfig::default();
        cfg.targets.push(Target {
            id: "target_1".into(),
            platform_id: "custom".into(),
            name: "SRT".into(),
            enabled: true,
            protocol: "srt".into(),
            ingest_url: "srt://host:9000".into(),
            has_key: true,
            encoding: TargetEncoding {
                action: "copy".into(),
                preset: None,
                encoder: "auto".into(),
                hybrid_override: None,
                reframe: None,
                scene_reframes: Vec::new(),
                source_feed: InputFeed::Primary,
            },
        });
        assert!(cfg.validate_and_normalize().is_err());
    }

    fn target_fixture(id: &str) -> Target {
        Target {
            id: id.into(),
            platform_id: "twitch".into(),
            name: "Twitch".into(),
            enabled: true,
            protocol: "rtmp".into(),
            ingest_url: "rtmp://live.twitch.tv/app".into(),
            has_key: false,
            encoding: TargetEncoding {
                action: "copy".into(),
                preset: None,
                encoder: "auto".into(),
                hybrid_override: None,
                reframe: None,
                scene_reframes: Vec::new(),
                source_feed: InputFeed::Primary,
            },
        }
    }

    #[test]
    fn a_saved_reframe_without_the_split_fields_still_loads_as_one_frame() {
        let old: Reframe = serde_json::from_value(serde_json::json!({
            "x": 0.2, "y": 0.5, "zoom": 0.8
        }))
        .unwrap();
        assert!(old.split().is_none());
        assert_eq!(
            serde_json::to_value(&old).unwrap(),
            serde_json::json!({ "x": 0.2, "y": 0.5, "zoom": 0.8 }),
            "an untouched reframe saves exactly as before"
        );

        let split: Reframe = serde_json::from_value(serde_json::json!({
            "x": 0.5, "y": 0.5, "zoom": 1.0, "layout": "split"
        }))
        .unwrap();
        assert_eq!(
            split.split(),
            Some((DEFAULT_SPLIT_TOP, DEFAULT_SPLIT_RATIO))
        );
    }

    #[test]
    fn an_unknown_reframe_layout_is_rejected() {
        for (layout, valid) in [("single", true), ("split", true), ("grid", false)] {
            let mut cfg = AppConfig::default();
            let mut target = target_fixture("target_vertical");
            target.encoding.reframe = Some(Reframe {
                x: 0.5,
                y: 0.5,
                zoom: 1.0,
                layout: Some(layout.into()),
                top: None,
                split_ratio: None,
            });
            cfg.targets.push(target);
            assert_eq!(cfg.validate_and_normalize().is_ok(), valid, "{layout}");
        }
    }

    #[test]
    fn scene_crops_are_saved_flat_and_bounded() {
        let saved = serde_json::json!({ "scene": "Jogo", "x": 0.2, "y": 0.5, "zoom": 0.8 });
        let own: SceneReframe = serde_json::from_value(saved.clone()).unwrap();
        assert_eq!(serde_json::to_value(&own).unwrap(), saved);
        let plain = serde_json::to_string(&target_fixture("plain").encoding).unwrap();
        assert!(!plain.contains("sceneReframes"), "{plain}");

        let named = |scene: String| SceneReframe {
            scene,
            ..own.clone()
        };
        let mut target = target_fixture("target_vertical");
        let long = "x".repeat(MAX_SCENE_NAME_BYTES + 1);
        for scene in ["Jogo", "", "Jogo", &long] {
            target.encoding.scene_reframes.push(named(scene.into()));
        }
        let crowd = (0..MAX_SCENE_REFRAMES + 5).map(|i| named(format!("Cena {i}")));
        target.encoding.scene_reframes.extend(crowd);
        let mut cfg = AppConfig::default();
        cfg.targets.push(target.clone());
        let cfg = cfg.validate_and_normalize().unwrap();
        let scenes = &cfg.targets[0].encoding.scene_reframes;
        assert_eq!(scenes.len(), MAX_SCENE_REFRAMES);
        assert_eq!(
            [&scenes[0].scene, &scenes[1].scene],
            ["Jogo", "Cena 0"],
            "repeated, nameless and endless names go away"
        );

        target.encoding.scene_reframes[0].reframe.layout = Some("grid".into());
        let mut cfg = AppConfig::default();
        cfg.targets.push(target);
        assert!(cfg.validate_and_normalize().is_err());
    }

    #[test]
    fn destination_protocol_follows_the_ingest_url_scheme() {
        let mut cfg = AppConfig::default();
        let mut target = target_fixture("target_secure");
        target.protocol = "rtmp".into();
        target.ingest_url = "rtmps://ingest.example.test/app".into();
        cfg.targets.push(target);

        let cfg = cfg
            .validate_and_normalize()
            .expect("a valid RTMPS URL must not prevent saving the destination");
        assert_eq!(cfg.targets[0].protocol, "rtmps");
    }

    #[test]
    fn a_profile_keeps_its_live_context_within_limits_and_older_profiles_still_load() {
        let old: Profile = serde_json::from_value(serde_json::json!({
            "id": "perfil_1", "name": "Live", "mode": "hybrid", "targets": []
        }))
        .unwrap();
        assert_eq!(old.stream_title, None);
        assert!(!serde_json::to_string(&old).unwrap().contains("streamTitle"));

        let mut cfg = AppConfig::default();
        cfg.settings.stream_category = "c".repeat(300);
        cfg.profiles.push(Profile {
            id: "perfil_1".into(),
            name: "Valorant".into(),
            mode: "hybrid".into(),
            stream_title: Some("t".repeat(300)),
            stream_category: Some("VALORANT".into()),
            youtube_privacy: Some("everyone".into()),
            ..Default::default()
        });
        let cfg = cfg.validate_and_normalize().expect("valid configuration");
        let profile = &cfg.profiles[0];
        assert_eq!(profile.stream_title.as_ref().unwrap().chars().count(), 200);
        assert_eq!(profile.stream_category.as_deref(), Some("VALORANT"));
        assert_eq!(profile.youtube_privacy, None, "unknown privacy is dropped");
        assert_eq!(cfg.settings.stream_category.chars().count(), 100);
    }

    /// Normalization must preserve destination IDs because they index vault credentials.
    #[test]
    fn normalization_must_preserve_destination_ids() {
        let mut cfg = AppConfig::default();
        let ids = ["target_1", "target-abc", "a", "A_9-z"];
        for id in ids {
            cfg.targets.push(target_fixture(id));
        }
        cfg.profiles.push(Profile {
            id: "perfil_1".into(),
            name: "Live de sexta".into(),
            mode: "per-platform".into(),
            targets: ids.iter().map(|id| target_fixture(id)).collect(),
            ..Default::default()
        });
        let cfg = cfg.validate_and_normalize().expect("valid configuration");

        assert_eq!(
            cfg.targets
                .iter()
                .map(|t| t.id.as_str())
                .collect::<Vec<_>>(),
            ids,
            "normalization changed the destination ID and orphaned its vault credential"
        );
        assert_eq!(
            cfg.profiles[0]
                .targets
                .iter()
                .map(|t| t.id.as_str())
                .collect::<Vec<_>>(),
            ids,
            "normalization changed a profile destination ID and orphaned its credential"
        );
        assert_eq!(
            cfg.targets.len(),
            ids.len(),
            "a destination disappeared from the configuration"
        );
    }

    /// Never trust persisted credential presence; derive it from the vault.
    #[test]
    fn normalization_clears_persisted_credential_presence() {
        let mut cfg = AppConfig::default();
        let mut with_key = target_fixture("target_1");
        with_key.has_key = true;
        cfg.targets.push(with_key.clone());
        cfg.profiles.push(Profile {
            id: "perfil_1".into(),
            name: "Podcast".into(),
            mode: "hybrid".into(),
            targets: vec![with_key],
            ..Default::default()
        });

        let cfg = cfg.validate_and_normalize().expect("valid configuration");
        assert!(
            !cfg.targets[0].has_key,
            "persisted has_key must not claim stale vault presence"
        );
        assert!(
            !cfg.profiles[0].targets[0].has_key,
            "profile credential presence must also be cleared"
        );
    }

    #[test]
    fn youtube_audience_defaults_to_public_and_rejects_unknown_privacy() {
        let defaults = AppConfig::default().settings;
        assert_eq!(defaults.youtube_privacy, "public");
        assert!(!defaults.youtube_made_for_kids);

        for (privacy, expected) in [
            ("unlisted", "unlisted"),
            ("private", "private"),
            ("friends", "public"),
        ] {
            let mut cfg = AppConfig::default();
            cfg.settings.youtube_privacy = privacy.into();
            let cfg = cfg.validate_and_normalize().expect("valid configuration");
            assert_eq!(
                cfg.settings.youtube_privacy, expected,
                "privacy {privacy:?}"
            );
        }
    }

    fn missing_keys(
        input: &serde_json::Value,
        output: &serde_json::Value,
        path: &str,
        missing: &mut Vec<String>,
    ) {
        use serde_json::Value;
        match (input, output) {
            (Value::Object(input), Value::Object(output)) => {
                for (key, value) in input {
                    let field = format!("{path}.{key}");
                    match output.get(key) {
                        Some(kept) => missing_keys(value, kept, &field, missing),
                        None if !value.is_null() => missing.push(field),
                        None => {}
                    }
                }
            }
            (Value::Array(input), Value::Array(output)) => {
                for (index, (value, kept)) in input.iter().zip(output).enumerate() {
                    missing_keys(value, kept, &format!("{path}[{index}]"), missing);
                }
            }
            _ => {}
        }
    }

    #[test]
    fn destinations_without_a_url_yet_are_saved_but_malformed_urls_are_not() {
        let mut cfg = AppConfig::default();
        let mut pending = target_fixture("target_1");
        pending.ingest_url = String::new();
        cfg.targets.push(pending);
        assert!(cfg.validate_and_normalize().is_ok());

        for url in [
            "live.example.com/app",
            "rtmp://",
            "rtmp:// spaced.example.com/app",
            " ",
        ] {
            let mut cfg = AppConfig::default();
            let mut malformed = target_fixture("target_1");
            malformed.ingest_url = url.into();
            cfg.targets.push(malformed);
            assert!(
                cfg.validate_and_normalize().is_err(),
                "{url:?} must be rejected"
            );
        }
    }

    /// scripts/config-contract.test.ts regenerates this fixture from the TS factory and config
    /// operations, so a config the UI can produce must validate here without losing fields.
    #[test]
    fn ts_generated_configs_pass_validation_without_losing_fields() {
        let scenarios: Vec<serde_json::Value> =
            serde_json::from_str(include_str!("../tests/fixtures/config-contract.json"))
                .expect("valid fixture");
        assert!(!scenarios.is_empty());
        for scenario in scenarios {
            let name = scenario["name"].as_str().unwrap_or("unnamed");
            let input = &scenario["config"];
            let config: AppConfig = serde_json::from_value(input.clone())
                .unwrap_or_else(|error| panic!("{name}: Rust cannot read it: {error}"));
            let normalized = config
                .validate_and_normalize()
                .unwrap_or_else(|error| panic!("{name}: rejected: {error}"));
            let output = serde_json::to_value(&normalized).expect("serializable");
            let mut missing = Vec::new();
            missing_keys(input, &output, "", &mut missing);
            assert!(missing.is_empty(), "{name}: Rust drops {missing:?}");
        }
    }

    /// The page gives a key back to another program only when it is the one that came with the app.
    #[test]
    fn the_page_and_the_app_come_with_the_same_keys() {
        let scenarios: Vec<serde_json::Value> =
            serde_json::from_str(include_str!("../tests/fixtures/config-contract.json"))
                .expect("valid fixture");
        assert_eq!(scenarios[0]["name"], "default");
        let page = &scenarios[0]["config"]["settings"];
        let app = serde_json::to_value(Settings::default()).expect("serializable");
        for key in ["liveShortcut", "gameChatShortcut", "chatCornerShortcut"] {
            assert_eq!(page[key], app[key], "{key}");
        }
    }

    #[test]
    fn older_settings_get_the_keys_of_the_chat_over_a_game_and_a_cleared_one_stays_cleared() {
        let mut settings = serde_json::to_value(Settings::default()).expect("serializable");
        let fields = settings.as_object_mut().expect("an object");
        fields.remove("gameChatShortcut");
        fields.insert("chatCornerShortcut".into(), "".into());
        let settings: Settings = serde_json::from_value(settings).expect("valid settings");
        assert_eq!(settings.game_chat_shortcut, default_game_chat_shortcut());
        assert_eq!(settings.chat_corner_shortcut, "");
    }

    #[test]
    fn older_settings_have_no_look_chosen_and_wait_before_changing_a_live() {
        let mut settings = serde_json::to_value(Settings::default()).expect("serializable");
        let fields = settings.as_object_mut().expect("an object");
        assert_eq!(fields.remove("channelLook"), Some(serde_json::json!({})));
        assert_eq!(fields.remove("lookStraightOnAir"), Some(false.into()));
        let settings: Settings = serde_json::from_value(settings).expect("valid settings");
        assert_eq!(settings.channel_look, Default::default());
        assert!(!settings.look_straight_on_air);
    }

    /// Destination validation and vault lookup must accept the same identifier namespace.
    #[test]
    fn valid_destination_ids_are_valid_vault_namespaces() {
        for id in ["target_1", "abc", "A-9_z"] {
            let mut cfg = AppConfig::default();
            cfg.targets.push(target_fixture(id));
            assert!(
                cfg.validate_and_normalize().is_ok(),
                "configuration rejected ID {id:?}"
            );
            assert!(
                validate_secret_namespace(id).is_ok(),
                "ID {id:?} is valid in configuration but not in the vault"
            );
        }
    }

    #[test]
    fn validates_secret_namespaces() {
        assert!(validate_secret_namespace("target_abc-1").is_ok());
        assert!(validate_secret_namespace("alert_source_1").is_ok());
        assert!(validate_secret_namespace("../oauth_token").is_err());
        assert!(validate_secret_namespace("oauth_refresh").is_err());
        for account_secret in ["twitch_oauth", "youtube_refresh", "kick_client_secret"] {
            assert!(validate_secret_namespace(account_secret).is_err());
        }
    }

    #[test]
    fn a_destination_id_cannot_name_another_vault_entry() {
        for id in [
            "twitch_oauth",
            "twitch_refresh",
            "youtube_refresh",
            "youtube_client_secret",
            "kick_refresh",
            "oauth_token",
            "alert_source_1",
            "chat_send_source_1",
        ] {
            let mut target = target_fixture(id);
            assert!(
                normalize_target(&mut target, Locale::En).is_err(),
                "{id:?} would read another secret as the stream key"
            );
            let mut file = serde_json::to_value(AppConfig::default()).unwrap();
            file["targets"] = serde_json::json!([target_fixture(id)]);
            assert!(
                config_from_import(&file.to_string(), &AppConfig::default(), Locale::En).is_err(),
                "an imported file must not carry {id:?}"
            );
        }
        assert!(normalize_target(&mut target_fixture("tgt_a1"), Locale::En).is_ok());
    }

    use serde_json::{json, Value};

    const KEY: &str = "live_sk_abc123";
    #[cfg(windows)]
    const LOCAL_DIR: &str = r"C:\Corneta\Lives";
    #[cfg(not(windows))]
    const LOCAL_DIR: &str = "/srv/corneta/lives";

    /// The configuration already on this machine, holding its own credentials.
    fn local_config() -> AppConfig {
        AppConfig {
            revision: 7,
            settings: Settings {
                obs_password: "local-obs-password".into(),
                youtube_api_key: "local-api-key".into(),
                record_video_dir: LOCAL_DIR.into(),
                ..Settings::default()
            },
            ..AppConfig::default()
        }
    }

    /// What export_config writes: the same shape, with blank credentials.
    fn exported_file() -> Value {
        let mut cfg = AppConfig::default();
        cfg.targets.push(target_fixture("tgt_a1"));
        cfg.profiles.push(Profile {
            id: "prof_a1".into(),
            name: "Sexta".into(),
            mode: "hybrid".into(),
            targets: vec![target_fixture("tgt_a1")],
            ..Default::default()
        });
        cfg.active_profile_id = "prof_a1".into();
        cfg.settings.chat_sources.push(ChatSource {
            id: "src_a1".into(),
            platform: "twitch".into(),
            value: "fulano".into(),
            name: String::new(),
            enabled: true,
            has_send_token: false,
        });
        cfg.settings.alert_sources.push(AlertSource {
            id: "alert_a1".into(),
            kind: "streamlabs".into(),
            name: String::new(),
            enabled: true,
            has_token: false,
        });
        serde_json::to_value(cfg).unwrap()
    }

    fn import(file: &Value) -> Result<AppConfig, String> {
        config_from_import(&file.to_string(), &local_config(), Locale::En)
    }

    fn edited(edit: impl FnOnce(&mut Value)) -> Value {
        let mut file = exported_file();
        edit(&mut file);
        file
    }

    #[test]
    fn importing_an_export_keeps_local_credentials_and_bumps_the_revision() {
        let cfg = import(&exported_file()).expect("an exported file must import");
        assert_eq!(cfg.settings.obs_password, "local-obs-password");
        assert_eq!(cfg.settings.youtube_api_key, "local-api-key");
        assert_eq!(cfg.revision, 8);
        assert_eq!(cfg.targets[0].id, "tgt_a1");
    }

    #[test]
    fn an_import_keeps_only_the_covers_this_machine_has() {
        let (here, elsewhere) = (
            "0123456789abcdef0123456789abcdef",
            "fedcba9876543210fedcba9876543210",
        );
        let mut current = local_config();
        current.settings.stream_overrides =
            serde_json::from_value(json!({ "youtube": { "cover": here } })).unwrap();
        let file = edited(|file| {
            file["settings"]["streamOverrides"] = json!({
                "youtube": { "title": " Só aqui ", "cover": elsewhere },
                "twitch": { "tags": ["Sem Spoiler", "PT"] },
                "unknown": { "title": "x" }
            });
            file["profiles"][0]["streamOverrides"] = json!({
                "youtube": { "cover": here },
                "twitch": { "cover": elsewhere }
            });
        });
        let cfg = config_from_import(&file.to_string(), &current, Locale::En).unwrap();
        assert_eq!(
            serde_json::to_value(&cfg.settings.stream_overrides).unwrap(),
            json!({
                "youtube": { "title": "Só aqui" },
                "twitch": { "tags": ["SemSpoiler", "PT"] }
            })
        );
        assert_eq!(
            serde_json::to_value(&cfg.profiles[0].stream_overrides).unwrap(),
            json!({ "youtube": { "cover": here } })
        );
    }

    #[test]
    fn import_never_takes_credentials_from_the_file() {
        let file = edited(|file| {
            file["settings"]["obsPassword"] = json!("file-obs-password");
            file["settings"]["youtubeApiKey"] = json!("file-api-key");
            file["targets"][0]["hasKey"] = json!(true);
            file["targets"][0]["streamKey"] = json!(KEY);
            file["targets"][0]["key"] = json!(KEY);
            file["profiles"][0]["targets"][0]["hasKey"] = json!(true);
            file["profiles"][0]["targets"][0]["streamKey"] = json!(KEY);
            file["settings"]["chatSources"][0]["hasSendToken"] = json!(true);
            file["settings"]["chatSources"][0]["sendToken"] = json!(KEY);
            file["settings"]["alertSources"][0]["hasToken"] = json!(true);
            file["settings"]["alertSources"][0]["token"] = json!(KEY);
            file["vault"] = json!({ "tgt_a1": KEY, "oauth_twitch": KEY });
        });
        let cfg = import(&file).expect("unknown fields are ignored, not fatal");
        assert_eq!(cfg.settings.obs_password, "local-obs-password");
        assert_eq!(cfg.settings.youtube_api_key, "local-api-key");
        assert!(!cfg.targets[0].has_key);
        assert!(!cfg.profiles[0].targets[0].has_key);
        assert!(!cfg.settings.chat_sources[0].has_send_token);
        assert!(!cfg.settings.alert_sources[0].has_token);
        let saved = serde_json::to_string(&cfg).unwrap();
        for secret in [KEY, "file-obs-password", "file-api-key", "vault"] {
            assert!(!saved.contains(secret), "{secret} reached the saved config");
        }
    }

    type Edit = Box<dyn Fn(&mut Value)>;

    #[test]
    fn import_rejects_hostile_structure_and_values() {
        let url = |value: &'static str| {
            move |file: &mut Value| file["targets"][0]["ingestUrl"] = json!(value)
        };
        let cases: Vec<(&str, Edit)> = vec![
            (
                "targets is not a list",
                Box::new(|f| f["targets"] = json!("tgt_a1")),
            ),
            (
                "port is a string",
                Box::new(|f| f["ingest"]["port"] = json!("1935")),
            ),
            (
                "negative port",
                Box::new(|f| f["ingest"]["port"] = json!(-1)),
            ),
            ("huge port", Box::new(|f| f["ingest"]["port"] = json!(1e20))),
            (
                "port out of range",
                Box::new(|f| f["ingest"]["port"] = json!(70_000)),
            ),
            (
                "negative retention",
                Box::new(|f| f["settings"]["recordVideoKeepGb"] = json!(-5)),
            ),
            (
                "enabled is a string",
                Box::new(|f| f["targets"][0]["enabled"] = json!("yes")),
            ),
            (
                "schema from the future",
                Box::new(|f| f["schemaVersion"] = json!(999)),
            ),
            (
                "ingest open to the network",
                Box::new(|f| f["ingest"]["host"] = json!("0.0.0.0")),
            ),
            (
                "overlay port zero",
                Box::new(|f| f["settings"]["overlayPort"] = json!(0)),
            ),
            ("javascript URL", Box::new(url("javascript:alert(1)"))),
            ("file URL", Box::new(url("file:///C:/Windows/win.ini"))),
            (
                "credentials in the URL",
                Box::new(url("rtmp://user:live_sk_abc123@live.example/app")),
            ),
            (
                "line break in the URL",
                Box::new(url("rtmp://live.example/app\r\nX-Injected: 1")),
            ),
            (
                "traversal in a target id",
                Box::new(|f| f["targets"][0]["id"] = json!("../tgt_a1")),
            ),
            (
                "unknown platform",
                Box::new(|f| f["targets"][0]["platformId"] = json!("evil")),
            ),
            (
                "zero-width preset",
                Box::new(|f| {
                    f["targets"][0]["encoding"]["preset"] = json!({
                        "width": 0, "height": 720, "fps": 30,
                        "videoBitrateKbps": 6000, "audioBitrateKbps": 160, "keyframeSec": 2
                    });
                }),
            ),
            (
                "huge bitrate",
                Box::new(|f| {
                    f["targets"][0]["encoding"]["preset"] = json!({
                        "width": 1280, "height": 720, "fps": 30,
                        "videoBitrateKbps": 4_294_967_295u32, "audioBitrateKbps": 160, "keyframeSec": 2
                    });
                }),
            ),
            (
                "javascript URL in a profile",
                Box::new(|f| {
                    f["profiles"][0]["targets"][0]["ingestUrl"] = json!("javascript:alert(1)");
                }),
            ),
            (
                "credentials in a profile URL",
                Box::new(|f| {
                    f["profiles"][0]["targets"][0]["ingestUrl"] =
                        json!("rtmps://user:live_sk_abc123@live.example/app");
                }),
            ),
            (
                "traversal in a profile target id",
                Box::new(|f| {
                    f["profiles"][0]["targets"][0]["id"] = json!("../../vault");
                }),
            ),
            (
                "duplicated target id",
                Box::new(|f| {
                    let target = f["targets"][0].clone();
                    f["targets"].as_array_mut().unwrap().push(target);
                }),
            ),
            (
                "duplicated target id in a profile",
                Box::new(|f| {
                    let target = f["profiles"][0]["targets"][0].clone();
                    f["profiles"][0]["targets"]
                        .as_array_mut()
                        .unwrap()
                        .push(target);
                }),
            ),
            (
                "duplicated profile id",
                Box::new(|f| {
                    let profile = f["profiles"][0].clone();
                    f["profiles"].as_array_mut().unwrap().push(profile);
                }),
            ),
            (
                "too many targets",
                Box::new(|f| {
                    let targets: Vec<Value> = (0..=MAX_TARGETS)
                        .map(|i| serde_json::to_value(target_fixture(&format!("tgt_{i}"))).unwrap())
                        .collect();
                    f["targets"] = json!(targets);
                }),
            ),
            (
                "traversal in the active profile",
                Box::new(|f| f["activeProfileId"] = json!("../x")),
            ),
        ];
        for (name, edit) in cases {
            let error = import(&edited(|file| edit(file)))
                .expect_err(&format!("{name}: a hostile file must be rejected"));
            assert!(
                !error.contains(KEY),
                "{name}: the error echoes the key: {error}"
            );
        }
    }

    #[test]
    fn import_sanitizes_out_of_range_numbers() {
        for (field, value, check) in [
            (
                "recordVideoKeepGb",
                json!(u64::MAX),
                (|c: &Settings| c.record_video_keep_gb == 2048) as fn(&Settings) -> bool,
            ),
            ("recordVideoKeepGb", json!(0), |c| {
                c.record_video_keep_gb == 1
            }),
            ("loudnessTargetLufs", json!(1e300), |c| {
                c.loudness_target_lufs == -14.0
            }),
            ("loudnessTargetLufs", json!(-1e300), |c| {
                c.loudness_target_lufs == -14.0
            }),
            ("loudnessTargetLufs", json!(0), |c| {
                c.loudness_target_lufs == -14.0
            }),
            ("loudnessTargetLufs", json!(-16), |c| {
                c.loudness_target_lufs == -16.0
            }),
            ("chatBothSplit", json!(u32::MAX), |c| {
                c.chat_both_split == 75
            }),
            ("chatBothSplit", json!(0), |c| c.chat_both_split == 15),
            ("overlayDurationSecs", json!(u32::MAX), |c| {
                c.overlay_duration_secs == 60
            }),
            ("overlayChatMax", json!(0), |c| c.overlay_chat_max == 1),
            ("chatFontSize", json!(u32::MAX), |c| c.chat_font_size == 44),
        ] {
            let cfg = import(&edited(|file| file["settings"][field] = value.clone()))
                .unwrap_or_else(|error| panic!("{field}={value}: {error}"));
            assert!(
                check(&cfg.settings),
                "{field}={value} was not brought into range"
            );
        }
    }

    #[test]
    fn import_keeps_the_local_recording_folder_unless_the_file_names_a_plain_local_path() {
        for hostile in [
            r"..\..\Windows\System32",
            "../../etc",
            "recordings",
            r"\\attacker.example\share\lives",
            "//attacker.example/share/lives",
            r"\\?\C:\Lives",
            r"\\.\pipe\corneta",
            r"C:\Users\..\Windows",
            "C:relative",
            "/srv/../etc",
            "C:\\Lives\u{0}",
            "/srv/lives\u{0}",
        ] {
            let cfg = import(&edited(|file| {
                file["settings"]["recordVideoDir"] = json!(hostile)
            }))
            .unwrap_or_else(|error| panic!("{hostile:?}: {error}"));
            assert_eq!(cfg.settings.record_video_dir, LOCAL_DIR, "{hostile:?}");
        }
        #[cfg(windows)]
        let plain = r"D:\Lives";
        #[cfg(not(windows))]
        let plain = "/media/lives";
        for accepted in [plain, ""] {
            let cfg = import(&edited(|file| {
                file["settings"]["recordVideoDir"] = json!(accepted)
            }))
            .unwrap();
            assert_eq!(cfg.settings.record_video_dir, accepted);
        }
    }

    #[test]
    fn recording_folder_survives_import_and_reload_without_shortening() {
        let component = "a".repeat(120);
        let path = Path::new(LOCAL_DIR)
            .join(&component)
            .join(&component)
            .join(&component)
            .join(&component)
            .join("Clips");
        let chosen = path.to_str().unwrap();
        let config = import(&edited(|file| {
            file["settings"]["recordVideoDir"] = json!(chosen)
        }))
        .unwrap();
        assert_eq!(config.settings.record_video_dir, chosen);
        let reloaded =
            config_from_value(serde_json::to_value(config).unwrap(), Locale::En).unwrap();
        assert_eq!(reloaded.settings.record_video_dir, chosen);
    }

    #[test]
    fn oversized_recording_folder_is_rejected_instead_of_redirected() {
        let mut config = AppConfig::default();
        config.settings.record_video_dir = "x".repeat(MAX_MEDIA_DIR_UTF16 + 1);
        assert!(config
            .validate_and_normalize_for_locale(Locale::En)
            .is_err());
    }

    #[cfg(unix)]
    #[test]
    fn media_folder_with_a_trailing_space_stays_distinct_from_its_neighbor() {
        let root = tempfile::tempdir().unwrap();
        let chosen = root.path().join("Recordings ");
        std::fs::create_dir(&chosen).unwrap();
        std::fs::write(root.path().join("Recordings"), b"fixture").unwrap();
        let chosen = chosen.to_str().unwrap();
        let config = import(&edited(|file| {
            file["settings"]["recordVideoDir"] = json!(chosen)
        }))
        .unwrap();
        assert_eq!(config.settings.record_video_dir, chosen);
        assert!(crate::recorder::check_dir(Path::new(media_directory(chosen))).ok);
    }

    #[test]
    fn import_drops_chat_and_alert_sources_whose_ids_cannot_name_a_vault_entry() {
        let file = edited(|file| {
            let chat = file["settings"]["chatSources"][0].clone();
            let alert = file["settings"]["alertSources"][0].clone();
            for (list, first) in [("chatSources", chat), ("alertSources", alert)] {
                let mut entries = vec![first.clone(), first.clone()];
                for id in ["../oauth_twitch", "", "a b"] {
                    let mut entry = first.clone();
                    entry["id"] = json!(id);
                    entries.push(entry);
                }
                file["settings"][list] = json!(entries);
            }
        });
        let cfg = import(&file).unwrap();
        let chat: Vec<_> = cfg
            .settings
            .chat_sources
            .iter()
            .map(|s| s.id.as_str())
            .collect();
        let alerts: Vec<_> = cfg
            .settings
            .alert_sources
            .iter()
            .map(|s| s.id.as_str())
            .collect();
        assert_eq!(chat, ["src_a1"]);
        assert_eq!(alerts, ["alert_a1"]);
    }

    #[test]
    fn control_characters_cannot_reach_irc_or_process_arguments() {
        let mut cfg = AppConfig::default();
        let mut target = target_fixture("tgt_a1");
        target.ingest_url = "rtmp://live.example/app\u{0}\u{7f}".into();
        cfg.targets.push(target);
        cfg.settings.chat_sources.push(ChatSource {
            id: "src_a1".into(),
            platform: "twitch".into(),
            value: "fulano\r\nPRIVMSG #outro :spam".into(),
            name: "x\u{0}".into(),
            enabled: true,
            has_send_token: false,
        });
        let cfg = cfg.validate_and_normalize().unwrap();
        assert_eq!(cfg.targets[0].ingest_url, "rtmp://live.example/app");
        let source = &cfg.settings.chat_sources[0];
        assert!(
            !source.value.chars().any(char::is_control),
            "{:?}",
            source.value
        );
        assert!(!source.name.chars().any(char::is_control));
    }

    /// Nesting stays within the 2 MiB read limit and must not exhaust the stack.
    #[test]
    fn import_survives_deeply_nested_json() {
        let depth = 400_000;
        let nested = format!("{}{}", "[".repeat(depth), "]".repeat(depth));
        assert!((nested.len() as u64) < MAX_CONFIG_BYTES);
        let file = exported_file().to_string();
        let in_known_field = format!("{{\"targets\":{nested},{}", &file[1..]);
        assert!(config_from_import(&in_known_field, &local_config(), Locale::En).is_err());
        // serde_json skips unknown values iteratively, so this nesting is dropped, not parsed.
        let in_unknown_field = format!("{{\"extra\":{nested},{}", &file[1..]);
        let cfg = config_from_import(&in_unknown_field, &local_config(), Locale::En).unwrap();
        assert!(!serde_json::to_string(&cfg).unwrap().contains("extra"));
        assert_eq!(cfg.targets[0].id, "tgt_a1");
    }

    #[test]
    fn import_rejects_an_oversized_file_before_parsing_it() {
        let path = std::env::temp_dir().join(format!(
            "corneta-import-oversized-{}.json",
            uuid::Uuid::new_v4()
        ));
        std::fs::write(&path, vec![b' '; MAX_CONFIG_BYTES as usize + 1]).unwrap();
        let result = read_config_file(&path);
        let _ = std::fs::remove_file(&path);
        assert!(matches!(result, Err(ConfigReadError::TooLarge)));
    }
}
