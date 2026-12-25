//! Phone deck: an opt-in page that controls the live from a phone on the home network.
//! It is the only Corneta server reachable beyond loopback, so every request must come from a
//! home address, name this PC by IP and, for the WebSocket, come from the deck page itself.
//! Control needs a phone paired through a code the streamer confirms on the PC.

mod actions;
mod combos;
mod crypto;
mod net;
mod pairing;
mod state;

use std::collections::{HashMap, HashSet, VecDeque};
use std::net::{IpAddr, Ipv4Addr, SocketAddr};
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::{ConnectInfo, Path, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Redirect, Response};
use axum::routing::get;
use axum::Router;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, Manager};
use tokio::net::TcpListener;
use tokio::sync::{mpsc, oneshot, watch, Notify};

use crate::config::AppConfig;
use crate::i18n::Msg;
use crate::obs::{LinkRequest, LinkState};
use crate::AppState;

pub use actions::{desktop_done, is_action};
pub use combos::{is_layout_key, normalize as normalize_combos, valid_id as valid_key_id};
pub use pairing::device_name;

pub const MAX_KEYS: usize = 10;
pub const MAX_DEVICES: usize = 8;
const CHAT_HISTORY: usize = 60;
const MAX_MESSAGE: usize = 16 * 1024;
const COMMAND_WINDOW: Duration = Duration::from_secs(2);
const COMMAND_LIMIT: usize = 12;
const FAILED_HELLO_LIMIT: usize = 10;
const FAILED_HELLO_WINDOW: Duration = Duration::from_secs(60);

#[derive(Default)]
pub struct DeckRuntime {
    hub: Mutex<Option<Arc<Hub>>>,
    error: Mutex<Option<String>>,
    lifecycle: tokio::sync::Mutex<()>,
}

enum Outbound {
    Text(String),
    Close,
}

enum ClientPhase {
    Init,
    PairPending(crypto::DeckCipher),
    HelloPending {
        device: String,
        cipher: crypto::DeckCipher,
    },
    Encrypted(crypto::DeckCipher),
}

struct Client {
    device: Option<String>,
    phase: ClientPhase,
    tx: mpsc::Sender<Outbound>,
    overflow: Arc<tokio::sync::Notify>,
    last_state: Option<u64>,
    commands: VecDeque<Instant>,
}

impl Client {
    fn enqueue(&self, out: Outbound) {
        // Once sealed, a frame cannot be dropped without breaking the receiver's sequence.
        if self.tx.try_send(out).is_err() {
            self.overflow.notify_one();
        }
    }
}

pub struct Hub {
    app: AppHandle,
    port: u16,
    shutdown: Mutex<Option<oneshot::Sender<()>>>,
    kick: watch::Sender<bool>,
    pairing: Mutex<pairing::Pairing>,
    clients: Mutex<HashMap<u64, Client>>,
    next_conn: AtomicU64,
    authed: Arc<AtomicUsize>,
    cfg: Mutex<AppConfig>,
    ready: Mutex<(usize, usize)>,
    viewers: Mutex<Option<Value>>,
    session: Mutex<state::Session>,
    dirty: Notify,
    obs_state: Arc<Mutex<LinkState>>,
    obs_requests: Mutex<std::sync::mpsc::Sender<LinkRequest>>,
    obs_alive: Arc<AtomicBool>,
    desktop_requests: Mutex<HashMap<String, oneshot::Sender<Result<(), String>>>>,
    failures: Mutex<HashMap<IpAddr, (usize, Instant)>>,
    /// Built frontend files; empty in development, where Tauri reads them from disk instead.
    assets: HashSet<String>,
}

/// Plaintext handshake messages accepted only while a connection is in `ClientPhase::Init`.
#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "kebab-case")]
enum HandshakeMsg {
    PairInit {
        #[serde(rename = "pub")]
        client_pub: String,
    },
    HelloInit {
        #[serde(default)]
        v: u8,
        device: String,
        #[serde(rename = "pub")]
        client_pub: String,
    },
    /// Legacy v1 clients send plaintext `hello` or `pair`; answer with `re-pair-required`.
    Hello {},
    Pair {},
}

/// Decrypted application-layer messages accepted only inside an encrypted session.
#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "kebab-case")]
enum ClientMsg {
    Ping,
    Pair {
        token: String,
        name: String,
    },
    HelloAuth {
        device: String,
    },
    Cmd {
        id: String,
        action: String,
        #[serde(default)]
        args: Value,
    },
}

fn now_ms() -> u128 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

/// Windows exposes the PC name the streamer recognizes from the network.
fn pc_name() -> String {
    std::env::var("COMPUTERNAME")
        .ok()
        .or_else(sysinfo::System::host_name)
        .filter(|name| !name.trim().is_empty())
        .unwrap_or_else(|| "PC".into())
}

fn hub(app: &AppHandle) -> Option<Arc<Hub>> {
    app.try_state::<AppState>()?
        .deck
        .hub
        .lock()
        .unwrap()
        .clone()
}

impl Hub {
    fn config(&self) -> AppConfig {
        self.cfg.lock().unwrap().clone()
    }

    fn touch(&self) {
        self.dirty.notify_one();
    }

    /// Readiness reads the vault, so it is computed when the config changes rather than per state.
    fn refresh_config(&self, cfg: AppConfig) {
        let enabled: Vec<_> = cfg.targets.iter().filter(|t| t.enabled).collect();
        let ready = enabled
            .iter()
            .filter(|t| {
                crate::platforms::comes_with_account(t, &cfg)
                    || (!t.ingest_url.is_empty() && crate::keys::has_key(&t.id))
            })
            .count();
        *self.ready.lock().unwrap() = (ready, enabled.len());
        *self.cfg.lock().unwrap() = cfg;
    }

    fn send_plain(&self, conn: u64, value: &Value) {
        if let Some(client) = self.clients.lock().unwrap().get(&conn) {
            client.enqueue(Outbound::Text(value.to_string()));
        }
    }

