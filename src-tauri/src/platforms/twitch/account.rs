//! Twitch login (device code), token refresh, stream key, moderation and stream info.

use ring::{hmac, rand::SystemRandom};
use serde_json::{json, Map, Value};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::AppHandle;

use crate::auth::{
    auth_code_event, auth_event, finish_local_logout, oauth, pct, post_form, post_revoke_form,
    provider_reason, timeout_seconds, GRANT_DEVICE,
};
use crate::http_client as ureq;
use crate::i18n::Msg;
use crate::keys;
use crate::platforms::provider::{
    MarkOutcome, PlatformReading, RemoteRevoke, SignOutOutcome, StreamKeyGrant,
};
use crate::stream_info::{Sent, StreamInfo};

const TWITCH_SCOPES: &str =
    "chat:read chat:edit moderator:manage:chat_messages moderator:manage:banned_users channel:manage:broadcast channel:read:stream_key moderator:read:followers";
/// Asked at sign-in but never reported as missing: they only add owner events to the chat.
const TWITCH_OPTIONAL_SCOPES: &str =
    "channel:read:redemptions channel:read:polls channel:read:predictions channel:read:hype_train";

#[derive(Clone)]
pub struct TwitchInfo {
    pub user_id: String,
    pub login: String,
    pub scopes: Vec<String>,
}

/// A grant keeps its scopes; logins from before a scope was added need to reconnect for it.
pub(crate) fn missing_twitch_scopes(granted: &[String]) -> Vec<&'static str> {
    TWITCH_SCOPES
        .split(' ')
        .filter(|scope| !granted.iter().any(|granted| granted == scope))
        .collect()
}

struct Validation {
    key: hmac::Key,
    tag: hmac::Tag,
    until: Instant,
    info: TwitchInfo,
}

impl Validation {
    fn new(token: &str, info: &TwitchInfo, ttl: Duration) -> Option<Self> {
        if ttl.is_zero() {
            return None;
        }
        // Keep the token out of the cache and discard the key with this validation.
        let key = hmac::Key::generate(hmac::HMAC_SHA256, &SystemRandom::new()).ok()?;
        Some(Self {
            tag: hmac::sign(&key, token.as_bytes()),
            key,
            until: Instant::now() + ttl,
            info: info.clone(),
        })
    }

    fn matches(&self, token: &str) -> bool {
        self.until > Instant::now()
            && hmac::verify(&self.key, token.as_bytes(), self.tag.as_ref()).is_ok()
    }
}

static VALIDATION: Mutex<Option<Validation>> = Mutex::new(None);

pub(super) fn invalidate_validation() {
    *VALIDATION.lock().unwrap() = None;
}

pub fn twitch_validate(token: &str) -> Option<TwitchInfo> {
    if let Some(cached) = VALIDATION
        .lock()
        .unwrap()
        .as_ref()
        .filter(|v| v.matches(token))
    {
        return Some(cached.info.clone());
    }
    let body = ureq::get("https://id.twitch.tv/oauth2/validate")
        .set("Authorization", &format!("OAuth {token}"))
        .timeout(Duration::from_secs(8))
        .call()
        .ok()?
        .into_string()
        .ok()?;
    let v: Value = serde_json::from_str(&body).ok()?;
    let info = TwitchInfo {
        user_id: v.get("user_id")?.as_str()?.to_string(),
        login: v.get("login")?.as_str()?.to_lowercase(),
        scopes: v
            .get("scopes")
            .and_then(Value::as_array)
            .map(|scopes| {
                scopes
                    .iter()
                    .filter_map(|scope| scope.as_str().map(str::to_string))
                    .collect()
            })
            .unwrap_or_default(),
    };
    let ttl = v["expires_in"]
        .as_u64()
        .unwrap_or(60)
        .saturating_sub(5)
        .min(120);
    let validation = Validation::new(token, &info, Duration::from_secs(ttl));
    *VALIDATION.lock().unwrap() = validation;
    Some(info)
}

