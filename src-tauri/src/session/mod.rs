//! Bounded NDJSON journals for post-stream reports and chat replay.

use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, Manager};

use crate::config::AppConfig;
use crate::engine::EngineSnapshot;
use crate::i18n::Msg;

pub mod domain;
mod history;
mod store;
mod writer;

use domain::{MAX_CHAT_BYTES, MAX_SESSION_BYTES};
use store::DiskStore;

pub(crate) use domain::parse_video_name;
pub use domain::{chat_path, valid_session_id, SessionMeta};
pub use history::LiveSummary;

/// Storage failures must not interrupt the live stream.
pub struct JournalSummary {
    first: String,
    tail: Option<String>,
    revision: String,
    modified: Option<u64>,
}

fn modified_ms(time: SystemTime) -> Option<u64> {
    Some(time.duration_since(UNIX_EPOCH).ok()?.as_millis() as u64)
}

pub trait SessionStore {
    /// Append within this file's independent capacity limit.
    fn append(&self, file: &Path, line: &Value, cap: u64);
    /// Create or truncate the journal with its first record.
    fn create(&self, file: &Path, first: &Value);
    /// Request a bounded drain; a timeout does not release an active writer's ownership.
    fn close(&self, file: &Path);
    /// Byte length, or zero when missing.
    fn len(&self, file: &Path) -> u64;
    /// Read at most max bytes from the tail.
    fn tail(&self, file: &Path, max: u64) -> Option<String>;
    fn summary(&self, file: &Path, max: u64) -> Option<JournalSummary>;
    fn read(&self, file: &Path) -> Option<String>;
    fn video_files(&self, dir: &Path) -> Vec<domain::VideoFile> {
        self.list(dir)
            .into_iter()
            .filter_map(|path| {
                let id = domain::video_id_of(&path)?;
                let len = self.len(&path);
                Some(domain::VideoFile { path, len, id })
            })
            .collect()
    }
    /// Return unfiltered directory entries; callers enforce filename policy.
    fn list(&self, dir: &Path) -> Vec<PathBuf>;
    /// Size of a regular, writable file, without following links. Pruning never touches links,
    /// junctions, directories or files someone marked read-only.
    fn prunable_len(&self, file: &Path) -> Option<u64>;
    /// Return whether the file was actually removed.
    fn remove(&self, file: &Path) -> bool;
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn sessions_dir(app: &AppHandle) -> Option<PathBuf> {
    let dir = app.path().app_data_dir().ok()?.join("sessions");
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir)
}

fn session_path(app: &AppHandle, id: &str) -> Option<PathBuf> {
    if !valid_session_id(id) {
        return None;
    }
    Some(sessions_dir(app)?.join(domain::session_file_name(id)))
}

/// Cache this per-message decision to avoid configuration I/O in the chat path.
static RECORD_CHAT: AtomicBool = AtomicBool::new(false);

pub fn set_chat_recording(on: bool) {
    RECORD_CHAT.store(on, Ordering::Relaxed);
}

pub fn chat_recording() -> bool {
    RECORD_CHAT.load(Ordering::Relaxed)
}

/// Compare wall time against a monotonic anchor to detect clock adjustments.
static CLOCK: OnceLock<Mutex<Option<(Instant, u64)>>> = OnceLock::new();

fn detect_clock_jump(store: &dyn SessionStore, path: &Path) {
    let cell = CLOCK.get_or_init(|| Mutex::new(None));
    let Ok(mut last) = cell.lock() else { return };
    let now_wall = now_ms();
    let now_mono = Instant::now();
    if let Some((prev_mono, prev_wall)) = *last {
        let drift = domain::clock_drift_ms(
            now_mono.duration_since(prev_mono).as_millis() as i64,
            now_wall as i64 - prev_wall as i64,
        );
        if domain::is_clock_jump(drift) {
            log::warn!("system clock jumped {drift}ms; recording the adjustment");
            store.append(
                path,
                &domain::clock_jump_line(now_ms(), drift),
                MAX_SESSION_BYTES,
            );
        }
    }
    *last = Some((now_mono, now_wall));
}

