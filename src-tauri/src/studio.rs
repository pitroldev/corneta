//! Mesa serves the OBS studio page and relays WebRTC signaling; media flows directly between peers.
//! Keep the WebSocket protocol aligned with src/lib/mesa.ts and assets/studio.html.

use std::collections::HashMap;
use std::net::{IpAddr, Ipv4Addr, UdpSocket};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::State;
use axum::http::HeaderMap;
use axum::response::{Html, IntoResponse};
use axum::routing::get;
use axum::Router;
use serde::Serialize;
use serde_json::{json, Value};
use tauri::async_runtime::JoinHandle;
use tokio::net::TcpListener;
use tokio::sync::{mpsc, oneshot, watch};

const STUDIO_HTML: &str = include_str!(concat!(env!("CARGO_MANIFEST_DIR"), "/assets/studio.html"));

/// Bound per-peer signaling queues so stalled readers cannot grow memory indefinitely.
const PEER_QUEUE: usize = 256;
const MAX_WS_MSG: usize = 64 * 1024;

/// Connection ownership tokens prevent stale disconnects from removing a reconnected peer.
static NEXT_TOKEN: AtomicU64 = AtomicU64::new(1);

struct Peer {
    role: String,
    name: String,
    tx: mpsc::Sender<String>,
    token: u64,
    /// A client-generated secret permits reclaiming a peer ID; never broadcast it to the room.
    secret: String,
}

#[derive(Default)]
struct Rooms {
    map: HashMap<String, HashMap<String, Peer>>,
}

type SharedRooms = Arc<Mutex<Rooms>>;

/// The page that Corneta puts in OBS.
#[derive(Default)]
struct ObsPage {
    added: Option<Instant>,
    opened: bool,
}

impl ObsPage {
    fn is_asleep(&self, patience: Duration) -> bool {
        !self.opened && self.added.is_some_and(|at| at.elapsed() >= patience)
    }
}

#[derive(Clone)]
struct Ctx {
    rooms: SharedRooms,
    obs_page: Arc<Mutex<ObsPage>>,
    /// Close existing connections as well as the accept loop.
    shutdown: watch::Receiver<bool>,
}

/// Guests see this page in OBS, so it follows the app's language like the overlays.
async fn studio_page(State(ctx): State<Ctx>, headers: HeaderMap) -> Html<String> {
    if crate::overlay::is_in_obs(&headers) {
        ctx.obs_page.lock().unwrap().opened = true;
    }
    let lang = format!("<html lang=\"{}\">", crate::i18n::locale().tag());
    Html(STUDIO_HTML.replacen("<html lang=\"en\">", &lang, 1))
}

async fn ws_handler(ws: WebSocketUpgrade, State(ctx): State<Ctx>) -> impl IntoResponse {
    ws.max_message_size(MAX_WS_MSG)
        .max_frame_size(MAX_WS_MSG)
        .on_upgrade(move |socket| handle_conn(socket, ctx))
}

async fn handle_conn(mut socket: WebSocket, ctx: Ctx) {
    let (tx, mut rx) = mpsc::channel::<String>(PEER_QUEUE);
    let token = NEXT_TOKEN.fetch_add(1, Ordering::Relaxed);
    let mut shutdown = ctx.shutdown.clone();
    let mut joined: Option<(String, String)> = None;

    loop {
        tokio::select! {
            _ = shutdown.changed() => {
                let _ = socket.send(Message::Close(None)).await;
                break;
            }
            outbound = rx.recv() => {
                match outbound {
                    Some(text) => {
                        if socket.send(Message::Text(text.into())).await.is_err() {
                            break;
                        }
                    }
                    None => break,
                }
            }
            inbound = socket.recv() => {
                match inbound {
                    Some(Ok(Message::Text(t))) => {
                        if let Ok(v) = serde_json::from_str::<Value>(t.as_str()) {
                            handle_msg(&ctx, &mut joined, &tx, token, v);
                        }
                    }
                    Some(Ok(Message::Close(_))) | None => break,
                    Some(Ok(_)) => {}
                    Some(Err(_)) => break,
                }
            }
        }
    }

    if let Some((room, peer_id)) = joined {
        on_leave(&ctx, &room, &peer_id, token);
    }
}

