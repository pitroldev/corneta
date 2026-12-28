//! What viewers read about the live: the title, category, tags and cover each account receives.

use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::collections::{BTreeMap, BTreeSet, HashSet};
use tauri::AppHandle;

use crate::config::AppConfig;
use crate::engine::EngineRuntime;
use crate::i18n::Msg;
use crate::platforms::{account_provider, account_providers};
use crate::stream_cover::Cover;

const MAX_TITLE: usize = 200;
/// Twitch and Kick take ten tags at most, and Twitch refuses one longer than this.
const MAX_TAGS: usize = 10;
const MAX_TAG: usize = 25;

/// What one platform shows instead of the shared title, with what only it has.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct PlatformStreamInfo {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    /// Absent leaves the list the platform already has; an empty one clears it.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tags: Option<Vec<String>>,
    /// Name of a file in the covers folder.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cover: Option<String>,
}

impl PlatformStreamInfo {
    fn is_empty(&self) -> bool {
        self.title.is_none() && self.tags.is_none() && self.cover.is_none()
    }
}

/// By account provider ID.
pub type StreamOverrides = BTreeMap<String, PlatformStreamInfo>;

fn text(value: Option<String>) -> Option<String> {
    value
        .map(|text| text.trim().to_string())
        .filter(|text| !text.is_empty())
}

/// One refused tag makes Twitch refuse the whole update, so spaces and punctuation never leave.
fn tag(raw: &str) -> String {
    raw.chars()
        .filter(|c| !c.is_whitespace() && !c.is_control() && !c.is_ascii_punctuation())
        .take(MAX_TAG)
        .collect()
}

pub(crate) fn normalize(overrides: &mut StreamOverrides) {
    for own in overrides.values_mut() {
        own.title = text(own.title.take()).map(|title| title.chars().take(MAX_TITLE).collect());
        if let Some(tags) = &mut own.tags {
            let mut seen = HashSet::new();
            *tags = tags
                .iter()
                .map(|raw| tag(raw))
                .filter(|tag| !tag.is_empty() && seen.insert(tag.to_lowercase()))
                .take(MAX_TAGS)
                .collect();
        }
        own.cover = own
            .cover
            .take()
            .filter(|name| crate::stream_cover::valid_name(name));
    }
    overrides.retain(|id, own| account_provider(id).is_some() && !own.is_empty());
}

/// What a platform receives; an absent field stays as it is there.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct StreamInfo {
    pub title: Option<String>,
    pub category: Option<String>,
    pub tags: Option<Vec<String>>,
    pub cover: Option<Cover>,
}

impl StreamInfo {
    fn new(
        title: Option<&str>,
        category: Option<&str>,
        own: Option<&PlatformStreamInfo>,
        cover: impl Fn(&str) -> Option<Cover>,
    ) -> Self {
        Self {
            title: own
                .and_then(|own| own.title.as_deref())
                .or(title)
                .map(str::to_owned),
            category: category.map(str::to_owned),
            tags: own.and_then(|own| own.tags.clone()),
            cover: own.and_then(|own| own.cover.as_deref()).and_then(cover),
        }
    }

    fn is_empty(&self) -> bool {
        self.title.is_none()
            && self.category.is_none()
            && self.tags.is_none()
            && self.cover.is_none()
    }
}

/// How a platform took an update.
#[derive(Clone, Debug, PartialEq)]
pub enum Sent {
    Done,
    /// Part of it did not go.
    Warned(String),
    /// The automatic broadcast opens with it when the live starts.
    WithTheLive,
    /// The platform has no place for any of it.
    Nothing,
}

/// None when there is nothing to tell.
fn result_json(result: Result<Sent, String>) -> Option<Value> {
    Some(match result {
        Ok(Sent::Done) => json!({ "ok": true }),
        Ok(Sent::Warned(warning)) => json!({ "ok": true, "warn": warning }),
        Ok(Sent::WithTheLive) => json!({ "ok": true, "later": true }),
        Ok(Sent::Nothing) => return None,
        Err(error) => json!({ "ok": false, "error": error }),
    })
}