pub(crate) fn twitch_fetch_stream_key(
    app: &AppHandle,
    target_id: &str,
) -> Result<StreamKeyGrant, String> {
    crate::config::validate_secret_namespace(target_id)?;
    let config = crate::config::load(app);
    if !config
        .targets
        .iter()
        .any(|target| target.id == target_id && target.platform_id == "twitch")
    {
        return Err(Msg::TwitchStreamKeyWrongTarget.now());
    }
    let token = twitch_token(app).ok_or_else(|| Msg::TwitchStreamKeyNeedsLogin.now())?;
    let info = twitch_validate(&token).ok_or_else(|| Msg::TwitchStreamKeyNeedsLogin.now())?;
    if missing_twitch_scopes(&info.scopes).contains(&"channel:read:stream_key") {
        return Err(Msg::TwitchStreamKeyReconnect.now());
    }
    let key = fetch_twitch_stream_key(&token, &oauth(app).twitch_client_id, &info.user_id)?;
    keys::set_key(target_id, &key)?;
    Ok(StreamKeyGrant {
        login: info.login,
        url: None,
    })
}

fn fetch_twitch_stream_key(
    token: &str,
    client_id: &str,
    broadcaster_id: &str,
) -> Result<String, String> {
    // Twitch user IDs are numeric; anything else would be spliced into the query string.
    if broadcaster_id.is_empty() || !broadcaster_id.bytes().all(|byte| byte.is_ascii_digit()) {
        return Err(Msg::TwitchStreamKeyFailed.now());
    }
    let response = ureq::get(format!(
        "https://api.twitch.tv/helix/streams/key?broadcaster_id={broadcaster_id}"
    ))
    .set("Authorization", &format!("Bearer {token}"))
    .set("Client-Id", client_id)
    .timeout(Duration::from_secs(10))
    .call();
    match response {
        Ok(response) => response
            .into_string()
            .ok()
            .and_then(|body| serde_json::from_str::<Value>(&body).ok())
            .and_then(|body| twitch_stream_key_from(&body))
            .ok_or_else(|| Msg::TwitchStreamKeyFailed.now()),
        Err(ureq::Error::Status(401, _)) => {
            invalidate_validation();
            Err(Msg::TwitchStreamKeyReconnect.now())
        }
        // Twitch asks clients to show this message: the account has steps left before streaming.
        Err(ureq::Error::Status(403, response)) => {
            let reason = (*response)
                .into_string()
                .ok()
                .and_then(|body| serde_json::from_str::<Value>(&body).ok())
                .and_then(|body| body.get("message")?.as_str().map(provider_reason));
            Err(match reason {
                Some(reason) if !reason.is_empty() => {
                    Msg::TwitchStreamKeyRefused { reason: &reason }.now()
                }
                _ => Msg::TwitchStreamKeyFailed.now(),
            })
        }
        Err(_) => Err(Msg::TwitchStreamKeyFailed.now()),
    }
}

/// The key is the only field read from the success body, and it must look like one.
fn twitch_stream_key_from(body: &Value) -> Option<String> {
    let key = body
        .get("data")?
        .as_array()?
        .first()?
        .get("stream_key")?
        .as_str()?;
    (!key.is_empty() && key.len() <= 8 * 1024 && !key.chars().any(char::is_whitespace))
        .then(|| key.to_string())
}

