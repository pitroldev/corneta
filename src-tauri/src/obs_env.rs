//! What Corneta can learn about OBS on this PC without its WebSocket: whether it is installed and
//! running, and how its WebSocket server is set up. Read-only: nothing here changes OBS's files.
use std::path::{Path, PathBuf};

#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "linux")]
use linux::config_dir;
#[cfg(all(test, target_os = "linux", corneta_contributor))]
pub(crate) use linux::spawn as spawn_fixture_obs;
#[cfg(target_os = "linux")]
pub use linux::{environment, open};

/// OBS's own default; Corneta falls back to it when the settings cannot be read.
pub const DEFAULT_PORT: u16 = 4455;

#[derive(serde::Serialize, Debug, Default, PartialEq, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ObsEnvironment {
    pub installed: bool,
    pub running: bool,
    /// `None` when OBS's settings could not be read, so the UI must not claim either state.
    pub websocket_enabled: Option<bool>,
    pub websocket_port: Option<u16>,
    pub auth_required: Option<bool>,
    /// Streamlabs Desktop is on this PC. It embeds OBS's engine without the WebSocket server, so
    /// it can only be pointed at Corneta by hand.
    pub streamlabs: bool,
}

/// Deliberately not `Debug`: the password must never reach a log line or a panic message.
#[derive(Default, PartialEq, Clone)]
pub(crate) struct WebSocketSettings {
    pub enabled: bool,
    pub port: u16,
    pub auth_required: bool,
    pub password: String,
}

fn parse_bool(value: &str) -> Option<bool> {
    match value.trim().to_ascii_lowercase().as_str() {
        "true" | "1" => Some(true),
        "false" | "0" => Some(false),
        _ => None,
    }
}

/// OBS up to 30 keeps the WebSocket options in the `[OBSWebSocket]` section of `global.ini`.
/// Keys OBS never wrote keep its defaults: server off, port 4455, authentication on.
pub(crate) fn parse_global_ini(raw: &str) -> Option<WebSocketSettings> {
    let mut in_section = false;
    let mut found = false;
    let mut settings = WebSocketSettings {
        port: DEFAULT_PORT,
        auth_required: true,
        ..Default::default()
    };
    for line in raw.trim_start_matches('\u{feff}').lines() {
        let line = line.trim_end_matches('\r');
        let trimmed = line.trim();
        if trimmed.starts_with('[') && trimmed.ends_with(']') {
            in_section = trimmed.eq_ignore_ascii_case("[OBSWebSocket]");
            found |= in_section;
            continue;
        }
        if !in_section {
            continue;
        }
        // The password may contain `=`, so only the first one separates key from value.
        let Some((key, value)) = line.split_once('=') else {
            continue;
        };
        match key.trim() {
            "ServerEnabled" => settings.enabled = parse_bool(value).unwrap_or(false),
            "ServerPort" => settings.port = value.trim().parse().unwrap_or(DEFAULT_PORT),
            "AuthRequired" => settings.auth_required = parse_bool(value).unwrap_or(true),
            "ServerPassword" => settings.password = unescape_ini_value(value),
            _ => {}
        }
    }
    found.then_some(settings)
}

/// OBS 31 moved the same options to `plugin_config/obs-websocket/config.json`.
pub(crate) fn parse_config_json(raw: &str) -> Option<WebSocketSettings> {
    let value: serde_json::Value = serde_json::from_str(raw.trim_start_matches('\u{feff}')).ok()?;
    let object = value.as_object()?;
    Some(WebSocketSettings {
        enabled: object
            .get("server_enabled")
            .and_then(serde_json::Value::as_bool)
            .unwrap_or(false),
        port: object
            .get("server_port")
            .and_then(serde_json::Value::as_u64)
            .and_then(|port| u16::try_from(port).ok())
            .unwrap_or(DEFAULT_PORT),
        auth_required: object
            .get("auth_required")
            .and_then(serde_json::Value::as_bool)
            .unwrap_or(true),
        password: object
            .get("server_password")
            .and_then(serde_json::Value::as_str)
            .unwrap_or_default()
            .to_string(),
    })
}

const MAX_SETTINGS_BYTES: u64 = 1024 * 1024;

fn read_small(path: &Path) -> Option<String> {
    let meta = std::fs::metadata(path).ok()?;
    if !meta.is_file() || meta.len() > MAX_SETTINGS_BYTES {
        return None;
    }
    std::fs::read_to_string(path).ok()
}

/// The newer location wins when both exist: OBS 31 stops updating `global.ini` after migrating.
pub(crate) fn read_settings_from(config_dir: &Path) -> Option<WebSocketSettings> {
    let json = config_dir
        .join("plugin_config")
        .join("obs-websocket")
        .join("config.json");
    if let Some(settings) = read_small(&json).and_then(|raw| parse_config_json(&raw)) {
        return Some(settings);
    }
    read_small(&config_dir.join("global.ini")).and_then(|raw| parse_global_ini(&raw))
}