fn handle_msg(
    ctx: &Ctx,
    joined: &mut Option<(String, String)>,
    my_tx: &mpsc::Sender<String>,
    token: u64,
    v: Value,
) {
    let t = v.get("t").and_then(|x| x.as_str()).unwrap_or("");
    match t {
        "join" => {
            let room = v
                .get("room")
                .and_then(|x| x.as_str())
                .unwrap_or("")
                .to_string();
            let peer_id = v
                .get("peerId")
                .and_then(|x| x.as_str())
                .unwrap_or("")
                .to_string();
            let role = v
                .get("role")
                .and_then(|x| x.as_str())
                .unwrap_or("control")
                .to_string();
            let name = v
                .get("name")
                .and_then(|x| x.as_str())
                .unwrap_or("")
                .to_string();
            let secret = v
                .get("secret")
                .and_then(|x| x.as_str())
                .unwrap_or("")
                .to_string();
            if room.is_empty() || peer_id.is_empty() {
                return;
            }
            // Leave the old membership before locking rooms: on_leave acquires the same non-reentrant mutex.
            if let Some((old_room, old_peer)) = joined.take() {
                if (old_room.as_str(), old_peer.as_str()) != (room.as_str(), peer_id.as_str()) {
                    on_leave(ctx, &old_room, &old_peer, token);
                }
            }
            let mut rooms = ctx.rooms.lock().unwrap();
            let r = rooms.map.entry(room.clone()).or_default();
            // A public peer ID alone must not authorize replacing another member's signaling channel.
            if let Some(existing) = r.get(&peer_id) {
                if existing.secret != secret {
                    let _ =
                        my_tx.try_send(json!({ "t": "error", "code": "peer-taken" }).to_string());
                    return;
                }
            }
            let existing: Vec<Value> = r
                .iter()
                .map(|(id, p)| json!({ "peerId": id, "role": p.role, "name": p.name }))
                .collect();
            let _ = my_tx.try_send(json!({ "t": "welcome", "peers": existing }).to_string());
            let join_evt = json!({
                "t": "peer-join",
                "peer": { "peerId": peer_id, "role": role, "name": name }
            })
            .to_string();
            for (id, p) in r.iter() {
                if id != &peer_id {
                    let _ = p.tx.try_send(join_evt.clone());
                }
            }
            r.insert(
                peer_id.clone(),
                Peer {
                    role,
                    name,
                    tx: my_tx.clone(),
                    token,
                    secret,
                },
            );
            *joined = Some((room, peer_id));
        }
        "signal" => {
            let (room, from) = match joined.as_ref() {
                Some(x) => x.clone(),
                None => return,
            };
            let to = v.get("to").and_then(|x| x.as_str()).unwrap_or("");
            if to.is_empty() {
                return;
            }
            let data = v.get("data").cloned().unwrap_or(Value::Null);
            let rooms = ctx.rooms.lock().unwrap();
            if let Some(p) = rooms.map.get(&room).and_then(|r| r.get(to)) {
                let _ =
                    p.tx.try_send(json!({ "t": "signal", "from": from, "data": data }).to_string());
            }
        }
        "leave" => {
            if let Some((room, peer_id)) = joined.take() {
                on_leave(ctx, &room, &peer_id, token);
            }
        }
        "ping" => {
            let _ = my_tx.try_send(json!({ "t": "pong" }).to_string());
        }
        _ => {}
    }
}

/// Remove only the entry still owned by this connection token.
fn on_leave(ctx: &Ctx, room: &str, peer_id: &str, token: u64) {
    let mut rooms = ctx.rooms.lock().unwrap();
    if let Some(r) = rooms.map.get_mut(room) {
        if r.get(peer_id).map(|p| p.token) != Some(token) {
            return;
        }
        r.remove(peer_id);
        let evt = json!({ "t": "peer-leave", "peerId": peer_id }).to_string();
        for p in r.values() {
            let _ = p.tx.try_send(evt.clone());
        }
        if r.is_empty() {
            rooms.map.remove(room);
        }
    }
}