pub(crate) fn twitch_login_start(app: AppHandle) {
    let cfg = oauth(&app);
    if cfg.twitch_client_id.is_empty() {
        auth_event(
            &app,
            "twitch",
            "error",
            "",
            "",
            &Msg::AuthTwitchMissingClientId.now(),
        );
        return;
    }
    tauri::async_runtime::spawn_blocking(move || {
        let dev = match post_form(
            "https://id.twitch.tv/oauth2/device",
            &[
                ("client_id", &cfg.twitch_client_id),
                (
                    "scopes",
                    &format!("{TWITCH_SCOPES} {TWITCH_OPTIONAL_SCOPES}"),
                ),
            ],
        ) {
            Ok(v) => v,
            Err(_) => {
                return auth_event(&app, "twitch", "error", "", "", &Msg::AuthStartFailed.now())
            }
        };
        let device_code = dev
            .get("device_code")
            .and_then(|x| x.as_str())
            .unwrap_or("")
            .to_string();
        let user_code = dev
            .get("user_code")
            .and_then(|x| x.as_str())
            .unwrap_or("")
            .to_string();
        let verify = dev
            .get("verification_uri")
            .and_then(|x| x.as_str())
            .unwrap_or("https://www.twitch.tv/activate")
            .to_string();
        let verify_complete = dev
            .get("verification_uri_complete")
            .and_then(|x| x.as_str())
            .unwrap_or("")
            .to_string();
        let interval = dev
            .get("interval")
            .and_then(|x| x.as_u64())
            .unwrap_or(5)
            .max(1);
        let expires = dev
            .get("expires_in")
            .and_then(|x| x.as_u64())
            .unwrap_or(1800);
        if device_code.is_empty() {
            return auth_event(
                &app,
                "twitch",
                "error",
                "",
                "",
                &Msg::AuthTwitchBadResponse.now(),
            );
        }
        auth_code_event(&app, "twitch", &user_code, &verify, &verify_complete);

        let deadline = Instant::now() + Duration::from_secs(expires);
        loop {
            std::thread::sleep(Duration::from_secs(interval));
            if Instant::now() > deadline {
                return auth_event(&app, "twitch", "error", "", "", &Msg::AuthCodeExpired.now());
            }
            match post_form(
                "https://id.twitch.tv/oauth2/token",
                &[
                    ("client_id", &cfg.twitch_client_id),
                    ("device_code", &device_code),
                    ("grant_type", GRANT_DEVICE),
                ],
            ) {
                Ok(v) => {
                    let access = v.get("access_token").and_then(|x| x.as_str()).unwrap_or("");
                    if access.is_empty() {
                        continue;
                    }
                    // Announce success only after the vault has persisted the session.
                    if let Err(e) = keys::set_key("twitch_oauth", access) {
                        return auth_event(&app, "twitch", "error", "", "", &e);
                    }
                    if let Some(r) = v.get("refresh_token").and_then(|x| x.as_str()) {
                        if let Err(e) = keys::set_key("twitch_refresh", r) {
                            return auth_event(&app, "twitch", "error", "", "", &e);
                        }
                    }
                    let login = twitch_validate(access).map(|i| i.login).unwrap_or_default();
                    return auth_event(&app, "twitch", "connected", "", "", &login);
                }
                Err((_, e)) => {
                    let msg = e
                        .get("message")
                        .and_then(|x| x.as_str())
                        .or_else(|| e.get("error").and_then(|x| x.as_str()))
                        .unwrap_or("");
                    if msg.contains("pending") || msg.is_empty() {
                        continue;
                    }
                    if msg.contains("slow") {
                        std::thread::sleep(Duration::from_secs(interval));
                        continue;
                    }
                    return auth_event(&app, "twitch", "error", "", "", msg);
                }
            }
        }
    });
}

pub(crate) fn twitch_logout(app: &AppHandle) -> Result<SignOutOutcome, String> {
    let client_id = oauth(app).twitch_client_id;
    crate::auth::finish_logout_with_revoke(
        || {
            let _guard = TWITCH_REFRESH_LOCK
                .lock()
                .map_err(|_| Msg::VaultDeleteFailed.now())?;
            let token = keys::get_key("twitch_oauth");
            finish_local_logout(
                || keys::clear_keys(&["twitch_refresh", "twitch_oauth"]),
                invalidate_validation,
                || auth_event(app, "twitch", "loggedout", "", "", ""),
            )?;
            Ok(token)
        },
        |token| match token.filter(|t| !t.trim().is_empty()) {
            None => RemoteRevoke::Confirmed,
            Some(_) if client_id.is_empty() => RemoteRevoke::Unconfirmed,
            Some(access) => post_revoke_form(
                "twitch",
                "https://id.twitch.tv/oauth2/revoke",
                None,
                &[("client_id", &client_id), ("token", &access)],
            ),
        },
    )
}

pub fn twitch_token(app: &AppHandle) -> Option<String> {
    let access = keys::get_key("twitch_oauth")?;
    if twitch_validate(&access).is_some() {
        return Some(access);
    }
    twitch_refresh(app)
}

// Serialize rotating refresh tokens to avoid consuming the same token twice.
static TWITCH_REFRESH_LOCK: Mutex<()> = Mutex::new(());