fn unescape_ini_value(raw: &str) -> String {
    let mut chars = raw.chars().peekable();
    let mut value = String::with_capacity(raw.len());
    while let Some(ch) = chars.next() {
        let escaped = match (ch, chars.peek()) {
            ('\\', Some('\\')) => '\\',
            ('\\', Some('n')) => '\n',
            ('\\', Some('r')) => '\r',
            _ => {
                value.push(ch);
                continue;
            }
        };
        chars.next();
        value.push(escaped);
    }
    value
}

fn ini_value<'a>(ini: &'a str, section: &str, name: &str) -> Option<&'a str> {
    let mut active = false;
    for line in ini.trim_start_matches('\u{feff}').lines() {
        let trimmed = line.trim();
        if trimmed.starts_with('[') && trimmed.ends_with(']') {
            active = trimmed.eq_ignore_ascii_case(section);
            continue;
        }
        if !active {
            continue;
        }
        let Some((key, value)) = line.split_once('=') else {
            continue;
        };
        if key.trim().eq_ignore_ascii_case(name) {
            return Some(value.trim());
        }
    }
    None
}

fn parse_active_profile_dir(ini: &str) -> Option<&str> {
    ini_value(ini, "[Basic]", "ProfileDir").filter(|dir| {
        !dir.is_empty() && !dir.contains(['/', '\\', ':']) && *dir != "." && *dir != ".."
    })
}

fn uses_simple_output(basic_ini: &str) -> bool {
    !ini_value(basic_ini, "[Output]", "Mode")
        .is_some_and(|mode| mode.eq_ignore_ascii_case("Advanced"))
}

/// OBS writes only changed values. Untouched, the advanced mode uses x264; the simple one uses NVENC
/// where there is one and x264 elsewhere, which its files do not tell.
fn profile_encoder(basic_ini: &str) -> Option<&str> {
    let written =
        |section, name| ini_value(basic_ini, section, name).filter(|encoder| !encoder.is_empty());
    if uses_simple_output(basic_ini) {
        written("[SimpleOutput]", "StreamEncoder")
    } else {
        written("[AdvOut]", "Encoder").or(Some("obs_x264"))
    }
}

/// Every encoder OBS picks on its own is H.264.
pub(crate) fn parse_profile_ini_codec(basic_ini: &str) -> crate::platforms::VideoCodec {
    profile_encoder(basic_ini)
        .map(crate::platforms::VideoCodec::from_obs_encoder)
        .unwrap_or_default()
}

/// What the active profile sends to the streaming server. OBS writes its files when the settings
/// window closes, so they hold with OBS closed or its remote control off.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct StreamProfile {
    pub simple: bool,
    pub codec: crate::platforms::VideoCodec,
    pub encoder: crate::obs::ObsEncoder,
    pub size: Option<(u32, u32)>,
    pub fps: Option<f64>,
    /// Missing while OBS aims for a quality instead of a bitrate, or keeps a default, which changed
    /// with its versions.
    pub kbps: Option<u32>,
    pub rescaled: Option<(u32, u32)>,
    pub audio_kbps: u32,
    pub cookie_id: Option<u64>,
}

fn parse_size(value: &str) -> Option<(u32, u32)> {
    let mut sides = value.split(|c: char| !c.is_ascii_digit());
    let mut side = || sides.next()?.parse().ok().filter(|side: &u32| *side > 0);
    Some((side()?, side()?))
}

/// The size the advanced mode scales the stream to, apart from the output size.
pub(crate) fn rescaled_size(
    mut advanced: impl FnMut(&str) -> Option<String>,
) -> Option<(u32, u32)> {
    // OBS 30 replaced the switch with a filter, where 0 is off.
    let rescales = match advanced("RescaleFilter") {
        Some(filter) => filter.parse::<u32>().is_ok_and(|filter| filter > 0),
        None => advanced("Rescale").is_some_and(|on| parse_bool(&on) == Some(true)),
    };
    advanced("RescaleRes")
        .filter(|_| rescales)
        .and_then(|size| parse_size(&size))
}

/// The bitrate of the sound that goes with the stream.
pub(crate) fn sound_kbps(
    simple: bool,
    mut parameter: impl FnMut(&str, &str) -> Option<String>,
) -> u32 {
    const DEFAULT: u32 = 160;
    let written = if simple {
        parameter("SimpleOutput", "ABitrate")
    } else {
        let track = parameter("AdvOut", "TrackIndex")
            .and_then(|track| track.parse().ok())
            .filter(|track| (1..=6).contains(track))
            .unwrap_or(1u8);
        parameter("AdvOut", &format!("Track{track}Bitrate"))
    };
    written
        .and_then(|kbps| kbps.parse().ok())
        .filter(|kbps| *kbps > 0)
        .unwrap_or(DEFAULT)
}

/// OBS draws one for each profile, so two different ones never belong to the same.
pub(crate) fn parse_cookie_id(id: &str) -> Option<u64> {
    u64::from_str_radix(id.trim(), 16).ok()
}

