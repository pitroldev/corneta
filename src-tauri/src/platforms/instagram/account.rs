//! Instagram login and the session behind it. Meta signs the user in through the setup API broker,
//! which keeps the app secret; the token it grants stays in the vault and is used from here.

use serde_json::{json, Value};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Instant;
use tauri::{AppHandle, Manager};

use super::broadcast::{self, Broadcasts, Created, State, Store};
use super::graph::{Account, Graph, GraphError};
use crate::auth::{
    auth_code_event, auth_event, broker_error, finish_local_logout, finish_logout_with_revoke,
    loopback_listeners, now_ms, oauth, oauth_wait, pkce_challenge, post_setup_json, rand_token,
    record_broker_failure, refresh_broker_config, setup_url, OauthConfig,
};
use crate::i18n::Msg;
use crate::keys;
use crate::platforms::provider::{Attended, RemoteRevoke, SignOutOutcome};
use crate::AppState;

const ID: &str = "instagram";
const SESSION_SLOT: &str = "instagram_session";
const BROADCAST_SLOT: &str = "instagram_broadcast";
const LOGIN_PORT: u16 = 7396;

const DAY_MS: u64 = 24 * 60 * 60 * 1000;
/// Meta's long-lived tokens last about 60 days, and only one that still works can be renewed.
const TOKEN_LASTS_MS: u64 = 60 * DAY_MS;
const RENEW_BEFORE_MS: u64 = 30 * DAY_MS;

#[derive(Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct Session {
    token: String,
    expires_at: u64,
    account: Account,
}

static SESSION: Mutex<Option<Session>> = Mutex::new(None);
static BROADCASTS: Mutex<Broadcasts> = Mutex::new(Broadcasts::new());

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

/// None when nobody signed in and when the login expired.
fn session() -> Option<Session> {
    let mut cached = lock(&SESSION);
    if cached.is_none() && keys::has_key(SESSION_SLOT) {
        *cached = keys::get_key(SESSION_SLOT).and_then(|raw| serde_json::from_str(&raw).ok());
    }
    cached
        .clone()
        .filter(|session| session.expires_at > now_ms())
}

fn keep(session: Session) -> Result<(), String> {
    let raw = serde_json::to_string(&session).map_err(|_| Msg::VaultSaveFailed.now())?;
    let mut cached = lock(&SESSION);
    keys::set_key(SESSION_SLOT, &raw)?;
    *cached = Some(session);
    Ok(())
}

/// Signs out on this computer and returns the token that was in use.
fn forget(app: &AppHandle) -> Result<Option<String>, String> {
    let token = session().map(|session| session.token);
    finish_local_logout(
        || keys::clear_key(SESSION_SLOT),
        || *lock(&SESSION) = None,
        || auth_event(app, ID, "loggedout", "", "", ""),
    )?;
    Ok(token)
}

pub(super) fn signed_in() -> bool {
    session().is_some()
}

pub(super) fn username() -> Option<String> {
    session().map(|session| session.account.username)
}

pub(super) fn login_ready(cfg: &OauthConfig) -> bool {
    login_url(cfg).is_some()
}

fn login_url(cfg: &OauthConfig) -> Option<String> {
    setup_url(cfg, "/api/v1/oauth/instagram/start").filter(|_| cfg.instagram_ready)
}

/// The token and when it expires, from the broker's answer.
fn parse_grant(value: &Value, now: u64) -> Option<(String, u64)> {
    let token = value["accessToken"].as_str()?.trim();
    let lasts_ms = value["expiresIn"]
        .as_u64()
        .map_or(TOKEN_LASTS_MS, |seconds| seconds.saturating_mul(1000));
    (!token.is_empty()).then(|| (token.to_owned(), now.saturating_add(lasts_ms)))
}

/// The dialog lets the user share several accounts, and a live goes to one of them.
fn only_account(mut accounts: Vec<Account>) -> Result<Account, String> {
    match accounts.len() {
        1 => Ok(accounts.remove(0)),
        0 => Err(Msg::InstagramNoAccount.now()),
        count => Err(Msg::InstagramManyAccounts { count }.now()),
    }
}

pub(super) fn login_start(app: AppHandle) {
    tauri::async_runtime::spawn_blocking(move || match login(&app) {
        Ok(username) => auth_event(&app, ID, "connected", "", "", &username),
        Err(error) => auth_event(&app, ID, "error", "", "", &error),
    });
}

fn login(app: &AppHandle) -> Result<String, String> {
    let broker = refresh_broker_config(app);
    let cfg = oauth(app);
    let (Some(start), Some(exchange)) = (
        login_url(&cfg),
        setup_url(&cfg, "/api/v1/oauth/instagram/exchange"),
    ) else {
        return Err(broker
            .err()
            .unwrap_or_else(|| Msg::InstagramLoginUnavailable.now()));
    };
    let verifier = rand_token();
    // The broker signs the code for this challenge, so only this login can trade it for a token.
    let state = pkce_challenge(&verifier);
    let listeners = loopback_listeners(LOGIN_PORT)?;
    let url = format!("{start}?state={state}");
    auth_code_event(app, ID, "", &url, &url);
    let code = oauth_wait(&listeners, &state, "Instagram")?;
    drop(listeners);
    let failed = || Msg::InstagramLoginFailed.now();
    let grant = post_setup_json(
        app,
        &exchange,
        &json!({ "code": code, "codeVerifier": verifier }),
    )
    .map_err(|(status, body)| broker_error(app, status, &body, &failed()))?;
    let (token, expires_at) = parse_grant(&grant, now_ms()).ok_or_else(failed)?;
    let graph = Graph::new(&token);
    let account = graph
        .accounts()
        .map_err(GraphError::message)
        .and_then(only_account)
        .inspect_err(|_| {
            // Otherwise the next login repeats this choice of accounts without asking.
            let _ = graph.revoke();
        })?;
    let username = account.username.clone();
    keep(Session {
        token,
        expires_at,
        account,
    })?;
    Ok(username)
}