fn twitch_refresh(app: &AppHandle) -> Option<String> {
    let cfg = oauth(app);
    let refresh = keys::get_key("twitch_refresh")?;
    let _guard = TWITCH_REFRESH_LOCK.lock().unwrap();
    // Re-read under the lock: another refresh may already have replaced this token.
    let current = keys::get_key("twitch_refresh")?;
    if current != refresh {
        return keys::get_key("twitch_oauth");
    }
    let mut form = vec![
        ("grant_type", "refresh_token"),
        ("refresh_token", current.as_str()),
        ("client_id", cfg.twitch_client_id.as_str()),
    ];
    if !cfg.twitch_client_secret.is_empty() {
        form.push(("client_secret", cfg.twitch_client_secret.as_str()));
    }
    let v = post_form("https://id.twitch.tv/oauth2/token", &form).ok()?;
    let access = v.get("access_token").and_then(|x| x.as_str())?.to_string();
    // Announce success only after the vault has persisted the session.
    keys::set_key("twitch_oauth", &access).ok()?;
    if let Some(r) = v.get("refresh_token").and_then(|x| x.as_str()) {
        keys::set_key("twitch_refresh", r).ok()?;
    }
    Some(access)
}

fn helix(token: &str, client_id: &str, url: &str) -> Option<Value> {
    let body = ureq::get(url)
        .set("Authorization", &format!("Bearer {token}"))
        .set("Client-Id", client_id)
        .timeout(Duration::from_secs(10))
        .call()
        .inspect_err(|err| {
            if matches!(err, ureq::Error::Status(401, _)) {
                invalidate_validation();
            }
        })
        .ok()?
        .into_string()
        .ok()?;
    serde_json::from_str(&body).ok()
}

pub(crate) fn twitch_client_id(app: &AppHandle) -> String {
    oauth(app).twitch_client_id
}

/// Helix lists the channel's stream only while Twitch is broadcasting it.
pub(crate) fn parse_twitch_live(v: &Value) -> Option<PlatformReading> {
    let streams = v.get("data")?.as_array()?;
    let live = streams
        .iter()
        .any(|stream| stream.get("type").and_then(Value::as_str) == Some("live"));
    Some(PlatformReading {
        live,
        ..Default::default()
    })
}

pub(crate) fn twitch_live_status(app: &AppHandle, login: &str) -> Result<PlatformReading, String> {
    if login.is_empty() || !login.chars().all(|c| c.is_ascii_alphanumeric() || c == '_') {
        return Err("twitch: invalid login".into());
    }
    let token = twitch_token(app).ok_or("twitch: signed out")?;
    let url = format!("https://api.twitch.tv/helix/streams?user_login={login}");
    let response =
        helix(&token, &twitch_client_id(app), &url).ok_or("twitch: streams request failed")?;
    parse_twitch_live(&response).ok_or_else(|| "twitch: unexpected streams response".into())
}

/// Resolves channel logins to user IDs in one Helix call; logins Twitch could not issue are skipped.
pub(crate) fn twitch_user_ids(
    token: &str,
    client_id: &str,
    logins: &[String],
) -> std::collections::HashMap<String, String> {
    let query = logins
        .iter()
        .filter(|login| {
            (1..=25).contains(&login.len())
                && login
                    .bytes()
                    .all(|byte| byte.is_ascii_alphanumeric() || byte == b'_')
        })
        .take(100)
        .map(|login| format!("login={login}"))
        .collect::<Vec<_>>()
        .join("&");
    if query.is_empty() {
        return Default::default();
    }
    helix(
        token,
        client_id,
        &format!("https://api.twitch.tv/helix/users?{query}"),
    )
    .and_then(|body| {
        body.get("data")?.as_array().map(|users| {
            users
                .iter()
                .filter_map(|user| {
                    Some((
                        user.get("login")?.as_str()?.to_lowercase(),
                        user.get("id")?.as_str()?.to_string(),
                    ))
                })
                .collect()
        })
    })
    .unwrap_or_default()
}

fn helix_user_id(token: &str, client_id: &str, login: &str) -> Option<String> {
    let v = helix(
        token,
        client_id,
        &format!("https://api.twitch.tv/helix/users?login={login}"),
    )?;
    Some(
        v.get("data")?
            .as_array()?
            .first()?
            .get("id")?
            .as_str()?
            .to_string(),
    )
}