/// Every frame rate OBS did not write is 30.
fn parse_fps(ini: &str) -> Option<f64> {
    let video = |name, default| ini_value(ini, "[Video]", name).unwrap_or(default);
    let fps = match video("FPSType", "0") {
        "0" => match video("FPSCommon", "30") {
            "24 NTSC" => 24000.0 / 1001.0,
            "29.97" => 30000.0 / 1001.0,
            "59.94" => 60000.0 / 1001.0,
            common => common.trim_end_matches(" PAL").parse().ok()?,
        },
        "1" => video("FPSInt", "30").parse().ok()?,
        _ => {
            let part = |name, default| video(name, default).parse::<f64>().ok();
            part("FPSNum", "30")? / part("FPSDen", "1")?
        }
    };
    (fps.is_finite() && fps > 0.0).then_some(fps)
}

/// The bitrate of an encoder that aims for one; the other modes aim for a quality and spend what it takes.
fn encoder_kbps(settings: &serde_json::Value) -> Option<u32> {
    let aims_for_bitrate = settings
        .get("rate_control")
        .and_then(serde_json::Value::as_str)
        .is_none_or(|mode| {
            ["CBR", "HQCBR", "ABR", "VBR", "VBR_LAT", "HQVBR"]
                .iter()
                .any(|known| mode.eq_ignore_ascii_case(known))
        });
    settings
        .get("bitrate")
        .filter(|_| aims_for_bitrate)
        .and_then(serde_json::Value::as_u64)
        .and_then(|kbps| u32::try_from(kbps).ok())
        .filter(|kbps| *kbps > 0)
}

fn parse_stream_profile(basic_ini: &str, encoder_json: Option<&str>) -> StreamProfile {
    let simple = uses_simple_output(basic_ini);
    let settings: serde_json::Value = encoder_json
        .and_then(|json| serde_json::from_str(json.trim_start_matches('\u{feff}')).ok())
        .unwrap_or_default();
    let preset = if simple {
        ini_value(basic_ini, "[SimpleOutput]", "Preset")
    } else {
        settings["preset"].as_str()
    };
    let video = |name| ini_value(basic_ini, "[Video]", name)?.parse().ok();
    let parameter = |category: &str, name: &str| {
        ini_value(basic_ini, &format!("[{category}]"), name).map(str::to_owned)
    };
    StreamProfile {
        simple,
        codec: parse_profile_ini_codec(basic_ini),
        encoder: profile_encoder(basic_ini)
            .map(|encoder| crate::obs::ObsEncoder::new(encoder, preset))
            .unwrap_or_default(),
        size: video("OutputCX").zip(video("OutputCY")),
        fps: parse_fps(basic_ini),
        kbps: if simple {
            ini_value(basic_ini, "[SimpleOutput]", "VBitrate").and_then(|kbps| kbps.parse().ok())
        } else {
            encoder_kbps(&settings)
        },
        rescaled: (!simple)
            .then(|| rescaled_size(|name| parameter("AdvOut", name)))
            .flatten(),
        audio_kbps: sound_kbps(simple, parameter),
        cookie_id: ini_value(basic_ini, "[Panels]", "CookieId").and_then(parse_cookie_id),
    }
}

/// OBS 31 moved the active profile to `user.ini`; the `global.ini` copy goes stale after migrating.
fn active_profile_dir(config_dir: &Path) -> Option<PathBuf> {
    let global = read_small(&config_dir.join("global.ini")).unwrap_or_default();
    // OBS stores each override as the parent of obs-studio and falls back if it no longer exists.
    let location = |name| {
        ini_value(&global, "[Locations]", name)
            .map(unescape_ini_value)
            .map(PathBuf::from)
            .filter(|root| root.is_absolute() && root.is_dir())
            .map(|root| root.join("obs-studio"))
            .unwrap_or_else(|| config_dir.to_owned())
    };
    let user = read_small(&location("Configuration").join("user.ini"));
    let profile_dir = user
        .as_deref()
        .and_then(parse_active_profile_dir)
        .or_else(|| parse_active_profile_dir(&global))?;
    Some(
        location("Profiles")
            .join("basic")
            .join("profiles")
            .join(profile_dir),
    )
}

pub(crate) fn read_profile_codec_from(config_dir: &Path) -> Option<crate::platforms::VideoCodec> {
    read_small(&active_profile_dir(config_dir)?.join("basic.ini"))
        .map(|raw| parse_profile_ini_codec(&raw))
}

fn read_stream_profile_from(config_dir: &Path) -> Option<StreamProfile> {
    let profile = active_profile_dir(config_dir)?;
    let basic_ini = read_small(&profile.join("basic.ini"))?;
    let encoder = read_small(&profile.join("streamEncoder.json"));
    Some(parse_stream_profile(&basic_ini, encoder.as_deref()))
}

pub(crate) fn stream_profile() -> Option<StreamProfile> {
    config_dir().and_then(|dir| read_stream_profile_from(&dir))
}

pub fn profile_video_codec() -> Option<crate::platforms::VideoCodec> {
    config_dir().and_then(|dir| read_profile_codec_from(&dir))
}