    fn send_encrypted(client: &mut Client, text: &str) {
        if let ClientPhase::Encrypted(ref mut cipher) = client.phase {
            match cipher.seal(text) {
                Ok(wire) => {
                    client.enqueue(Outbound::Text(wire));
                }
                Err(_) => {
                    client.enqueue(Outbound::Close);
                }
            }
        }
    }

    fn send(&self, conn: u64, value: &Value) {
        if let Some(client) = self.clients.lock().unwrap().get_mut(&conn) {
            Self::send_encrypted(client, &value.to_string());
        }
    }

    fn close(&self, conn: u64) {
        if let Some(client) = self.clients.lock().unwrap().get(&conn) {
            client.enqueue(Outbound::Close);
        }
    }

    /// Chat and alerts go only to paired, encrypted phones.
    fn broadcast(&self, value: &Value) {
        let text = value.to_string();
        for client in self.clients.lock().unwrap().values_mut() {
            if client.device.is_some() {
                Self::send_encrypted(client, &text);
            }
        }
    }

    fn state_json(&self, cfg: &AppConfig) -> Value {
        let snapshot = self
            .app
            .state::<AppState>()
            .engine
            .lock()
            .unwrap()
            .snapshot
            .clone();
        let viewers = self.viewers.lock().unwrap().clone();
        let obs = self.obs_state.lock().unwrap().clone();
        let session = self.session.lock().unwrap().clone();
        let ready = *self.ready.lock().unwrap();
        let mut state = state::build(&state::Input {
            cfg,
            snapshot: snapshot.as_ref(),
            viewers: viewers.as_ref(),
            obs: &obs,
            session: &session,
            ready,
            pc: &pc_name(),
            now: 0,
        });
        let active_hl = crate::overlay::active_highlight(&self.app.state::<AppState>().overlay);
        state["highlight"] = match active_hl {
            Some(msg) => json!({
                "id": msg.id,
                "author": msg.author,
                "platform": msg.platform,
                "text": msg.text,
            }),
            None => Value::Null,
        };
        state["counters"] = json!(crate::counters::list(&self.app, cfg));
        state
    }

    fn broadcast_state(&self) {
        use std::hash::{Hash, Hasher};
        let cfg = self.config();
        let mut base = self.state_json(&cfg);
        let devices = cfg.settings.deck_devices;
        let mut hasher = std::collections::hash_map::DefaultHasher::new();
        base.hash(&mut hasher);
        let now = now_ms();
        base["now"] = json!(now);
        for client in self.clients.lock().unwrap().values_mut() {
            let Some(device) = client.device.clone() else {
                continue;
            };
            if client.tx.capacity() <= 8 {
                continue;
            }
            let name = devices
                .iter()
                .find(|d| d.id == device)
                .map(|d| d.name.clone())
                .unwrap_or_default();
            let mut device_hash = hasher.clone();
            device.hash(&mut device_hash);
            name.hash(&mut device_hash);
            let key = device_hash.finish();
            if client.last_state == Some(key) {
                continue;
            }
            client.last_state = Some(key);
            base["device"] = json!({"id":device,"name":name});
            Self::send_encrypted(client, &base.to_string());
        }
    }

    fn observe_session(&self) {
        let snapshot = self
            .app
            .state::<AppState>()
            .engine
            .lock()
            .unwrap()
            .snapshot
            .clone();
        self.session
            .lock()
            .unwrap()
            .observe(snapshot.as_ref(), now_ms());
    }

    fn expire_pairing(&self) {
        let expired = self.pairing.lock().unwrap().expire(Instant::now());
        for (id, pending) in expired {
            self.send(pending.conn, &json!({ "type": "pair-expired" }));
            let _ = self
                .app
                .emit("deck://pair-closed", json!({ "requestId": id }));
        }
    }

    fn authenticate(&self, conn: u64, device: &str) {
        let mut clients = self.clients.lock().unwrap();
        if let Some(client) = clients.get_mut(&conn) {
            if client.device.is_none() {
                self.authed.fetch_add(1, Ordering::Relaxed);
                crate::wake::notify();
            }
            client.device = Some(device.to_string());
        }
    }

    fn send_initial(&self, conn: u64) {
        self.observe_session();
        self.touch();
        let messages = crate::chat::recent_messages(CHAT_HISTORY);
        let history: Vec<_> = messages.iter().map(chat_json).collect();
        self.send(
            conn,
            &json!({ "type": "chat-history", "messages": history }),
        );
    }

    fn too_many_failures(&self, ip: IpAddr) -> bool {
        let failures = self.failures.lock().unwrap();
        failures.get(&ip).is_some_and(|(count, since)| {
            *count >= FAILED_HELLO_LIMIT && since.elapsed() < FAILED_HELLO_WINDOW
        })
    }

    fn record_failure(&self, ip: IpAddr) {
        let mut failures = self.failures.lock().unwrap();
        let entry = failures.entry(ip).or_insert((0, Instant::now()));
        if entry.1.elapsed() >= FAILED_HELLO_WINDOW {
            *entry = (0, Instant::now());
        }
        entry.0 += 1;
    }