pub(crate) fn twitch_moderate(
    app: &AppHandle,
    channel: &str,
    action: &str,
    native_id: Option<String>,
    author: Option<String>,
    author_id: Option<String>,
    seconds: Option<u64>,
) -> Result<(), String> {
    let token = twitch_token(app).ok_or_else(|| Msg::ModerateTwitchSignInFirst.now())?;
    let client_id = oauth(app).twitch_client_id;
    let info = twitch_validate(&token).ok_or_else(|| Msg::AuthTwitchTokenInvalid.now())?;
    let chan = channel.trim().trim_start_matches('#').to_lowercase();
    let broadcaster = helix_user_id(&token, &client_id, &chan)
        .ok_or_else(|| Msg::ModerateTwitchChannelNotFound.now())?;
    let mod_id = info.user_id;

    let run = |method: &str, url: String, body: Option<Value>| -> Result<(), String> {
        let req = match method {
            "DELETE" => ureq::delete(&url),
            _ => ureq::post(&url),
        }
        .set("Authorization", &format!("Bearer {token}"))
        .set("Client-Id", &client_id)
        .timeout(Duration::from_secs(12));
        let res = match &body {
            Some(b) => req
                .set("Content-Type", "application/json")
                .send_string(&b.to_string()),
            None => req.call(),
        };
        if matches!(res, Err(ureq::Error::Status(401, _))) {
            invalidate_validation();
        }
        match res {
            Ok(_) => Ok(()),
            Err(ureq::Error::Status(c, r)) => Err(Msg::AuthTwitchApiError {
                c,
                body: &r.into_string().unwrap_or_default(),
            }
            .now()),
            Err(e) => Err(Msg::AuthTwitchTransportError { e: &e.to_string() }.now()),
        }
    };

    match action {
        "delete" => {
            let mid = native_id.ok_or_else(|| Msg::ModerateNoMessageId.now())?;
            run(
                "DELETE",
                format!(
                    "https://api.twitch.tv/helix/moderation/chat?broadcaster_id={broadcaster}&moderator_id={mod_id}&message_id={mid}"
                ),
                None,
            )
        }
        "timeout" | "ban" => {
            // Prefer the IRC user ID; resolve by login only when it is absent.
            let target = match author_id {
                Some(id) if !id.trim().is_empty() => id,
                _ => {
                    let a = author
                        .ok_or_else(|| Msg::ModerateNoUser.now())?
                        .to_lowercase();
                    helix_user_id(&token, &client_id, &a)
                        .ok_or_else(|| Msg::ModerateUserNotFound.now())?
                }
            };
            let data = if action == "timeout" {
                json!({ "data": { "user_id": target, "duration": timeout_seconds(seconds) } })
            } else {
                json!({ "data": { "user_id": target } })
            };
            run(
                "POST",
                format!(
                    "https://api.twitch.tv/helix/moderation/bans?broadcaster_id={broadcaster}&moderator_id={mod_id}"
                ),
                Some(data),
            )
        }
        _ => Err(Msg::ModerateInvalidAction.now()),
    }
}

fn twitch_channel_body(info: &StreamInfo, game_id: Option<&str>) -> Map<String, Value> {
    let mut body = Map::new();
    if let Some(title) = &info.title {
        body.insert(
            "title".into(),
            title.chars().take(140).collect::<String>().into(),
        );
    }
    if let Some(id) = game_id {
        body.insert("game_id".into(), id.into());
    }
    if let Some(tags) = &info.tags {
        body.insert("tags".into(), json!(tags));
    }
    body
}

