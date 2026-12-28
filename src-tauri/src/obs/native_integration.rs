use super::*;
use crate::{commands, config::AppConfig, engine, obs_env, platforms::VideoCodec};
use std::fs;
use std::net::TcpStream;
use std::path::PathBuf;
use std::process::{Child, Command};
use std::time::Instant;

struct IngestServer(Child);

impl Drop for IngestServer {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn wait_for(name: &str, mut ready: impl FnMut() -> bool) {
    let deadline = Instant::now() + Duration::from_secs(45);
    while !ready() {
        assert!(Instant::now() < deadline, "Timed out waiting for {name}");
        std::thread::sleep(Duration::from_millis(250));
    }
}

#[test]
#[ignore = "requires a disposable native OBS Studio fixture"]
fn authenticated_obs_loopback() -> Result<(), Box<dyn std::error::Error>> {
    #[cfg(target_os = "macos")]
    assert_eq!(std::env::var("RUNNER_ENVIRONMENT")?, "github-hosted");
    let work = PathBuf::from(std::env::var_os("CORNETA_OBS_FIXTURE").expect("missing OBS fixture"))
        .canonicalize()?;
    assert_eq!(
        work.parent(),
        Some(
            PathBuf::from(std::env::var("RUNNER_TEMP")?)
                .canonicalize()?
                .as_path()
        )
    );
    #[cfg(target_os = "macos")]
    let bundled_tools = PathBuf::from(std::env::var("CARGO_TARGET_DIR")?)
        .join("release/bundle/macos/Corneta Contributor.app/Contents/MacOS");
    #[cfg(target_os = "linux")]
    let bundled_tools = {
        let home = PathBuf::from(std::env::var_os("HOME").unwrap()).canonicalize()?;
        assert_eq!(home, work.join("home"));
        assert_eq!(
            PathBuf::from(std::env::var_os("XDG_CONFIG_HOME").unwrap()),
            home.join(".config")
        );
        PathBuf::from(std::env::var_os("CORNETA_OBS_TOOLS").unwrap()).canonicalize()?
    };
    let env = obs_env::environment();
    assert!(env.installed && !env.running);
    assert_eq!(env.websocket_enabled, Some(true));
    assert_eq!(env.auth_required, Some(true));
    assert_eq!(obs_env::profile_video_codec(), Some(VideoCodec::H264));
    let (port, password) = obs_env::connection("");
    assert_eq!(port, 17455);
    assert!(!password.is_empty());
    #[cfg(target_os = "macos")]
    obs_env::open()?;
    #[cfg(target_os = "linux")]
    let _obs = IngestServer(obs_env::spawn_fixture_obs(None)?);
    const HOST: &str = "127.0.0.1";
    wait_for("OBS WebSocket", || {
        connect_identify(HOST, port, &password).is_ok()
    });
    assert!(obs_env::environment().running);
    let mut socket = connect_identify(HOST, port, &password).map_err(String::from)?;
    // OBS can accept WebSocket connections before the startup scene has loaded.
    wait_for("OBS to load the fixture scene", || {
        request(&mut socket, "GetCurrentProgramScene", "scene")
            .is_ok_and(|scene| scene["currentProgramSceneName"] == "Corneta fixture")
    });
    let input = "Synthetic video and tone";
    wait_for("OBS to activate the media source", || {
        request_with(
            &mut socket,
            "GetSourceActive",
            "active",
            json!({"sourceName":input}),
        )
        .is_ok_and(|v| v.pointer("/d/responseData/videoActive") == Some(&Value::Bool(true)))
    });
    wait_for("the OBS media playback clock", || {
        request_with(
            &mut socket,
            "GetMediaInputStatus",
            "clock",
            json!({"inputName":input}),
        )
        .is_ok_and(|v| {
            v.pointer("/d/responseData/mediaCursor")
                .and_then(Value::as_i64)
                .unwrap_or(0)
                > 150
        })
    });
    let mut cfg = AppConfig::default();
    cfg.ingest.port = 19380;
    cfg.ingest.key = "corneta-fixture".into();
    let url = engine::ingest_url(&cfg);
    assert_eq!(url, "rtmp://127.0.0.1:19380/live/corneta-fixture");
    let (server, key) = url.rsplit_once('/').unwrap();
    let yml = work.join("mediamtx.yml");
    fs::write(&yml, engine::mediamtx_config(&cfg))?;
    let mut ingest = IngestServer(
        Command::new(bundled_tools.join(crate::media_tools::MEDIAMTX))
            .arg(yml)
            .current_dir(&work)
            .spawn()?,
    );
    wait_for("packaged MediaMTX", || {
        assert!(ingest.0.try_wait().unwrap().is_none(), "MediaMTX exited");
        TcpStream::connect((HOST, engine::MEDIAMTX_API_PORT)).is_ok()
    });
    assert_eq!(
        check(HOST, port, "incorrect-fixture-password", &url).error_code,
        Some(ConnFailure::AuthenticationFailed)
    );
    autoconfigure(HOST, port, &password, server, key).map_err(String::from)?;
    let status = check(HOST, port, &password, &url);
    assert!(status.reachable && status.pointing_at_corneta);
    assert_eq!((status.width, status.height), (320, 180));
    let service = request(&mut socket, "GetStreamServiceSettings", "service")?;
    assert_eq!(service["streamServiceSettings"]["key"], key);
    for other in [
        format!("rtmp://127.0.0.1:19401/live/{key}"),
        format!("{server}/another-fixture"),
    ] {
        assert!(!check(HOST, port, &password, &other).pointing_at_corneta);
        assert_eq!(
            set_stream(HOST, port, &password, &other, true, || true).map_err(String::from)?,
            StreamChange::Elsewhere
        );
        assert_eq!(
            request(&mut socket, "GetStreamStatus", "idle")?["outputActive"],
            false
        );
    }
    let path = engine::ingest_path_name(&cfg);
    let program = engine::program_path_name(&cfg);
    let signal = || commands::mediamtx_paths_with_codec(&path, &program, false);
    assert_eq!(
        set_stream(HOST, port, &password, &url, true, || true).map_err(String::from)?,
        StreamChange::Changed
    );
    let mut next_status = Instant::now();
    wait_for("Corneta to recognize OBS video", || {
        let (ready, bytes, _, codec) = signal();
        if Instant::now() >= next_status {
            let status = request(&mut socket, "GetStreamStatus", "status");
            eprintln!(
                "OBS output: {status:?}, ingest ready: {ready}, bytes: {bytes}, codec: {codec:?}"
            );
            next_status = Instant::now() + Duration::from_secs(8);
        }
        ready && bytes > 0 && codec == Some(VideoCodec::H264)
    });
    assert_eq!(
        set_stream(HOST, port, &password, &url, true, || true).map_err(String::from)?,
        StreamChange::Already,
        "A rehearsal must not claim an already running stream"
    );
    let other = format!("{server}/another-fixture");
    assert_eq!(
        set_stream(HOST, port, &password, &other, false, || true).map_err(String::from)?,
        StreamChange::Elsewhere
    );
    assert_eq!(
        request(&mut socket, "GetStreamStatus", "still-active")?["outputActive"],
        true
    );
    let decoded = Command::new(bundled_tools.join(crate::media_tools::FFMPEG))
        .current_dir(&work)
        .args([
            "-nostdin",
            "-v",
            "error",
            "-xerror",
            "-rw_timeout",
            "5000000",
            "-i",
            &url,
            "-map",
            "0:v:0",
            "-vf",
            "setpts=PTS-STARTPTS,scale=64:36,format=gray",
            "-fps_mode",
            "passthrough",
            "-frames:v",
            "60",
            "-f",
            "rawvideo",
            "picture.gray",
            "-t",
            "2",
            "-map",
            "0:a:0",
            "-af",
            "asetpts=PTS-STARTPTS",
            "-ac",
            "1",
            "-ar",
            "8000",
            "-f",
            "s16le",
            "audio.pcm",
        ])
        .status()?;
    assert!(decoded.success(), "Failed to decode the local OBS stream");
    let picture = fs::read(work.join("picture.gray"))?;
    let audio = fs::read(work.join("audio.pcm"))?;
    let peak = audio
        .chunks_exact(2)
        .map(|s| i16::from_le_bytes([s[0], s[1]]).unsigned_abs())
        .max()
        .unwrap_or(0);
    let frame_size = 64 * 36;
    println!(
        "Decoded {} frames, luma range {:?}..{:?}, {} PCM samples, peak {peak}",
        picture.len() / frame_size,
        picture.iter().min(),
        picture.iter().max(),
        audio.len() / 2
    );
    assert_eq!(picture.len(), frame_size * 60, "Expected 60 full frames");
    assert!(audio.len() >= 16000, "Expected at least one second of PCM");
    assert!(
        picture
            .chunks_exact(frame_size)
            .skip(1)
            .any(|frame| frame != &picture[..frame_size]),
        "Expected moving video"
    );
    assert!(peak > 100, "Expected an audible tone");
    set_stream(HOST, port, &password, &url, false, || true).map_err(String::from)?;
    wait_for("OBS to disconnect from Corneta", || !signal().0);

    let has = |list: &Value, key: &str| {
        let matches = |item: &Value| item == key || item["inputName"] == key;
        list.as_array()
            .is_some_and(|items| items.iter().any(matches))
    };
    let overlay = "Fixture alerts";
    let kinds = request(&mut socket, "GetInputKindList", "kinds")?;
    let supported = has(&kinds["inputKinds"], "browser_source");
    let studio = Default::default();
    let mesa = tauri::async_runtime::block_on(crate::studio::start(&studio))?;
    let url = format!("http://127.0.0.1:{}/studio", mesa.port);
    let added = add_or_update_browser_source(HOST, port, &password, overlay, &url);
    println!("OBS with the Browser source: {supported}, alerts added: {added:?}");
    assert_eq!(added.is_ok(), supported);
    let inputs = request(&mut socket, "GetInputList", "inputs")?;
    assert_eq!(has(&inputs["inputs"], overlay), supported);
    if supported {
        let scene = "Corneta fixture";
        let item = find_item(&mut socket, scene, overlay)?.expect("the page is in the scene");
        wait_for("the page to cover the canvas", || {
            request_with(
                &mut socket,
                "GetSceneItemTransform",
                "place",
                json!({ "sceneName": scene, "sceneItemId": item }),
            )
            .is_ok_and(|answer| {
                let place = &answer["d"]["responseData"]["sceneItemTransform"];
                place["boundsType"] == "OBS_BOUNDS_SCALE_INNER"
                    && ["boundsWidth", "boundsHeight", "sourceWidth", "sourceHeight"]
                        .map(|key| place[key].as_f64().unwrap_or(0.0).round())
                        == [320.0, 180.0, 1920.0, 1080.0]
            })
        });
        crate::studio::added_to_obs(&studio);
        // The first Browser source of an OBS on macOS: the reason for the note in the app.
        if cfg!(target_os = "macos") {
            wait_for("Corneta to notice the closed page", || {
                crate::studio::is_asleep_in_obs(&studio)
            });
        }
    }
    crate::studio::stop(&studio);
    Ok(())
}
