//! On Wayland only the desktop decides where a window goes. KDE, COSMIC, Sway, Hyprland and others have a
//! layer above games in full screen for programs that ask with the layer shell protocol; GNOME has none.

use std::cell::{Cell, RefCell};
use std::ffi::{c_char, c_int, c_void, CStr};
use std::sync::OnceLock;

use gtk::cairo::Region;
use gtk::ffi::GtkWindow;
use gtk::glib::ffi::gboolean;
use gtk::glib::translate::ToGlibPtr as _;
use gtk::prelude::*;
use tauri::WebviewWindow;

/// Values of the public header of gtk-layer-shell.
const ABOVE_EVERYTHING: c_int = 3;
const LEFT: c_int = 0;
const RIGHT: c_int = 1;
const TOP: c_int = 2;
const BOTTOM: c_int = 3;
/// Over the panels too, which leave when a game fills the screen.
const WHOLE_SCREEN: c_int = -1;

/// Right side, lower half; clockwise from the upper right.
const CORNERS: [(bool, bool); 4] = [(true, false), (true, true), (false, true), (false, false)];

/// gtk-layer-shell, opened only when it is installed so that Corneta starts without it.
struct Shell {
    is_supported: unsafe extern "C" fn() -> gboolean,
    init_for_window: unsafe extern "C" fn(*mut GtkWindow),
    set_namespace: unsafe extern "C" fn(*mut GtkWindow, *const c_char),
    set_layer: unsafe extern "C" fn(*mut GtkWindow, c_int),
    set_anchor: unsafe extern "C" fn(*mut GtkWindow, c_int, gboolean),
    set_exclusive_zone: unsafe extern "C" fn(*mut GtkWindow, c_int),
}

impl Shell {
    fn open() -> Option<Self> {
        // SAFETY: loading the library has no effect of its own, and each name has the type it is given in the
        // public header, which never changes within this version of the library.
        unsafe {
            let library = libc::dlopen(c"libgtk-layer-shell.so.0".as_ptr(), libc::RTLD_NOW);
            if library.is_null() {
                return None;
            }
            Some(Self {
                is_supported: find(library, c"gtk_layer_is_supported")?,
                init_for_window: find(library, c"gtk_layer_init_for_window")?,
                set_namespace: find(library, c"gtk_layer_set_namespace")?,
                set_layer: find(library, c"gtk_layer_set_layer")?,
                set_anchor: find(library, c"gtk_layer_set_anchor")?,
                set_exclusive_zone: find(library, c"gtk_layer_set_exclusive_zone")?,
            })
        }
    }

    fn anchor(&self, surface: &gtk::Window, (right, lower): (bool, bool)) {
        let window = surface.to_glib_none().0;
        let edges = [
            (LEFT, !right),
            (RIGHT, right),
            (TOP, !lower),
            (BOTTOM, lower),
        ];
        for (edge, held) in edges {
            // SAFETY: the window is alive and belongs to the layer.
            unsafe { (self.set_anchor)(window, edge, held.into()) };
        }
    }
}

/// `T` must be the type of the function that has this name.
unsafe fn find<T>(library: *mut c_void, name: &CStr) -> Option<T> {
    const { assert!(size_of::<T>() == size_of::<*mut c_void>()) };
    // SAFETY: the library stays open, and a function pointer has the size of any other pointer.
    unsafe {
        let found = libc::dlsym(library, name.as_ptr());
        (!found.is_null()).then(|| std::mem::transmute_copy(&found))
    }
}

static SHELL: OnceLock<Option<Shell>> = OnceLock::new();

thread_local! {
    /// What the desktop draws above the game. It borrows the page of the chat, whose window stays hidden.
    static SURFACE: RefCell<Option<gtk::Window>> = const { RefCell::new(None) };
    static CORNER: Cell<usize> = const { Cell::new(0) };
}

/// Only on the main thread, once GTK runs.
pub fn supported() -> bool {
    let shell = SHELL.get_or_init(Shell::open);
    // SAFETY: GTK runs, and this is its thread.
    shell
        .as_ref()
        .is_some_and(|shell| unsafe { (shell.is_supported)() } != 0)
}

pub fn put_over(window: &WebviewWindow) -> tauri::Result<()> {
    let Some(shell) = SHELL.get().and_then(Option::as_ref) else {
        return Ok(());
    };
    let (chat, page) = (window.gtk_window()?, window.default_vbox()?);
    let (width, height) = chat.size();
    let surface = gtk::Window::new(gtk::WindowType::Toplevel);
    surface.set_size_request(width, height);
    // Without a visual that has transparency, the game would not show around the messages.
    surface.set_app_paintable(true);
    let visual = GtkWindowExt::screen(&surface).and_then(|screen| screen.rgba_visual());
    surface.set_visual(visual.as_ref());
    let native = surface.to_glib_none().0;
    // SAFETY: the window is alive and not realized yet, as the library asks.
    unsafe {
        (shell.init_for_window)(native);
        (shell.set_namespace)(native, c"corneta-chat".as_ptr());
        (shell.set_layer)(native, ABOVE_EVERYTHING);
        (shell.set_exclusive_zone)(native, WHOLE_SCREEN);
    }
    shell.anchor(&surface, CORNERS[CORNER.get()]);
    crate::game_chat::paint(window, false)?;
    chat.hide();
    chat.remove(&page);
    surface.add(&page);
    surface.show_all();
    // Clicks go through it, which GTK forgets when it is asked before the window shows. The layer never gets
    // the keyboard unless the program asks.
    surface.input_shape_combine_region(Some(&Region::create()));
    SURFACE.replace(Some(surface));
    Ok(())
}

pub fn take_back(window: &WebviewWindow) -> tauri::Result<()> {
    let Some(surface) = SURFACE.take() else {
        return Ok(());
    };
    let (chat, page) = (window.gtk_window()?, window.default_vbox()?);
    surface.remove(&page);
    chat.add(&page);
    // SAFETY: nothing else has this window, which is empty now.
    unsafe { surface.destroy() };
    Ok(())
}

/// Only over a game: nothing but the desktop places the normal window.
pub fn next_corner() -> bool {
    let shell = SHELL.get().and_then(Option::as_ref);
    SURFACE.with_borrow(|surface| {
        if let (Some(shell), Some(surface)) = (shell, surface) {
            CORNER.set((CORNER.get() + 1) % CORNERS.len());
            shell.anchor(surface, CORNERS[CORNER.get()]);
        }
    });
    in_upper_half()
}

pub fn in_upper_half() -> bool {
    let (_, lower) = CORNERS[CORNER.get()];
    !lower
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "needs libgtk-layer-shell0"]
    fn the_library_has_every_function_that_the_chat_uses() {
        assert!(super::Shell::open().is_some());
    }
}
