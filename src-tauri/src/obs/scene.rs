//! Tells when each scene change reaches the video OBS sends, on the clock its timestamps follow.
//!
//! A frame leaves OBS from a quarter of a second to two seconds after it is drawn, so an event can
//! only be matched to its frame by that clock.

use super::{call_while, connect_with_events, link_idle, scene_names, Socket};
use serde_json::{json, Value};
use std::collections::VecDeque;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;
use std::time::{Duration, Instant};
use tungstenite::Message;

/// Scenes, Transitions and Outputs event categories in obs-websocket v5.
const EVENTS: u32 = (1 << 2) | (1 << 4) | (1 << 6);
const RETRY: Duration = Duration::from_secs(3);
const FLOW_SAMPLES: u8 = 6;

/// The scene that took over the picture. Without a time it is already there, or nobody knows.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct SceneChange {
    pub scene: String,
    /// Milliseconds on the clock of the stream's timestamps.
    pub at_ms: Option<f64>,
}

fn now_ms() -> f64 {
    static START: OnceLock<Instant> = OnceLock::new();
    START.get_or_init(Instant::now).elapsed().as_secs_f64() * 1000.0
}

/// How OBS encodes the stream, read once per connection.
#[derive(Clone, Debug, PartialEq)]
struct Output {
    frame_ms: f64,
    /// How long OBS keeps a frame before sending it.
    held_ms: f64,
    delayed: bool,
    /// The recording and the replay buffer use the stream's encoder, so it may already be running
    /// when the stream starts, which then waits for the next keyframe.
    shared_encoder: bool,
}

impl Output {
    /// Frames held were measured in OBS 33: 17 with NVENC, and with x264 its lookahead plus one for
    /// each thread it picks by itself.
    fn new(fps: f64, height: u32, encoder: &str, shared_encoder: bool, delay_secs: f64) -> Self {
        let fps = if fps.is_finite() && fps > 0.0 {
            fps
        } else {
            30.0
        };
        let held_frames = if encoder.contains("x264") {
            let cores = std::thread::available_parallelism().map_or(8, usize::from) as u32;
            let threads = (cores * 3 / 2).min(height.div_ceil(16) / 2).max(1);
            f64::from(threads + 16)
        } else {
            17.0
        };
        let frame_ms = 1000.0 / fps;
        Self {
            frame_ms,
            held_ms: held_frames * frame_ms + delay_secs * 1000.0,
            delayed: delay_secs > 0.0,
            shared_encoder,
        }
    }
}

/// When the first frame of the stream was drawn: time zero of its timestamps.
#[derive(Debug, Default, PartialEq)]
struct Origin {
    at_ms: Option<f64>,
    samples_left: u8,
}

impl Origin {
    /// The encoder starts together with the stream and OBS says so two frames later.
    fn on_start(output: &Output, encoder_running: bool, now_ms: f64) -> Self {
        if output.delayed || (output.shared_encoder && encoder_running) {
            Self::on_running_stream()
        } else {
            Self {
                at_ms: Some(now_ms - 2.0 * output.frame_ms),
                samples_left: 0,
            }
        }
    }

    /// Nobody saw this stream start; the frames it has sent tell how old it is.
    fn on_running_stream() -> Self {
        Self {
            at_ms: None,
            samples_left: FLOW_SAMPLES,
        }
    }

    fn sample(&mut self, output: &Output, sent_ms: f64, now_ms: f64) {
        if self.samples_left == 0 || sent_ms <= 0.0 {
            return;
        }
        self.samples_left -= 1;
        let at = now_ms - sent_ms - output.held_ms;
        // Frames leave in bursts, so the most advanced sample is the closest one.
        self.at_ms = Some(self.at_ms.map_or(at, |known| known.min(at)));
    }
}

