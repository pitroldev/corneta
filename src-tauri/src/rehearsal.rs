//! A short private run of the whole chain (OBS, the ingest server and the platforms that have a
//! way to receive without showing anything) so the first real live is not the first test.
//!
//! Nothing here can go public: a destination only receives data through a platform test mode
//! declared in its `destination.json`, or through a broadcast its account provider opens as
//! private. Every other destination is reported as skipped and never contacted.
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;

use crate::config::{AppConfig, Settings, Target};
use crate::engine::{self, EngineRuntime};
use crate::engine_policy::{
    classify_target_line, is_current_live, target_error_update, TargetErrorUpdate, TargetLine,
};
use crate::http_client as ureq;
use crate::obs::{ConnErr, StreamChange};
use crate::platforms::provider::{
    AccountProvider, LiveEnd, Opening, PlatformIssue, ProvisionedIngest,
};
use crate::AppState;

/// OBS gets this long to deliver its first frame after being asked to start.
const SIGNAL_WAIT: Duration = Duration::from_secs(15);
/// The streamer gets this long instead, who has to read what is missing and do it.
const STREAMER_WAIT: Duration = Duration::from_secs(60);
/// How often OBS is asked again meanwhile.
const ASK_AGAIN: Duration = Duration::from_secs(1);
/// How long the platforms receive once the signal is there.
const SEND_FOR: Duration = Duration::from_secs(24);
/// A platform's own verdict is asked once, late enough for it to have graded the ingest.
const VERDICT_AFTER: Duration = Duration::from_secs(18);

/// The rehearsal last asked to stop. One stopped before it starts never reaches OBS or a platform,
/// and a late request never ends the next one.
static CANCELLED: Mutex<String> = Mutex::new(String::new());

pub fn cancel(id: String) {
    *CANCELLED.lock().unwrap() = id;
}

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum TestRoute {
    /// The platform's own test mode: it receives, and shows nothing on the channel.
    BandwidthTest,
    /// A broadcast opened as private for this rehearsal.
    PrivateBroadcast,
}

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum RehearsalOutcome {
    Pending,
    Received,
    /// Received, and the platform asked for a settings change.
    Warned,
    /// The platform refused the key or the account.
    Refused,
    Failed,
    /// No private way to test this destination; it was not contacted.
    Skipped,
}

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum SkipReason {
    /// The platform has a test mode, but there is no stream key to use it with yet.
    NoKey,
    /// The platform has no private way to receive from this server.
    NoTestMode,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct RehearsalTarget {
    pub target_id: String,
    pub platform_id: String,
    pub name: String,
    pub route: Option<TestRoute>,
    pub outcome: RehearsalOutcome,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub issues: Vec<PlatformIssue>,
    /// Localized reason for a refusal or failure.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
    /// Why a skipped destination was left out.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub skip: Option<SkipReason>,
}

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum RehearsalPhase {
    Starting,
    WaitingObs,
    Sending,
    Done,
}

/// What OBS did when the rehearsal asked it for the picture.
#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum ObsAnswer {
    NotAsked,
    /// Corneta started the stream, and stops it at the end.
    Started,
    /// It was streaming here already, so the stream is the user's.
    Streaming,
    /// It would send the picture to another server, where pressing play airs it for real.
    Elsewhere,
    /// It sends the picture here, and did not start.
    Refused,
    /// Closed, out of reach, or a program Corneta does not control: nobody knows where it sends.
    Unknown,
}

impl ObsAnswer {
    fn needs_streamer(self) -> bool {
        matches!(self, Self::Elsewhere | Self::Refused | Self::Unknown)
    }

    /// Whether OBS may start once the streamer opened it or pointed it here. Asking one that
    /// refused again could open the same prompt in it twice.
    fn may_change(self) -> bool {
        matches!(self, Self::Elsewhere | Self::Unknown)
    }
}