/// Blocking. The answer has one entry per platform that had something to receive.
fn send(
    app: &AppHandle,
    title: Option<String>,
    category: Option<String>,
    mut overrides: StreamOverrides,
    only: Option<&[String]>,
) -> Result<Value, String> {
    let (title, category) = (text(title), text(category));
    normalize(&mut overrides);
    if title.is_none() && category.is_none() && overrides.is_empty() {
        return Err(Msg::StreamInfoEmptyTitle.now());
    }
    let signed_in: Vec<_> = account_providers()
        .iter()
        .copied()
        .filter(|provider| only.is_none_or(|ids| ids.iter().any(|id| id == provider.id())))
        .filter(|provider| provider.signed_in())
        .collect();
    if signed_in.is_empty() {
        return Err(Msg::StreamInfoNoPlatformSignedIn.now());
    }
    let out: Map<String, Value> = std::thread::scope(|scope| {
        let updates: Vec<_> = signed_in
            .into_iter()
            .filter_map(|provider| {
                let info = StreamInfo::new(
                    title.as_deref(),
                    category.as_deref(),
                    overrides.get(provider.id()),
                    |name| Cover::find(app, name),
                );
                (!info.is_empty()).then(|| {
                    let update = scope.spawn(move || provider.set_stream_info(app, &info));
                    (provider.id(), update)
                })
            })
            .collect();
        updates
            .into_iter()
            .filter_map(|(id, update)| {
                let result = update
                    .join()
                    .unwrap_or_else(|_| Err("Background task failed".into()));
                Some((id.to_owned(), result_json(result)?))
            })
            .collect()
    });
    if (title.is_some() || category.is_some()) && out.values().any(|result| result["ok"] == true) {
        let live = crate::chat::session_path(app);
        crate::session::stream_info_sent(
            live.as_ref().map(|path| path.as_path()),
            title.as_deref(),
            category.as_deref(),
        );
    }
    Ok(Value::Object(out))
}

/// The accounts with a destination in the live, or in the next one while nothing is on air. The others
/// keep the title they show, because this live is not theirs.
pub(crate) fn accounts_reached(engine: &EngineRuntime, config: &AppConfig) -> Vec<String> {
    let on_air = engine
        .snapshot
        .as_ref()
        .filter(|live| !live.targets.is_empty());
    let platforms: Vec<&str> = match on_air {
        Some(live) => live
            .targets
            .values()
            .map(|target| target.platform_id.as_str())
            .collect(),
        None => config
            .targets
            .iter()
            .filter(|target| target.enabled)
            .map(|target| target.platform_id.as_str())
            .collect(),
    };
    let accounts: BTreeSet<_> = platforms
        .into_iter()
        .filter_map(crate::platforms::destination_account)
        .collect();
    accounts.into_iter().map(str::to_owned).collect()
}

/// `platforms` leaves the other accounts out.
#[tauri::command]
pub async fn set_stream_info(
    app: AppHandle,
    title: Option<String>,
    category: Option<String>,
    overrides: Option<StreamOverrides>,
    platforms: Option<Vec<String>>,
) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let overrides = overrides.unwrap_or_default();
        send(&app, title, category, overrides, platforms.as_deref())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// An update replaces a platform's whole list, so edits start from the one it has.