/// Do not compare across sessions: Windows QPC pauses during sleep, unlike wall time.
fn reset_clock_anchor() {
    if let Some(cell) = CLOCK.get() {
        if let Ok(mut last) = cell.lock() {
            *last = None;
        }
    }
}

pub fn start_session(app: &AppHandle, config: &AppConfig) -> Option<PathBuf> {
    let dir = sessions_dir(app)?;
    let pruned = prune_sessions(&DiskStore, &dir, domain::KEEP);
    // Contributor builds never prune the configured folder (see prune_videos_in). The folder may
    // be slow or remote, so its recordings go off the go-live path.
    let configured = PathBuf::from(&config.settings.record_video_dir);
    if !pruned.is_empty() && !cfg!(corneta_contributor) && !configured.as_os_str().is_empty() {
        std::thread::spawn(move || remove_recordings_of(&DiskStore, &configured, &pruned));
    }
    let id = now_ms();
    let path = dir.join(domain::session_file_name(&id.to_string()));
    DiskStore.create(&path, &meta_of(id, config));
    if config.settings.record_chat {
        DiskStore.prepare_chat(&chat_path(&path));
    }
    if let Some(sent) = &*sent_info() {
        if sent.belongs_to(id) {
            record_stream_info(&path, sent.title.as_deref(), sent.category.as_deref());
        }
    }
    reset_clock_anchor();
    log::info!("report: recording session to {}", path.display());
    Some(path)
}

fn meta_of(id: u64, config: &AppConfig) -> Value {
    let platforms = config
        .targets
        .iter()
        .filter(|t| t.enabled)
        .map(|t| json!({ "id": t.id, "name": t.name, "platformId": t.platform_id }))
        .collect();
    domain::meta_line(id, &config.mode, platforms)
}

/// Repeats the live's first record with the destinations it has now; readers use the last one.
pub fn record_platforms(path: &Path, config: &AppConfig) {
    let id = path.file_stem().and_then(|id| id.to_str()?.parse().ok());
    if let Some(id) = id {
        DiskStore.append(path, &meta_of(id, config), MAX_SESSION_BYTES);
    }
}

pub fn end_session(path: &Path) {
    DiskStore.append(path, &domain::end_line(now_ms()), MAX_SESSION_BYTES);
    DiskStore.close(path);
    // Chat has its own writer and must also drain before process shutdown.
    DiskStore.close(&chat_path(path));
}

/// Saves the live's summary now, so that the next start does not have to read the journal, and
/// tells Reports, which may already be open.
pub fn summarize_later(app: AppHandle, path: PathBuf) {
    std::thread::spawn(move || {
        let Some(dir) = path.parent() else { return };
        if let Err(error) = history::save(dir, &path) {
            log::warn!("report: could not save the live's summary: {error}");
        }
        let _ = app.emit("sessions://changed", ());
    });
}

/// Recover interrupted sessions at startup, before another session can begin.
pub fn recover_incomplete_sessions(app: &AppHandle) {
    app.state::<crate::AppState>().recovery.get_or_init(|| {
        let _guard = crate::replay_commands::mutation_guard();
        let Some(dir) = sessions_dir(app) else { return };
        recover_all(&DiskStore, &dir, now_ms());
    });
}

fn recover_all(store: &dyn SessionStore, dir: &Path, now: u64) {
    for path in store
        .list(dir)
        .into_iter()
        .filter(|p| domain::is_session_file(p))
    {
        if !domain::worth_recovering(store.len(&path)) {
            continue;
        }
        let Some(tail) = store.tail(&path, domain::TAIL_BYTES) else {
            continue;
        };
        let domain::Recovery::Interrupted { was_recording } = domain::recovery_from_tail(&tail)
        else {
            continue;
        };
        if was_recording {
            store.append(
                &path,
                &domain::truncated_rec_end_line(now),
                MAX_SESSION_BYTES,
            );
        }
        store.append(&path, &domain::recovered_end_line(now), MAX_SESSION_BYTES);
    }
}

