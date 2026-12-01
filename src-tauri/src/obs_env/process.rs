use super::Running;
use std::path::{Path, PathBuf};

fn is_obs_process(name: &str) -> bool {
    name.eq_ignore_ascii_case("obs64.exe") || name.eq_ignore_ascii_case("obs")
}

/// Streamlabs Desktop kept the folder and executable names from when it was called Streamlabs OBS.
const STREAMLABS_EXECUTABLES: [&str; 4] = [
    "Streamlabs OBS.exe",
    "Streamlabs Desktop.exe",
    "Streamlabs Desktop",
    "Streamlabs OBS",
];

/// Streamlabs runs OBS's engine as a helper that is also called `obs64.exe`, inside its own
/// `obs-studio-node` folder.
fn is_streamlabs_engine(exe: &Path) -> bool {
    exe.to_string_lossy()
        .replace('\\', "/")
        .to_ascii_lowercase()
        .contains("/obs-studio-node/")
}

#[derive(Debug, PartialEq, Clone, Copy)]
enum Encoder {
    Obs,
    Streamlabs,
}

fn encoder_of(name: &str, exe: Option<&Path>) -> Option<Encoder> {
    if STREAMLABS_EXECUTABLES
        .iter()
        .any(|known| name.eq_ignore_ascii_case(known))
    {
        return Some(Encoder::Streamlabs);
    }
    if !is_obs_process(name) {
        return None;
    }
    // An unreadable path stays OBS: only a path inside Streamlabs' folder moves the engine there.
    Some(if exe.is_some_and(is_streamlabs_engine) {
        Encoder::Streamlabs
    } else {
        Encoder::Obs
    })
}

pub(super) fn running() -> Running {
    let mut system = sysinfo::System::new();
    system.refresh_processes_specifics(
        sysinfo::ProcessesToUpdate::All,
        true,
        sysinfo::ProcessRefreshKind::nothing(),
    );
    // The path costs a handle per process, so it is read only for the engines it tells apart.
    let engines: Vec<sysinfo::Pid> = system
        .processes()
        .iter()
        .filter(|(_, process)| is_obs_process(&process.name().to_string_lossy()))
        .map(|(pid, _)| *pid)
        .collect();
    if !engines.is_empty() {
        system.refresh_processes_specifics(
            sysinfo::ProcessesToUpdate::Some(&engines),
            false,
            sysinfo::ProcessRefreshKind::nothing().with_exe(sysinfo::UpdateKind::Always),
        );
    }
    let mut found = Running::default();
    for process in system.processes().values() {
        match encoder_of(&process.name().to_string_lossy(), process.exe()) {
            Some(Encoder::Obs) => found.obs = true,
            Some(Encoder::Streamlabs) => found.streamlabs = true,
            None => {}
        }
    }
    found
}

pub(super) fn streamlabs_installed() -> bool {
    ["ProgramFiles", "ProgramW6432"]
        .into_iter()
        .filter_map(std::env::var_os)
        .map(PathBuf::from)
        .any(|programs| {
            STREAMLABS_EXECUTABLES.iter().any(|exe| {
                programs
                    .join(exe.trim_end_matches(".exe"))
                    .join(exe)
                    .is_file()
            })
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_engine_streamlabs_bundles_is_not_obs() {
        let obs = Path::new(r"C:\Program Files\obs-studio\bin\64bit\obs64.exe");
        let bundled = Path::new(
            r"C:\Program Files\Streamlabs OBS\resources\app.asar.unpacked\node_modules\obs-studio-node\obs64.exe",
        );
        assert_eq!(encoder_of("obs64.exe", Some(obs)), Some(Encoder::Obs));
        assert_eq!(
            encoder_of("OBS64.EXE", Some(bundled)),
            Some(Encoder::Streamlabs)
        );
        assert_eq!(
            encoder_of("obs64.exe", None),
            Some(Encoder::Obs),
            "an unreadable path keeps the old answer"
        );
        for name in ["Streamlabs OBS.exe", "streamlabs desktop.exe"] {
            assert_eq!(encoder_of(name, None), Some(Encoder::Streamlabs));
        }
        for name in [
            "chrome.exe",
            "Streamlabs Chatbot.exe",
            "obs-browser-page.exe",
        ] {
            assert_eq!(encoder_of(name, None), None, "{name} is not an encoder");
        }
    }

    #[test]
    fn recognizes_the_obs_process_by_name() {
        assert!(is_obs_process("obs64.exe"));
        assert!(is_obs_process("OBS64.EXE"));
        assert!(is_obs_process("obs"));
        assert!(!is_obs_process("obs-browser-page.exe"));
        assert!(!is_obs_process("corneta.exe"));
    }
}