    async fn handle(self: &Arc<Self>, conn: u64, ip: IpAddr, text: &str) {
        enum Action {
            Ping,
            Handshake(String),
            PairSubmit {
                token: String,
                name: String,
            },
            PairFailed,
            HelloAuthed {
                device: String,
            },
            HelloFailed,
            Cmd {
                id: String,
                action: String,
                args: Value,
            },
            Close,
            Ignore,
        }

        let action = {
            let mut clients = self.clients.lock().unwrap();
            let Some(client) = clients.get_mut(&conn) else {
                return;
            };
            match &mut client.phase {
                ClientPhase::Init => Action::Handshake(text.to_string()),
                ClientPhase::PairPending(cipher) => match cipher.open(text) {
                    Ok(plain) => match serde_json::from_str::<ClientMsg>(&plain) {
                        Ok(ClientMsg::Pair { token, name }) => {
                            // Promote to Encrypted so all responses (including pair-invalid / pairing) stay encrypted.
                            let prev = std::mem::replace(&mut client.phase, ClientPhase::Init);
                            if let ClientPhase::PairPending(c) = prev {
                                client.phase = ClientPhase::Encrypted(c);
                            }
                            Action::PairSubmit { token, name }
                        }
                        _ => Action::PairFailed,
                    },
                    Err(_) => Action::PairFailed,
                },
                ClientPhase::HelloPending { device, cipher } => match cipher.open(text) {
                    Ok(plain) => match serde_json::from_str::<ClientMsg>(&plain) {
                        Ok(ClientMsg::HelloAuth { device: claimed }) if claimed == *device => {
                            let expected = device.clone();
                            let prev = std::mem::replace(&mut client.phase, ClientPhase::Init);
                            if let ClientPhase::HelloPending { cipher: c, .. } = prev {
                                client.phase = ClientPhase::Encrypted(c);
                            }
                            Action::HelloAuthed { device: expected }
                        }
                        _ => Action::HelloFailed,
                    },
                    Err(_) => Action::HelloFailed,
                },
                ClientPhase::Encrypted(cipher) => match cipher.open(text) {
                    Ok(plain) => match serde_json::from_str::<ClientMsg>(&plain) {
                        Ok(ClientMsg::Ping) => Action::Ping,
                        Ok(ClientMsg::Cmd { id, action, args }) => Action::Cmd { id, action, args },
                        _ => Action::Ignore,
                    },
                    Err(_) => Action::Close,
                },
            }
        };

        match action {
            Action::Ping => self.send(conn, &json!({"type":"pong"})),
            Action::Handshake(raw) => {
                let hub = self.clone();
                let _ = tauri::async_runtime::spawn_blocking(move || {
                    hub.handle_handshake(conn, ip, &raw)
                })
                .await;
            }
            Action::PairSubmit { token, name } => self.pair_submit(conn, &token, &name),
            Action::PairFailed => {
                self.send_plain(conn, &json!({ "type": "pair-invalid" }));
                self.close(conn);
            }
            Action::HelloAuthed { device } => {
                self.authenticate(conn, &device);
                self.send_initial(conn);
                publish_status(&self.app);
            }
            Action::HelloFailed => {
                self.record_failure(ip);
                self.send_plain(conn, &json!({ "type": "unknown-device" }));
                self.close(conn);
            }
            Action::Cmd { id, action, args } => self.command(conn, id, action, args),
            Action::Close => self.close(conn),
            Action::Ignore => {}
        }
    }

    fn handle_handshake(&self, conn: u64, ip: IpAddr, text: &str) {
        let Ok(msg) = serde_json::from_str::<HandshakeMsg>(text) else {
            return;
        };
        match msg {
            HandshakeMsg::PairInit { client_pub } => self.pair_init(conn, &client_pub),
            HandshakeMsg::HelloInit {
                v: 2,
                device,
                client_pub,
            } => self.hello_init(conn, ip, &device, &client_pub),
            HandshakeMsg::HelloInit { .. } | HandshakeMsg::Hello {} | HandshakeMsg::Pair {} => {
                self.send_plain(conn, &json!({ "type": "re-pair-required" }));
                self.close(conn);
            }
        }
    }

    fn pair_init(&self, conn: u64, client_pub_b64: &str) {
        let now = Instant::now();
        let Some(token) = self.pairing.lock().unwrap().active_token(now) else {
            self.send_plain(conn, &json!({ "type": "pair-invalid" }));
            self.close(conn);
            return;
        };
        let Ok(client_pub) = crypto::decode_key_32(client_pub_b64) else {
            self.send_plain(conn, &json!({ "type": "pair-invalid" }));
            self.close(conn);
            return;
        };
        let Ok(server_kp) = crypto::EphemeralKeyPair::generate() else {
            self.close(conn);
            return;
        };
        let server_pub = server_kp.public;
        let Ok(shared) = server_kp.agree(&client_pub) else {
            self.send_plain(conn, &json!({ "type": "pair-invalid" }));
            self.close(conn);
            return;
        };
        let Ok((c2s, s2c)) = crypto::derive_direction_keys(
            &shared,
            token.as_bytes(),
            &client_pub,
            &server_pub,
            crypto::PAIR_INFO,
        ) else {
            self.close(conn);
            return;
        };
        let Ok(cipher) = crypto::DeckCipher::for_server(&c2s, &s2c) else {
            self.close(conn);
            return;
        };
        if let Some(client) = self.clients.lock().unwrap().get_mut(&conn) {
            client.phase = ClientPhase::PairPending(cipher);
        }
        self.send_plain(
            conn,
            &json!({ "type": "pair-hello", "pub": crypto::encode_b64(&server_pub) }),
        );
    }

    fn pair_submit(&self, conn: u64, token: &str, name: &str) {
        let now = Instant::now();
        if !self.pairing.lock().unwrap().redeem(token, now) {
            self.send(conn, &json!({ "type": "pair-invalid" }));
            self.close(conn);
            return;
        }
        if self.config().settings.deck_devices.len() >= MAX_DEVICES {
            self.send(
                conn,
                &json!({ "type": "pair-full", "message": Msg::DeckTooManyDevices { max: MAX_DEVICES as u16 }.now() }),
            );
            return;
        }
        let name = pairing::device_name(name, &Msg::DeckDefaultDeviceName.now());
        let (request, code) = self
            .pairing
            .lock()
            .unwrap()
            .request(name.clone(), conn, now);
        self.send(
            conn,
            &json!({ "type": "pairing", "code": code, "pc": pc_name() }),
        );
        let _ = self.app.emit(
            "deck://pair-request",
            json!({ "requestId": request, "name": name, "code": code }),
        );
        let visible = self
            .app
            .get_webview_window("main")
            .is_some_and(|w| w.is_visible().unwrap_or(false) && !w.is_minimized().unwrap_or(true));
        if !visible {
            crate::commands::notify(
                &self.app,
                &Msg::NotifyDeckPairTitle.now(),
                &Msg::NotifyDeckPairBody { name: &name }.now(),
            );
        }
    }