impl From<Result<StreamChange, ConnErr>> for ObsAnswer {
    fn from(answer: Result<StreamChange, ConnErr>) -> Self {
        match answer {
            Ok(StreamChange::Changed) => Self::Started,
            Ok(StreamChange::Already) => Self::Streaming,
            Ok(StreamChange::Elsewhere) => Self::Elsewhere,
            Ok(StreamChange::TooLate) => Self::NotAsked,
            Err(error) if error.is_refusal() => Self::Refused,
            Err(_) => Self::Unknown,
        }
    }
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct RehearsalReport {
    /// The name it was asked for with, because the end of one may be told during the next.
    pub id: String,
    pub phase: RehearsalPhase,
    pub obs: ObsAnswer,
    pub signal_arrived: bool,
    pub has_audio: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub signal_kbps: Option<u32>,
    pub seconds_left: u32,
    pub targets: Vec<RehearsalTarget>,
    /// A frame of what arrived, as a JPEG data URL.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub thumbnail: Option<String>,
    pub cancelled: bool,
}

fn host_of(url: &str) -> Option<String> {
    let rest = url.split_once("://")?.1;
    let authority = rest.split(['/', '?']).next()?;
    let host = authority.rsplit('@').next()?;
    let host = host.split(':').next()?.trim().to_ascii_lowercase();
    (!host.is_empty()).then_some(host)
}

/// The test flag only hides the stream on the platform's own servers, so any other host is out.
pub(crate) fn test_mode_applies(target: &Target) -> bool {
    let Some(rule) = crate::platforms::destination(&target.platform_id)
        .and_then(|destination| destination.rehearsal.as_ref())
    else {
        return false;
    };
    host_of(&target.ingest_url).is_some_and(|host| {
        rule.hosts
            .iter()
            .any(|allowed| host == *allowed || host.ends_with(&format!(".{allowed}")))
    })
}

/// Appends the platform's test flag to the stream key, which travels as the RTMP play path.
pub(crate) fn test_mode_key(target: &Target, key: &str) -> Option<String> {
    let rule = crate::platforms::destination(&target.platform_id)?
        .rehearsal
        .as_ref()?;
    let key = key.trim();
    if key.is_empty() || rule.test_flag.is_empty() {
        return None;
    }
    if key.contains(&rule.test_flag) {
        return Some(key.to_string());
    }
    let joiner = if key.contains('?') { '&' } else { '?' };
    Some(format!("{key}{joiner}{}", rule.test_flag))
}

/// Why a destination without a route stays out: a usable test mode only lacks the key.
pub(crate) fn skip_reason(target: &Target, has_key: bool) -> SkipReason {
    if test_mode_applies(target) && !has_key {
        SkipReason::NoKey
    } else {
        SkipReason::NoTestMode
    }
}

pub(crate) fn route_for(
    target: &Target,
    has_key: bool,
    private_target_id: Option<&str>,
) -> Option<TestRoute> {
    if private_target_id == Some(target.id.as_str()) {
        return Some(TestRoute::PrivateBroadcast);
    }
    (has_key && test_mode_applies(target)).then_some(TestRoute::BandwidthTest)
}

/// Copies OBS's signal as it is: a rehearsal checks delivery, not Corneta's encoders.
fn copy_args(config: &AppConfig, target: &Target, key: &str) -> Vec<String> {
    engine::ffmpeg_args_for_relay(target, key, &engine::ingest_url(config), None)
}

struct IngestProbe {
    ready: bool,
    bytes: u64,
    has_audio: bool,
}

fn parse_ingest_probe(body: &str, ingest_name: &str) -> Option<IngestProbe> {
    let value: serde_json::Value = serde_json::from_str(body).ok()?;
    let item = value
        .get("items")?
        .as_array()?
        .iter()
        .find(|item| item.get("name").and_then(|name| name.as_str()) == Some(ingest_name))?;
    let has_audio = item
        .get("tracks")
        .and_then(|tracks| tracks.as_array())
        .is_some_and(|tracks| {
            tracks
                .iter()
                .filter_map(|track| track.as_str())
                .any(|track| {
                    let track = track.to_ascii_lowercase();
                    track.contains("audio") || track == "opus"
                })
        });
    Some(IngestProbe {
        ready: item.get("ready").and_then(|ready| ready.as_bool()) == Some(true),
        bytes: item
            .get("bytesReceived")
            .and_then(|bytes| bytes.as_u64())
            .unwrap_or(0),
        has_audio,
    })
}

fn probe_ingest(config: &AppConfig) -> Option<IngestProbe> {
    let url = format!(
        "http://127.0.0.1:{}/v3/paths/list",
        engine::MEDIAMTX_API_PORT
    );
    let body = ureq::get(&url)
        .timeout(Duration::from_millis(700))
        .call()
        .ok()?
        .into_string()
        .ok()?;
    parse_ingest_probe(&body, &engine::ingest_path_name(config))
}

/// Names one rehearsal, for work that ends after another one or a live may have begun.
#[derive(Clone)]
struct Owner {
    id: String,
    generation: u64,
}

impl Owner {
    fn cancelled(&self) -> bool {
        *CANCELLED.lock().unwrap() == self.id
    }

