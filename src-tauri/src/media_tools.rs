use std::path::PathBuf;

pub const FFMPEG: &str = if cfg!(target_os = "linux") {
    "corneta-ffmpeg"
} else {
    "ffmpeg"
};
pub const MEDIAMTX: &str = if cfg!(target_os = "linux") {
    "corneta-mediamtx"
} else {
    "mediamtx"
};

pub fn ffmpeg_path() -> Option<PathBuf> {
    let mut path = std::env::current_exe().ok()?.with_file_name(FFMPEG);
    if cfg!(windows) {
        path.set_extension("exe");
    }
    path.is_file().then_some(path)
}

pub fn is_bundled_process(name: &str) -> bool {
    [FFMPEG, MEDIAMTX]
        .into_iter()
        .flat_map(|tool| [tool.to_owned(), format!("{tool}-core")])
        .any(|mut tool| {
            if cfg!(target_os = "linux") {
                // The kernel keeps only this much of a process name.
                tool.truncate(15);
            }
            name == tool
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recognizes_the_media_tools_by_the_names_the_system_reports() {
        let reported: &[&str] = if cfg!(target_os = "linux") {
            &["corneta-ffmpeg", "corneta-ffmpeg-", "corneta-mediamt"]
        } else {
            &["ffmpeg", "ffmpeg-core", "mediamtx", "mediamtx-core"]
        };
        for name in reported {
            assert!(is_bundled_process(name), "{name}");
        }
        for other in ["obs", "ffprobe", "corneta-", "ffmpeg-core-other"] {
            assert!(!is_bundled_process(other), "{other}");
        }
    }
}
