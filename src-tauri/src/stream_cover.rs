//! The picture a platform shows for the live, stored as the exact file it receives.

use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};
use tauri::{AppHandle, Manager};
use tauri_plugin_shell::ShellExt;

use crate::config::AppConfig;
use crate::i18n::Msg;

/// YouTube's limit for a video thumbnail sent by an app.
const MAX_BYTES: usize = 2 * 1024 * 1024;
/// A cover picked moments ago may not have reached the settings file yet.
const KEEP_NEW: Duration = Duration::from_secs(60 * 60);

#[derive(Clone, Debug, PartialEq)]
pub struct Cover {
    /// Names the content, so the same picture is not sent twice to a video.
    pub name: String,
    pub file: PathBuf,
}

impl Cover {
    pub(crate) fn find(app: &AppHandle, name: &str) -> Option<Self> {
        if !valid_name(name) {
            return None;
        }
        let file = folder(app).ok()?.join(format!("{name}.jpg"));
        file.is_file().then(|| Self {
            name: name.to_owned(),
            file,
        })
    }
}

pub(crate) fn valid_name(name: &str) -> bool {
    name.len() == 32
        && name
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}

fn folder(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|dir| dir.join("covers"))
        .map_err(|e| e.to_string())
}

/// Writes the bytes under a name made from them and returns it, without the extension.
pub(crate) fn store(dir: &Path, bytes: &[u8], ext: &str) -> std::io::Result<String> {
    use std::io::Write;
    let name: String = Sha256::digest(bytes)
        .iter()
        .take(16)
        .map(|byte| format!("{byte:02x}"))
        .collect();
    std::fs::create_dir_all(dir)?;
    crate::config::replace_file(&dir.join(format!("{name}.{ext}")), |file| {
        file.write_all(bytes)
    })?;
    Ok(name)
}

/// None means the picker was cancelled.
#[tauri::command]
pub async fn pick_stream_cover(app: AppHandle) -> Result<Option<String>, String> {
    let label = Msg::StreamCoverFilter.now();
    let pictures = &["png", "jpg", "jpeg", "webp", "bmp"];
    let Some(picture) = crate::commands::choose_file(&app, &label, pictures).await? else {
        return Ok(None);
    };
    // A picture with another shape keeps its middle; coarser JPEG only when it would not fit.
    for quality in ["2", "6", "12"] {
        let command = app
            .shell()
            .sidecar(crate::media_tools::FFMPEG)
            .map_err(|e| e.to_string())?
            .args(["-nostdin", "-hide_banner", "-loglevel", "error", "-i"])
            .arg(&picture)
            .args([
                "-frames:v",
                "1",
                "-vf",
                "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720",
                "-q:v",
                quality,
                "-f",
                "image2pipe",
                "-vcodec",
                "mjpeg",
                "pipe:1",
            ]);
        let bytes = crate::commands::jpeg_bytes(command)
            .await
            .ok_or_else(|| Msg::StreamCoverUnreadable.now())?;
        if bytes.len() <= MAX_BYTES {
            return tauri::async_runtime::spawn_blocking(move || {
                store(&folder(&app)?, &bytes, "jpg")
                    .map(Some)
                    .map_err(|e| e.to_string())
            })
            .await
            .map_err(|e| e.to_string())?;
        }
    }
    Err(Msg::StreamCoverUnreadable.now())
}

/// Base64 JPEG, or an empty string when the file is gone.
#[tauri::command]
pub async fn stream_cover(app: AppHandle, name: String) -> Result<String, String> {
    use base64::Engine;
    tauri::async_runtime::spawn_blocking(move || {
        Cover::find(&app, &name)
            .and_then(|cover| std::fs::read(cover.file).ok())
            .map(|bytes| base64::engine::general_purpose::STANDARD.encode(bytes))
            .unwrap_or_default()
    })
    .await
    .map_err(|e| e.to_string())
}

fn in_use(config: &AppConfig, name: &str) -> bool {
    crate::config::stream_overrides(config)
        .flat_map(|overrides| overrides.values())
        .any(|own| own.cover.as_deref() == Some(name))
}

/// Covers no profile uses anymore. Only files this module wrote are touched.
pub(crate) fn remove_unused(app: &AppHandle, config: &AppConfig) {
    if let Ok(dir) = folder(app) {
        prune(&dir, SystemTime::now(), |file| {
            file.strip_suffix(".jpg")
                .is_some_and(|name| !in_use(config, name))
        });
    }
}

/// Deletes the stored files that `unused` points out by their file names.
pub(crate) fn prune(dir: &Path, now: SystemTime, unused: impl Fn(&str) -> bool) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    for path in entries.flatten().map(|entry| entry.path()) {
        let ours = path
            .file_name()
            .and_then(|file| file.to_str())
            .is_some_and(|file| file.split('.').next().is_some_and(valid_name) && unused(file));
        let old = std::fs::metadata(&path)
            .and_then(|info| info.modified())
            .is_ok_and(|at| now.duration_since(at).is_ok_and(|age| age > KEEP_NEW));
        if ours && old {
            let _ = std::fs::remove_file(path);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_same_picture_always_has_the_same_name() {
        let dir = tempfile::tempdir().unwrap();
        let covers = dir.path().join("covers");
        let name = store(&covers, b"picture", "jpg").unwrap();
        assert!(valid_name(&name), "{name}");
        assert_eq!(store(&covers, b"picture", "jpg").unwrap(), name);
        assert_ne!(store(&covers, b"another", "jpg").unwrap(), name);
        assert_eq!(
            std::fs::read(covers.join(format!("{name}.jpg"))).unwrap(),
            b"picture"
        );
    }

    #[test]
    fn a_name_cannot_point_outside_the_covers_folder() {
        for bad in [
            "",
            "..",
            "../../config",
            "0123456789ABCDEF0123456789ABCDEF",
            "0123456789abcdef0123456789abcde/",
            "0123456789abcdef0123456789abcdef0",
        ] {
            assert!(!valid_name(bad), "{bad}");
        }
    }

    #[test]
    fn cleaning_keeps_covers_in_use_new_ones_and_files_from_elsewhere() {
        let dir = tempfile::tempdir().unwrap();
        let used = store(dir.path(), b"used", "jpg").unwrap();
        let unused = store(dir.path(), b"unused", "jpg").unwrap();
        let unwanted = |file: &str| file != format!("{used}.jpg");
        std::fs::write(dir.path().join("photo.jpg"), b"not ours").unwrap();
        let exists = |name: &str| dir.path().join(format!("{name}.jpg")).is_file();

        prune(dir.path(), SystemTime::now(), unwanted);
        assert!(exists(&used) && exists(&unused), "both were just written");

        let later = SystemTime::now() + KEEP_NEW * 2;
        prune(dir.path(), later, unwanted);
        assert!(exists(&used) && !exists(&unused));
        assert!(exists("photo"));
    }

    #[test]
    fn a_cover_counts_as_used_in_the_settings_or_in_any_profile() {
        let mut config = AppConfig::default();
        let name = "0123456789abcdef0123456789abcdef";
        let overrides = crate::stream_info::StreamOverrides::from([(
            "youtube".into(),
            crate::stream_info::PlatformStreamInfo {
                cover: Some(name.into()),
                ..Default::default()
            },
        )]);
        assert!(!in_use(&config, name));
        config.profiles.push(crate::config::Profile {
            stream_overrides: Some(overrides.clone()),
            ..Default::default()
        });
        assert!(in_use(&config, name));
        config.profiles.clear();
        config.settings.stream_overrides = overrides;
        assert!(in_use(&config, name));
    }
}
