//! Pictures and sounds the streamer brought for the alerts. Corneta keeps its own copy, so tidying the
//! original folder never leaves an alert without them in the middle of a stream.

use std::collections::HashSet;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::config::{AppConfig, Settings};
use crate::i18n::Msg;

/// The overlay loads the file into memory while the game runs on the same computer.
const MAX_MB: u32 = 12;
const MAX_BYTES: u64 = MAX_MB as u64 * 1024 * 1024;
const MAX_FILES: usize = 60;
const MAX_NAME: usize = 80;

type Kinds = [(&'static str, &'static str)];
const PICTURES: &Kinds = &[
    ("png", "image/png"),
    ("jpg", "image/jpeg"),
    ("gif", "image/gif"),
    ("webp", "image/webp"),
    ("webm", "video/webm"),
    ("mp4", "video/mp4"),
];
const SOUNDS: &Kinds = &[
    ("mp3", "audio/mpeg"),
    ("ogg", "audio/ogg"),
    ("wav", "audio/wav"),
];

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MediaFile {
    /// Made from the content; the copy on disk has this name.
    pub file: String,
    /// What the streamer called it.
    pub name: String,
}

pub fn normalize(files: &mut Vec<MediaFile>) {
    let mut seen = HashSet::new();
    files.retain(|media| mime_of(&media.file).is_some() && seen.insert(media.file.clone()));
    files.truncate(MAX_FILES);
    for media in files {
        media.name = crate::overlay_look::plain(&media.name, MAX_NAME);
    }
}

pub fn is_picture(file: &str) -> bool {
    known(file, PICTURES).is_some()
}

pub fn is_sound(file: &str) -> bool {
    known(file, SOUNDS).is_some()
}

fn mime_of(file: &str) -> Option<&'static str> {
    known(file, PICTURES).or_else(|| known(file, SOUNDS))
}

/// The type of a file this module could have written; a path or anything else has none.
fn known(file: &str, kinds: &Kinds) -> Option<&'static str> {
    let (name, ext) = file.split_once('.')?;
    let (_, mime) = kinds.iter().find(|(known, _)| *known == ext)?;
    crate::stream_cover::valid_name(name).then_some(mime)
}

/// What a file is by its first bytes, whatever its extension says.
fn sniff(head: &[u8]) -> Option<&'static str> {
    const MP4_BRANDS: [&[u8]; 9] = [
        b"isom", b"iso2", b"iso4", b"iso5", b"iso6", b"mp41", b"mp42", b"avc1", b"M4V ",
    ];
    let at = |from: usize, mark: &[u8]| head.get(from..).is_some_and(|rest| rest.starts_with(mark));
    if at(0, b"\x89PNG\r\n\x1a\n") {
        Some("png")
    } else if at(0, b"\xff\xd8\xff") {
        Some("jpg")
    } else if at(0, b"GIF87a") || at(0, b"GIF89a") {
        Some("gif")
    } else if at(0, b"RIFF") && at(8, b"WEBP") {
        Some("webp")
    } else if at(0, b"RIFF") && at(8, b"WAVE") {
        Some("wav")
    } else if at(0, b"\x1a\x45\xdf\xa3") {
        // Matroska starts the same way, and browsers do not play it.
        let webm = head.windows(4).take(64).any(|word| word == b"webm");
        webm.then_some("webm")
    } else if at(4, b"ftyp") && MP4_BRANDS.iter().any(|brand| at(8, brand)) {
        Some("mp4")
    } else if at(0, b"OggS") {
        Some("ogg")
    } else if at(0, b"ID3")
        // AAC shares the first bits of a frame but leaves the layer empty.
        || matches!(head, [0xff, next, ..] if next & 0xe0 == 0xe0 && next & 0x06 != 0)
    {
        Some("mp3")
    } else {
        None
    }
}

fn folder(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|dir| dir.join("overlay-media"))
        .map_err(|e| e.to_string())
}

/// Bytes and type of a kept file.
pub fn read(app: &AppHandle, file: &str) -> Option<(Vec<u8>, &'static str)> {
    let mime = mime_of(file)?;
    let bytes = std::fs::read(folder(app).ok()?.join(file)).ok()?;
    Some((bytes, mime))
}

fn keep(dir: &Path, source: &Path, sound: bool) -> Result<MediaFile, String> {
    let mut bytes = Vec::new();
    std::fs::File::open(source)
        .and_then(|file| file.take(MAX_BYTES + 1).read_to_end(&mut bytes))
        .map_err(|e| e.to_string())?;
    let (kinds, unreadable) = if sound {
        (SOUNDS, Msg::OverlaySoundUnreadable)
    } else {
        (PICTURES, Msg::OverlayPictureUnreadable)
    };
    let ext = sniff(&bytes)
        .filter(|ext| kinds.iter().any(|(known, _)| known == ext))
        .ok_or_else(|| unreadable.now())?;
    if bytes.len() as u64 > MAX_BYTES {
        return Err(Msg::OverlayMediaTooBig { max: MAX_MB }.now());
    }
    let stem = crate::stream_cover::store(dir, &bytes, ext).map_err(|e| e.to_string())?;
    let name = source.file_name().unwrap_or_default().to_string_lossy();
    Ok(MediaFile {
        file: format!("{stem}.{ext}"),
        name: crate::overlay_look::plain(&name, MAX_NAME),
    })
}

