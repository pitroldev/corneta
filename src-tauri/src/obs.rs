//! obs-websocket v5 configuration and post-stream render/encode statistics.
use base64::Engine;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tungstenite::Message;

use crate::engine::ObsStats;
use crate::i18n::Msg;

mod backdrop;
mod canvas;
mod game;
mod scene;
pub use game::captured_game;
pub(crate) use scene::{follow_scenes, scene_pictures, scenes, SceneChange};

type Socket = tungstenite::WebSocket<tungstenite::stream::MaybeTlsStream<std::net::TcpStream>>;

#[cfg(all(
    test,
    any(target_os = "macos", target_os = "linux"),
    corneta_contributor
))]
mod native_integration;

fn sha256_b64(input: &str) -> String {
    let mut h = Sha256::new();
    h.update(input.as_bytes());
    base64::engine::general_purpose::STANDARD.encode(h.finalize())
}

/// Authentication: base64(sha256(base64(sha256(password + salt)) + challenge)).
fn obs_auth_response(password: &str, salt: &str, challenge: &str) -> String {
    let secret = sha256_b64(&format!("{password}{salt}"));
    sha256_b64(&format!("{secret}{challenge}"))
}

fn read_json(socket: &mut Socket) -> Result<Value, String> {
    loop {
        match socket.read().map_err(|e| e.to_string())? {
            Message::Text(t) => return serde_json::from_str(&t).map_err(|e| e.to_string()),
            Message::Close(_) => return Err(Msg::ObsConnectionClosed.now()),
            _ => continue,
        }
    }
}

/// obs-websocket v5 rejects an Identify by closing the socket; 4009 means a wrong password.
fn read_identified(socket: &mut Socket) -> Result<Value, ConnErr> {
    loop {
        match socket.read().map_err(|e| ConnErr::from(e.to_string()))? {
            Message::Text(t) => {
                return serde_json::from_str(&t).map_err(|e| ConnErr::from(e.to_string()))
            }
            Message::Close(Some(frame)) if u16::from(frame.code) == 4009 => {
                return Err(ConnErr {
                    failure: ConnFailure::AuthenticationFailed,
                    msg: Msg::ObsPasswordRejected.now(),
                })
            }
            Message::Close(_) => return Err(ConnErr::from(Msg::ObsConnectionClosed.now())),
            _ => continue,
        }
    }
}

fn send_json(socket: &mut Socket, v: &Value) -> Result<(), String> {
    socket
        .send(Message::Text(v.to_string().into()))
        .map_err(|e| e.to_string())
}

/// Stable failure kinds; the UI classifies OBS errors by these, never by translated text.
#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize)]
pub enum ConnFailure {
    #[serde(rename = "connectionFailed")]
    Connect,
    #[serde(rename = "exchangeFailed")]
    Exchange,
    #[serde(rename = "passwordRequired")]
    PasswordRequired,
    #[serde(rename = "authenticationFailed")]
    AuthenticationFailed,
    #[serde(rename = "identificationFailed")]
    Identification,
    #[serde(rename = "requestRefused")]
    RequestRefused,
    /// Still opening. The UI needs no other word for it.
    #[serde(rename = "requestRefused")]
    NotReady,
}

/// obs-websocket's NotReady status, while OBS opens or changes scene collections.
const NOT_READY: i64 = 207;

impl ConnFailure {
    fn of_refusal(status: Option<&Value>) -> Self {
        match status.and_then(|s| s.get("code")).and_then(Value::as_i64) {
            Some(NOT_READY) => Self::NotReady,
            _ => Self::RequestRefused,
        }
    }

    fn code(self) -> &'static str {
        match self {
            Self::Connect => "connection_failed",
            Self::Exchange => "exchange_failed",
            Self::PasswordRequired => "password_required",
            Self::AuthenticationFailed => "authentication_failed",
            Self::Identification => "identification_failed",
            Self::RequestRefused => "request_refused",
            Self::NotReady => "not_ready",
        }
    }

    fn is_auth(self) -> bool {
        matches!(
            self,
            Self::PasswordRequired | Self::AuthenticationFailed | Self::Identification
        )
    }

    /// OBS closed or opening, its WebSocket server off or a stale password: the UI explains these,
    /// so they are not reported as Corneta defects.
    fn is_user_setup(self) -> bool {
        matches!(self, Self::Connect | Self::NotReady) || self.is_auth()
    }
}

/// IPC error for OBS actions: the stable code plus the localized message.
#[derive(Debug, serde::Serialize)]
pub struct ObsFailure {
    pub code: ConnFailure,
    pub message: String,
}

impl ObsFailure {
    pub fn exchange(message: String) -> Self {
        Self {
            code: ConnFailure::Exchange,
            message,
        }
    }
}

impl From<ConnErr> for ObsFailure {
    fn from(e: ConnErr) -> Self {
        Self {
            code: e.failure,
            message: e.msg,
        }
    }
}

// Display is diagnostic-only; IPC conversion preserves the localized message.
pub(crate) struct ConnErr {
    failure: ConnFailure,
    msg: String,
}

impl ConnErr {
    pub(crate) fn is_user_setup(&self) -> bool {
        self.failure.is_user_setup()
    }

    /// OBS answered, and would not do it.
    pub(crate) fn is_refusal(&self) -> bool {
        self.failure == ConnFailure::RequestRefused
    }
}

impl From<String> for ConnErr {
    fn from(msg: String) -> Self {
        Self {
            failure: ConnFailure::Exchange,
            msg,
        }
    }
}

impl From<ConnErr> for String {
    fn from(e: ConnErr) -> Self {
        e.msg
    }
}

impl std::fmt::Display for ConnErr {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.failure.code())
    }
}

fn connect_identify(host: &str, port: u16, password: &str) -> Result<Socket, ConnErr> {
    connect_with_events(host, port, password, 0)
}

/// OBS runs on this computer, where an open port accepts at once. Windows keeps retrying a closed
/// one for two seconds, and going live waits for this answer.
const CONNECT_TIMEOUT: Duration = Duration::from_millis(300);

fn open_socket(host: &str, port: u16, url: &str) -> Result<Socket, String> {
    use std::net::{TcpStream, ToSocketAddrs};
    let address = (host, port)
        .to_socket_addrs()
        .map_err(|e| e.to_string())?
        .next()
        .ok_or("no address")?;
    let tcp = TcpStream::connect_timeout(&address, CONNECT_TIMEOUT).map_err(|e| e.to_string())?;
    let _ = tcp.set_nodelay(true);
    let _ = tcp.set_read_timeout(Some(Duration::from_secs(8)));
    let _ = tcp.set_write_timeout(Some(Duration::from_secs(8)));
    tungstenite::client(url, tungstenite::stream::MaybeTlsStream::Plain(tcp))
        .map(|(socket, _)| socket)
        .map_err(|e| e.to_string())
}

fn connect_with_events(
    host: &str,
    port: u16,
    password: &str,
    events: u32,
) -> Result<Socket, ConnErr> {
    let url = format!("ws://{host}:{port}");
    let mut socket = open_socket(host, port, &url).map_err(|e| ConnErr {
        failure: ConnFailure::Connect,
        msg: Msg::ObsConnectFailed { url: &url, e: &e }.now(),
    })?;

    let hello = read_json(&mut socket)?;
    let mut identify = json!({ "op": 1, "d": { "rpcVersion": 1, "eventSubscriptions": events } });
    if let Some(auth) = hello.get("d").and_then(|d| d.get("authentication")) {
        if password.is_empty() {
            return Err(ConnErr {
                failure: ConnFailure::PasswordRequired,
                msg: Msg::ObsPasswordRequired.now(),
            });
        }
        let challenge = auth.get("challenge").and_then(|v| v.as_str()).unwrap_or("");
        let salt = auth.get("salt").and_then(|v| v.as_str()).unwrap_or("");
        identify["d"]["authentication"] =
            Value::String(obs_auth_response(password, salt, challenge));
    }

    send_json(&mut socket, &identify)?;
    let identified = read_identified(&mut socket)?;
    if identified.get("op").and_then(|v| v.as_i64()) != Some(2) {
        let _ = socket.close(None);
        return Err(ConnErr {
            failure: ConnFailure::Identification,
            msg: Msg::ObsIdentifyFailed {
                identified: &identified.to_string(),
            }
            .now(),
        });
    }
    Ok(socket)
}

