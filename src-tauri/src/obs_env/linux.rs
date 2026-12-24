use super::{ini_value, read_settings_from, read_small, ObsEnvironment};
use std::env;
use std::fs;
use std::os::unix::fs::{MetadataExt, PermissionsExt};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};

const FLATPAK_ID: &str = "com.obsproject.Studio";
const FLATPAK_DESKTOP_FILE: &str = "applications/com.obsproject.Studio.desktop";
const SNAP_NAME: &str = "obs-studio";

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Installation {
    Native,
    Flatpak,
    Snap,
}

struct Launch {
    installation: Installation,
    program: PathBuf,
}

fn absolute_path(name: &str) -> Option<PathBuf> {
    env::var_os(name)
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
}

fn find_program(name: &str) -> Option<PathBuf> {
    let path = env::var_os("PATH")?;
    env::split_paths(&path)
        .filter(|directory| directory.is_absolute())
        .map(|directory| directory.join(name))
        .find(|path| {
            fs::metadata(path)
                .is_ok_and(|meta| meta.is_file() && meta.permissions().mode() & 0o111 != 0)
        })
}

fn flatpak_installed() -> bool {
    let user_data = absolute_path("XDG_DATA_HOME")
        .or_else(|| env::home_dir().map(|home| home.join(".local/share")));
    let user_root =
        absolute_path("FLATPAK_USER_DIR").or_else(|| user_data.map(|p| p.join("flatpak")));
    let system_root =
        absolute_path("FLATPAK_SYSTEM_DIR").unwrap_or_else(|| "/var/lib/flatpak".into());
    let data_dirs = env::var_os("XDG_DATA_DIRS");
    user_root
        .into_iter()
        .chain([system_root])
        .map(|root| root.join("exports/share"))
        .chain(
            data_dirs
                .as_deref()
                .into_iter()
                .flat_map(env::split_paths)
                .filter(|dir| dir.is_absolute()),
        )
        .any(|root| root.join(FLATPAK_DESKTOP_FILE).is_file())
}

/// Snap commands and their aliases are links to `snap` itself.
fn is_snap_command(program: &Path) -> bool {
    fs::canonicalize(program).is_ok_and(|target| target.ends_with("snap"))
}

fn launch() -> Option<Launch> {
    if let Some(program) = find_program("obs") {
        let installation = if is_snap_command(&program) {
            Installation::Snap
        } else {
            Installation::Native
        };
        return Some(Launch {
            installation,
            program,
        });
    }
    let flatpak = flatpak_installed()
        .then(|| find_program("flatpak"))
        .flatten()
        .map(|program| (Installation::Flatpak, program));
    flatpak
        .or_else(|| {
            find_program(SNAP_NAME)
                .filter(|program| is_snap_command(program))
                .map(|program| (Installation::Snap, program))
        })
        .map(|(installation, program)| Launch {
            installation,
            program,
        })
}

/// The installation whose settings apply, unless several run at once.
fn preferred(running: &[Installation], installed: Option<Installation>) -> Option<Installation> {
    match running {
        [] => installed.or(Some(Installation::Native)),
        [only] => Some(*only),
        _ => None,
    }
}

fn executable_installation(exe: &Path) -> Option<Installation> {
    let name = exe.file_name()?;
    if name != "obs" && name != "obs (deleted)" {
        return None;
    }
    let snap = exe
        .to_string_lossy()
        .contains(&format!("/snap/{SNAP_NAME}/"));
    Some(if snap {
        Installation::Snap
    } else {
        Installation::Native
    })
}

fn running_installations() -> Vec<Installation> {
    let mut system = sysinfo::System::new();
    system.refresh_processes_specifics(
        sysinfo::ProcessesToUpdate::All,
        true,
        sysinfo::ProcessRefreshKind::nothing(),
    );
    // SAFETY: reading the effective UID takes no pointers and cannot fail.
    let uid = unsafe { libc::geteuid() };
    let mut found = Vec::new();
    for (pid, process) in system.processes() {
        if process.name() != "obs" {
            continue;
        }
        let proc = PathBuf::from("/proc").join(pid.as_u32().to_string());
        if !fs::metadata(&proc).is_ok_and(|entry| entry.uid() == uid) {
            continue;
        }
        let flatpak = read_small(&proc.join("root/.flatpak-info")).is_some_and(|metadata| {
            ini_value(&metadata, "[Application]", "name") == Some(FLATPAK_ID)
        });
        let installation = if flatpak {
            Some(Installation::Flatpak)
        } else {
            fs::read_link(proc.join("exe"))
                .ok()
                .and_then(|exe| executable_installation(&exe))
        };
        found.extend(installation.filter(|installation| !found.contains(installation)));
    }
    found
}

