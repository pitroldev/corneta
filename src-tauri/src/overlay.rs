//! OBS overlays use a stable port and loopback-only binding to keep chat and donation data off the LAN.
//! Separate bounded broadcasts keep chat traffic from crowding out alerts.

use std::net::Ipv4Addr;
use std::sync::{Arc, LazyLock, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::{FromRequestParts, Path, State};
use axum::http::request::Parts;
use axum::http::{header, HeaderMap, HeaderValue, StatusCode, Uri};
use axum::response::{IntoResponse, Redirect, Response};
use axum::routing::get;
use axum::Router;
use serde::Serialize;
use serde_json::{json, Value};
use tauri::async_runtime::JoinHandle;
use tokio::net::TcpListener;
use tokio::sync::{broadcast, oneshot, watch};

use crate::chat::{Alert, ChatMessage};
use crate::config::Settings;
use crate::i18n::Locale;
use crate::overlay_code::{self, OverlayCode};
use crate::pages::{self, Build};

pub const CHAT_PATH: &str = "/chat";

const ALERT_BUF: usize = 64;
const CHAT_BUF: usize = 256;

/// Styles written in the OBS source may bring letters and pictures from the web.
const PAGE_CSP: &str = "default-src 'none'; script-src 'self'; \
    style-src 'self' 'unsafe-inline' https:; font-src 'self' https: data:; \
    img-src 'self' https: http: data: blob:; media-src 'self' https: data: blob:; \
    connect-src 'self' ws://127.0.0.1:* ws://localhost:*; frame-src 'self'; \
    base-uri 'none'; form-action 'none'";

/// Where the streamer's own code runs, away from the page that shows it. As on Streamlabs it may load
/// anything from the web, but nothing without encryption, which is how this computer's own servers and
/// the rest of the network answer. It has no origin, and not every browser knows who `'self'` is then,
/// so the files it needs from here go by their address. The code itself comes in a `data:` one.
fn frame_csp(port: u16) -> String {
    let [assets, media] = ["assets", "media"].map(|folder| {
        ["127.0.0.1", "localhost"]
            .map(|host| format!("http://{host}:{port}/{folder}/"))
            .join(" ")
    });
    format!(
        "default-src 'none'; sandbox allow-scripts; \
         script-src {assets} 'unsafe-inline' 'unsafe-eval' https: data: blob:; \
         style-src {assets} 'unsafe-inline' https:; font-src {assets} https: data:; \
         img-src {assets} {media} https: data: blob:; media-src {media} https: data: blob:; \
         connect-src https: wss: data: blob:; worker-src blob:; \
         base-uri 'none'; form-action 'none'"
    )
}

/// What the pages need from the settings.
#[derive(PartialEq)]
struct Style {
    locale: Locale,
    data: serde_json::Map<String, Value>,
    code: OverlayCode,
}

impl Style {
    fn of(settings: &Settings) -> Self {
        // Settings viewers' pages have no use for.
        const LEFT_OUT: [&str; 6] = [
            "overlayEnabled",
            "overlayPort",
            "overlayChatHidden",
            "overlaySavedLooks",
            "overlayMedia",
            // Goes to each page by itself.
            "overlayCode",
        ];
        let locale = crate::i18n::resolve(&settings.language);
        let mut data = serde_json::Map::new();
        if let Ok(Value::Object(all)) = serde_json::to_value(settings) {
            data.extend(all.into_iter().filter(|(key, _)| {
                key.starts_with("overlay") && !LEFT_OUT.contains(&key.as_str())
            }));
        }
        data.insert("lang".into(), locale.tag().into());
        Self {
            locale,
            data,
            code: settings.overlay_code.clone(),
        }
    }

    /// The pages tell this frame from the others by `event` or `type`, whichever they use.
    fn frame(&self, surface: &str) -> String {
        let mut data = self.data.clone();
        let code = overlay_code::for_page(&self.code, surface);
        data.insert("overlayCode".into(), json!(code));
        json!({ "event": "style", "type": "style", "data": data }).to_string()
    }
}

static STYLE: LazyLock<watch::Sender<Style>> =
    LazyLock::new(|| watch::channel(Style::of(&Settings::default())).0);

/// Open pages take new settings right away, so nobody reloads a source in the middle of a live.
pub fn publish_style(settings: &Settings) {
    let next = Style::of(settings);
    STYLE.send_if_modified(|current| {
        let changed = *current != next;
        *current = next;
        changed
    });
}

/// The settings as one page receives them.
struct StyleFeed {
    styles: Option<watch::Receiver<Style>>,
    surface: &'static str,
}

impl StyleFeed {
    fn now(&mut self) -> Option<Message> {
        let style = self.styles.as_mut()?;
        Some(text(style.borrow_and_update().frame(self.surface)))
    }

    async fn next(&mut self) -> Message {
        if let Some(style) = &mut self.styles {
            if style.changed().await.is_ok() {
                return text(style.borrow_and_update().frame(self.surface));
            }
        }
        std::future::pending().await
    }
}

fn text(json: String) -> Message {
    Message::Text(json.into())
}

#[derive(Clone, Copy, PartialEq)]
struct Page {
    surface: &'static str,
    /// It does not follow the settings: the address in OBS decides some of them, as Corneta used to
    /// write it, or the page itself is from before the looks existed.
    outdated: bool,
    in_obs: bool,
}

/// More than an OBS that has its browser running takes to open a new page.
pub(crate) const TIME_TO_OPEN: Duration = Duration::from_secs(5);

#[derive(Default)]
struct Pages {
    open: Vec<Page>,
    /// Put in OBS by Corneta and not opened there yet.
    added: Vec<(String, Instant)>,
}

impl Pages {
    fn surfaces(&self, wanted: impl Fn(&Page) -> bool) -> Vec<&'static str> {
        let pages = self.open.iter().filter(|page| wanted(page));
        let mut surfaces: Vec<_> = pages.map(|page| page.surface).collect();
        surfaces.sort_unstable();
        surfaces.dedup();
        surfaces
    }

    fn outdated(&self) -> Vec<&'static str> {
        self.surfaces(|page| page.outdated)
    }

    fn in_obs(&self) -> Vec<&'static str> {
        self.surfaces(|page| page.in_obs)
    }

    fn asleep(&self, patience: Duration) -> Vec<String> {
        let late = self.added.iter().filter(|(_, at)| at.elapsed() >= patience);
        late.map(|(surface, _)| surface.clone()).collect()
    }
}