pub fn record_sample(
    path: &Path,
    snap: &EngineSnapshot,
    chat_by_channel: &HashMap<String, u64>,
    apps: &[crate::resources::ResourceAppSample],
) {
    detect_clock_jump(&DiskStore, path);
    DiskStore.append(
        path,
        &domain::sample_line(now_ms(), snap, chat_by_channel, apps),
        MAX_SESSION_BYTES,
    );
}

pub fn record_viewers(path: &Path, total: u64, items: &[Value]) {
    DiskStore.append(
        path,
        &domain::viewers_line(now_ms(), total, items),
        MAX_SESSION_BYTES,
    );
}

pub fn record_stream_info(path: &Path, title: Option<&str>, category: Option<&str>) {
    DiskStore.append(
        path,
        &domain::stream_info_line(now_ms(), title, category),
        MAX_SESSION_BYTES,
    );
}

/// The title and category last sent to the platforms, and when. A title sent before the live
/// belongs to its report, and some platforms never tell the category back.
static SENT_INFO: Mutex<Option<SentInfo>> = Mutex::new(None);
/// An older one was for another live.
const SENT_INFO_MS: u64 = 12 * 60 * 60 * 1000;

struct SentInfo {
    at: u64,
    title: Option<String>,
    category: Option<String>,
}

impl SentInfo {
    fn belongs_to(&self, live_id: u64) -> bool {
        live_id.saturating_sub(self.at) < SENT_INFO_MS
    }

    /// What was not sent this time is still what the platforms show.
    fn after(previous: Option<Self>, at: u64, title: Option<&str>, category: Option<&str>) -> Self {
        let previous = previous.filter(|previous| previous.belongs_to(at));
        let (last_title, last_category) =
            previous.map_or((None, None), |last| (last.title, last.category));
        Self {
            at,
            title: title.map(str::to_owned).or(last_title),
            category: category.map(str::to_owned).or(last_category),
        }
    }
}

fn sent_info() -> std::sync::MutexGuard<'static, Option<SentInfo>> {
    SENT_INFO.lock().unwrap_or_else(|error| error.into_inner())
}

pub fn stream_info_sent(live: Option<&Path>, title: Option<&str>, category: Option<&str>) {
    if let Some(path) = live {
        record_stream_info(path, title, category);
    }
    let mut sent = sent_info();
    *sent = Some(SentInfo::after(sent.take(), now_ms(), title, category));
}

pub fn record_followers(path: &Path, items: &[Value]) {
    if let Some(line) = domain::followers_line(now_ms(), items) {
        DiskStore.append(path, &line, MAX_SESSION_BYTES);
    }
}

pub fn record_alert(
    path: &Path,
    platform: &str,
    source: &str,
    kind: &str,
    user: &str,
    amount: Option<f64>,
) {
    DiskStore.append(
        path,
        &domain::alert_line(now_ms(), platform, source, kind, user, amount),
        MAX_SESSION_BYTES,
    );
}

pub fn record_marker(path: &Path, label: &str) {
    record_marker_at(path, now_ms(), label);
}

/// Use the replayed instant, not the time the user clicked the marker button.
pub fn record_marker_at(path: &Path, t: u64, label: &str) {
    DiskStore.append(path, &domain::marker_line(t, label), MAX_SESSION_BYTES);
}

pub fn record_recording(
    path: &Path,
    seg: u32,
    started_at: u64,
    file: &str,
    codec: &str,
    estimated: bool,
) {
    DiskStore.append(
        path,
        &domain::recording_line(seg, started_at, file, codec, estimated),
        MAX_SESSION_BYTES,
    );
}