/// Milliseconds from the start of a transition until the new scene is most of the picture. None when
/// only the end of the transition tells.
fn takeover_ms(transition: &Value, duration_ms: Option<f64>, frame_ms: f64) -> Option<f64> {
    let settings = &transition["transitionSettings"];
    match transition["transitionKind"].as_str()? {
        "cut_transition" => Some(0.0),
        "obs_stinger_transition" => {
            if settings["track_matte_enabled"] == true {
                return None;
            }
            let point = settings["transition_point"].as_f64()?;
            // `tp_type` 1 counts frames of the stinger's own video.
            Some(if settings["tp_type"] == 1 {
                point * frame_ms
            } else {
                point
            })
        }
        kind => {
            let duration = duration_ms.or_else(|| transition["transitionDuration"].as_f64())?;
            let share = if kind == "fade_to_color_transition" {
                settings["switch_point"].as_f64().unwrap_or(50.0) / 100.0
            } else {
                0.5
            };
            Some(duration * share)
        }
    }
}

struct Link {
    socket: Socket,
    seq: u64,
    /// Events that arrived while a request waited for its answer, with their arrival time.
    waiting: VecDeque<(f64, Value)>,
}

impl Link {
    fn ask(&mut self, request: &str, data: Value) -> Result<Value, String> {
        let waiting = &mut self.waiting;
        call_while(&mut self.socket, &mut self.seq, request, data, |event| {
            waiting.push_back((now_ms(), event.clone()));
        })
    }

    /// Err when the connection is gone.
    fn next(&mut self) -> Result<Option<(f64, Value)>, ()> {
        if let Some(event) = self.waiting.pop_front() {
            return Ok(Some(event));
        }
        match self.socket.read() {
            Ok(Message::Text(text)) => {
                let arrived = now_ms();
                Ok(serde_json::from_str::<Value>(&text)
                    .ok()
                    .filter(|message| message["op"] == 5)
                    .map(|message| (arrived, message)))
            }
            Ok(Message::Close(_)) => Err(()),
            Ok(_) => Ok(None),
            Err(error) if link_idle(&error) => Ok(None),
            Err(_) => Err(()),
        }
    }

    fn scene(&mut self) -> Option<String> {
        let answer = self.ask("GetCurrentProgramScene", json!({})).ok()?;
        // Older obs-websocket versions answer with the second field only.
        ["sceneName", "currentProgramSceneName"]
            .iter()
            .find_map(|key| answer[*key].as_str().map(str::to_owned))
    }

    fn active(&mut self, status: &str) -> bool {
        self.ask(status, json!({}))
            .is_ok_and(|answer| answer["outputActive"] == true)
    }

    fn profile(&mut self, category: &str, name: &str) -> String {
        let data = json!({ "parameterCategory": category, "parameterName": name });
        let answer = self.ask("GetProfileParameter", data).unwrap_or_default();
        ["parameterValue", "defaultParameterValue"]
            .iter()
            .find_map(|key| answer[*key].as_str())
            .unwrap_or_default()
            .to_owned()
    }

    fn output(&mut self) -> Output {
        let video = self.ask("GetVideoSettings", json!({})).unwrap_or_default();
        let number = |key: &str| video[key].as_f64().unwrap_or(0.0);
        let fps = number("fpsNumerator") / number("fpsDenominator");
        let height = number("outputHeight") as u32;
        let advanced = self.profile("Output", "Mode") == "Advanced";
        let (encoder, recording, same) = if advanced {
            (("AdvOut", "Encoder"), ("AdvOut", "RecEncoder"), "none")
        } else {
            (
                ("SimpleOutput", "StreamEncoder"),
                ("SimpleOutput", "RecQuality"),
                "Stream",
            )
        };
        let encoder = self.profile(encoder.0, encoder.1);
        let shared = self.profile(recording.0, recording.1) == same;
        let delay_secs = if self.profile("Output", "DelayEnable") == "true" {
            self.profile("Output", "DelaySec").parse().unwrap_or(0.0)
        } else {
            0.0
        };
        Output::new(fps, height, &encoder, shared, delay_secs)
    }

