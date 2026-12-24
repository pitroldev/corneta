//! Credentials belong in the OS vault, never in config.json.
use std::collections::{HashMap, HashSet};
use std::sync::{Mutex, OnceLock};

use keyring::Entry;

#[cfg(not(any(corneta_contributor, corneta_store)))]
const SERVICE: &str = "br.com.pitroldev.corneta";
#[cfg(all(corneta_store, not(corneta_contributor)))]
const SERVICE: &str = "br.com.pitroldev.corneta.store";
#[cfg(corneta_contributor)]
const SERVICE: &str = "br.com.pitroldev.corneta.contributor";

fn entry(target_id: &str) -> keyring::Result<Entry> {
    #[cfg(target_os = "linux")]
    if !crate::linux_vault::is_available() {
        return Err(keyring::Error::NoDefaultStore);
    }
    Entry::new(SERVICE, target_id)
}

pub fn set_key(target_id: &str, key: &str) -> Result<(), String> {
    let save = || entry(target_id)?.set_password(key);
    #[cfg(target_os = "linux")]
    let saved = crate::linux_vault::with_default_collection(save);
    #[cfg(not(target_os = "linux"))]
    let saved = save();
    saved.map_err(|error| save_failure(&error))?;
    invalidate_presence(target_id);
    seen_present()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .insert(target_id.to_owned());
    Ok(())
}

fn save_failure(error: &keyring::Error) -> String {
    use keyring::Error::{NoDefaultStore, NoStorageAccess, PlatformFailure};
    // The other kinds can carry the credential itself.
    if matches!(error, NoStorageAccess(_) | PlatformFailure(_)) {
        log::warn!("system vault: {error}");
    }
    if matches!(error, NoDefaultStore) {
        crate::i18n::Msg::VaultUnavailable.now()
    } else {
        crate::i18n::Msg::VaultSaveFailed.now()
    }
}

pub fn get_key(target_id: &str) -> Option<String> {
    entry(target_id).ok()?.get_password().ok()
}

/// Recovery journals must distinguish a missing entry from an unavailable vault.
pub(crate) fn read_key(target_id: &str) -> Result<Option<String>, String> {
    #[cfg(target_os = "macos")]
    if user_keychain_locked() {
        return Err(crate::i18n::Msg::VaultReadFailed.now());
    }
    read_key_with(|| entry(target_id)?.get_password())
}

#[cfg(target_os = "macos")]
fn user_keychain_locked() -> bool {
    unsafe extern "C" {
        fn corneta_user_keychain_locked() -> libc::c_int;
    }
    // SAFETY: the bridge reads the user Keychain status without taking any Rust pointers.
    unsafe { corneta_user_keychain_locked() != 0 }
}

fn read_key_with(read: impl FnOnce() -> keyring::Result<String>) -> Result<Option<String>, String> {
    match read() {
        Ok(value) => Ok(Some(value)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(_) => Err(crate::i18n::Msg::VaultReadFailed.now()),
    }
}

pub fn clear_key(target_id: &str) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    if user_keychain_locked() {
        return Err(crate::i18n::Msg::VaultDeleteAccessDenied.now());
    }
    clear_key_with(
        || entry(target_id)?.delete_credential(),
        || {
            invalidate_presence(target_id);
            forget_present(target_id)
        },
    )
}

fn clear_key_with(
    delete: impl FnOnce() -> keyring::Result<()>,
    forget: impl FnOnce(),
) -> Result<(), String> {
    match delete() {
        Ok(()) | Err(keyring::Error::NoEntry) => {
            // Forget presence only after confirmed deletion or absence.
            forget();
            Ok(())
        }
        Err(keyring::Error::NoStorageAccess(_)) => {
            Err(crate::i18n::Msg::VaultDeleteAccessDenied.now())
        }
        // Provider errors can contain credential data.
        Err(_) => Err(crate::i18n::Msg::VaultDeleteFailed.now()),
    }
}

/// Attempt every slot; the OS vault cannot delete a credential set transactionally.
pub(crate) fn clear_keys(target_ids: &[&str]) -> Result<(), String> {
    clear_keys_with(target_ids, clear_key)
}