/// Counts a page for as long as it stays connected.
struct OpenPage {
    pages: Arc<Mutex<Pages>>,
    page: Page,
}

impl OpenPage {
    fn count(pages: &Arc<Mutex<Pages>>, page: Page) -> Self {
        let mut all = pages.lock().unwrap();
        if page.in_obs {
            all.added.retain(|(surface, _)| surface != page.surface);
        }
        all.open.push(page);
        Self {
            pages: pages.clone(),
            page,
        }
    }
}

impl Drop for OpenPage {
    fn drop(&mut self) {
        let open = &mut self.pages.lock().unwrap().open;
        if let Some(at) = open.iter().position(|page| *page == self.page) {
            open.swap_remove(at);
        }
    }
}

/// Corneta put this overlay in OBS. On macOS, OBS starts its browser on the thread that asks for the
/// first Browser source, and a request through the WebSocket comes from the wrong one: no page opens
/// until OBS starts again with the source in its scenes.
pub fn added_to_obs(server: &Mutex<OverlayServer>, url: &str) {
    let server = server.lock().unwrap();
    let Some(path) = page_at(url, server.port) else {
        return;
    };
    let surface = path.trim_start_matches('/');
    let mut pages = server.pages.lock().unwrap();
    let opened = |page: &Page| page.in_obs && page.surface == surface;
    if !pages.open.iter().any(opened) && !pages.added.iter().any(|(added, _)| added == surface) {
        pages.added.push((surface.to_owned(), Instant::now()));
    }
}

#[derive(Serialize, Clone, Debug)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum HighlightEvent {
    Show {
        message: Box<ChatMessage>,
        #[serde(skip_serializing_if = "Option::is_none", rename = "durationMs")]
        duration_ms: Option<u32>,
    },
    Clear,
}

#[derive(Clone, Debug)]
struct ActiveHighlight {
    message: ChatMessage,
    since: Instant,
    duration_ms: Option<u32>,
}

#[derive(Default)]
pub struct OverlayServer {
    handle: Option<JoinHandle<()>>,
    shutdown: Option<oneshot::Sender<()>>, // Stop accepting new connections.
    disconnect: Option<watch::Sender<bool>>, // Close existing connections.
    alerts: Option<broadcast::Sender<String>>,
    chat: Option<broadcast::Sender<String>>,
    highlight_tx: Option<watch::Sender<Option<Arc<ActiveHighlight>>>>,
    active_highlight: Option<Arc<ActiveHighlight>>,
    pages: Arc<Mutex<Pages>>,
    pub port: u16,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct OverlayInfo {
    pub port: u16,
    pub url: String,
    pub chat_url: String,
    pub highlight_url: String,
    pub counter_url: String,
    /// Overlays whose page in OBS has to be updated to follow the settings.
    pub outdated: Vec<&'static str>,
    /// Overlays that OBS has and only opens after it starts again.
    pub asleep: Vec<String>,
    /// Overlays OBS has open right now.
    pub in_obs: Vec<&'static str>,
}

#[derive(Clone)]
struct Ctx {
    alerts: broadcast::Sender<String>,
    chat: broadcast::Sender<String>,
    highlight: watch::Receiver<Option<Arc<ActiveHighlight>>>,
    shutdown: watch::Receiver<bool>,
    /// Tests run the server without an app.
    app: Option<AppHandle>,
    build: Option<Arc<Build>>,
    pages: Arc<Mutex<Pages>>,
    port: u16,
}

const PAGE_LANG: &str = "<html lang=\"en\">";

/// OBS shows these pages to viewers, so they follow the app's language.
fn with_lang(page: &str, locale: Locale) -> String {
    page.replacen(PAGE_LANG, &format!("<html lang=\"{}\">", locale.tag()), 1)
}

/// Under `tauri dev` the frontend lives in its own server, and this one keeps only the sockets.
fn dev_url(ctx: &Ctx) -> Option<&tauri::Url> {
    if !tauri::is_dev() {
        return None;
    }
    ctx.app.as_ref()?.config().build.dev_url.as_ref()
}

async fn page(State(ctx): State<Ctx>, uri: Uri) -> Response {
    if let Some(mut url) = dev_url(&ctx).cloned() {
        url.set_path("/overlay.html");
        url.set_query(uri.query());
        url.query_pairs_mut()
            .append_pair("surface", uri.path().trim_start_matches('/'))
            .append_pair("host", &format!("127.0.0.1:{}", ctx.port));
        return Redirect::temporary(url.as_str()).into_response();
    }
    let Some(html) = ctx
        .build
        .as_ref()
        .and_then(|build| build.page("overlay.html"))
    else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let locale = STYLE.borrow().locale;
    pages::html(with_lang(&html, locale).into_response(), PAGE_CSP)
}

async fn frame(State(ctx): State<Ctx>) -> Response {
    let build = ctx.build.as_ref();
    match build.and_then(|build| build.page("overlay-frame.html")) {
        Some(html) => pages::html(html.into_response(), &frame_csp(ctx.port)),
        None => StatusCode::NOT_FOUND.into_response(),
    }
}

async fn asset(Path(file): Path<String>, State(ctx): State<Ctx>) -> Response {
    let Some(asset) = ctx.build.as_ref().and_then(|build| build.asset(&file)) else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let mut response = pages::keep_forever(asset.bytes.into_response(), &asset.mime_type);
    // The frame has no origin, so the browser reads its scripts and fonts as another site's.
    response.headers_mut().insert(
        header::ACCESS_CONTROL_ALLOW_ORIGIN,
        HeaderValue::from_static("*"),
    );
    response
}

/// A picture or sound of an alert; its name comes from its content.
async fn media(Path(file): Path<String>, State(ctx): State<Ctx>) -> Response {
    let dev_origin = dev_url(&ctx).map(|url| url.origin().ascii_serialization());
    let Some(app) = ctx.app else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let read =
        tauri::async_runtime::spawn_blocking(move || crate::overlay_media::read(&app, &file)).await;
    let Ok(Some((bytes, mime))) = read else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let mut response = pages::keep_forever(bytes.into_response(), mime);
    // Under `tauri dev` the page that reads the file comes from another server.
    if let Some(origin) = dev_origin.and_then(|origin| origin.parse().ok()) {
        response
            .headers_mut()
            .insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, origin);
    }
    response
}