#[derive(Default)]
pub struct StudioServer {
    handle: Option<JoinHandle<()>>,
    shutdown: Option<oneshot::Sender<()>>, // Stop accepting new connections.
    disconnect: Option<watch::Sender<bool>>, // Close existing connections.
    obs_page: Arc<Mutex<ObsPage>>,
    pub port: u16,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct MesaServerInfo {
    pub port: u16,
    pub lan_ip: String,
}

fn current_lan_ip() -> String {
    lan_ipv4()
        .map(|ip| ip.to_string())
        .unwrap_or_else(|| "127.0.0.1".into())
}

pub async fn start(server: &Mutex<StudioServer>) -> Result<MesaServerInfo, String> {
    let obs_page = {
        let s = server.lock().unwrap();
        if s.handle.is_some() && s.port != 0 {
            return Ok(MesaServerInfo {
                port: s.port,
                lan_ip: current_lan_ip(),
            });
        }
        s.obs_page.clone()
    };

    // Bind an ephemeral LAN port; OBS connects over loopback and guests use the invitation address.
    let listener = TcpListener::bind((Ipv4Addr::UNSPECIFIED, 0))
        .await
        .map_err(|e| crate::i18n::Msg::MesaServerOpenFailed { e: &e.to_string() }.now())?;
    let bound = listener.local_addr().map_err(|e| e.to_string())?.port();

    let (sh_tx, sh_rx) = oneshot::channel::<()>();
    let (kick_tx, kick_rx) = watch::channel(false);
    let ctx = Ctx {
        rooms: Arc::new(Mutex::new(Rooms::default())),
        obs_page,
        shutdown: kick_rx,
    };
    let app = Router::new()
        .route("/studio", get(studio_page))
        .route("/ws", get(ws_handler))
        .with_state(ctx);

    let handle = tauri::async_runtime::spawn(async move {
        let _ = axum::serve(listener, app)
            .with_graceful_shutdown(async move {
                let _ = sh_rx.await;
            })
            .await;
    });

    let mut s = server.lock().unwrap();
    s.handle = Some(handle);
    s.shutdown = Some(sh_tx);
    s.disconnect = Some(kick_tx);
    s.port = bound;
    Ok(MesaServerInfo {
        port: bound,
        lan_ip: current_lan_ip(),
    })
}

pub fn stop(server: &Mutex<StudioServer>) {
    let mut s = server.lock().unwrap();
    if let Some(k) = s.disconnect.take() {
        let _ = k.send(true);
    }
    if let Some(tx) = s.shutdown.take() {
        let _ = tx.send(());
    }
    s.handle = None; // Dropping the handle detaches; graceful shutdown drains the task and releases the port.
    s.port = 0;
    *s.obs_page.lock().unwrap() = ObsPage::default();
}

/// OBS may leave it closed for the reason in [`crate::overlay::added_to_obs`].
pub fn added_to_obs(server: &Mutex<StudioServer>) {
    let server = server.lock().unwrap();
    let mut page = server.obs_page.lock().unwrap();
    page.added.get_or_insert_with(Instant::now);
}

pub fn removed_from_obs(server: &Mutex<StudioServer>) {
    let server = server.lock().unwrap();
    *server.obs_page.lock().unwrap() = ObsPage::default();
}

/// OBS has the page and only opens it after it starts again.
pub fn is_asleep_in_obs(server: &Mutex<StudioServer>) -> bool {
    let server = server.lock().unwrap();
    let page = server.obs_page.lock().unwrap();
    page.is_asleep(crate::overlay::TIME_TO_OPEN)
}

pub(crate) fn lan_ipv4() -> Option<Ipv4Addr> {
    let address = routed_ipv4();
    #[cfg(target_os = "linux")]
    let address = address.or_else(linux_interface_ipv4);
    address
}

/// UDP connect selects a route without sending a packet.
fn routed_ipv4() -> Option<Ipv4Addr> {
    let sock = UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0)).ok()?;
    sock.connect((Ipv4Addr::new(8, 8, 8, 8), 80)).ok()?;
    match sock.local_addr().ok()?.ip() {
        IpAddr::V4(v4) if !v4.is_loopback() => Some(v4),
        _ => None,
    }
}

#[cfg(target_os = "linux")]
fn linux_interface_ipv4() -> Option<Ipv4Addr> {
    use nix::ifaddrs::getifaddrs;
    use nix::net::if_::InterfaceFlags;

    let active = InterfaceFlags::IFF_UP | InterfaceFlags::IFF_RUNNING;
    let mut link_local = None;
    for interface in getifaddrs().ok()? {
        if !interface.flags.contains(active)
            || interface.flags.contains(InterfaceFlags::IFF_LOOPBACK)
        {
            continue;
        }
        let Some(ip) = interface
            .address
            .and_then(|address| address.as_sockaddr_in().map(|ipv4| ipv4.ip()))
        else {
            continue;
        };
        if ip.is_private() {
            return Some(ip);
        }
        if ip.is_link_local() {
            link_local.get_or_insert(ip);
        }
    }
    link_local
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::{header, HeaderValue};

    #[tokio::test]
    async fn a_mesa_added_to_obs_sleeps_until_obs_opens_its_page() {
        let server = Mutex::new(StudioServer::default());
        let page = server.lock().unwrap().obs_page.clone();
        let ctx = Ctx {
            rooms: Arc::default(),
            obs_page: page.clone(),
            shutdown: watch::channel(false).1,
        };
        let open = |browser| {
            let agent = (header::USER_AGENT, HeaderValue::from_static(browser));
            studio_page(State(ctx.clone()), HeaderMap::from_iter([agent]))
        };
        let asleep = || page.lock().unwrap().is_asleep(Duration::ZERO);
        assert!(!asleep(), "nobody added it");

        added_to_obs(&server);
        assert!(asleep());
        assert!(!is_asleep_in_obs(&server), "OBS had no time");
        // The streamer may look at the same page in a browser.
        let _ = open("Mozilla/5.0 Chrome/150.0.0.0 Safari/537.36").await;
        assert!(asleep());
        let _ = open("Mozilla/5.0 Chrome/150.0.7871.287 OBS/33.0.3 Safari/537.36").await;
        assert!(!asleep());
        // Changing who appears in it adds it again.
        added_to_obs(&server);
        assert!(!asleep());

        // By the next time OBS may have no Browser source left.
        removed_from_obs(&server);
        added_to_obs(&server);
        assert!(asleep());
        stop(&server);
        assert!(!asleep());
    }
}