impl StreamProfile {
    /// Whether these are the settings of the OBS that answers; a portable one keeps its own elsewhere.
    fn describes(&self, video: &crate::obs::ObsVideo) -> bool {
        let same_id = self
            .cookie_id
            .zip(video.cookie_id)
            .is_none_or(|(written, told)| written == told);
        same_id
            && self.simple == video.simple_kbps.is_some()
            && self.codec == video.video_codec
            && self
                .encoder
                .kind
                .is_none_or(|kind| video.encoder.kind == Some(kind))
            && self.size == Some((video.output_width, video.output_height))
            && self
                .fps
                .is_some_and(|fps| (fps - video.signal().fps).abs() < 0.01)
            && self.rescaled == video.rescaled
            && video.audio_kbps.is_none_or(|kbps| kbps == self.audio_kbps)
    }

    fn signal(&self) -> Option<crate::engine::SourceSignal> {
        let (width, height) = self.rescaled.or(self.size)?;
        Some(crate::engine::SourceSignal {
            width,
            height,
            fps: self.fps?,
            video_kbps: self.kbps,
            video_codec: self.codec,
        })
    }
}

/// What OBS sends to the streaming server, and what compresses it.
pub(crate) struct StreamSent {
    pub signal: crate::engine::SourceSignal,
    pub encoder: crate::obs::ObsEncoder,
    pub audio_kbps: Option<u32>,
}

/// What the OBS that answers says comes first: files left by another one may still be on this PC. Its own
/// add what the WebSocket hides, the bitrate and the preset of the advanced mode.
pub(crate) fn stream_sent(
    video: Option<&crate::obs::ObsVideo>,
    profile: Option<&StreamProfile>,
) -> Option<StreamSent> {
    let Some(video) = video else {
        let profile = profile?;
        return Some(StreamSent {
            signal: profile.signal()?,
            encoder: profile.encoder,
            audio_kbps: Some(profile.audio_kbps),
        });
    };
    let mut sent = StreamSent {
        signal: video.signal(),
        encoder: video.encoder,
        audio_kbps: video.audio_kbps,
    };
    if let Some(profile) = profile.filter(|profile| profile.describes(video)) {
        sent.signal.video_kbps = sent.signal.video_kbps.or(profile.kbps);
        sent.encoder = sent.encoder.or(profile.encoder);
    }
    Some(sent)
}

/// Whether the live comes from another program, so what OBS left on this PC says nothing of it. The
/// user's own answer wins; without one, a PC with only Streamlabs uses Streamlabs.
pub(crate) fn sent_by_another_program(chosen: Option<&str>) -> bool {
    match chosen {
        Some("obs") => false,
        Some("streamlabs" | "other") => true,
        _ => {
            let env = environment();
            env.streamlabs && !env.installed && !env.running
        }
    }
}

#[cfg(target_os = "macos")]
fn config_dir() -> Option<PathBuf> {
    std::env::home_dir().map(|home| home.join("Library/Application Support/obs-studio"))
}

#[cfg(not(any(target_os = "macos", target_os = "linux")))]
fn config_dir() -> Option<PathBuf> {
    std::env::var_os("APPDATA").map(|dir| PathBuf::from(dir).join("obs-studio"))
}

pub(crate) fn websocket_settings() -> Option<WebSocketSettings> {
    config_dir().and_then(|dir| read_settings_from(&dir))
}

pub(crate) fn connection(configured: &str) -> (u16, String) {
    let settings = websocket_settings();
    let port = settings
        .as_ref()
        .map(|s| s.port)
        .filter(|p| *p != 0)
        .unwrap_or(DEFAULT_PORT);
    (port, password_from(settings.as_ref(), configured))
}

/// OBS's settings are the source of truth for its own password; the one typed in Corneta only
/// applies when they cannot be read.
pub(crate) fn password_from(settings: Option<&WebSocketSettings>, configured: &str) -> String {
    match settings {
        Some(settings) if !settings.auth_required => String::new(),
        Some(settings) if !settings.password.is_empty() => settings.password.clone(),
        _ => configured.to_string(),
    }
}

#[cfg(windows)]
fn registry_install_dir() -> Option<PathBuf> {
    use winreg::enums::{HKEY_LOCAL_MACHINE, KEY_READ, KEY_WOW64_32KEY, KEY_WOW64_64KEY};
    [KEY_WOW64_64KEY, KEY_WOW64_32KEY]
        .into_iter()
        .find_map(|view| {
            winreg::RegKey::predef(HKEY_LOCAL_MACHINE)
                .open_subkey_with_flags("SOFTWARE\\OBS Studio", KEY_READ | view)
                .ok()?
                .get_value::<String, _>("")
                .ok()
                .filter(|dir| !dir.trim().is_empty())
                .map(PathBuf::from)
        })
}

#[cfg(not(any(windows, target_os = "macos", target_os = "linux")))]
fn registry_install_dir() -> Option<PathBuf> {
    None
}

#[cfg(not(any(target_os = "macos", target_os = "linux")))]
fn executable_in(install_dir: &Path) -> PathBuf {
    install_dir.join("bin").join("64bit").join("obs64.exe")
}