/// Browsers name the page that opens a socket. Settings only go to Corneta's own, and other pages
/// keep getting the frames they always got.
fn is_own_page(ctx: &Ctx, headers: &HeaderMap) -> bool {
    let Some(origin) = headers
        .get(header::ORIGIN)
        .and_then(|value| value.to_str().ok())
    else {
        return false;
    };
    ["127.0.0.1", "localhost"]
        .iter()
        .any(|host| origin == format!("http://{host}:{}", ctx.port))
        || dev_url(ctx).is_some_and(|url| url.origin().ascii_serialization() == origin)
}

/// OBS adds its name to the browser of its sources.
pub(crate) fn is_in_obs(headers: &HeaderMap) -> bool {
    headers
        .get(header::USER_AGENT)
        .and_then(|value| value.to_str().ok())
        .is_some_and(|agent| agent.contains(" OBS/"))
}

/// A page opening a socket.
struct Visit {
    ctx: Ctx,
    own: bool,
    in_obs: bool,
    query: String,
}

impl FromRequestParts<Ctx> for Visit {
    type Rejection = std::convert::Infallible;

    async fn from_request_parts(parts: &mut Parts, ctx: &Ctx) -> Result<Self, Self::Rejection> {
        Ok(Self {
            own: is_own_page(ctx, &parts.headers),
            in_obs: is_in_obs(&parts.headers),
            query: parts.uri.query().unwrap_or_default().to_owned(),
            ctx: ctx.clone(),
        })
    }
}

impl Visit {
    /// The settings for this page and its place among the open ones.
    fn begin(&self, surface: &'static str) -> (StyleFeed, Option<OpenPage>) {
        let says = |mark: &str| self.query.split('&').any(|part| part == mark);
        let follows = self.own && says("style=1");
        let page = Page {
            surface,
            outdated: !follows || says("pinned=1"),
            in_obs: self.in_obs,
        };
        (
            StyleFeed {
                styles: follows.then(|| STYLE.subscribe()),
                surface,
            },
            self.own.then(|| OpenPage::count(&self.ctx.pages, page)),
        )
    }
}

async fn ws_alerts(ws: WebSocketUpgrade, visit: Visit) -> Response {
    ws.on_upgrade(|socket| async move {
        let (style, _open) = visit.begin("alerts");
        let Ctx {
            alerts, shutdown, ..
        } = visit.ctx;
        handle_conn(socket, style, alerts.subscribe(), shutdown, false).await;
    })
}

async fn ws_chat(ws: WebSocketUpgrade, visit: Visit) -> Response {
    ws.on_upgrade(|socket| async move {
        let (style, _open) = visit.begin("chat");
        let Ctx { chat, shutdown, .. } = visit.ctx;
        handle_conn(socket, style, chat.subscribe(), shutdown, true).await;
    })
}

async fn ws_highlight(ws: WebSocketUpgrade, visit: Visit) -> Response {
    ws.on_upgrade(|socket| async move {
        let (style, _open) = visit.begin("highlight");
        let Ctx {
            highlight,
            shutdown,
            ..
        } = visit.ctx;
        handle_highlight_conn(socket, style, highlight, shutdown).await;
    })
}

async fn ws_counter(ws: WebSocketUpgrade, visit: Visit) -> Response {
    ws.on_upgrade(|socket| async move {
        let (style, _open) = visit.begin("counter");
        handle_counter_conn(socket, style, crate::counters::screen(), visit.ctx.shutdown).await;
    })
}

/// Sends what is on screen now and then every change; a slow page skips to the newest one.
async fn handle_counter_conn(
    mut socket: WebSocket,
    mut style: StyleFeed,
    mut rx: watch::Receiver<String>,
    mut shutdown: watch::Receiver<bool>,
) {
    if let Some(frame) = style.now() {
        if socket.send(frame).await.is_err() {
            return;
        }
    }
    rx.mark_changed();
    loop {
        tokio::select! {
            frame = style.next() => {
                if socket.send(frame).await.is_err() {
                    break;
                }
            }
            _ = shutdown.changed() => {
                // The page keeps its numbers when a connection just drops, and browsers may report
                // this goodbye as a drop too.
                let empty = crate::counters::EMPTY_SCREEN;
                let _ = socket.send(Message::Text(empty.into())).await;
                let _ = socket.send(Message::Close(None)).await;
                break;
            }
            changed = rx.changed() => {
                if changed.is_err() {
                    break;
                }
                let latest = rx.borrow_and_update().clone();
                if socket.send(Message::Text(latest.into())).await.is_err() {
                    break;
                }
            }
            inbound = socket.recv() => {
                match inbound {
                    Some(Ok(Message::Close(_))) | None | Some(Err(_)) => break,
                    _ => {}
                }
            }
        }
    }
}