pub(super) fn logout(app: &AppHandle) -> Result<SignOutOutcome, String> {
    finish_logout_with_revoke(
        || forget(app),
        |token| match token.map(|token| Graph::new(&token).revoke()) {
            None | Some(Ok(()) | Err(GraphError::SignIn)) => RemoteRevoke::Confirmed,
            Some(Err(_)) => RemoteRevoke::Unconfirmed,
        },
    )
}

/// Renews a login past half its life without delaying the live; a failure waits for the next one.
pub(super) fn renew_in_background(app: &AppHandle) {
    let Some(old) = session().filter(|old| old.expires_at < now_ms() + RENEW_BEFORE_MS) else {
        return;
    };
    let app = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let Some(url) = setup_url(&oauth(&app), "/api/v1/oauth/instagram/refresh") else {
            return;
        };
        match post_setup_json(&app, &url, &json!({ "accessToken": old.token })) {
            Ok(value) => {
                let Some((token, expires_at)) = parse_grant(&value, now_ms()) else {
                    return;
                };
                // The user may have signed out, or in again, during the request.
                if session().is_some_and(|current| current.token == old.token) {
                    let _ = keep(Session {
                        token,
                        expires_at,
                        account: old.account,
                    });
                }
            }
            Err((_, body)) => {
                record_broker_failure(&app, &body, "oauth_refresh_failed");
            }
        }
    });
}

struct Vault;

impl Store for Vault {
    fn read(&self) -> Option<String> {
        keys::get_key(BROADCAST_SLOT)
    }
    fn write(&self, id: &str) {
        let _ = keys::set_key(BROADCAST_SLOT, id);
    }
    fn clear(&self) {
        let _ = keys::clear_key(BROADCAST_SLOT);
    }
}

pub(super) fn open_broadcast(
    app: &AppHandle,
    title: &str,
    generation: u64,
) -> Result<Created, String> {
    let current = || {
        let state = app.state::<AppState>();
        let engine = state.engine.lock().unwrap();
        engine.live && engine.start_gen == generation
    };
    let session = session().ok_or_else(|| GraphError::SignIn.message())?;
    let graph = Graph::new(&session.token);
    let opened = lock(&BROADCASTS).open(
        generation,
        current,
        &Vault,
        &graph,
        &session.account.id,
        title,
    );
    opened.map_err(|error| {
        if error == GraphError::SignIn {
            // Meta no longer takes this login, so the app must offer another one.
            let _ = forget(app);
        }
        error.message()
    })
}

pub(super) fn close_broadcast(generation: u64) -> Result<(), String> {
    let graph = session().map(|session| Graph::new(&session.token));
    lock(&BROADCASTS)
        .close(generation, &Vault, graph.as_ref())
        .map_err(GraphError::message)
}

pub(super) fn attend(generation: u64, live: &dyn Attended) -> Option<String> {
    let id = lock(&BROADCASTS).id(generation)?;
    let graph = Graph::new(&session()?.token);
    let since = Instant::now();
    broadcast::attend(
        &id,
        &graph,
        live,
        || since.elapsed(),
        |state| lock(&BROADCASTS).saw(&id, state),
    )
    .map(broadcast::Over::message)
}

pub(super) fn broadcast_state() -> Option<State> {
    lock(&BROADCASTS).state()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn account(id: &str) -> Account {
        Account {
            id: id.into(),
            username: format!("canal{id}"),
        }
    }

    #[test]
    fn a_grant_without_a_lifetime_gets_metas_usual_one() {
        let grant = |value| parse_grant(&value, 1_000);
        assert_eq!(
            grant(json!({ "accessToken": "synthetic", "expiresIn": 60 })),
            Some(("synthetic".into(), 61_000))
        );
        assert_eq!(
            grant(json!({ "accessToken": "synthetic", "expiresIn": null })),
            Some(("synthetic".into(), 1_000 + TOKEN_LASTS_MS))
        );
        assert_eq!(grant(json!({ "accessToken": " " })), None);
        assert_eq!(grant(json!({ "expiresIn": 60 })), None);
    }

    #[test]
    fn a_login_needs_exactly_one_account() {
        assert_eq!(only_account(vec![account("1")]), Ok(account("1")));
        assert_eq!(only_account(Vec::new()), Err(Msg::InstagramNoAccount.now()));
        assert_eq!(
            only_account(vec![account("1"), account("2")]),
            Err(Msg::InstagramManyAccounts { count: 2 }.now())
        );
    }

    #[test]
    fn a_saved_session_reads_back() {
        let raw = serde_json::to_string(&Session {
            token: "synthetic".into(),
            expires_at: 9,
            account: account("1"),
        })
        .unwrap();
        let read: Session = serde_json::from_str(&raw).unwrap();
        assert_eq!((read.expires_at, read.account), (9, account("1")));
    }
}