    /// The transition an event names, with the duration it runs for when that scene has its own.
    fn transition(&mut self, name: &str, scene: &str) -> Option<(Value, Option<f64>)> {
        let own = self
            .ask(
                "GetSceneSceneTransitionOverride",
                json!({ "sceneName": scene }),
            )
            .unwrap_or_default();
        let current = self.ask("GetCurrentSceneTransition", json!({})).ok()?;
        let duration = own["transitionDuration"].as_f64();
        if current["transitionName"] == name {
            return Some((current, duration));
        }
        let duration = duration.or_else(|| current["transitionDuration"].as_f64());
        let list = self.ask("GetSceneTransitionList", json!({})).ok()?;
        let named = list["transitions"]
            .as_array()?
            .iter()
            .find(|transition| transition["transitionName"] == name)?;
        Some((named.clone(), duration))
    }
}

struct Follower {
    link: Link,
    output: Output,
    origin: Origin,
    /// Whether the recording and the replay buffer are running.
    encoding: [bool; 2],
    scene: Option<String>,
}

impl Follower {
    fn new(socket: Socket) -> Option<(Self, SceneChange)> {
        let mut link = Link {
            socket,
            seq: 0,
            waiting: VecDeque::new(),
        };
        let scene = link.scene()?;
        let output = link.output();
        let encoding = [
            link.active("GetRecordStatus"),
            link.active("GetReplayBufferStatus"),
        ];
        let origin = if link.active("GetStreamStatus") {
            Origin::on_running_stream()
        } else {
            Origin::default()
        };
        let follower = Self {
            link,
            output,
            origin,
            encoding,
            scene: Some(scene.clone()),
        };
        Some((follower, SceneChange { scene, at_ms: None }))
    }

    /// The scene on air, told again because the times of the last changes stopped counting.
    fn here(&self) -> Option<SceneChange> {
        Some(SceneChange {
            scene: self.scene.clone()?,
            at_ms: None,
        })
    }

    fn change(&mut self, scene: String, wall_ms: f64) -> Option<SceneChange> {
        if self.scene.as_ref() == Some(&scene) {
            return None;
        }
        self.scene = Some(scene.clone());
        Some(SceneChange {
            scene,
            at_ms: self.origin.at_ms.map(|origin| wall_ms - origin),
        })
    }

    fn on_event(&mut self, arrived: f64, message: &Value) -> Option<SceneChange> {
        let data = message
            .pointer("/d/eventData")
            .cloned()
            .unwrap_or(Value::Null);
        let text = |key: &str| data[key].as_str().map(str::to_owned);
        let active = data["outputActive"] == true;
        match message.pointer("/d/eventType").and_then(Value::as_str)? {
            "SceneTransitionStarted" => {
                let scene = self.link.scene()?;
                let (transition, duration) =
                    self.link.transition(&text("transitionName")?, &scene)?;
                let wait = takeover_ms(&transition, duration, self.output.frame_ms)?;
                self.change(scene, arrived + wait)
            }
            // The transition is over by now: this settles the ones that did not say when.
            "CurrentProgramSceneChanged" => self.change(text("sceneName")?, arrived),
            "SceneNameChanged" if self.scene == text("oldSceneName") => {
                self.change(text("sceneName")?, arrived)
            }
            "RecordStateChanged" => {
                self.encoding[0] = active;
                None
            }
            "ReplayBufferStateChanged" => {
                self.encoding[1] = active;
                None
            }
            "StreamStateChanged" => {
                match data["outputState"].as_str()? {
                    // A new connection gets a new encoder and starts counting from zero again.
                    "OBS_WEBSOCKET_OUTPUT_STARTED" | "OBS_WEBSOCKET_OUTPUT_RECONNECTED" => {
                        let running = self.encoding.contains(&true);
                        // The streamer may have changed it since the last stream.
                        self.output = self.link.output();
                        self.origin = Origin::on_start(&self.output, running, arrived);
                        return self.here();
                    }
                    "OBS_WEBSOCKET_OUTPUT_STOPPED" | "OBS_WEBSOCKET_OUTPUT_RECONNECTING" => {
                        self.origin = Origin::default();
                    }
                    _ => {}
                }
                None
            }
            _ => None,
        }
    }