    fn hello_init(&self, conn: u64, ip: IpAddr, device: &str, client_pub_b64: &str) {
        if self.too_many_failures(ip) {
            self.send_plain(conn, &json!({ "type": "unknown-device" }));
            self.close(conn);
            return;
        }
        let known = self
            .config()
            .settings
            .deck_devices
            .iter()
            .any(|d| d.id == device);
        let stored = known
            .then(|| crate::keys::get_key(&pairing::vault_key(device)))
            .flatten();
        let device_key = match stored.as_deref().and_then(pairing::parse_vault_key) {
            Some(pairing::VaultKey::V2(key)) => key,
            Some(pairing::VaultKey::LegacyV1) => {
                self.send_plain(conn, &json!({ "type": "re-pair-required" }));
                self.close(conn);
                return;
            }
            None => {
                self.record_failure(ip);
                self.send_plain(conn, &json!({ "type": "unknown-device" }));
                self.close(conn);
                return;
            }
        };
        let Ok(client_pub) = crypto::decode_key_32(client_pub_b64) else {
            self.record_failure(ip);
            self.send_plain(conn, &json!({ "type": "unknown-device" }));
            self.close(conn);
            return;
        };
        let Ok(server_kp) = crypto::EphemeralKeyPair::generate() else {
            self.close(conn);
            return;
        };
        let server_pub = server_kp.public;
        let Ok(shared) = server_kp.agree(&client_pub) else {
            self.record_failure(ip);
            self.send_plain(conn, &json!({ "type": "unknown-device" }));
            self.close(conn);
            return;
        };
        let Ok((c2s, s2c)) = crypto::derive_direction_keys(
            &shared,
            &device_key,
            &client_pub,
            &server_pub,
            crypto::SESSION_INFO,
        ) else {
            self.close(conn);
            return;
        };
        let Ok(cipher) = crypto::DeckCipher::for_server(&c2s, &s2c) else {
            self.close(conn);
            return;
        };
        if let Some(client) = self.clients.lock().unwrap().get_mut(&conn) {
            client.phase = ClientPhase::HelloPending {
                device: device.to_string(),
                cipher,
            };
        }
        self.send_plain(
            conn,
            &json!({ "type": "hello-ack", "pub": crypto::encode_b64(&server_pub) }),
        );
    }

    fn command(self: &Arc<Self>, conn: u64, id: String, action: String, args: Value) {
        let id: String = id.chars().take(64).collect();
        let mut device = String::new();
        let refusal = {
            let mut clients = self.clients.lock().unwrap();
            let Some(client) = clients.get_mut(&conn) else {
                return;
            };
            if let Some(id) = &client.device {
                device = id.clone();
            }
            if client.device.is_none() {
                Some(Msg::DeckDeviceUnknown.now())
            } else {
                let now = Instant::now();
                while client
                    .commands
                    .front()
                    .is_some_and(|at| now.duration_since(*at) > COMMAND_WINDOW)
                {
                    client.commands.pop_front();
                }
                if client.commands.len() >= COMMAND_LIMIT {
                    Some(Msg::DeckTooFast.now())
                } else {
                    client.commands.push_back(now);
                    None
                }
            }
        };
        if let Some(message) = refusal {
            self.send(
                conn,
                &json!({ "type": "result", "id": id, "ok": false, "message": message }),
            );
            return;
        }
        let hub = self.clone();
        tauri::async_runtime::spawn(async move {
            let reply = match actions::run(&hub, &device, &action, &args).await {
                Ok(data) => json!({ "type": "result", "id": id, "ok": true, "data": data }),
                Err(message) => {
                    json!({ "type": "result", "id": id, "ok": false, "message": message })
                }
            };
            hub.send(conn, &reply);
            hub.touch();
        });
    }

    fn disconnect(&self, conn: u64) {
        let removed = self.clients.lock().unwrap().remove(&conn);
        if removed.is_some_and(|client| client.device.is_some()) {
            self.authed.fetch_sub(1, Ordering::Relaxed);
            crate::wake::notify();
        }
        for id in self.pairing.lock().unwrap().drop_conn(conn) {
            let _ = self
                .app
                .emit("deck://pair-closed", json!({ "requestId": id }));
        }
        publish_status(&self.app);
    }

    fn revoke(&self, device: &str) {
        let text = json!({ "type": "revoked" }).to_string();
        for client in self.clients.lock().unwrap().values_mut() {
            if client.device.as_deref() == Some(device) {
                Self::send_encrypted(client, &text);
                client.enqueue(Outbound::Close);
            }
        }
    }
}

fn header_str(headers: &HeaderMap, name: header::HeaderName) -> Option<&str> {
    headers.get(name).and_then(|v| v.to_str().ok())
}

fn allowed(hub: &Hub, peer: SocketAddr, headers: &HeaderMap) -> bool {
    net::is_private_peer(peer.ip())
        && net::host_allowed(header_str(headers, header::HOST), hub.port)
}

fn hardened(mut response: Response) -> Response {
    let headers = response.headers_mut();
    headers.insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );
    headers.insert(
        header::REFERRER_POLICY,
        HeaderValue::from_static("no-referrer"),
    );
    headers.insert(header::X_FRAME_OPTIONS, HeaderValue::from_static("DENY"));
    response
}

async fn root() -> Redirect {
    Redirect::temporary("/deck")
}