async fn handle_highlight_conn(
    mut socket: WebSocket,
    mut style: StyleFeed,
    mut rx: watch::Receiver<Option<Arc<ActiveHighlight>>>,
    mut shutdown: watch::Receiver<bool>,
) {
    if let Some(frame) = style.now() {
        if socket.send(frame).await.is_err() {
            return;
        }
    }
    // Late subscribers receive the active highlight immediately so OBS scene reloads stay in sync.
    let initial = rx.borrow_and_update().as_ref().and_then(|h| h.payload());
    if let Some(text) = initial {
        if socket.send(Message::Text(text.into())).await.is_err() {
            return;
        }
    }
    let clear_json = serde_json::to_string(&HighlightEvent::Clear).unwrap_or_default();
    loop {
        tokio::select! {
            frame = style.next() => {
                if socket.send(frame).await.is_err() {
                    break;
                }
            }
            _ = shutdown.changed() => {
                let _ = socket.send(Message::Close(None)).await;
                break;
            }
            changed = rx.changed() => {
                if changed.is_err() {
                    break;
                }
                let next = rx.borrow_and_update().as_ref().and_then(|h|h.payload()).unwrap_or_else(|| clear_json.clone());
                if socket.send(Message::Text(next.into())).await.is_err() {
                    break;
                }
            }
            inbound = socket.recv() => {
                match inbound {
                    Some(Ok(Message::Close(_))) | None | Some(Err(_)) => break,
                    _ => {}
                }
            }
        }
    }
}

async fn handle_conn(
    mut socket: WebSocket,
    mut style: StyleFeed,
    mut rx: broadcast::Receiver<String>,
    mut shutdown: watch::Receiver<bool>,
    chat: bool,
) {
    // The look comes before the lines, which would otherwise be drawn twice.
    if let Some(frame) = style.now() {
        if socket.send(frame).await.is_err() {
            return;
        }
    }
    if chat {
        let lines = crate::chat::overlay_snapshot(&mut rx);
        let snapshot = serde_json::json!({"event":"snapshot","data":lines});
        if socket
            .send(Message::Text(snapshot.to_string().into()))
            .await
            .is_err()
        {
            return;
        }
    }
    loop {
        tokio::select! {
            frame = style.next() => {
                if socket.send(frame).await.is_err() {
                    break;
                }
            }
            _ = shutdown.changed() => {
                let _ = socket.send(Message::Close(None)).await;
                break;
            }
            ev = rx.recv() => {
                match ev {
                    Ok(text) => {
                        if socket.send(Message::Text(text.into())).await.is_err() {
                            break;
                        }
                    }
                    // Missing a delete must invalidate the browser's entire view.
                    Err(broadcast::error::RecvError::Lagged(_)) if chat => break,
                    Err(broadcast::error::RecvError::Lagged(_)) => continue,
                    Err(broadcast::error::RecvError::Closed) => break,
                }
            }
            inbound = socket.recv() => {
                match inbound {
                    Some(Ok(Message::Close(_))) | None | Some(Err(_)) => break,
                    _ => {}
                }
            }
        }
    }
}

pub fn push(server: &Mutex<OverlayServer>, alert: &Alert) {
    push_json(
        server,
        |s| s.alerts.clone(),
        || serde_json::to_string(alert),
    );
}

pub fn push_chat(server: &Mutex<OverlayServer>, msg: &ChatMessage) {
    push_json(server, |s| s.chat.clone(), || serde_json::to_string(msg));
}

/// Deletions and pins for the chat overlay, tagged so the page tells them from messages.
pub fn push_chat_event(server: &Mutex<OverlayServer>, event: &str, body: &serde_json::Value) {
    push_json(
        server,
        |s| s.chat.clone(),
        || serde_json::to_string(&serde_json::json!({ "event": event, "data": body })),
    );
}

pub fn show_highlight(
    server: &Mutex<OverlayServer>,
    message: ChatMessage,
    duration_ms: Option<u32>,
) -> ChatMessage {
    let active = Arc::new(ActiveHighlight {
        message: message.clone(),
        since: Instant::now(),
        duration_ms: duration_ms.filter(|ms| *ms > 0),
    });
    let mut s = server.lock().unwrap();
    s.active_highlight = Some(active.clone());
    if let Some(tx) = &s.highlight_tx {
        tx.send_replace(Some(active));
    }
    message
}

impl ActiveHighlight {
    fn remaining(&self) -> Option<u32> {
        self.duration_ms.map(|ms| {
            ms.saturating_sub(self.since.elapsed().as_millis().min(u32::MAX as u128) as u32)
        })
    }
    fn payload(&self) -> Option<String> {
        let duration_ms = self.remaining();
        if duration_ms == Some(0) {
            return None;
        }
        serde_json::to_string(&HighlightEvent::Show {
            message: Box::new(self.message.clone()),
            duration_ms,
        })
        .ok()
    }
}

pub fn expire_highlight(app: &tauri::AppHandle, duration_ms: Option<u32>) {
    let Some(ms) = duration_ms.filter(|v| *v > 0) else {
        return;
    };
    let Some(active) = app
        .state::<crate::AppState>()
        .overlay
        .lock()
        .unwrap()
        .active_highlight
        .as_ref()
        .map(Arc::downgrade)
    else {
        return;
    };
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_millis(ms.into())).await;
        let state = app.state::<crate::AppState>();
        {
            let mut server = state.overlay.lock().unwrap();
            if !server
                .active_highlight
                .as_ref()
                .is_some_and(|h| active.ptr_eq(&Arc::downgrade(h)) && h.remaining() == Some(0))
            {
                return;
            }
            server.active_highlight = None;
            if let Some(tx) = &server.highlight_tx {
                tx.send_replace(None);
            }
        }
        let _ = app.emit("overlay://highlight", Option::<ChatMessage>::None);
        crate::deck::notify_highlight_changed(&app);
    });
}

