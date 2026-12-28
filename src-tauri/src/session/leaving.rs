//! The last step of a deletion: the files of a live leave the disk together, or none of them does.

use std::io;
#[cfg(any(test, not(windows)))]
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

use super::removing::Recording;
use super::store::DiskStore;

/// While it is open like this, nobody else can change the file or put another one in its place.
#[cfg(windows)]
type Guard = std::fs::File;

/// Nothing holds a file here, so a recording is looked at again right before it leaves.
#[cfg(not(windows))]
type Guard = Option<Recording>;

/// A file about to leave.
pub struct Held {
    path: PathBuf,
    guard: Guard,
}

impl Held {
    /// Fails with what would make deleting it fail, such as another program that has it open.
    pub fn new(path: &Path) -> io::Result<Self> {
        Ok(Self {
            guard: DiskStore::when_closed(path, hold)?,
            path: path.to_path_buf(),
        })
    }

    /// None when another file took its place.
    #[cfg(windows)]
    pub fn recording(recording: &Recording) -> io::Result<Option<Self>> {
        let mut held = Self::new(&recording.path)?;
        Ok(held.is(recording)?.then_some(held))
    }

    /// Looks at the file that leaves: by its path, a folder on the way there could lead to another one
    /// a moment later.
    #[cfg(windows)]
    fn is(&mut self, recording: &Recording) -> io::Result<bool> {
        if self.guard.metadata()?.file_type().is_symlink() {
            recording.is_there()
        } else {
            recording.is(&mut self.guard)
        }
    }

    /// None when another file took its place.
    #[cfg(not(windows))]
    pub fn recording(recording: &Recording) -> io::Result<Option<Self>> {
        if !recording.is_there()? {
            return Ok(None);
        }
        let held = Self::new(&recording.path)?;
        Ok(Some(Self {
            guard: Some(recording.clone()),
            ..held
        }))
    }
}

#[cfg(windows)]
fn hold(path: &Path) -> io::Result<Guard> {
    use std::os::windows::fs::OpenOptionsExt;
    use windows::Win32::Foundation::GENERIC_READ;
    use windows::Win32::Storage::FileSystem::{
        DELETE, FILE_FLAG_OPEN_REPARSE_POINT, FILE_SHARE_READ,
    };
    let mut options = std::fs::File::options();
    options
        .access_mode(GENERIC_READ.0 | DELETE.0)
        .share_mode(FILE_SHARE_READ.0);
    if path.symlink_metadata()?.file_type().is_symlink() {
        // A link leaves, and what it points to stays.
        options.custom_flags(FILE_FLAG_OPEN_REPARSE_POINT.0);
    }
    options.open(path)
}

/// Whether it can leave depends on its folder here, not on who has the file open.
#[cfg(not(windows))]
fn hold(path: &Path) -> io::Result<Guard> {
    let meta = std::fs::symlink_metadata(path)?;
    if meta.is_dir() {
        return Err(ErrorKind::IsADirectory.into());
    }
    #[cfg(target_os = "macos")]
    {
        use std::os::macos::fs::MetadataExt;
        // The Finder calls it "Locked".
        if meta.st_flags() & (libc::UF_IMMUTABLE | libc::SF_IMMUTABLE) != 0 {
            return Err(ErrorKind::PermissionDenied.into());
        }
    }
    let folder = path.parent().ok_or(ErrorKind::NotFound)?;
    tempfile::tempfile_in(folder)?;
    Ok(None)
}

/// Adds the name of the file to what went wrong with it.
pub fn about(path: &Path, error: &io::Error) -> io::Error {
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    io::Error::new(error.kind(), format!("{name} ({error})"))
}

/// `last_word` runs once all of them can leave and before any of them does. If it fails, they stay.
#[cfg(windows)]
pub fn delete_all(files: Vec<Held>, last_word: impl FnOnce() -> io::Result<()>) -> io::Result<()> {
    // A marked file only leaves once Corneta lets go of it, and until then it can still stay.
    let mut marked = Vec::new();
    let ready = files.iter().try_for_each(|held| {
        mark(&held.guard, true).map_err(|error| about(&held.path, &error))?;
        marked.push(held);
        Ok(())
    });
    let ready = ready.and_then(|()| last_word());
    if ready.is_err() {
        for held in marked {
            if let Err(error) = mark(&held.guard, false) {
                log::warn!("report: a file leaves without the others of its live: {error}");
            }
        }
    }
    ready
}

#[cfg(windows)]
fn mark(file: &Guard, leaves: bool) -> io::Result<()> {
    use windows::Win32::Foundation::{
        ERROR_INVALID_FUNCTION, ERROR_INVALID_PARAMETER, ERROR_NOT_SUPPORTED,
    };
    let unknown = [
        ERROR_INVALID_FUNCTION,
        ERROR_INVALID_PARAMETER,
        ERROR_NOT_SUPPORTED,
    ];
    match mark_as_ntfs(file, leaves) {
        Err(error)
            if unknown
                .iter()
                .any(|code| error.raw_os_error() == Some(code.0 as i32)) =>
        {
            mark_as_any(file, leaves)
        }
        done => done,
    }
}

