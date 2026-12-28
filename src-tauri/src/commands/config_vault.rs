use crate::config::{self, AppConfig};
use crate::i18n::Msg;
use crate::keys;
use crate::AppState;
use tauri::{AppHandle, Emitter, Manager};

#[tauri::command]
pub fn take_config_notice() -> Option<String> {
    config::take_set_aside_notice()
}

#[tauri::command]
pub async fn get_config(app: AppHandle) -> Result<AppConfig, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut cfg = config::load(&app);
        refresh_secret_presence(&app, &mut cfg);
        cfg
    })
    .await
    .map_err(|_| "Background task failed".to_owned())
}

// Persistence clears credential flags; hydrate every config returned or emitted to a webview.
fn refresh_secret_presence(app: &AppHandle, config: &mut AppConfig) {
    let vanished = refresh_secret_presence_with(config, keys::observe_presence);
    for _ in 0..vanished {
        log::error!("vault: a target key disappeared without an explicit deletion");
        app.state::<AppState>().telemetry.capture_error(
            crate::telemetry::AppError::new("vault_key_vanished", "config", false, None),
            None,
            true,
            "warning",
        );
    }
}

fn refresh_secret_presence_with(
    config: &mut AppConfig,
    mut lookup: impl FnMut(&str) -> keys::SecretPresence,
) -> usize {
    let mut observations = std::collections::HashMap::new();
    let mut observe = |id: &str| {
        *observations
            .entry(id.to_owned())
            .or_insert_with(|| lookup(id))
    };
    let mut vanished = 0;
    for target in &mut config.targets {
        let observation = observe(&target.id);
        target.has_key = observation.present;
        vanished += usize::from(observation.vanished);
    }
    // The active targets may also occur in a profile; use the same observation for both views.
    for profile in &mut config.profiles {
        for target in &mut profile.targets {
            target.has_key = observe(&target.id).present;
        }
    }
    for source in &mut config.settings.alert_sources {
        source.has_token = observe(&format!("alert_{}", source.id)).present;
    }
    for source in &mut config.settings.chat_sources {
        source.has_send_token = observe(&format!("chat_send_{}", source.id)).present;
    }
    vanished
}

#[tauri::command]
pub async fn save_config(app: AppHandle, config: AppConfig) -> Result<AppConfig, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        let _edit = state.config_edits.lock().unwrap();
        let mut config = config.validate_and_normalize()?;
        let current = config::load(&app);
        let disk_revision = current.revision;
        if config.revision < disk_revision {
            return Err(Msg::ConfigSaveStaleRevision.now());
        }
        config.revision = disk_revision.saturating_add(1);
        // Phones pair and unpair through native prompts; a webview's copy may be stale.
        config.settings.deck_devices = current.settings.deck_devices;
        config::save(&app, &config)?;
        if current.active_profile_id != config.active_profile_id {
            crate::chat::update_history_scope(&app, &config);
        }
        crate::apply_native_language(&app, &config.settings.language);
        refresh_secret_presence(&app, &mut config);
        // Other webviews must update their save baseline without persisting this event again.
        let _ = app.emit("config://changed", &config);
        Ok(config)
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

/// Native edits (deck pairing and layout) take the same validation, save and broadcast as the webview's.
pub(crate) fn save_native_config(
    app: &AppHandle,
    edit: impl FnOnce(&mut AppConfig),
) -> Result<AppConfig, String> {
    let state = app.state::<AppState>();
    let _edit = state.config_edits.lock().unwrap();
    let mut config = config::load(app);
    edit(&mut config);
    let mut config = config.validate_and_normalize()?;
    config.revision = config.revision.saturating_add(1);
    config::save(app, &config)?;
    refresh_secret_presence(app, &mut config);
    let _ = app.emit("config://changed", &config);
    Ok(config)
}

