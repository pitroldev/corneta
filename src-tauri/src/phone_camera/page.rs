//! The page that shows the phone's picture in OBS. Whoever opens it sees the camera, so it answers
//! only this computer, and only Corneta's own page may open the socket.

use std::io;
use std::net::Ipv4Addr;
use std::sync::Arc;
use std::time::{Duration, Instant};

use axum::extract::ws::WebSocketUpgrade;
use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Redirect, Response};
use axum::routing::get;
use axum::Router;
use tauri::AppHandle;
use tokio::net::TcpListener;
use tokio::sync::watch;

use crate::overlay::is_in_obs;
use crate::pages::{self, Build};
use crate::relay::{self, Relay};

pub const PATH: &str = "/camera";

const CSP: &str = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; \
    connect-src 'self' ws://127.0.0.1:* ws://localhost:*; base-uri 'none'; form-action 'none'";

/// The camera as OBS has it.
#[derive(Default, Clone)]
pub struct InObs {
    /// Pages connected right now.
    pages: usize,
    /// Put in OBS by Corneta and not opened there yet.
    added: Option<Instant>,
}

impl InObs {
    pub fn is_open(&self) -> bool {
        self.pages > 0
    }

    /// OBS may leave it closed for the reason in [`crate::overlay::added_to_obs`].
    pub fn is_asleep(&self, patience: Duration) -> bool {
        self.added.is_some_and(|at| at.elapsed() >= patience)
    }

    pub fn add(&mut self) {
        if !self.is_open() {
            self.added.get_or_insert_with(Instant::now);
        }
    }
}

#[derive(Clone)]
pub struct Server {
    pub relay: Arc<Relay>,
    pub in_obs: watch::Sender<InObs>,
    /// Tests run the server without an app.
    pub app: Option<AppHandle>,
}

#[derive(Clone)]
struct Ctx {
    server: Server,
    build: Option<Arc<Build>>,
    port: u16,
    stop: watch::Receiver<bool>,
}

impl Server {
    /// Returns the port and what runs until `stop` turns true.
    pub async fn open(
        self,
        port: u16,
        mut stop: watch::Receiver<bool>,
    ) -> io::Result<(u16, impl std::future::Future<Output = ()>)> {
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, port)).await?;
        let port = listener.local_addr()?.port();
        let ctx = Ctx {
            build: self.app.as_ref().map(|app| Arc::new(Build::new(app))),
            server: self,
            port,
            stop: stop.clone(),
        };
        let router = Router::new()
            .route(PATH, get(page))
            .route("/assets/{file}", get(asset))
            .route("/ws", get(socket))
            .with_state(ctx);
        let run = async move {
            let _ = axum::serve(listener, router)
                .with_graceful_shutdown(async move {
                    let _ = stop.wait_for(|stop| *stop).await;
                })
                .await;
        };
        Ok((port, run))
    }
}

async fn page(State(ctx): State<Ctx>) -> Response {
    if let Some(mut url) = pages::dev_url(ctx.server.app.as_ref()).cloned() {
        url.set_path("/phone-camera.html");
        url.set_query(Some(&format!("host=127.0.0.1:{}", ctx.port)));
        return Redirect::temporary(url.as_str()).into_response();
    }
    let build = ctx.build.as_ref();
    match build.and_then(|build| build.page("phone-camera.html")) {
        Some(html) => pages::html(html.into_response(), CSP),
        None => StatusCode::NOT_FOUND.into_response(),
    }
}

async fn asset(Path(file): Path<String>, State(ctx): State<Ctx>) -> Response {
    match ctx.build.as_ref().and_then(|build| build.asset(&file)) {
        Some(asset) => pages::keep_forever(asset.bytes.into_response(), &asset.mime_type),
        None => StatusCode::NOT_FOUND.into_response(),
    }
}

async fn socket(ws: WebSocketUpgrade, State(ctx): State<Ctx>, headers: HeaderMap) -> Response {
    let Ctx { server, port, .. } = ctx;
    if !pages::is_own(&headers, server.app.as_ref(), port) {
        return StatusCode::FORBIDDEN.into_response();
    }
    let open = is_in_obs(&headers).then(|| OpenInObs::count(server.in_obs));
    relay::bounded(ws).on_upgrade(move |socket| async move {
        relay::attend(socket, server.relay, ctx.stop).await;
        drop(open);
    })
}

/// Counts a page for as long as it stays connected.
struct OpenInObs(watch::Sender<InObs>);

impl OpenInObs {
    fn count(in_obs: watch::Sender<InObs>) -> Self {
        in_obs.send_modify(|now| {
            now.pages += 1;
            now.added = None;
        });
        Self(in_obs)
    }
}

