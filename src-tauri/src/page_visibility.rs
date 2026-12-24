//! WebView2 receives no message when its top-level window is minimized or hidden, so without this it
//! keeps drawing a page nobody can see at the monitor's refresh rate during the whole live.
//! WKWebView and WebKitGTK follow their window on their own.
//!
//! A hidden page must still react at once: global shortcuts pass through it, and so do start and stop
//! from the phone. Chromium would slow its timers and leave it only idle CPU time, so the main window's
//! `additionalBrowserArgs` turn both off. WKWebView would suspend the page, also when another window
//! covers it, so `backgroundThrottling` turns that off.

#[cfg(windows)]
static KEPT_VISIBLE: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

/// Chromium loads no sound in a hidden page that never played any, so the question reader needs the
/// main page to stay visible while it is on.
#[cfg(windows)]
pub fn keep_visible(main: &tauri::WebviewWindow, keep: bool) {
    KEPT_VISIBLE.store(keep, std::sync::atomic::Ordering::Relaxed);
    sync(main);
}

#[cfg(windows)]
pub fn sync(window: &tauri::WebviewWindow) {
    let kept = window.label() == "main" && KEPT_VISIBLE.load(std::sync::atomic::Ordering::Relaxed);
    let seen = window.is_visible().unwrap_or(true) && !window.is_minimized().unwrap_or(false);
    set(window, kept || seen);
}

#[cfg(windows)]
pub fn set(window: &tauri::WebviewWindow, seen: bool) {
    // SAFETY: `with_webview` runs on the thread that owns the controller.
    let _ = window.with_webview(move |webview| unsafe {
        let controller = webview.controller();
        let mut current = Default::default();
        if controller.IsVisible(&mut current).is_err() || current.as_bool() != seen {
            let _ = controller.SetIsVisible(seen);
        }
    });
}

#[cfg(not(windows))]
pub fn keep_visible(_main: &tauri::WebviewWindow, _keep: bool) {}

#[cfg(not(windows))]
pub fn sync(_window: &tauri::WebviewWindow) {}

#[cfg(not(windows))]
pub fn set(_window: &tauri::WebviewWindow, _seen: bool) {}

#[cfg(test)]
mod tests {
    #[test]
    fn a_hidden_page_keeps_its_timers_and_its_share_of_the_cpu() {
        let config: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        let args = config["app"]["windows"][0]["additionalBrowserArgs"]
            .as_str()
            .unwrap();
        for expected in [
            "--disable-renderer-backgrounding",
            "--disable-background-timer-throttling",
            // wry stops passing its own arguments once any are configured.
            "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection",
            "--autoplay-policy=no-user-gesture-required",
        ] {
            assert!(args.split(' ').any(|arg| arg == expected), "{expected}");
        }
        assert_eq!(
            config["app"]["windows"][0]["backgroundThrottling"],
            "disabled"
        );
        // A platform file replaces the whole list of windows.
        for platform in [
            include_str!("../tauri.macos.conf.json"),
            include_str!("../tauri.linux.conf.json"),
        ] {
            let platform: serde_json::Value = serde_json::from_str(platform).unwrap();
            assert!(platform["app"]["windows"].is_null());
        }
    }
}