fn secret_namespace_exists(config: &AppConfig, namespace: &str) -> bool {
    config.targets.iter().any(|target| target.id == namespace)
        || namespace.strip_prefix("alert_").is_some_and(|id| {
            config
                .settings
                .alert_sources
                .iter()
                .any(|source| source.id == id)
        })
        || namespace.strip_prefix("chat_send_").is_some_and(|id| {
            config
                .settings
                .chat_sources
                .iter()
                .any(|source| source.id == id)
        })
}

#[tauri::command]
pub async fn set_key(app: AppHandle, target_id: String, key: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        config::validate_secret_namespace(&target_id)?;
        if !secret_namespace_exists(&config::load(&app), &target_id) {
            return Err(Msg::VaultNamespaceNotInConfig.now());
        }
        if key.len() > 8_192 {
            return Err(Msg::VaultSecretTooBig.now());
        }
        keys::set_key(&target_id, &key)
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

#[tauri::command]
pub async fn clear_key(app: AppHandle, target_id: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        config::validate_secret_namespace(&target_id)?;
        if !secret_namespace_exists(&config::load(&app), &target_id) {
            return Err(Msg::VaultNamespaceNotInConfig.now());
        }
        keys::clear_key(&target_id)
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

/// Several profiles can send to the same platform, and they share its key.
fn secret_in_use(config: &AppConfig, namespace: &str) -> bool {
    let mut profiles = config.profiles.iter();
    secret_namespace_exists(config, namespace)
        || profiles.any(|profile| profile.targets.iter().any(|target| target.id == namespace))
}

/// Clears the credential of something that was deleted, once it can no longer come back. One that is
/// still in use stays.
#[tauri::command]
pub async fn forget_key(app: AppHandle, id: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        config::validate_secret_namespace(&id)?;
        let state = app.state::<AppState>();
        let _edit = state.config_edits.lock().unwrap();
        if secret_in_use(&config::load(&app), &id) {
            return Ok(());
        }
        keys::clear_key(&id)
    })
    .await
    .map_err(|_| "Background task failed".to_owned())?
}

#[tauri::command]
pub async fn has_key(app: AppHandle, target_id: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        config::validate_secret_namespace(&target_id).is_ok()
            && secret_namespace_exists(&config::load(&app), &target_id)
            && keys::has_key(&target_id)
    })
    .await
    .map_err(|_| "Background task failed".to_owned())
}