pub fn clear_highlight(server: &Mutex<OverlayServer>) -> bool {
    let mut s = server.lock().unwrap();
    let had = s.active_highlight.take().is_some();
    if let Some(tx) = &s.highlight_tx {
        tx.send_replace(None);
    }
    had
}

pub fn active_highlight(server: &Mutex<OverlayServer>) -> Option<ChatMessage> {
    server
        .lock()
        .unwrap()
        .active_highlight
        .as_ref()
        .filter(|h| h.remaining() != Some(0))
        .map(|h| h.message.clone())
}

/// Clears the highlighted message if a moderation/delete event targets its message, author, or channel.
pub fn clear_highlight_on_delete(server: &Mutex<OverlayServer>, event: &serde_json::Value) -> bool {
    let mut s = server.lock().unwrap();
    let Some(active) = &s.active_highlight else {
        return false;
    };
    if !delete_matches_message(&active.message, event) {
        return false;
    }
    s.active_highlight = None;
    if let Some(tx) = &s.highlight_tx {
        tx.send_replace(None);
    }
    true
}

pub(crate) fn delete_matches_message(msg: &ChatMessage, event: &serde_json::Value) -> bool {
    let scope = event.get("scope").and_then(|v| v.as_str()).unwrap_or("");
    let platform = event.get("platform").and_then(|v| v.as_str()).unwrap_or("");
    if event
        .get("source")
        .and_then(|s| s.as_str())
        .is_some_and(|s| s != msg.source)
        || (!platform.is_empty() && msg.platform != platform)
    {
        return false;
    }
    match scope {
        "message" => {
            let native_id = event.get("nativeId").and_then(|v| v.as_str()).unwrap_or("");
            !native_id.is_empty()
                && (msg.native_id.as_deref() == Some(native_id) || msg.id == native_id)
        }
        "user" => {
            let author_id = event.get("authorId").and_then(|v| v.as_str());
            if let (Some(ev_id), Some(msg_id)) = (author_id, msg.author_id.as_deref()) {
                if !ev_id.is_empty() {
                    return ev_id == msg_id;
                }
            }
            let author = event.get("author").and_then(|v| v.as_str()).unwrap_or("");
            !author.is_empty() && msg.author.eq_ignore_ascii_case(author)
        }
        "all" => {
            let source = event.get("source").and_then(|v| v.as_str()).unwrap_or("");
            source.is_empty() || msg.source == source
        }
        _ => false,
    }
}

/// Serialize outside the server lock so active producers do not block each other.
fn push_json(
    server: &Mutex<OverlayServer>,
    pick: impl FnOnce(&OverlayServer) -> Option<broadcast::Sender<String>>,
    to_json: impl FnOnce() -> Result<String, serde_json::Error>,
) {
    let tx = match pick(&server.lock().unwrap()) {
        Some(tx) => tx,
        None => return,
    };
    // Avoid serializing high-volume chat when no page is listening.
    if tx.receiver_count() == 0 {
        return;
    }
    if let Ok(json) = to_json() {
        let _ = tx.send(json);
    }
}

fn overlay_url(port: u16) -> String {
    format!("http://127.0.0.1:{port}/alerts")
}
fn chat_url(port: u16) -> String {
    format!("http://127.0.0.1:{port}{CHAT_PATH}")
}
fn highlight_url(port: u16) -> String {
    format!("http://127.0.0.1:{port}/highlight")
}
fn counter_url(port: u16) -> String {
    format!("http://127.0.0.1:{port}/counter")
}
/// The page of the overlay server on `port` that an address opens, however old the address is.
/// Other programs also show local pages in OBS, some at the same paths.
pub fn page_at(url: &str, port: u16) -> Option<String> {
    let url = tauri::Url::parse(url).ok()?;
    let ours = matches!(url.host_str(), Some("127.0.0.1" | "localhost"))
        && url.port_or_known_default() == Some(port)
        && matches!(
            url.path(),
            "/alerts" | CHAT_PATH | "/highlight" | "/counter"
        );
    ours.then(|| url.path().to_owned())
}
fn info_for(port: u16) -> OverlayInfo {
    OverlayInfo {
        port,
        url: overlay_url(port),
        chat_url: chat_url(port),
        highlight_url: highlight_url(port),
        counter_url: counter_url(port),
        outdated: Vec::new(),
        asleep: Vec::new(),
        in_obs: Vec::new(),
    }
}

#[derive(Debug)]
enum StartStage {
    Bind,
    LocalAddress,
}

pub struct StartError {
    stage: StartStage,
    port: u16,
    source: std::io::Error,
}

impl std::fmt::Debug for StartError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        std::fmt::Display::fmt(self, f)
    }
}

impl std::fmt::Display for StartError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        let code = match self.stage {
            StartStage::Bind => "bind_failed",
            StartStage::LocalAddress => "local_address_failed",
        };
        write!(
            f,
            "{code}: port={} kind={:?} os_code={:?}",
            self.port,
            self.source.kind(),
            self.source.raw_os_error()
        )
    }
}

impl StartError {
    pub fn message(&self, locale: crate::i18n::Locale) -> String {
        match self.stage {
            StartStage::Bind => crate::i18n::Msg::OverlayPortOpenFailed {
                port: self.port,
                e: &self.source.to_string(),
            }
            .text(locale),
            StartStage::LocalAddress => self.source.to_string(),
        }
    }
}