pub fn record_rec_sync(path: &Path, seg: u32, out_ms: u64) {
    DiskStore.append(
        path,
        &domain::rec_sync_line(now_ms(), seg, out_ms),
        MAX_SESSION_BYTES,
    );
}

pub fn record_rec_end(path: &Path, seg: u32, reason: &str) {
    DiskStore.append(
        path,
        &domain::rec_end_line(now_ms(), seg, reason),
        MAX_SESSION_BYTES,
    );
}

pub fn record_rec_finalized(path: &Path, seg: u32, file: &str) {
    DiskStore.append(
        path,
        &domain::rec_finalized_line(seg, file),
        MAX_SESSION_BYTES,
    );
}

pub fn record_offset(path: &Path, offset_ms: i64) {
    DiskStore.append(path, &domain::offset_line(offset_ms), MAX_SESSION_BYTES);
}

#[allow(clippy::too_many_arguments)]
pub fn record_chat_msg(
    session: &Path,
    t: u64,
    platform: &str,
    source: &str,
    author: &str,
    color: Option<&str>,
    text: &str,
    native_id: Option<&str>,
    details: Option<serde_json::Value>,
) {
    let mut line = domain::chat_msg_line(t, platform, source, author, color, text, native_id);
    if let (Some(serde_json::Value::Object(details)), serde_json::Value::Object(line)) =
        (details, &mut line)
    {
        line.extend(details);
    }
    DiskStore.append(&chat_path(session), &line, MAX_CHAT_BYTES);
}

pub fn record_chat_gap(session: &Path, from: u64) {
    DiskStore.append(
        &chat_path(session),
        &domain::chat_gap_line(now_ms(), from),
        MAX_CHAT_BYTES,
    );
}

pub fn record_chat_delete(session: &Path, event: &serde_json::Value) {
    DiskStore.append(
        &chat_path(session),
        &domain::chat_delete_line(now_ms(), event),
        MAX_CHAT_BYTES,
    );
}

pub fn list_sessions(app: &AppHandle, video_dir: Option<&Path>, keep_gb: u64) -> Vec<SessionMeta> {
    let Some(dir) = sessions_dir(app) else {
        return vec![];
    };
    // Share one directory scan across the list, especially for slow external drives.
    let recordings: Vec<domain::VideoFile> = video_dirs(app, video_dir)
        .iter()
        .flat_map(|d| video_files(&DiskStore, d))
        .filter(|f| f.len > 0)
        .collect();
    let recorded: Vec<String> = recordings.iter().map(|f| f.id.clone()).collect();
    let mut sessions = list_in(&DiskStore, &dir, &recorded);
    // Nothing is removed while the history cannot be read.
    let Ok(lives) = history::load(&dir) else {
        return sessions;
    };
    add_late_platforms(&mut sessions, &lives);
    let pinned = history::pinned_in(&lives);
    let past_count = expected_session_prune(&DiskStore, &dir, domain::KEEP, &pinned);
    let budget = keep_gb.saturating_mul(1024 * 1024 * 1024);
    let past_space = if recordings.iter().map(|f| f.len).sum::<u64>() > budget {
        expected_video_prune(
            &DiskStore,
            &dir,
            video_dir,
            keep_gb,
            cfg!(corneta_contributor),
            &past_count,
            &pinned,
        )
    } else {
        HashSet::new()
    };
    for session in &mut sessions {
        session.pinned = pinned.contains(&session.id);
        session.leaving = if past_count.contains(&session.id) {
            Some(domain::Leaving::Count)
        } else if past_space.contains(&session.id) {
            Some(domain::Leaving::Space)
        } else {
            None
        };
    }
    sessions
}

/// The list reads only the start of each journal, before any platform could join the live.
fn add_late_platforms(sessions: &mut [SessionMeta], lives: &[LiveSummary]) {
    let lives: HashMap<&str, &LiveSummary> =
        lives.iter().map(|live| (live.id.as_str(), live)).collect();
    for session in sessions {
        let Some(live) = lives.get(session.id.as_str()) else {
            continue;
        };
        if live.platforms.len() > session.platforms.as_array().map_or(0, Vec::len) {
            session.platforms = json!(live.platforms);
        }
    }
}