/// The desktop CSP baked into the page names loopback sockets; the deck needs its own LAN origin.
fn strip_csp_meta(html: &str) -> String {
    let mut out = String::with_capacity(html.len());
    let mut rest = html;
    while let Some(start) = rest.find("<meta http-equiv=\"Content-Security-Policy\"") {
        out.push_str(&rest[..start]);
        match rest[start..].find('>') {
            Some(end) => rest = &rest[start + end + 1..],
            None => {
                rest = "";
                break;
            }
        }
    }
    out.push_str(rest);
    out
}

async fn page(
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    State(hub): State<Arc<Hub>>,
) -> Response {
    if !allowed(&hub, peer, &headers) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(asset) = hub.app.asset_resolver().get("deck.html".into()) else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let host = header_str(&headers, header::HOST).unwrap_or_default();
    let csp = format!(
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; \
         img-src 'self' data: https:; media-src 'self' data:; connect-src 'self' ws://{host}; base-uri 'none'; \
         object-src 'none'; frame-ancestors 'none'; form-action 'none'"
    );
    let html = strip_csp_meta(&String::from_utf8_lossy(&asset.bytes));
    let mut response = compressed(&headers, html.into_bytes(), "text/html").await;
    let h = response.headers_mut();
    h.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("text/html; charset=utf-8"),
    );
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    if let Ok(value) = HeaderValue::from_str(&csp) {
        h.insert(header::CONTENT_SECURITY_POLICY, value);
    }
    hardened(response)
}

async fn compressed(headers: &HeaderMap, bytes: Vec<u8>, mime: &str) -> Response {
    let accepted = header_str(headers, header::ACCEPT_ENCODING)
        .unwrap_or_default()
        .split(',')
        .any(|entry| entry.trim().eq_ignore_ascii_case("gzip"));
    let mut response = if accepted
        && bytes.len() > 1024
        && (mime.contains("javascript") || mime.starts_with("text/") || mime.contains("json"))
    {
        let encoded = tauri::async_runtime::spawn_blocking(move || {
            use std::io::Write;
            let mut sink = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::fast());
            sink.write_all(&bytes)?;
            sink.finish()
        })
        .await;
        match encoded {
            Ok(Ok(body)) => ([(header::CONTENT_ENCODING, "gzip")], body).into_response(),
            _ => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
        }
    } else {
        bytes.into_response()
    };
    response
        .headers_mut()
        .insert(header::VARY, HeaderValue::from_static("Accept-Encoding"));
    response
}

async fn install_asset(
    Path(file): Path<String>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    State(hub): State<Arc<Hub>>,
) -> Response {
    if !allowed(&hub, peer, &headers) {
        return StatusCode::NOT_FOUND.into_response();
    }
    let (bytes, mime): (&[u8], &str) = match file.as_str() {
        "manifest.webmanifest" => (
            include_bytes!("manifest.webmanifest"),
            "application/manifest+json",
        ),
        "icon.png" => (include_bytes!("../../icons/icon.png"), "image/png"),
        "icon-256.png" => (include_bytes!("../../icons/128x128@2x.png"), "image/png"),
        _ => return StatusCode::NOT_FOUND.into_response(),
    };
    hardened(
        (
            [
                (header::CONTENT_TYPE, mime),
                (header::CACHE_CONTROL, "public, max-age=86400"),
            ],
            bytes,
        )
            .into_response(),
    )
}

async fn asset(
    Path(file): Path<String>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    State(hub): State<Arc<Hub>>,
) -> Response {
    let key = format!("assets/{file}");
    // Tauri answers unknown paths with index.html, so only files from the build are served.
    let known = hub.assets.is_empty() || hub.assets.contains(&key);
    if !allowed(&hub, peer, &headers) || !net::asset_name_allowed(&file) || !known {
        return StatusCode::NOT_FOUND.into_response();
    }
    let Some(asset) = hub.app.asset_resolver().get(key) else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let mime = asset.mime_type.clone();
    let mut response = compressed(&headers, asset.bytes.to_vec(), &mime).await;
    let h = response.headers_mut();
    if let Ok(value) = HeaderValue::from_str(&mime) {
        h.insert(header::CONTENT_TYPE, value);
    }
    h.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("public, max-age=31536000, immutable"),
    );
    hardened(response)
}

async fn ws_route(
    ws: WebSocketUpgrade,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    State(hub): State<Arc<Hub>>,
) -> Response {
    let host = header_str(&headers, header::HOST).unwrap_or_default();
    if !allowed(&hub, peer, &headers)
        || !net::origin_allowed(header_str(&headers, header::ORIGIN), host)
    {
        return StatusCode::FORBIDDEN.into_response();
    }
    ws.max_message_size(MAX_MESSAGE)
        .on_upgrade(move |socket| session(hub, socket, peer.ip()))
}

async fn session(hub: Arc<Hub>, mut socket: WebSocket, ip: IpAddr) {
    let conn = hub.next_conn.fetch_add(1, Ordering::Relaxed);
    let (tx, mut rx) = mpsc::channel(64);
    let overflow = Arc::new(tokio::sync::Notify::new());
    hub.clients.lock().unwrap().insert(
        conn,
        Client {
            device: None,
            phase: ClientPhase::Init,
            tx,
            overflow: overflow.clone(),
            last_state: None,
            commands: VecDeque::new(),
        },
    );
    let mut kick = hub.kick.subscribe();
    loop {
        tokio::select! {
            _ = kick.changed() => {
                let _ = socket.send(Message::Close(None)).await;
                break;
            }
            _=overflow.notified()=>break,
            out = rx.recv() => match out {
                Some(Outbound::Text(text)) => {
                    if !matches!(tokio::time::timeout(Duration::from_secs(5),socket.send(Message::Text(text.into()))).await,Ok(Ok(()))) {
                        break;
                    }
                }
                Some(Outbound::Close) | None => {
                    let _ = socket.send(Message::Close(None)).await;
                    break;
                }
            },
            inbound = socket.recv() => match inbound {
                Some(Ok(Message::Text(text))) => hub.handle(conn, ip, text.as_str()).await,
                Some(Ok(Message::Close(_))) | None | Some(Err(_)) => break,
                _ => {}
            },
        }
    }
    hub.disconnect(conn);
}