    fn tick(&mut self) {
        if self.origin.samples_left == 0 {
            return;
        }
        if let Ok(status) = self.link.ask("GetStreamStatus", json!({})) {
            let sent = status["outputDuration"].as_f64().unwrap_or(0.0);
            self.origin.sample(&self.output, sent, now_ms());
        }
    }
}

/// Follows OBS until `running` ends, once `wanted` is set. Blocking; run on its own thread.
pub(crate) fn follow_scenes(
    password: impl Fn() -> String,
    running: &AtomicBool,
    wanted: &AtomicBool,
    mut tell: impl FnMut(SceneChange),
) {
    let on = || running.load(Ordering::Relaxed);
    while on() {
        if !wanted.load(Ordering::Relaxed) {
            crate::wake::wait_while(Duration::from_secs(60), || {
                on() && !wanted.load(Ordering::Relaxed)
            });
            continue;
        }
        let (port, secret) = crate::obs_env::connection(&password());
        let follower = connect_with_events(crate::commands::OBS_WS_HOST, port, &secret, EVENTS)
            .ok()
            .and_then(|mut socket| {
                if let tungstenite::stream::MaybeTlsStream::Plain(tcp) = socket.get_mut() {
                    let _ = tcp.set_read_timeout(Some(Duration::from_millis(200)));
                }
                Follower::new(socket)
            });
        let Some((mut follower, scene)) = follower else {
            crate::wake::wait(running, RETRY);
            continue;
        };
        log::info!("OBS scenes: connected; the vertical crop follows them");
        tell(scene);
        while on() {
            let Ok(event) = follower.link.next() else {
                break;
            };
            let change = event.and_then(|(arrived, message)| follower.on_event(arrived, &message));
            if let Some(change) = change {
                tell(change);
            }
            follower.tick();
        }
        // Nobody will say when the stream starts over.
        if let Some(scene) = follower.here() {
            tell(scene);
        }
        let _ = follower.link.socket.close(None);
    }
}

/// The scenes of the open collection in dock order, and the one on air.
pub fn scenes(
    host: &str,
    port: u16,
    password: &str,
) -> Result<(Vec<String>, Option<String>), super::ConnErr> {
    let mut socket = super::connect_identify(host, port, password)?;
    let list = super::request(&mut socket, "GetSceneList", "corneta-scenes");
    let _ = socket.close(None);
    let list = list?;
    let on_air = list["currentProgramSceneName"].as_str().map(str::to_owned);
    Ok((scene_names(&list), on_air))
}

/// OBS stops drawing while it takes one, and it may be live.
pub(super) fn pause_between_pictures() {
    std::thread::sleep(Duration::from_millis(50));
}

