use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

const AUTOSTART_ENTRY: &str = "Corneta.desktop";

pub fn executable(app: &AppHandle) -> io::Result<PathBuf> {
    match app.env().appimage {
        Some(path) => Ok(path.into()),
        None => std::env::current_exe(),
    }
}

pub fn quoted_exec(path: &Path) -> io::Result<String> {
    let value = path
        .to_str()
        .filter(|value| !value.contains(['\r', '\n', '\t', '=']))
        .ok_or_else(|| io::Error::other("Invalid desktop launcher path"))?;
    // Desktop entries unescape the value before unquoting Exec.
    let quoted = value
        .replace('\\', r"\\\\")
        .replace('"', r#"\\""#)
        .replace('$', r"\\$")
        .replace('\u{60}', "\\\\\u{60}")
        .replace('%', "%%");
    Ok(format!("\"{quoted}\""))
}

pub fn set_autostart(app: &AppHandle, enabled: bool) -> io::Result<()> {
    let config = app.path().config_dir().map_err(io::Error::other)?;
    let home = app.path().home_dir().map_err(io::Error::other)?;
    let directory = config.join("autostart");
    let entry = directory.join(AUTOSTART_ENTRY);
    let legacy = home.join(".config/autostart").join(AUTOSTART_ENTRY);
    let launcher = enabled
        .then(|| quoted_exec(&executable(app)?))
        .transpose()?;
    remove_legacy_entry(&entry, &legacy)?;
    match launcher {
        Some(launcher) => write_autostart(&directory, &launcher),
        None => remove_entry(&entry),
    }
}

fn write_autostart(directory: &Path, executable: &str) -> io::Result<()> {
    fs::create_dir_all(directory)?;
    let mut pending = tempfile::NamedTempFile::new_in(directory)?;
    // GIO looks up the first Exec token before expanding literal percent escapes.
    writeln!(
        pending,
        "[Desktop Entry]\nType=Application\nName=Corneta\nExec=env -- {executable} {}\nStartupNotify=false\nTerminal=false",
        crate::AUTOSTART_ARG
    )?;
    pending
        .persist(directory.join(AUTOSTART_ENTRY))
        .map_err(|error| error.error)?;
    Ok(())
}

fn remove_legacy_entry(entry: &Path, legacy: &Path) -> io::Result<()> {
    if entry == legacy {
        return Ok(());
    }
    // auto-launch wrote to ~/.config even when XDG_CONFIG_HOME pointed elsewhere.
    match fs::read_to_string(legacy) {
        Ok(contents)
            if contents
                .lines()
                .any(|line| line == "Comment=Corneta startup script") =>
        {
            remove_entry(legacy)
        }
        Ok(_) => Ok(()),
        Err(error)
            if matches!(
                error.kind(),
                io::ErrorKind::NotFound | io::ErrorKind::InvalidData
            ) =>
        {
            Ok(())
        }
        Err(error) => Err(error),
    }
}

fn remove_entry(entry: &Path) -> io::Result<()> {
    match fs::remove_file(entry) {
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
        result => result,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn autostart_exec_keeps_an_appimage_path_with_spaces_and_a_literal_percent() {
        let root = tempfile::tempdir().unwrap();
        let directory = root.path().join("xdg/autostart");
        let launcher = quoted_exec(Path::new("/home/user/100% local/Corneta.AppImage")).unwrap();
        write_autostart(&directory, &launcher).unwrap();
        let entry = directory.join(AUTOSTART_ENTRY);
        let contents = fs::read_to_string(&entry).unwrap();
        assert!(contents
            .contains("\nExec=env -- \"/home/user/100%% local/Corneta.AppImage\" --autostart\n"));
        remove_entry(&entry).unwrap();
        remove_entry(&entry).unwrap();
        assert!(!entry.exists());
    }

    #[test]
    fn migration_only_removes_entries_written_by_the_old_plugin() {
        let root = tempfile::tempdir().unwrap();
        let legacy = root.path().join("legacy.desktop");
        let entry = root.path().join(AUTOSTART_ENTRY);
        fs::write(&legacy, "[Desktop Entry]\nName=My Corneta launcher\n").unwrap();
        remove_legacy_entry(&entry, &legacy).unwrap();
        assert!(legacy.exists());
        fs::write(&legacy, "[Desktop Entry]\nComment=Corneta startup script\n").unwrap();
        remove_legacy_entry(&entry, &legacy).unwrap();
        assert!(!legacy.exists());
    }
}
