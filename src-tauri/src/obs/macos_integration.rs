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
#[ignore = "requires the hosted OBS Studio fixture"]
fn authenticated_obs_loopback() -> Result<(), Box<dyn std::error::Error>> {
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
    let bundled_tools = PathBuf::from(std::env::var("CARGO_TARGET_DIR")?)
        .join("release/bundle/macos/Corneta Contributor.app/Contents/MacOS");
    let env = obs_env::environment();
    assert!(env.installed && !env.running);
    assert_eq!(env.websocket_enabled, Some(true));
    assert_eq!(env.auth_required, Some(true));
    assert_eq!(obs_env::profile_video_codec(), Some(VideoCodec::H264));
    let port = obs_env::port();
    assert_eq!(port, 17455);
    let password = obs_env::password("");
    assert!(!password.is_empty());
    obs_env::open()?;
    const HOST: &str = "127.0.0.1";
    wait_for("OBS WebSocket", || {
        connect_identify(HOST, port, &password).is_ok()
    });
    assert!(obs_env::environment().running);
    let mut socket = connect_identify(HOST, port, &password).map_err(String::from)?;
    let scene = request(&mut socket, "GetCurrentProgramScene", "scene")?;
    assert_eq!(scene["currentProgramSceneName"], "Corneta fixture");
    let response = request_with(
        &mut socket,
        "CreateInput",
        "media",
        json!({
            "sceneName": "Corneta fixture", "inputName": "Synthetic video and tone",
            "inputKind": "ffmpeg_source", "sceneItemEnabled": true,
            "inputSettings": {"is_local_file": true, "local_file": work.join("source.mp4"), "looping": true}
        }),
    )?;
    assert!(
        req_ok(&response),
        "OBS refused the synthetic media source: {response}"
    );
    let mut cfg = AppConfig::default();
    cfg.ingest.port = 19380;
    cfg.ingest.key = "corneta-fixture".into();
    let url = engine::ingest_url(&cfg);
    assert_eq!(url, "rtmp://127.0.0.1:19380/live/corneta-fixture");
    let (server, key) = url.rsplit_once('/').unwrap();
    let yml = work.join("mediamtx.yml");
    fs::write(&yml, engine::mediamtx_config(&cfg))?;
    let mut ingest = IngestServer(
        Command::new(bundled_tools.join("mediamtx"))
            .arg(yml)
            .current_dir(&work)
            .spawn()?,
    );
    wait_for("packaged MediaMTX", || {
        assert!(ingest.0.try_wait().unwrap().is_none(), "MediaMTX exited");
        TcpStream::connect((HOST, engine::MEDIAMTX_API_PORT)).is_ok()
    });
    assert_eq!(
        check(HOST, port, "incorrect-fixture-password", server).error_code,
        Some(ConnFailure::AuthenticationFailed)
    );
    autoconfigure(HOST, port, &password, server, key).map_err(String::from)?;
    let status = check(HOST, port, &password, server);
    assert!(status.reachable && status.pointing_at_corneta);
    assert_eq!((status.width, status.height), (320, 180));
    let service = request(&mut socket, "GetStreamServiceSettings", "service")?;
    assert_eq!(service["streamServiceSettings"]["key"], key);
    let path = engine::ingest_path_name(&cfg);
    let program = engine::program_path_name(&cfg);
    let signal = || commands::mediamtx_paths_with_codec(&path, &program, false);
    set_stream(HOST, port, &password, true).map_err(String::from)?;
    wait_for("Corneta to recognize OBS video", || {
        let (ready, bytes, _, codec) = signal();
        ready && bytes > 0 && codec == Some(VideoCodec::H264)
    });
    let decoded = Command::new(bundled_tools.join("ffmpeg"))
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
            "-t",
            "2",
            "-map",
            "0:v:0",
            "-vf",
            "scale=16:16,format=gray",
            "-f",
            "rawvideo",
            "picture.gray",
            "-t",
            "2",
            "-map",
            "0:a:0",
            "-ac",
            "1",
            "-ar",
            "8000",
            "-f",
            "s16le",
            "audio.pcm",
        ])
        .status()?;
    set_stream(HOST, port, &password, false).map_err(String::from)?;
    wait_for("OBS to disconnect from Corneta", || !signal().0);
    assert!(decoded.success(), "Failed to decode the local OBS stream");
    let picture = fs::read(work.join("picture.gray"))?;
    assert!(
        picture
            .chunks_exact(256)
            .skip(1)
            .any(|frame| frame != &picture[..256]),
        "Expected moving video"
    );
    let audio = fs::read(work.join("audio.pcm"))?;
    assert!(
        audio
            .chunks_exact(2)
            .any(|s| i16::from_le_bytes([s[0], s[1]]).unsigned_abs() > 100),
        "Expected an audible tone"
    );
    Ok(())
}
