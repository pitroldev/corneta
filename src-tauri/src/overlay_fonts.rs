//! Fonts installed on the computer, by the names the browser inside OBS finds them with.

use tauri::AppHandle;

#[tauri::command]
pub async fn installed_fonts(app: AppHandle) -> Vec<String> {
    tidy(families(app).await)
}

/// Systems hide their own fonts behind a dot, and Windows marks sideways ones with an at sign.
fn tidy(mut names: Vec<String>) -> Vec<String> {
    names.retain(|name| !name.is_empty() && !name.starts_with(['.', '@']));
    names.sort_by_cached_key(|name| (name.to_lowercase(), name.clone()));
    names.dedup();
    names
}

#[cfg(windows)]
async fn families(_app: AppHandle) -> Vec<String> {
    let read = tauri::async_runtime::spawn_blocking(directwrite_families).await;
    match read {
        Ok(Ok(names)) => names,
        Ok(Err(error)) => {
            log::warn!("overlay: could not list the installed fonts: {error}");
            Vec::new()
        }
        Err(_) => Vec::new(),
    }
}

#[cfg(windows)]
fn directwrite_families() -> windows::core::Result<Vec<String>> {
    use windows::core::{w, BOOL};
    use windows::Win32::Graphics::DirectWrite::{
        DWriteCreateFactory, IDWriteFactory, IDWriteFontCollection, DWRITE_FACTORY_TYPE_SHARED,
    };

    let name_of = |fonts: &IDWriteFontCollection, family: u32| -> windows::core::Result<String> {
        // SAFETY: the family index is below the count, and both output buffers outlive the calls.
        unsafe {
            let names = fonts.GetFontFamily(family)?.GetFamilyNames()?;
            let (mut index, mut found) = (0, BOOL(0));
            names.FindLocaleName(w!("en-us"), &mut index, &mut found)?;
            let index = if found.as_bool() { index } else { 0 };
            // The length leaves out the terminator that GetString also writes.
            let mut name = vec![0u16; names.GetStringLength(index)? as usize + 1];
            names.GetString(index, &mut name)?;
            name.pop();
            Ok(String::from_utf16_lossy(&name))
        }
    };
    // SAFETY: the factory and the collection are reference counted, and the output pointer is valid.
    let fonts = unsafe {
        let factory: IDWriteFactory = DWriteCreateFactory(DWRITE_FACTORY_TYPE_SHARED)?;
        let mut fonts = None;
        factory.GetSystemFontCollection(&mut fonts, false)?;
        fonts
    };
    let Some(fonts) = fonts else {
        return Ok(Vec::new());
    };
    // SAFETY: a plain getter on a live collection.
    let count = unsafe { fonts.GetFontFamilyCount() };
    Ok((0..count)
        .filter_map(|family| name_of(&fonts, family).ok())
        .collect())
}

#[cfg(target_os = "macos")]
async fn families(_app: AppHandle) -> Vec<String> {
    unsafe extern "C" {
        fn corneta_font_families() -> *mut std::ffi::c_char;
    }
    tauri::async_runtime::spawn_blocking(|| {
        // SAFETY: the bridge returns null or an owned string from strdup, copied before it is freed.
        let names = unsafe {
            let names = corneta_font_families();
            if names.is_null() {
                return Vec::new();
            }
            let copied = std::ffi::CStr::from_ptr(names)
                .to_string_lossy()
                .into_owned();
            libc::free(names.cast());
            copied
        };
        names.lines().map(str::to_owned).collect()
    })
    .await
    .unwrap_or_default()
}

#[cfg(target_os = "linux")]
async fn families(app: AppHandle) -> Vec<String> {
    use gtk::pango::prelude::*;
    let (tx, rx) = tokio::sync::oneshot::channel();
    // GTK answers only on the main thread.
    let asked = app.run_on_main_thread(move || {
        let families = gtk::gdk::pango_context_get()
            .map(|context| context.list_families())
            .unwrap_or_default();
        let names = families.iter().map(|family| family.name().to_string());
        let _ = tx.send(names.collect());
    });
    if asked.is_err() {
        return Vec::new();
    }
    rx.await.unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_list_is_sorted_the_way_people_read_it() {
        let names = [
            "Verdana", ".SF NS", "arial", "@SimSun", "Arial", "", "Verdana",
        ];
        assert_eq!(
            tidy(names.map(String::from).into()),
            ["Arial", "arial", "Verdana"]
        );
    }

    #[cfg(windows)]
    #[test]
    fn windows_lists_the_fonts_it_ships_with() {
        let names = directwrite_families().unwrap();
        for name in ["Arial", "Segoe UI", "Consolas"] {
            assert!(names.iter().any(|n| n == name), "{name} is missing");
        }
    }
}