pub(crate) fn twitch_set_info(app: &AppHandle, info: &StreamInfo) -> Result<Sent, String> {
    let token = twitch_token(app).ok_or_else(|| Msg::StreamInfoTwitchSignIn.now())?;
    let client_id = oauth(app).twitch_client_id;
    let account = twitch_validate(&token).ok_or_else(|| Msg::AuthTwitchTokenInvalid.now())?;
    let mut missing = None;
    let game_id = info.category.as_deref().and_then(|category| {
        let id = twitch_game_id(&token, &client_id, category);
        if id.is_none() {
            missing = Some(Msg::StreamInfoCategoryNotFound { category }.now());
        }
        id
    });
    let body = twitch_channel_body(info, game_id.as_deref());
    if body.is_empty() {
        return missing.map_or(Ok(Sent::Done), Err);
    }
    let url = format!(
        "https://api.twitch.tv/helix/channels?broadcaster_id={}",
        account.user_id
    );
    match ureq::request("PATCH", &url)
        .set("Authorization", &format!("Bearer {token}"))
        .set("Client-Id", &client_id)
        .set("Content-Type", "application/json")
        .timeout(Duration::from_secs(12))
        .send_string(&Value::Object(body).to_string())
    {
        Ok(_) => Ok(missing.map_or(Sent::Done, Sent::Warned)),
        Err(ureq::Error::Status(401, _)) | Err(ureq::Error::Status(403, _)) => {
            invalidate_validation();
            Err(Msg::StreamInfoTwitchMissingScope.now())
        }
        Err(ureq::Error::Status(c, r)) => {
            let body = r.into_string().unwrap_or_default();
            if c == 400 && info.tags.is_some() && body.to_lowercase().contains("tag") {
                return Err(Msg::StreamInfoTagsRefused.now());
            }
            Err(Msg::AuthTwitchApiError { c, body: &body }.now())
        }
        Err(e) => Err(Msg::AuthTwitchTransportError { e: &e.to_string() }.now()),
    }
}

pub(crate) fn twitch_tags(app: &AppHandle) -> Result<Vec<String>, String> {
    let token = twitch_token(app).ok_or_else(|| Msg::StreamInfoTwitchSignIn.now())?;
    let account = twitch_validate(&token).ok_or_else(|| Msg::AuthTwitchTokenInvalid.now())?;
    helix(
        &token,
        &oauth(app).twitch_client_id,
        &format!(
            "https://api.twitch.tv/helix/channels?broadcaster_id={}",
            account.user_id
        ),
    )
    .and_then(|channel| crate::auth::string_list(channel.pointer("/data/0/tags")?))
    .ok_or_else(|| "twitch: channel tags unavailable".to_string())
}

pub(crate) fn twitch_mark_moment(app: &AppHandle, label: &str) -> MarkOutcome {
    let Some(token) = twitch_token(app) else {
        return MarkOutcome::Reconnect;
    };
    let Some(info) = twitch_validate(&token) else {
        return MarkOutcome::Reconnect;
    };
    if missing_twitch_scopes(&info.scopes).contains(&"channel:manage:broadcast") {
        return MarkOutcome::Reconnect;
    }
    let body = json!({
        "user_id": info.user_id,
        "description": label.chars().take(140).collect::<String>(),
    });
    match ureq::post("https://api.twitch.tv/helix/streams/markers")
        .set("Authorization", &format!("Bearer {token}"))
        .set("Client-Id", &oauth(app).twitch_client_id)
        .set("Content-Type", "application/json")
        .timeout(Duration::from_secs(8))
        .send_string(&body.to_string())
    {
        Ok(_) => MarkOutcome::Marked,
        Err(ureq::Error::Status(code, _)) => {
            log::warn!("twitch: marker refused with HTTP {code}");
            if code == 401 {
                invalidate_validation();
            }
            marker_outcome(code)
        }
        Err(e) => {
            log::warn!("twitch: marker request failed: {e}");
            MarkOutcome::Failed
        }
    }
}

/// Twitch answers 404 when the live is not saved as a past broadcast, so it cannot hold markers.
fn marker_outcome(status: u16) -> MarkOutcome {
    match status {
        404 => MarkOutcome::Unavailable,
        401 => MarkOutcome::Reconnect,
        _ => MarkOutcome::Failed,
    }
}

pub(crate) fn twitch_search_categories(
    app: &AppHandle,
    query: &str,
) -> Result<Vec<String>, String> {
    let token = twitch_token(app).ok_or_else(|| Msg::StreamInfoTwitchSignIn.now())?;
    let client_id = oauth(app).twitch_client_id;
    let v = helix(
        &token,
        &client_id,
        &format!(
            "https://api.twitch.tv/helix/search/categories?query={}&first={}",
            pct(query),
            crate::platforms::categories::SUGGESTIONS
        ),
    )
    .ok_or_else(|| "twitch: category search failed".to_string())?;
    Ok(crate::platforms::categories::names_in_data(&v))
}

