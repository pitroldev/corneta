use crate::http_client as ureq;
use crate::i18n::Msg;
#[cfg(target_os = "linux")]
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use serde::{Deserialize, Serialize};
#[cfg(target_os = "linux")]
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Manager};
use tauri_plugin_shell::ShellExt;

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct EncoderInfo {
    pub kind: String,
    pub label: String,
    pub available: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub max_sessions: Option<u32>,
}

// Automatic encoder priority: (kind, label, FFmpeg codec, typical session limit).
const HW_ENCODERS: [(&str, &str, &str, Option<u32>); 4] = [
    ("nvenc", "NVIDIA NVENC", "h264_nvenc", Some(8)),
    ("qsv", "Intel Quick Sync", "h264_qsv", None),
    ("amf", "AMD AMF", "h264_amf", None),
    (
        "videotoolbox",
        "Apple VideoToolbox",
        "h264_videotoolbox",
        None,
    ),
];

// Share concurrent probes from settings and stream startup.
static HW_PROBE: tokio::sync::OnceCell<[bool; 4]> = tokio::sync::OnceCell::const_new();
const ENCODER_CACHE_SCHEMA: u8 = 1;
const ENCODER_CACHE_TTL_SEC: u64 = 30 * 24 * 60 * 60;

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct EncoderProbeCache {
    schema: u8,
    signature: String,
    saved_at: u64,
    available: [bool; 4],
}

fn epoch_sec() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0)
}

fn encoder_cache_path(app: &AppHandle) -> Option<std::path::PathBuf> {
    Some(app.path().app_config_dir().ok()?.join("encoder-probe.json"))
}

fn cached_encoder_probe(app: &AppHandle, signature: &str) -> Option<[bool; 4]> {
    let path = encoder_cache_path(app)?;
    if std::fs::metadata(&path).ok()?.len() > 16 * 1024 {
        return None;
    }
    let cache: EncoderProbeCache = serde_json::from_slice(&std::fs::read(path).ok()?).ok()?;
    encoder_cache_is_valid(&cache, signature, epoch_sec()).then_some(cache.available)
}

fn encoder_cache_is_valid(cache: &EncoderProbeCache, signature: &str, now: u64) -> bool {
    cache.schema == ENCODER_CACHE_SCHEMA
        && cache.signature == signature
        && now.saturating_sub(cache.saved_at) <= ENCODER_CACHE_TTL_SEC
}

fn save_encoder_probe(app: &AppHandle, signature: String, available: [bool; 4]) {
    let Some(path) = encoder_cache_path(app) else {
        return;
    };
    let Some(dir) = path.parent() else { return };
    if std::fs::create_dir_all(dir).is_err() {
        return;
    }
    let cache = EncoderProbeCache {
        schema: ENCODER_CACHE_SCHEMA,
        signature,
        saved_at: epoch_sec(),
        available,
    };
    let Ok(bytes) = serde_json::to_vec(&cache) else {
        return;
    };
    let tmp = path.with_extension("json.tmp");
    if std::fs::write(&tmp, bytes).is_ok() {
        let _ = std::fs::remove_file(&path);
        if std::fs::rename(&tmp, &path).is_err() {
            let _ = std::fs::remove_file(tmp);
        }
    }
}

#[cfg(windows)]
fn gpu_driver_signature() -> String {
    use winreg::{enums::HKEY_LOCAL_MACHINE, RegKey};
    let root = RegKey::predef(HKEY_LOCAL_MACHINE);
    let Ok(class) = root.open_subkey(
        r"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}",
    ) else {
        return "gpu-unknown".into();
    };
    let mut drivers = Vec::new();
    for name in class
        .enum_keys()
        .flatten()
        .filter(|s| s.len() == 4 && s.bytes().all(|b| b.is_ascii_digit()))
    {
        let Ok(key) = class.open_subkey(name) else {
            continue;
        };
        let read = |field: &str| key.get_value::<String, _>(field).unwrap_or_default();
        drivers.push(format!(
            "{}:{}:{}",
            read("MatchingDeviceId"),
            read("DriverVersion"),
            read("DriverDesc")
        ));
    }
    drivers.sort();
    drivers.join("|")
}

#[cfg(target_os = "linux")]
fn gpu_driver_signature() -> String {
    let os = sysinfo::System::long_os_version().unwrap_or_default();
    let driver = std::fs::read("/proc/driver/nvidia/version").unwrap_or_default();
    let mut adapters: Vec<_> = std::fs::read_dir("/proc/driver/nvidia/gpus")
        .into_iter()
        .flatten()
        .filter_map(Result::ok)
        .map(|entry| entry.file_name().to_string_lossy().into_owned())
        .collect();
    adapters.sort_unstable();
    let driver_hash = URL_SAFE_NO_PAD.encode(Sha256::digest(driver));
    format!("{os}|{driver_hash}|{}", adapters.join(","))
}

#[cfg(not(any(windows, target_os = "linux")))]
fn gpu_driver_signature() -> String {
    // Include the OS version to invalidate VideoToolbox results after system updates.
    sysinfo::System::long_os_version().unwrap_or_else(|| "unknown-os".into())
}

