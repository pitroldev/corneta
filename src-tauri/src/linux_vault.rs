//! Finds the desktop's Secret Service and prepares what the credential store expects from it.
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Mutex,
};
use std::time::{Duration, Instant};

use keyring::Error::NoStorageAccess;
use secret_service::{blocking::SecretService, EncryptionType, Error};
use zbus::blocking::{fdo::DBusProxy, Connection};
use zbus::fdo::StartServiceReply;

const SECRETS: &str = "org.freedesktop.secrets";
/// KWallet is the Secret Service while it runs, but D-Bus starts it only by its own names.
const KWALLET: [&str; 3] = [
    "org.kde.secretservicecompat",
    "org.kde.kwalletd6",
    "org.kde.kwalletd5",
];

/// The credential store opens its connection once and never tries again, so look for a vault first.
pub fn is_available() -> bool {
    static FOUND: AtomicBool = AtomicBool::new(false);
    if !FOUND.load(Ordering::Relaxed) && find().unwrap_or(false) {
        FOUND.store(true, Ordering::Relaxed);
    }
    FOUND.load(Ordering::Relaxed)
}

fn find() -> Result<bool, Box<dyn std::error::Error>> {
    let connection = Connection::session()?;
    let bus = DBusProxy::new(&connection)?;
    let is_running = || -> zbus::Result<bool> { Ok(bus.name_has_owner(SECRETS.try_into()?)?) };
    let activatable = bus.list_activatable_names()?;
    let can_start = |name: &str| activatable.iter().any(|known| known.as_str() == name);
    if is_running()? || can_start(SECRETS) {
        return Ok(true);
    }
    for name in KWALLET.into_iter().filter(|name| can_start(name)) {
        // Already running without that name means that its Secret Service is turned off.
        let reply = bus.start_service_by_name(name.try_into()?, 0);
        if !reply.is_ok_and(|reply| reply == StartServiceReply::Success as u32) {
            continue;
        }
        let deadline = Instant::now() + Duration::from_secs(2);
        while Instant::now() < deadline {
            if is_running()? {
                return Ok(true);
            }
            std::thread::sleep(Duration::from_millis(50));
        }
    }
    Ok(false)
}

/// Repeats a save after creating the default collection. A login with a password usually creates it,
/// but automatic logins and window managers leave none, and the credential store only opens it.
pub fn with_default_collection(save: impl Fn() -> keyring::Result<()>) -> keyring::Result<()> {
    let saved = save();
    if !saved.as_ref().is_err_and(lacks_collection) {
        return saved;
    }
    match create_default_collection() {
        Ok(()) => save(),
        Err(error) => {
            log::warn!("system vault: could not create the default collection: {error}");
            saved
        }
    }
}

fn lacks_collection(error: &keyring::Error) -> bool {
    matches!(error, NoStorageAccess(source) if matches!(source.downcast_ref(), Some(Error::NoResult)))
}

/// The desktop asks for the new vault's password while this waits.
fn create_default_collection() -> Result<(), Error> {
    static ONE_PROMPT: Mutex<()> = Mutex::new(());
    let _guard = ONE_PROMPT.lock().unwrap_or_else(|e| e.into_inner());
    // No credential crosses this connection.
    let service = SecretService::connect(EncryptionType::Plain)?;
    if matches!(service.get_default_collection(), Err(Error::NoResult)) {
        // KDE unlocks the wallet with this name at login. The other name is the one libsecret uses.
        let desktop = std::env::var("XDG_CURRENT_DESKTOP").unwrap_or_default();
        let label = if desktop.split(':').any(|name| name == "KDE") {
            "kdewallet"
        } else {
            "Default keyring"
        };
        service.create_collection(label, "default")?;
    }
    Ok(())
}
