#![cfg(all(target_os = "macos", corneta_contributor))]

use axum::{http::header, routing::get, Router};
use bytes::Bytes;
use serde_json::json;
use std::{env, fs, path::Path, time::Duration};
use tauri::test::{mock_builder, mock_context, noop_assets};
use tauri_plugin_updater::UpdaterExt;

#[tokio::test]
#[ignore = "requires the disposable Contributor DMG installation and signed archive"]
async fn update_installed_contributor() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../.artifacts/contributor")
        .canonicalize()
        .unwrap();
    let fixture = fs::canonicalize(env::var_os("CORNETA_INSTALL_FIXTURE").unwrap()).unwrap();
    assert_eq!(fixture.parent(), Some(root.as_path()));
    assert!(fixture
        .file_name()
        .unwrap()
        .to_string_lossy()
        .starts_with("install."));
    let installed = fixture.join("Applications/Corneta Contributor.app");
    let executable = installed.join("Contents/MacOS/corneta");
    assert_eq!(executable.canonicalize().unwrap(), executable);
    let previous = fs::read(installed.join("Contents/Info.plist")).unwrap();

    let _ = rustls::crypto::ring::default_provider().install_default();
    let listener = tokio::net::TcpListener::bind(("127.0.0.1", 0))
        .await
        .unwrap();
    let origin = format!("http://{}", listener.local_addr().unwrap());
    let signature = fs::read_to_string(fixture.join("update.tar.gz.sig")).unwrap();
    let archive = Bytes::from(fs::read(fixture.join("update.tar.gz")).unwrap());
    let platform = format!("darwin-{}", env::consts::ARCH);
    let manifest = json!({
        "version": env!("CARGO_PKG_VERSION"),
        "platforms": {platform: {"signature": signature.trim(), "url": format!("{origin}/update")}}
    });
    let routes = Router::new()
        .route(
            "/latest.json",
            get(async move || {
                (
                    [(header::CONTENT_TYPE, "application/json")],
                    manifest.to_string(),
                )
            }),
        )
        .route("/update", get(async move || archive));
    let server = tokio::spawn(async move { axum::serve(listener, routes).await.unwrap() });
    let mut context = mock_context(noop_assets());
    context.package_info_mut().version = "0.0.1".parse().unwrap();
    context.config_mut().plugins.0.insert(
        "updater".into(),
        json!({
            "endpoints": [format!("{origin}/latest.json")],
            "pubkey": fs::read_to_string(fixture.join("key.pub")).unwrap().trim(),
            "dangerousInsecureTransportProtocol": true
        }),
    );
    let app = mock_builder()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .build(context)
        .unwrap();
    let updater = app
        .updater_builder()
        .executable_path(executable)
        .no_proxy()
        .timeout(Duration::from_secs(90))
        .build()
        .unwrap();
    let update = updater
        .check()
        .await
        .unwrap()
        .expect("expected a newer native release");
    assert!(matches!(
        update.install(b"damaged package"),
        Err(tauri_plugin_updater::Error::Minisign(_))
    ));
    assert_eq!(
        fs::read(installed.join("Contents/Info.plist")).unwrap(),
        previous
    );
    update.download_and_install(|_, _| {}, || {}).await.unwrap();
    server.abort();
}