pub fn autoconfigure(
    host: &str,
    port: u16,
    password: &str,
    server: &str,
    key: &str,
) -> Result<(), ConnErr> {
    let mut socket = connect_identify(host, port, password)?;

    let request = json!({
        "op": 6,
        "d": {
            "requestType": "SetStreamServiceSettings",
            "requestId": "corneta-1",
            "requestData": {
                "streamServiceType": "rtmp_custom",
                "streamServiceSettings": { "server": server, "key": key, "use_auth": false }
            }
        }
    });
    send_json(&mut socket, &request)?;
    let response = read_json(&mut socket)?;
    let ok = response
        .pointer("/d/requestStatus/result")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    let _ = socket.close(None);

    if ok {
        Ok(())
    } else {
        Err(ConnErr {
            failure: ConnFailure::RequestRefused,
            msg: Msg::ObsRefusedConfig {
                response: &response.to_string(),
            }
            .now(),
        })
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum StreamChange {
    Changed,
    /// It already streamed here, or was already stopped.
    Already,
    /// OBS sends the picture to another server, so it was left alone.
    Elsewhere,
    /// Nobody wanted that anymore, so OBS was left as it was.
    TooLate,
}

/// Starts or stops OBS only while it sends the picture to `ingest_url`. Starting any other OBS would
/// air the picture on that server, and stopping it would end a stream that is not ours. OBS can take
/// seconds to answer, so `awaited` is asked at the last moment.
pub(crate) fn set_stream(
    host: &str,
    port: u16,
    password: &str,
    ingest_url: &str,
    start: bool,
    awaited: impl FnOnce() -> bool,
) -> Result<StreamChange, ConnErr> {
    let mut socket = connect_identify(host, port, password)?;
    const WHERE: &str = "GetStreamServiceSettings";
    // One that is still opening does not say where it sends, which is not the same as elsewhere.
    let answer = request_with(&mut socket, WHERE, "corneta-service", json!({}))?;
    let service = checked(answer, WHERE)?;
    let left_alone = if !sends_to(&service, ingest_url) {
        Some(StreamChange::Elsewhere)
    } else if !awaited() {
        Some(StreamChange::TooLate)
    } else {
        None
    };
    if let Some(left_alone) = left_alone {
        let _ = socket.close(None);
        return Ok(left_alone);
    }
    change_stream(&mut socket, start)
}

fn change_stream(socket: &mut Socket, start: bool) -> Result<StreamChange, ConnErr> {
    let req_type = if start { "StartStream" } else { "StopStream" };
    send_json(
        socket,
        &json!({ "op": 6, "d": { "requestType": req_type, "requestId": "corneta-stream" } }),
    )?;
    let response = read_json(socket)?;
    let status = response.pointer("/d/requestStatus");
    let ok = status
        .and_then(|s| s.get("result"))
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    let code = status
        .and_then(|s| s.get("code"))
        .and_then(|v| v.as_u64())
        .unwrap_or(0);
    let _ = socket.close(None);
    // OutputRunning (500) and OutputNotRunning (501) acknowledge an already satisfied request.
    let already = if start { 500 } else { 501 };
    if ok {
        Ok(StreamChange::Changed)
    } else if code == already {
        Ok(StreamChange::Already)
    } else {
        Err(ConnErr {
            failure: ConnFailure::of_refusal(status),
            msg: Msg::ObsRefusedRequest {
                req_type,
                response: &response.to_string(),
            }
            .now(),
        })
    }
}

#[derive(serde::Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ObsCheck {
    pub reachable: bool,
    pub pointing_at_corneta: bool,
    pub width: u32,
    pub height: u32,
    pub fps: f64,
    #[serde(default)]
    pub video_codec: crate::platforms::VideoCodec,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    /// Distinguish authentication failure from an unreachable OBS without parsing translated text.
    #[serde(default)]
    pub auth_failed: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_code: Option<ConnFailure>,
}

/// Where an RTMP address leads: scheme, host, port and application. People also paste this PC's as
/// `localhost`, in any case, or without the port RTMP already implies.
fn rtmp_place(url: &str) -> Option<(String, String, u16, &str)> {
    let (scheme, rest) = url.trim().split_once("://")?;
    let (authority, app) = rest.split_once('/').unwrap_or((rest, ""));
    let (host, port) = match authority.rsplit_once(':') {
        Some((host, port)) => (host, port.parse().ok()?),
        None => (authority, 1935),
    };
    let mut host = host.to_ascii_lowercase();
    if host == "localhost" {
        host = "127.0.0.1".into();
    }
    Some((
        scheme.to_ascii_lowercase(),
        host,
        port,
        app.trim_end_matches('/'),
    ))
}

fn same_server(server: &str, expected: &str) -> bool {
    rtmp_place(server).is_some_and(|place| rtmp_place(expected) == Some(place))
}

/// The key counts too: with another one, the picture never reaches the live.
fn sends_to(service: &Value, ingest_url: &str) -> bool {
    let Some((server, key)) = ingest_url.rsplit_once('/') else {
        return false;
    };
    let setting = |name: &str| {
        service["streamServiceSettings"][name]
            .as_str()
            .unwrap_or_default()
    };
    service["streamServiceType"] == "rtmp_custom"
        && same_server(setting("server"), server)
        // OBS leaves out the spaces that came along with a pasted key.
        && setting("key").trim() == key
}

pub fn check(host: &str, port: u16, password: &str, ingest_url: &str) -> ObsCheck {
    let mut socket = match connect_identify(host, port, password) {
        Ok(s) => s,
        Err(e) => {
            return ObsCheck {
                auth_failed: e.failure.is_auth(),
                error_code: Some(e.failure),
                error: Some(e.msg),
                video_codec: crate::obs_env::profile_video_codec().unwrap_or_default(),
                ..Default::default()
            };
        }
    };
    let pointing = request(&mut socket, "GetStreamServiceSettings", "corneta-svc")
        .is_ok_and(|service| sends_to(&service, ingest_url));

    let vid = request(&mut socket, "GetVideoSettings", "corneta-vid").ok();
    let g = |k: &str| {
        vid.as_ref()
            .and_then(|v| v.get(k))
            .and_then(|x| x.as_f64())
            .unwrap_or(0.0)
    };
    let num = g("fpsNumerator");
    let den = g("fpsDenominator");
    let fps = if den > 0.0 {
        (num / den * 10.0).round() / 10.0
    } else {
        0.0
    };
    let video_codec = read_socket_codec(&mut socket, None);
    let _ = socket.close(None);

    ObsCheck {
        reachable: true,
        pointing_at_corneta: pointing,
        width: g("outputWidth") as u32,
        height: g("outputHeight") as u32,
        fps,
        video_codec,
        error: None,
        auth_failed: false,
        error_code: None,
    }
}

fn request(socket: &mut Socket, req_type: &str, id: &str) -> Result<Value, String> {
    send_json(
        socket,
        &json!({ "op": 6, "d": { "requestType": req_type, "requestId": id } }),
    )?;
    let resp = read_json(socket)?;
    Ok(resp
        .pointer("/d/responseData")
        .cloned()
        .unwrap_or(Value::Null))
}

fn request_with(
    socket: &mut Socket,
    req_type: &str,
    id: &str,
    data: Value,
) -> Result<Value, String> {
    send_json(
        socket,
        &json!({ "op": 6, "d": { "requestType": req_type, "requestId": id, "requestData": data } }),
    )?;
    read_json(socket)
}

fn req_ok(resp: &Value) -> bool {
    resp.pointer("/d/requestStatus/result")
        .and_then(|v| v.as_bool())
        .unwrap_or(false)
}

/// What compresses the stream inside OBS, as far as its settings tell.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct ObsEncoder {
    /// Named like Corneta's own encoders.
    pub kind: Option<&'static str>,
    pub x264_preset: Option<&'static str>,
}

const X264_PRESETS: [&str; 10] = [
    "ultrafast",
    "superfast",
    "veryfast",
    "faster",
    "fast",
    "medium",
    "slow",
    "slower",
    "veryslow",
    "placebo",
];

impl ObsEncoder {
    /// Takes the names of the simple output mode and the ids of the advanced one.
    pub fn new(encoder: &str, preset: Option<&str>) -> Self {
        let encoder = encoder.to_ascii_lowercase();
        let kind = [
            ("nvenc", "nvenc"),
            ("qsv", "qsv"),
            ("amf", "amf"),
            ("amd", "amf"),
            ("apple", "videotoolbox"),
            ("vaapi", "vaapi"),
            ("x264", "software"),
        ]
        .into_iter()
        .find_map(|(part, kind)| encoder.contains(part).then_some(kind));
        Self {
            kind,
            x264_preset: preset
                .filter(|_| kind == Some("software"))
                .and_then(|preset| {
                    X264_PRESETS
                        .into_iter()
                        .find(|known| known.eq_ignore_ascii_case(preset.trim()))
                }),
        }
    }

    pub fn or(self, other: Self) -> Self {
        Self {
            kind: self.kind.or(other.kind),
            x264_preset: self.x264_preset.or(other.x264_preset),
        }
    }
}

/// OBS's output video, plus the stream bitrate when the simple output mode exposes it.
#[derive(Clone, Copy, Debug, PartialEq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ObsVideo {
    pub output_width: u32,
    pub output_height: u32,
    pub fps_numerator: u32,
    pub fps_denominator: u32,
    /// The advanced output mode keeps the bitrate where obs-websocket cannot reach it.
    pub simple_kbps: Option<u32>,
    #[serde(default)]
    pub video_codec: crate::platforms::VideoCodec,
    #[serde(skip)]
    pub encoder: ObsEncoder,
    /// The size of the stream when the advanced mode scales it.
    #[serde(skip)]
    pub rescaled: Option<(u32, u32)>,
    #[serde(skip)]
    pub audio_kbps: Option<u32>,
    #[serde(skip)]
    pub cookie_id: Option<u64>,
}

impl ObsVideo {
    pub fn signal(&self) -> crate::engine::SourceSignal {
        let (width, height) = self
            .rescaled
            .unwrap_or((self.output_width, self.output_height));
        crate::engine::SourceSignal {
            width,
            height,
            fps: f64::from(self.fps_numerator) / f64::from(self.fps_denominator.max(1)),
            video_kbps: self.simple_kbps,
            video_codec: self.video_codec,
        }
    }
}

/// obs-websocket's OutputRunning status: video settings are locked while streaming or recording.
const OUTPUT_RUNNING: i64 = 500;

fn checked(resp: Value, req_type: &str) -> Result<Value, ConnErr> {
    if req_ok(&resp) {
        return Ok(resp
            .pointer("/d/responseData")
            .cloned()
            .unwrap_or(Value::Null));
    }
    let status = resp
        .pointer("/d/requestStatus")
        .cloned()
        .unwrap_or(Value::Null);
    Err(ConnErr {
        failure: ConnFailure::of_refusal(Some(&status)),
        msg: if status.get("code").and_then(Value::as_i64) == Some(OUTPUT_RUNNING) {
            Msg::ObsVideoOutputActive.now()
        } else {
            Msg::ObsRefusedRequest {
                req_type,
                response: &status.to_string(),
            }
            .now()
        },
    })
}