fn clear_keys_with(
    target_ids: &[&str],
    mut delete: impl FnMut(&str) -> Result<(), String>,
) -> Result<(), String> {
    let mut failed = 0;
    for id in target_ids {
        if delete(id).is_err() {
            failed += 1;
        }
    }
    if failed == 0 {
        Ok(())
    } else {
        Err(crate::i18n::Msg::VaultDeleteIncomplete {
            failed,
            total: target_ids.len(),
        }
        .now())
    }
}

#[derive(Default)]
struct Presence {
    revision: u64,
    entries: HashMap<String, (bool, std::time::Instant)>,
}
static PRESENCE: std::sync::LazyLock<std::sync::RwLock<Presence>> =
    std::sync::LazyLock::new(Default::default);

fn invalidate_presence(id: &str) {
    let mut cache = PRESENCE.write().unwrap();
    cache.revision = cache.revision.wrapping_add(1);
    cache.entries.remove(id);
}

pub fn has_key(target_id: &str) -> bool {
    presence_with(target_id, || read_key(target_id).map(|v| v.is_some()))
}

fn presence_with(id: &str, read: impl FnOnce() -> Result<bool, String>) -> bool {
    let revision = {
        let cache = PRESENCE.read().unwrap();
        if let Some((value, at)) = cache.entries.get(id) {
            if at.elapsed().as_secs() < 15 {
                return *value;
            }
        }
        cache.revision
    };
    // Expire presence to notice out-of-process deletion. Never retain credential values or I/O errors.
    let Ok(value) = read() else { return false };
    let mut cache = PRESENCE.write().unwrap();
    if revision == cache.revision {
        if cache.entries.len() >= 1024 {
            cache.entries.clear();
        }
        cache
            .entries
            .insert(id.to_owned(), (value, std::time::Instant::now()));
    }
    value
}

// Track presence only in memory; configuration must not become credential truth.
static SEEN_PRESENT: OnceLock<Mutex<HashSet<String>>> = OnceLock::new();

fn seen_present() -> &'static Mutex<HashSet<String>> {
    SEEN_PRESENT.get_or_init(|| Mutex::new(HashSet::new()))
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub(crate) struct SecretPresence {
    pub present: bool,
    pub vanished: bool,
}

pub(crate) fn observe_presence(id: &str) -> SecretPresence {
    let present = read_key(id).ok().map(|value| value.is_some());
    let mut seen = seen_present().lock().unwrap_or_else(|e| e.into_inner());
    record_presence(&mut seen, id, present)
}

fn record_presence(seen: &mut HashSet<String>, id: &str, present: Option<bool>) -> SecretPresence {
    match present {
        Some(true) => {
            seen.insert(id.to_owned());
            SecretPresence {
                present: true,
                vanished: false,
            }
        }
        Some(false) => SecretPresence {
            present: false,
            vanished: seen.remove(id),
        },
        // A locked or unavailable vault cannot confirm that a previously saved key disappeared.
        None => SecretPresence {
            present: seen.contains(id),
            vanished: false,
        },
    }
}