/// Every live Corneta remembers, including those whose report is gone.
pub fn list_lives(app: &AppHandle) -> Vec<LiveSummary> {
    let Some(dir) = sessions_dir(app) else {
        return vec![];
    };
    history::list(&dir).unwrap_or_else(|error| {
        log::warn!("report: could not read the history of lives: {error}");
        vec![]
    })
}

/// A pinned live keeps its report and recording until the user deletes them.
pub fn set_pinned(app: &AppHandle, id: &str, pinned: bool) -> Result<(), String> {
    let path = session_path(app, id).ok_or_else(|| Msg::SessionInvalidId.now())?;
    let dir = sessions_dir(app).ok_or_else(|| Msg::SessionDirUnavailable.now())?;
    if pinned && path.is_file() {
        // The pin lives in the summary.
        history::save(&dir, &path)
            .map_err(|e| Msg::SessionPinFailed { e: &e.to_string() }.now())?;
    }
    history::set_pinned(&dir, id, pinned)
        .map_err(|e| Msg::SessionPinFailed { e: &e.to_string() }.now())
}

pub(crate) fn latest_session_ended_at(app: &AppHandle) -> Option<u64> {
    let dir = sessions_dir(app)?;
    let mut files = DiskStore.list(&dir);
    files.retain(|path| domain::is_session_file(path));
    files.sort_unstable();
    files.iter().rev().find_map(|path| {
        let info = DiskStore.summary(path, domain::TAIL_BYTES)?;
        let meta = domain::parse_meta_line(&info.first, info.modified)?;
        Some(
            info.tail
                .as_deref()
                .and_then(|tail| domain::ended_at_from_tail(tail, meta.started_at))
                .or(meta.ended_at)
                .unwrap_or(meta.started_at),
        )
    })
}

fn list_in(store: &dyn SessionStore, dir: &Path, recorded: &[String]) -> Vec<SessionMeta> {
    let recorded: std::collections::HashSet<_> = recorded.iter().collect();
    let mut out: Vec<SessionMeta> = store
        .list(dir)
        .into_iter()
        .filter(|p| domain::is_session_file(p))
        .filter_map(|p| {
            let info = store.summary(&p, domain::TAIL_BYTES)?;
            let mut m = domain::parse_meta_line(&info.first, info.modified)?;
            // Prefer a recorded end: copying files or editing markers changes mtime, not live duration.
            if let Some(ended_at) = info
                .tail
                .as_deref()
                .and_then(|tail| domain::ended_at_from_tail(tail, m.started_at))
            {
                m.ended_at = Some(ended_at);
                m.duration_sec = ended_at.saturating_sub(m.started_at) / 1000;
            }
            m.has_video = recorded.contains(&m.id);
            m.has_chat = store.len(&chat_path(&p)) > 0;
            m.source_revision = info.revision;
            Some(m)
        })
        .collect();
    out.sort_by_key(|item| std::cmp::Reverse(item.started_at));
    out
}

pub fn read_session(app: &AppHandle, id: &str) -> Option<String> {
    let path = session_path(app, id)?;
    if DiskStore.len(&path) > MAX_SESSION_BYTES {
        log::warn!("session rejected: file exceeds {MAX_SESSION_BYTES} bytes");
        return None;
    }
    DiskStore.read(&path)
}

pub fn read_chat(app: &AppHandle, id: &str) -> Option<String> {
    let path = chat_path(&session_path(app, id)?);
    if DiskStore.len(&path) > MAX_CHAT_BYTES {
        return None;
    }
    DiskStore.read(&path)
}

pub fn session_revisions(app: &AppHandle, ids: Vec<String>) -> HashMap<String, String> {
    let Some(dir) = sessions_dir(app) else {
        return HashMap::new();
    };
    revisions_in(&dir, ids)
}

