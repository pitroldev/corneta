//! What a paired phone may ask for. Each action calls the same code the desktop uses.

use std::sync::Arc;
use std::time::Duration;

use serde_json::{json, Value};
use tauri::Emitter;

use super::Hub;
use crate::i18n::Msg;
use crate::obs::LinkCmd;

/// Layout ids. The combos run on the phone as a sequence of the atomic actions.
const LAYOUT_ACTIONS: &[&str] = &[
    "mark", "brb", "mic", "scene", "title", "say", "stop", "break", "bye",
];

pub fn is_action(id: &str) -> bool {
    LAYOUT_ACTIONS.contains(&id)
        || id
            .strip_prefix("pause:")
            .is_some_and(crate::platforms::is_destination)
}

fn text_arg(args: &Value, key: &str, max: usize) -> Option<String> {
    let text: String = args.get(key)?.as_str()?.trim().chars().take(max).collect();
    (!text.is_empty()).then_some(text)
}

fn bool_arg(args: &Value, key: &str) -> Result<bool, String> {
    args.get(key)
        .and_then(Value::as_bool)
        .ok_or_else(|| Msg::DeckUnknownAction.now())
}

async fn obs(hub: &Arc<Hub>, cmd: LinkCmd) -> Result<(), String> {
    let (tx, rx) = std::sync::mpsc::channel();
    hub.obs_requests
        .lock()
        .unwrap()
        .send(crate::obs::LinkRequest { cmd, reply: tx })
        .map_err(|_| Msg::DeckObsUnavailable.now())?;
    tauri::async_runtime::spawn_blocking(move || rx.recv_timeout(Duration::from_secs(8)))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|_| Msg::DeckObsUnavailable.now())?
}

/// Start and stop also drive OBS and telemetry, so the desktop window runs them. `live` names the
/// one the phone means: by the time it is heard, another may be running.
async fn desktop(hub: &Arc<Hub>, action: &str, live: Option<String>) -> Result<Value, String> {
    let id = super::pairing::random_secret();
    let (tx, rx) = tokio::sync::oneshot::channel();
    hub.desktop_requests.lock().unwrap().insert(id.clone(), tx);
    let _ = hub.app.emit_to(
        "main",
        "deck://request",
        json!({ "id": id, "action": action, "live": live }),
    );
    let result = tokio::time::timeout(Duration::from_secs(60), rx).await;
    hub.desktop_requests.lock().unwrap().remove(&id);
    match result {
        Ok(Ok(outcome)) => outcome,
        _ => Err(Msg::DeckRequestTimeout.now()),
    }
}

