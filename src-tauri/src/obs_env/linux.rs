use super::{ini_value, read_settings_from, read_small, ObsEnvironment};
use std::env;
use std::fs;
use std::os::unix::fs::{MetadataExt, PermissionsExt};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};

const FLATPAK_ID: &str = "com.obsproject.Studio";
const FLATPAK_DESKTOP_FILE: &str = "applications/com.obsproject.Studio.desktop";

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Installation {
    Native,
    Flatpak,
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

fn launch() -> Option<Launch> {
    if let Some(program) = find_program("obs") {
        return Some(Launch {
            installation: Installation::Native,
            program,
        });
    }
    flatpak_installed()
        .then(|| find_program("flatpak"))
        .flatten()
        .map(|program| Launch {
            installation: Installation::Flatpak,
            program,
        })
}

#[derive(Default)]
struct RunningInstallations {
    native: bool,
    flatpak: bool,
}

impl RunningInstallations {
    fn any(&self) -> bool {
        self.native || self.flatpak
    }

    fn preferred(&self, installed: Option<Installation>) -> Option<Installation> {
        match (self.native, self.flatpak) {
            (true, true) => None,
            (true, false) => Some(Installation::Native),
            (false, true) => Some(Installation::Flatpak),
            (false, false) => installed.or(Some(Installation::Native)),
        }
    }
}

fn running_installations() -> RunningInstallations {
    let mut system = sysinfo::System::new();
    system.refresh_processes_specifics(
        sysinfo::ProcessesToUpdate::All,
        true,
        sysinfo::ProcessRefreshKind::nothing(),
    );
    // SAFETY: reading the effective UID takes no pointers and cannot fail.
    let uid = unsafe { libc::geteuid() };
    let mut found = RunningInstallations::default();
    for (pid, process) in system.processes() {
        if process.name() != "obs" {
            continue;
        }
        let proc = PathBuf::from("/proc").join(pid.as_u32().to_string());
        if !fs::metadata(&proc).is_ok_and(|entry| entry.uid() == uid) {
            continue;
        }
        if read_small(&proc.join("root/.flatpak-info")).is_some_and(|metadata| {
            ini_value(&metadata, "[Application]", "name") == Some(FLATPAK_ID)
        }) {
            found.flatpak = true;
        } else if fs::read_link(proc.join("exe")).is_ok_and(|exe| {
            exe.file_name()
                .is_some_and(|name| name == "obs" || name == "obs (deleted)")
        }) {
            found.native = true;
        }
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
    }
}

fn selected_config(
    running: &RunningInstallations,
    installed: Option<Installation>,
) -> Option<PathBuf> {
    let installation = running.preferred(installed)?;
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
        installed: running.any() || installed.is_some(),
        running: running.any(),
        streamlabs: false,
        websocket_enabled: settings.as_ref().map(|s| s.enabled),
        websocket_port: settings.as_ref().map(|s| s.port),
        auth_required: settings.as_ref().map(|s| s.auth_required),
    }
}

pub(crate) fn spawn() -> Result<Child, String> {
    let launch = launch().ok_or_else(|| "obs_not_installed".to_string())?;
    let mut command = Command::new(launch.program);
    if launch.installation == Installation::Flatpak {
        command.args(["run", FLATPAK_ID]);
    }
    command
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "obs_launch_failed".to_string())
}

pub fn open() -> Result<(), String> {
    let mut child = spawn()?;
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
    fn a_running_installation_takes_precedence_without_guessing_when_both_run() {
        let mut active = RunningInstallations {
            native: false,
            flatpak: true,
        };
        assert_eq!(
            active.preferred(Some(Installation::Native)),
            Some(Installation::Flatpak)
        );
        active.native = true;
        assert_eq!(active.preferred(Some(Installation::Native)), None);
        active.flatpak = false;
        assert_eq!(
            active.preferred(Some(Installation::Flatpak)),
            Some(Installation::Native)
        );
        assert_eq!(
            RunningInstallations::default().preferred(Some(Installation::Flatpak)),
            Some(Installation::Flatpak)
        );
    }
}