fn revisions_in(dir: &Path, ids: Vec<String>) -> HashMap<String, String> {
    ids.into_iter()
        // Pruning runs before the newest session is created. Extra files use the normal reader.
        .take(domain::KEEP + 1)
        .filter(|id| valid_session_id(id))
        .filter_map(|id| {
            let file = std::fs::File::open(dir.join(domain::session_file_name(&id))).ok()?;
            let meta = file.metadata().ok()?;
            if !meta.is_file() || !(1..=MAX_SESSION_BYTES).contains(&meta.len()) {
                return None;
            }
            Some((id, store::source_revision(&file, &meta)?))
        })
        .collect()
}

/// Binary IPC avoids JSON escaping and caps the read itself against concurrent file growth.
pub fn read_bytes(app: &AppHandle, id: &str, chat: bool) -> Option<Vec<u8>> {
    use std::io::Read;
    let path = session_path(app, id)?;
    let path = if chat { chat_path(&path) } else { path };
    let cap = if chat {
        MAX_CHAT_BYTES
    } else {
        MAX_SESSION_BYTES
    };
    let file = match std::fs::File::open(path) {
        Ok(file) => file,
        Err(error) if chat && error.kind() == std::io::ErrorKind::NotFound => return Some(vec![]),
        Err(_) => return None,
    };
    let len = file.metadata().ok()?.len();
    if len > cap {
        return None;
    }
    let mut bytes = Vec::with_capacity(len as usize);
    file.take(cap + 1).read_to_end(&mut bytes).ok()?;
    (bytes.len() as u64 <= cap).then_some(bytes)
}

pub fn delete_session(app: &AppHandle, id: &str, video_dir: Option<&Path>) -> Result<(), String> {
    let path = session_path(app, id).ok_or_else(|| Msg::SessionInvalidId.now())?;
    delete_recordings(app, id, video_dir)?;
    remove_attachment(&chat_path(&path))?;
    remove_attachment(&path)?;
    let dir = path.parent().unwrap_or(Path::new(""));
    history::remove(dir, id).map_err(|e| Msg::SessionDeleteFailed { e: &e.to_string() }.now())
}

fn remove_attachment(path: &Path) -> Result<(), String> {
    match DiskStore.remove_checked(path) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(Msg::SessionDeleteFailed {
            e: &format!(
                "{} ({e})",
                path.file_name().unwrap_or_default().to_string_lossy()
            ),
        }
        .now()),
    }
}

/// Remove recordings without deleting the report or chat.
pub fn delete_recordings(
    app: &AppHandle,
    id: &str,
    video_dir: Option<&Path>,
) -> Result<(), String> {
    if !valid_session_id(id) {
        return Err(Msg::SessionInvalidId.now());
    }
    let mut failures = Vec::new();
    for dir in video_dirs(app, video_dir) {
        let entries = match std::fs::read_dir(&dir) {
            Ok(entries) => entries,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => continue,
            Err(error) => {
                failures.push(
                    Msg::SessionDeleteFailed {
                        e: &error.to_string(),
                    }
                    .now(),
                );
                continue;
            }
        };
        for entry in entries {
            let path = match entry {
                Ok(entry) => entry.path(),
                Err(error) => {
                    failures.push(
                        Msg::SessionDeleteFailed {
                            e: &error.to_string(),
                        }
                        .now(),
                    );
                    continue;
                }
            };
            if domain::video_id_of(&path).as_deref() != Some(id) {
                continue;
            }
            if let Err(error) = remove_attachment(&path) {
                failures.push(error);
            } else {
                crate::replay_media::revoke_path(&path);
            }
        }
    }
    if !failures.is_empty() {
        return Err(failures.join("\n"));
    }
    Ok(())
}