async fn pump(hub: Arc<Hub>) {
    let mut kick = hub.kick.subscribe();
    let mut heartbeat = Instant::now();
    loop {
        tokio::select! {
            _ = hub.dirty.notified() => tokio::time::sleep(Duration::from_millis(80)).await,
            _ = tokio::time::sleep(Duration::from_secs(1)) => {}
            _ = kick.changed() => break,
        }
        if *kick.borrow() {
            break;
        }
        hub.expire_pairing();
        hub.observe_session();
        if hub.authed.load(Ordering::Relaxed) > 0 {
            hub.broadcast_state();
            if heartbeat.elapsed() >= Duration::from_secs(18) {
                hub.broadcast(&json!({"type":"pong"}));
                heartbeat = Instant::now();
            }
        }
    }
}

async fn start_hub(app: &AppHandle, cfg: AppConfig) {
    let runtime = &app.state::<AppState>().deck;
    let port = cfg.settings.deck_port as u16;
    let listener = match TcpListener::bind((Ipv4Addr::UNSPECIFIED, port)).await {
        Ok(listener) => listener,
        Err(e) => {
            log::warn!("deck: bind failed: port={port} kind={:?}", e.kind());
            *runtime.error.lock().unwrap() = Some(
                Msg::DeckServerOpenFailed {
                    port,
                    e: &e.to_string(),
                }
                .now(),
            );
            return;
        }
    };
    *runtime.error.lock().unwrap() = None;
    let (shutdown_tx, shutdown_rx) = oneshot::channel::<()>();
    let (kick_tx, _) = watch::channel(false);
    let (obs_tx, obs_rx) = std::sync::mpsc::channel();
    let assets = app
        .asset_resolver()
        .iter()
        .map(|(key, _)| key.trim_start_matches('/').to_string())
        .collect();
    let hub = Arc::new(Hub {
        app: app.clone(),
        port,
        shutdown: Mutex::new(Some(shutdown_tx)),
        kick: kick_tx,
        pairing: Mutex::new(pairing::Pairing::default()),
        clients: Mutex::new(HashMap::new()),
        next_conn: AtomicU64::new(1),
        authed: Arc::new(AtomicUsize::new(0)),
        cfg: Mutex::new(AppConfig::default()),
        ready: Mutex::new((0, 0)),
        viewers: Mutex::new(None),
        session: Mutex::new(state::Session::default()),
        dirty: Notify::new(),
        obs_state: Arc::new(Mutex::new(LinkState::default())),
        obs_requests: Mutex::new(obs_tx),
        obs_alive: Arc::new(AtomicBool::new(true)),
        desktop_requests: Mutex::new(HashMap::new()),
        failures: Mutex::new(HashMap::new()),
        assets,
    });
    let initial = hub.clone();
    if tauri::async_runtime::spawn_blocking(move || initial.refresh_config(cfg))
        .await
        .is_err()
    {
        return;
    }
    {
        let password = hub.clone();
        let wanted = hub.authed.clone();
        let changed = hub.clone();
        let alive = hub.obs_alive.clone();
        let shared = hub.obs_state.clone();
        std::thread::spawn(move || {
            crate::obs::run_link(
                move || password.cfg.lock().unwrap().settings.obs_password.clone(),
                move || wanted.load(Ordering::Relaxed) > 0,
                alive,
                shared,
                obs_rx,
                move || changed.touch(),
            );
        });
    }
    let router = Router::new()
        .route("/", get(root))
        .route("/deck", get(page))
        .route("/deck/ws", get(ws_route))
        .route("/deck/{file}", get(install_asset))
        .route("/assets/{file}", get(asset))
        .with_state(hub.clone());
    tauri::async_runtime::spawn(async move {
        let _ = axum::serve(
            listener,
            router.into_make_service_with_connect_info::<SocketAddr>(),
        )
        .with_graceful_shutdown(async move {
            let _ = shutdown_rx.await;
        })
        .await;
    });
    tauri::async_runtime::spawn(pump(hub.clone()));
    *runtime.hub.lock().unwrap() = Some(hub);
    log::info!("deck: listening on the home network, port {port}");
}

fn stop_hub(app: &AppHandle, hub: Arc<Hub>) {
    let _ = hub.kick.send(true);
    if let Some(tx) = hub.shutdown.lock().unwrap().take() {
        let _ = tx.send(());
    }
    crate::wake::stop(&hub.obs_alive);
    for (_, tx) in hub.desktop_requests.lock().unwrap().drain() {
        let _ = tx.send(Err(Msg::DeckOff.now()));
    }
    *app.state::<AppState>().deck.hub.lock().unwrap() = None;
    log::info!("deck: stopped");
}

/// Starts, stops or moves the server to match the saved settings.
pub async fn sync(app: AppHandle) {
    let Some(state) = app.try_state::<AppState>() else {
        return;
    };
    let runtime = &state.deck;
    let _guard = runtime.lifecycle.lock().await;
    let cfg = crate::config::load(&app);
    let port = cfg.settings.deck_port as u16;
    let current = runtime.hub.lock().unwrap().clone();
    match (cfg.settings.deck_enabled, current) {
        (false, Some(hub)) => stop_hub(&app, hub),
        (false, None) => *runtime.error.lock().unwrap() = None,
        (true, Some(hub)) if hub.port != port => {
            stop_hub(&app, hub);
            start_hub(&app, cfg).await;
        }
        (true, None) => start_hub(&app, cfg).await,
        (true, Some(_)) => {}
    }
    publish_status(&app);
}