#[cfg(target_os = "macos")]
const OBS_BUNDLE: &std::ffi::CStr = c"com.obsproject.obs-studio";
#[cfg(target_os = "macos")]
const STREAMLABS_BUNDLE: &std::ffi::CStr = c"com.streamlabs.slobs";

#[cfg(target_os = "macos")]
fn installed_bundle(id: &std::ffi::CStr) -> Option<PathBuf> {
    unsafe extern "C" {
        fn corneta_app_path(bundle_id: *const libc::c_char) -> *mut libc::c_char;
    }
    use std::os::unix::ffi::OsStrExt;
    // SAFETY: the bridge returns NULL or an owned strdup of a filesystem path.
    unsafe {
        let raw = corneta_app_path(id.as_ptr());
        if raw.is_null() {
            return None;
        }
        let path = PathBuf::from(std::ffi::OsStr::from_bytes(
            std::ffi::CStr::from_ptr(raw).to_bytes(),
        ));
        libc::free(raw.cast());
        Some(path)
    }
}

#[cfg(target_os = "macos")]
fn executable() -> Option<PathBuf> {
    installed_bundle(OBS_BUNDLE)
}

#[cfg(not(any(target_os = "macos", target_os = "linux")))]
fn executable() -> Option<PathBuf> {
    let default_dirs = ["ProgramFiles", "ProgramW6432"]
        .into_iter()
        .filter_map(std::env::var_os)
        .map(|dir| PathBuf::from(dir).join("obs-studio"));
    registry_install_dir()
        .into_iter()
        .chain(default_dirs)
        .map(|dir| executable_in(&dir))
        .find(|exe| exe.is_file())
}

#[cfg(not(any(target_os = "macos", target_os = "linux")))]
mod process;
#[cfg(not(any(target_os = "macos", target_os = "linux")))]
use process::{running, streamlabs_installed};

#[cfg(not(target_os = "linux"))]
#[derive(Default)]
struct Running {
    obs: bool,
    streamlabs: bool,
}

#[cfg(target_os = "macos")]
fn running() -> Running {
    unsafe extern "C" {
        fn corneta_app_running(bundle_id: *const libc::c_char) -> libc::c_int;
    }
    // SAFETY: both identifiers are static, NUL-terminated strings.
    unsafe {
        Running {
            obs: corneta_app_running(OBS_BUNDLE.as_ptr()) != 0,
            streamlabs: corneta_app_running(STREAMLABS_BUNDLE.as_ptr()) != 0,
        }
    }
}

#[cfg(target_os = "macos")]
fn streamlabs_installed() -> bool {
    installed_bundle(STREAMLABS_BUNDLE).is_some()
}

#[cfg(not(target_os = "linux"))]
pub fn environment() -> ObsEnvironment {
    let settings = websocket_settings();
    let running = running();
    ObsEnvironment {
        // A portable OBS runs from any folder, so a running one counts as installed.
        installed: running.obs || executable().is_some(),
        running: running.obs,
        streamlabs: running.streamlabs || streamlabs_installed(),
        websocket_enabled: settings.as_ref().map(|settings| settings.enabled),
        websocket_port: settings.as_ref().map(|settings| settings.port),
        auth_required: settings.as_ref().map(|settings| settings.auth_required),
    }
}

#[cfg(target_os = "macos")]
pub fn open() -> Result<(), String> {
    let bundle = executable().ok_or_else(|| "obs_not_installed".to_string())?;
    std::process::Command::new("/usr/bin/open")
        .arg("-a")
        .arg(bundle)
        .status()
        .ok()
        .filter(|status| status.success())
        .map(|_| ())
        .ok_or_else(|| "obs_launch_failed".to_string())
}