fn profile_parameter(socket: &mut Socket, category: &str, name: &str) -> Result<Value, ConnErr> {
    let resp = request_with(
        socket,
        "GetProfileParameter",
        "corneta-profile",
        json!({ "parameterCategory": category, "parameterName": name }),
    )?;
    checked(resp, "GetProfileParameter")
}

/// An unset profile parameter falls back to OBS's default value.
fn profile_value(v: &Value) -> Option<&str> {
    v.get("parameterValue")
        .and_then(Value::as_str)
        .or_else(|| v.get("defaultParameterValue").and_then(Value::as_str))
        .map(str::trim)
}

#[cfg(test)]
fn parse_obs_video(video: &Value, mode: &Value, bitrate: &Value) -> Option<ObsVideo> {
    parse_obs_video_with_encoder(video, mode, bitrate, None, None)
}

fn parse_obs_video_with_encoder(
    video: &Value,
    mode: &Value,
    bitrate: &Value,
    encoder: Option<&Value>,
    preset: Option<&Value>,
) -> Option<ObsVideo> {
    let number = |key: &str| {
        video
            .get(key)?
            .as_u64()
            .and_then(|n| u32::try_from(n).ok())
            .filter(|n| *n > 0)
    };
    let simple = profile_value(mode) == Some("Simple");
    let encoder = encoder.and_then(profile_value);
    Some(ObsVideo {
        output_width: number("outputWidth")?,
        output_height: number("outputHeight")?,
        fps_numerator: number("fpsNumerator")?,
        fps_denominator: number("fpsDenominator")?,
        simple_kbps: if simple {
            profile_value(bitrate).and_then(|kbps| kbps.parse().ok())
        } else {
            None
        },
        video_codec: encoder
            .map(crate::platforms::VideoCodec::from_obs_encoder)
            .unwrap_or_default(),
        encoder: encoder
            .map(|encoder| {
                // The advanced mode keeps its preset where obs-websocket cannot reach it.
                let preset = preset.filter(|_| simple).and_then(profile_value);
                ObsEncoder::new(encoder, preset)
            })
            .unwrap_or_default(),
        rescaled: None,
        audio_kbps: None,
        cookie_id: None,
    })
}

fn read_socket_codec(socket: &mut Socket, mode: Option<&Value>) -> crate::platforms::VideoCodec {
    let owned_mode;
    let mode_val = match mode {
        Some(m) => Some(m),
        None => {
            owned_mode = profile_parameter(socket, "Output", "Mode").ok();
            owned_mode.as_ref()
        }
    };
    let simple = mode_val.and_then(profile_value) == Some("Simple");
    let (cat, name) = if simple {
        ("SimpleOutput", "StreamEncoder")
    } else {
        ("AdvOut", "Encoder")
    };
    profile_parameter(socket, cat, name)
        .ok()
        .as_ref()
        .and_then(profile_value)
        .map(crate::platforms::VideoCodec::from_obs_encoder)
        .or_else(crate::obs_env::profile_video_codec)
        .unwrap_or_default()
}

pub fn read_video(host: &str, port: u16, password: &str) -> Result<ObsVideo, ConnErr> {
    let mut socket = connect_identify(host, port, password)?;
    let result = read_video_with(&mut socket);
    let _ = socket.close(None);
    result
}
fn read_video_with(socket: &mut Socket) -> Result<ObsVideo, ConnErr> {
    let video = checked(
        request_with(socket, "GetVideoSettings", "corneta-video", json!({}))?,
        "GetVideoSettings",
    )?;
    let mode = profile_parameter(socket, "Output", "Mode")?;
    let bitrate = profile_parameter(socket, "SimpleOutput", "VBitrate")?;
    let simple = profile_value(&mode) == Some("Simple");
    let (enc_cat, enc_name) = if simple {
        ("SimpleOutput", "StreamEncoder")
    } else {
        ("AdvOut", "Encoder")
    };
    let encoder = profile_parameter(socket, enc_cat, enc_name).ok();
    let preset = profile_parameter(socket, "SimpleOutput", "Preset").ok();
    let mut parsed =
        parse_obs_video_with_encoder(&video, &mode, &bitrate, encoder.as_ref(), preset.as_ref())
            .ok_or_else(|| ConnErr::from(Msg::ObsVideoUnreadable.now()))?;
    if encoder.is_none() {
        if let Some(fallback) = crate::obs_env::profile_video_codec() {
            parsed.video_codec = fallback;
        }
    }
    let mut parameter = |category: &str, name: &str| {
        let value = profile_parameter(socket, category, name).ok()?;
        profile_value(&value).map(str::to_owned)
    };
    if !simple {
        parsed.rescaled = crate::obs_env::rescaled_size(|name| parameter("AdvOut", name));
    }
    parsed.cookie_id =
        parameter("Panels", "CookieId").and_then(|id| crate::obs_env::parse_cookie_id(&id));
    parsed.audio_kbps = Some(crate::obs_env::sound_kbps(simple, parameter));
    Ok(parsed)
}

/// Writes only the output (scaled) resolution, the frame rate and, in simple mode, the bitrate.
fn write_video(host: &str, port: u16, password: &str, video: &ObsVideo) -> Result<(), ConnErr> {
    let mut socket = connect_identify(host, port, password)?;
    let result = write_video_with(&mut socket, video);
    let _ = socket.close(None);
    result
}
fn write_video_with(socket: &mut Socket, video: &ObsVideo) -> Result<(), ConnErr> {
    checked(
        request_with(
            socket,
            "SetVideoSettings",
            "corneta-set-video",
            json!({
                "outputWidth": video.output_width,
                "outputHeight": video.output_height,
                "fpsNumerator": video.fps_numerator,
                "fpsDenominator": video.fps_denominator,
            }),
        )?,
        "SetVideoSettings",
    )?;
    if let Some(kbps) = video.simple_kbps {
        checked(
            request_with(
                socket,
                "SetProfileParameter",
                "corneta-set-bitrate",
                json!({
                    "parameterCategory": "SimpleOutput",
                    "parameterName": "VBitrate",
                    "parameterValue": kbps.to_string(),
                }),
            )?,
            "SetProfileParameter",
        )?;
    }
    Ok(())
}

fn even(n: u32) -> u32 {
    (n / 2 * 2).max(2)
}

/// The OBS change that fits its signal within `limits`. It only lowers values and keeps the aspect ratio.
pub fn fit_video(current: &ObsVideo, limits: &crate::engine::CopyLimits) -> Option<ObsVideo> {
    let mut next = *current;
    let short = current.output_width.min(current.output_height);
    // A stream with a size of its own does not follow the output size.
    if short > limits.max_height && current.rescaled.is_none() {
        let scale = f64::from(limits.max_height) / f64::from(short);
        next.output_width = even((f64::from(current.output_width) * scale).round() as u32);
        next.output_height = even((f64::from(current.output_height) * scale).round() as u32);
    }
    if current.signal().fps > f64::from(limits.max_fps) + 0.5 {
        next.fps_numerator = limits.max_fps;
        next.fps_denominator = 1;
    }
    if current
        .simple_kbps
        .is_some_and(|kbps| kbps > limits.max_kbps)
    {
        next.simple_kbps = Some(limits.max_kbps);
    }
    (next != *current).then_some(next)
}

/// Applies the fit and returns the new video. The first backup is kept, since it holds the
/// settings from before any Corneta adjustment.
pub fn apply_fit(
    host: &str,
    port: u16,
    password: &str,
    limits: &crate::engine::CopyLimits,
    backup: &std::path::Path,
) -> Result<ObsVideo, ConnErr> {
    let mut socket = connect_identify(host, port, password)?;
    let result = (|| {
        let current = read_video_with(&mut socket)?;
        let Some(next) = fit_video(&current, limits) else {
            return Ok(current);
        };
        if !backup.is_file() {
            let saved = serde_json::to_vec(&current)
                .ok()
                .and_then(|bytes| std::fs::write(backup, bytes).ok());
            if saved.is_none() {
                return Err(ConnErr::from(Msg::ObsVideoBackupFailed.now()));
            }
        }
        write_video_with(&mut socket, &next)?;
        Ok(next)
    })();
    let _ = socket.close(None);
    result
}

pub fn undo_fit(
    host: &str,
    port: u16,
    password: &str,
    backup: &std::path::Path,
) -> Result<(), ConnErr> {
    let saved = std::fs::read(backup)
        .ok()
        .and_then(|bytes| serde_json::from_slice::<ObsVideo>(&bytes).ok())
        .ok_or_else(|| ConnErr::from(Msg::ObsVideoNoBackup.now()))?;
    write_video(host, port, password, &saved)?;
    let _ = std::fs::remove_file(backup);
    Ok(())
}

/// Renames a browser source that shows `path` under another overlay's name; adding that overlay under
/// its own name would otherwise put it on screen twice.
pub fn rename_browser_source(
    host: &str,
    port: u16,
    password: &str,
    from: &str,
    to: &str,
    path: &str,
) -> Result<(), String> {
    let mut socket = connect_identify(host, port, password)?;
    let list = request(&mut socket, "GetInputList", "corneta-inputs")?;
    let exists = |name: &str| {
        list["inputs"]
            .as_array()
            .is_some_and(|inputs| inputs.iter().any(|input| input["inputName"] == name))
    };
    if exists(from) && !exists(to) {
        let settings = request_with(
            &mut socket,
            "GetInputSettings",
            "corneta-settings",
            json!({ "inputName": from }),
        )?;
        let shown = settings
            .pointer("/d/responseData/inputSettings/url")
            .and_then(Value::as_str)
            .and_then(|url| tauri::Url::parse(url).ok())
            .is_some_and(|url| url.path() == path);
        if shown {
            request_with(
                &mut socket,
                "SetInputName",
                "corneta-rename",
                json!({ "inputName": from, "newInputName": to }),
            )?;
        }
    }
    let _ = socket.close(None);
    Ok(())
}

