//! The phone as a wireless camera. It reads a QR, calls this computer over the local network, and its
//! picture goes straight to a Browser source in OBS, without passing through the internet.

mod endpoint;
mod link;
mod page;

use std::net::Ipv4Addr;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::Serialize;
use tauri::async_runtime::{spawn, spawn_blocking, JoinHandle};
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::watch;

use self::endpoint::{Endpoint, Phone};
use self::link::Link;
use self::page::InObs;
use crate::config::AppConfig;
use crate::i18n::Msg;
use crate::relay::Relay;
use crate::AppState;

/// Where the phone and the pages in OBS meet.
const ROOM: &str = "camera";
/// Phones keep their link and OBS keeps its address, so these never change. From 7393 to 7396 are the
/// overlays, the Deck and the sign-in of two platforms.
const LAN_PORT: u16 = 7397;
const PAGE_PORT: u16 = 7398;
const VAULT_KEY: &str = "phone_camera";

#[derive(Default)]
pub struct PhoneCamera {
    lifecycle: tokio::sync::Mutex<()>,
    running: Mutex<Option<Running>>,
    error: Mutex<Option<String>>,
}

struct Running {
    link: Link,
    phone: watch::Receiver<Option<Phone>>,
    in_obs: watch::Sender<InObs>,
    stop: watch::Sender<bool>,
    servers: Vec<JoinHandle<()>>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CameraStatus {
    running: bool,
    error: Option<String>,
    phone: Option<Phone>,
    /// What OBS and other programs open to show the camera.
    url: String,
    pub in_obs: bool,
    /// OBS has the camera and only opens it after it starts again.
    asleep: bool,
}

fn camera(app: &AppHandle) -> &PhoneCamera {
    &app.state::<AppState>().inner().phone_camera
}

pub fn obs_url() -> String {
    format!("http://127.0.0.1:{PAGE_PORT}{}", page::PATH)
}

pub fn status(app: &AppHandle) -> CameraStatus {
    let camera = camera(app);
    let running = camera.running.lock().unwrap();
    let in_obs = running.as_ref().map(|running| running.in_obs.borrow());
    let patience = crate::overlay::TIME_TO_OPEN;
    CameraStatus {
        running: running.is_some(),
        error: camera.error.lock().unwrap().clone(),
        phone: running
            .as_ref()
            .and_then(|running| running.phone.borrow().clone()),
        url: obs_url(),
        in_obs: in_obs.as_ref().is_some_and(|now| now.is_open()),
        asleep: in_obs.is_some_and(|now| now.is_asleep(patience)),
    }
}

fn publish_status(app: &AppHandle) {
    let _ = app.emit("camera://status", status(app));
}

/// Starts or stops the camera to match the settings.
pub async fn sync(app: AppHandle) {
    let camera = camera(&app);
    let _turn = camera.lifecycle.lock().await;
    let wanted = crate::config::load(&app).settings.phone_camera_enabled;
    let is_running = camera.running.lock().unwrap().is_some();
    if wanted && !is_running {
        match spawn_blocking(saved_link).await {
            Ok(Ok(link)) => start(&app, link).await,
            Ok(Err(error)) => *camera.error.lock().unwrap() = Some(error),
            Err(_) => {}
        }
    } else if !wanted {
        stop(camera).await;
        *camera.error.lock().unwrap() = None;
    }
    publish_status(&app);
}

pub fn config_saved(app: &AppHandle, cfg: &AppConfig) {
    let camera = camera(app);
    if cfg.settings.phone_camera_enabled != camera.running.lock().unwrap().is_some() {
        spawn(sync(app.clone()));
    }
}

/// The address in the QR, in the language of the app.
pub fn link(app: &AppHandle) -> Result<String, String> {
    let camera = camera(app);
    let running = camera.running.lock().unwrap();
    let Some(running) = running.as_ref() else {
        return Err(Msg::PhoneCameraOff.now());
    };
    let addresses = lan_addresses();
    if addresses.is_empty() {
        return Err(Msg::DeckNoNetwork.now());
    }
    let locale = crate::i18n::locale();
    Ok(running.link.url(locale, &addresses, LAN_PORT))
}

/// Nobody gets in with the old one anymore, including the phone that is connected.
pub async fn replace_link(app: AppHandle) -> Result<(), String> {
    let camera = camera(&app);
    let _turn = camera.lifecycle.lock().await;
    let link = spawn_blocking(new_link)
        .await
        .map_err(|error| error.to_string())??;
    if stop(camera).await {
        start(&app, link).await;
    }
    publish_status(&app);
    Ok(())
}

pub fn added_to_obs(app: &AppHandle) {
    let camera = camera(app);
    if let Some(running) = camera.running.lock().unwrap().as_ref() {
        running.in_obs.send_modify(InObs::add);
    }
}

fn saved_link() -> Result<Link, String> {
    let stored = crate::keys::read_key(VAULT_KEY)?;
    match stored.as_deref().and_then(Link::from_vault) {
        Some(link) => Ok(link),
        None => new_link(),
    }
}

/// Without a vault the link works until Corneta closes, and then the phone has to read another one.
fn new_link() -> Result<Link, String> {
    let link = Link::new()?;
    if let Err(error) = crate::keys::set_key(VAULT_KEY, &link.to_vault()) {
        log::warn!("phone camera: the link was not saved: {error}");
    }
    Ok(link)
}

async fn start(app: &AppHandle, link: Link) {
    let camera = camera(app);
    let opened = open(app, link).await;
    let error = match opened {
        Ok(running) => {
            *camera.running.lock().unwrap() = Some(running);
            None
        }
        Err(error) => {
            log::warn!("phone camera: {error}");
            Some(error)
        }
    };
    *camera.error.lock().unwrap() = error;
}

async fn open(app: &AppHandle, link: Link) -> Result<Running, String> {
    let busy = |port| {
        move |error: std::io::Error| {
            let e = &error.to_string();
            Msg::PhoneCameraPortBusy { port, e }.now()
        }
    };
    let relay = Arc::<Relay>::default();
    let (stop, stopped) = watch::channel(false);
    let (phone_tx, phone) = watch::channel(None);
    let (in_obs, in_obs_rx) = watch::channel(InObs::default());
    let everywhere = (Ipv4Addr::UNSPECIFIED, LAN_PORT);
    let endpoint = Endpoint::open(everywhere, link.clone(), relay.clone(), phone_tx)
        .await
        .map_err(busy(LAN_PORT))?;
    let server = page::Server {
        relay,
        in_obs: in_obs.clone(),
        app: Some(app.clone()),
    };
    let (_, serve) = server
        .open(PAGE_PORT, stopped.clone())
        .await
        .map_err(busy(PAGE_PORT))?;
    spawn(report(app.clone(), phone.clone(), in_obs_rx.clone()));
    spawn(reopen_in_obs(app.clone(), phone.clone(), in_obs_rx));
    Ok(Running {
        link,
        phone,
        in_obs,
        stop,
        servers: vec![spawn(endpoint.run(stopped)), spawn(serve)],
    })
}

/// Waits for the ports to be free, and says whether the camera was on.
async fn stop(camera: &PhoneCamera) -> bool {
    let Some(running) = camera.running.lock().unwrap().take() else {
        return false;
    };
    running.stop.send_replace(true);
    for server in running.servers {
        let _ = tokio::time::timeout(Duration::from_secs(2), server).await;
    }
    true
}

async fn report(
    app: AppHandle,
    mut phone: watch::Receiver<Option<Phone>>,
    mut in_obs: watch::Receiver<InObs>,
) {
    loop {
        let changed = tokio::select! {
            changed = phone.changed() => changed,
            changed = in_obs.changed() => changed,
        };
        if changed.is_err() {
            return;
        }
        publish_status(&app);
    }
}

/// An OBS that opened before Corneta got no answer from the page, and it does not try again by itself.
async fn reopen_in_obs(
    app: AppHandle,
    mut phone: watch::Receiver<Option<Phone>>,
    in_obs: watch::Receiver<InObs>,
) {
    loop {
        tokio::time::sleep(Duration::from_secs(3)).await;
        if !in_obs.borrow().is_open() {
            let app = app.clone();
            let _ = spawn_blocking(move || reload_in_obs(&app)).await;
        }
        let gone = phone.wait_for(Option::is_none).await.is_err();
        if gone || phone.wait_for(Option::is_some).await.is_err() {
            return;
        }
    }
}

/// Most of the time OBS is closed or does not have the camera, and there is nothing to say.
pub fn reload_in_obs(app: &AppHandle) {
    let configured = crate::config::load(app).settings.obs_password;
    let (port, password) = crate::obs_env::connection(&configured);
    let host = crate::commands::OBS_WS_HOST;
    if let Err(error) = crate::obs::reload_browser_sources(host, port, &password, &obs_url()) {
        log::debug!("phone camera: {error}");
    }
}

/// The addresses a phone in the same house may find this computer at, the most likely one first.
fn lan_addresses() -> Vec<Ipv4Addr> {
    let networks = sysinfo::Networks::new_with_refreshed_list();
    let all = networks
        .values()
        .flat_map(|network| network.ip_networks())
        .filter_map(|network| match network.addr {
            std::net::IpAddr::V4(address) => Some(address),
            std::net::IpAddr::V6(_) => None,
        });
    likely_first(crate::studio::lan_ipv4(), all)
}

/// A VPN may own the way out to the internet, and virtual machines have networks of their own, mostly
/// in the ranges that home routers do not use.
fn likely_first(routed: Option<Ipv4Addr>, all: impl Iterator<Item = Ipv4Addr>) -> Vec<Ipv4Addr> {
    let mut others: Vec<_> = all
        .filter(|address| address.is_private() && Some(*address) != routed)
        .collect();
    others.sort_by_key(|address| match address.octets()[0] {
        192 => (0, *address),
        10 => (1, *address),
        _ => (2, *address),
    });
    others.dedup();
    let mut addresses: Vec<_> = routed.into_iter().chain(others).collect();
    addresses.truncate(link::MAX_ADDRESSES);
    addresses
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_code_has_the_addresses_a_phone_is_likely_to_reach() {
        let parse = |list: &[&str]| -> Vec<Ipv4Addr> {
            list.iter()
                .map(|address| address.parse().unwrap())
                .collect()
        };
        let all = parse(&[
            "127.0.0.1",
            "169.254.10.2",
            "172.29.64.1",
            "10.8.0.2",
            "192.168.0.12",
            "192.168.0.12",
            "8.8.8.8",
        ]);
        let from = |routed: Option<&str>| {
            let routed = routed.map(|address| address.parse().unwrap());
            likely_first(routed, all.iter().copied())
        };
        assert_eq!(
            from(Some("192.168.0.12")),
            parse(&["192.168.0.12", "10.8.0.2", "172.29.64.1"])
        );
        // A VPN is the way out to the internet.
        assert_eq!(
            from(Some("10.8.0.2")),
            parse(&["10.8.0.2", "192.168.0.12", "172.29.64.1"])
        );
        assert_eq!(
            from(None),
            parse(&["192.168.0.12", "10.8.0.2", "172.29.64.1"])
        );
    }
}
