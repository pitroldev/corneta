//! Permissions that the app's own page needs and that no prompt can ask for in time.

#[cfg(windows)]
fn is_app_origin(uri: &str) -> bool {
    uri.is_empty()
        || uri.starts_with("http://tauri.localhost")
        || uri.starts_with("https://tauri.localhost")
        || uri.starts_with("http://localhost")
        || uri.starts_with("http://127.0.0.1")
        || uri.starts_with("tauri://")
}

/// Grant Mesa media permissions before WebView2 can cache a denied prompt (tauri#5042).
#[cfg(windows)]
pub fn grant_page_permissions(window: &tauri::WebviewWindow) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2, ICoreWebView2PermissionRequestedEventArgs, COREWEBVIEW2_PERMISSION_KIND,
        COREWEBVIEW2_PERMISSION_KIND_CAMERA, COREWEBVIEW2_PERMISSION_KIND_MICROPHONE,
        COREWEBVIEW2_PERMISSION_STATE_ALLOW,
    };
    use webview2_com::{take_pwstr, PermissionRequestedEventHandler};

    // COM access stays on the WebView's owning thread.
    let _ = window.with_webview(move |webview| unsafe {
        let core = match webview.controller().CoreWebView2() {
            Ok(c) => c,
            Err(_) => return,
        };

        let handler = PermissionRequestedEventHandler::create(Box::new(
            move |_sender: Option<ICoreWebView2>,
                  args: Option<ICoreWebView2PermissionRequestedEventArgs>| {
                if let Some(args) = args {
                    let mut kind = COREWEBVIEW2_PERMISSION_KIND::default();
                    args.PermissionKind(&mut kind)?;
                    if kind == COREWEBVIEW2_PERMISSION_KIND_CAMERA
                        || kind == COREWEBVIEW2_PERMISSION_KIND_MICROPHONE
                    {
                        // Infer PWSTR from webview2-com's windows version, not this crate's.
                        let mut uri_ptr = Default::default();
                        args.Uri(&mut uri_ptr)?;
                        let uri = take_pwstr(uri_ptr);
                        if is_app_origin(&uri) {
                            args.SetState(COREWEBVIEW2_PERMISSION_STATE_ALLOW)?;
                        }
                    }
                }
                Ok(())
            },
        ));

        let mut token = 0_i64;
        let _ = core.add_PermissionRequested(&handler, &mut token);
    });
}

/// WebKitGTK asks the app before a page reads the clipboard and refuses without an answer, which
/// leaves the paste buttons dead.
#[cfg(target_os = "linux")]
pub fn grant_page_permissions(window: &tauri::WebviewWindow) {
    use webkit2gtk::{SettingsExt, WebViewExt};

    let _ = window.with_webview(|webview| {
        if let Some(settings) = webview.inner().settings() {
            settings.set_javascript_can_access_clipboard(true);
        }
    });
}

/// WebKit on macOS covers the page with a "Paste" button of its own, stops the page until someone
/// answers, and refuses a copy that no click asked for, like the code of a login.
#[cfg(target_os = "macos")]
pub fn grant_page_permissions(window: &tauri::WebviewWindow) {
    unsafe extern "C" {
        fn corneta_allow_clipboard(webview: *mut libc::c_void);
    }
    // SAFETY: Tauri hands over the live WKWebView of this window on the main thread.
    let _ = window.with_webview(|webview| unsafe { corneta_allow_clipboard(webview.inner()) });
}