fn configuration_root(
    installation: Installation,
    home: Option<&Path>,
    xdg_config: Option<PathBuf>,
) -> Option<PathBuf> {
    match installation {
        Installation::Native => xdg_config
            .filter(|path| path.is_absolute())
            .or_else(|| home.map(|path| path.join(".config")))
            .map(|root| root.join("obs-studio")),
        Installation::Flatpak => home.map(|path| {
            path.join(".var/app")
                .join(FLATPAK_ID)
                .join("config/obs-studio")
        }),
        Installation::Snap => home.map(|path| {
            path.join("snap")
                .join(SNAP_NAME)
                .join("common/.config/obs-studio")
        }),
    }
}

fn selected_config(running: &[Installation], installed: Option<Installation>) -> Option<PathBuf> {
    let installation = preferred(running, installed)?;
    configuration_root(
        installation,
        env::home_dir().as_deref(),
        absolute_path("XDG_CONFIG_HOME"),
    )
}

pub(super) fn config_dir() -> Option<PathBuf> {
    selected_config(
        &running_installations(),
        launch().map(|launch| launch.installation),
    )
}

pub fn environment() -> ObsEnvironment {
    let running = running_installations();
    let installed = launch().map(|launch| launch.installation);
    let settings = selected_config(&running, installed).and_then(|dir| read_settings_from(&dir));
    ObsEnvironment {
        installed: !running.is_empty() || installed.is_some(),
        running: !running.is_empty(),
        streamlabs: false,
        websocket_enabled: settings.as_ref().map(|s| s.enabled),
        websocket_port: settings.as_ref().map(|s| s.port),
        auth_required: settings.as_ref().map(|s| s.auth_required),
    }
}

pub(crate) fn spawn(focus: Option<String>) -> Result<Child, String> {
    let launch = launch().ok_or_else(|| "obs_not_installed".to_string())?;
    let mut command = Command::new(launch.program);
    if launch.installation == Installation::Flatpak {
        command.args(["run", FLATPAK_ID]);
    }
    crate::linux_desktop::restore_environment(&mut command);
    crate::linux_desktop::give_focus(&mut command, focus.as_deref());
    command
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "obs_launch_failed".to_string())
}

pub fn open(focus: Option<String>) -> Result<(), String> {
    let mut child = spawn(focus)?;
    std::thread::spawn(move || {
        let _ = child.wait();
    });
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn native_obs_honors_absolute_xdg_config_and_falls_back_to_home() {
        let home = Path::new("/home/fixture");
        assert_eq!(
            configuration_root(Installation::Native, Some(home), Some("/config".into())),
            Some("/config/obs-studio".into())
        );
        assert_eq!(
            configuration_root(Installation::Native, Some(home), Some("relative".into())),
            Some("/home/fixture/.config/obs-studio".into())
        );
    }

    #[test]
    fn flatpak_obs_uses_its_own_configuration_root() {
        assert_eq!(
            configuration_root(
                Installation::Flatpak,
                Some(Path::new("/home/fixture")),
                Some("/config".into())
            ),
            Some("/home/fixture/.var/app/com.obsproject.Studio/config/obs-studio".into())
        );
    }

    #[test]
    fn snap_obs_is_told_apart_by_its_command_its_process_and_its_settings() {
        let directory = tempfile::tempdir().unwrap();
        let snap = directory.path().join("snap");
        fs::write(&snap, "").unwrap();
        let command = directory.path().join(SNAP_NAME);
        std::os::unix::fs::symlink(&snap, &command).unwrap();
        let alias = directory.path().join("obs");
        std::os::unix::fs::symlink(&command, &alias).unwrap();
        assert!(is_snap_command(&command) && is_snap_command(&alias));
        assert!(!is_snap_command(Path::new("/usr/bin/env")));

        for (exe, installation) in [
            ("/usr/bin/obs", Some(Installation::Native)),
            ("/usr/bin/obs (deleted)", Some(Installation::Native)),
            (
                "/snap/obs-studio/1303/usr/bin/obs",
                Some(Installation::Snap),
            ),
            (
                "/var/lib/snapd/snap/obs-studio/1303/usr/bin/obs",
                Some(Installation::Snap),
            ),
            ("/usr/bin/obs-helper", None),
        ] {
            assert_eq!(
                executable_installation(Path::new(exe)),
                installation,
                "{exe}"
            );
        }
        assert_eq!(
            configuration_root(
                Installation::Snap,
                Some(Path::new("/home/fixture")),
                Some("/config".into())
            ),
            Some("/home/fixture/snap/obs-studio/common/.config/obs-studio".into())
        );
    }

    #[test]
    fn a_running_installation_takes_precedence_without_guessing_when_several_run() {
        use Installation::{Flatpak, Native, Snap};
        assert_eq!(preferred(&[Flatpak], Some(Native)), Some(Flatpak));
        assert_eq!(preferred(&[Native], Some(Flatpak)), Some(Native));
        assert_eq!(preferred(&[Snap], Some(Native)), Some(Snap));
        assert_eq!(preferred(&[Flatpak, Native], Some(Native)), None);
        assert_eq!(preferred(&[], Some(Flatpak)), Some(Flatpak));
        assert_eq!(preferred(&[], None), Some(Native));
    }
}