pub async fn run(
    hub: &Arc<Hub>,
    device: &str,
    action: &str,
    args: &Value,
) -> Result<Value, String> {
    let app = hub.app.clone();
    match action {
        "mark" => {
            let marks = crate::commands::mark_moment(app, text_arg(args, "label", 80)).await?;
            Ok(json!({ "marks": marks }))
        }
        "brb" => {
            crate::commands::set_force_brb(app, bool_arg(args, "on")?)?;
            Ok(Value::Null)
        }
        "mic" => {
            obs(hub, LinkCmd::Mute(bool_arg(args, "muted")?)).await?;
            Ok(Value::Null)
        }
        "scene" => {
            let name = text_arg(args, "name", 200).ok_or_else(|| Msg::DeckUnknownAction.now())?;
            obs(hub, LinkCmd::Scene(name)).await?;
            Ok(Value::Null)
        }
        "pause" => {
            let platform = text_arg(args, "platform", 40).unwrap_or_default();
            let paused = bool_arg(args, "paused")?;
            let ids: Vec<String> = hub
                .config()
                .targets
                .iter()
                .filter(|t| t.enabled && t.platform_id == platform)
                .map(|t| t.id.clone())
                .collect();
            if ids.is_empty() {
                return Err(Msg::DeckNoPlatformTarget.now());
            }
            for id in ids {
                crate::commands::set_target_paused(app.clone(), id, paused).await?;
            }
            Ok(Value::Null)
        }
        "say" => {
            let text = text_arg(args, "text", 200).ok_or_else(|| Msg::ChatEmptyMessage.now())?;
            let platform = text_arg(args, "platform", 40);
            let sources = if let Some(values) = args.get("retryIds") {
                let ids: Vec<String> = serde_json::from_value(values.clone())
                    .map_err(|_| Msg::DeckNoPlatformTarget.now())?;
                let config = hub.config();
                if ids.is_empty()
                    || ids.iter().any(|id| {
                        !config.settings.chat_sources.iter().any(|s| {
                            s.enabled
                                && &s.id == id
                                && platform.as_ref().is_none_or(|p| p == &s.platform)
                        })
                    })
                {
                    return Err(Msg::DeckNoPlatformTarget.now());
                }
                Some(ids)
            } else {
                match &platform {
                    Some(platform) => {
                        let ids: Vec<String> = hub
                            .config()
                            .settings
                            .chat_sources
                            .iter()
                            .filter(|s| s.enabled && &s.platform == platform)
                            .map(|s| s.id.clone())
                            .collect();
                        if ids.is_empty() {
                            return Err(Msg::DeckNoPlatformTarget.now());
                        }
                        Some(ids)
                    }
                    None => None,
                }
            };
            let report = tauri::async_runtime::spawn_blocking(move || {
                crate::chat::send_message(&app, &text, sources, None)
            })
            .await
            .map_err(|e| e.to_string())??;
            Ok(json!(report))
        }
        "title" => {
            let title =
                text_arg(args, "title", 140).ok_or_else(|| Msg::StreamInfoEmptyTitle.now())?;
            let game = text_arg(args, "game", 60);
            let (saved, saved_game) = (title.clone(), game.clone());
            persist(&app, move |cfg| {
                cfg.settings.stream_title = saved;
                // An empty game keeps the category already set on the platforms.
                if let Some(game) = saved_game.filter(|g| !g.trim().is_empty()) {
                    cfg.settings.stream_category = game.trim().to_string();
                }
            })
            .await?;
            let config = hub.config();
            let accounts = crate::stream_info::accounts_reached(
                &tauri::Manager::state::<crate::AppState>(&app)
                    .engine
                    .lock()
                    .unwrap(),
                &config,
            );
            if accounts.is_empty() {
                return Ok(json!({}));
            }
            let overrides = config.settings.stream_overrides;
            crate::stream_info::set_stream_info(
                app,
                Some(title),
                game,
                Some(overrides),
                Some(accounts),
            )
            .await
        }
        "layout" => {
            let settings = hub.config().settings;
            let mut seen = std::collections::HashSet::new();
            let keys: Vec<String> = args
                .get("keys")
                .and_then(Value::as_array)
                .ok_or_else(|| Msg::DeckUnknownAction.now())?
                .iter()
                .filter_map(Value::as_str)
                .filter(|id| {
                    super::is_layout_key(id, &settings.deck_combos, &settings.counters)
                        && seen.insert(id.to_string())
                })
                .take(super::MAX_KEYS)
                .map(str::to_string)
                .collect();
            persist(&app, move |cfg| cfg.settings.deck_layout = keys).await?;
            Ok(Value::Null)
        }
        "combos" => {
            let combos: Vec<crate::config::DeckCombo> =
                serde_json::from_value(args.get("combos").cloned().unwrap_or(Value::Null))
                    .map_err(|_| Msg::DeckUnknownAction.now())?;
            persist(&app, move |cfg| cfg.settings.deck_combos = combos).await?;
            Ok(Value::Null)
        }
        "start" | "stop" => desktop(hub, action, text_arg(args, "live", 36)).await,
        "counter" => {
            let id = text_arg(args, "id", 32).ok_or_else(|| Msg::DeckUnknownAction.now())?;
            let delta = args
                .get("delta")
                .and_then(Value::as_i64)
                .filter(|delta| matches!(delta, -1 | 1))
                .ok_or_else(|| Msg::DeckUnknownAction.now())?;
            let value = tauri::async_runtime::spawn_blocking(move || {
                crate::counters::change(&app, &id, crate::counters::Change::By(delta))
            })
            .await
            .map_err(|e| e.to_string())??;
            Ok(json!({ "value": value }))
        }
        "highlightChat" => {
            let id =
                text_arg(args, "messageId", 120).ok_or_else(|| Msg::DeckUnknownAction.now())?;
            let msg =
                crate::chat::recent_message(&id).ok_or_else(|| Msg::DeckUnknownAction.now())?;
            let dur_secs = hub.config().settings.overlay_highlight_duration_secs;
            let duration_ms = (dur_secs > 0).then_some(dur_secs.saturating_mul(1000));
            let state = tauri::Manager::state::<crate::AppState>(&app);
            let shown = crate::overlay::show_highlight(&state.overlay, msg, duration_ms);
            let _ = app.emit("overlay://highlight", Some(&shown));
            crate::overlay::expire_highlight(&app, duration_ms);
            hub.touch();
            Ok(Value::Null)
        }
        "clearHighlight" => {
            let state = tauri::Manager::state::<crate::AppState>(&app);
            crate::overlay::clear_highlight(&state.overlay);
            let _ = app.emit(
                "overlay://highlight",
                Option::<crate::chat::ChatMessage>::None,
            );
            hub.touch();
            Ok(Value::Null)
        }
        // The phone forgets itself: same as removing it on the PC.
        "forget" => {
            let id = device.to_owned();
            tauri::async_runtime::spawn_blocking(move || super::remove_device(&app, &id))
                .await
                .map_err(|e| e.to_string())??;
            Ok(Value::Null)
        }
        _ => Err(Msg::DeckUnknownAction.now()),
    }
}

/// Closes the matching desktop request; unknown ids are ignored.
async fn persist(
    app: &tauri::AppHandle,
    edit: impl FnOnce(&mut crate::config::AppConfig) + Send + 'static,
) -> Result<(), String> {
    let app = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        crate::commands::save_native_config(&app, edit).map(|_| ())
    })
    .await
    .map_err(|e| e.to_string())?
}

pub fn desktop_done(app: &tauri::AppHandle, id: &str, outcome: Result<Value, String>) {
    let Some(hub) = super::hub(app) else {
        return;
    };
    let tx = hub.desktop_requests.lock().unwrap().remove(id);
    if let Some(tx) = tx {
        let _ = tx.send(outcome);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn layout_ids_are_known_actions_or_a_platform_pause() {
        for id in [
            "mark", "brb", "mic", "scene", "title", "say", "stop", "break", "bye",
        ] {
            assert!(is_action(id), "{id}");
        }
        let platform = crate::platforms::known_destination_id("");
        assert!(is_action(&format!("pause:{platform}")));
        for id in ["", "clip", "pause:", "pause:nope", "start", "layout"] {
            assert!(!is_action(id), "{id}");
        }
    }
}
