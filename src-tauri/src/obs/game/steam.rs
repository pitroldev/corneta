//! The Steam game that is running. On Wayland OBS does not say which window it captures, and neither does
//! the plugin that captures games.

use std::path::{Path, PathBuf};

/// Where Steam lives under the home folder: its own installer, Flatpak and Snap.
const INSTALLS: [&str; 4] = [
    ".steam/steam",
    ".local/share/Steam",
    ".var/app/com.valvesoftware.Steam/.local/share/Steam",
    "snap/steam/common/.local/share/Steam",
];

#[cfg(target_os = "linux")]
pub(super) fn running_game() -> Option<String> {
    let home = PathBuf::from(std::env::var_os("HOME")?);
    name_of(&home, running(Path::new("/proc"))?)
}

fn running(processes: &Path) -> Option<u32> {
    std::fs::read_dir(processes)
        .ok()?
        .flatten()
        .find_map(|process| {
            let command = std::fs::read(process.path().join("cmdline")).ok()?;
            game_in(&command)
        })
}

/// Steam opens every game with `reaper SteamLaunch AppId=… -- …`.
fn game_in(command: &[u8]) -> Option<u32> {
    let mut words = command.split(|byte| *byte == 0);
    words.find(|word| *word == b"SteamLaunch")?;
    words.take_while(|word| *word != b"--").find_map(|word| {
        str::from_utf8(word.strip_prefix(b"AppId=")?)
            .ok()?
            .parse()
            .ok()
    })
}

fn name_of(home: &Path, game: u32) -> Option<String> {
    INSTALLS
        .iter()
        .map(|install| home.join(install))
        .flat_map(|install| {
            let others = std::fs::read_to_string(install.join("steamapps/libraryfolders.vdf"));
            let others = values(&others.unwrap_or_default(), "path");
            std::iter::once(install).chain(others.into_iter().map(PathBuf::from))
        })
        .find_map(|library| {
            let game = library.join(format!("steamapps/appmanifest_{game}.acf"));
            let game = std::fs::read_to_string(game).ok()?;
            values(&game, "name").into_iter().next()
        })
}

/// What a key holds in Valve's files, which have one `"key" "value"` on each line.
fn values(text: &str, key: &str) -> Vec<String> {
    let value = |line: &str| {
        let line = line.trim().strip_prefix('"')?;
        let value = line.strip_prefix(key)?.strip_prefix('"')?;
        let value = value.trim().strip_prefix('"')?.strip_suffix('"')?;
        Some(value.replace("\\\"", "\"").replace("\\\\", "\\"))
    };
    text.lines().filter_map(value).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const LAUNCH: &[u8] = b"/home/me/.local/share/Steam/ubuntu12_32/reaper\0SteamLaunch\0\
        AppId=1245620\0--\0/games/steamapps/common/ELDEN RING/Game/eldenring.exe\0AppId=7\0";

    fn write(file: PathBuf, text: impl AsRef<[u8]>) {
        std::fs::create_dir_all(file.parent().unwrap()).unwrap();
        std::fs::write(file, text).unwrap();
    }

    #[test]
    fn only_the_command_steam_opens_games_with_counts() {
        assert_eq!(game_in(LAUNCH), Some(1_245_620));
        for other in [
            &b"/usr/bin/steam\0AppId=1245620\0"[..],
            b"reaper\0SteamLaunch\0--\0AppId=1245620\0",
            b"reaper\0SteamLaunch\0AppId=game\0",
            b"",
        ] {
            assert_eq!(game_in(other), None);
        }
    }

    #[test]
    fn a_game_on_another_disk_has_its_name_there() {
        let root = tempfile::tempdir().unwrap();
        let (home, disk) = (root.path().join("home"), root.path().join("games"));
        write(root.path().join("proc/1/cmdline"), "/sbin/init\0");
        write(root.path().join("proc/4321/cmdline"), LAUNCH);
        let path = disk.to_str().unwrap().replace('\\', "\\\\");
        write(
            home.join(
                ".var/app/com.valvesoftware.Steam/.local/share/Steam/steamapps/libraryfolders.vdf",
            ),
            format!(
                "\"libraryfolders\"\n{{\n\t\"0\"\n\t{{\n\t\t\"path\"\t\t\"{path}\"\n\t}}\n}}\n"
            ),
        );
        write(
            disk.join("steamapps/appmanifest_1245620.acf"),
            "\"AppState\"\n{\n\t\"appid\"\t\t\"1245620\"\n\t\"name\"\t\t\"ELDEN RING \\\"GOTY\\\"\"\n}\n",
        );
        let game = running(&root.path().join("proc")).unwrap();
        assert_eq!(name_of(&home, game).as_deref(), Some("ELDEN RING \"GOTY\""));
        assert_eq!(name_of(&home, 7), None);
    }
}