fn forget_present(target_id: &str) {
    seen_present()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .remove(target_id);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(all(target_os = "linux", corneta_contributor))]
    #[test]
    #[ignore = "uses a disposable D-Bus session and Secret Service collection"]
    fn contributor_secret_service_round_trip() {
        const FIXTURE: &str = "CORNETA_TEST_LINUX_VAULT_SLOT";
        let home = std::env::home_dir().unwrap().canonicalize().unwrap();
        let bus = home.join("bus");
        assert!(home
            .file_name()
            .unwrap()
            .to_string_lossy()
            .starts_with("corneta-linux-vault."));
        assert!(std::env::var("DBUS_SESSION_BUS_ADDRESS")
            .unwrap()
            .starts_with(&format!("unix:path={},", bus.display())));

        if let Ok(slot) = std::env::var(FIXTURE) {
            let slot = format!("ci-linux-{}", uuid::Uuid::parse_str(&slot).unwrap());
            tokio::runtime::Builder::new_current_thread()
                .build()
                .unwrap()
                .block_on(async {
                    assert_eq!(read_key(&slot).unwrap().as_deref(), Some("synthetic value"));
                    set_key(&slot, "replacement fixture").unwrap();
                });
            return;
        }

        let id = uuid::Uuid::new_v4();
        let slot = format!("ci-linux-{id}");
        assert_eq!(read_key(&slot).unwrap(), None);
        set_key(&slot, "synthetic value").unwrap();
        let child = std::process::Command::new(std::env::current_exe().unwrap())
            .args([
                "--ignored",
                "--exact",
                "keys::tests::contributor_secret_service_round_trip",
            ])
            .env(FIXTURE, id.to_string())
            .status();
        let replaced = read_key(&slot);
        clear_key(&slot).unwrap();
        assert!(child.unwrap().success());
        assert_eq!(replaced.unwrap().as_deref(), Some("replacement fixture"));
        assert_eq!(read_key(&slot).unwrap(), None);
    }

    #[cfg(all(target_os = "macos", corneta_contributor))]
    #[test]
    #[ignore = "uses the login Keychain of a disposable hosted macOS user"]
    fn contributor_keychain_round_trip() {
        assert_eq!(
            std::env::var("RUNNER_ENVIRONMENT").as_deref(),
            Ok("github-hosted"),
            "Run this check only on a disposable hosted runner."
        );
        // A hosted runner cannot answer a Keychain prompt, including in the restarted process.
        let _interaction =
            security_framework::os::macos::keychain::SecKeychain::disable_user_interaction()
                .unwrap();
        const FIXTURE: &str = "CORNETA_TEST_KEYCHAIN_UUID";
        if let Ok(value) = std::env::var(FIXTURE) {
            let slot = format!("ci-keychain-{}", uuid::Uuid::parse_str(&value).unwrap());
            assert_eq!(
                read_key(&slot).unwrap().as_deref(),
                Some("first synthetic value")
            );
            set_key(&slot, "replacement fixture").unwrap();
            return;
        }

        let id = uuid::Uuid::new_v4();
        let slot = format!("ci-keychain-{id}");
        assert_eq!(read_key(&slot).unwrap(), None);
        set_key(&slot, "first synthetic value").unwrap();
        let child = std::process::Command::new(std::env::current_exe().unwrap())
            .args([
                "--ignored",
                "--exact",
                "keys::tests::contributor_keychain_round_trip",
            ])
            .env(FIXTURE, id.to_string())
            .status();
        println!("Reading the credential after the second process exited.");
        let replaced = read_key(&slot);
        if let Some(path) = std::env::var_os("CORNETA_TEST_KEYCHAIN_PATH") {
            check_locked_keychain(std::path::Path::new(&path), &slot);
        }
        clear_key(&slot).unwrap();
        assert!(
            child.unwrap().success(),
            "The second process could not use the saved credential."
        );
        assert_eq!(replaced.unwrap().as_deref(), Some("replacement fixture"));
        assert_eq!(read_key(&slot).unwrap(), None);
        println!("Verified credential persistence, replacement and deletion across Contributor processes.");
    }

    #[cfg(all(target_os = "macos", corneta_contributor))]
    fn check_locked_keychain(path: &std::path::Path, slot: &str) {
        use security_framework::os::macos::keychain::SecKeychain;
        let root = std::path::PathBuf::from(std::env::var_os("RUNNER_TEMP").unwrap())
            .canonicalize()
            .unwrap();
        let path = path.canonicalize().unwrap();
        let relative = path.strip_prefix(root).unwrap();
        assert_eq!(relative.components().count(), 2);
        assert!(relative
            .parent()
            .unwrap()
            .to_str()
            .unwrap()
            .starts_with("corneta-keychain."));
        assert_eq!(relative.file_name().unwrap(), "fixture.keychain-db");

        let mut keychain = SecKeychain::open(&path).unwrap();
        println!("Locking the disposable Keychain.");
        assert!(std::process::Command::new("/usr/bin/security")
            .arg("lock-keychain")
            .arg(&path)
            .status()
            .unwrap()
            .success());
        assert!(
            user_keychain_locked(),
            "The credential provider must use the locked fixture."
        );
        println!("Checking credential state while the Keychain is locked.");
        assert!(read_key(slot).is_err());
        assert_eq!(
            observe_presence(slot),
            SecretPresence {
                present: true,
                vanished: false
            }
        );
        assert!(clear_key(slot).is_err());
        println!("Unlocking the disposable Keychain.");
        keychain.unlock(Some("corneta-ci")).unwrap();
        assert_eq!(
            read_key(slot).unwrap().as_deref(),
            Some("replacement fixture")
        );
        println!("Verified recovery from a locked disposable Keychain without a lost-key report.");
    }

    #[test]
    fn caches_presence_until_mutation_but_not_transient_failures() {
        let id = "presence-test";
        assert!(!presence_with(id, || Err("offline".into())));
        assert!(presence_with(id, || Ok(true)));
        assert!(presence_with(id, || panic!("should use cached presence")));
        invalidate_presence(id);
        assert!(!presence_with(id, || Ok(false)));
        invalidate_presence(id);
    }

    #[test]
    fn checked_read_distinguishes_absence_from_failure_without_echoing_provider_data() {
        assert_eq!(
            read_key_with(|| Ok("fixture".into())),
            Ok(Some("fixture".into()))
        );
        assert_eq!(read_key_with(|| Err(keyring::Error::NoEntry)), Ok(None));
        let error = read_key_with(|| Err(keyring::Error::BadEncoding(b"private-fixture".to_vec())))
            .unwrap_err();
        assert!(!error.contains("private-fixture"));
    }

    #[test]
    fn a_failed_save_explains_a_missing_vault_without_echoing_provider_data() {
        use crate::i18n::Msg;
        assert_eq!(
            save_failure(&keyring::Error::NoDefaultStore),
            Msg::VaultUnavailable.now()
        );
        let locked = std::io::Error::from(std::io::ErrorKind::PermissionDenied);
        assert_eq!(
            save_failure(&keyring::Error::NoStorageAccess(Box::new(locked))),
            Msg::VaultSaveFailed.now()
        );
        let error = save_failure(&keyring::Error::BadEncoding(b"private-fixture".to_vec()));
        assert!(!error.contains("private-fixture"));
    }

    #[test]
    fn deletion_only_forgets_confirmed_absence_without_accessing_the_os_store() {
        for result in [Ok(()), Err(keyring::Error::NoEntry)] {
            let mut forgotten = false;
            assert!(clear_key_with(|| result, || forgotten = true).is_ok());
            assert!(forgotten);
        }
        for error in [
            keyring::Error::NoStorageAccess(Box::new(std::io::Error::from(
                std::io::ErrorKind::PermissionDenied,
            ))),
            keyring::Error::PlatformFailure(Box::new(std::io::Error::other("store unavailable"))),
            keyring::Error::NoDefaultStore,
            keyring::Error::BadEncoding(b"sensitive-test-payload".to_vec()),
        ] {
            let mut forgotten = false;
            let error = clear_key_with(|| Err(error), || forgotten = true).unwrap_err();
            assert!(!forgotten);
            assert!(!error.contains("sensitive-test-payload"));
        }
    }

    #[test]
    fn partial_deletion_tries_every_slot_and_never_reports_success() {
        let mut attempted = Vec::new();
        let result = clear_keys_with(&["access", "refresh", "mode"], |id| {
            attempted.push(id.to_string());
            if id == "refresh" {
                Err("unavailable".into())
            } else {
                Ok(())
            }
        });
        assert!(result.is_err());
        assert_eq!(attempted, ["access", "refresh", "mode"]);
        assert!(clear_keys_with(&["access", "refresh"], |_| Ok(())).is_ok());
    }

    #[test]
    fn an_unavailable_vault_preserves_known_presence_until_absence_is_confirmed() {
        let mut seen = HashSet::new();
        let key = "destination";
        assert_eq!(
            record_presence(&mut seen, key, None),
            SecretPresence::default()
        );
        let saved = record_presence(&mut seen, key, Some(true));
        assert!(saved.present && !saved.vanished);
        assert_eq!(record_presence(&mut seen, key, None), saved);
        assert_eq!(record_presence(&mut seen, key, Some(true)), saved);
        assert_eq!(record_presence(&mut seen, key, None), saved);
        let missing = record_presence(&mut seen, key, Some(false));
        assert!(!missing.present && missing.vanished);
        assert_eq!(
            record_presence(&mut seen, key, Some(false)),
            SecretPresence::default()
        );
    }

    #[test]
    fn explicit_deletion_does_not_report_a_credential_loss() {
        let id = "fixture-forgotten";
        seen_present().lock().unwrap().insert(id.into());
        forget_present(id);
        assert!(!record_presence(&mut seen_present().lock().unwrap(), id, Some(false)).vanished);
    }
}