    fn is_over(&self, engine: &EngineRuntime) -> bool {
        self.cancelled() || !is_current_live(engine.live, engine.start_gen, self.generation)
    }

    /// A cancelled rehearsal still stops the OBS it started, unless something else runs by then.
    fn may_order_obs(&self, engine: &EngineRuntime, start: bool) -> bool {
        if start {
            !self.is_over(engine)
        } else {
            engine.start_gen == self.generation
        }
    }
}

/// The engine's own start claim, so a live and a rehearsal can never share the ingest port.
struct Claim<'a> {
    app: &'a AppHandle,
    owner: Owner,
}

impl Claim<'_> {
    fn take(app: &AppHandle, id: String) -> Result<Claim<'_>, String> {
        let state = app.state::<AppState>();
        let mut eng = state.engine.lock().unwrap();
        crate::updater::claim_start(&mut eng)?;
        crate::commands::interrupt_upload();
        eng.rehearsing = true;
        eng.start_gen = eng.start_gen.wrapping_add(1);
        let owner = Owner {
            id,
            generation: eng.start_gen,
        };
        Ok(Claim { app, owner })
    }

    fn is_over(&self) -> bool {
        let state = self.app.state::<AppState>();
        let eng = state.engine.lock().unwrap();
        self.owner.is_over(&eng)
    }
}

impl Drop for Claim<'_> {
    fn drop(&mut self) {
        let state = self.app.state::<AppState>();
        let mut eng = state.engine.lock().unwrap();
        if eng.start_gen == self.owner.generation {
            eng.live = false;
            eng.rehearsing = false;
        }
    }
}

struct Output {
    index: usize,
    events: tauri::async_runtime::Receiver<CommandEvent>,
    child: Option<CommandChild>,
    written_kb: f64,
}

fn all_outputs_finished(outputs: &[Output]) -> bool {
    // Local-only rehearsals still need time to measure bitrate and capture a preview.
    !outputs.is_empty() && outputs.iter().all(|output| output.child.is_none())
}

fn emit(app: &AppHandle, report: &RehearsalReport) {
    let _ = app.emit("rehearsal://progress", report);
}

async fn set_obs_stream(claim: &Claim<'_>, config: &AppConfig, start: bool) -> ObsAnswer {
    if matches!(
        config.settings.encoder_app.as_deref(),
        Some("streamlabs" | "other")
    ) {
        return ObsAnswer::Unknown;
    }
    let configured = config.settings.obs_password.clone();
    let url = engine::ingest_url(config);
    let (app, owner) = (claim.app.clone(), claim.owner.clone());
    tauri::async_runtime::spawn_blocking(move || {
        let (port, password) = crate::obs_env::connection(&configured);
        let host = crate::commands::OBS_WS_HOST;
        crate::obs::set_stream(host, port, &password, &url, start, || {
            let state = app.state::<AppState>();
            let engine = state.engine.lock().unwrap();
            owner.may_order_obs(&engine, start)
        })
        .into()
    })
    .await
    .unwrap_or(ObsAnswer::Unknown)
}

async fn grab_frame(app: &AppHandle, config: &AppConfig) -> Option<String> {
    use base64::Engine as _;
    let bytes = crate::commands::ingest_frame(app, config, true)
        .await
        .ok()?;
    Some(format!(
        "data:image/jpeg;base64,{}",
        base64::engine::general_purpose::STANDARD.encode(bytes)
    ))
}