pub fn shutdown(app: &AppHandle) {
    if let Some(hub) = hub(app) {
        stop_hub(app, hub);
    }
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DeviceStatus {
    id: String,
    name: String,
    paired_at: u64,
    connected: bool,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DeckStatus {
    running: bool,
    port: u16,
    address: Option<String>,
    error: Option<String>,
    devices: Vec<DeviceStatus>,
}

pub fn status(app: &AppHandle) -> DeckStatus {
    let cfg = crate::config::load(app);
    let hub = hub(app);
    let connected: HashSet<String> = hub
        .as_ref()
        .map(|h| {
            h.clients
                .lock()
                .unwrap()
                .values()
                .filter_map(|c| c.device.clone())
                .collect()
        })
        .unwrap_or_default();
    let error = app
        .try_state::<AppState>()
        .and_then(|s| s.deck.error.lock().unwrap().clone());
    DeckStatus {
        running: hub.is_some(),
        port: hub
            .as_ref()
            .map(|h| h.port)
            .unwrap_or(cfg.settings.deck_port as u16),
        address: hub
            .as_ref()
            .and_then(|h| crate::studio::lan_ipv4().map(|ip| format!("{ip}:{}", h.port))),
        error,
        devices: cfg
            .settings
            .deck_devices
            .iter()
            .map(|d| DeviceStatus {
                id: d.id.clone(),
                name: d.name.clone(),
                paired_at: d.paired_at,
                connected: connected.contains(&d.id),
            })
            .collect(),
    }
}

fn publish_status(app: &AppHandle) {
    let _ = app.emit("deck://status", status(app));
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PairTicket {
    url: String,
    expires_in_ms: u64,
}

pub fn pair_start(app: &AppHandle) -> Result<PairTicket, String> {
    let hub = hub(app).ok_or_else(|| Msg::DeckOff.now())?;
    let ip = crate::studio::lan_ipv4().ok_or_else(|| Msg::DeckNoNetwork.now())?;
    let token = hub.pairing.lock().unwrap().issue(Instant::now());
    Ok(PairTicket {
        url: format!("http://{ip}:{}/deck#t={token}", hub.port),
        expires_in_ms: pairing::TOKEN_TTL.as_millis() as u64,
    })
}

pub fn pair_answer(app: &AppHandle, request: &str, allow: bool) -> Result<(), String> {
    let hub = hub(app).ok_or_else(|| Msg::DeckOff.now())?;
    let pending = hub
        .pairing
        .lock()
        .unwrap()
        .take(request)
        .ok_or_else(|| Msg::DeckPairGone.now())?;
    let _ = app.emit("deck://pair-closed", json!({ "requestId": request }));
    if !allow {
        hub.send(pending.conn, &json!({ "type": "refused" }));
        return Ok(());
    }
    if !hub.clients.lock().unwrap().contains_key(&pending.conn) {
        return Err(Msg::DeckPairGone.now());
    }
    let id = pairing::new_device_id();
    let device_key = pairing::generate_device_key();
    let key_b64 = crypto::encode_b64(&device_key);
    let vault = pairing::vault_key(&id);
    crate::keys::set_key(&vault, &pairing::encode_vault_key(&device_key))?;
    let device = crate::config::DeckDevice {
        id: id.clone(),
        name: pending.name.clone(),
        paired_at: now_ms() as u64,
    };
    let saved = crate::commands::save_native_config(app, move |cfg| {
        cfg.settings.deck_devices.retain(|d| d.id != device.id);
        cfg.settings.deck_devices.push(device);
    });
    if let Err(e) = saved {
        let _ = crate::keys::clear_key(&vault);
        return Err(e);
    }
    hub.authenticate(pending.conn, &id);
    hub.send(
        pending.conn,
        &json!({ "type": "paired", "v": 2, "device": id, "key": key_b64, "name": pending.name }),
    );
    hub.send_initial(pending.conn);
    publish_status(app);
    Ok(())
}

pub fn remove_device(app: &AppHandle, id: &str) -> Result<(), String> {
    crate::keys::clear_key(&pairing::vault_key(id))?;
    let gone = id.to_string();
    crate::commands::save_native_config(app, move |cfg| {
        cfg.settings.deck_devices.retain(|d| d.id != gone);
    })?;
    if let Some(hub) = hub(app) {
        hub.revoke(id);
    }
    publish_status(app);
    Ok(())
}

/// Keeps the cached config current and follows the on/off switch and port.
pub fn config_saved(app: &AppHandle, cfg: &AppConfig) {
    let hub = hub(app);
    if let Some(hub) = &hub {
        hub.refresh_config(cfg.clone());
        hub.touch();
    }
    let running_port = hub.map(|h| h.port);
    let wanted_port = cfg
        .settings
        .deck_enabled
        .then_some(cfg.settings.deck_port as u16);
    if running_port != wanted_port {
        let app = app.clone();
        tauri::async_runtime::spawn(sync(app));
    }
}

/// Signing in or out changes which destinations are ready.
pub fn account_changed(app: &AppHandle) {
    if let Some(hub) = hub(app) {
        hub.refresh_config(hub.config());
        hub.touch();
    }
}

pub fn engine_changed(app: &AppHandle) {
    if let Some(hub) = hub(app) {
        hub.touch();
    }
}

pub fn viewers_changed(app: &AppHandle, sample: &Value) {
    let Some(hub) = hub(app) else {
        return;
    };
    if let Some(total) = sample.get("total").and_then(Value::as_u64) {
        hub.session.lock().unwrap().audience(total);
    }
    *hub.viewers.lock().unwrap() = Some(sample.clone());
    hub.touch();
}

pub fn moment_marked(app: &AppHandle, label: &str) {
    let Some(hub) = hub(app) else {
        return;
    };
    hub.observe_session();
    hub.session.lock().unwrap().mark(now_ms(), label);
    hub.touch();
}

pub(crate) fn chat_json(msg: &crate::chat::ChatMessage) -> Value {
    json!({
        "id": msg.id,
        "platform": msg.platform,
        "source": msg.source,
        "author": msg.author,
        "authorId": msg.author_id,
        "nativeId": msg.native_id,
        "color": msg.color,
        "text": msg.text,
        "ts": msg.ts,
        "highlight": msg.highlight,
        "system": msg.system,
    })
}

pub fn chat_messages(app: &AppHandle, batch: &[crate::chat::ChatMessage]) {
    let Some(hub) = hub(app) else { return };
    if hub.authed.load(Ordering::Relaxed) > 0 {
        hub.broadcast(&json!({"type":"chat-batch","messages":batch.iter().map(chat_json).collect::<Vec<_>>()}));
    }
}

pub fn reset_chat(app: &AppHandle) {
    if let Some(hub) = hub(app) {
        hub.broadcast(&json!({"type":"chat-history","messages":[]}));
    }
}

#[cfg(test)]
fn matches_delete(message: &Value, event: &Value) -> bool {
    let msg: crate::chat::ChatMessage = serde_json::from_value(message.clone()).unwrap();
    crate::overlay::delete_matches_message(&msg, event)
}

pub fn chat_deleted(app: &AppHandle, event: &Value) {
    let Some(hub) = hub(app) else {
        return;
    };

    if hub.authed.load(Ordering::Relaxed) > 0 {
        hub.broadcast(&json!({ "type": "chat-delete", "event": event }));
    }
}

pub fn notify_highlight_changed(app: &AppHandle) {
    if let Some(hub) = hub(app) {
        hub.touch();
    }
}

/// Engine events the phone announces with its own copy, so it never shows desktop-language text.
#[derive(serde::Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum DeckNotice {
    IngestRestarted,
}

fn notice_message(notice: DeckNotice) -> Value {
    json!({ "type": "notice", "notice": notice })
}

pub fn notice(app: &AppHandle, notice: DeckNotice) {
    let Some(hub) = hub(app) else {
        return;
    };
    if hub.authed.load(Ordering::Relaxed) > 0 {
        hub.broadcast(&notice_message(notice));
    }
}

pub fn alert(app: &AppHandle, alert: &crate::chat::Alert) {
    let Some(hub) = hub(app) else {
        return;
    };
    if hub.authed.load(Ordering::Relaxed) > 0 {
        hub.broadcast(&json!({ "type": "alert", "alert": {
            "kind": alert.kind,
            "platform": alert.platform,
            "user": alert.user,
            "amount": alert.amount,
            "currency": alert.currency,
            "tier": alert.tier,
        }}));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn engine_notices_reach_the_phone_as_a_closed_code() {
        assert_eq!(
            notice_message(DeckNotice::IngestRestarted),
            json!({ "type": "notice", "notice": "ingestRestarted" })
        );
    }

    #[test]
    fn moderation_matches_the_same_lines_as_the_overlay() {
        let msg = json!({ "platform": "p", "source": "s", "author": "Ana", "authorId": "42", "nativeId": "m1" });
        assert!(matches_delete(
            &msg,
            &json!({ "scope": "message", "platform": "p", "nativeId": "m1" })
        ));
        assert!(!matches_delete(
            &msg,
            &json!({ "scope": "message", "platform": "q", "nativeId": "m1" })
        ));
        assert!(matches_delete(
            &msg,
            &json!({ "scope": "user", "platform": "p", "source": "s", "author": "x", "authorId": "42" })
        ));
        assert!(!matches_delete(
            &msg,
            &json!({ "scope": "user", "platform": "p", "source": "s", "author": "Ana", "authorId": "7" })
        ));
        assert!(matches_delete(
            &msg,
            &json!({ "scope": "user", "platform": "p", "source": "s", "author": "Ana" })
        ));
        assert!(matches_delete(
            &msg,
            &json!({ "scope": "all", "platform": "p", "source": "s" })
        ));
        assert!(!matches_delete(
            &msg,
            &json!({ "scope": "all", "platform": "p", "source": "other" })
        ));
        assert!(!matches_delete(
            &json!({ "platform": "p" }),
            &json!({ "scope": "message", "platform": "p" })
        ));
    }

    #[test]
    fn the_desktop_csp_is_replaced_on_the_deck_page() {
        let html = r#"<head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="connect-src ipc:"><title>x</title></head>"#;
        let out = strip_csp_meta(html);
        assert!(!out.contains("Content-Security-Policy"));
        assert!(out.contains("<title>x</title>") && out.contains(r#"<meta charset="utf-8">"#));
    }

    #[test]
    fn client_messages_parse_by_type() {
        let pair_init: HandshakeMsg =
            serde_json::from_str(r#"{"type":"pair-init","pub":"AAAA"}"#).unwrap();
        assert!(matches!(pair_init, HandshakeMsg::PairInit { .. }));
        let hello_init: HandshakeMsg =
            serde_json::from_str(r#"{"type":"hello-init","v":2,"device":"d","pub":"AAAA"}"#)
                .unwrap();
        assert!(matches!(hello_init, HandshakeMsg::HelloInit { v: 2, .. }));
        let legacy: HandshakeMsg =
            serde_json::from_str(r#"{"type":"hello","device":"d","secret":"s"}"#).unwrap();
        assert!(matches!(legacy, HandshakeMsg::Hello {}));

        let pair: ClientMsg =
            serde_json::from_str(r#"{"type":"pair","token":"t","name":"n"}"#).unwrap();
        assert!(matches!(pair, ClientMsg::Pair { .. }));
        let auth: ClientMsg =
            serde_json::from_str(r#"{"type":"hello-auth","device":"d"}"#).unwrap();
        assert!(matches!(auth, ClientMsg::HelloAuth { .. }));
        let cmd: ClientMsg =
            serde_json::from_str(r#"{"type":"cmd","id":"1","action":"mark"}"#).unwrap();
        assert!(matches!(
            cmd,
            ClientMsg::Cmd {
                args: Value::Null,
                ..
            }
        ));
        assert!(serde_json::from_str::<ClientMsg>(r#"{"type":"admin"}"#).is_err());
    }
}