#[tauri::command]
pub async fn stream_tags(app: AppHandle, platform: String) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        account_provider(&platform)
            .filter(|provider| provider.signed_in())
            .and_then(|provider| provider.stream_tags(&app))
            .unwrap_or_else(|| Ok(Vec::new()))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    fn own(title: Option<&str>, tags: Option<&[&str]>, cover: Option<&str>) -> PlatformStreamInfo {
        PlatformStreamInfo {
            title: title.map(str::to_owned),
            tags: tags.map(|tags| tags.iter().map(|tag| tag.to_string()).collect()),
            cover: cover.map(str::to_owned),
        }
    }

    #[test]
    fn the_phone_reaches_only_the_accounts_of_this_live() {
        let destination = |platform: &str, enabled: bool| -> crate::config::Target {
            serde_json::from_value(json!({
                "id": platform, "platformId": platform, "name": platform, "enabled": enabled,
                "protocol": "rtmp", "ingestUrl": "rtmp://127.0.0.1/app", "hasKey": true,
                "encoding": { "action": "copy", "encoder": "auto" },
            }))
            .unwrap()
        };
        let mut config = AppConfig {
            targets: vec![
                destination("twitch", true),
                destination("kick", false),
                destination("tiktok", true),
            ],
            ..Default::default()
        };
        let mut engine = EngineRuntime::default();
        assert_eq!(accounts_reached(&engine, &config), ["twitch"]);

        // What is switched during the live only counts for the next one.
        engine.snapshot = Some(crate::engine::EngineSnapshot::live(&config, 1));
        config.targets[0].enabled = false;
        config.targets[1].enabled = true;
        assert_eq!(accounts_reached(&engine, &config), ["twitch"]);
        engine.snapshot = Some(crate::engine::EngineSnapshot::stopped());
        assert_eq!(accounts_reached(&engine, &config), ["kick"]);
    }

    #[test]
    fn overrides_keep_only_what_a_platform_can_take() {
        let hash = "0123456789abcdef0123456789abcdef";
        let mut overrides = StreamOverrides::from([
            ("youtube".into(), own(Some("  Vídeo  "), None, Some(hash))),
            (
                "twitch".into(),
                own(
                    Some("   "),
                    Some(&["#Sem Spoiler", "semspoiler", "Difícil!", "...", "日本語"]),
                    Some("../config.json"),
                ),
            ),
            ("kick".into(), own(None, Some(&[]), None)),
            ("unknown".into(), own(Some("x"), None, None)),
        ]);
        normalize(&mut overrides);
        assert_eq!(
            overrides,
            StreamOverrides::from([
                ("kick".into(), own(None, Some(&[]), None)),
                (
                    "twitch".into(),
                    own(None, Some(&["SemSpoiler", "Difícil", "日本語"]), None)
                ),
                ("youtube".into(), own(Some("Vídeo"), None, Some(hash))),
            ])
        );

        let many: Vec<String> = (0..20).map(|n| format!("{n}{}", "á".repeat(40))).collect();
        let many: Vec<&str> = many.iter().map(String::as_str).collect();
        let mut overrides =
            StreamOverrides::from([("twitch".into(), own(None, Some(&many), None))]);
        normalize(&mut overrides);
        let tags = overrides["twitch"].tags.as_ref().unwrap();
        assert_eq!(tags.len(), MAX_TAGS);
        assert!(tags.iter().all(|tag| tag.chars().count() == MAX_TAG));
    }

    #[test]
    fn a_platform_without_its_own_title_takes_the_shared_one() {
        let info = |own: Option<&PlatformStreamInfo>| {
            StreamInfo::new(Some("geral"), Some("Minecraft"), own, |_| None)
        };
        assert_eq!(info(None).title.as_deref(), Some("geral"));
        assert_eq!(
            info(Some(&own(None, Some(&["PT"]), None))),
            StreamInfo {
                title: Some("geral".into()),
                category: Some("Minecraft".into()),
                tags: Some(vec!["PT".into()]),
                cover: None,
            }
        );
        assert_eq!(
            info(Some(&own(Some("só aqui"), None, None)))
                .title
                .as_deref(),
            Some("só aqui")
        );
    }

    #[test]
    fn a_category_on_its_own_touches_nothing_else() {
        let info = StreamInfo::new(None, Some("Minecraft"), None, |_| None);
        assert_eq!(
            info,
            StreamInfo {
                category: Some("Minecraft".into()),
                ..Default::default()
            }
        );
        assert!(StreamInfo::new(None, None, None, |_| None).is_empty());
    }

    #[test]
    fn answers_say_what_happened_on_each_platform() {
        for (result, answer) in [
            (Ok(Sent::Done), json!({ "ok": true })),
            (
                Ok(Sent::Warned("aviso".into())),
                json!({ "ok": true, "warn": "aviso" }),
            ),
            (Ok(Sent::WithTheLive), json!({ "ok": true, "later": true })),
            (Err("x".into()), json!({ "ok": false, "error": "x" })),
        ] {
            assert_eq!(result_json(result), Some(answer));
        }
        assert_eq!(result_json(Ok(Sent::Nothing)), None);
    }
}