/// Gives every browser source that shows this overlay its new address, whatever the streamer called
/// it, and returns how many there were.
pub fn update_browser_sources(
    host: &str,
    port: u16,
    password: &str,
    url: &str,
) -> Result<usize, String> {
    let overlays = tauri::Url::parse(url)
        .ok()
        .and_then(|url| url.port_or_known_default())
        .ok_or("invalid overlay address")?;
    let page = crate::overlay::page_at(url, overlays);
    let mut socket = connect_identify(host, port, password)?;
    let sources = sources_showing(&mut socket, |shown| {
        let shown = crate::overlay::page_at(shown, overlays);
        shown.is_some() && shown == page
    })?;
    let mut updated = 0;
    for name in sources {
        let answer = request_with(
            &mut socket,
            "SetInputSettings",
            "corneta-update",
            json!({ "inputName": name, "inputSettings": { "url": url }, "overlay": true }),
        )?;
        updated += usize::from(req_ok(&answer));
    }
    let _ = socket.close(None);
    Ok(updated)
}

fn item_id(answer: &Value) -> Option<Value> {
    answer.pointer("/d/responseData/sceneItemId").cloned()
}

/// None when the scene does not have the source.
fn find_item(socket: &mut Socket, scene: &str, source: &str) -> Result<Option<Value>, String> {
    let found = request_with(
        socket,
        "GetSceneItemId",
        "corneta-itemid",
        json!({ "sceneName": scene, "sourceName": source }),
    )?;
    Ok(item_id(&found))
}

/// Inputs are global but scene items are not; attach an existing input to the current scene.
fn attached_item(socket: &mut Socket, scene: &str, source: &str) -> Result<Option<Value>, String> {
    let item = find_item(socket, scene, source)?;
    if item.is_some() {
        return Ok(item);
    }
    let added = request_with(
        socket,
        "CreateSceneItem",
        "corneta-additem",
        json!({ "sceneName": scene, "sourceName": source, "sceneItemEnabled": true }),
    )?;
    if !req_ok(&added) {
        return Err(Msg::ObsRefusedSceneItem {
            added: &added.to_string(),
        }
        .now());
    }
    Ok(item_id(&added))
}

/// Ubuntu and Debian build OBS without the plugin behind this source.
fn require_browser_source(socket: &mut Socket) -> Result<(), String> {
    let kinds = request(socket, "GetInputKindList", "corneta-kinds")?;
    let kinds = kinds.get("inputKinds").and_then(Value::as_array);
    if kinds.is_some_and(|kinds| !kinds.iter().any(|kind| kind == "browser_source")) {
        let _ = socket.close(None);
        return Err(Msg::ObsWithoutBrowserSource.now());
    }
    Ok(())
}

fn current_scene(socket: &mut Socket) -> Result<String, String> {
    let scene = request(socket, "GetCurrentProgramScene", "corneta-scene")?;
    let name = scene
        .get("currentProgramSceneName")
        .or_else(|| scene.get("sceneName"));
    name.and_then(Value::as_str)
        .map(str::to_owned)
        .ok_or_else(|| Msg::ObsCurrentSceneUnknown.now())
}

/// The names of the browser sources whose address is the one wanted, whatever the streamer called them.
fn sources_showing(
    socket: &mut Socket,
    wanted: impl Fn(&str) -> bool,
) -> Result<Vec<String>, String> {
    let list = request(socket, "GetInputList", "corneta-inputs")?;
    let mut names = Vec::new();
    for input in list["inputs"].as_array().into_iter().flatten() {
        let Some(name) = input["inputName"].as_str() else {
            continue;
        };
        if input["inputKind"] != "browser_source" {
            continue;
        }
        let settings = request_with(
            socket,
            "GetInputSettings",
            "corneta-settings",
            json!({ "inputName": name }),
        )?;
        let shown = settings.pointer("/d/responseData/inputSettings/url");
        if shown.and_then(Value::as_str).is_some_and(&wanted) {
            names.push(name.to_owned());
        }
    }
    Ok(names)
}

/// Puts the phone's picture in a corner of the scene, unless the scene already has it. The source is
/// the same in every scene, so that the phone sends its picture only once.
pub fn add_phone_camera(
    host: &str,
    port: u16,
    password: &str,
    name: &str,
    url: &str,
) -> Result<(), String> {
    let mut socket = connect_identify(host, port, password)?;
    require_browser_source(&mut socket)?;
    let scene = current_scene(&mut socket)?;
    let canvas = canvas::size(&mut socket)?.unwrap_or(canvas::FULL_HD);
    let item = match sources_showing(&mut socket, |shown| shown == url)?.first() {
        Some(source) if find_item(&mut socket, &scene, source)?.is_some() => None,
        Some(source) => attached_item(&mut socket, &scene, source)?,
        None => {
            let [width, height] = canvas::page_for(canvas);
            let created = request_with(
                &mut socket,
                "CreateInput",
                "corneta-create",
                json!({
                    "sceneName": scene,
                    "inputName": name,
                    "inputKind": "browser_source",
                    "inputSettings": { "url": url, "width": width, "height": height },
                    "sceneItemEnabled": true,
                }),
            )?;
            if !req_ok(&created) {
                let resp = &created.to_string();
                return Err(Msg::ObsRefusedSource { resp }.now());
            }
            item_id(&created)
        }
    };
    if let Some(item) = &item {
        canvas::to_corner(&mut socket, (&scene, item), canvas)?;
    }
    let _ = socket.close(None);
    Ok(())
}

/// The same as "Refresh cache of current page" in the properties of each source that shows `url`.
pub fn reload_browser_sources(
    host: &str,
    port: u16,
    password: &str,
    url: &str,
) -> Result<(), String> {
    let mut socket = connect_identify(host, port, password)?;
    for source in sources_showing(&mut socket, |shown| shown == url)? {
        request_with(
            &mut socket,
            "PressInputPropertiesButton",
            "corneta-reload",
            json!({ "inputName": source, "propertyName": "refreshnocache" }),
        )?;
    }
    let _ = socket.close(None);
    Ok(())
}

/// A new page covers the canvas. One that OBS already has keeps how the streamer arranged it.
pub fn add_or_update_browser_source(
    host: &str,
    port: u16,
    password: &str,
    input_name: &str,
    url: &str,
) -> Result<(), String> {
    let mut socket = connect_identify(host, port, password)?;
    require_browser_source(&mut socket)?;

    // OBS input names are global across scenes and types; reject collisions with non-browser inputs.
    let list = request(&mut socket, "GetInputList", "corneta-inputs")?;
    let existing_kind = list
        .get("inputs")
        .and_then(|v| v.as_array())
        .and_then(|arr| {
            arr.iter()
                .find(|i| i.get("inputName").and_then(|n| n.as_str()) == Some(input_name))
                .map(|i| {
                    i.get("inputKind")
                        .and_then(|k| k.as_str())
                        .unwrap_or("")
                        .to_string()
                })
        });
    if let Some(kind) = &existing_kind {
        if kind != "browser_source" {
            let _ = socket.close(None);
            return Err(Msg::ObsSourceNameTaken { input_name, kind }.now());
        }
    }
    let exists = existing_kind.is_some();

    let scene = current_scene(&mut socket)?;
    let canvas = canvas::size(&mut socket)?.unwrap_or(canvas::FULL_HD);
    let mut item = None;
    let mut page = Some(canvas::page_for(canvas));
    if exists {
        item = attached_item(&mut socket, &scene, input_name)?;
        page = match &item {
            Some(item) => canvas::refit(&mut socket, (&scene, item, input_name), canvas)?,
            None => None,
        };
    }
    let mut settings = json!({
        "url": url,
        // Route guest audio through OBS's mixer so it reaches the stream.
        "reroute_audio": true,
    });
    if let Some([width, height]) = page {
        settings["width"] = width.into();
        settings["height"] = height.into();
    }

    let resp = if exists {
        request_with(
            &mut socket,
            "SetInputSettings",
            "corneta-update",
            json!({ "inputName": input_name, "inputSettings": settings, "overlay": true }),
        )?
    } else {
        let created = request_with(
            &mut socket,
            "CreateInput",
            "corneta-create",
            json!({
                "sceneName": scene,
                "inputName": input_name,
                "inputKind": "browser_source",
                "inputSettings": settings,
                "sceneItemEnabled": true,
            }),
        )?;
        item = item_id(&created);
        created
    };
    if let (Some(item), true) = (&item, page.is_some_and(|page| page != canvas)) {
        canvas::cover(&mut socket, (&scene, item), canvas)?;
    }

    let _ = socket.close(None);
    if req_ok(&resp) {
        Ok(())
    } else {
        Err(Msg::ObsRefusedSource {
            resp: &resp.to_string(),
        }
        .now())
    }
}

/// Removing a Mesa input is idempotent when it is already missing.
pub fn remove_input(host: &str, port: u16, password: &str, input_name: &str) -> Result<(), String> {
    let mut socket = connect_identify(host, port, password)?;
    let resp = request_with(
        &mut socket,
        "RemoveInput",
        "corneta-remove",
        json!({ "inputName": input_name }),
    )?;
    let _ = socket.close(None);
    let not_found = resp
        .pointer("/d/requestStatus/code")
        .and_then(|v| v.as_u64())
        == Some(600);
    if req_ok(&resp) || not_found {
        Ok(())
    } else {
        Err(Msg::ObsRefusedRemoveSource {
            resp: &resp.to_string(),
        }
        .now())
    }
}