pub async fn start(
    server: &Mutex<OverlayServer>,
    app: Option<&AppHandle>,
    port: u16,
) -> Result<OverlayInfo, StartError> {
    if let Some(running) = info(server) {
        return Ok(running);
    }

    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, port))
        .await
        .map_err(|source| StartError {
            stage: StartStage::Bind,
            port,
            source,
        })?;
    let bound = listener
        .local_addr()
        .map_err(|source| StartError {
            stage: StartStage::LocalAddress,
            port,
            source,
        })?
        .port();

    let (sh_tx, sh_rx) = oneshot::channel::<()>();
    let (kick_tx, kick_rx) = watch::channel(false);
    let (alert_tx, _alert_rx) = broadcast::channel::<String>(ALERT_BUF);
    let (chat_tx, _chat_rx) = broadcast::channel::<String>(CHAT_BUF);
    let (initial_hl, pages) = {
        let s = server.lock().unwrap();
        (s.active_highlight.clone(), s.pages.clone())
    };
    let (hl_tx, hl_rx) = watch::channel(initial_hl);
    let ctx = Ctx {
        alerts: alert_tx.clone(),
        chat: chat_tx.clone(),
        highlight: hl_rx,
        shutdown: kick_rx,
        app: app.cloned(),
        build: app.map(|app| Arc::new(Build::new(app))),
        pages,
        port: bound,
    };
    let router = Router::new()
        .route("/alerts", get(page))
        .route("/alerts-ws", get(ws_alerts))
        .route(CHAT_PATH, get(page))
        .route("/chat-ws", get(ws_chat))
        .route("/highlight", get(page))
        .route("/highlight-ws", get(ws_highlight))
        .route("/ws/highlight", get(ws_highlight))
        .route("/counter", get(page))
        .route("/counter-ws", get(ws_counter))
        .route("/overlay-frame.html", get(frame))
        .route("/assets/{file}", get(asset))
        .route("/media/{file}", get(media))
        .with_state(ctx);

    let handle = tauri::async_runtime::spawn(async move {
        let _ = axum::serve(listener, router)
            .with_graceful_shutdown(async move {
                let _ = sh_rx.await;
            })
            .await;
    });

    let mut s = server.lock().unwrap();
    s.handle = Some(handle);
    s.shutdown = Some(sh_tx);
    s.disconnect = Some(kick_tx);
    s.alerts = Some(alert_tx);
    s.chat = Some(chat_tx);
    hl_tx.send_replace(s.active_highlight.clone());
    s.highlight_tx = Some(hl_tx);
    s.port = bound;
    Ok(info_for(bound))
}

pub fn stop(server: &Mutex<OverlayServer>) {
    let mut s = server.lock().unwrap();
    s.alerts = None;
    s.chat = None;
    s.highlight_tx = None;
    if let Some(k) = s.disconnect.take() {
        let _ = k.send(true); // Close existing connections.
    }
    if let Some(tx) = s.shutdown.take() {
        let _ = tx.send(());
    }
    s.handle = None; // Dropping the handle detaches; graceful shutdown drains the task and releases the port.
    s.port = 0;
}