async fn encoder_environment_signature(app: &AppHandle) -> String {
    let (ffmpeg, gpu) = tauri::async_runtime::spawn_blocking(|| {
        let ffmpeg = crate::compositor::ffmpeg_path()
            .and_then(|p| {
                let meta = p.metadata().ok()?;
                Some(format!(
                    "{}:{}:{:?}",
                    p.display(),
                    meta.len(),
                    meta.modified().ok()?
                ))
            })
            .unwrap_or_else(|| "ffmpeg-unavailable".into());
        (ffmpeg, gpu_driver_signature())
    })
    .await
    .unwrap_or_default();
    format!(
        "{}|{}|{}|{}|{}",
        ENCODER_CACHE_SCHEMA,
        app.package_info().version,
        std::env::consts::OS,
        ffmpeg.trim(),
        gpu.trim()
    )
}

async fn probe_encoder(app: AppHandle, codec: &'static str) -> Option<bool> {
    if (codec == "h264_videotoolbox") != cfg!(target_os = "macos") {
        return Some(false);
    }
    let command = app.shell().sidecar(crate::media_tools::FFMPEG).ok()?;
    let (mut events, child) = command
        .args([
            "-hide_banner",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "color=c=black:s=256x256:r=30",
            "-frames:v",
            "1",
            "-c:v",
            codec,
            "-f",
            "null",
            "-",
        ])
        .spawn()
        .ok()?;
    crate::job::adopt_live_pid(child.pid());
    let mut child = ProbeChild(Some(child));
    use tauri_plugin_shell::process::CommandEvent;
    let exit = async {
        while let Some(event) = events.recv().await {
            if let CommandEvent::Terminated(status) = event {
                return status.code;
            }
        }
        None
    };
    match tokio::time::timeout(std::time::Duration::from_secs(4), exit).await {
        Ok(code) => {
            child.0.take();
            code.map(|value| value == 0)
        }
        Err(_) => {
            log::warn!("encoder probe timed out for {codec}");
            drop(child);
            let _ = tokio::time::timeout(std::time::Duration::from_secs(1), async {
                while let Some(event) = events.recv().await {
                    if matches!(event, CommandEvent::Terminated(_)) {
                        break;
                    }
                }
            })
            .await;
            None
        }
    }
}

struct ProbeChild(Option<tauri_plugin_shell::process::CommandChild>);
impl Drop for ProbeChild {
    fn drop(&mut self) {
        if let Some(child) = self.0.take() {
            let _ = child.kill();
        }
    }
}

// A listed codec may lack usable hardware; validate it with an actual encode.
async fn probe_hw_encoders(app: &AppHandle) -> [bool; 4] {
    let app = app.clone();
    let probes = HW_PROBE.get_or_try_init(|| async move {
        let signature = encoder_environment_signature(&app).await;
        let app_for_cache = app.clone();
        let signature_for_cache = signature.clone();
        if let Ok(Some(cached)) = tauri::async_runtime::spawn_blocking(move || {
            cached_encoder_probe(&app_for_cache, &signature_for_cache)
        })
        .await
        {
            log::info!("hardware encoders: valid persisted cache");
            return Ok(cached);
        }

        let (nvenc, qsv, amf, videotoolbox) = tokio::join!(
            probe_encoder(app.clone(), HW_ENCODERS[0].2),
            probe_encoder(app.clone(), HW_ENCODERS[1].2),
            probe_encoder(app.clone(), HW_ENCODERS[2].2),
            probe_encoder(app.clone(), HW_ENCODERS[3].2),
        );
        let probes = [nvenc, qsv, amf, videotoolbox];
        let available = probes.map(|value| value.unwrap_or(false));
        if probes.iter().any(Option::is_none) {
            return Err(available);
        }
        log::info!(
            "verified hardware encoders: {}",
            HW_ENCODERS
                .iter()
                .zip(available)
                .filter(|(_, works)| *works)
                .map(|((kind, ..), _)| *kind)
                .collect::<Vec<_>>()
                .join(", ")
        );
        let app_for_cache = app.clone();
        tauri::async_runtime::spawn_blocking(move || {
            save_encoder_probe(&app_for_cache, signature, available)
        })
        .await
        .ok();
        Ok(available)
    });
    match tokio::time::timeout(std::time::Duration::from_secs(7), probes).await {
        Ok(Ok(cached)) => *cached,
        Ok(Err(partial)) => partial,
        Err(_) => [false; 4],
    }
}

pub(crate) async fn detect_hw_encoder(app: &AppHandle) -> Option<String> {
    let (ok, vaapi) = tokio::join!(probe_hw_encoders(app), crate::vaapi::probe(app));
    HW_ENCODERS
        .iter()
        .zip(ok)
        .find(|(_, works)| *works)
        .map(|((_, _, codec, _), _)| (*codec).to_string())
        .or_else(|| vaapi.then(|| crate::vaapi::H264_CODEC.to_string()))
}