/// Frees the name at once, even while someone is still reading the file.
#[cfg(windows)]
fn mark_as_ntfs(file: &Guard, leaves: bool) -> io::Result<()> {
    use windows::Win32::Storage::FileSystem::{
        FileDispositionInfoEx, FILE_DISPOSITION_FLAG_DELETE, FILE_DISPOSITION_FLAG_DO_NOT_DELETE,
        FILE_DISPOSITION_FLAG_IGNORE_READONLY_ATTRIBUTE, FILE_DISPOSITION_FLAG_POSIX_SEMANTICS,
        FILE_DISPOSITION_INFO_EX, FILE_DISPOSITION_INFO_EX_FLAGS,
    };
    let flags = if leaves {
        FILE_DISPOSITION_FLAG_DELETE.0
            | FILE_DISPOSITION_FLAG_POSIX_SEMANTICS.0
            | FILE_DISPOSITION_FLAG_IGNORE_READONLY_ATTRIBUTE.0
    } else {
        FILE_DISPOSITION_FLAG_DO_NOT_DELETE.0
    };
    let info = FILE_DISPOSITION_INFO_EX {
        Flags: FILE_DISPOSITION_INFO_EX_FLAGS(flags),
    };
    // SAFETY: This class takes this structure.
    unsafe { set(file, FileDispositionInfoEx, &info) }
}

/// For the drives in another format.
#[cfg(windows)]
fn mark_as_any(file: &Guard, leaves: bool) -> io::Result<()> {
    use windows::Win32::Storage::FileSystem::{FileDispositionInfo, FILE_DISPOSITION_INFO};
    let info = FILE_DISPOSITION_INFO { DeleteFile: leaves };
    // SAFETY: This class takes this structure.
    unsafe { set(file, FileDispositionInfo, &info) }
}

/// # Safety
/// `info` has to be the structure that `class` takes.
#[cfg(windows)]
unsafe fn set<T>(
    file: &Guard,
    class: windows::Win32::Storage::FileSystem::FILE_INFO_BY_HANDLE_CLASS,
    info: &T,
) -> io::Result<()> {
    use std::os::windows::io::AsRawHandle;
    use windows::Win32::Foundation::HANDLE;
    windows::Win32::Storage::FileSystem::SetFileInformationByHandle(
        HANDLE(file.as_raw_handle()),
        class,
        std::ptr::from_ref(info).cast(),
        std::mem::size_of::<T>() as u32,
    )
    .map_err(|_| io::Error::last_os_error())
}