fn twitch_game_id(token: &str, client_id: &str, name: &str) -> Option<String> {
    let v = helix(
        token,
        client_id,
        &format!(
            "https://api.twitch.tv/helix/search/categories?query={}&first=1",
            pct(name)
        ),
    )?;
    Some(
        v.get("data")?
            .as_array()?
            .first()?
            .get("id")?
            .as_str()?
            .to_string(),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validation_is_bound_to_one_token_and_one_cache_lifetime() {
        let info = TwitchInfo {
            user_id: "42".into(),
            login: "streamer".into(),
            scopes: vec![],
        };
        let ttl = Duration::from_secs(120);
        let mut entry = Validation::new("first", &info, ttl).unwrap();
        assert!(entry.matches("first"));
        assert!(!entry.matches("second"));
        let renewed = Validation::new("first", &info, ttl).unwrap();
        assert_ne!(entry.tag.as_ref(), renewed.tag.as_ref());
        entry.until = Instant::now();
        assert!(!entry.matches("first"));
        assert!(Validation::new("first", &info, Duration::ZERO).is_none());
    }

    #[test]
    fn helix_streams_confirm_only_a_live_broadcast() {
        let live = json!({ "data": [{ "type": "live", "viewer_count": 12 }] });
        assert!(parse_twitch_live(&live).unwrap().live);
        assert!(!parse_twitch_live(&json!({ "data": [] })).unwrap().live);
        assert!(
            !parse_twitch_live(&json!({ "data": [{ "type": "" }] }))
                .unwrap()
                .live
        );
        assert_eq!(parse_twitch_live(&json!({ "error": "Unauthorized" })), None);
    }

    #[test]
    fn the_channel_update_carries_only_what_was_sent() {
        let category = StreamInfo {
            category: Some("Minecraft".into()),
            ..Default::default()
        };
        assert_eq!(
            Value::Object(twitch_channel_body(&category, Some("27471"))),
            json!({ "game_id": "27471" })
        );
        assert!(twitch_channel_body(&category, None).is_empty());
        let full = StreamInfo {
            title: Some("á".repeat(150)),
            tags: Some(vec!["Português".into(), "SemSpoiler".into()]),
            ..Default::default()
        };
        assert_eq!(
            Value::Object(twitch_channel_body(&full, None)),
            json!({ "title": "á".repeat(140), "tags": ["Português", "SemSpoiler"] })
        );
        let cleared = StreamInfo {
            tags: Some(vec![]),
            ..Default::default()
        };
        assert_eq!(
            Value::Object(twitch_channel_body(&cleared, None)),
            json!({ "tags": [] })
        );
    }

    #[test]
    fn a_refused_marker_tells_a_live_without_vods_from_a_stale_login() {
        assert_eq!(marker_outcome(404), MarkOutcome::Unavailable);
        assert_eq!(marker_outcome(401), MarkOutcome::Reconnect);
        assert_eq!(marker_outcome(403), MarkOutcome::Failed);
        assert_eq!(marker_outcome(500), MarkOutcome::Failed);
    }

    #[test]
    fn older_twitch_grants_report_the_scopes_they_lack() {
        let old: Vec<String> = [
            "chat:read",
            "chat:edit",
            "moderator:manage:chat_messages",
            "moderator:manage:banned_users",
            "channel:manage:broadcast",
        ]
        .map(str::to_string)
        .to_vec();
        assert_eq!(
            missing_twitch_scopes(&old),
            ["channel:read:stream_key", "moderator:read:followers"]
        );
        let full: Vec<String> = TWITCH_SCOPES.split(' ').map(str::to_string).collect();
        assert!(missing_twitch_scopes(&full).is_empty());
    }

    #[test]
    fn only_a_plausible_stream_key_is_read_from_helix() {
        let body = |key: &str| json!({ "data": [{ "stream_key": key }] });
        assert_eq!(
            twitch_stream_key_from(&body("live_123_abc")).as_deref(),
            Some("live_123_abc")
        );
        let oversized = "x".repeat(8 * 1024 + 1);
        for invalid in ["", "live 123", oversized.as_str()] {
            assert_eq!(twitch_stream_key_from(&body(invalid)), None);
        }
        assert_eq!(twitch_stream_key_from(&json!({ "data": [] })), None);
        assert_eq!(
            provider_reason("  Complete\u{7} the steps\n "),
            "Complete the steps"
        );
    }
}
