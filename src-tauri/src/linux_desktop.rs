use std::cell::Cell;
use std::env;
use std::ffi::OsString;
use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::OnceLock;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager};
use x11rb::protocol::xproto::ConnectionExt as _;

const AUTOSTART_ENTRY: &str = "Corneta.desktop";

/// Holds the name of the variable that Corneta set. A restart passes both of them on.
const GRAPHICS_CHOICE: &str = "CORNETA_GRAPHICS";
const NO_GPU_BUFFERS: &str = "WEBKIT_DISABLE_DMABUF_RENDERER";
const NO_EXPLICIT_SYNC: &str = "__NV_DISABLE_EXPLICIT_SYNC";

/// Holds that Corneta set `GDK_BACKEND`. A restart passes both of them on.
const X11_CHOICE: &str = "CORNETA_X11";
const BACKENDS: &str = "GDK_BACKEND";

/// While this file exists, Corneta opens through X11 on Wayland.
static X11_FILE: OnceLock<PathBuf> = OnceLock::new();
/// What the file says when the next Corneta starts with the chat over the game.
const WITH_GAME_CHAT: &str = "game-chat";

/// GNOME only lets the chat stay over a game through X11, which the streamer accepts once. Must run
/// before GTK and the first thread, because it changes the environment. Answers whether Corneta opened
/// again to put the chat over the game.
pub fn prepare_display(identifier: &str) -> bool {
    if env::var_os(X11_CHOICE).is_some() {
        env::remove_var(X11_CHOICE);
        env::remove_var(BACKENDS);
    }
    let file = X11_FILE.get_or_init(|| {
        let config = gtk::glib::user_config_dir();
        config.join(identifier).join("x11")
    });
    let request = x11_request(file);
    if request.is_none() || !offers_x11(|name| env::var_os(name)) {
        return false;
    }
    // If X11 does not answer, GTK goes on to the second one.
    env::set_var(BACKENDS, "x11,wayland");
    env::set_var(X11_CHOICE, "1");
    request == Some(true)
}

/// Whether the file asks for X11, and if so, whether it wants the chat over the game this time.
fn x11_request(file: &Path) -> Option<bool> {
    let with_game_chat = fs::read_to_string(file).ok()? == WITH_GAME_CHAT;
    if with_game_chat {
        let _ = fs::write(file, "");
    }
    Some(with_game_chat)
}

/// Whether Corneta opens on Wayland, could open through X11, and nobody chose one of them.
fn offers_x11(variable: impl Fn(&str) -> Option<OsString>) -> bool {
    let filled = |name| variable(name).is_some_and(|value| !value.is_empty());
    filled("WAYLAND_DISPLAY") && filled("DISPLAY") && variable(BACKENDS).is_none()
}

/// Whether the next Corneta opens through X11, or `None` where that is not up to Corneta.
pub fn opens_through_x11() -> Option<bool> {
    let chosen = env::var_os(X11_CHOICE).is_some();
    (chosen || offers_x11(|name| env::var_os(name)))
        .then(|| X11_FILE.get().is_some_and(|file| file.exists()))
}

/// Applies the next time Corneta opens. The request is what `x11_request` answers then.
pub fn request_x11(request: Option<bool>) -> io::Result<()> {
    write_x11_request(X11_FILE.get().ok_or(io::ErrorKind::NotFound)?, request)
}

fn write_x11_request(file: &Path, request: Option<bool>) -> io::Result<()> {
    let Some(with_game_chat) = request else {
        return remove_entry(file);
    };
    fs::create_dir_all(file.parent().ok_or(io::ErrorKind::InvalidInput)?)?;
    fs::write(file, if with_game_chat { WITH_GAME_CHAT } else { "" })
}

/// Must run after `prepare_display`, whose choice it depends on, and before the first thread.
pub fn prepare_graphics() {
    if !Path::new("/proc/driver/nvidia/version").exists() {
        return;
    }
    // The Corneta that restarted this one may have opened on another kind of display.
    let inherited = graphics_variable();
    for name in [NO_GPU_BUFFERS, NO_EXPLICIT_SYNC] {
        if inherited.as_deref() == Some(name) {
            env::remove_var(name);
        }
    }
    env::remove_var(GRAPHICS_CHOICE);
    let webkit = tauri::webview_version().unwrap_or_default();
    if let Some(name) = nvidia_variable(|name| env::var_os(name), &webkit) {
        env::set_var(name, "1");
        env::set_var(GRAPHICS_CHOICE, name);
    }
}