pub fn info(server: &Mutex<OverlayServer>) -> Option<OverlayInfo> {
    let s = server.lock().unwrap();
    let pages = s.pages.lock().unwrap();
    (s.handle.is_some() && s.port != 0).then(|| OverlayInfo {
        outdated: pages.outdated(),
        asleep: pages.asleep(TIME_TO_OPEN),
        in_obs: pages.in_obs(),
        ..info_for(s.port)
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use tungstenite::client::IntoClientRequest;

    type Socket = tungstenite::WebSocket<tungstenite::stream::MaybeTlsStream<std::net::TcpStream>>;

    /// Opens a socket the way a page of `origin` would and returns its first frame.
    async fn open(port: u16, path: &'static str, origin: String) -> (Socket, Value) {
        open_in(
            "Mozilla/5.0 Chrome/150.0.0.0 Safari/537.36",
            port,
            path,
            origin,
        )
        .await
    }

    async fn open_in(
        browser: &'static str,
        port: u16,
        path: &'static str,
        origin: String,
    ) -> (Socket, Value) {
        tokio::task::spawn_blocking(move || {
            let mut request = format!("ws://127.0.0.1:{port}/{path}")
                .into_client_request()
                .unwrap();
            let headers = request.headers_mut();
            headers.insert("origin", origin.parse().unwrap());
            headers.insert("user-agent", browser.parse().unwrap());
            let (mut socket, _) = tungstenite::connect(request).unwrap();
            let first = next(&mut socket);
            (socket, first)
        })
        .await
        .unwrap()
    }

    fn next(socket: &mut Socket) -> Value {
        serde_json::from_str(&socket.read().unwrap().into_text().unwrap()).unwrap()
    }

    #[test]
    fn the_overlay_page_takes_the_app_language() {
        let page = include_str!(concat!(env!("CARGO_MANIFEST_DIR"), "/../overlay.html"));
        assert_eq!(page.matches(PAGE_LANG).count(), 1);
        assert!(with_lang(page, Locale::PtBr).contains("<html lang=\"pt-BR\">"));
        assert!(with_lang(page, Locale::Es).contains("<html lang=\"es\">"));
        assert!(with_lang(page, Locale::En).contains(PAGE_LANG));
    }

    #[test]
    fn code_of_the_streamer_only_gets_files_from_this_computer() {
        let csp = frame_csp(7393);
        assert!(csp.contains("sandbox allow-scripts;"));
        for directive in csp.split(';') {
            let mut words = directive.split_whitespace();
            let name = words.next().unwrap();
            let here: Vec<_> = words.filter(|word| word.starts_with("http:")).collect();
            let files = here.iter().all(|address| {
                address.contains(":7393/")
                    && (address.ends_with("/assets/") || address.ends_with("/media/"))
            });
            assert!(files, "{directive}");
            assert!(name != "connect-src" || here.is_empty(), "{directive}");
            assert!(!directive.contains("'self'"), "{directive}");
            // `addressOf` in `src/overlay/frame/scripts.ts`.
            assert!(
                name != "script-src" || directive.contains(" data: "),
                "{directive}"
            );
        }
    }

    #[test]
    fn the_app_may_show_an_overlay_page() {
        let config: Value = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        let csp = config["app"]["security"]["csp"].as_str().unwrap();
        assert!(csp.contains("frame-src http://127.0.0.1:*;"));
    }

    #[test]
    fn a_page_gets_the_overlay_settings_and_nothing_else() {
        let settings = Settings {
            language: "es".into(),
            obs_password: "private-fixture".into(),
            youtube_api_key: "private-fixture".into(),
            overlay_look: [("accent".to_owned(), json!("#ff4fa3"))].into(),
            overlay_code: serde_json::from_value(json!({ "chat": { "css": "private-fixture" } }))
                .unwrap(),
            overlay_saved_looks: vec![crate::overlay_look::SavedLook {
                id: "look_1".into(),
                name: "private-fixture".into(),
                look: Default::default(),
                surfaces: Default::default(),
            }],
            ..Settings::default()
        };
        let style = Style::of(&settings);
        assert_eq!(style.locale, Locale::Es);
        let frame = style.frame("counter");
        assert!(!frame.contains("private-fixture"));
        let frame: Value = serde_json::from_str(&frame).unwrap();
        assert_eq!(frame["event"], "style");
        assert_eq!(frame["type"], "style");
        let data = frame["data"].as_object().unwrap();
        assert_eq!(data["lang"], "es");
        assert_eq!(data["overlayLook"]["accent"], "#ff4fa3");
        assert_eq!(data["overlayChatSize"], 22);
        assert!(data
            .keys()
            .all(|key| key == "lang" || key.starts_with("overlay")));
        for hidden in ["overlayPort", "overlaySavedLooks", "overlayMedia"] {
            assert!(!data.contains_key(hidden), "{hidden}");
        }
        assert_eq!(data["overlayCode"], json!({}));
        let chat: Value = serde_json::from_str(&style.frame("chat")).unwrap();
        assert_eq!(
            chat["data"]["overlayCode"]["chat"]["css"],
            "private-fixture"
        );
    }

    #[tokio::test]
    async fn settings_go_only_to_corneta_pages_that_ask_for_them() {
        let server = Mutex::new(OverlayServer::default());
        let port = start(&server, None, 0).await.unwrap().port;
        let own = format!("http://127.0.0.1:{port}");

        let (mut chat, first) = open(port, "chat-ws?style=1", own).await;
        assert_eq!(first["event"], "style");
        assert!(first["data"]["overlayChatSize"].is_number());
        let second = tokio::task::spawn_blocking(move || next(&mut chat));
        assert_eq!(second.await.unwrap()["event"], "snapshot");

        for origin in ["https://example.invalid", "null"] {
            let (_page, first) = open(port, "chat-ws?style=1", origin.into()).await;
            assert_eq!(first["event"], "snapshot", "{origin} got the settings");
        }
        assert!(info(&server).unwrap().outdated.is_empty());
        stop(&server);
    }

    #[tokio::test]
    async fn pages_that_ignore_the_settings_are_reported_while_they_are_open() {
        let server = Mutex::new(OverlayServer::default());
        let port = start(&server, None, 0).await.unwrap().port;
        let own = || format!("http://localhost:{port}");

        // A page from before the looks would not know the settings, so it does not get them.
        let (old, first) = open(port, "chat-ws", own()).await;
        assert_eq!(first["event"], "snapshot");
        let (pinned, first) = open(port, "counter-ws?style=1&pinned=1", own()).await;
        assert_eq!(first["event"], "style");
        let (again, _) = open(port, "counter-ws?style=1&pinned=1", own()).await;
        assert_eq!(info(&server).unwrap().outdated, ["chat", "counter"]);

        drop((old, pinned, again));
        let gone = tokio::time::timeout(Duration::from_secs(5), async {
            while !info(&server).unwrap().outdated.is_empty() {
                tokio::time::sleep(Duration::from_millis(10)).await;
            }
        });
        assert!(gone.await.is_ok(), "a closed page still counted");
        stop(&server);
    }

    #[tokio::test]
    async fn an_overlay_added_to_obs_sleeps_until_obs_opens_its_page() {
        const OBS: &str = "Mozilla/5.0 Chrome/150.0.7871.287 OBS/33.0.3 Safari/537.36";
        let server = Mutex::new(OverlayServer::default());
        let port = start(&server, None, 0).await.unwrap().port;
        let own = || format!("http://127.0.0.1:{port}");
        let asleep = || {
            let pages = server.lock().unwrap().pages.clone();
            let pages = pages.lock().unwrap();
            pages.asleep(Duration::ZERO)
        };

        for page in [counter_url(port), chat_url(port), chat_url(port)] {
            added_to_obs(&server, &page);
        }
        added_to_obs(&server, "http://127.0.0.1:1/highlight");
        assert_eq!(asleep(), ["counter", "chat"]);
        assert!(info(&server).unwrap().asleep.is_empty(), "OBS had no time");

        // The streamer may look at the same page in a browser.
        let _tab = open(port, "chat-ws?style=1", own()).await;
        assert_eq!(asleep(), ["counter", "chat"]);
        assert!(info(&server).unwrap().in_obs.is_empty());
        let page = open_in(OBS, port, "chat-ws?style=1", own()).await;
        assert_eq!(asleep(), ["counter"]);
        assert_eq!(info(&server).unwrap().in_obs, ["chat"]);
        // Added again while OBS has it open, or closed with OBS after that.
        added_to_obs(&server, &chat_url(port));
        drop(page);
        assert_eq!(asleep(), ["counter"]);
        stop(&server);
    }

    #[tokio::test]
    async fn without_a_build_the_pages_are_missing_instead_of_wrong() {
        let server = Mutex::new(OverlayServer::default());
        let port = start(&server, None, 0).await.unwrap().port;
        for path in ["chat", "assets/index.html", "media/x.gif", "config.json"] {
            let status = tokio::task::spawn_blocking(move || {
                use std::io::{Read, Write};
                let mut stream = std::net::TcpStream::connect(("127.0.0.1", port)).unwrap();
                write!(
                    stream,
                    "GET /{path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n"
                )
                .unwrap();
                let mut answer = String::new();
                stream.read_to_string(&mut answer).unwrap();
                answer
            })
            .await
            .unwrap();
            assert!(status.starts_with("HTTP/1.1 404"), "{path}: {status}");
        }
        stop(&server);
    }

    #[test]
    fn a_moderated_snapshot_skips_the_lagged_stream_and_keeps_new_events() {
        let (tx, mut rx) = broadcast::channel(CHAT_BUF);
        tx.send("removed".to_owned()).unwrap();
        tx.send("delete".to_owned()).unwrap();
        for i in 0..=CHAT_BUF {
            tx.send(i.to_string()).unwrap();
        }
        assert!(matches!(
            rx.try_recv(),
            Err(broadcast::error::TryRecvError::Lagged(_))
        ));
        assert!(crate::chat::overlay_snapshot(&mut rx).len() <= 40);
        tx.send("new".to_owned()).unwrap();
        assert_eq!(rx.try_recv().unwrap(), "new");
    }

    #[test]
    fn highlight_lifecycle_and_moderation_clear() {
        let server = Mutex::new(OverlayServer::default());
        let msg = ChatMessage {
            id: "m-1".into(),
            platform: "twitch".into(),
            source: "canal".into(),
            author: "MariArt".into(),
            author_id: Some("u-42".into()),
            native_id: Some("tw-99".into()),
            color: Some("#ffb323".into()),
            text: "Great stream!".into(),
            fragments: vec![],
            badges: vec![],
            ts: 1000,
            ..Default::default()
        };

        show_highlight(&server, msg.clone(), Some(15_000));
        assert_eq!(active_highlight(&server).unwrap().id, "m-1");

        // Unrelated platform or author must not clear the active highlight.
        assert!(!clear_highlight_on_delete(
            &server,
            &serde_json::json!({ "scope": "user", "platform": "youtube", "authorId": "u-42", "author": "MariArt" }),
        ));
        assert!(!clear_highlight_on_delete(
            &server,
            &serde_json::json!({ "scope": "message", "platform": "twitch", "nativeId": "tw-other" }),
        ));
        assert!(active_highlight(&server).is_some());

        // Matching user ban clears immediately.
        assert!(clear_highlight_on_delete(
            &server,
            &serde_json::json!({ "scope": "user", "platform": "twitch", "authorId": "u-42", "author": "mariart" }),
        ));
        assert!(active_highlight(&server).is_none());

        // Matching single-message delete clears too.
        show_highlight(&server, msg, None);
        assert!(clear_highlight_on_delete(
            &server,
            &serde_json::json!({ "scope": "message", "platform": "twitch", "nativeId": "tw-99" }),
        ));
        assert!(active_highlight(&server).is_none());
    }

    #[test]
    fn startup_diagnostics_never_format_localized_or_private_error_text() {
        for stage in [StartStage::Bind, StartStage::LocalAddress] {
            let error = StartError {
                stage,
                port: 1234,
                source: std::io::Error::new(
                    std::io::ErrorKind::AddrInUse,
                    "falha privada https://example.invalid/private-fixture",
                ),
            };
            let diagnostic = error.to_string();
            assert_eq!(format!("{error:?}"), diagnostic);
            assert!(diagnostic.contains("port=1234 kind=AddrInUse os_code=None"));
            assert!(!diagnostic.contains("privada"));
            assert!(!diagnostic.contains("private-fixture"));
            for locale in Locale::ALL {
                let message = error.message(locale);
                assert!(message.contains("private-fixture"));
                assert_ne!(message, diagnostic);
            }
        }
    }

    #[tokio::test]
    async fn turning_the_overlays_off_takes_the_counters_off_the_stream() {
        let server = Mutex::new(OverlayServer::default());
        let port = start(&server, None, 0).await.unwrap().port;
        let page = tokio::task::spawn_blocking(move || {
            let url = format!("ws://127.0.0.1:{port}/counter-ws");
            let (mut page, _) = tungstenite::connect(url).unwrap();
            let first = page.read().unwrap();
            (page, first)
        });
        let (mut page, first) = page.await.unwrap();
        assert!(first.is_text());
        stop(&server);
        let last = tokio::task::spawn_blocking(move || page.read().unwrap());
        assert_eq!(
            last.await.unwrap().into_text().unwrap(),
            crate::counters::EMPTY_SCREEN
        );
    }

    #[tokio::test]
    async fn occupied_port_preserves_the_localized_ipc_error() {
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
        let port = listener.local_addr().unwrap().port();
        let server = Mutex::new(OverlayServer::default());
        let error = start(&server, None, port)
            .await
            .err()
            .expect("an occupied port must fail");
        assert!(matches!(error.stage, StartStage::Bind));
        assert!(error.to_string().starts_with("bind_failed:"));
        assert!(error
            .message(Locale::PtBr)
            .starts_with("não consegui abrir o overlay"));
        assert!(error
            .message(Locale::En)
            .starts_with("couldn't open the overlay"));
        assert!(error
            .message(Locale::Es)
            .starts_with("no pude abrir el overlay"));
        assert!(info(&server).is_none());
    }
}

#[test]
fn late_highlight_subscriptions_do_not_restart_the_clock() {
    let mut active = ActiveHighlight {
        message: ChatMessage::default(),
        since: Instant::now() - Duration::from_secs(3),
        duration_ms: Some(5000),
    };
    assert!(active.remaining().unwrap() <= 2000);
    active.duration_ms = Some(1000);
    assert!(active.payload().is_none());
    active.duration_ms = None;
    assert!(active.payload().is_some());
}