/// None means the picker was cancelled.
#[tauri::command]
pub async fn overlay_media_pick(app: AppHandle, sound: bool) -> Result<Option<MediaFile>, String> {
    let (label, extensions): (_, &[&str]) = if sound {
        (Msg::OverlaySoundFilter, &["mp3", "ogg", "wav"])
    } else {
        (
            Msg::OverlayPictureFilter,
            &["png", "jpg", "jpeg", "gif", "webp", "webm", "mp4"],
        )
    };
    let label = label.now();
    let Some(source) = crate::commands::choose_file(&app, &label, extensions).await? else {
        return Ok(None);
    };
    tauri::async_runtime::spawn_blocking(move || keep(&folder(&app)?, &source, sound).map(Some))
        .await
        .map_err(|e| e.to_string())?
}

/// The bytes for the preview inside the app; empty when the file is gone.
#[tauri::command]
pub async fn overlay_media(app: AppHandle, file: String) -> Result<tauri::ipc::Response, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let bytes = read(&app, &file).map(|(bytes, _)| bytes);
        tauri::ipc::Response::new(bytes.unwrap_or_default())
    })
    .await
    .map_err(|e| e.to_string())
}

fn in_use(settings: &Settings, file: &str) -> bool {
    settings
        .overlay_media
        .iter()
        .any(|media| media.file == file)
}

/// Files the streamer took off the list. Only files this module wrote are touched.
pub(crate) fn remove_unused(app: &AppHandle, config: &AppConfig) {
    if let Ok(dir) = folder(app) {
        crate::stream_cover::prune(&dir, SystemTime::now(), |file| {
            mime_of(file).is_some() && !in_use(&config.settings, file)
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const NAME: &str = "0123456789abcdef0123456789abcdef";

    #[test]
    fn a_file_is_what_its_first_bytes_say() {
        let webm = b"\x1a\x45\xdf\xa3\x9f\x42\x86\x81\x01\x42\x82\x84webm\x42\x87";
        let matroska = b"\x1a\x45\xdf\xa3\x9f\x42\x86\x81\x01\x42\x82\x88matroska";
        for (head, kind) in [
            (&b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR"[..], Some("png")),
            (b"\xff\xd8\xff\xe0\0\x10JFIF", Some("jpg")),
            (b"GIF89a\x01\0", Some("gif")),
            (b"RIFF\x10\0\0\0WEBPVP8 ", Some("webp")),
            (b"RIFF\x10\0\0\0WAVEfmt ", Some("wav")),
            (webm, Some("webm")),
            (matroska, None),
            (b"\0\0\0\x20ftypisom\0\0\x02\0", Some("mp4")),
            (b"\0\0\0\x20ftypM4A \0\0\x02\0", None),
            (b"OggS\0\x02", Some("ogg")),
            (b"ID3\x04\0\0", Some("mp3")),
            (b"\xff\xfb\x90\x64", Some("mp3")),
            (b"\xff\xf1\x50\x80", None),
            (b"<svg xmlns=", None),
            (b"MZ\x90\0", None),
            (b"", None),
        ] {
            assert_eq!(sniff(head), kind, "{head:?}");
        }
    }

    #[test]
    fn only_names_this_module_writes_reach_the_disk() {
        assert_eq!(mime_of(&format!("{NAME}.gif")), Some("image/gif"));
        assert!(is_sound(&format!("{NAME}.mp3")) && !is_picture(&format!("{NAME}.mp3")));
        for bad in [
            String::new(),
            NAME.into(),
            format!("{NAME}.svg"),
            format!("{NAME}.html"),
            format!("../{NAME}.gif"),
            format!("{NAME}.gif/../x"),
            format!("{NAME}.gif.exe"),
            "config.json".into(),
        ] {
            assert_eq!(mime_of(&bad), None, "{bad}");
        }
    }

    #[test]
    fn a_picked_file_is_copied_under_its_content_and_keeps_its_name_for_the_list() {
        let dir = tempfile::tempdir().unwrap();
        let kept = dir.path().join("kept");
        let source = dir.path().join("dancing cat.png");
        std::fs::write(&source, b"GIF89a dancing").unwrap();
        let media = keep(&kept, &source, false).unwrap();
        assert!(media.file.ends_with(".gif"), "{}", media.file);
        assert_eq!(media.name, "dancing cat.png");
        assert_eq!(
            std::fs::read(kept.join(&media.file)).unwrap(),
            b"GIF89a dancing"
        );
        assert!(keep(&kept, &source, true).is_err(), "a picture is no sound");

        let huge = dir.path().join("huge.gif");
        let mut bytes = b"GIF89a".to_vec();
        bytes.resize(MAX_BYTES as usize + 1, 0);
        std::fs::write(&huge, bytes).unwrap();
        assert!(keep(&kept, &huge, false).is_err());
        assert_eq!(std::fs::read_dir(&kept).unwrap().count(), 1);
    }

    #[test]
    fn the_list_has_each_file_once() {
        let media = |file: String| MediaFile {
            file,
            name: " cat\n.gif ".into(),
        };
        let mut files = vec![
            media(format!("{NAME}.gif")),
            media(format!("{NAME}.gif")),
            media("../config.json".into()),
        ];
        normalize(&mut files);
        assert_eq!(files.len(), 1);
        assert_eq!(files[0].name, "cat.gif");
    }
}
