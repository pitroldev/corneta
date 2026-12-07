use tauri::AppHandle;

pub const H264_CODEC: &str = "h264_vaapi";
pub const UPLOAD: &str = "format=nv12,hwupload";

#[cfg(target_os = "linux")]
static DEVICE: tokio::sync::OnceCell<Option<String>> = tokio::sync::OnceCell::const_new();

pub fn device() -> Option<&'static str> {
    #[cfg(target_os = "linux")]
    return DEVICE.get().and_then(Option::as_deref);
    #[cfg(not(target_os = "linux"))]
    None
}

pub fn is_encoder(codec: &str) -> bool {
    codec.ends_with("_vaapi")
}

fn device_args(path: &str) -> [String; 4] {
    [
        "-init_hw_device".into(),
        format!("vaapi=corneta:{path}"),
        "-filter_hw_device".into(),
        "corneta".into(),
    ]
}

pub fn add_device(args: &mut Vec<String>, codec: &str) -> bool {
    let Some(path) = device().filter(|_| is_encoder(codec)) else {
        return false;
    };
    args.extend(device_args(path));
    true
}

pub fn filter(mut video_filter: String, upload: bool) -> String {
    if upload {
        video_filter.push(',');
        video_filter.push_str(UPLOAD);
    }
    video_filter
}

#[cfg(not(target_os = "linux"))]
pub async fn probe(_app: &AppHandle) -> bool {
    false
}

#[cfg(target_os = "linux")]
pub async fn probe(app: &AppHandle) -> bool {
    DEVICE
        .get_or_init(|| async {
            if let Ok(entries) = std::fs::read_dir("/dev/dri") {
                let mut nodes: Vec<_> = entries
                    .filter_map(Result::ok)
                    .filter_map(|entry| {
                        let name = entry.file_name();
                        render_index(name.to_str()?)
                            .map(|index| (index, entry.path().to_string_lossy().into_owned()))
                    })
                    .collect();
                nodes.sort_unstable();
                for (_, path) in nodes {
                    if can_encode(app, &path).await {
                        return Some(path);
                    }
                }
            }
            None
        })
        .await
        .is_some()
}

#[cfg(target_os = "linux")]
fn render_index(name: &str) -> Option<u32> {
    let suffix = name.strip_prefix("renderD")?;
    if suffix.is_empty() || !suffix.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }
    suffix.parse().ok()
}

#[cfg(target_os = "linux")]
async fn can_encode(app: &AppHandle, path: &str) -> bool {
    use tauri_plugin_shell::{process::CommandEvent, ShellExt};

    let Ok(command) = app.shell().sidecar(crate::media_tools::FFMPEG) else {
        return false;
    };
    let mut args = Vec::from(device_args(path));
    args.extend(
        [
            "-hide_banner",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "color=c=black:s=1280x720:r=30",
            "-frames:v",
            "3",
            "-vf",
            UPLOAD,
            "-c:v",
            H264_CODEC,
            "-b:v",
            "2500k",
            "-maxrate",
            "2500k",
            "-bufsize",
            "5000k",
            "-f",
            "null",
            "-",
        ]
        .map(String::from),
    );
    let Ok((mut events, child)) = command.args(args).spawn() else {
        return false;
    };
    let result = tokio::time::timeout(std::time::Duration::from_secs(5), async {
        while let Some(event) = events.recv().await {
            if let CommandEvent::Terminated(payload) = event {
                return payload.code == Some(0);
            }
        }
        false
    })
    .await;
    match result {
        Ok(success) => success,
        Err(_) => {
            let _ = child.kill();
            false
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn uses_an_explicit_device_and_uploads_after_software_filters() {
        assert_eq!(
            device_args("/dev/dri/renderD131"),
            [
                "-init_hw_device",
                "vaapi=corneta:/dev/dri/renderD131",
                "-filter_hw_device",
                "corneta"
            ]
            .map(String::from)
        );
        assert_eq!(
            filter("scale=1280:720".into(), true),
            "scale=1280:720,format=nv12,hwupload"
        );
        assert_eq!(filter("scale=1280:720".into(), false), "scale=1280:720");
        assert!(is_encoder("hevc_vaapi"));
        assert!(!is_encoder("h264_nvenc"));
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn only_accepts_kernel_render_node_names() {
        assert_eq!(render_index("renderD129"), Some(129));
        for name in ["renderD", "card0", "renderD+129", "renderD129-alias"] {
            assert_eq!(render_index(name), None, "{name}");
        }
    }
}