fn private_provider(
    settings: &Settings,
    enabled: &[&Target],
) -> Option<(&'static dyn AccountProvider, String, Settings)> {
    crate::platforms::account_providers()
        .iter()
        .find_map(|provider| {
            let auto = provider.auto_broadcast()?;
            if !auto.enabled(settings) {
                return None;
            }
            let private = auto.rehearsal_settings(settings)?;
            let target =
                crate::platforms::account_destination(provider.id(), enabled.iter().copied())?;
            Some((*provider, target.id.clone(), private))
        })
}

/// Runs the rehearsal to the end, or until it is cancelled, and always leaves everything stopped.
pub async fn run(app: AppHandle, id: String) -> Result<RehearsalReport, String> {
    let claim = Claim::take(&app, id)?;
    let config = crate::config::load(&app);
    let enabled = crate::platforms::reachable_targets(&config);
    let keys: HashMap<String, String> = enabled
        .iter()
        .filter_map(|target| crate::keys::get_key(&target.id).map(|key| (target.id.clone(), key)))
        .collect();
    let private = private_provider(&config.settings, &enabled);
    let private_target_id = private.as_ref().map(|(_, id, _)| id.as_str());

    let mut report = RehearsalReport {
        id: claim.owner.id.clone(),
        phase: RehearsalPhase::Starting,
        obs: ObsAnswer::NotAsked,
        signal_arrived: false,
        has_audio: false,
        signal_kbps: None,
        seconds_left: (SIGNAL_WAIT + SEND_FOR).as_secs() as u32,
        targets: enabled
            .iter()
            .map(|target| {
                let has_key = keys.contains_key(&target.id);
                let route = route_for(target, has_key, private_target_id);
                RehearsalTarget {
                    target_id: target.id.clone(),
                    platform_id: target.platform_id.clone(),
                    name: target.name.clone(),
                    route,
                    outcome: if route.is_some() {
                        RehearsalOutcome::Pending
                    } else {
                        RehearsalOutcome::Skipped
                    },
                    issues: Vec::new(),
                    detail: None,
                    skip: route.is_none().then(|| skip_reason(target, has_key)),
                }
            })
            .collect(),
        thumbnail: None,
        cancelled: false,
    };
    if claim.is_over() {
        return Ok(finish(claim, report));
    }
    emit(&app, &report);

    let (mut ingest_events, ingest) =
        crate::commands::start_rehearsal_ingest(&app, &config).await?;

    if !claim.is_over() {
        report.obs = set_obs_stream(&claim, &config, true).await;
    }
    // Only now is it known what the picture waits for.
    report.phase = RehearsalPhase::WaitingObs;
    emit(&app, &report);

    let mut wait_started = Instant::now();
    let mut asked = Instant::now();
    let mut ingest_alive = true;
    while !report.signal_arrived && !claim.is_over() {
        let patience = if report.obs.needs_streamer() {
            STREAMER_WAIT
        } else {
            SIGNAL_WAIT
        };
        if wait_started.elapsed() >= patience {
            break;
        }
        if report.obs.may_change() && asked.elapsed() >= ASK_AGAIN {
            let answer = set_obs_stream(&claim, &config, true).await;
            asked = Instant::now();
            if answer != report.obs {
                report.obs = answer;
                wait_started = asked;
            }
        }
        while let Ok(event) = ingest_events.try_recv() {
            if matches!(event, CommandEvent::Terminated(_)) {
                ingest_alive = false;
            }
        }
        if !ingest_alive {
            break;
        }
        let probed = {
            let config = config.clone();
            tauri::async_runtime::spawn_blocking(move || probe_ingest(&config))
                .await
                .ok()
                .flatten()
        };
        if let Some(probe) = probed.filter(|probe| probe.ready) {
            report.signal_arrived = true;
            report.has_audio = probe.has_audio;
        }
        let signal_left = if report.obs.needs_streamer() {
            SIGNAL_WAIT
        } else {
            SIGNAL_WAIT.saturating_sub(wait_started.elapsed())
        };
        report.seconds_left = (signal_left + SEND_FOR).as_secs() as u32;
        emit(&app, &report);
        if !report.signal_arrived {
            tokio::time::sleep(Duration::from_millis(500)).await;
        }
    }

    let mut outputs: Vec<Output> = Vec::new();
    let mut private_open: Option<ProvisionedIngest> = None;
    if report.signal_arrived && !claim.is_over() {
        report.phase = RehearsalPhase::Sending;
        if let Some((provider, target_id, settings)) = &private {
            let (app2, settings) = (app.clone(), settings.clone());
            let generation = claim.owner.generation;
            let provider: &'static dyn AccountProvider = *provider;
            let opened = tauri::async_runtime::spawn_blocking(move || {
                provider
                    .auto_broadcast()
                    .map(|auto| auto.open(&app2, &settings, generation, Opening::Rehearsal))
            })
            .await
            .ok()
            .flatten();
            let entry = report
                .targets
                .iter_mut()
                .find(|target| &target.target_id == target_id);
            match (opened, entry) {
                (Some(Ok(ingest)), _) => private_open = Some(ingest),
                (Some(Err(reason)), Some(entry)) => {
                    log::warn!("rehearsal: private broadcast was not opened: {reason}");
                    entry.outcome = RehearsalOutcome::Failed;
                    entry.detail = Some(reason);
                }
                (_, Some(entry)) => entry.outcome = RehearsalOutcome::Failed,
                _ => {}
            }
        }
        for (index, entry) in report.targets.iter_mut().enumerate() {
            let Some(route) = entry.route else { continue };
            if entry.outcome != RehearsalOutcome::Pending {
                continue;
            }
            let Some(source) = enabled.iter().find(|target| target.id == entry.target_id) else {
                continue;
            };
            let mut target = (*source).clone();
            let key = match route {
                TestRoute::PrivateBroadcast => {
                    let Some(ingest) = &private_open else {
                        continue;
                    };
                    target.ingest_url = ingest.url.clone();
                    Some(ingest.key.clone())
                }
                TestRoute::BandwidthTest => keys
                    .get(&target.id)
                    .and_then(|key| test_mode_key(&target, key)),
            };
            // No test key means no private way in; never fall back to the real key.
            let Some(key) = key else {
                let blank = keys.get(&target.id).is_none_or(|key| key.trim().is_empty());
                entry.route = None;
                entry.outcome = RehearsalOutcome::Skipped;
                entry.skip = Some(if blank {
                    SkipReason::NoKey
                } else {
                    SkipReason::NoTestMode
                });
                continue;
            };
            let spawned = app
                .shell()
                .sidecar(crate::media_tools::FFMPEG)
                .and_then(|command| command.args(copy_args(&config, &target, &key)).spawn());
            match spawned {
                Ok((events, child)) => {
                    crate::job::adopt_live_pid(child.pid());
                    outputs.push(Output {
                        index,
                        events,
                        child: Some(child),
                        written_kb: 0.0,
                    });
                }
                Err(error) => {
                    log::warn!("rehearsal: FFmpeg did not start: {error}");
                    entry.outcome = RehearsalOutcome::Failed;
                }
            }
        }
        emit(&app, &report);

        let send_started = Instant::now();
        let first_bytes = {
            let config = config.clone();
            tauri::async_runtime::spawn_blocking(move || probe_ingest(&config))
                .await
                .ok()
                .flatten()
                .map(|probe| probe.bytes)
        };
        let mut verdict_asked = false;
        let mut thumbnail = None;
        while send_started.elapsed() < SEND_FOR && !claim.is_over() {
            for output in &mut outputs {
                while let Ok(event) = output.events.try_recv() {
                    let entry = &mut report.targets[output.index];
                    match event {
                        CommandEvent::Stderr(bytes) | CommandEvent::Stdout(bytes) => {
                            let text = String::from_utf8_lossy(&bytes);
                            for line in text.split(['\r', '\n']).filter(|line| !line.is_empty()) {
                                match classify_target_line(line) {
                                    TargetLine::Stats {
                                        written_kb: Some(kb),
                                        ..
                                    } => {
                                        if kb > output.written_kb {
                                            output.written_kb = kb;
                                            if entry.outcome == RehearsalOutcome::Pending {
                                                entry.outcome = RehearsalOutcome::Received;
                                            }
                                        }
                                    }
                                    TargetLine::Error(low) => {
                                        if let TargetErrorUpdate::Failed { message, park, .. } =
                                            target_error_update(
                                                &low,
                                                true,
                                                "connecting",
                                                crate::i18n::locale(),
                                            )
                                        {
                                            entry.outcome = if park {
                                                RehearsalOutcome::Refused
                                            } else {
                                                RehearsalOutcome::Failed
                                            };
                                            entry.detail = Some(message);
                                        }
                                    }
                                    _ => {}
                                }
                            }
                        }
                        CommandEvent::Terminated(_) => {
                            output.child = None;
                            if matches!(
                                entry.outcome,
                                RehearsalOutcome::Pending | RehearsalOutcome::Received
                            ) {
                                entry.outcome = RehearsalOutcome::Failed;
                            }
                        }
                        _ => {}
                    }
                }
            }
            if all_outputs_finished(&outputs) {
                break;
            }
            if !verdict_asked && send_started.elapsed() >= VERDICT_AFTER {
                verdict_asked = true;
                let (handle, cfg) = (app.clone(), config.clone());
                thumbnail = Some(tauri::async_runtime::spawn(async move {
                    grab_frame(&handle, &cfg).await
                }));
                if let (Some((provider, target_id, _)), Some(ingest)) = (&private, &private_open) {
                    let (app2, key) = (app.clone(), ingest.key.clone());
                    let provider: &'static dyn AccountProvider = *provider;
                    let reading = tauri::async_runtime::spawn_blocking(move || {
                        let channel = provider.account_channel(&app2)?;
                        provider.live_status(&app2, &channel, Some(&key))?.ok()
                    })
                    .await
                    .ok()
                    .flatten();
                    if let (Some(reading), Some(entry)) = (
                        reading,
                        report
                            .targets
                            .iter_mut()
                            .find(|target| &target.target_id == target_id),
                    ) {
                        entry.issues = reading
                            .issues
                            .into_iter()
                            .filter(|issue| {
                                issue.severity != crate::platforms::provider::IssueSeverity::Info
                            })
                            .collect();
                        if entry.outcome == RehearsalOutcome::Received && !entry.issues.is_empty() {
                            entry.outcome = RehearsalOutcome::Warned;
                        }
                    }
                }
            }
            report.seconds_left = SEND_FOR.saturating_sub(send_started.elapsed()).as_secs() as u32;
            emit(&app, &report);
            tokio::time::sleep(Duration::from_millis(500)).await;
        }

        let elapsed = send_started.elapsed().as_secs_f64();
        let last = {
            let config = config.clone();
            tauri::async_runtime::spawn_blocking(move || probe_ingest(&config))
                .await
                .ok()
                .flatten()
        };
        if let (Some(first), Some(last)) = (first_bytes, &last) {
            if elapsed > 1.0 && last.bytes > first {
                report.signal_kbps =
                    Some(((last.bytes - first) as f64 * 8.0 / 1000.0 / elapsed) as u32);
            }
        }
        if let Some(last) = last {
            report.has_audio |= last.has_audio;
        }
        if !claim.is_over() {
            if let Some(task) = thumbnail {
                report.thumbnail = task.await.ok().flatten();
            }
        }
    }

    for output in &mut outputs {
        if let Some(child) = output.child.take() {
            crate::commands::kill_sidecar(child);
        }
    }
    // Stop OBS before the server goes away, so it does not sit retrying a dead address.
    if report.obs == ObsAnswer::Started {
        set_obs_stream(&claim, &config, false).await;
    }
    crate::commands::kill_sidecar(ingest);
    if let (Some((provider, _, _)), Some(_)) = (&private, &private_open) {
        let (app2, generation) = (app.clone(), claim.owner.generation);
        let provider: &'static dyn AccountProvider = *provider;
        let closed = tauri::async_runtime::spawn_blocking(move || {
            provider
                .auto_broadcast()
                .map(|auto| auto.close(&app2, generation, LiveEnd::Finished))
        })
        .await;
        if !matches!(closed, Ok(Some(Ok(())))) {
            log::warn!("rehearsal: the private broadcast was left for the next cleanup");
        }
    }

    Ok(finish(claim, report))
}