/// Export profiles and settings without stored credentials.
#[tauri::command]
pub async fn export_config(app: AppHandle) -> Result<bool, String> {
    let mut cfg = config::load(&app);
    cfg.settings.obs_password = String::new();
    cfg.settings.youtube_api_key = String::new();
    let json = serde_json::to_string_pretty(&cfg).map_err(|e| e.to_string())?;
    let Some(path) = super::choose_save_path(
        &app,
        "corneta-config.json",
        &Msg::ConfigFilePickerFilter.now(),
        "json",
    )
    .await?
    else {
        return Ok(false);
    };
    tauri::async_runtime::spawn_blocking(move || std::fs::write(path, json))
        .await
        .map_err(|_| "File writer failed".to_owned())?
        .map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
pub async fn import_config(app: AppHandle) -> Result<bool, String> {
    use tauri_plugin_dialog::DialogExt;
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog()
        .file()
        .add_filter(Msg::ConfigFilePickerFilter.now(), &["json"])
        .pick_file(move |path| {
            let _ = tx.send(path);
        });
    let Some(p) = rx.await.map_err(|e| e.to_string())? else {
        return Ok(false);
    };
    tauri::async_runtime::spawn_blocking(move || {
        let pb = p.into_path().map_err(|e| e.to_string())?;
        let content = config::read_config_file(&pb).map_err(|e| e.to_string())?;
        let state = app.state::<AppState>();
        let _edit = state.config_edits.lock().unwrap();
        let mut cfg = config::import(&app, &content)?;
        crate::apply_native_language(&app, &cfg.settings.language);
        refresh_secret_presence(&app, &mut cfg);
        let _ = app.emit("config://changed", &cfg);
        Ok(true)
    })
    .await
    .map_err(|_| "Configuration import failed".to_string())?
}

#[cfg(test)]
mod secret_presence_tests {
    use super::{refresh_secret_presence_with, secret_in_use};
    use crate::config::{AlertSource, AppConfig, ChatSource, Profile, Target, TargetEncoding};
    use std::collections::HashSet;

    fn target(id: &str, has_key: bool) -> Target {
        Target {
            id: id.into(),
            platform_id: "custom".into(),
            name: id.into(),
            enabled: true,
            protocol: "rtmp".into(),
            ingest_url: "rtmp://example.invalid/live".into(),
            has_key,
            encoding: TargetEncoding {
                action: "copy".into(),
                preset: None,
                encoder: "auto".into(),
                hybrid_override: None,
                reframe: None,
                scene_reframes: Vec::new(),
                source_feed: crate::config::InputFeed::Primary,
            },
        }
    }

    #[test]
    fn a_key_is_only_forgotten_when_no_profile_sends_there() {
        let mut config = AppConfig {
            targets: vec![target("now", true)],
            ..AppConfig::default()
        };
        config.profiles.push(Profile {
            id: "profile_1".into(),
            targets: vec![target("now", true), target("other_profile", true)],
            ..Default::default()
        });
        config.settings.chat_sources.push(ChatSource {
            id: "saved".into(),
            platform: "twitch".into(),
            value: "channel".into(),
            name: "Chat".into(),
            enabled: true,
            has_send_token: true,
        });
        for (namespace, used) in [
            ("now", true),
            ("other_profile", true),
            ("chat_send_saved", true),
            ("deleted", false),
            ("saved", false),
            ("chat_send_deleted", false),
        ] {
            assert_eq!(secret_in_use(&config, namespace), used, "{namespace}");
        }
    }

    #[test]
    fn rehydrates_every_secret_indicator_for_webviews() {
        let mut config = AppConfig {
            targets: vec![target("target_saved", false), target("target_empty", true)],
            ..AppConfig::default()
        };
        config.profiles.push(Profile {
            id: "profile_1".into(),
            name: "Evento".into(),
            mode: "hybrid".into(),
            targets: vec![
                target("profile_target_saved", false),
                target("profile_target_empty", true),
                target("target_saved", false),
            ],
            ..Default::default()
        });
        config.settings.alert_sources.push(AlertSource {
            id: "alerts_saved".into(),
            kind: "streamlabs".into(),
            name: "Alertas".into(),
            enabled: true,
            has_token: true,
        });
        config.settings.chat_sources.push(ChatSource {
            id: "chat_saved".into(),
            platform: "twitch".into(),
            value: "channel".into(),
            name: "Chat".into(),
            enabled: true,
            has_send_token: true,
        });

        let mut config = config.validate_and_normalize().unwrap();
        assert!(config.targets.iter().all(|target| !target.has_key));
        assert!(config.profiles[0]
            .targets
            .iter()
            .all(|target| !target.has_key));
        assert!(!config.settings.alert_sources[0].has_token);
        assert!(!config.settings.chat_sources[0].has_send_token);

        let present = HashSet::from([
            "target_saved",
            "profile_target_saved",
            "alert_alerts_saved",
            "chat_send_chat_saved",
        ]);
        let mut observed = HashSet::new();
        let vanished = refresh_secret_presence_with(&mut config, |id| {
            assert!(
                observed.insert(id.to_owned()),
                "Read each Keychain slot once per snapshot"
            );
            crate::keys::SecretPresence {
                present: present.contains(id),
                vanished: id == "target_empty" || id == "profile_target_empty",
            }
        });
        assert_eq!(vanished, 1);
        assert!(config.profiles[0].targets[2].has_key);

        assert!(config.targets[0].has_key);
        assert!(!config.targets[1].has_key);
        assert!(config.profiles[0].targets[0].has_key);
        assert!(!config.profiles[0].targets[1].has_key);
        assert!(config.settings.alert_sources[0].has_token);
        assert!(config.settings.chat_sources[0].has_send_token);
    }
}
