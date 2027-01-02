//! Mesa serves the OBS studio page and relays WebRTC signaling; media flows directly between peers.
//! Keep the WebSocket protocol aligned with src/lib/mesa.ts and assets/studio.html.

use std::net::{IpAddr, Ipv4Addr, UdpSocket};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use axum::extract::ws::WebSocketUpgrade;
use axum::extract::State;
use axum::http::HeaderMap;
use axum::response::{Html, IntoResponse};
use axum::routing::get;
use axum::Router;
use serde::Serialize;
use tauri::async_runtime::JoinHandle;
use tokio::net::TcpListener;
use tokio::sync::{oneshot, watch};

use crate::relay::{self, Relay};

const STUDIO_HTML: &str = include_str!(concat!(env!("CARGO_MANIFEST_DIR"), "/assets/studio.html"));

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
    rooms: Arc<Relay>,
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
    relay::open(ws, ctx.rooms, ctx.shutdown)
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
        rooms: Arc::default(),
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
