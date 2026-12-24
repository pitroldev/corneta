//! Where this copy of Corneta runs from. People open it straight from its disk image and move it around,
//! while updates and the login entry need a place that stays.
use std::ffi::CString;
use std::os::unix::ffi::OsStrExt;
use std::path::Path;
use tauri::{AppHandle, Manager};

use crate::i18n::Msg;

pub fn require_installed() -> Result<(), String> {
    match std::env::current_exe() {
        Ok(program) if is_read_only(&program) => Err(Msg::NotInstalled.now()),
        _ => Ok(()),
    }
}

/// Whether the login entry is missing or still opens the place where Corneta was before.
pub fn login_entry_is_outdated(app: &AppHandle) -> bool {
    let Ok(program) = std::env::current_exe().and_then(|path| path.canonicalize()) else {
        return false;
    };
    let Ok(home) = app.path().home_dir() else {
        return false;
    };
    let entry = home
        .join("Library/LaunchAgents")
        .join(format!("{}.plist", app.package_info().name));
    !is_read_only(&program) && !opens(&entry, &program)
}

fn opens(entry: &Path, program: &Path) -> bool {
    let program = format!("<string>{}</string>", program.display());
    std::fs::read_to_string(entry).is_ok_and(|entry| entry.contains(&program))
}

/// A disk image is read-only, and so is the place where macOS opens a download that nobody moved.
fn is_read_only(path: &Path) -> bool {
    let Ok(path) = CString::new(path.as_os_str().as_bytes()) else {
        return false;
    };
    let mut volume = std::mem::MaybeUninit::<libc::statfs>::uninit();
    // SAFETY: the path ends in NUL, and statfs fills the structure when it returns 0.
    unsafe {
        libc::statfs(path.as_ptr(), volume.as_mut_ptr()) == 0
            && volume.assume_init().f_flags & libc::MNT_RDONLY as u32 != 0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_read_only_volume_counts_as_not_installed() {
        assert!(is_read_only(Path::new("/System/Library")));
        assert!(!is_read_only(&std::env::temp_dir()));
        assert!(!is_read_only(Path::new("/missing/Corneta.app")));
    }

    #[test]
    fn a_login_entry_opens_only_the_copy_that_it_names() {
        let folder = tempfile::tempdir().unwrap();
        let entry = folder.path().join("Corneta.plist");
        let installed = Path::new("/Applications/Corneta.app/Contents/MacOS/corneta");
        assert!(!opens(&entry, installed));
        let arguments = format!("<string>{}</string>", installed.display());
        std::fs::write(&entry, arguments).unwrap();
        assert!(opens(&entry, installed));
        assert!(!opens(
            &entry,
            Path::new("/Users/me/Downloads/Corneta.app/Contents/MacOS/corneta")
        ));
    }
}
