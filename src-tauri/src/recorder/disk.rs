use std::io::Write;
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

#[cfg(any(target_os = "macos", target_os = "linux"))]
pub fn free_bytes(dir: &Path) -> Option<u64> {
    use std::ffi::CString;
    use std::mem::MaybeUninit;
    use std::os::unix::ffi::OsStrExt;

    let path = CString::new(dir.as_os_str().as_bytes()).ok()?;
    let mut stats = MaybeUninit::<libc::statvfs>::uninit();
    // SAFETY: the path is NUL-terminated and successful statvfs initializes the output.
    let stats = unsafe {
        if libc::statvfs(path.as_ptr(), stats.as_mut_ptr()) != 0 {
            return None;
        }
        stats.assume_init()
    };
    u64::try_from(u128::from(stats.f_bavail) * u128::from(stats.f_frsize)).ok()
}

#[cfg(not(any(windows, target_os = "macos", target_os = "linux")))]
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
    if tempfile::tempfile_in(dir)
        .and_then(|mut file| file.write_all(b"corneta"))
        .is_err()
    {
        return DirCheck::problem(DirProblem::ReadOnly);
    }
    DirCheck::healthy(
        &dir.to_string_lossy(),
        free_bytes(dir),
        volume_can_disconnect(dir),
    )
}

#[cfg(target_os = "macos")]
fn volume_can_disconnect(dir: &Path) -> bool {
    use std::ffi::CString;
    use std::os::unix::ffi::OsStrExt;
    unsafe extern "C" {
        fn corneta_volume_can_disconnect(path: *const libc::c_char) -> libc::c_int;
    }
    CString::new(dir.as_os_str().as_bytes()).is_ok_and(|path| {
        // SAFETY: Foundation reads the NUL-terminated path synchronously.
        unsafe { corneta_volume_can_disconnect(path.as_ptr()) != 0 }
    })
}

#[cfg(not(target_os = "macos"))]
fn volume_can_disconnect(_dir: &Path) -> bool {
    false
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
pub fn chosen_dir(app: &AppHandle, configured: &str) -> Option<PathBuf> {
    let configured = crate::config::media_directory(configured);
    if configured.is_empty() {
        return session::sessions_dir(app);
    }
    Some(PathBuf::from(configured))
}

pub fn resolve_dir(app: &AppHandle, configured: &str) -> Option<PathBuf> {
    let dir = chosen_dir(app, configured)?;
    if dir.is_dir() {
        return Some(dir);
    }
    // Never silently recreate or substitute a missing user-selected directory.
    log::warn!(
        "recording: configured directory unavailable: {}",
        dir.display()
    );
    None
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