impl Drop for OpenInObs {
    fn drop(&mut self) {
        self.0.send_modify(|now| now.pages -= 1);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{json, Value};
    use tungstenite::client::IntoClientRequest;
    use tungstenite::stream::MaybeTlsStream;
    use tungstenite::{Error, WebSocket};

    const OBS: &str = "Mozilla/5.0 Chrome/150.0.7871.287 OBS/33.0.3 Safari/537.36";
    const BROWSER: &str = "Mozilla/5.0 Chrome/150.0.0.0 Safari/537.36";

    type Page = WebSocket<MaybeTlsStream<std::net::TcpStream>>;

    /// Opens the socket the way a page of `origin` would, and joins the room.
    async fn open(port: u16, browser: &'static str, origin: String) -> Option<Page> {
        let connect = move || {
            let mut request = format!("ws://127.0.0.1:{port}/ws")
                .into_client_request()
                .unwrap();
            let headers = request.headers_mut();
            headers.insert("origin", origin.parse().unwrap());
            headers.insert("user-agent", browser.parse().unwrap());
            let (mut socket, _) = tungstenite::connect(request).ok()?;
            let join = json!({ "t": "join", "room": "camera", "peerId": "p", "role": "obs" });
            socket.send(join.to_string().into()).unwrap();
            Some(socket)
        };
        tokio::task::spawn_blocking(connect).await.unwrap()
    }

    fn hear(page: &mut Page) -> Value {
        let text = page.read().unwrap().into_text().unwrap();
        serde_json::from_str(&text).unwrap()
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn only_the_page_of_this_computer_sees_the_camera() {
        let (stop, stopped) = watch::channel(false);
        let (in_obs, mut seen) = watch::channel(InObs::default());
        let server = Server {
            relay: Arc::default(),
            in_obs,
            app: None,
        };
        let (port, run) = server.open(0, stopped).await.unwrap();
        let run = tokio::spawn(run);

        for origin in [
            "http://example.com".to_owned(),
            format!("http://192.168.0.12:{port}"),
            format!("http://127.0.0.1:{}", port ^ 1),
            "null".to_owned(),
        ] {
            assert!(open(port, OBS, origin.clone()).await.is_none(), "{origin}");
        }
        let own = format!("http://127.0.0.1:{port}");

        seen.borrow_and_update();
        let mut tab = open(port, BROWSER, own.clone()).await.unwrap();
        assert_eq!(hear(&mut tab)["t"], "welcome");
        assert!(!seen.has_changed().unwrap(), "a browser is not OBS");
        drop(tab);

        let mut page = open(port, OBS, own).await.unwrap();
        assert_eq!(hear(&mut page), json!({ "t": "welcome", "peers": [] }));
        assert!(seen.borrow_and_update().is_open());
        drop(page);
        seen.wait_for(|now| !now.is_open()).await.unwrap();

        stop.send_replace(true);
        run.await.unwrap();
        TcpListener::bind((Ipv4Addr::LOCALHOST, port))
            .await
            .expect("the port is free again");
    }

    /// The page only ends the picture at once when it can tell this from a crash.
    #[tokio::test(flavor = "multi_thread")]
    async fn a_camera_turned_off_says_goodbye_to_the_page() {
        let (stop, stopped) = watch::channel(false);
        let server = Server {
            relay: Arc::default(),
            in_obs: watch::channel(InObs::default()).0,
            app: None,
        };
        let (port, run) = server.open(0, stopped).await.unwrap();
        tokio::spawn(run);
        let own = format!("http://127.0.0.1:{port}");
        let mut page = open(port, OBS, own).await.unwrap();
        hear(&mut page);

        stop.send_replace(true);
        let ending = tokio::task::spawn_blocking(move || {
            assert!(page.read().unwrap().is_close());
            std::thread::sleep(Duration::from_millis(100));
            page.flush().unwrap();
            std::thread::sleep(Duration::from_millis(100));
            page.read().unwrap_err()
        });
        let ending = ending.await.unwrap();
        assert!(matches!(ending, Error::ConnectionClosed), "{ending}");
    }

    #[test]
    fn a_camera_added_to_obs_sleeps_until_obs_opens_it() {
        let (in_obs, now) = watch::channel(InObs::default());
        let asleep = || now.borrow().is_asleep(Duration::ZERO);
        assert!(!asleep(), "nobody added it");
        in_obs.send_modify(InObs::add);
        assert!(asleep());
        assert!(!now.borrow().is_asleep(Duration::from_secs(5)));
        let page = OpenInObs::count(in_obs.clone());
        assert!(!asleep());
        // Adding it to another scene while it is open changes nothing.
        in_obs.send_modify(InObs::add);
        assert!(!asleep());
        drop(page);
        assert!(!asleep());
    }
}