/// Starts OBS from its own folder, which it requires to find its data files.
#[cfg(not(any(target_os = "macos", target_os = "linux")))]
pub fn open() -> Result<(), String> {
    let exe = executable().ok_or_else(|| "obs_not_installed".to_string())?;
    let dir = exe
        .parent()
        .ok_or_else(|| "obs_not_installed".to_string())?;
    std::process::Command::new(&exe)
        .current_dir(dir)
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .spawn()
        .map(|_| ())
        .map_err(|_| "obs_launch_failed".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE: &str = "synthetic=value";

    #[cfg(all(target_os = "macos", corneta_contributor))]
    #[test]
    #[ignore = "requires the official Streamlabs Desktop app on a disposable runner"]
    fn streamlabs_discovery() {
        let app = PathBuf::from(std::env::var_os("CORNETA_STREAMLABS_APP").unwrap());
        assert_eq!(
            installed_bundle(STREAMLABS_BUNDLE)
                .unwrap()
                .canonicalize()
                .unwrap(),
            app.canonicalize().unwrap()
        );
        let env = environment();
        assert!(env.streamlabs, "Expected the installed Streamlabs Desktop");
        assert!(
            !env.running && !env.installed,
            "Expected OBS Studio to be absent"
        );
        assert!(
            !running().streamlabs,
            "Expected Streamlabs Desktop to be closed"
        );
    }

    #[test]
    fn global_ini_reads_only_the_websocket_section_and_keeps_obs_defaults() {
        let raw = format!(
            "\u{feff}[General]\r\nServerEnabled=true\r\nServerPort=1\r\n\r\n[OBSWebSocket]\r\nFirstLoad=false\r\nServerEnabled=true\r\nServerPort=4460\r\nAlertsEnabled=false\r\nAuthRequired=true\r\nServerPassword={SAMPLE}\r\n\r\n[Other]\r\nServerPassword=ignored\r\n"
        );
        let settings = parse_global_ini(&raw).unwrap();
        assert!(settings.enabled);
        assert_eq!(settings.port, 4460);
        assert!(settings.auth_required);
        assert_eq!(settings.password, SAMPLE);

        let escaped = parse_global_ini(
            r"[OBSWebSocket]
ServerPassword=a\\b\nc\rd\q=e",
        )
        .unwrap();
        assert!(escaped.password == "a\\b\nc\rd\\q=e");

        let untouched = parse_global_ini("[OBSWebSocket]\nFirstLoad=true\n").unwrap();
        assert!(!untouched.enabled);
        assert_eq!(untouched.port, DEFAULT_PORT);
        assert!(untouched.auth_required);
        assert!(untouched.password.is_empty());

        assert!(parse_global_ini("[General]\nName=obs\n").is_none());
    }

    #[test]
    fn config_json_reads_the_newer_location() {
        let raw = format!(
            r#"{{"alerts_enabled":false,"auth_required":false,"first_load":false,"server_enabled":true,"server_password":"{SAMPLE}","server_port":4470}}"#
        );
        let settings = parse_config_json(&raw).unwrap();
        assert!(settings.enabled);
        assert_eq!(settings.port, 4470);
        assert!(!settings.auth_required);
        assert_eq!(settings.password, SAMPLE);

        let defaults = parse_config_json("{}").unwrap();
        assert!(!defaults.enabled);
        assert_eq!(defaults.port, DEFAULT_PORT);
        assert!(defaults.auth_required);
        assert!(parse_config_json("[]").is_none());
        assert!(parse_config_json("not json").is_none());
    }

    #[test]
    fn the_newer_file_wins_and_a_missing_folder_reads_as_unknown() {
        let dir = std::env::temp_dir().join(format!("corneta-obs-env-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        assert!(read_settings_from(&dir).is_none());

        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(
            dir.join("global.ini"),
            "[OBSWebSocket]\nServerEnabled=false\nServerPort=4455\n",
        )
        .unwrap();
        assert!(!read_settings_from(&dir).unwrap().enabled);

        let plugin = dir.join("plugin_config").join("obs-websocket");
        std::fs::create_dir_all(&plugin).unwrap();
        std::fs::write(
            plugin.join("config.json"),
            r#"{"server_enabled":true,"server_port":4480}"#,
        )
        .unwrap();
        let settings = read_settings_from(&dir).unwrap();
        assert!(settings.enabled);
        assert_eq!(settings.port, 4480);
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn obs_settings_decide_the_password_and_the_typed_one_is_the_fallback() {
        let with = |auth_required: bool, password: &str| WebSocketSettings {
            enabled: true,
            port: DEFAULT_PORT,
            auth_required,
            password: password.to_string(),
        };
        assert_eq!(password_from(Some(&with(true, SAMPLE)), "typed"), SAMPLE);
        assert_eq!(password_from(Some(&with(false, SAMPLE)), "typed"), "");
        assert_eq!(password_from(Some(&with(true, "")), "typed"), "typed");
        assert_eq!(password_from(None, "typed"), "typed");
    }

    #[test]
    fn reads_obs_profile_video_codec_from_the_active_profile() {
        use crate::platforms::VideoCodec;

        assert_eq!(
            parse_profile_ini_codec(
                "[Output]\nMode=Simple\n[SimpleOutput]\nStreamEncoder=nvenc_hevc\n[AdvOut]\nEncoder=obs_x264\n"
            ),
            VideoCodec::Hevc
        );
        assert_eq!(
            parse_profile_ini_codec(
                "[Output]\nMode=Advanced\n[SimpleOutput]\nStreamEncoder=nvenc\n[AdvOut]\nEncoder=jim_av1_nvenc\n"
            ),
            VideoCodec::Av1
        );
        // A missing key is OBS's H.264 default, not the other output mode's encoder.
        assert_eq!(
            parse_profile_ini_codec(
                "[Output]\nMode=Advanced\n[SimpleOutput]\nStreamEncoder=nvenc_hevc\n"
            ),
            VideoCodec::H264
        );
        assert_eq!(
            parse_profile_ini_codec("[SimpleOutput]\n[AdvOut]\nEncoder=jim_av1_nvenc\n"),
            VideoCodec::H264
        );

        let dir =
            std::env::temp_dir().join(format!("corneta-obs-profile-codec-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let profiles = dir.join("basic").join("profiles");
        for (name, encoder) in [("Sem_nome", "qsv_av1"), ("Novo", "nvenc_hevc")] {
            std::fs::create_dir_all(profiles.join(name)).unwrap();
            std::fs::write(
                profiles.join(name).join("basic.ini"),
                format!("[Output]\nMode=Simple\n[SimpleOutput]\nStreamEncoder={encoder}\n"),
            )
            .unwrap();
        }
        std::fs::write(dir.join("global.ini"), "[Basic]\nProfileDir=Sem_nome\n").unwrap();
        assert_eq!(read_profile_codec_from(&dir), Some(VideoCodec::Av1));
        std::fs::write(dir.join("user.ini"), "[Basic]\nProfileDir=Novo\n").unwrap();
        assert_eq!(
            read_profile_codec_from(&dir),
            Some(VideoCodec::Hevc),
            "OBS 31 user.ini wins over the stale global.ini copy"
        );
        let relocated = dir.join("Other location");
        let moved = relocated.join("obs-studio");
        std::fs::create_dir_all(&moved).unwrap();
        std::fs::write(moved.join("user.ini"), "[Basic]\nProfileDir=Sem_nome\n").unwrap();
        let root = relocated.to_string_lossy().replace('\\', "\\\\");
        std::fs::write(
            dir.join("global.ini"),
            format!("[Locations]\nConfiguration={root}\nProfiles={root}\n"),
        )
        .unwrap();
        assert_eq!(read_profile_codec_from(&dir), None);
        std::fs::rename(dir.join("basic"), moved.join("basic")).unwrap();
        assert_eq!(read_profile_codec_from(&dir), Some(VideoCodec::Av1));
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn reads_what_the_active_profile_sends() {
        use crate::obs::ObsEncoder;
        use crate::platforms::VideoCodec;

        let video = "[Video]\nOutputCX=1920\nOutputCY=1080\n";
        let simple = parse_stream_profile(
            &format!("[SimpleOutput]\nVBitrate=8000\nStreamEncoder=nvenc\n{video}FPSCommon=60\n"),
            Some(r#"{"bitrate":2500}"#),
        );
        assert_eq!(
            simple,
            StreamProfile {
                simple: true,
                codec: VideoCodec::H264,
                encoder: ObsEncoder {
                    kind: Some("nvenc"),
                    x264_preset: None,
                },
                size: Some((1920, 1080)),
                fps: Some(60.0),
                kbps: Some(8000),
                rescaled: None,
                audio_kbps: 160,
                cookie_id: None,
            }
        );
        // The default bitrate changed with the versions of OBS, so a missing one stays unknown.
        assert_eq!(parse_stream_profile(video, None).kbps, None);
        // Left alone, the simple mode picks its encoder by the PC and the advanced one uses x264.
        assert_eq!(
            parse_stream_profile(video, None).encoder,
            ObsEncoder::default()
        );
        let x264 = |x264_preset| ObsEncoder {
            kind: Some("software"),
            x264_preset,
        };
        for (written, preset, encoder) in [
            ("[Output]\nMode=Advanced\n", "", x264(None)),
            ("[Output]\nMode=Advanced\n", "medium", x264(Some("medium"))),
            (
                "[SimpleOutput]\nStreamEncoder=x264\nPreset=faster\n",
                "medium",
                x264(Some("faster")),
            ),
        ] {
            let settings = format!(r#"{{"preset":"{preset}"}}"#);
            assert_eq!(
                parse_stream_profile(written, Some(&settings)).encoder,
                encoder,
                "{written} {preset}"
            );
        }

        let advanced = "[Output]\nMode=Advanced\n[SimpleOutput]\nVBitrate=8000\n[AdvOut]\nEncoder=jim_hevc_nvenc\nRescaleRes=1280x720\n";
        let read = |more: &str, encoder: &str| {
            parse_stream_profile(&format!("{advanced}{more}{video}"), Some(encoder))
        };
        let cbr = r#"{"bitrate":12000,"rate_control":"CBR"}"#;
        assert_eq!(read("", cbr).kbps, Some(12000));
        assert_eq!(read("", cbr).codec, VideoCodec::Hevc);
        assert_eq!(read("", r#"{"bitrate":9000}"#).kbps, Some(9000));
        for quality in ["CQP", "CQVBR", "CRF", "ICQ", "Lossless"] {
            let encoder = format!(r#"{{"bitrate":12000,"rate_control":"{quality}"}}"#);
            assert_eq!(read("", &encoder).kbps, None, "{quality}");
        }
        assert_eq!(read("", "not json").kbps, None);

        // The size left in the box counts only while the scaling is on.
        assert_eq!(read("", cbr).rescaled, None);
        assert_eq!(read("RescaleFilter=0\nRescale=true\n", cbr).rescaled, None);
        for on in ["RescaleFilter=3\n", "Rescale=true\n"] {
            assert_eq!(read(on, cbr).rescaled, Some((1280, 720)), "{on}");
        }

        for (written, kbps) in [
            ("[SimpleOutput]\nABitrate=320\n[AdvOut]\nTrack1Bitrate=96\n", 320),
            ("[Output]\nMode=Advanced\n[AdvOut]\nTrack1Bitrate=192\n", 192),
            (
                "[Output]\nMode=Advanced\n[AdvOut]\nTrackIndex=2\nTrack1Bitrate=192\nTrack2Bitrate=128\n",
                128,
            ),
            ("[Output]\nMode=Advanced\n[AdvOut]\nTrackIndex=9\n", 160),
        ] {
            assert_eq!(
                parse_stream_profile(written, None).audio_kbps,
                kbps,
                "{written}"
            );
        }
        assert_eq!(
            parse_stream_profile("[Panels]\nCookieId= 1F2E3D4C5B6A798\n", None).cookie_id,
            Some(0x01F2_E3D4_C5B6_A798)
        );

        for (written, fps) in [
            ("", 30.0),
            ("FPSCommon=59.94\n", 60000.0 / 1001.0),
            ("FPSCommon=50 PAL\n", 50.0),
            ("FPSType=1\nFPSInt=48\n", 48.0),
            ("FPSType=2\nFPSNum=144\nFPSDen=5\n", 28.8),
        ] {
            let read = parse_stream_profile(&format!("{video}{written}"), None).fps;
            assert_eq!(read, Some(fps), "{written}");
        }
        assert_eq!(parse_fps("[Video]\nFPSType=2\nFPSDen=0\n"), None);
    }

    #[test]
    fn the_obs_that_answers_decides_what_it_sends() {
        use crate::obs::ObsEncoder;

        let x264 = |x264_preset| ObsEncoder {
            kind: Some("software"),
            x264_preset,
        };
        let video = crate::obs::ObsVideo {
            output_width: 1920,
            output_height: 1080,
            fps_numerator: 60,
            fps_denominator: 1,
            simple_kbps: None,
            video_codec: crate::platforms::VideoCodec::H264,
            encoder: x264(None),
            rescaled: Some((1280, 720)),
            audio_kbps: Some(320),
            cookie_id: Some(7),
        };
        let profile = StreamProfile {
            simple: false,
            codec: crate::platforms::VideoCodec::H264,
            encoder: x264(Some("medium")),
            size: Some((1920, 1080)),
            fps: Some(60.0),
            kbps: Some(12000),
            rescaled: Some((1280, 720)),
            audio_kbps: 320,
            cookie_id: Some(7),
        };
        fn sent(
            video: Option<&crate::obs::ObsVideo>,
            profile: Option<&StreamProfile>,
        ) -> Option<(u32, u32, Option<u32>, Option<u32>)> {
            stream_sent(video, profile).map(
                |StreamSent {
                     signal, audio_kbps, ..
                 }| {
                    (signal.width, signal.height, signal.video_kbps, audio_kbps)
                },
            )
        }
        fn encoder(video: &crate::obs::ObsVideo, profile: Option<&StreamProfile>) -> ObsEncoder {
            stream_sent(Some(video), profile).unwrap().encoder
        }
        let whole = Some((1280, 720, Some(12000), Some(320)));
        assert_eq!(encoder(&video, Some(&profile)), x264(Some("medium")));
        assert_eq!(encoder(&video, None), x264(None));
        assert_eq!(sent(Some(&video), Some(&profile)), whole);
        assert_eq!(sent(None, Some(&profile)), whole);
        assert_eq!(sent(Some(&video), None), Some((1280, 720, None, Some(320))));
        assert_eq!(sent(None, None), None);
        let untold = StreamProfile {
            cookie_id: None,
            ..profile
        };
        assert_eq!(sent(Some(&video), Some(&untold)), whole);

        let simple = crate::obs::ObsVideo {
            simple_kbps: Some(12000),
            rescaled: None,
            ..video
        };
        let stale = StreamProfile {
            simple: true,
            kbps: Some(6000),
            rescaled: None,
            ..profile
        };
        assert_eq!(
            sent(Some(&simple), Some(&stale)),
            Some((1920, 1080, Some(12000), Some(320))),
            "the bitrate OBS tells wins over the one in a file"
        );
        for another in [
            StreamProfile {
                simple: true,
                ..profile
            },
            StreamProfile {
                fps: Some(30.0),
                ..profile
            },
            StreamProfile {
                size: Some((2560, 1440)),
                ..profile
            },
            StreamProfile {
                encoder: ObsEncoder {
                    kind: Some("nvenc"),
                    x264_preset: None,
                },
                ..profile
            },
            StreamProfile {
                rescaled: None,
                ..profile
            },
            StreamProfile {
                audio_kbps: 160,
                ..profile
            },
            StreamProfile {
                cookie_id: Some(8),
                ..profile
            },
        ] {
            assert_eq!(encoder(&video, Some(&another)), x264(None), "{another:?}");
            assert_eq!(
                sent(Some(&video), Some(&another)),
                Some((1280, 720, None, Some(320))),
                "{another:?} is of another OBS"
            );
        }
        assert_eq!(
            sent(
                None,
                Some(&StreamProfile {
                    size: None,
                    rescaled: None,
                    ..profile
                })
            ),
            None
        );
    }
}