pub fn graphics_variable() -> Option<String> {
    env::var(GRAPHICS_CHOICE).ok()
}

/// With NVIDIA's driver, a window of WebKitGTK stays empty on X11, and on Wayland the desktop ends the app at
/// the first frame: https://bugs.webkit.org/show_bug.cgi?id=280210
fn nvidia_variable(
    variable: impl Fn(&str) -> Option<OsString>,
    webkit: &str,
) -> Option<&'static str> {
    let chosen_by_the_user = [
        NO_GPU_BUFFERS,
        NO_EXPLICIT_SYNC,
        "WEBKIT_DISABLE_COMPOSITING_MODE",
        "WEBKIT_DMABUF_RENDERER_FORCE_SHM",
    ];
    if chosen_by_the_user
        .iter()
        .any(|name| variable(name).is_some())
    {
        return None;
    }
    // GDK opens the first backend of this list that it can, and prefers Wayland without one.
    let backends = variable(BACKENDS).unwrap_or_default();
    let x11 = backends
        .to_string_lossy()
        .split(',')
        .find(|name| matches!(*name, "x11" | "wayland" | "*"))
        == Some("x11");
    if x11 || variable("WAYLAND_DISPLAY").is_none() {
        return Some(NO_GPU_BUFFERS);
    }
    let mut version = webkit.split('.').map_while(|part| part.parse().ok());
    let version: [u32; 3] = std::array::from_fn(|_| version.next().unwrap_or(0));
    (version < [2, 54, 2]).then_some(NO_EXPLICIT_SYNC)
}

pub fn executable(app: &AppHandle) -> io::Result<PathBuf> {
    match app.env().appimage {
        Some(path) => Ok(path.into()),
        None => env::current_exe(),
    }
}

/// AppRun points libraries, plugins and data at the AppImage. A program of the system must not
/// inherit that: with this PYTHONHOME, OBS Studio closes as soon as it opens.
pub fn restore_environment(command: &mut Command) {
    if let Some(name) = graphics_variable() {
        command.env_remove(name).env_remove(GRAPHICS_CHOICE);
    }
    if env::var_os(X11_CHOICE).is_some() {
        command.env_remove(BACKENDS).env_remove(X11_CHOICE);
    }
    let Some(appdir) = env::var_os("APPDIR").filter(|dir| !dir.is_empty()) else {
        return;
    };
    // AppRun starts Corneta in a folder of the AppImage, which goes away with it.
    command.current_dir("/");
    for (name, value) in system_environment(env::vars_os(), Path::new(&appdir)) {
        match value {
            Some(value) => command.env(name, value),
            None => command.env_remove(name),
        };
    }
}

/// The variables to change so that nothing names the AppImage. `None` removes one.
fn system_environment(
    variables: impl IntoIterator<Item = (OsString, OsString)>,
    appdir: &Path,
) -> Vec<(OsString, Option<OsString>)> {
    variables
        .into_iter()
        .filter_map(|(name, value)| {
            if matches!(
                name.to_str(),
                Some(
                    "APPIMAGE"
                        | "ARGV0"
                        | "OWD"
                        | "GTK_THEME"
                        | "GST_REGISTRY_REUSE_PLUGIN_SCANNER"
                        | "PYTHONDONTWRITEBYTECODE"
                )
            ) {
                return Some((name, None));
            }
            let entries: Vec<_> = env::split_paths(&value).collect();
            if !entries.iter().any(|entry| entry.starts_with(appdir)) {
                return None;
            }
            let system = entries
                .into_iter()
                .filter(|entry| !entry.as_os_str().is_empty() && !entry.starts_with(appdir));
            let value = env::join_paths(system).ok().filter(|value| {
                // AppRun adds this one itself, and the default also covers /usr/local/share.
                !value.is_empty() && !(name == "XDG_DATA_DIRS" && value == "/usr/share")
            });
            Some((name, value))
        })
        .collect()
}

/// What a program needs to come to the front on Wayland. Without it, one that is already open stays behind.
pub fn focus_token(app: &AppHandle) -> Option<String> {
    let (sender, token) = std::sync::mpsc::channel();
    app.run_on_main_thread(move || {
        let _ = sender.send(activation_token());
    })
    .ok()?;
    token.recv_timeout(Duration::from_secs(1)).ok().flatten()
}