/// The game changes far less than the stats.
const GAME_EVERY: u32 = 5;

/// Attempts to reach OBS go on for the whole live, so only a new reason is worth a line in the log.
#[derive(Default)]
pub struct StatsAttempts {
    failure: Option<&'static str>,
}

impl StatsAttempts {
    fn news(&mut self, attempt: Result<(), ConnErr>) -> Option<&'static str> {
        let failure = attempt.err().map(|error| error.failure.code());
        let news = failure.filter(|_| failure != self.failure);
        self.failure = failure;
        news
    }

    pub fn log(&mut self, attempt: Result<(), ConnErr>) {
        if let Some(failure) = self.news(attempt) {
            log::info!("OBS stats unavailable: {failure}");
        }
    }
}

/// Stats are best-effort; unavailable OBS must not interrupt streaming. The captured game comes
/// over the same connection, because OBS can announce each new one to the streamer. Fails only when
/// it cannot connect.
pub fn poll_stats(
    host: &str,
    port: u16,
    password: &str,
    running: &Arc<AtomicBool>,
    mut on_stats: impl FnMut(ObsStats),
    mut on_game: impl FnMut(Vec<String>),
) -> Result<(), ConnErr> {
    let mut socket = connect_identify(host, port, password)?;
    // Bound reads so stalled OBS cannot retain the polling worker indefinitely.
    if let tungstenite::stream::MaybeTlsStream::Plain(tcp) = socket.get_mut() {
        let _ = tcp.set_read_timeout(Some(Duration::from_secs(5)));
    }
    log::info!("OBS stats: connected; collecting render and encode lag");

    let num = |v: &Value, k: &str| v.get(k).and_then(|x| x.as_f64()).unwrap_or(0.0);
    for round in 0u32.. {
        if !running.load(Ordering::Relaxed) {
            break;
        }
        if round.is_multiple_of(GAME_EVERY) {
            on_game(game::read(&mut socket).unwrap_or_default());
        }
        let stats = request(&mut socket, "GetStats", "corneta-stats");
        let status = request(&mut socket, "GetStreamStatus", "corneta-status");
        match (stats, status) {
            (Ok(st), Ok(ss)) => on_stats(ObsStats {
                active_fps: num(&st, "activeFps"),
                avg_render_ms: num(&st, "averageFrameRenderTime"),
                render_skipped: num(&st, "renderSkippedFrames") as u32,
                output_skipped: num(&ss, "outputSkippedFrames") as u32,
                congestion: num(&ss, "outputCongestion"),
            }),
            _ => break,
        }
        crate::wake::wait(running, Duration::from_secs(2));
    }
    let _ = socket.close(None);
    Ok(())
}

/// Scenes and Inputs event categories in obs-websocket v5.
const LINK_EVENTS: u32 = (1 << 2) | (1 << 3);

/// What the phone deck shows from OBS: scenes, the scene on air and the microphone.
#[derive(Clone, Debug, Default, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LinkState {
    pub connected: bool,
    pub scenes: Vec<String>,
    pub scene: Option<String>,
    pub mic: Option<MicState>,
}

#[derive(Clone, Debug, PartialEq, serde::Serialize)]
pub struct MicState {
    pub name: String,
    pub muted: bool,
}

pub enum LinkCmd {
    Scene(String),
    Mute(bool),
}

pub struct LinkRequest {
    pub cmd: LinkCmd,
    pub reply: std::sync::mpsc::Sender<Result<(), String>>,
}

/// OBS lists scenes bottom-up by index; the deck shows them in the order OBS's dock does.
pub(crate) fn scene_names(data: &Value) -> Vec<String> {
    let mut scenes: Vec<(i64, String)> = data
        .get("scenes")
        .and_then(Value::as_array)
        .map(|list| {
            list.iter()
                .filter_map(|scene| {
                    Some((
                        scene.get("sceneIndex").and_then(Value::as_i64).unwrap_or(0),
                        scene.get("sceneName")?.as_str()?.to_string(),
                    ))
                })
                .collect()
        })
        .unwrap_or_default();
    scenes.sort_by_key(|scene| std::cmp::Reverse(scene.0));
    scenes.into_iter().map(|(_, name)| name).collect()
}

/// Applies one obs-websocket event (op 5); true when the deck needs a fresh state.
pub(crate) fn apply_link_event(state: &mut LinkState, message: &Value) -> bool {
    let kind = message.pointer("/d/eventType").and_then(Value::as_str);
    let data = message
        .pointer("/d/eventData")
        .cloned()
        .unwrap_or(Value::Null);
    let text = |key: &str| data.get(key).and_then(Value::as_str).map(str::to_string);
    match kind {
        Some("CurrentProgramSceneChanged") => {
            let next = text("sceneName");
            let changed = state.scene != next;
            state.scene = next;
            changed
        }
        Some("SceneListChanged") => {
            let next = scene_names(&data);
            let changed = state.scenes != next;
            state.scenes = next;
            changed
        }
        Some("SceneNameChanged") => {
            let (Some(old), Some(new)) = (text("oldSceneName"), text("sceneName")) else {
                return false;
            };
            for name in &mut state.scenes {
                if *name == old {
                    name.clone_from(&new);
                }
            }
            if state.scene.as_deref() == Some(old.as_str()) {
                state.scene = Some(new);
            }
            true
        }
        Some("InputMuteStateChanged") => {
            let muted = data.get("inputMuted").and_then(Value::as_bool);
            match (&mut state.mic, text("inputName"), muted) {
                (Some(mic), Some(name), Some(muted)) if mic.name == name && mic.muted != muted => {
                    mic.muted = muted;
                    true
                }
                _ => false,
            }
        }
        Some("InputNameChanged") => match (&mut state.mic, text("oldInputName"), text("inputName"))
        {
            (Some(mic), Some(old), Some(new)) if mic.name == old => {
                mic.name = new;
                true
            }
            _ => false,
        },
        _ => false,
    }
}

fn link_idle(error: &tungstenite::Error) -> bool {
    matches!(error, tungstenite::Error::Io(e)
        if matches!(e.kind(), std::io::ErrorKind::WouldBlock | std::io::ErrorKind::TimedOut))
}

fn link_call(
    socket: &mut Socket,
    state: &mut LinkState,
    seq: &mut u64,
    req_type: &str,
    data: Value,
) -> Result<Value, String> {
    call_while(socket, seq, req_type, data, |event| {
        apply_link_event(state, event);
    })
}

/// Sends a request and waits for its response, handing over the events that arrive in between.
fn call_while(
    socket: &mut Socket,
    seq: &mut u64,
    req_type: &str,
    data: Value,
    mut on_event: impl FnMut(&Value),
) -> Result<Value, String> {
    *seq += 1;
    let id = format!("corneta-{seq}");
    send_json(
        socket,
        &json!({ "op": 6, "d": { "requestType": req_type, "requestId": id, "requestData": data } }),
    )?;
    let deadline = std::time::Instant::now() + Duration::from_secs(5);
    while std::time::Instant::now() < deadline {
        match socket.read() {
            Ok(Message::Text(text)) => {
                let Ok(message) = serde_json::from_str::<Value>(&text) else {
                    continue;
                };
                match message.get("op").and_then(Value::as_i64) {
                    Some(5) => on_event(&message),
                    Some(7)
                        if message.pointer("/d/requestId").and_then(Value::as_str) == Some(&id) =>
                    {
                        if req_ok(&message) {
                            return Ok(message
                                .pointer("/d/responseData")
                                .cloned()
                                .unwrap_or(Value::Null));
                        }
                        let comment = message
                            .pointer("/d/requestStatus/comment")
                            .and_then(Value::as_str)
                            .unwrap_or(req_type);
                        return Err(Msg::DeckObsRefused { e: comment }.now());
                    }
                    _ => {}
                }
            }
            Ok(Message::Close(_)) => return Err(Msg::ObsConnectionClosed.now()),
            Ok(_) => {}
            Err(e) if link_idle(&e) => {}
            Err(e) => return Err(e.to_string()),
        }
    }
    Err(Msg::DeckObsUnavailable.now())
}

fn link_snapshot(socket: &mut Socket, seq: &mut u64) -> Result<LinkState, String> {
    let mut state = LinkState {
        connected: true,
        ..LinkState::default()
    };
    let scenes = link_call(socket, &mut state, seq, "GetSceneList", json!({}))?;
    state.scenes = scene_names(&scenes);
    state.scene = scenes
        .get("currentProgramSceneName")
        .and_then(Value::as_str)
        .map(str::to_string);
    let special = link_call(socket, &mut state, seq, "GetSpecialInputs", json!({}))?;
    if let Some(name) = special.get("mic1").and_then(Value::as_str) {
        let mute = link_call(
            socket,
            &mut state,
            seq,
            "GetInputMute",
            json!({ "inputName": name }),
        )?;
        state.mic = Some(MicState {
            name: name.to_string(),
            muted: mute
                .get("inputMuted")
                .and_then(Value::as_bool)
                .unwrap_or(false),
        });
    }
    Ok(state)
}

fn link_run_command(
    socket: &mut Socket,
    state: &mut LinkState,
    seq: &mut u64,
    cmd: LinkCmd,
) -> Result<(), String> {
    match cmd {
        LinkCmd::Scene(name) => {
            link_call(
                socket,
                state,
                seq,
                "SetCurrentProgramScene",
                json!({ "sceneName": name }),
            )?;
            state.scene = Some(name);
        }
        LinkCmd::Mute(muted) => {
            let Some(mic) = state.mic.clone() else {
                return Err(Msg::DeckObsNoMic.now());
            };
            link_call(
                socket,
                state,
                seq,
                "SetInputMute",
                json!({ "inputName": mic.name, "inputMuted": muted }),
            )?;
            if let Some(mic) = &mut state.mic {
                mic.muted = muted;
            }
        }
    }
    Ok(())
}

