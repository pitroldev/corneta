//! The part of the frontend build that Corneta's own local servers hand out.

use std::collections::HashSet;

use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use tauri::{AppHandle, Asset, Url};

pub struct Build {
    app: AppHandle,
    /// Built files; empty in development, where Tauri reads them from disk instead.
    files: HashSet<String>,
}

impl Build {
    pub fn new(app: &AppHandle) -> Self {
        let files = app
            .asset_resolver()
            .iter()
            .map(|(key, _)| key.trim_start_matches('/').to_string())
            .collect();
        Self {
            app: app.clone(),
            files,
        }
    }

    /// The desktop CSP baked into a page names the desktop's own origins, so its server sends another.
    pub fn page(&self, name: &str) -> Option<String> {
        let page = self.app.asset_resolver().get(name.to_owned())?;
        Some(strip_csp_meta(&String::from_utf8_lossy(&page.bytes)))
    }

    pub fn asset(&self, file: &str) -> Option<Asset> {
        let key = format!("assets/{file}");
        // Tauri answers unknown paths with index.html, so only files from the build are served.
        let known = self.files.is_empty() || self.files.contains(&key);
        if !known || !asset_name_allowed(file) {
            return None;
        }
        self.app.asset_resolver().get(key)
    }
}

/// Under `tauri dev` the frontend lives in its own server, and Corneta's keep only the sockets.
pub fn dev_url(app: Option<&AppHandle>) -> Option<&Url> {
    if !tauri::is_dev() {
        return None;
    }
    app?.config().build.dev_url.as_ref()
}

/// Browsers name the page that opens a socket, and only Corneta's own come from the server at `port`.
pub fn is_own(headers: &HeaderMap, app: Option<&AppHandle>, port: u16) -> bool {
    let Some(origin) = headers
        .get(header::ORIGIN)
        .and_then(|value| value.to_str().ok())
    else {
        return false;
    };
    ["127.0.0.1", "localhost"]
        .iter()
        .any(|host| origin == format!("http://{host}:{port}"))
        || dev_url(app).is_some_and(|url| url.origin().ascii_serialization() == origin)
}

/// Build output has its hash in the name, so a copy never goes stale.
pub fn keep_forever(mut response: Response, mime: &str) -> Response {
    let headers = response.headers_mut();
    if let Ok(value) = HeaderValue::from_str(mime) {
        headers.insert(header::CONTENT_TYPE, value);
    }
    headers.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("public, max-age=31536000, immutable"),
    );
    response
}

/// A page is read again on every visit: it names the files of the version that is running.
pub fn html(mut response: Response, csp: &str) -> Response {
    let headers = response.headers_mut();
    headers.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("text/html; charset=utf-8"),
    );
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    let Ok(csp) = HeaderValue::from_str(csp) else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    headers.insert(header::CONTENT_SECURITY_POLICY, csp);
    response
}

fn strip_csp_meta(html: &str) -> String {
    let mut out = String::with_capacity(html.len());
    let mut rest = html;
    while let Some(start) = rest.find("<meta http-equiv=\"Content-Security-Policy\"") {
        out.push_str(&rest[..start]);
        match rest[start..].find('>') {
            Some(end) => rest = &rest[start + end + 1..],
            None => {
                rest = "";
                break;
            }
        }
    }
    out.push_str(rest);
    out
}

/// A served asset name: one path segment from the build output, never an HTML page.
fn asset_name_allowed(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 120
        && !name.starts_with('.')
        && !name.ends_with(".html")
        && name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'_'))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_desktop_csp_is_removed_from_a_served_page() {
        let html = r#"<head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="connect-src ipc:"><title>x</title></head>"#;
        let out = strip_csp_meta(html);
        assert!(!out.contains("Content-Security-Policy"));
        assert!(out.contains("<title>x</title>") && out.contains(r#"<meta charset="utf-8">"#));
    }

    #[test]
    fn asset_names_stay_inside_the_build_output() {
        assert!(asset_name_allowed("deck-Bx81_qQ.js"));
        assert!(asset_name_allowed("inter-latin-wght-normal-Dx4kXJAl.woff2"));
        for name in [
            "",
            "../config.json",
            "a/b.js",
            ".env",
            "index.html",
            "x?y.js",
        ] {
            assert!(!asset_name_allowed(name), "{name}");
        }
    }
}