fn activation_token() -> Option<String> {
    use gtk::gio::{prelude::AppLaunchContextExt as _, AppInfo, AppInfoCreateFlags};

    if !uses_wayland() {
        return None;
    }
    let program =
        AppInfo::create_from_commandline("corneta", None, AppInfoCreateFlags::NONE).ok()?;
    let context = gtk::gdk::Display::default()?.app_launch_context()?;
    context.startup_notify_id(&program, &[]).map(Into::into)
}

pub fn give_focus(command: &mut Command, token: Option<&str>) {
    if let Some(token) = token {
        command
            .env("XDG_ACTIVATION_TOKEN", token)
            .env("DESKTOP_STARTUP_ID", token);
    }
}

/// Opens a link or a folder with the program that the desktop associates with it.
pub fn open(target: &str, focus: Option<String>) -> io::Result<()> {
    let mut failure = io::Error::from(io::ErrorKind::NotFound);
    for mut command in open::commands(target) {
        restore_environment(&mut command);
        give_focus(&mut command, focus.as_deref());
        command
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        match command.spawn() {
            Ok(mut child) => {
                std::thread::spawn(move || {
                    let _ = child.wait();
                });
                return Ok(());
            }
            Err(error) => failure = error,
        }
    }
    Err(failure)
}

/// GNOME draws no tray icons without an extension, and a window hidden there has no way back.
pub async fn has_tray() -> bool {
    let watcher = tokio::time::timeout(Duration::from_secs(1), notifier_watcher()).await;
    matches!(watcher, Ok(Ok(true))) || system_tray().unwrap_or(false)
}

async fn notifier_watcher() -> zbus::Result<bool> {
    let connection = zbus::Connection::session().await?;
    let bus = zbus::fdo::DBusProxy::new(&connection).await?;
    let name = "org.kde.StatusNotifierWatcher".try_into()?;
    Ok(bus.name_has_owner(name).await?)
}

/// i3bar, LXDE and other panels still draw icons through this older protocol.
fn system_tray() -> Result<bool, Box<dyn std::error::Error>> {
    let (connection, screen) = x11rb::connect(None)?;
    let name = format!("_NET_SYSTEM_TRAY_S{screen}");
    let tray = connection.intern_atom(false, name.as_bytes())?.reply()?;
    let owner = connection.get_selection_owner(tray.atom)?.reply()?.owner;
    Ok(owner != x11rb::NONE)
}

pub fn uses_wayland() -> bool {
    use gtk::gdk::prelude::DisplayExtManual as _;

    gtk::gdk::Display::default().is_some_and(|display| display.backend().is_wayland())
}

/// A Wayland desktop chooses where a window goes only when it appears, and KWin leaves the title bar
/// of one that is taller than the display outside.
pub fn place_again(window: &tauri::WebviewWindow) {
    if uses_wayland() {
        let _ = window.hide();
        let _ = window.show();
    }
}

/// WebKitGTK leaves the last frame on screen when the process of a page ends, and even the button that
/// closes the window is part of the page. On macOS, Tauri loads it again on its own.
pub fn reload_after_crash(window: &tauri::WebviewWindow) {
    use webkit2gtk::WebViewExt;

    let _ = window.with_webview(|webview| {
        let last = Cell::new(None::<Instant>);
        webview
            .inner()
            .connect_web_process_terminated(move |page, reason| {
                log::error!("page: its process ended: {reason:?}");
                // A page that ends right after loading would otherwise do so forever.
                let before = last.replace(Some(Instant::now()));
                if before.is_none_or(|at| at.elapsed() > Duration::from_secs(10)) {
                    page.reload();
                }
            });
    });
}

/// The menu where the desktop itself offers to keep the window on top.
pub fn open_window_menu(window: &tauri::WebviewWindow, x: f64, y: f64) -> tauri::Result<()> {
    use gtk::gdk::{Event, EventButton, EventType};
    use gtk::glib::translate::ToGlibPtr as _;
    use gtk::prelude::*;

    let Some(window) = window.gtk_window()?.window() else {
        return Ok(());
    };
    let pointer = window
        .display()
        .default_seat()
        .and_then(|seat| seat.pointer());
    // GTK reads the position from the click behind the request, and WebKit keeps that one to itself.
    let mut click = Event::new(EventType::ButtonPress);
    click.set_device(pointer.as_ref());
    if let Some(button) = click.downcast_mut::<EventButton>() {
        let button = button.as_mut();
        button.window = window.to_glib_full();
        (button.x, button.y) = (x, y);
        window.show_window_menu(&mut click);
    }
    Ok(())
}