/// `last_word` runs before any of them leaves. If it fails, they stay.
#[cfg(not(windows))]
pub fn delete_all(files: Vec<Held>, last_word: impl FnOnce() -> io::Result<()>) -> io::Result<()> {
    last_word()?;
    for Held { path, guard } in files {
        let there = guard.map_or(Ok(true), |recording| recording.is_there());
        let left = there.and_then(|same| {
            if same {
                DiskStore.remove_checked(&path)
            } else {
                Ok(())
            }
        });
        match left {
            Err(error) if error.kind() != ErrorKind::NotFound => {
                return Err(about(&path, &error));
            }
            _ => {}
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[cfg(windows)]
    use crate::session::tests::link_dir;

    fn files(names: [&str; 2]) -> (tempfile::TempDir, [PathBuf; 2]) {
        let dir = tempfile::tempdir().unwrap();
        let files = names.map(|name| {
            let path = dir.path().join(name);
            std::fs::write(&path, name).unwrap();
            path
        });
        (dir, files)
    }

    #[test]
    fn nothing_takes_the_place_of_a_file_that_is_about_to_leave() {
        let (_dir, [recorded, other]) = files(["recorded.mp4", "other.mp4"]);
        let recording = Recording::at(&recorded).unwrap();
        for in_place in [false, true] {
            std::fs::write(&recorded, "recorded.mp4").unwrap();
            std::fs::write(&other, "other.mp4").unwrap();
            let held = Held::recording(&recording).unwrap().unwrap();
            assert!(recording.is_there().unwrap(), "it can still be read");
            let replaced = if in_place {
                std::fs::write(&recorded, "other.mp4")
            } else {
                std::fs::rename(&other, &recorded)
            };
            assert_eq!(replaced.is_err(), cfg!(windows));
            delete_all(vec![held], || Ok(())).unwrap();
            let there = std::fs::read(&recorded).ok();
            assert_eq!(there, replaced.is_ok().then(|| b"other.mp4".to_vec()));
        }
    }

    #[cfg(windows)]
    #[test]
    fn the_file_that_leaves_is_the_one_that_was_looked_at() {
        let dir = tempfile::tempdir().unwrap();
        let [recorded, other] = ["recorded", "other"].map(|name| {
            let folder = dir.path().join(name);
            std::fs::create_dir(&folder).unwrap();
            std::fs::write(folder.join("live.mp4"), name).unwrap();
            folder
        });
        let folder = dir.path().join("folder");
        let leads_to = |target: &Path| {
            let _ = std::fs::remove_dir(&folder);
            assert!(link_dir(target, &folder));
        };
        leads_to(&recorded);
        let recording = Recording::at(&folder.join("live.mp4")).unwrap();
        for (leaves, looks, same) in [(&recorded, &other, true), (&other, &recorded, false)] {
            leads_to(leaves);
            let mut held = Held::new(&recording.path).unwrap();
            leads_to(looks);
            assert_eq!(held.is(&recording).unwrap(), same);
        }
    }

    #[test]
    fn nobody_can_keep_only_one_of_the_files() {
        let (_dir, paths) = files(["one.mp4", "two.mp4"]);
        let held = paths.clone().map(|path| Held::new(&path).unwrap());
        #[cfg(windows)]
        {
            use std::os::windows::fs::OpenOptionsExt;
            use windows::Win32::Storage::FileSystem::{FILE_SHARE_READ, FILE_SHARE_WRITE};
            let share = FILE_SHARE_READ | FILE_SHARE_WRITE;
            let mut player = std::fs::File::options();
            let late = player.read(true).share_mode(share.0).open(&paths[1]);
            assert!(late.is_err());
        }
        delete_all(held.into(), || Ok(())).unwrap();
        assert!(!paths.iter().any(|path| path.exists()));
    }

    #[test]
    fn none_of_them_leaves_when_the_last_word_is_no() {
        let (_dir, paths) = files(["one.mp4", "two.mp4"]);
        let held = paths.clone().map(|path| Held::new(&path).unwrap());
        let refused = delete_all(held.into(), || Err(ErrorKind::StorageFull.into()));
        assert_eq!(refused.unwrap_err().kind(), ErrorKind::StorageFull);
        for path in &paths {
            assert!(std::fs::read(path).is_ok(), "{}", path.display());
        }
    }

    #[cfg(windows)]
    #[test]
    fn one_that_cannot_leave_keeps_all_of_them() {
        let (_dir, paths) = files(["one.mp4", "two.mp4"]);
        let held = vec![
            Held::new(&paths[0]).unwrap(),
            Held {
                path: paths[1].clone(),
                // Without the right to delete it.
                guard: std::fs::File::open(&paths[1]).unwrap(),
            },
        ];
        let error = delete_all(held, || unreachable!()).unwrap_err();
        assert!(error.to_string().starts_with("two.mp4 ("), "{error}");
        assert_eq!(error.kind(), ErrorKind::PermissionDenied);
        for path in &paths {
            assert!(std::fs::read(path).is_ok(), "{}", path.display());
        }
    }

    #[cfg(windows)]
    #[test]
    fn a_marked_file_can_still_stay_until_it_is_let_go() {
        let (_dir, [path, _]) = files(["one.mp4", "two.mp4"]);
        let mut permissions = std::fs::metadata(&path).unwrap().permissions();
        for mark in [mark_as_ntfs, mark_as_any] {
            std::fs::write(&path, "one.mp4").unwrap();
            let held = Held::new(&path).unwrap();
            mark(&held.guard, true).unwrap();
            mark(&held.guard, false).unwrap();
            drop(held);
            assert_eq!(std::fs::read(&path).unwrap(), b"one.mp4");

            let held = Held::new(&path).unwrap();
            mark(&held.guard, true).unwrap();
            drop(held);
            assert!(!path.exists());
        }
        // The streamer asked for it, so a file that is read-only leaves too.
        std::fs::write(&path, "one.mp4").unwrap();
        permissions.set_readonly(true);
        std::fs::set_permissions(&path, permissions).unwrap();
        delete_all(vec![Held::new(&path).unwrap()], || Ok(())).unwrap();
        assert!(!path.exists());
    }

    #[test]
    fn only_a_file_that_is_there_can_leave() {
        let dir = tempfile::tempdir().unwrap();
        assert!(Held::new(dir.path()).is_err());
        assert!(dir.path().is_dir());
        let missing = Held::new(&dir.path().join("missing.mp4")).err().unwrap();
        assert_eq!(missing.kind(), ErrorKind::NotFound);
    }

    #[test]
    fn a_link_leaves_without_the_file_it_points_to() {
        let (dir, [recorded, _]) = files(["recorded.mp4", "other.mp4"]);
        let link = dir.path().join("link.mp4");
        #[cfg(windows)]
        let linked = std::os::windows::fs::symlink_file(&recorded, &link);
        #[cfg(unix)]
        let linked = std::os::unix::fs::symlink(&recorded, &link);
        if linked.is_err() {
            // Windows asks for more rights to make one, and the account in CI has them.
            assert!(std::env::var_os("CI").is_none(), "{linked:?}");
            return;
        }
        let recording = Recording::at(&link).unwrap();
        let held = Held::recording(&recording).unwrap().unwrap();
        delete_all(vec![held], || Ok(())).unwrap();
        assert!(link.symlink_metadata().is_err());
        assert_eq!(std::fs::read(&recorded).unwrap(), b"recorded.mp4");
    }
}
