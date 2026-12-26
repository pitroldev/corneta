//! A window manager of X11 puts a game in full screen above every window that it manages, so over a game
//! the chat stops being one of them.

use std::cell::Cell;
use std::time::Duration;

use gtk::cairo::Region;
use gtk::gdk::WindowState;
use gtk::prelude::*;
use tauri::WebviewWindow;
use x11rb::connection::Connection as _;
use x11rb::protocol::xproto::{AtomEnum, ConnectionExt as _, MapState, Window};
use x11rb::rust_connection::RustConnection;

use crate::game_chat::corner::{self, Area, Front};

#[derive(Clone, Copy)]
struct Place {
    at: (i32, i32),
    size: (i32, i32),
}

thread_local! {
    /// Where the chat was over the last game.
    static OVER_GAME: Cell<Option<Place>> = const { Cell::new(None) };
}

/// Takes the chat off the screen and waits until its window manager lets go of it, because one that is
/// still in its frame would come back there.
pub async fn withdraw(window: &WebviewWindow) -> Result<(), String> {
    let find = |window: &WebviewWindow| Ok(id(&window.gtk_window()?));
    let known = crate::game_chat::on_main_thread(window, find).await?;
    let known = known.zip(x11rb::connect(None).ok());
    let covered = known
        .as_ref()
        .is_some_and(|(id, (connection, _))| is_covered(connection, *id).unwrap_or(false));
    let hidden = crate::game_chat::on_main_thread(window, move |window| hide(window, covered));
    let (true, Some((id, (connection, _)))) = (hidden.await?, known) else {
        return Ok(());
    };
    for _ in 0..50 {
        if is_free(&connection, id).unwrap_or(true) {
            break;
        }
        tokio::time::sleep(Duration::from_millis(10)).await;
    }
    Ok(())
}

fn id(chat: &gtk::ApplicationWindow) -> Option<Window> {
    let surface = chat.window().and_downcast::<gdkx11::X11Window>()?;
    Window::try_from(surface.xid()).ok()
}

/// i3 and others take the windows behind a game in full screen off the screen, never show one that opens
/// there, and give them another size.
fn is_covered(connection: &RustConnection, window: Window) -> Option<bool> {
    let look = connection
        .get_window_attributes(window)
        .ok()?
        .reply()
        .ok()?;
    Some(look.map_state != MapState::VIEWABLE)
}

/// Whether there was a window to hide: a new one did not appear yet.
fn hide(window: &WebviewWindow, covered: bool) -> tauri::Result<bool> {
    let chat = window.gtk_window()?;
    if !chat.is_visible() {
        let nobody_placed_it = chat.position() == (0, 0);
        if let (true, Some((x, y))) = (nobody_placed_it, corner::first(window)?) {
            chat.move_(x, y);
        }
        return Ok(false);
    }
    let minimized = |surface: gtk::gdk::Window| surface.state().contains(WindowState::ICONIFIED);
    let covered = covered && !chat.window().is_some_and(minimized);
    chat.deiconify();
    chat.unmaximize();
    let mut place = Place {
        at: chat.position(),
        size: chat.size(),
    };
    let over_game = crate::game_chat::is_on();
    if !over_game {
        OVER_GAME.set(Some(place));
    } else if let (true, Some(last)) = (covered, OVER_GAME.get()) {
        place = last;
        chat.resize(place.size.0, place.size.1);
    }
    let ((left, top), (width, height)) = (place.at, place.size);
    let at = Area {
        left,
        top,
        right: left + width,
        bottom: top + height,
    };
    let (x, y) = corner::settle(window, &at, over_game)?;
    chat.hide();
    // Without a place of its own, it would come back where the window manager or X11 likes.
    chat.move_(x, y);
    Ok(true)
}

fn is_free(connection: &RustConnection, window: Window) -> Option<bool> {
    let tree = connection.query_tree(window).ok()?.reply().ok()?;
    let managed = words(connection, window, "WM_STATE")
        .first()
        .is_some_and(|state| *state != 0);
    Some(tree.parent == tree.root && !managed)
}

/// Call this after `withdraw`.
pub fn restyle(window: &WebviewWindow, on: bool, on_top: bool) -> tauri::Result<()> {
    let chat = window.gtk_window()?;
    crate::game_chat::paint(window, !on)?;
    chat.realize();
    let surface = chat.window();
    if let Some(surface) = &surface {
        surface.set_override_redirect(on);
        if on {
            // i3 moves a window that it lets go of, and GTK only asks for a place or a size that it
            // thinks has changed: it would then wait for an answer that never comes, without drawing.
            let ((x, y), (width, height)) = (chat.position(), chat.size());
            surface.move_resize(x, y, width, height);
        }
    }
    let no_clicks = on.then(Region::create);
    chat.input_shape_combine_region(no_clicks.as_ref());
    chat.set_keep_above(on || on_top);
    // The game keeps the keyboard.
    chat.set_focus_on_map(false);
    chat.show_all();
    chat.set_focus_on_map(true);
    if let (true, Some(surface)) = (on, surface) {
        surface.raise();
    }
    Ok(())
}

pub fn bounds(window: &WebviewWindow) -> tauri::Result<Area> {
    let frame = crate::window_memory::frame(window).ok_or(tauri::Error::WindowNotFound)?;
    Ok(Area::from_points(
        frame.x,
        frame.y,
        frame.width,
        frame.height,
    ))
}

pub fn place(window: &WebviewWindow, x: i32, y: i32) -> tauri::Result<()> {
    window.gtk_window()?.move_(x, y);
    Ok(())
}

pub fn front(chat: &WebviewWindow) -> Option<Front> {
    let scale = chat.scale_factor().ok()?;
    let (connection, screen) = x11rb::connect(None).ok()?;
    let root = connection.setup().roots.get(screen)?.root;
    let window = *words(&connection, root, "_NET_ACTIVE_WINDOW").first()?;
    let at = connection.translate_coordinates(window, root, 0, 0).ok()?;
    let at = at.reply().ok()?;
    let size = connection.get_geometry(window).ok()?.reply().ok()?;
    let says = |property: &str, value: &str| {
        let value = atom(&connection, value);
        let values = words(&connection, window, property);
        value.is_some_and(|value| values.contains(&value))
    };
    let state = |value: &str| says("_NET_WM_STATE", value);
    let maximized = !state("_NET_WM_STATE_FULLSCREEN")
        && state("_NET_WM_STATE_MAXIMIZED_VERT")
        && state("_NET_WM_STATE_MAXIMIZED_HORZ");
    Some(Front {
        at: Area::from_points(
            f64::from(at.dst_x) / scale,
            f64::from(at.dst_y) / scale,
            f64::from(size.width) / scale,
            f64::from(size.height) / scale,
        ),
        ordinary: maximized || says("_NET_WM_WINDOW_TYPE", "_NET_WM_WINDOW_TYPE_DESKTOP"),
    })
}

fn atom(connection: &RustConnection, name: &str) -> Option<u32> {
    let atom = connection.intern_atom(true, name.as_bytes()).ok()?;
    Some(atom.reply().ok()?.atom).filter(|atom| *atom != x11rb::NONE)
}

fn words(connection: &RustConnection, window: Window, property: &str) -> Vec<u32> {
    let read = || {
        let property = atom(connection, property)?;
        let any = AtomEnum::ANY;
        let answer = connection.get_property(false, window, property, any, 0, 64);
        let words = answer.ok()?.reply().ok()?.value32()?.collect();
        Some(words)
    };
    read().unwrap_or_default()
}