fn video_dirs(app: &AppHandle, configured: Option<&Path>) -> Vec<PathBuf> {
    let mut out: Vec<PathBuf> = Vec::new();
    if let Some(d) = configured {
        if !d.as_os_str().is_empty() {
            out.push(d.to_path_buf());
        }
    }
    if let Some(d) = sessions_dir(app) {
        if !out.contains(&d) {
            out.push(d);
        }
    }
    out
}

fn video_files(store: &dyn SessionStore, dir: &Path) -> Vec<domain::VideoFile> {
    store.video_files(dir)
}

fn prunable_video_files(store: &dyn SessionStore, dir: &Path) -> Vec<domain::VideoFile> {
    store
        .list(dir)
        .into_iter()
        .filter_map(|path| {
            let id = domain::video_id_of(&path)?;
            let len = store.prunable_len(&path)?;
            Some(domain::VideoFile { path, len, id })
        })
        .collect()
}

fn known_ids(store: &dyn SessionStore, dir: &Path) -> Vec<String> {
    store
        .list(dir)
        .into_iter()
        .filter(|p| domain::is_session_file(p))
        .filter_map(|p| p.file_stem().and_then(|s| s.to_str()).map(str::to_owned))
        .collect()
}

fn session_id(path: &Path) -> &str {
    path.file_stem()
        .and_then(|name| name.to_str())
        .unwrap_or_default()
}

/// Return the IDs whose reports were removed.
fn prune_sessions(store: &dyn SessionStore, dir: &Path, keep: usize) -> Vec<String> {
    let _mutation = crate::replay_commands::mutation_guard();
    let saved = match history::load(dir) {
        Ok(saved) => saved,
        Err(error) => {
            log::warn!("report: keeping every live while its history is unreadable: {error}");
            return vec![];
        }
    };
    let find = |path: &Path| saved.iter().find(|live| live.id == session_id(path));
    prune_sessions_with(
        store,
        dir,
        keep,
        |path| {
            crate::recorder::preparing_session(session_id(path))
                || find(path).is_some_and(|live| live.pinned)
        },
        |path| {
            find(path).is_some()
                || history::save(dir, path)
                    .inspect_err(|e| log::warn!("report: keeping a live without a summary: {e}"))
                    .is_ok()
        },
    )
}

/// `summarized` saves what stays after the report is gone. Without it, the report stays too.
fn prune_sessions_with(
    store: &dyn SessionStore,
    dir: &Path,
    keep: usize,
    protected: impl Fn(&Path) -> bool,
    summarized: impl Fn(&Path) -> bool,
) -> Vec<String> {
    let mut pruned = Vec::new();
    for path in domain::plan_session_prune(&store.list(dir), keep) {
        if protected(&path) || !summarized(&path) {
            continue;
        }
        store.remove(&chat_path(&path));
        if store.remove(&path) {
            pruned.extend(path.file_stem().and_then(|s| s.to_str()).map(str::to_owned));
        }
    }
    // The next video prune collects recordings orphaned in the session directory.
    pruned
}

/// The reports the next start removes.
fn expected_session_prune(
    store: &dyn SessionStore,
    dir: &Path,
    keep: usize,
    pinned: &HashSet<String>,
) -> HashSet<String> {
    domain::plan_session_prune(&store.list(dir), keep)
        .iter()
        .map(|path| session_id(path).to_owned())
        .filter(|id| !pinned.contains(id))
        .collect()
}

/// The lives whose recordings the next start removes to free space.
fn expected_video_prune(
    store: &dyn SessionStore,
    sessions: &Path,
    configured: Option<&Path>,
    keep_gb: u64,
    contributor: bool,
    leaving: &HashSet<String>,
    pinned: &HashSet<String>,
) -> HashSet<String> {
    let mut ids = known_ids(store, sessions);
    ids.retain(|id| !leaving.contains(id));
    video_prune_plan(store, sessions, configured, keep_gb, contributor, &ids)
        .expected(|path| domain::video_id_of(path).is_some_and(|id| pinned.contains(&id)))
        .into_iter()
        .filter_map(domain::video_id_of)
        .collect()
}