/// GTK returns a name typed without its extension as it is, and FFmpeg then cannot tell the format.
pub fn with_extension(path: PathBuf, extension: &str) -> PathBuf {
    let named = path.with_added_extension(extension);
    // The dialog asked about replacing the typed name only.
    if path.extension().is_some() || named.exists() {
        return path;
    }
    named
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

    /// Reads from a list instead of the environment, which every test shares.
    fn given<'a>(variables: &'a [(&'a str, &'a str)]) -> impl Fn(&str) -> Option<OsString> + 'a {
        move |name: &str| {
            let found = variables.iter().find(|(known, _)| *known == name);
            found.map(|(_, value)| OsString::from(value))
        }
    }

    #[test]
    fn corneta_opens_through_x11_until_told_otherwise_but_with_the_chat_only_once() {
        let folder = tempfile::tempdir().unwrap();
        let file = folder.path().join("live.corneta.app/x11");
        assert_eq!(x11_request(&file), None);
        write_x11_request(&file, None).unwrap();
        write_x11_request(&file, Some(true)).unwrap();
        for with_game_chat in [true, false, false] {
            assert_eq!(x11_request(&file), Some(with_game_chat));
        }
        write_x11_request(&file, None).unwrap();
        assert_eq!(x11_request(&file), None);
        write_x11_request(&file, Some(false)).unwrap();
        assert_eq!(x11_request(&file), Some(false));
    }

    #[test]
    fn x11_is_an_offer_only_on_wayland_and_only_if_nobody_chose() {
        let (wayland, x11) = (("WAYLAND_DISPLAY", "wayland-0"), ("DISPLAY", ":0"));
        assert!(offers_x11(given(&[wayland, x11])));
        for others in [
            &[x11] as &[_],
            &[wayland],
            &[wayland, ("DISPLAY", "")],
            &[("WAYLAND_DISPLAY", ""), x11],
            &[wayland, x11, ("GDK_BACKEND", "wayland")],
            &[wayland, x11, ("GDK_BACKEND", "x11")],
        ] {
            assert!(!offers_x11(given(others)), "{others:?}");
        }
    }

    #[test]
    fn nvidia_gets_the_change_that_costs_least_on_each_desktop() {
        let picked =
            |variables: &[(&str, &str)], webkit: &str| nvidia_variable(given(variables), webkit);
        let wayland = ("WAYLAND_DISPLAY", "wayland-0");
        let (no_gpu, no_sync) = (
            Some("WEBKIT_DISABLE_DMABUF_RENDERER"),
            Some("__NV_DISABLE_EXPLICIT_SYNC"),
        );
        assert_eq!(picked(&[], "2.54.5"), no_gpu);
        assert_eq!(picked(&[("GDK_BACKEND", "wayland")], "2.54.5"), no_gpu);
        for backend in ["x11", "x11,wayland"] {
            let session = [wayland, ("GDK_BACKEND", backend)];
            assert_eq!(picked(&session, "2.52.6"), no_gpu, "{backend}");
        }
        for backend in ["", "wayland", "wayland,x11", "*"] {
            let session = [wayland, ("GDK_BACKEND", backend)];
            assert_eq!(picked(&session, "2.52.6"), no_sync, "{backend}");
            assert_eq!(picked(&session, "2.54.1"), no_sync, "{backend}");
            assert_eq!(picked(&session, ""), no_sync, "{backend}");
            assert_eq!(picked(&session, "2.54.2"), None, "{backend}");
            assert_eq!(picked(&session, "2.56.0"), None, "{backend}");
        }
        for chosen in [
            "WEBKIT_DISABLE_DMABUF_RENDERER",
            "WEBKIT_DMABUF_RENDERER_FORCE_SHM",
            "__NV_DISABLE_EXPLICIT_SYNC",
        ] {
            assert_eq!(picked(&[(chosen, "0")], "2.52.6"), None, "{chosen}");
            assert_eq!(picked(&[wayland, (chosen, "0")], "2.52.6"), None);
        }
    }

    #[test]
    fn system_programs_do_not_inherit_the_paths_of_the_appimage() {
        let environment = |variables: &[(&str, &str)]| -> Vec<(String, Option<String>)> {
            let variables = variables
                .iter()
                .map(|(name, value)| (OsString::from(name), OsString::from(value)));
            system_environment(variables, Path::new("/tmp/.mount_Corneta"))
                .into_iter()
                .map(|(name, value)| {
                    (
                        name.into_string().unwrap(),
                        value.map(|value| value.into_string().unwrap()),
                    )
                })
                .collect()
        };
        for (name, inherited, system) in [
            (
                "LD_LIBRARY_PATH",
                "/tmp/.mount_Corneta/usr/lib/:/tmp/.mount_Corneta/lib64/:/opt/driver/lib:",
                Some("/opt/driver/lib"),
            ),
            (
                "PATH",
                "/tmp/.mount_Corneta/usr/bin/:/usr/local/bin:/usr/bin",
                Some("/usr/local/bin:/usr/bin"),
            ),
            (
                "XDG_DATA_DIRS",
                "/tmp/.mount_Corneta/usr/share:/usr/share:/usr/share/gnome:/usr/share",
                Some("/usr/share:/usr/share/gnome:/usr/share"),
            ),
            (
                "XDG_DATA_DIRS",
                "/tmp/.mount_Corneta/usr/share/:/tmp/.mount_Corneta/usr/share:/usr/share:",
                None,
            ),
            ("PYTHONHOME", "/tmp/.mount_Corneta/usr/", None),
            ("GTK_PATH", "/tmp/.mount_Corneta//usr/lib/gtk-3.0", None),
            ("APPDIR", "/tmp/.mount_Corneta", None),
            ("APPIMAGE", "/home/user/Corneta.AppImage", None),
            ("GTK_THEME", "Adwaita:dark", None),
        ] {
            assert_eq!(
                environment(&[(name, inherited)]),
                [(name.to_owned(), system.map(str::to_owned))],
            );
        }
        assert_eq!(
            environment(&[
                ("HOME", "/home/user"),
                ("LD_LIBRARY_PATH", "/tmp/.mount_CornetaOther/usr/lib"),
                ("WAYLAND_DISPLAY", "wayland-0"),
            ]),
            []
        );
    }

    #[test]
    fn a_saved_file_gets_its_extension_without_replacing_another_one() {
        let root = tempfile::tempdir().unwrap();
        let typed = |name: &str| with_extension(root.path().join(name), "mp4");
        assert_eq!(typed("play"), root.path().join("play.mp4"));
        assert_eq!(typed("play.mp4"), root.path().join("play.mp4"));
        fs::write(root.path().join("play.mp4"), "").unwrap();
        assert_eq!(typed("play"), root.path().join("play"));
    }

    #[test]
    #[ignore = "requires a private session bus and X server without a tray"]
    fn the_tray_exists_only_while_the_desktop_draws_it() {
        use x11rb::connection::Connection as _;
        use x11rb::protocol::xproto::{CreateWindowAux, WindowClass};
        tauri::async_runtime::block_on(async {
            // Xvfb starts over, refusing connections, whenever its last client leaves.
            let (panel, screen) = x11rb::connect(None).unwrap();
            assert!(!has_tray().await);
            let desktop = zbus::Connection::session().await.unwrap();
            let watcher = "org.kde.StatusNotifierWatcher";
            desktop.request_name(watcher).await.unwrap();
            assert!(has_tray().await);
            desktop.release_name(watcher).await.unwrap();
            assert!(!has_tray().await);

            let window = panel.generate_id().unwrap();
            let root = panel.setup().roots[screen].root;
            let (class, options) = (WindowClass::INPUT_ONLY, CreateWindowAux::new());
            panel
                .create_window(0, window, root, 0, 0, 1, 1, 0, class, 0, &options)
                .unwrap();
            let name = format!("_NET_SYSTEM_TRAY_S{screen}");
            let tray = panel.intern_atom(false, name.as_bytes()).unwrap();
            let tray = tray.reply().unwrap().atom;
            panel
                .set_selection_owner(window, tray, x11rb::CURRENT_TIME)
                .unwrap()
                .check()
                .unwrap();
            assert!(has_tray().await);
        });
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