#[tauri::command]
pub async fn detect_encoders(app: AppHandle) -> Vec<EncoderInfo> {
    let (ok, vaapi) = tokio::join!(probe_hw_encoders(&app), crate::vaapi::probe(&app));
    let mut out: Vec<EncoderInfo> = HW_ENCODERS
        .iter()
        .zip(ok)
        .map(|((kind, label, _, max_sessions), available)| EncoderInfo {
            kind: (*kind).into(),
            label: (*label).into(),
            available,
            max_sessions: *max_sessions,
        })
        .collect();
    #[cfg(target_os = "linux")]
    out.push(EncoderInfo {
        kind: "vaapi".into(),
        label: "VA-API".into(),
        available: vaapi,
        max_sessions: None,
    });
    #[cfg(not(target_os = "linux"))]
    let _ = vaapi;
    out.push(EncoderInfo {
        kind: "software".into(),
        label: "Software (x264)".into(),
        available: true,
        max_sessions: Some(1),
    });
    out
}

use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, Instant};
static UPLOAD_EPOCH: AtomicU64 = AtomicU64::new(0);
static UPLOAD_RUNNING: std::sync::Mutex<()> = std::sync::Mutex::new(());
pub(crate) fn interrupt_upload() {
    UPLOAD_EPOCH.fetch_add(1, Ordering::SeqCst);
}

struct UploadBody {
    deadline: Instant,
    generation: u64,
    measured: std::sync::Arc<AtomicU64>,
    start: Instant,
}

impl std::io::Read for UploadBody {
    fn read(&mut self, buf: &mut [u8]) -> std::io::Result<usize> {
        if self.generation != UPLOAD_EPOCH.load(Ordering::SeqCst) {
            return Err(std::io::ErrorKind::ConnectionAborted.into());
        }
        let now = Instant::now();
        if now >= self.deadline {
            return Ok(0);
        }
        buf.fill(0);
        if now >= self.start {
            self.measured.fetch_add(buf.len() as u64, Ordering::Relaxed);
        }
        Ok(buf.len())
    }
}

#[tauri::command]
pub async fn test_upload(app: AppHandle) -> Result<f64, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = UPLOAD_RUNNING
            .try_lock()
            .map_err(|_| Msg::UploadMeasureFailed.now())?;
        let generation = UPLOAD_EPOCH.load(Ordering::SeqCst);
        {
            let state = app.state::<crate::AppState>();
            let engine = state.engine.lock().unwrap();
            if engine.live || engine.rehearsing {
                return Err(Msg::UploadMeasureFailed.now());
            }
        }
        let start = Instant::now() + Duration::from_millis(1200);
        let measure = Duration::from_secs(3);
        let end = start + measure;
        let deadline = end + Duration::from_millis(500);
        let handles: Vec<_> = (0..6)
            .map(|_| {
                std::thread::spawn(move || {
                    let agent = ureq::AgentBuilder::new()
                        .timeout_write(Duration::from_millis(4700))
                        .timeout_read(Duration::from_secs(1))
                        .build();
                    let mut accepted = 0u64;
                    while Instant::now() < end && generation == UPLOAD_EPOCH.load(Ordering::SeqCst)
                    {
                        let measured = std::sync::Arc::new(AtomicU64::new(0));
                        let body = UploadBody {
                            deadline: end,
                            generation,
                            measured: measured.clone(),
                            start,
                        };
                        let response = agent
                            .post("https://speed.cloudflare.com/__up")
                            .timeout(deadline.saturating_duration_since(Instant::now()))
                            .send(body);
                        if !response.is_ok_and(|res| (200..300).contains(&res.status())) {
                            break;
                        }
                        accepted += measured.load(Ordering::Relaxed);
                    }
                    accepted
                })
            })
            .collect();
        let bytes: u64 = handles.into_iter().filter_map(|h| h.join().ok()).sum();
        if bytes == 0 || generation != UPLOAD_EPOCH.load(Ordering::SeqCst) {
            return Err(Msg::UploadMeasureFailed.now());
        }
        let mbps = bytes as f64 * 8.0 / measure.as_secs_f64() / 1_000_000.0;
        Ok((mbps * 10.0).round() / 10.0)
    })
    .await
    .map_err(|e| format!("join: {e}"))?
}

#[cfg(test)]
mod encoder_cache_tests {
    use super::{
        encoder_cache_is_valid, EncoderProbeCache, ENCODER_CACHE_SCHEMA, ENCODER_CACHE_TTL_SEC,
    };

    fn cache(saved_at: u64) -> EncoderProbeCache {
        EncoderProbeCache {
            schema: ENCODER_CACHE_SCHEMA,
            signature: "app|ffmpeg|gpu|driver".into(),
            saved_at,
            available: [true, false, false, false],
        }
    }

    #[test]
    fn encoder_cache_requires_matching_environment() {
        let cache = cache(100);
        assert!(encoder_cache_is_valid(&cache, "app|ffmpeg|gpu|driver", 101));
        assert!(!encoder_cache_is_valid(&cache, "new-driver", 101));
    }

    #[test]
    fn encoder_cache_expires() {
        let cache = cache(100);
        assert!(!encoder_cache_is_valid(
            &cache,
            "app|ffmpeg|gpu|driver",
            101 + ENCODER_CACHE_TTL_SEC,
        ));
    }
}