/// Orphans are collected only in the session directory. Elsewhere, a report's ID is the only
/// proof of ownership, so its recordings must go while that ID is still known.
fn remove_recordings_of(store: &dyn SessionStore, dir: &Path, ids: &[String]) {
    let owned: Vec<_> = prunable_video_files(store, dir)
        .into_iter()
        .filter(|recording| ids.contains(&recording.id))
        .collect();
    if owned.is_empty() {
        return;
    }
    // List without the lock: the folder may be slow, and recording start prunes under it.
    let _mutation = crate::replay_commands::mutation_guard();
    for recording in owned {
        crate::replay_media::revoke_path(&recording.path);
        store.remove(&recording.path);
    }
}

/// Return bytes still over budget; never broaden deletion beyond recognized recordings.
pub fn prune_videos(app: &AppHandle, configured: Option<&Path>, keep_gb: u64) -> u64 {
    let Some(dir) = sessions_dir(app) else {
        return 0;
    };
    prune_videos_in(
        &DiskStore,
        &dir,
        configured,
        keep_gb,
        cfg!(corneta_contributor),
    )
}

fn prune_videos_in(
    store: &dyn SessionStore,
    sessions: &Path,
    configured: Option<&Path>,
    keep_gb: u64,
    contributor: bool,
) -> u64 {
    let _mutation = crate::replay_commands::mutation_guard();
    let ids = known_ids(store, sessions);
    let plan = video_prune_plan(store, sessions, configured, keep_gb, contributor, &ids);
    // Without the pins, only recordings that lost their report may go.
    let pinned = history::pinned(sessions);
    apply_video_prune_with(store, plan, |path| {
        domain::video_id_of(path).is_some_and(|id| {
            crate::recorder::preparing_session(&id)
                || match &pinned {
                    Ok(pinned) => pinned.contains(&id),
                    Err(_) => ids.contains(&id),
                }
        })
    })
}

fn video_prune_plan(
    store: &dyn SessionStore,
    sessions: &Path,
    configured: Option<&Path>,
    keep_gb: u64,
    contributor: bool,
    ids: &[String],
) -> domain::VideoPrunePlan {
    let mut all = prunable_video_files(store, sessions);
    // Contributor builds may prune only their own session directory, not imported recording folders.
    // This isolation is a build-time decision, not a frontend-controlled flag.
    if !contributor {
        if let Some(dir) = configured.filter(|dir| !dir.as_os_str().is_empty() && *dir != sessions)
        {
            // A chosen folder may hold another installation's recordings (reinstall, imported
            // settings). Without a report here, a matching name does not prove they are ours.
            all.extend(
                prunable_video_files(store, dir)
                    .into_iter()
                    .filter(|file| ids.contains(&file.id)),
            );
        }
    }
    domain::plan_video_prune(all, ids, keep_gb)
}

fn apply_video_prune_with(
    store: &dyn SessionStore,
    plan: domain::VideoPrunePlan,
    protected: impl Fn(&Path) -> bool,
) -> u64 {
    let mut retained_orphans = 0_u64;
    for path in &plan.orphans {
        if protected(path) {
            retained_orphans = retained_orphans.saturating_add(store.len(path));
            continue;
        }
        log::info!("removing orphaned recording: {}", path.display());
        crate::replay_media::revoke_path(path);
        if !store.remove(path) {
            retained_orphans = retained_orphans.saturating_add(store.len(path));
        }
    }
    let mut total = plan.total;
    for (path, len) in plan.candidates {
        if total <= plan.budget {
            break;
        }
        if protected(&path) {
            continue;
        }
        log::info!(
            "pruning recording to satisfy space budget: {}",
            path.display()
        );
        crate::replay_media::revoke_path(&path);
        if store.remove(&path) {
            total = total.saturating_sub(len);
        }
    }
    total
        .saturating_add(retained_orphans)
        .saturating_sub(plan.budget)
}

#[cfg(test)]
mod tests;
