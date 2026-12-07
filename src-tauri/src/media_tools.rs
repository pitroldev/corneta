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
        .any(|tool| name == tool || name.strip_suffix("-core") == Some(tool))
}
