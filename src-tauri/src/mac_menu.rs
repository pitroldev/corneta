//! The Mac menu bar. AppKit closes, minimizes and zooms a window through the buttons of a native title
//! bar, which Corneta's windows do not have, so these commands do here what the drawn buttons do.
use tauri::menu::{
    AboutMetadata, Menu, MenuEvent, MenuItem, PredefinedMenuItem as Native, Submenu,
    HELP_SUBMENU_ID, WINDOW_SUBMENU_ID,
};
use tauri::{AppHandle, Manager, Wry};

use crate::i18n::Msg;

const CLOSE: &str = "window-close";
const MINIMIZE: &str = "window-minimize";
const ZOOM: &str = "window-zoom";

/// Shows the menu bar in the current language.
pub fn show(app: &AppHandle) {
    if let Err(error) = build(app).and_then(|menu| app.set_menu(menu)) {
        log::warn!("menu bar: {error}");
    }
}

pub fn run(app: &AppHandle, event: MenuEvent) {
    let windows = app.webview_windows();
    let Some(window) = windows.values().find(|w| w.is_focused().unwrap_or(false)) else {
        return;
    };
    let done = match event.id.as_ref() {
        CLOSE => window.close(),
        MINIMIZE => window.minimize(),
        ZOOM if window.is_maximized().unwrap_or(false) => window.unmaximize(),
        ZOOM => window.maximize(),
        _ => return,
    };
    if let Err(error) = done {
        log::warn!("menu bar: {} failed: {error}", event.id.as_ref());
    }
}

fn build(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let info = app.package_info();
    let name = info.name.as_str();
    let about = AboutMetadata {
        name: Some(info.name.clone()),
        version: Some(info.version.to_string()),
        copyright: app.config().bundle.copyright.clone(),
        ..Default::default()
    };
    let line = || Native::separator(app);
    let command = |id: &str, text: Msg, keys| MenuItem::with_id(app, id, text.now(), true, keys);
    Menu::with_items(
        app,
        &[
            &Submenu::with_items(
                app,
                name,
                true,
                &[
                    &Native::about(app, Some(&Msg::MenuAbout { name }.now()), Some(about))?,
                    &line()?,
                    &Native::services(app, Some(&Msg::MenuServices.now()))?,
                    &line()?,
                    &Native::hide(app, Some(&Msg::MenuHide { name }.now()))?,
                    &Native::hide_others(app, Some(&Msg::MenuHideOthers.now()))?,
                    &Native::show_all(app, Some(&Msg::MenuShowAll.now()))?,
                    &line()?,
                    &Native::quit(app, Some(&Msg::MenuQuit { name }.now()))?,
                ],
            )?,
            &Submenu::with_items(
                app,
                Msg::MenuFile.now(),
                true,
                &[&command(CLOSE, Msg::MenuClose, Some("Cmd+W"))?],
            )?,
            &Submenu::with_items(
                app,
                Msg::MenuEdit.now(),
                true,
                &[
                    &Native::undo(app, Some(&Msg::MenuUndo.now()))?,
                    &Native::redo(app, Some(&Msg::MenuRedo.now()))?,
                    &line()?,
                    &Native::cut(app, Some(&Msg::MenuCut.now()))?,
                    &Native::copy(app, Some(&Msg::MenuCopy.now()))?,
                    &Native::paste(app, Some(&Msg::MenuPaste.now()))?,
                    &Native::select_all(app, Some(&Msg::MenuSelectAll.now()))?,
                ],
            )?,
            &Submenu::with_id_and_items(
                app,
                WINDOW_SUBMENU_ID,
                Msg::MenuWindow.now(),
                true,
                &[
                    &command(MINIMIZE, Msg::MenuMinimize, Some("Cmd+M"))?,
                    &command(ZOOM, Msg::MenuZoom, None)?,
                ],
            )?,
            &Submenu::with_id_and_items(app, HELP_SUBMENU_ID, Msg::MenuHelp.now(), true, &[])?,
        ],
    )
}
