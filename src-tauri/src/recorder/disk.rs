use std::path::{Path, PathBuf};

use tauri::AppHandle;

use super::domain::{DirCheck, DirProblem};
use crate::session;

/// Free space on the recording folder's volume, which may differ from the system volume.
#[cfg(windows)]
pub fn free_bytes(dir: &Path) -> Option<u64> {
    use std::os::windows::ffi::OsStrExt;
    use windows::core::PCWSTR;
    use windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;

    let wide: Vec<u16> = dir
        .as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let mut free: u64 = 0;
    unsafe {
        GetDiskFreeSpaceExW(PCWSTR(wide.as_ptr()), Some(&mut free), None, None).ok()?;
    }
    Some(free)
}

#[cfg(not(windows))]
pub fn free_bytes(_dir: &Path) -> Option<u64> {
    None
}

pub fn check_dir(dir: &Path) -> DirCheck {
    if dir.as_os_str().is_empty() || !dir.exists() {
        return DirCheck::problem(DirProblem::Missing);
    }
    if !dir.is_dir() {
        return DirCheck::problem(DirProblem::NotDir);
    }
    // A real write catches ACL and cloud-sync restrictions that permission metadata misses.
    use std::io::Write;
    let probe = dir.join(format!(".corneta-write-test-{}", uuid::Uuid::new_v4()));
    let Ok(mut file) = std::fs::File::create_new(&probe) else {
        return DirCheck::problem(DirProblem::ReadOnly);
    };
    let written = file.write_all(b"corneta");
    drop(file);
    if std::fs::remove_file(probe).is_err() || written.is_err() {
        return DirCheck::problem(DirProblem::ReadOnly);
    }
    DirCheck::healthy(&dir.to_string_lossy(), free_bytes(dir))
}

pub fn file_names(dir: &Path) -> Vec<String> {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return vec![];
    };
    entries
        .flatten()
        .filter_map(|e| e.file_name().to_str().map(str::to_owned))
        .collect()
}

/// Returns zero on failure; growth detection also works when FFmpeg progress is absent.
pub fn file_len(path: &Path) -> u64 {
    std::fs::metadata(path).map(|m| m.len()).unwrap_or(0)
}

/// An empty setting selects the local session directory, keeping exported profiles portable.
pub fn resolve_dir(app: &AppHandle, configured: &str) -> Option<PathBuf> {
    let trimmed = configured.trim();
    if !trimmed.is_empty() {
        let p = PathBuf::from(trimmed);
        if p.is_dir() {
            return Some(p);
        }
        // Never silently recreate or substitute a missing user-selected directory.
        log::warn!(
            "recording: configured directory unavailable: {}",
            p.display()
        );
        return None;
    }
    session::sessions_dir(app)
}

#[test]
fn concurrent_checks_preserve_existing_files() {
    let dir = std::env::temp_dir().join(uuid::Uuid::new_v4().to_string());
    std::fs::create_dir(&dir).unwrap();
    let sentinel = dir.join(".corneta-write-test");
    std::fs::write(&sentinel, b"original").unwrap();
    std::thread::scope(|s| {
        for _ in 0..4 {
            s.spawn(|| assert!(check_dir(&dir).ok));
        }
    });
    assert_eq!(std::fs::read(&sentinel).unwrap(), b"original");
    assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 1);
    std::fs::remove_file(sentinel).unwrap();
    std::fs::remove_dir(dir).unwrap();
}