fn finish(claim: Claim<'_>, mut report: RehearsalReport) -> RehearsalReport {
    for entry in &mut report.targets {
        if entry.outcome == RehearsalOutcome::Pending {
            entry.outcome = RehearsalOutcome::Failed;
        }
    }
    report.phase = RehearsalPhase::Done;
    report.seconds_left = 0;
    report.cancelled = claim.owner.cancelled();
    let app = claim.app;
    drop(claim);
    emit(app, &report);
    report
}

#[cfg(test)]
mod tests {
    use super::*;

    fn target(platform_id: &str, ingest_url: &str) -> Target {
        let mut target: Target = serde_json::from_value(serde_json::json!({
            "id": "tgt_a1",
            "platformId": platform_id,
            "name": "Synthetic",
            "enabled": true,
            "protocol": "rtmp",
            "ingestUrl": ingest_url,
            "hasKey": true,
            "encoding": {
                "action": "copy",
                "encoder": "auto",
                "preset": { "width": 1280, "height": 720, "fps": 30, "videoBitrateKbps": 3000, "audioBitrateKbps": 128, "keyframeSec": 2 }
            }
        }))
        .unwrap();
        target.ingest_url = ingest_url.into();
        target
    }

    fn test_mode_destination() -> Option<&'static crate::platforms::Destination> {
        crate::platforms::destinations()
            .iter()
            .find(|destination| destination.rehearsal.is_some())
    }

    #[test]
    fn the_rehearsal_tells_what_obs_did_when_asked() {
        // Corneta stops at the end only what it started, and never tells anyone to press play in an
        // OBS nobody heard from. That one is asked again, as soon as it is open or points here.
        for (answer, told, asked_again) in [
            (Ok(StreamChange::Changed), ObsAnswer::Started, false),
            (Ok(StreamChange::Already), ObsAnswer::Streaming, false),
            (Ok(StreamChange::Elsewhere), ObsAnswer::Elsewhere, true),
            (Ok(StreamChange::TooLate), ObsAnswer::NotAsked, false),
            (
                Err(ConnErr::from("no answer".to_owned())),
                ObsAnswer::Unknown,
                true,
            ),
        ] {
            assert_eq!(ObsAnswer::from(answer), told);
            assert_eq!(told.may_change(), asked_again, "{told:?}");
        }
        assert!(ObsAnswer::Refused.needs_streamer() && !ObsAnswer::Refused.may_change());
    }

    #[test]
    fn a_rehearsal_only_answers_for_itself() {
        let mut engine = EngineRuntime {
            live: true,
            rehearsing: true,
            start_gen: 4,
            ..Default::default()
        };
        let owner = Owner {
            id: "this".into(),
            generation: 4,
        };
        let orders = |engine: &EngineRuntime| [true, false].map(|s| owner.may_order_obs(engine, s));
        cancel("the one before".into());
        assert!(!owner.is_over(&engine));
        assert_eq!(orders(&engine), [true, true]);

        cancel("this".into());
        assert!(owner.is_over(&engine) && owner.cancelled());
        assert_eq!(orders(&engine), [false, true]);

        // A live began: neither OBS nor its picture belongs to the rehearsal anymore.
        engine.start_gen = 5;
        engine.rehearsing = false;
        cancel("another".into());
        assert!(owner.is_over(&engine) && !owner.cancelled());
        assert_eq!(orders(&engine), [false, false]);
    }

    #[test]
    fn only_a_declared_test_mode_on_the_platforms_own_hosts_gets_a_test_key() {
        let destination = test_mode_destination().expect("one destination declares a test mode");
        let rule = destination.rehearsal.as_ref().unwrap();
        let host = &rule.hosts[0];
        let own = target(&destination.id, &format!("rtmp://live.{host}/app"));
        assert!(test_mode_applies(&own));
        assert_eq!(
            test_mode_key(&own, "abc").as_deref(),
            Some(format!("abc?{}", rule.test_flag).as_str())
        );
        assert_eq!(
            test_mode_key(&own, "abc?x=1").as_deref(),
            Some(format!("abc?x=1&{}", rule.test_flag).as_str())
        );
        // A key that already carries the flag is not flagged twice, and an empty key stays out.
        let flagged = format!("abc?{}", rule.test_flag);
        assert_eq!(
            test_mode_key(&own, &flagged).as_deref(),
            Some(flagged.as_str())
        );
        assert_eq!(test_mode_key(&own, "  "), None);

        for elsewhere in [
            "rtmp://127.0.0.1:19350/live".to_string(),
            format!("rtmp://{host}.example.org/app"),
            format!("rtmp://not{host}/app"),
            "not a url".to_string(),
        ] {
            assert!(
                !test_mode_applies(&target(&destination.id, &elsewhere)),
                "{elsewhere} is not the platform's own ingest"
            );
        }
    }

    #[test]
    fn destinations_without_a_private_way_in_are_never_routed() {
        let destination = test_mode_destination().unwrap();
        let host = &destination.rehearsal.as_ref().unwrap().hosts[0];
        let own = target(&destination.id, &format!("rtmp://live.{host}/app"));
        assert_eq!(route_for(&own, true, None), Some(TestRoute::BandwidthTest));
        assert_eq!(route_for(&own, false, None), None);
        assert_eq!(skip_reason(&own, false), SkipReason::NoKey);
        assert_eq!(
            route_for(&own, false, Some("tgt_a1")),
            Some(TestRoute::PrivateBroadcast)
        );
        let elsewhere = target(&destination.id, "rtmp://127.0.0.1:19350/live");
        assert_eq!(skip_reason(&elsewhere, false), SkipReason::NoTestMode);

        for other in crate::platforms::destinations()
            .iter()
            .filter(|destination| destination.rehearsal.is_none())
        {
            let plain = target(&other.id, &format!("rtmp://live.{host}/app"));
            assert_eq!(
                route_for(&plain, true, None),
                None,
                "{} has no test mode and must be skipped",
                other.id
            );
            assert_eq!(skip_reason(&plain, false), SkipReason::NoTestMode);
        }
    }

    #[test]
    fn a_rehearsal_copies_the_signal_whatever_the_quality_mode() {
        let config = AppConfig {
            mode: "per-platform".into(),
            ..Default::default()
        };
        let destination = test_mode_destination().unwrap();
        let host = &destination.rehearsal.as_ref().unwrap().hosts[0];
        let mut own = target(&destination.id, &format!("rtmp://live.{host}/app"));
        own.encoding.action = "transcode".into();
        let args = copy_args(&config, &own, "abc");
        let video = args.windows(2).find(|pair| pair[0] == "-c:v").unwrap();
        assert_eq!(video[1], "copy");
    }

    #[test]
    fn local_only_rehearsals_keep_sampling_but_terminated_outputs_stop_early() {
        assert!(!all_outputs_finished(&[]));

        let (_, events) = tauri::async_runtime::channel(1);
        let terminated = Output {
            index: 0,
            events,
            child: None,
            written_kb: 0.0,
        };
        assert!(all_outputs_finished(&[terminated]));
    }

    #[test]
    fn the_ingest_probe_reads_readiness_bytes_and_audio() {
        let body = r#"{"items":[
            {"name":"live/other","ready":true,"tracks":["H264"],"bytesReceived":5},
            {"name":"live/obs","ready":true,"tracks":["H264","MPEG-4 Audio"],"bytesReceived":4096}
        ]}"#;
        let probe = parse_ingest_probe(body, "live/obs").unwrap();
        assert!(probe.ready && probe.has_audio);
        assert_eq!(probe.bytes, 4096);
        let silent = parse_ingest_probe(body, "live/other").unwrap();
        assert!(!silent.has_audio);
        assert!(parse_ingest_probe(body, "live/missing").is_none());
        assert!(parse_ingest_probe("not json", "live/obs").is_none());
    }

    #[test]
    fn reads_the_host_of_an_ingest_url() {
        assert_eq!(
            host_of("rtmp://Live.Example.org:1935/app").as_deref(),
            Some("live.example.org")
        );
        assert_eq!(
            host_of("rtmps://user@a.example.org/app?x=1").as_deref(),
            Some("a.example.org")
        );
        assert_eq!(host_of("no scheme"), None);
    }
}