/// Keeps one OBS connection for the phone deck while `wanted` holds. Blocking; run on its own thread.
pub(crate) fn run_link(
    password: impl Fn() -> String,
    wanted: impl Fn() -> bool,
    alive: Arc<AtomicBool>,
    shared: Arc<std::sync::Mutex<LinkState>>,
    requests: std::sync::mpsc::Receiver<LinkRequest>,
    changed: impl Fn(),
) {
    let publish = |next: LinkState| {
        let mut current = shared.lock().unwrap();
        if *current != next {
            *current = next;
            drop(current);
            changed();
        }
    };
    let refuse_pending = || {
        while let Ok(request) = requests.try_recv() {
            let _ = request.reply.send(Err(Msg::DeckObsUnavailable.now()));
        }
    };
    let pause = |ms: u64| {
        crate::wake::wait_while(Duration::from_millis(ms), || {
            alive.load(Ordering::Relaxed) && wanted()
        })
    };
    while alive.load(Ordering::Relaxed) {
        if !wanted() {
            publish(LinkState::default());
            refuse_pending();
            crate::wake::wait_while(Duration::from_secs(60), || {
                alive.load(Ordering::Relaxed) && !wanted()
            });
            continue;
        }
        let (port, secret) = crate::obs_env::connection(&password());
        let mut socket =
            match connect_with_events(crate::commands::OBS_WS_HOST, port, &secret, LINK_EVENTS) {
                Ok(socket) => socket,
                Err(_) => {
                    publish(LinkState::default());
                    refuse_pending();
                    pause(3000);
                    continue;
                }
            };
        if let tungstenite::stream::MaybeTlsStream::Plain(tcp) = socket.get_mut() {
            let _ = tcp.set_read_timeout(Some(Duration::from_millis(200)));
        }
        let mut seq = 0u64;
        let mut state = match link_snapshot(&mut socket, &mut seq) {
            Ok(state) => state,
            Err(e) => {
                log::warn!("deck: OBS link setup failed: {e}");
                let _ = socket.close(None);
                publish(LinkState::default());
                pause(3000);
                continue;
            }
        };
        publish(state.clone());
        'session: while alive.load(Ordering::Relaxed) && wanted() {
            while let Ok(request) = requests.try_recv() {
                let result = link_run_command(&mut socket, &mut state, &mut seq, request.cmd);
                let _ = request.reply.send(result);
                publish(state.clone());
            }
            match socket.read() {
                Ok(Message::Text(text)) => {
                    if let Ok(message) = serde_json::from_str::<Value>(&text) {
                        if message.get("op").and_then(Value::as_i64) == Some(5)
                            && apply_link_event(&mut state, &message)
                        {
                            publish(state.clone());
                        }
                    }
                }
                Ok(Message::Close(_)) => break 'session,
                Ok(_) => {}
                Err(e) if link_idle(&e) => {}
                Err(_) => break 'session,
            }
        }
        let _ = socket.close(None);
        publish(LinkState::default());
    }
    publish(LinkState::default());
    refuse_pending();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_spelling_of_this_pc_counts_as_corneta() {
        let ours = "rtmp://127.0.0.1:1935/live";
        for server in [
            ours,
            "rtmp://127.0.0.1:1935/live/",
            " rtmp://localhost:1935/live ",
            "rtmp://localhost/live",
            "rtmp://LOCALHOST:1935/live",
            "RTMP://Localhost/live/",
        ] {
            assert!(same_server(server, ours), "{server}");
        }
        for server in [
            "",
            "auto",
            "rtmp://127.0.0.1:1936/live",
            "rtmp://127.0.0.1:19350/live",
            "rtmp://127.0.0.1:1935/other",
            "rtmp://127.0.0.1:1935/Live",
            "rtmps://127.0.0.1:1935/live",
            "rtmp://live.example/live",
            "rtmp://localhost.example/live",
        ] {
            assert!(!same_server(server, ours), "{server}");
        }
        assert!(!same_server(
            "rtmp://localhost/live",
            "rtmp://127.0.0.1:1936/live"
        ));
    }

    #[test]
    fn only_protocol_failures_count_as_obs_defects() {
        for failure in [
            ConnFailure::Connect,
            ConnFailure::PasswordRequired,
            ConnFailure::AuthenticationFailed,
            ConnFailure::Identification,
            ConnFailure::NotReady,
        ] {
            assert!(failure.is_user_setup(), "{failure:?}");
        }
        for failure in [ConnFailure::Exchange, ConnFailure::RequestRefused] {
            assert!(!failure.is_user_setup(), "{failure:?}");
        }
    }

    #[test]
    fn stream_requests_to_a_closed_obs_are_user_setup_failures() {
        let port = std::net::TcpListener::bind("127.0.0.1:0")
            .and_then(|listener| listener.local_addr())
            .map(|address| address.port())
            .unwrap();
        let started = std::time::Instant::now();
        let url = "rtmp://127.0.0.1:1935/live/corneta";
        let error =
            set_stream("127.0.0.1", port, "", url, true, || true).expect_err("a closed port");
        assert!(error.is_user_setup());
        assert!(
            started.elapsed() < Duration::from_millis(1_500),
            "going live must not wait for an OBS that is closed"
        );
    }

    #[test]
    fn deck_scenes_follow_the_obs_dock_order() {
        let data = json!({ "scenes": [
            { "sceneName": "Intervalo", "sceneIndex": 0 },
            { "sceneName": "Conversa", "sceneIndex": 1 },
            { "sceneName": "Jogo", "sceneIndex": 2 },
        ]});
        assert_eq!(scene_names(&data), ["Jogo", "Conversa", "Intervalo"]);
        assert!(scene_names(&json!({})).is_empty());
    }

    #[test]
    fn deck_link_events_update_scene_and_microphone() {
        let event = |kind: &str, data: Value| json!({ "op": 5, "d": { "eventType": kind, "eventData": data } });
        let mut state = LinkState {
            connected: true,
            scenes: vec!["Jogo".into(), "Conversa".into()],
            scene: Some("Jogo".into()),
            mic: Some(MicState {
                name: "Mic/Aux".into(),
                muted: false,
            }),
        };
        assert!(apply_link_event(
            &mut state,
            &event(
                "CurrentProgramSceneChanged",
                json!({ "sceneName": "Conversa" })
            )
        ));
        assert_eq!(state.scene.as_deref(), Some("Conversa"));
        assert!(!apply_link_event(
            &mut state,
            &event(
                "CurrentProgramSceneChanged",
                json!({ "sceneName": "Conversa" })
            )
        ));
        assert!(apply_link_event(
            &mut state,
            &event(
                "SceneNameChanged",
                json!({ "oldSceneName": "Conversa", "sceneName": "Papo" })
            )
        ));
        assert_eq!(state.scenes, ["Jogo", "Papo"]);
        assert_eq!(state.scene.as_deref(), Some("Papo"));
        assert!(apply_link_event(
            &mut state,
            &event(
                "InputMuteStateChanged",
                json!({ "inputName": "Mic/Aux", "inputMuted": true })
            )
        ));
        assert!(state.mic.as_ref().unwrap().muted);
        // Another input muting is not the deck's microphone.
        assert!(!apply_link_event(
            &mut state,
            &event(
                "InputMuteStateChanged",
                json!({ "inputName": "Desktop Audio", "inputMuted": false })
            )
        ));
        assert!(apply_link_event(
            &mut state,
            &event(
                "InputNameChanged",
                json!({ "oldInputName": "Mic/Aux", "inputName": "Microfone" })
            )
        ));
        assert_eq!(state.mic.as_ref().unwrap().name, "Microfone");
        assert!(!apply_link_event(
            &mut state,
            &event("StreamStateChanged", json!({}))
        ));
    }

    #[test]
    fn connection_diagnostics_and_ipc_messages_have_separate_contracts() {
        for locale in crate::i18n::Locale::ALL {
            for (failure, message, code, auth) in [
                (
                    ConnFailure::Connect,
                    Msg::ObsConnectFailed {
                        url: "ws://private-fixture.invalid:4455",
                        e: "private-fixture",
                    },
                    "connection_failed",
                    false,
                ),
                (
                    ConnFailure::PasswordRequired,
                    Msg::ObsPasswordRequired,
                    "password_required",
                    true,
                ),
                (
                    ConnFailure::Identification,
                    Msg::ObsIdentifyFailed {
                        identified: "private-fixture",
                    },
                    "identification_failed",
                    true,
                ),
                (
                    ConnFailure::AuthenticationFailed,
                    Msg::ObsPasswordRejected,
                    "authentication_failed",
                    true,
                ),
            ] {
                let text = message.text(locale);
                let error = ConnErr {
                    failure,
                    msg: text.clone(),
                };
                assert_eq!(error.to_string(), code);
                assert_eq!(error.failure.is_auth(), auth);
                assert!(!error.to_string().contains("private-fixture"));
                assert_eq!(String::from(error), text);
            }
            let text = Msg::ObsConnectionClosed.text(locale);
            let error = ConnErr::from(text.clone());
            assert_eq!(error.to_string(), "exchange_failed");
            assert!(!error.failure.is_auth());
            assert_eq!(String::from(error), text);
        }
    }

    #[test]
    fn failures_reach_the_ui_as_stable_codes_with_their_message() {
        let failure = ObsFailure::from(ConnErr {
            failure: ConnFailure::AuthenticationFailed,
            msg: "senha recusada".into(),
        });
        assert_eq!(
            serde_json::to_value(&failure).unwrap(),
            json!({ "code": "authenticationFailed", "message": "senha recusada" })
        );
        for (failure, code) in [
            (ConnFailure::Connect, "connectionFailed"),
            (ConnFailure::Exchange, "exchangeFailed"),
            (ConnFailure::PasswordRequired, "passwordRequired"),
            (ConnFailure::Identification, "identificationFailed"),
            (ConnFailure::RequestRefused, "requestRefused"),
            (ConnFailure::NotReady, "requestRefused"),
        ] {
            assert_eq!(serde_json::to_value(failure).unwrap(), json!(code));
        }
    }

    #[test]
    fn a_rejected_password_is_an_authentication_failure_not_a_missing_obs() {
        use tungstenite::protocol::{frame::coding::CloseCode, CloseFrame};
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let server = std::thread::spawn(move || {
            let (stream, _) = listener.accept().unwrap();
            let mut ws = tungstenite::accept(stream).unwrap();
            let hello = json!({
                "op": 0,
                "d": { "rpcVersion": 1, "authentication": { "challenge": "Y2g=", "salt": "c2FsdA==" } }
            });
            ws.send(Message::Text(hello.to_string().into())).unwrap();
            let _identify = ws.read().unwrap();
            ws.close(Some(CloseFrame {
                code: CloseCode::from(4009),
                reason: "".into(),
            }))
            .unwrap();
            while ws.read().is_ok() {}
        });
        let error = match connect_identify("127.0.0.1", port, "wrong-password") {
            Err(error) => error,
            Ok(_) => panic!("a rejected password must not connect"),
        };
        server.join().unwrap();
        assert_eq!(error.failure, ConnFailure::AuthenticationFailed);
        assert!(error.failure.is_auth());
    }

    /// Accepts one connection as an OBS that answers by request type and returns the requests it got.
    /// `refuses` names a request it turns down, with the status code in `code`.
    pub(super) fn fake_obs(answers: Value) -> (u16, std::thread::JoinHandle<Vec<Value>>) {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let server = std::thread::spawn(move || {
            let (stream, _) = listener.accept().unwrap();
            let mut ws = tungstenite::accept(stream).unwrap();
            let text = |v: Value| Message::Text(v.to_string().into());
            ws.send(text(json!({ "op": 0, "d": { "rpcVersion": 1 } })))
                .unwrap();
            let _identify = ws.read().unwrap();
            ws.send(text(json!({ "op": 2, "d": {} }))).unwrap();
            let mut requests = Vec::new();
            while let Ok(Message::Text(message)) = ws.read() {
                let request = serde_json::from_str::<Value>(&message).unwrap()["d"].take();
                let data = &answers[request["requestType"].as_str().unwrap()];
                let done = answers["refuses"] != request["requestType"];
                let code = if done {
                    json!(100)
                } else {
                    answers["code"].clone()
                };
                ws.send(text(json!({
                    "op": 7,
                    "d": { "requestStatus": { "result": done, "code": code }, "responseData": data }
                })))
                .unwrap();
                requests.push(request);
            }
            requests
        });
        (port, server)
    }

    #[test]
    fn only_an_obs_that_sends_here_is_started_or_stopped() {
        let ours = "rtmp://127.0.0.1:1935/live/corneta";
        let service = |kind: &str, server: &str, key: &str| {
            json!({ "GetStreamServiceSettings": {
                "streamServiceType": kind,
                "streamServiceSettings": { "server": server, "key": key }
            }})
        };
        for (answers, here) in [
            (
                service("rtmp_custom", "rtmp://127.0.0.1:1935/live", "corneta"),
                true,
            ),
            (
                service("rtmp_custom", "rtmp://localhost/live/", " corneta\n"),
                true,
            ),
            (
                service("rtmp_custom", "rtmp://live.example/live", "corneta"),
                false,
            ),
            (
                service("rtmp_custom", "rtmp://127.0.0.1:1935/live", "another"),
                false,
            ),
            (service("rtmp_common", "auto", "corneta"), false),
            (json!({}), false),
        ] {
            for (start, request) in [(true, "StartStream"), (false, "StopStream")] {
                let (port, obs) = fake_obs(answers.clone());
                let change = set_stream("127.0.0.1", port, "", ours, start, || true)
                    .map_err(String::from)
                    .unwrap();
                let (expected, last) = if here {
                    (StreamChange::Changed, request)
                } else {
                    (StreamChange::Elsewhere, "GetStreamServiceSettings")
                };
                assert_eq!(change, expected, "{answers}");
                assert_eq!(obs.join().unwrap().pop().unwrap()["requestType"], last);
            }
            let (port, _obs) = fake_obs(answers.clone());
            let seen = check("127.0.0.1", port, "", ours);
            assert_eq!(seen.pointing_at_corneta, here, "{answers}");
        }
    }

    #[test]
    fn an_obs_that_will_not_start_is_told_from_one_out_of_reach() {
        let ours = "rtmp://127.0.0.1:1935/live/corneta";
        let start = |port| set_stream("127.0.0.1", port, "", ours, true, || true);
        // 702 is OBS turning the stream down; 207 only means that it is still opening.
        for (refuses, code, refusal) in [
            ("StartStream", 702, true),
            ("StartStream", 207, false),
            ("GetStreamServiceSettings", 207, false),
        ] {
            let (port, obs) = fake_obs(json!({
                "refuses": refuses,
                "code": code,
                "GetStreamServiceSettings": {
                    "streamServiceType": "rtmp_custom",
                    "streamServiceSettings": { "server": "rtmp://127.0.0.1:1935/live", "key": "corneta" }
                }
            }));
            let error = start(port).expect_err("a refusal");
            assert_eq!(error.is_refusal(), refusal, "{refuses} {code}");
            obs.join().unwrap();
        }
        let closed = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let port = closed.local_addr().unwrap().port();
        drop(closed);
        assert!(start(port).is_err_and(|error| !error.is_refusal()));
    }

    #[test]
    fn an_order_nobody_waits_for_anymore_leaves_obs_as_it_was() {
        let ours = "rtmp://127.0.0.1:1935/live/corneta";
        let here = json!({ "GetStreamServiceSettings": {
            "streamServiceType": "rtmp_custom",
            "streamServiceSettings": { "server": "rtmp://127.0.0.1:1935/live", "key": "corneta" }
        }});
        for start in [true, false] {
            let (port, obs) = fake_obs(here.clone());
            let change = set_stream("127.0.0.1", port, "", ours, start, || false)
                .map_err(String::from)
                .unwrap();
            assert_eq!(change, StreamChange::TooLate);
            let last = obs.join().unwrap().pop().unwrap();
            assert_eq!(last["requestType"], "GetStreamServiceSettings");
        }
    }

    #[test]
    fn an_obs_without_the_browser_source_is_explained_before_the_scene_changes() {
        let add = |port| {
            let url = "http://127.0.0.1:9/overlay";
            add_or_update_browser_source("127.0.0.1", port, "", "Fixture alerts", url)
        };
        let with_kinds = |kinds: Value| {
            fake_obs(json!({
                "GetInputKindList": { "inputKinds": kinds },
                "GetCurrentProgramScene": { "currentProgramSceneName": "Live" },
            }))
        };
        let (port, obs) = with_kinds(json!(["ffmpeg_source"]));
        assert_eq!(add(port), Err(Msg::ObsWithoutBrowserSource.now()));
        assert_eq!(obs.join().unwrap().len(), 1);

        let (port, obs) = with_kinds(json!(["ffmpeg_source", "browser_source"]));
        assert_eq!(add(port), Ok(()));
        let created = obs.join().unwrap().pop().unwrap();
        assert_eq!(created["requestType"], "CreateInput");
        assert_eq!(created["requestData"]["sceneName"], "Live");
        assert_eq!(created["requestData"]["inputKind"], "browser_source");
    }

    #[test]
    fn a_chat_source_left_under_the_alerts_name_is_renamed_once() {
        for (names, path, renamed) in [
            (&["Alerts"][..], "/chat", true),
            (&["Alerts"][..], "/alerts", false),
            (&["Alerts", "Chat"][..], "/chat", false),
            (&["Camera"][..], "/chat", false),
        ] {
            let inputs: Vec<Value> = names.iter().map(|n| json!({ "inputName": n })).collect();
            let url = format!("http://127.0.0.1:7393{path}?x=1");
            let (port, obs) = fake_obs(json!({
                "GetInputList": { "inputs": inputs },
                "GetInputSettings": { "inputSettings": { "url": url } },
            }));
            rename_browser_source("127.0.0.1", port, "", "Alerts", "Chat", "/chat").unwrap();
            let last = obs.join().unwrap().pop().unwrap();
            assert_eq!(
                last["requestType"] == "SetInputName",
                renamed,
                "{names:?} {path}"
            );
            if renamed {
                assert_eq!(
                    last["requestData"],
                    json!({ "inputName": "Alerts", "newInputName": "Chat" })
                );
            }
        }
    }

    #[test]
    fn an_overlay_gets_its_new_address_under_any_name() {
        let update = |shown: &str| {
            let (port, obs) = fake_obs(json!({
                "GetInputList": { "inputs": [
                    { "inputName": "Camera", "inputKind": "dshow_input" },
                    { "inputName": "my chat", "inputKind": "browser_source" },
                ] },
                "GetInputSettings": { "inputSettings": { "url": shown, "width": 600 } },
            }));
            let new = "http://127.0.0.1:7393/chat";
            let updated = update_browser_sources("127.0.0.1", port, "", new).unwrap();
            (updated, obs.join().unwrap().pop().unwrap())
        };
        let (updated, last) = update("http://localhost:7393/chat?pos=top&size=30");
        assert_eq!(updated, 1);
        assert_eq!(last["requestType"], "SetInputSettings");
        assert_eq!(
            last["requestData"],
            json!({
                "inputName": "my chat",
                "inputSettings": { "url": "http://127.0.0.1:7393/chat" },
                "overlay": true,
            })
        );
        for other in [
            "http://127.0.0.1:7393/alerts",
            "http://localhost:8080/chat",
            "https://example.invalid/chat",
        ] {
            let (updated, last) = update(other);
            assert_eq!(updated, 0);
            assert_eq!(last["requestType"], "GetInputSettings", "{other}");
        }
    }

    #[test]
    fn only_the_sources_that_show_an_address_are_reloaded() {
        let camera = "http://127.0.0.1:7398/camera";
        let pressed = |shown: &str| {
            let (port, obs) = fake_obs(json!({
                "GetInputList": { "inputs": [
                    { "inputName": "Webcam", "inputKind": "dshow_input" },
                    { "inputName": "Hands", "inputKind": "browser_source" },
                ] },
                "GetInputSettings": { "inputSettings": { "url": shown } },
            }));
            reload_browser_sources("127.0.0.1", port, "", camera).unwrap();
            let mut requests = obs.join().unwrap();
            requests.retain(|request| request["requestType"] == "PressInputPropertiesButton");
            requests
                .into_iter()
                .map(|mut request| request["requestData"].take())
                .collect::<Vec<_>>()
        };
        let button = json!({ "inputName": "Hands", "propertyName": "refreshnocache" });
        assert_eq!(pressed(camera), [button]);
        assert!(pressed("http://127.0.0.1:7393/chat").is_empty());
    }

    #[test]
    fn provider_exchange_text_cannot_enter_connection_diagnostics() {
        let private = "falha privada https://example.invalid/private-fixture";
        let error = ConnErr::from(private.to_string());
        assert_eq!(error.to_string(), "exchange_failed");
        assert_eq!(
            StatsAttempts::default().news(Err(ConnErr::from(private.to_string()))),
            Some("exchange_failed")
        );
        assert_eq!(String::from(error), private);
    }

    #[test]
    fn a_live_without_obs_logs_each_reason_once() {
        let closed = || {
            Err(ConnErr {
                failure: ConnFailure::Connect,
                msg: String::new(),
            })
        };
        let locked = || {
            Err(ConnErr {
                failure: ConnFailure::PasswordRequired,
                msg: String::new(),
            })
        };
        let mut attempts = StatsAttempts::default();
        assert_eq!(attempts.news(closed()), Some(ConnFailure::Connect.code()));
        assert_eq!(attempts.news(closed()), None);
        assert_eq!(attempts.news(closed()), None);
        assert_eq!(
            attempts.news(locked()),
            Some(ConnFailure::PasswordRequired.code())
        );
        assert_eq!(attempts.news(Ok(())), None);
        assert_eq!(
            attempts.news(closed()),
            Some(ConnFailure::Connect.code()),
            "OBS closed after it was connected"
        );
    }

    #[test]
    fn obs_auth_is_deterministic_and_input_sensitive() {
        let (p, s, c) = ("senha", "c2FsdA==", "Y2hhbGxlbmdl");
        let a = obs_auth_response(p, s, c);
        assert_eq!(a.len(), 44);
        assert_eq!(a, obs_auth_response(p, s, c));
        assert_ne!(a, obs_auth_response("outra", s, c));
        assert_ne!(a, obs_auth_response(p, "b3V0cm8=", c));
        assert_ne!(a, obs_auth_response(p, s, "b3V0cm8="));
    }

    #[test]
    fn obs_auth_matches_known_vector() {
        // Independently computed known-answer vector verifies the v5 hash and concatenation order.
        assert_eq!(
            obs_auth_response("senha", "c2FsdA==", "Y2hhbGxlbmdl"),
            "+8Ytw+UBaCto3PZWaabX3QK0lhU/2NwTnVBbh4BAt80="
        );
    }

    fn video(width: u32, height: u32, fps: (u32, u32), simple_kbps: Option<u32>) -> ObsVideo {
        ObsVideo {
            output_width: width,
            output_height: height,
            fps_numerator: fps.0,
            fps_denominator: fps.1,
            simple_kbps,
            video_codec: crate::platforms::VideoCodec::H264,
            encoder: ObsEncoder::default(),
            rescaled: None,
            audio_kbps: None,
            cookie_id: None,
        }
    }

    #[test]
    fn obs_video_settings_and_the_simple_bitrate_are_read() {
        let settings = json!({
            "baseWidth": 2560, "baseHeight": 1440,
            "outputWidth": 1920, "outputHeight": 1080,
            "fpsNumerator": 60000, "fpsDenominator": 1001
        });
        let simple = json!({ "parameterValue": "Simple", "defaultParameterValue": "Simple" });
        let advanced = json!({ "parameterValue": "Advanced", "defaultParameterValue": "Simple" });
        let unset_bitrate = json!({ "parameterValue": null, "defaultParameterValue": "2500" });
        assert_eq!(
            parse_obs_video(&settings, &simple, &unset_bitrate),
            Some(video(1920, 1080, (60000, 1001), Some(2500)))
        );
        assert_eq!(
            parse_obs_video(&settings, &advanced, &json!({ "parameterValue": "9000" })),
            Some(video(1920, 1080, (60000, 1001), None)),
            "the simple-mode bitrate does not apply to advanced output"
        );
        assert_eq!(
            parse_obs_video(&json!({ "outputWidth": 0 }), &simple, &unset_bitrate),
            None
        );
        let with = |mode: &Value, encoder: &str, preset: &str| {
            parse_obs_video_with_encoder(
                &settings,
                mode,
                &unset_bitrate,
                Some(&json!({ "parameterValue": encoder })),
                Some(&json!({ "parameterValue": null, "defaultParameterValue": preset })),
            )
            .unwrap()
        };
        let hevc = with(&advanced, "jim_hevc_nvenc", "veryfast");
        assert_eq!(hevc.video_codec, crate::platforms::VideoCodec::Hevc);
        assert_eq!(
            hevc.signal().video_codec,
            crate::platforms::VideoCodec::Hevc
        );
        assert_eq!(
            hevc.encoder,
            ObsEncoder {
                kind: Some("nvenc"),
                x264_preset: None
            }
        );
        let x264 = |x264_preset| ObsEncoder {
            kind: Some("software"),
            x264_preset,
        };
        assert_eq!(
            with(&simple, "x264", "faster").encoder,
            x264(Some("faster"))
        );
        assert_eq!(
            with(&advanced, "obs_x264", "faster").encoder,
            x264(None),
            "the preset of the simple mode does not apply to advanced output"
        );
    }

    #[test]
    fn obs_encoders_are_named_like_the_ones_of_corneta() {
        for (kind, names) in [
            ("software", ["x264", "obs_x264", "x264_lowcpu"].as_slice()),
            (
                "nvenc",
                &[
                    "nvenc",
                    "nvenc_av1",
                    "jim_nvenc",
                    "ffmpeg_nvenc",
                    "obs_nvenc_h264_tex",
                    "obs_nvenc_hevc_soft",
                ],
            ),
            ("qsv", &["qsv", "qsv_av1", "obs_qsv11_v2", "obs_qsv11_hevc"]),
            (
                "amf",
                &["amd", "amd_hevc", "h264_texture_amf", "h265_fallback_amf"],
            ),
            (
                "videotoolbox",
                &["apple_h264", "com.apple.videotoolbox.videoencoder.ave.avc"],
            ),
            ("vaapi", &["ffmpeg_vaapi_tex", "hevc_ffmpeg_vaapi"]),
        ] {
            for name in names {
                assert_eq!(ObsEncoder::new(name, None).kind, Some(kind), "{name}");
            }
        }
        assert_eq!(ObsEncoder::new("ffmpeg_svt_av1", None).kind, None);
        assert_eq!(
            ObsEncoder::new("obs_x264", Some("-vf movie=x")).x264_preset,
            None
        );
        assert_eq!(ObsEncoder::new("nvenc", Some("medium")).x264_preset, None);
    }

    #[test]
    fn fitting_obs_only_lowers_and_keeps_the_aspect_ratio() {
        let twitch = crate::engine::copy_limits("twitch").unwrap();
        assert_eq!(
            fit_video(&video(2560, 1440, (60, 1), Some(9000)), &twitch),
            Some(video(1920, 1080, (60, 1), Some(6000)))
        );
        assert_eq!(
            fit_video(&video(3440, 1440, (120, 1), None), &twitch),
            Some(video(2580, 1080, (60, 1), None))
        );
        assert_eq!(
            fit_video(&video(1280, 720, (30, 1), Some(3000)), &twitch),
            None,
            "a signal under the limits is never raised"
        );
        assert_eq!(
            fit_video(&video(1920, 1080, (60000, 1001), Some(6000)), &twitch),
            None
        );
        let rescaled = ObsVideo {
            rescaled: Some((1280, 720)),
            ..video(2560, 1440, (60, 1), None)
        };
        assert_eq!(fit_video(&rescaled, &twitch), None);
    }

    #[test]
    fn undo_needs_a_saved_backup() {
        let dir = std::env::temp_dir().join(format!("corneta-obs-fit-{}", std::process::id()));
        let _ = std::fs::create_dir_all(&dir);
        let backup = dir.join("obs-video-backup.json");
        let _ = std::fs::remove_file(&backup);
        assert!(
            undo_fit("127.0.0.1", 9, "", &backup).is_err(),
            "nothing to undo"
        );
        std::fs::write(
            &backup,
            serde_json::to_vec(&video(2560, 1440, (60, 1), None)).unwrap(),
        )
        .unwrap();
        let saved: ObsVideo = serde_json::from_slice(&std::fs::read(&backup).unwrap()).unwrap();
        assert_eq!(saved, video(2560, 1440, (60, 1), None));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