/// A small picture of each scene, on air or not, as a data URL. `deliver` returns false to stop.
pub fn scene_pictures(
    host: &str,
    port: u16,
    password: &str,
    scenes: &[String],
    without_overlays: Option<u16>,
    mut deliver: impl FnMut(&str, &str) -> bool,
) -> Result<(), super::ConnErr> {
    let mut socket = super::connect_identify(host, port, password)?;
    for (index, scene) in scenes.iter().enumerate() {
        if index > 0 {
            pause_between_pictures();
        }
        if let Some(overlays) = without_overlays {
            let bare = super::backdrop::picture(&mut socket, scene, overlays);
            if let Some(picture) = bare.ok().flatten() {
                if !deliver(scene, &picture) {
                    break;
                }
                continue;
            }
        }
        let answer = super::request_with(
            &mut socket,
            "GetSourceScreenshot",
            "corneta-scene-picture",
            json!({
                "sourceName": scene,
                "imageFormat": "jpg",
                "imageWidth": 960,
                "imageCompressionQuality": 70,
            }),
        )?;
        // OBS refuses a scene that was just deleted; the others still have theirs.
        let picture = super::checked(answer, "GetSourceScreenshot").unwrap_or_default();
        if let Some(picture) = picture["imageData"].as_str() {
            if !deliver(scene, picture) {
                break;
            }
        }
    }
    let _ = socket.close(None);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn output(shared: bool, delay: f64) -> Output {
        Output::new(60.0, 1080, "nvenc", shared, delay)
    }

    #[test]
    fn a_stream_that_starts_its_encoder_counts_from_two_frames_before_the_event() {
        let clean = Origin::on_start(&output(true, 0.0), false, 10_000.0);
        assert_eq!(clean.at_ms.unwrap().round(), 9967.0);
        // The recording has its own encoder.
        let apart = Origin::on_start(&output(false, 0.0), true, 10_000.0);
        assert_eq!(apart, clean);
    }

    #[test]
    fn a_running_encoder_or_a_delay_is_measured_by_the_frames_sent() {
        for (output, held) in [(output(true, 0.0), 283.0), (output(false, 20.0), 20_283.0)] {
            let mut origin = Origin::on_start(&output, true, 0.0);
            assert_eq!(origin.at_ms, None);
            origin.sample(&output, 0.0, 900.0);
            assert_eq!(origin.at_ms, None, "nothing was sent yet");
            // Frames leave in bursts: the second sample is the most advanced.
            for (sent, now) in [(100.0, 1230.0), (400.0, 1500.0), (600.0, 1720.0)] {
                origin.sample(&output, sent, now);
            }
            assert_eq!(origin.at_ms.map(f64::round), Some(1100.0 - held));
        }
        let output = output(true, 0.0);
        let mut origin = Origin::on_running_stream();
        for _ in 0..20 {
            origin.sample(&output, 500.0, 2000.0);
        }
        let known = origin.at_ms;
        origin.sample(&output, 5000.0, 2000.0);
        assert_eq!(origin.at_ms, known, "it stops asking");
    }

    #[test]
    fn x264_holds_a_frame_for_each_thread() {
        let held = |height| Output::new(30.0, height, "obs_x264", false, 0.0).held_ms;
        assert!(held(1080) >= 17.0 * 1000.0 / 30.0);
        assert!(held(1080) <= 50.5 * 1000.0 / 30.0, "at most 34 threads");
        assert!(held(720) <= held(1080));
        // A setting OBS does not answer must not turn the clock into nonsense.
        assert!(Output::new(f64::NAN, 0, "x264", false, 0.0)
            .held_ms
            .is_finite());
    }

    #[test]
    fn the_new_scene_takes_over_at_the_point_of_each_transition() {
        let at = |transition: Value, own| takeover_ms(&transition, own, 1000.0 / 60.0);
        assert_eq!(
            at(json!({ "transitionKind": "cut_transition" }), None),
            Some(0.0)
        );
        let fade = json!({ "transitionKind": "fade_transition", "transitionDuration": 300 });
        assert_eq!(at(fade.clone(), None), Some(150.0));
        assert_eq!(at(fade, Some(1000.0)), Some(500.0), "the scene has its own");
        let color = json!({
            "transitionKind": "fade_to_color_transition", "transitionDuration": 1000,
            "transitionSettings": { "switch_point": 30 },
        });
        assert_eq!(at(color, None), Some(300.0));
        let stinger = |settings: Value| {
            at(
                json!({
                    "transitionKind": "obs_stinger_transition", "transitionDuration": null,
                    "transitionSettings": settings,
                }),
                None,
            )
        };
        assert_eq!(stinger(json!({ "transition_point": 800 })), Some(800.0));
        let after_30_frames = stinger(json!({ "transition_point": 30, "tp_type": 1 }));
        assert_eq!(after_30_frames.map(f64::round), Some(500.0));
        for unknown in [
            json!({}),
            json!({ "transition_point": 800, "track_matte_enabled": true }),
        ] {
            assert_eq!(stinger(unknown), None);
        }
    }
}
