use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};

use serde_json::json;

use super::domain::{self, Recovery, VideoFile};
use super::store::MemStore;
use super::{
    chat_path, parse_video_name, valid_session_id, Part, PruneScope, Removing, SentInfo,
    SessionStore, Stays, SENT_INFO_MS,
};

fn paths(names: &[&str]) -> Vec<PathBuf> {
    names.iter().map(PathBuf::from).collect()
}

fn video(id: &str, seg: &str, len: u64) -> VideoFile {
    VideoFile {
        path: PathBuf::from(format!("/v/{seg}")),
        len,
        id: id.into(),
    }
}

#[test]
fn session_id_accepts_only_timestamp_digits() {
    assert!(valid_session_id("1721400000000"));
    assert!(!valid_session_id("../config"));
    assert!(!valid_session_id("1/2"));
    assert!(!valid_session_id(""));
    assert!(!valid_session_id("123456789012345678901"));
}

#[test]
fn video_name_recognizes_corneta_recordings() {
    assert_eq!(
        parse_video_name("1721400000000.mp4"),
        Some(("1721400000000".into(), 1))
    );
    assert_eq!(
        parse_video_name("1721400000000.p2.mp4"),
        Some(("1721400000000".into(), 2))
    );
}

#[test]
fn video_name_rejects_foreign_files() {
    for foreign in [
        "2024-07-30 21-15-03.mp4",
        "live-twitch.mp4",
        "ferias.mp4",
        "1721400000000.mkv",
        "1721400000000.p.mp4",
        "1721400000000.pX.mp4",
        "../../1721400000000.mp4",
        "casamento-1721400000000.mp4",
        // Digit-only names that are not a Corneta session timestamp.
        "1.mp4",
        "2024.mp4",
        "20240115.mp4",
        "20240115143022.mp4",
        "0721400000000.mp4",
        // Segment spellings that video_path never writes.
        "1721400000000.p0.mp4",
        "1721400000000.p1.mp4",
        "1721400000000.p01.mp4",
        "1721400000000.p+2.mp4",
        "1721400000000.p-2.mp4",
        "1721400000000.p 2.mp4",
        "1721400000000.p99999999999.mp4",
        "1721400000000.MP4",
        "1721400000000.mp4.part",
    ] {
        assert_eq!(parse_video_name(foreign), None, "must not match: {foreign}");
    }
}

#[test]
fn chat_is_stored_alongside_the_session() {
    assert_eq!(
        chat_path(Path::new("/x/1721400000000.ndjson")),
        Path::new("/x/1721400000000.chat.ndjson")
    );
}

#[test]
fn chat_file_is_not_a_session() {
    assert!(domain::is_session_file(Path::new(
        "/s/1721400000000.ndjson"
    )));
    assert!(!domain::is_session_file(Path::new(
        "/s/1721400000000.chat.ndjson"
    )));
    assert!(!domain::is_session_file(Path::new("/s/config.ndjson")));
    assert!(!domain::is_session_file(Path::new("/s/1721400000000.mp4")));
}

fn snapshot(cpu: Option<f64>) -> crate::engine::EngineSnapshot {
    let mut targets = HashMap::new();
    targets.insert(
        "t1".to_string(),
        crate::engine::TargetStatus {
            target_id: "t1".into(),
            name: "Twitch".into(),
            platform_id: "twitch".into(),
            action: "copy".into(),
            reencoded: false,
            own_channel: true,
            vertical_feed: false,
            state: "live".into(),
            bitrate_kbps: 6000,
            fps: 60,
            dropped_frames: 3,
            uptime_sec: 12.0,
            message: None,
            platform: None,
            broadcast: None,
        },
    );
    crate::engine::EngineSnapshot {
        state: "live".into(),
        started_at: Some(1),
        live_ms: None,
        session_id: None,
        ingest_live: true,
        vertical_ingest_live: None,
        operation_id: None,
        error_id: None,
        error_code: None,
        dropped: false,
        targets,
        message: None,
        cpu,
        gpu: None,
        memory_pct: Some(61.5),
        obs: None,
        forced_brb: false,
        brb_since: None,
        brb_ms: None,
        black_screen: false,
        frozen_screen: false,
        silent_audio: false,
        recording: false,
    }
}

#[test]
fn sample_without_chat_omits_the_channel_map() {
    let line = domain::sample_line(100, &snapshot(Some(42.0)), &HashMap::new(), &[]);
    assert_eq!(line["chat"], 0);
    assert!(line.get("chatBy").is_none());
    assert_eq!(line["kind"], "sample");
    assert_eq!(line["t"], 100);
    assert_eq!(line["cpu"], 42.0);
    assert_eq!(line["memoryPct"], 61.5);
    assert_eq!(line["targets"][0]["dropped"], 3);
    assert!(line.get("apps").is_none());
}

#[test]
fn sample_totals_chat_and_preserves_per_channel_counts() {
    let mut by_channel = HashMap::new();
    by_channel.insert("twitch:fulano".to_string(), 7u64);
    by_channel.insert("kick:fulano".to_string(), 5u64);
    let line = domain::sample_line(100, &snapshot(None), &by_channel, &[]);
    assert_eq!(line["chat"], 12);
    assert_eq!(line["chatBy"]["twitch:fulano"], 7);
    assert_eq!(line["chatBy"]["kick:fulano"], 5);
}

#[test]
fn sample_records_only_the_supplied_relevant_apps() {
    let apps = vec![crate::resources::ResourceAppSample {
        app_ref: "meujogo".into(),
        name: "MeuJogo".into(),
        cpu: 12.5,
        memory_mb: 2048.0,
        gpu_3d: Some(94.2),
        gpu_encode: None,
    }];
    let line = domain::sample_line(100, &snapshot(None), &HashMap::new(), &apps);
    assert_eq!(line["apps"][0]["appRef"], "meujogo");
    assert_eq!(line["apps"][0]["name"], "MeuJogo");
    assert_eq!(line["apps"][0]["gpu3d"], 94.2);
    assert!(line["apps"][0].get("gpuEncode").is_none());
}

#[test]
fn followers_without_channels_produce_no_record() {
    assert!(domain::followers_line(1, &[]).is_none());
    let items = vec![json!({ "source": "twitch:fulano", "total": 900 })];
    let line = domain::followers_line(1, &items).expect("a channel must produce a record");
    assert_eq!(line["kind"], "followers");
    assert_eq!(line["items"][0]["total"], 900);
}

#[test]
fn chat_message_omits_absent_color_and_native_id() {
    let minimal = domain::chat_msg_line(5, "twitch", "twitch:f", "zé", None, "oi", None);
    assert_eq!(
        minimal,
        json!({ "t": 5, "p": "twitch", "s": "twitch:f", "a": "zé", "m": "oi" })
    );
    let full = domain::chat_msg_line(
        5,
        "twitch",
        "twitch:f",
        "zé",
        Some("#fff"),
        "oi",
        Some("abc"),
    );
    assert_eq!(full["c"], "#fff");
    assert_eq!(full["i"], "abc");
}

#[test]
fn recovery_recording_end_does_not_invent_a_segment() {
    let line = domain::truncated_rec_end_line(9);
    assert_eq!(line["reason"], "truncated");
    assert!(line.get("seg").is_none());
    assert_eq!(domain::rec_end_line(9, 2, "stopped")["seg"], 2);
}

#[test]
fn a_category_sent_alone_keeps_the_title_already_sent() {
    let first = SentInfo::after(None, 1_000, Some("Ranqueada"), Some("VALORANT"));
    let second = SentInfo::after(Some(first), 2_000, None, Some("Minecraft"));
    assert_eq!(second.at, 2_000);
    assert_eq!(second.title.as_deref(), Some("Ranqueada"));
    assert_eq!(second.category.as_deref(), Some("Minecraft"));

    let next_day = SentInfo::after(Some(second), 2_000 + SENT_INFO_MS, None, Some("Music"));
    assert_eq!(next_day.title, None, "that title was for another live");
    assert!(next_day.belongs_to(next_day.at + SENT_INFO_MS - 1));
    assert!(!next_day.belongs_to(next_day.at + SENT_INFO_MS));
}

#[test]
fn metadata_declares_the_schema_version() {
    let line = domain::meta_line(1721400000000, "multi", vec![json!({ "id": "t1" })]);
    assert_eq!(line["schemaVersion"], 4);
    assert_eq!(line["id"], "1721400000000");
    assert_eq!(line["startedAt"], 1721400000000u64);
    assert_eq!(line["mode"], "multi");
}

#[test]
fn clock_jump_detection_ignores_sampling_delay() {
    assert!(!domain::is_clock_jump(domain::clock_drift_ms(3_500, 3_500)));
    assert!(!domain::is_clock_jump(domain::clock_drift_ms(2_000, 3_900)));
    assert!(domain::is_clock_jump(domain::clock_drift_ms(
        2_000, 3_602_000
    )));
    assert_eq!(domain::clock_drift_ms(2_000, -3_598_000), -3_600_000);
    assert!(domain::is_clock_jump(-3_600_000));
}

#[test]
fn recovery_recognizes_a_completed_session() {
    let raw = "{\"kind\":\"meta\"}\n{\"kind\":\"end\",\"endedAt\":9}\n";
    assert_eq!(domain::recovery_from_tail(raw), Recovery::Complete);
}

#[test]
fn recovery_respects_end_before_post_live_edits() {
    let raw = concat!(
        "{\"kind\":\"end\",\"endedAt\":9000}\n",
        "{\"kind\":\"marker\",\"t\":4000}\n",
        "{\"kind\":\"offset\",\"ms\":250}\n",
        "{\"kind\":\"recFinalized\",\"seg\":1}\n",
    );
    assert_eq!(domain::recovery_from_tail(raw), Recovery::Complete);
}

#[test]
fn tail_prefers_the_earliest_valid_end() {
    let raw = concat!(
        "{\"kind\":\"end\",\"endedAt\":5000}\n",
        "{\"kind\":\"marker\",\"t\":3000}\n",
        "{\"kind\":\"end\",\"endedAt\":2005000,\"recovered\":true}\n",
    );
    assert_eq!(domain::ended_at_from_tail(raw, 1000), Some(5000));
}

#[test]
fn recovery_marks_an_open_recording_as_truncated() {
    let raw = "{\"kind\":\"recording\",\"seg\":1}\n{\"kind\":\"sample\"}\n";
    assert_eq!(
        domain::recovery_from_tail(raw),
        Recovery::Interrupted {
            was_recording: true
        }
    );
}

#[test]
fn recovery_respects_previously_closed_segments() {
    let raw = "{\"kind\":\"recording\",\"seg\":1}\n{\"kind\":\"recEnd\",\"seg\":1}\n{\"kind\":\"sample\"}\n";
    assert_eq!(
        domain::recovery_from_tail(raw),
        Recovery::Interrupted {
            was_recording: false
        }
    );
}

#[test]
fn recovery_ignores_a_partial_first_line() {
    let raw = "kind\":\"sample\",\"cpu\":4\n{\"kind\":\"end\",\"endedAt\":9}\n";
    assert_eq!(domain::recovery_from_tail(raw), Recovery::Complete);

    let partial = "\"seg\":1}\n{\"kind\":\"sample\"}\n";
    assert_eq!(
        domain::recovery_from_tail(partial),
        Recovery::Interrupted {
            was_recording: false
        }
    );
}

#[test]
fn recovery_skips_empty_or_oversized_files() {
    assert!(!domain::worth_recovering(0));
    assert!(domain::worth_recovering(1));
    assert!(domain::worth_recovering(domain::MAX_SESSION_BYTES));
    assert!(!domain::worth_recovering(domain::MAX_SESSION_BYTES + 1));
}

#[test]
fn checked_revisions_match_the_list_and_skip_missing_or_oversized_reports() {
    use super::{list_in, revisions_in, DiskStore};
    use std::fs;

    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("1000.ndjson");
    fs::write(&path, r#"{"kind":"meta","id":"1000","startedAt":1000}"#).unwrap();
    let listed = list_in(&DiskStore, dir.path(), &[]);
    fs::File::create(dir.path().join("2000.ndjson"))
        .unwrap()
        .set_len(domain::MAX_SESSION_BYTES + 1)
        .unwrap();
    let current = || {
        revisions_in(
            dir.path(),
            vec![
                "1000".into(),
                "2000".into(),
                "../config".into(),
                "missing".into(),
            ],
        )
    };
    assert_eq!(
        current(),
        HashMap::from([("1000".into(), listed[0].source_revision.clone())])
    );
    let file = fs::File::options().write(true).open(&path).unwrap();
    file.set_modified(std::time::UNIX_EPOCH + std::time::Duration::from_secs(1_700_000_000))
        .unwrap();
    drop(file);
    assert_ne!(current()["1000"], listed[0].source_revision);
    fs::remove_file(&path).unwrap();
    assert!(current().is_empty());
}

#[test]
fn journal_rewrite_invalidates_history_even_when_length_and_mtime_match() {
    use super::{list_in, revisions_in, DiskStore};
    use std::fs;
    use std::time::{Duration, UNIX_EPOCH};

    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("1000.ndjson");
    let write = |start| {
        let body = format!(r#"{{"kind":"meta","id":"1000","startedAt":{start}}}"#);
        fs::write(&path, body).unwrap();
        let file = fs::File::options().write(true).open(&path).unwrap();
        file.set_modified(UNIX_EPOCH + Duration::from_secs(1_700_000_000))
            .unwrap();
    };
    write(1000);
    let original = &list_in(&DiskStore, dir.path(), &[])[0].source_revision;
    // The filesystem may assign the same change time to writes in the same clock tick.
    std::thread::sleep(Duration::from_millis(32));
    write(1001);
    let current = revisions_in(dir.path(), vec!["1000".into()]);
    assert_ne!(current.get("1000"), Some(original));
    assert_eq!(
        current["1000"],
        list_in(&DiskStore, dir.path(), &[])[0].source_revision
    );
}

#[test]
fn metadata_estimates_duration_from_mtime() {
    let line = r#"{"kind":"meta","id":"1000","startedAt":1000,"mode":"multi","platforms":[]}"#;
    let meta = domain::parse_meta_line(line, Some(61_000)).expect("valid metadata");
    assert_eq!(meta.id, "1000");
    assert_eq!(meta.duration_sec, 60);
    assert_eq!(meta.ended_at, Some(61_000));
    let without_mtime = domain::parse_meta_line(line, None).expect("valid metadata");
    assert_eq!(without_mtime.duration_sec, 0);
    assert_eq!(without_mtime.ended_at, None);
}

#[test]
fn metadata_rejects_non_metadata_records() {
    assert!(domain::parse_meta_line("{\"kind\":\"sample\",\"t\":1}", Some(2)).is_none());
    assert!(domain::parse_meta_line("lixo", Some(2)).is_none());
    assert!(domain::parse_meta_line("", Some(2)).is_none());
    assert!(domain::parse_meta_line("{\"kind\":\"meta\",\"id\":\"1\"}", Some(2)).is_none());
}

#[test]
fn session_pruning_does_not_count_chat_files() {
    let files = paths(&[
        "/s/1000.ndjson",
        "/s/1000.chat.ndjson",
        "/s/2000.ndjson",
        "/s/2000.chat.ndjson",
        "/s/3000.ndjson",
        "/s/3000.chat.ndjson",
    ]);
    assert!(domain::plan_session_prune(&files, 3).is_empty());
}

#[test]
fn session_pruning_removes_the_oldest_sessions() {
    let files = paths(&[
        "/s/3000.ndjson",
        "/s/1000.ndjson",
        "/s/2000.ndjson",
        "/s/4000.ndjson",
    ]);
    assert_eq!(
        domain::plan_session_prune(&files, 2),
        paths(&["/s/1000.ndjson", "/s/2000.ndjson"])
    );
}

const GB: u64 = 1024 * 1024 * 1024;

#[test]
fn retention_preserves_the_report_and_chat_of_a_preparing_recording() {
    let store = MemStore::default();
    let protected = Path::new("/s/1000.ndjson");
    let removed = Path::new("/s/2000.ndjson");
    for path in [protected, removed] {
        store.create(path, &json!({"synthetic": true}));
        store.create(&chat_path(path), &json!({"synthetic": true}));
    }
    let pruned = super::prune_sessions_with(
        &store,
        Path::new("/s"),
        0,
        &Removing::default(),
        |path| path == protected,
        |_| true,
    );
    assert_eq!(pruned, ["2000"]);
    assert!(store.read(protected).is_some());
    assert!(store.read(&chat_path(protected)).is_some());
    assert!(store.read(removed).is_none());
    assert!(store.read(&chat_path(removed)).is_none());
}

#[test]
fn retention_reports_the_budget_still_held_by_a_preparing_recording() {
    let store = MemStore::default();
    let protected = Path::new("/v/1000.mp4");
    let removed = Path::new("/v/2000.mp4");
    for path in [protected, removed] {
        store.create(path, &json!({"synthetic": true}));
    }
    let bytes = store.len(protected);
    let plan = domain::VideoPrunePlan {
        orphans: vec![],
        candidates: vec![(protected.into(), bytes), (removed.into(), bytes)],
        total: 2 * bytes,
        budget: 0,
    };
    assert_eq!(
        super::apply_video_prune_with(&store, plan, |_| false, |path| path == protected),
        bytes
    );
    assert!(store.read(protected).is_some());
    assert!(store.read(removed).is_none());
}

#[test]
fn retention_does_not_remove_a_preparing_orphan() {
    let store = MemStore::default();
    let protected = Path::new("/v/1000.mp4");
    store.create(protected, &json!({"synthetic": true}));
    let bytes = store.len(protected);
    for (pinned, busy) in [(true, false), (false, true)] {
        let plan = domain::VideoPrunePlan {
            orphans: vec![protected.into()],
            candidates: vec![],
            total: 0,
            budget: 0,
        };
        let left = super::apply_video_prune_with(&store, plan, |_| pinned, |_| busy);
        assert_eq!(left, bytes);
        assert!(store.read(protected).is_some());
    }
}

#[test]
fn a_recording_in_use_sends_no_other_in_its_place() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    let store = &super::store::DiskStore;
    let bytes = SYNTHETIC.len() as u64;
    let [oldest, newer] = [OLDER, KEPT].map(|id| {
        let path = workspace.file(&sessions, &format!("{id}.mp4"));
        (path, bytes)
    });
    let prune = |pinned: &[&Path], busy: &[&Path]| {
        let plan = domain::VideoPrunePlan {
            orphans: vec![],
            candidates: vec![oldest.clone(), newer.clone()],
            total: 2 * bytes,
            budget: bytes,
        };
        let is = |which: &[&Path], path: &Path| which.contains(&path);
        super::apply_video_prune_with(store, plan, |path| is(pinned, path), |path| is(busy, path))
    };
    // Reports only announced the oldest one.
    let held = held_by_another_program(&oldest.0);
    assert_eq!(prune(&[], &[]), bytes);
    drop(held);
    assert_eq!(prune(&[], &[&oldest.0]), bytes);
    assert!(intact(&oldest.0) && intact(&newer.0));
    // A pinned one was never going to leave, so the next one was announced.
    assert_eq!(prune(&[&oldest.0], &[]), 0);
    assert!(intact(&oldest.0) && !newer.0.exists());
}

#[test]
fn a_folder_with_two_spellings_counts_once() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    let store = &super::store::DiskStore;
    workspace.journal(KEPT);
    workspace.file(&sessions, &format!("{KEPT}.mp4"));
    let link = workspace.root.join("link");
    assert!(link_dir(&sessions, &link));
    let mut spellings = vec![sessions.clone(), sessions.join("..").join("sessions"), link];
    let shouted = workspace.root.join("SESSIONS");
    if shouted.is_dir() {
        spellings.push(shouted);
    }
    for chosen in &spellings {
        let scope = PruneScope {
            sessions: &sessions,
            configured: Some(chosen),
            contributor: false,
            removing: &Removing::default(),
            deleted: &HashSet::new(),
        };
        let plan = super::video_prune_plan(store, &scope, 0, &[KEPT.to_owned()]);
        assert_eq!(plan.total, SYNTHETIC.len() as u64, "{}", chosen.display());
        assert_eq!(super::video_dirs(&sessions, Some(chosen)).len(), 1);
    }
    let other = workspace.imported();
    assert_eq!(super::video_dirs(&sessions, Some(&other)).len(), 2);
}

/// Session IDs as Corneta writes them: epoch milliseconds.
const KEPT: &str = "1721400000000";
const OLDER: &str = "1721300000000";
const UNKNOWN: &str = "1721200000000";
const SYNTHETIC: &[u8] = b"synthetic-video";

/// A test-owned temporary tree with a session directory, a configured recording folder, and an
/// unrelated folder that links may point into.
struct PruneWorkspace {
    root: PathBuf,
    read_only: std::cell::RefCell<Vec<PathBuf>>,
}

fn prune_all(sessions: &Path) -> Vec<String> {
    let removing = Removing::default();
    let store = &super::store::DiskStore;
    super::prune_sessions_with(store, sessions, 0, &removing, |_| false, |_| true)
}

impl PruneWorkspace {
    fn new() -> Self {
        let root =
            std::env::temp_dir().join(format!("corneta-prune-isolation-{}", uuid::Uuid::new_v4()));
        for dir in ["sessions", "imported", "elsewhere"] {
            std::fs::create_dir_all(root.join(dir)).unwrap();
        }
        Self {
            root,
            read_only: Default::default(),
        }
    }

    fn sessions(&self) -> PathBuf {
        self.root.join("sessions")
    }

    fn imported(&self) -> PathBuf {
        self.root.join("imported")
    }

    fn elsewhere(&self) -> PathBuf {
        self.root.join("elsewhere")
    }

    fn file(&self, dir: &Path, name: &str) -> PathBuf {
        let path = dir.join(name);
        std::fs::write(&path, SYNTHETIC).unwrap();
        path
    }

    fn journal(&self, id: &str) -> PathBuf {
        let path = self.sessions().join(format!("{id}.ndjson"));
        std::fs::write(&path, b"{\"kind\":\"meta\"}\n").unwrap();
        path
    }

    fn read_only_file(&self, dir: &Path, name: &str) -> PathBuf {
        let path = self.file(dir, name);
        let mut permissions = std::fs::metadata(&path).unwrap().permissions();
        permissions.set_readonly(true);
        std::fs::set_permissions(&path, permissions).unwrap();
        self.read_only.borrow_mut().push(path.clone());
        path
    }
}

impl Drop for PruneWorkspace {
    fn drop(&mut self) {
        // Windows refuses to delete read-only files; the root holds only synthetic fixtures.
        for path in self.read_only.borrow().iter() {
            if let Ok(meta) = std::fs::metadata(path) {
                let mut permissions = meta.permissions();
                #[allow(clippy::permissions_set_readonly_false)]
                permissions.set_readonly(false);
                let _ = std::fs::set_permissions(path, permissions);
            }
        }
        let _ = std::fs::remove_dir_all(&self.root);
    }
}

fn intact(path: &Path) -> bool {
    std::fs::read(path).is_ok_and(|bytes| bytes == SYNTHETIC)
}

#[test]
fn contributor_automatic_prune_preserves_imported_videos_and_prunes_only_its_own() {
    check_automatic_prune_scope(true);
}

#[test]
fn official_automatic_prune_removes_only_reported_recordings_from_the_custom_directory() {
    check_automatic_prune_scope(false);
}

fn check_automatic_prune_scope(contributor: bool) {
    let workspace = PruneWorkspace::new();
    let (sessions, imported) = (workspace.sessions(), workspace.imported());
    let own_orphan = workspace.file(&sessions, &format!("{UNKNOWN}.mp4"));
    let own_kept = workspace.file(&sessions, &format!("{KEPT}.mp4"));
    workspace.journal(KEPT);
    workspace.journal(OLDER);
    // Same name pattern, but no report on this installation: a reinstall or imported settings.
    let foreign_video = workspace.file(&imported, &format!("{UNKNOWN}.p2.mp4"));
    let reported_video = workspace.file(&imported, &format!("{OLDER}.mp4"));

    let leftover = super::prune_videos_in(
        &super::store::DiskStore,
        &sessions,
        Some(&imported),
        0,
        contributor,
    );
    assert!(!own_orphan.exists());
    assert!(
        !own_kept.exists(),
        "a zero budget prunes reported recordings"
    );
    assert!(
        intact(&foreign_video),
        "a recording without a report is not ours to delete"
    );
    assert_eq!(intact(&reported_video), contributor);
    assert_eq!(leftover, 0);
}

#[test]
fn prune_never_deletes_foreign_or_lookalike_files() {
    let workspace = PruneWorkspace::new();
    let (sessions, imported) = (workspace.sessions(), workspace.imported());
    workspace.journal(KEPT);
    let lookalikes = [
        "ferias.mp4".to_string(),
        "OBS 2024-07-30 21-15-03.mp4".into(),
        "1.mp4".into(),
        "2024.mp4".into(),
        "20240115143022.mp4".into(),
        "0721400000000.mp4".into(),
        format!("{KEPT}.p01.mp4"),
        format!("{KEPT}.p+2.mp4"),
        format!("{KEPT}.p1.mp4"),
        format!("{KEPT}.p0.mp4"),
        format!("{KEPT}.mp4.part"),
        format!("{KEPT}.MP4"),
        format!("{KEPT}.mkv"),
        format!("{KEPT}.chat.ndjson.bak"),
        "notes.txt".into(),
    ];
    let mut untouchable = Vec::new();
    for dir in [&sessions, &imported] {
        for name in &lookalikes {
            untouchable.push(workspace.file(dir, name));
        }
    }
    untouchable.push(workspace.file(&imported, &format!("{UNKNOWN}.mp4")));
    untouchable.push(workspace.read_only_file(&sessions, &format!("{OLDER}.mp4")));
    untouchable.push(workspace.read_only_file(&imported, &format!("{KEPT}.p3.mp4")));
    let folder = sessions.join(format!("{UNKNOWN}.p2.mp4"));
    std::fs::create_dir(&folder).unwrap();
    std::fs::write(folder.join("inside.mp4"), SYNTHETIC).unwrap();
    let orphan = workspace.file(&sessions, &format!("{UNKNOWN}.mp4"));

    super::prune_videos_in(
        &super::store::DiskStore,
        &sessions,
        Some(&imported),
        0,
        false,
    );
    let pruned = prune_all(&sessions);
    super::remove_recordings_of(&super::store::DiskStore, &imported, &pruned);

    assert!(
        !orphan.exists(),
        "a canonical orphan in the session folder is Corneta's"
    );
    for path in &untouchable {
        assert!(intact(path), "{} must stay", path.display());
    }
    assert!(intact(&folder.join("inside.mp4")));
}

fn link_file(target: &Path, link: &Path) -> bool {
    #[cfg(unix)]
    {
        std::os::unix::fs::symlink(target, link).is_ok()
    }
    // Needs Developer Mode or elevation on Windows; the junction below needs neither.
    #[cfg(windows)]
    {
        std::os::windows::fs::symlink_file(target, link).is_ok()
    }
}

pub(super) fn link_dir(target: &Path, link: &Path) -> bool {
    #[cfg(unix)]
    {
        std::os::unix::fs::symlink(target, link).is_ok()
    }
    #[cfg(windows)]
    {
        std::process::Command::new("cmd")
            .args(["/C", "mklink", "/J"])
            .arg(link)
            .arg(target)
            .output()
            .is_ok_and(|output| output.status.success())
    }
}

#[test]
fn prune_does_not_follow_links_out_of_its_folders() {
    let workspace = PruneWorkspace::new();
    let (sessions, imported, elsewhere) = (
        workspace.sessions(),
        workspace.imported(),
        workspace.elsewhere(),
    );
    workspace.journal(KEPT);
    workspace.journal(OLDER);
    let victim = workspace.file(&elsewhere, "family.mp4");
    let nested = workspace.file(&elsewhere, &format!("{KEPT}.mp4"));
    let mut links = Vec::new();
    for (link, target, is_dir) in [
        (sessions.join(format!("{UNKNOWN}.mp4")), &victim, false),
        (imported.join(format!("{KEPT}.mp4")), &victim, false),
        (sessions.join(format!("{UNKNOWN}.p2.mp4")), &elsewhere, true),
        (imported.join(format!("{OLDER}.mp4")), &elsewhere, true),
    ] {
        let created = if is_dir {
            link_dir(target, &link)
        } else {
            link_file(target, &link)
        };
        if created {
            links.push(link);
        }
    }
    assert!(!links.is_empty(), "the platform could not create any link");

    super::prune_videos_in(
        &super::store::DiskStore,
        &sessions,
        Some(&imported),
        0,
        false,
    );
    let pruned = prune_all(&sessions);
    super::remove_recordings_of(&super::store::DiskStore, &imported, &pruned);

    assert!(intact(&victim));
    assert!(intact(&nested));
    for link in &links {
        assert!(
            std::fs::symlink_metadata(link).is_ok(),
            "{} is not Corneta's and must stay",
            link.display()
        );
    }
}

#[test]
fn session_prune_removes_its_recordings_from_the_configured_folder_and_nothing_else() {
    const PREPARING: &str = "1721350000000";
    let meta = "{\"kind\":\"meta\"}\n";
    let files = [
        (format!("/s/{OLDER}.ndjson"), meta),
        (format!("/s/{OLDER}.chat.ndjson"), "{\"t\":1}\n"),
        (format!("/s/{PREPARING}.ndjson"), meta),
        (format!("/s/{KEPT}.ndjson"), meta),
        (format!("/v/{OLDER}.mp4"), "video"),
        (format!("/v/{OLDER}.p2.mp4"), "video"),
        (format!("/v/{PREPARING}.mp4"), "video"),
        (format!("/v/{UNKNOWN}.mp4"), "video"),
        (format!("/v/{KEPT}.mp4"), "video"),
        ("/v/ferias.mp4".to_string(), "video"),
    ];
    let entries: Vec<(&str, &str)> = files.iter().map(|(p, b)| (p.as_str(), *b)).collect();
    let store = MemStore::with(&entries);
    let protected = PathBuf::from(format!("/s/{PREPARING}.ndjson"));
    let pruned = super::prune_sessions_with(
        &store,
        Path::new("/s"),
        1,
        &Removing::default(),
        |path| path == protected,
        |_| true,
    );
    assert_eq!(pruned, [OLDER]);
    super::remove_recordings_of(&store, Path::new("/v"), &pruned);
    for gone in [
        format!("/s/{OLDER}.ndjson"),
        format!("/s/{OLDER}.chat.ndjson"),
        format!("/v/{OLDER}.mp4"),
        format!("/v/{OLDER}.p2.mp4"),
    ] {
        assert!(!store.exists(&gone), "{gone} belongs to the pruned report");
    }
    for kept in [
        format!("/s/{PREPARING}.ndjson"),
        format!("/v/{PREPARING}.mp4"),
        format!("/v/{UNKNOWN}.mp4"),
        format!("/v/{KEPT}.mp4"),
        "/v/ferias.mp4".to_string(),
    ] {
        assert!(store.exists(&kept), "{kept} must stay");
    }
}

#[test]
fn video_pruning_removes_orphans_even_with_available_space() {
    let plan = domain::plan_video_prune(
        vec![video("1000", "1000.mp4", GB), video("9999", "9999.mp4", GB)],
        &["1000".to_string()],
        50,
    );
    assert_eq!(plan.orphans, paths(&["/v/9999.mp4"]));
    assert!(
        plan.candidates.is_empty(),
        "within budget: no space-based pruning"
    );
    assert_eq!(plan.total, GB, "orphans do not count toward the budget");
}

#[test]
fn video_pruning_considers_oldest_recordings_first() {
    let ids = vec!["1000".to_string(), "2000".to_string(), "3000".to_string()];
    let plan = domain::plan_video_prune(
        vec![
            video("3000", "3000.mp4", 2 * GB),
            video("1000", "1000.mp4", 2 * GB),
            video("2000", "2000.mp4", 2 * GB),
        ],
        &ids,
        5,
    );
    assert_eq!(
        plan.candidates.iter().map(|(p, _)| p).collect::<Vec<_>>(),
        vec![
            Path::new("/v/1000.mp4"),
            Path::new("/v/2000.mp4"),
            Path::new("/v/3000.mp4")
        ]
    );
    assert_eq!(plan.total, 6 * GB);
    assert_eq!(plan.budget, 5 * GB);
}

#[test]
fn video_pruning_handles_zero_and_overflowing_budgets() {
    let zero = domain::plan_video_prune(vec![video("1000", "1000.mp4", 1)], &["1000".into()], 0);
    assert_eq!(zero.budget, 0);
    assert_eq!(zero.candidates.len(), 1);

    let oversized = domain::plan_video_prune(
        vec![video("1000", "1000.mp4", GB)],
        &["1000".into()],
        u64::MAX,
    );
    assert_eq!(oversized.budget, u64::MAX);
    assert!(oversized.candidates.is_empty());
}

#[test]
fn recovery_closes_only_interrupted_sessions() {
    let store = MemStore::with(&[
        (
            "/s/1000.ndjson",
            "{\"kind\":\"meta\"}\n{\"kind\":\"end\",\"endedAt\":5}\n",
        ),
        (
            "/s/2000.ndjson",
            "{\"kind\":\"meta\"}\n{\"kind\":\"sample\",\"t\":7}\n",
        ),
    ]);
    super::recover_all(&store, Path::new("/s"), 99);

    assert_eq!(
        store.lines("/s/1000.ndjson").len(),
        2,
        "a completed session must not gain records"
    );
    let recovered = store.lines("/s/2000.ndjson");
    assert_eq!(recovered.last().unwrap()["kind"], "end");
    assert_eq!(recovered.last().unwrap()["recovered"], true);
    assert_eq!(recovered.last().unwrap()["endedAt"], 99);
    assert!(
        recovered.iter().all(|l| l["kind"] != "recEnd"),
        "no active recording means no truncated-video marker"
    );
}

#[test]
fn recovery_marks_truncated_video_before_closing() {
    let store = MemStore::with(&[(
        "/s/2000.ndjson",
        "{\"kind\":\"recording\",\"seg\":1}\n{\"kind\":\"sample\"}\n",
    )]);
    super::recover_all(&store, Path::new("/s"), 99);

    let lines = store.lines("/s/2000.ndjson");
    assert_eq!(lines[lines.len() - 2]["kind"], "recEnd");
    assert_eq!(lines[lines.len() - 2]["reason"], "truncated");
    assert_eq!(lines[lines.len() - 1]["kind"], "end");
}

#[test]
fn recovery_does_not_modify_chat_files() {
    let store = MemStore::with(&[
        ("/s/2000.ndjson", "{\"kind\":\"meta\"}\n"),
        ("/s/2000.chat.ndjson", "{\"t\":1,\"m\":\"oi\"}\n"),
    ]);
    super::recover_all(&store, Path::new("/s"), 99);

    assert_eq!(
        store.body("/s/2000.chat.ndjson"),
        "{\"t\":1,\"m\":\"oi\"}\n",
        "recovery must leave chat unchanged"
    );
}

#[test]
fn recovery_skips_empty_files() {
    let store = MemStore::with(&[("/s/2000.ndjson", "")]);
    super::recover_all(&store, Path::new("/s"), 99);
    assert_eq!(store.body("/s/2000.ndjson"), "");
}

#[test]
fn session_pruning_removes_chat_siblings() {
    let store = MemStore::with(&[
        ("/s/1000.ndjson", "{\"kind\":\"meta\"}\n"),
        ("/s/1000.chat.ndjson", "{\"t\":1}\n"),
        ("/s/2000.ndjson", "{\"kind\":\"meta\"}\n"),
        ("/s/2000.chat.ndjson", "{\"t\":1}\n"),
    ]);
    let none = Removing::default();
    super::prune_sessions_with(&store, Path::new("/s"), 1, &none, |_| false, |_| true);

    assert!(!store.exists("/s/1000.ndjson"));
    assert!(!store.exists("/s/1000.chat.ndjson"));
    assert!(store.exists("/s/2000.ndjson"));
    assert!(store.exists("/s/2000.chat.ndjson"));
}

#[test]
fn session_list_is_newest_first() {
    let store = MemStore::with(&[
        (
            "/s/1000.ndjson",
            "{\"kind\":\"meta\",\"id\":\"1000\",\"startedAt\":1000,\"mode\":\"multi\",\"platforms\":[]}\n",
        ),
        (
            "/s/3000.ndjson",
            "{\"kind\":\"meta\",\"id\":\"3000\",\"startedAt\":3000,\"mode\":\"single\",\"platforms\":[]}\n",
        ),
        ("/s/3000.chat.ndjson", "{\"t\":1}\n"),
    ]);
    store.set_mtime("/s/1000.ndjson", 2_000);
    store.set_mtime("/s/3000.ndjson", 4_000);

    let list = super::list_in(&store, Path::new("/s"), &["1000".to_string()]);
    assert_eq!(
        list.iter().map(|m| m.id.as_str()).collect::<Vec<_>>(),
        vec!["3000", "1000"]
    );
    assert!(list[0].has_chat, "session 3000 has recorded chat");
    assert!(!list[0].has_video, "session 3000 has no video on disk");
    assert!(!list[1].has_chat);
    assert!(list[1].has_video, "session 1000 has video on disk");
    assert_eq!(list[1].duration_sec, 1);
}

#[test]
fn session_list_prefers_recorded_end_over_copy_mtime() {
    let store = MemStore::with(&[(
        "/s/1000.ndjson",
        concat!(
            "{\"kind\":\"meta\",\"id\":\"1000\",\"startedAt\":1000,\"platforms\":[]}\n",
            "{\"kind\":\"sample\",\"t\":4000}\n",
            "{\"kind\":\"end\",\"endedAt\":5000}\n",
            "{\"kind\":\"marker\",\"t\":3000}\n",
            "{\"kind\":\"end\",\"endedAt\":2005000,\"recovered\":true}\n",
        ),
    )]);
    store.set_mtime("/s/1000.ndjson", 9_999_000);

    let list = super::list_in(&store, Path::new("/s"), &[]);
    assert_eq!(list[0].ended_at, Some(5000));
    assert_eq!(list[0].duration_sec, 4);
}

#[test]
fn memory_store_rejects_new_records_after_reaching_capacity() {
    let store = MemStore::with(&[("/s/2000.ndjson", "")]);
    let filling_record = "x".repeat(100);
    store.append(
        Path::new("/s/2000.ndjson"),
        &json!({ "a": filling_record }),
        50,
    );
    assert!(
        !store.body("/s/2000.ndjson").is_empty(),
        "the initially empty memory store accepts the first record"
    );
    store.append(Path::new("/s/2000.ndjson"), &json!({ "b": 1 }), 50);
    assert_eq!(
        store.lines("/s/2000.ndjson").len(),
        1,
        "after reaching capacity, the next record is discarded"
    );
}

fn finished_live(workspace: &PruneWorkspace, id: &str) {
    // Nor is there anything known of it yet.
    let _ = std::fs::remove_file(workspace.sessions().join("history.ndjson"));
    let start: u64 = id.parse().unwrap();
    let journal: String = [
        domain::meta_line(start, "per-platform", vec![]),
        domain::viewers_line(start + 1_000, 7, &[]),
        domain::end_line(start + 60_000),
    ]
    .iter()
    .map(|line| format!("{line}\n"))
    .collect();
    std::fs::write(workspace.journal(id), journal).unwrap();
    let chat = chat_path(&workspace.sessions().join(format!("{id}.ndjson")));
    std::fs::write(chat, "{\"t\":1,\"m\":\"oi\"}\n").unwrap();
}

#[test]
fn retention_removes_what_was_announced_and_never_a_pinned_live() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    let store = &super::store::DiskStore;
    let mut videos = Vec::new();
    for id in [UNKNOWN, OLDER, KEPT] {
        finished_live(&workspace, id);
        videos.push(workspace.file(&sessions, &format!("{id}.mp4")));
    }
    super::history::save(&sessions, &sessions.join(format!("{UNKNOWN}.ndjson"))).unwrap();
    super::history::set_pinned(&sessions, UNKNOWN, true).unwrap();
    let pinned = super::history::pinned_in(&super::history::load(&sessions).unwrap());

    let removing = Removing::default();
    let by_count = super::expected_session_prune(store, &sessions, 1, &pinned, &removing);
    assert_eq!(by_count, HashSet::from([OLDER.to_string()]));
    let scope = PruneScope {
        sessions: &sessions,
        configured: None,
        contributor: false,
        removing: &removing,
        deleted: &HashSet::new(),
    };
    let by_space = super::expected_video_prune(store, &scope, 0, &by_count, &pinned);
    assert_eq!(by_space, HashSet::from([KEPT.to_string()]));

    assert_eq!(super::prune_sessions(store, &sessions, 1), [OLDER]);
    let over_budget = super::prune_videos_in(store, &sessions, None, 0, false);
    assert!(
        intact(&videos[0]),
        "a pinned recording ignores the space limit"
    );
    assert!(!videos[1].exists() && !videos[2].exists());
    assert_eq!(over_budget, SYNTHETIC.len() as u64);
    assert!(sessions.join(format!("{UNKNOWN}.chat.ndjson")).is_file());
    assert!(!sessions.join(format!("{OLDER}.chat.ndjson")).exists());
    let lives = super::history::list(&sessions).unwrap();
    assert_eq!(
        lives
            .iter()
            .map(|live| live.id.as_str())
            .collect::<Vec<_>>(),
        [KEPT, OLDER, UNKNOWN],
        "the removed report leaves its summary behind"
    );
}

fn aside(sessions: &Path, id: &str, part: Part) {
    super::set_aside_in(sessions, id, part, sessions).unwrap();
}

fn listed(sessions: &Path) -> Vec<(String, bool)> {
    listed_with(sessions, None)
}

fn listed_with(sessions: &Path, video_dir: Option<&Path>) -> Vec<(String, bool)> {
    super::reports_in(sessions, video_dir, u64::MAX)
        .into_iter()
        .map(|live| (live.id, live.has_video))
        .collect()
}

#[test]
fn a_deleted_live_comes_back_whole_until_its_files_leave_the_disk() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    for id in [OLDER, KEPT] {
        finished_live(&workspace, id);
        workspace.file(&sessions, &format!("{id}.mp4"));
    }
    let whole = [(KEPT.to_owned(), true), (OLDER.to_owned(), true)];
    assert_eq!(listed(&sessions), whole);
    let files = |id: &str| {
        [".ndjson", ".chat.ndjson", ".mp4"].map(|end| sessions.join(format!("{id}{end}")).exists())
    };

    aside(&sessions, OLDER, Part::Live);
    aside(&sessions, KEPT, Part::Recording);
    assert_eq!(listed(&sessions), [(KEPT.to_owned(), false)]);
    let lives = super::lives_in(&sessions);
    assert_eq!(
        lives.iter().map(|live| &live.id).collect::<Vec<_>>(),
        [KEPT]
    );
    assert_eq!((files(OLDER), files(KEPT)), ([true; 3], [true; 3]));
    let plays = |id: &str| {
        let recording = workspace.imported().join(format!("{id}.p2.mp4"));
        !super::recording_deleted_in(&sessions, &recording).unwrap()
    };
    assert_eq!(
        (plays(OLDER), plays(KEPT), plays(UNKNOWN)),
        (false, false, true)
    );

    super::removing::bring_back(&sessions, OLDER, Part::Live).unwrap();
    super::removing::bring_back(&sessions, KEPT, Part::Recording).unwrap();
    assert_eq!(listed(&sessions), whole);
    assert!(plays(OLDER) && plays(KEPT));
    assert_eq!(super::lives_in(&sessions).len(), 2);
    assert!(!sessions.join("removing.json").exists());
}

#[test]
fn the_next_start_finishes_what_was_being_deleted_and_nothing_else() {
    let workspace = PruneWorkspace::new();
    let (sessions, imported) = (workspace.sessions(), workspace.imported());
    for id in [UNKNOWN, OLDER, KEPT] {
        finished_live(&workspace, id);
        workspace.file(&imported, &format!("{id}.mp4"));
    }
    let aside = |id: &str, part| {
        super::set_aside_in(&sessions, id, part, &imported).unwrap();
    };
    aside(OLDER, Part::Live);
    aside(KEPT, Part::Recording);
    let left = super::removing::load(&sessions);
    // The streamer can delete another one while the start is still at it.
    aside(UNKNOWN, Part::Live);

    super::delete_left_in(&sessions, left);

    let journal = |id: &str| sessions.join(format!("{id}.ndjson")).exists();
    let video = |id: &str| imported.join(format!("{id}.mp4")).exists();
    assert_eq!((journal(OLDER), video(OLDER)), (false, false));
    assert_eq!((journal(KEPT), video(KEPT)), (true, false));
    assert_eq!((journal(UNKNOWN), video(UNKNOWN)), (true, true));
    let removing = super::removing::load(&sessions);
    assert!(removing.live(UNKNOWN) && !removing.live(OLDER) && !removing.recording(KEPT));
}

#[test]
fn only_the_files_that_were_there_when_it_was_deleted_leave_the_disk() {
    let workspace = PruneWorkspace::new();
    let (sessions, first, second) = (
        workspace.sessions(),
        workspace.imported(),
        workspace.elsewhere(),
    );
    finished_live(&workspace, KEPT);
    let recorded = [
        workspace.file(&first, &format!("{KEPT}.mp4")),
        workspace.file(&first, &format!("{KEPT}.p2.mp4")),
    ];
    super::set_aside_in(&sessions, KEPT, Part::Recording, &first).unwrap();
    // Another folder is chosen before the way back is over, and it has a file with the same name.
    let namesake = workspace.file(&second, &format!("{KEPT}.mp4"));

    super::delete_left_in(&sessions, super::removing::load(&sessions));

    assert!(recorded.iter().all(|file| !file.exists()));
    assert!(intact(&namesake));
    assert_eq!(super::removing::load(&sessions), Removing::default());
}

#[test]
fn what_came_back_is_never_deleted_by_an_older_request() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    finished_live(&workspace, KEPT);
    let recording = workspace.file(&sessions, &format!("{KEPT}.mp4"));
    for part in [Part::Live, Part::Recording] {
        aside(&sessions, KEPT, part);
        super::removing::bring_back(&sessions, KEPT, part).unwrap();
        super::delete_aside_in(&sessions, KEPT, part).unwrap();
        assert!(intact(&recording));
        assert_eq!(listed(&sessions), [(KEPT.to_owned(), true)]);
    }
}

#[test]
fn the_start_leaves_alone_what_was_deleted_after_it() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    finished_live(&workspace, KEPT);
    let path = workspace.file(&sessions, &format!("{KEPT}.mp4"));
    for part in [Part::Live, Part::Recording] {
        for now in [SYNTHETIC, b"another take"] {
            aside(&sessions, KEPT, part);
            let left = super::removing::load(&sessions);
            super::removing::bring_back(&sessions, KEPT, part).unwrap();
            std::fs::write(&path, now).unwrap();
            aside(&sessions, KEPT, part);
            super::delete_left_in(&sessions, left);
            assert!(path.exists(), "it can still come back");

            super::removing::bring_back(&sessions, KEPT, part).unwrap();
            assert_eq!(listed(&sessions), [(KEPT.to_owned(), true)]);
            std::fs::write(&path, SYNTHETIC).unwrap();
        }
    }
}

#[test]
fn nothing_is_deleted_twice() {
    let workspace = PruneWorkspace::new();
    let (sessions, home, chosen) = (
        workspace.sessions(),
        workspace.imported(),
        workspace.elsewhere(),
    );
    finished_live(&workspace, KEPT);
    let recorded = workspace.file(&home, &format!("{KEPT}.mp4"));
    recorded_in(&sessions, KEPT, &[&recorded]);
    super::history::save(&sessions, &sessions.join(format!("{KEPT}.ndjson"))).unwrap();
    let again = |part| super::set_aside_in(&sessions, KEPT, part, &chosen);
    let refused = Err(crate::i18n::Msg::SessionAlreadyDeleted.now());

    again(Part::Recording).unwrap();
    assert_eq!(again(Part::Recording), refused);
    // Its file is gone, but the history could not say so.
    let held = held_by_another_program(&sessions.join("history.ndjson"));
    super::delete_aside_in(&sessions, KEPT, Part::Recording).unwrap();
    drop(held);
    assert_eq!(again(Part::Recording), refused);
    super::delete_left_in(&sessions, super::removing::load(&sessions));
    assert_eq!(super::removing::load(&sessions), Removing::default());
    assert_eq!(again(Part::Recording), refused);

    let edited = workspace.file(&chosen, &format!("{KEPT}.mp4"));
    again(Part::Live).unwrap();
    assert_eq!(again(Part::Live), refused);
    assert_eq!(again(Part::Recording), refused);
    super::delete_aside_in(&sessions, KEPT, Part::Live).unwrap();
    // Its row can still be on the screen, and all there is with its name now is another video.
    for part in [Part::Live, Part::Recording] {
        assert_eq!(again(part), refused);
    }
    assert!(listed(&sessions).is_empty() && intact(&edited));
}

#[test]
fn a_live_and_its_recording_leave_together_or_stay_together() {
    let workspace = PruneWorkspace::new();
    let (sessions, home) = (workspace.sessions(), workspace.imported());
    let journal = sessions.join(format!("{KEPT}.ndjson"));
    let recorded = home.join(format!("{KEPT}.mp4"));
    let files = [chat_path(&journal), journal, recorded];
    let list = sessions.join("removing.json");
    let (recording, live) = (Part::Recording, Part::Live);
    let (video, all) = (&files[2], [true; 3]);
    for (in_use, lets_go) in [
        (None, false),
        (Some(&list), false),
        (Some(video), false),
        (Some(video), true),
        (Some(&files[1]), false),
        (Some(&files[1]), true),
        (Some(&files[0]), false),
        (Some(&files[0]), true),
    ] {
        for order in [[recording, live], [live, recording]] {
            finished_live(&workspace, KEPT);
            workspace.file(&home, &format!("{KEPT}.mp4"));
            recorded_in(&sessions, KEPT, &[video]);
            for part in [recording, live] {
                super::set_aside_in(&sessions, KEPT, part, &home).unwrap();
            }
            let mut held = in_use.map(|file| closed_by_another_program(file));
            let first = super::delete_aside_in(&sessions, KEPT, order[0]);
            if lets_go {
                held = None;
            }
            let second = super::delete_aside_in(&sessions, KEPT, order[1]);
            drop(held);

            let there = files.each_ref().map(|file| file.exists());
            let leave = in_use.is_none() || (lets_go && order[1] == live);
            assert_eq!(there, all.map(|_| !leave), "{in_use:?} {lets_go} {order:?}");
            // One answer for both, and it is what became of them.
            assert_eq!(first.is_err() || second.is_err(), !leave);
            assert_eq!(super::removing::load(&sessions), Removing::default());
            let shown = listed_with(&sessions, Some(&home));
            assert_eq!(shown, vec![(KEPT.to_owned(), true); usize::from(!leave)]);
        }
    }
}

#[test]
fn a_live_that_stays_does_not_bring_back_a_recording_that_left() {
    // Whether the history could be told that it left, and whether the live stays because of the video
    // that took its place.
    for (told, replacement_in_use) in [(true, false), (false, false), (false, true)] {
        let workspace = PruneWorkspace::new();
        let (sessions, home, drive) = (
            workspace.sessions(),
            workspace.imported(),
            workspace.elsewhere(),
        );
        let unplugged = drive.with_extension("unplugged");
        finished_live(&workspace, KEPT);
        let [here, there] = [(&home, ".mp4"), (&drive, ".p2.mp4")]
            .map(|(folder, end)| workspace.file(folder, &format!("{KEPT}{end}")));
        recorded_in(&sessions, KEPT, &[&here, &there]);
        let journal = sessions.join(format!("{KEPT}.ndjson"));
        super::history::save(&sessions, &journal).unwrap();
        super::set_aside_in(&sessions, KEPT, Part::Recording, &home).unwrap();
        std::fs::rename(&drive, &unplugged).unwrap();
        let held = (!told).then(|| held_by_another_program(&sessions.join("history.ndjson")));
        super::delete_aside_in(&sessions, KEPT, Part::Recording).unwrap();
        drop(held);
        assert!(!here.exists());
        std::fs::write(&here, "another video").unwrap();

        super::set_aside_in(&sessions, KEPT, Part::Live, &home).unwrap();
        let in_use = if replacement_in_use { &here } else { &journal };
        let closed = closed_by_another_program(in_use);
        assert!(super::delete_aside_in(&sessions, KEPT, Part::Live).is_err());
        drop(closed);
        // Nor does what is left of an attempt while the list was held, even if it cannot be cleared.
        let note = sessions.join(format!("{KEPT}.recording.back"));
        std::fs::create_dir(&note).unwrap();
        finished_live(&workspace, OLDER);
        aside(&sessions, OLDER, Part::Live);
        super::delete_aside_in(&sessions, OLDER, Part::Live).unwrap();

        std::fs::rename(&unplugged, &drive).unwrap();
        for _ in 0..2 {
            assert_eq!(
                listed_with(&sessions, Some(&home)),
                [(KEPT.to_owned(), false)]
            );
            super::delete_left_in(&sessions, super::removing::load(&sessions));
        }
        assert!(!there.exists());
        assert_eq!(std::fs::read(&here).unwrap(), b"another video");
        assert_eq!(super::removing::load(&sessions), Removing::default());
    }
}

#[test]
fn a_recording_stays_when_the_list_cannot_say_that_it_leaves() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    finished_live(&workspace, KEPT);
    let recorded = workspace.file(&sessions, &format!("{KEPT}.mp4"));
    aside(&sessions, KEPT, Part::Recording);
    let held = held_by_another_program(&sessions.join("removing.json"));
    assert!(super::delete_aside_in(&sessions, KEPT, Part::Recording).is_err());
    drop(held);
    assert_eq!(listed(&sessions), [(KEPT.to_owned(), true)]);
    super::delete_left_in(&sessions, super::removing::load(&sessions));
    assert!(intact(&recorded));
}

#[test]
fn the_start_does_not_split_a_live_from_its_recording() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    finished_live(&workspace, KEPT);
    let recorded = workspace.file(&sessions, &format!("{KEPT}.mp4"));
    aside(&sessions, KEPT, Part::Recording);
    aside(&sessions, KEPT, Part::Live);
    let held = held_by_another_program(&sessions.join(format!("{KEPT}.ndjson")));
    super::delete_left_in(&sessions, super::removing::load(&sessions));
    drop(held);
    assert!(intact(&recorded) && listed(&sessions).is_empty());
    super::delete_left_in(&sessions, super::removing::load(&sessions));
    assert!(!recorded.exists());
    assert_eq!(super::removing::load(&sessions), Removing::default());
}

#[test]
fn no_other_video_plays_as_a_deleted_recording() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    finished_live(&workspace, KEPT);
    let path = workspace.file(&sessions, &format!("{KEPT}.mp4"));
    let deleted = || super::recording_deleted_in(&sessions, &path).unwrap();
    aside(&sessions, KEPT, Part::Recording);
    assert!(deleted());
    super::removing::bring_back(&sessions, KEPT, Part::Recording).unwrap();
    assert!(!deleted());
    aside(&sessions, KEPT, Part::Recording);
    super::delete_aside_in(&sessions, KEPT, Part::Recording).unwrap();
    // Copied there later, with the name that the report still tells.
    std::fs::write(&path, "another video").unwrap();
    assert!(deleted());
    for other in [&format!("{OLDER}.mp4"), "family.mp4"] {
        let other = super::recording_deleted_in(&sessions, &sessions.join(other));
        assert!(!other.unwrap());
    }

    finished_live(&workspace, OLDER);
    aside(&sessions, OLDER, Part::Live);
    super::history::save(&sessions, &sessions.join(format!("{KEPT}.ndjson"))).unwrap();
    for name in ["removing.json", "history.ndjson"] {
        let closed = closed_by_another_program(&sessions.join(name));
        let deleted = super::recording_deleted_in(&sessions, &path);
        drop(closed);
        assert!(deleted.is_err(), "without {name}, nothing can tell");
    }
}

#[test]
fn a_folder_that_leads_somewhere_else_takes_no_other_video_with_it() {
    let workspace = PruneWorkspace::new();
    let (home, elsewhere) = (workspace.imported(), workspace.elsewhere());
    let name = format!("{KEPT}.mp4");
    let recorded = workspace.file(&home, &name);
    let other = elsewhere.join(&name);
    std::fs::write(&other, "another video").unwrap();
    let alias = workspace.root.join("alias");
    let lead_to = |folder: &Path| {
        let removed = if cfg!(windows) {
            std::fs::remove_dir(&alias)
        } else {
            std::fs::remove_file(&alias)
        };
        assert!(removed.is_ok() || !alias.exists());
        assert!(link_dir(folder, &alias));
    };
    lead_to(&home);
    let recording = super::Recording::at(&alias.join(&name)).unwrap();
    let hold = || super::Held::recording(&recording).unwrap();

    lead_to(&elsewhere);
    assert!(hold().is_none());
    lead_to(&home);
    let held = hold().unwrap();
    lead_to(&elsewhere);
    super::leaving::delete_all(vec![held], || Ok(())).unwrap();
    // Only Windows can hold a file. The others look again, and find another one there.
    assert_eq!(recorded.exists(), cfg!(not(windows)));
    assert_eq!(std::fs::read(&other).unwrap(), b"another video");
}

#[test]
fn a_recording_on_a_drive_that_is_not_there_waits_for_it() {
    let workspace = PruneWorkspace::new();
    let (sessions, drive) = (workspace.sessions(), workspace.imported());
    let unplugged = drive.with_extension("unplugged");
    for id in [OLDER, KEPT] {
        finished_live(&workspace, id);
        workspace.file(&drive, &format!("{id}.mp4"));
    }
    super::set_aside_in(&sessions, OLDER, Part::Live, &drive).unwrap();
    super::set_aside_in(&sessions, KEPT, Part::Recording, &drive).unwrap();
    std::fs::rename(&drive, &unplugged).unwrap();
    super::delete_left_in(&sessions, super::removing::load(&sessions));
    // The report does not need the drive to leave.
    assert!(!sessions.join(format!("{OLDER}.ndjson")).exists());

    std::fs::rename(&unplugged, &drive).unwrap();
    assert_eq!(
        listed_with(&sessions, Some(&drive)),
        [(KEPT.to_owned(), false)]
    );
    super::delete_left_in(&sessions, super::removing::load(&sessions));
    for id in [OLDER, KEPT] {
        assert!(!drive.join(format!("{id}.mp4")).exists());
    }
    assert_eq!(super::removing::load(&sessions), Removing::default());
}

#[test]
fn a_file_that_took_the_place_of_a_deleted_recording_stays() {
    let workspace = PruneWorkspace::new();
    let (sessions, drive) = (workspace.sessions(), workspace.imported());
    let path = drive.join(format!("{KEPT}.mp4"));
    // As long as the one before, and as old.
    let as_long = b"SYNTHETIC-VIDEO";
    assert_eq!(as_long.len(), SYNTHETIC.len());
    for other in [b"another video".as_slice(), as_long] {
        finished_live(&workspace, KEPT);
        workspace.file(&drive, &format!("{KEPT}.mp4"));
        let written = std::fs::metadata(&path).unwrap().modified().unwrap();
        super::set_aside_in(&sessions, KEPT, Part::Recording, &drive).unwrap();
        let unplugged = drive.with_extension("unplugged");
        std::fs::rename(&drive, &unplugged).unwrap();
        super::delete_left_in(&sessions, super::removing::load(&sessions));
        assert!(super::removing::load(&sessions).recording(KEPT));

        std::fs::rename(&unplugged, &drive).unwrap();
        std::fs::write(&path, other).unwrap();
        dated(&path, written);
        super::delete_left_in(&sessions, super::removing::load(&sessions));
        assert!(path.exists());
        assert_eq!(super::removing::load(&sessions), Removing::default());
        assert_eq!(
            listed_with(&sessions, Some(&drive)),
            [(KEPT.to_owned(), false)]
        );
    }
}

fn dated(path: &Path, date: std::time::SystemTime) {
    let file = std::fs::File::options().write(true).open(path).unwrap();
    file.set_modified(date).unwrap();
}

#[test]
fn a_deleted_recording_is_known_by_what_it_has_inside() {
    let workspace = PruneWorkspace::new();
    let (sessions, drive) = (workspace.sessions(), workspace.imported());
    let changes: [fn(&Path); 3] = [
        // The recorder closed it after the click.
        |path| {
            let mut file = std::fs::File::options().append(true).open(path).unwrap();
            std::io::Write::write_all(&mut file, SYNTHETIC).unwrap();
        },
        // Some drives round the date, and others move it with the time zone.
        |path| dated(path, std::time::UNIX_EPOCH),
        // The same video, back from a backup.
        |path| {
            let bytes = std::fs::read(path).unwrap();
            std::fs::remove_file(path).unwrap();
            std::fs::write(path, bytes).unwrap();
        },
    ];
    for length in [SYNTHETIC.len(), 700_000] {
        for change in changes {
            finished_live(&workspace, KEPT);
            let path = drive.join(format!("{KEPT}.mp4"));
            let bytes: Vec<u8> = SYNTHETIC.iter().copied().cycle().take(length).collect();
            std::fs::write(&path, bytes).unwrap();
            super::set_aside_in(&sessions, KEPT, Part::Live, &drive).unwrap();
            change(&path);
            super::delete_aside_in(&sessions, KEPT, Part::Live).unwrap();
            assert!(!path.exists());
        }
    }
    // An empty one has nothing inside, so what it has later could be anything.
    for later in [b"".as_slice(), SYNTHETIC] {
        finished_live(&workspace, KEPT);
        let path = drive.join(format!("{KEPT}.mp4"));
        std::fs::write(&path, b"").unwrap();
        super::set_aside_in(&sessions, KEPT, Part::Live, &drive).unwrap();
        std::fs::write(&path, later).unwrap();
        super::delete_aside_in(&sessions, KEPT, Part::Live).unwrap();
        assert_eq!(path.exists(), !later.is_empty());
    }
}

#[test]
fn a_recording_that_cannot_be_read_is_not_a_missing_one() {
    let workspace = PruneWorkspace::new();
    let (sessions, drive) = (workspace.sessions(), workspace.imported());
    // Reading a folder as a file fails in every system, and so does a file that another program holds.
    let path = drive.join(format!("{KEPT}.mp4"));
    std::fs::create_dir(&path).unwrap();
    workspace.file(&path, "inside.txt");
    finished_live(&workspace, KEPT);
    recorded_in(&sessions, KEPT, &[&path]);
    for part in [Part::Live, Part::Recording] {
        assert!(super::set_aside_in(&sessions, KEPT, part, &workspace.elsewhere()).is_err());
    }
    assert_eq!(super::removing::load(&sessions), Removing::default());
    assert_eq!(listed(&sessions).len(), 1);
}

/// Adds to a live the parts it recorded, in the order of their files.
fn recorded_in(sessions: &Path, id: &str, files: &[&Path]) {
    let journal = sessions.join(format!("{id}.ndjson"));
    let mut text = std::fs::read_to_string(&journal).unwrap();
    for (at, file) in files.iter().enumerate() {
        let path = file.to_string_lossy();
        let line = domain::recording_line(at as u32 + 1, 1, &path, "h264", false);
        text += &format!("{line}\n");
    }
    std::fs::write(journal, text).unwrap();
}

#[test]
fn what_leaves_the_disk_is_what_the_live_recorded() {
    let workspace = PruneWorkspace::new();
    let (sessions, home, chosen) = (
        workspace.sessions(),
        workspace.imported(),
        workspace.elsewhere(),
    );
    let (name, second) = (format!("{KEPT}.mp4"), format!("{KEPT}.p2.mp4"));
    for part in [Part::Live, Part::Recording] {
        let delete = |told: &[&Path]| {
            finished_live(&workspace, KEPT);
            recorded_in(&sessions, KEPT, told);
            let stays = super::set_aside_in(&sessions, KEPT, part, &chosen).unwrap();
            super::delete_aside_in(&sessions, KEPT, part).unwrap();
            stays
        };
        // The folder chosen since then has a copy of it, or an edited version with its name.
        for other in [SYNTHETIC, b"edited".as_slice()] {
            let recorded = workspace.file(&home, &name);
            let kept = chosen.join(&name);
            std::fs::write(&kept, other).unwrap();
            assert_eq!(delete(&[&recorded]), [Stays::Namesake(chosen.clone())]);
            assert!(!recorded.exists() && kept.exists());
        }

        // It was moved there.
        let moved = workspace.file(&chosen, &name);
        assert_eq!(delete(&[&home.join(&name)]), []);
        assert!(!moved.exists());

        // It may have been moved there, or still be on a drive that is not connected.
        let recorded = workspace.file(&home, &name);
        let here = workspace.file(&chosen, &name);
        let unplugged = home.with_extension("unplugged");
        std::fs::rename(&home, &unplugged).unwrap();
        assert_eq!(delete(&[&recorded]), [Stays::Away(home.clone())]);
        std::fs::rename(&unplugged, &home).unwrap();
        assert!(!here.exists() && intact(&recorded));

        // What the first folder has with the name of the second part is not of this live.
        let other = workspace.file(&home, &second);
        for told in [
            vec![home.join(&name)],
            vec![home.join(&name), chosen.join(&second)],
        ] {
            for path in &told {
                std::fs::write(path, SYNTHETIC).unwrap();
            }
            let paths: Vec<&Path> = told.iter().map(PathBuf::as_path).collect();
            assert_eq!(delete(&paths), []);
            assert!(!told.iter().any(|path| path.exists()) && intact(&other));
        }

        // The journal lost a part, and the folder has two spellings.
        let parts = [&name, &second].map(|name| workspace.file(&chosen, name));
        let spelled = chosen.join("..").join("elsewhere").join(&name);
        assert_eq!(delete(&[&spelled]), []);
        assert!(!parts.iter().any(|part| part.exists()));
    }
}

/// Each folder where a part can be, with every way of having other videos with its name around.
#[test]
fn a_part_never_takes_a_video_of_somebody_else_with_it() {
    let workspace = PruneWorkspace::new();
    let store = &super::store::DiskStore;
    let (home, own, chosen) = (
        workspace.imported(),
        workspace.sessions(),
        workspace.elsewhere(),
    );
    let unplugged = home.with_extension("unplugged");
    let first = chosen.join(format!("{KEPT}.mp4"));
    let files = [&home, &own, &chosen].map(|dir| dir.join(format!("{KEPT}.p2.mp4")));
    let here = || files.clone().map(|file| file.exists());

    let run = |told: Option<usize>,
               there: [bool; 3],
               connected: bool,
               part: Part,
               stuck: bool,
               retention: bool| {
        let case = format!("{told:?} {there:?} {connected} {part:?} {stuck} {retention}");
        finished_live(&workspace, KEPT);
        let mut recorded = vec![first.as_path()];
        recorded.extend(told.map(|place| files[place].as_path()));
        recorded_in(&own, KEPT, &recorded);
        super::history::save(&own, &own.join(format!("{KEPT}.ndjson"))).unwrap();
        std::fs::write(&first, SYNTHETIC).unwrap();
        for (file, there) in files.iter().zip(there) {
            let _ = std::fs::remove_file(file);
            if there {
                std::fs::write(file, SYNTHETIC).unwrap();
            }
        }

        if !connected {
            std::fs::rename(&home, &unplugged).unwrap();
        }
        let stays = super::set_aside_in(&own, KEPT, part, &chosen).unwrap();
        let held = stuck.then(|| held_by_another_program(&own.join("history.ndjson")));
        super::delete_aside_in(&own, KEPT, part).unwrap();
        drop(held);
        if !connected {
            std::fs::rename(&unplugged, &home).unwrap();
        }

        let left = here();
        let gone = |place: usize| there[place] && !left[place];
        assert!(!first.exists(), "{case}");
        // Only the journal can tell that a video in a folder of before is of this live.
        assert_eq!(gone(0), there[0] && told == Some(0) && connected, "{case}");
        assert_eq!(gone(1), there[1], "{case}");
        // In the chosen one the name is enough, but only while nothing else was that part.
        let alone = told == Some(2) || !(gone(0) || gone(1));
        assert_eq!(gone(2), there[2] && alone, "{case}");
        let away = (told == Some(0) && !connected).then(|| Stays::Away(home.clone()));
        let namesake = left[2].then(|| Stays::Namesake(chosen.clone()));
        let expected: Vec<_> = away.into_iter().chain(namesake).collect();
        assert_eq!(stays, expected, "{case}");

        // The recording was deleted once, whatever has its name later.
        if part == Part::Recording {
            if retention {
                let pruned = super::prune_sessions(store, &own, 0);
                super::remove_recordings_of(store, &chosen, &pruned);
                super::prune_videos_in(store, &own, Some(&chosen), 0, false);
            } else {
                let stays = super::set_aside_in(&own, KEPT, Part::Live, &chosen);
                assert_eq!(stays, Ok(vec![]), "{case}");
                super::delete_aside_in(&own, KEPT, Part::Live).unwrap();
            }
        }
        super::delete_left_in(&own, super::removing::load(&own));
        assert_eq!(super::removing::load(&own), Removing::default(), "{case}");
        assert_eq!(here(), left, "{case}");
    };
    for told in [None, Some(0), Some(1), Some(2)] {
        for there in 0..8 {
            let there = [0, 1, 2].map(|place| there & (1 << place) != 0);
            for connected in [true, false] {
                run(told, there, connected, Part::Live, false, false);
                for (stuck, retention) in [(false, true), (true, false), (true, true)] {
                    run(told, there, connected, Part::Recording, stuck, retention);
                }
            }
        }
    }
}

#[test]
fn a_report_without_a_summary_keeps_saying_that_its_recording_was_deleted() {
    let workspace = PruneWorkspace::new();
    let (sessions, chosen) = (workspace.sessions(), workspace.elsewhere());
    let journal = workspace.journal(KEPT);
    let recorded = workspace.file(&sessions, &format!("{KEPT}.mp4"));
    super::set_aside_in(&sessions, KEPT, Part::Recording, &chosen).unwrap();
    super::delete_aside_in(&sessions, KEPT, Part::Recording).unwrap();
    assert!(!recorded.exists());

    let edited = workspace.file(&chosen, &format!("{KEPT}.mp4"));
    super::set_aside_in(&sessions, KEPT, Part::Live, &chosen).unwrap();
    super::delete_aside_in(&sessions, KEPT, Part::Live).unwrap();
    super::delete_left_in(&sessions, super::removing::load(&sessions));
    assert!(!journal.exists() && intact(&edited));
    assert_eq!(super::removing::load(&sessions), Removing::default());
}

#[test]
fn no_other_video_passes_for_a_recording_that_was_deleted() {
    let workspace = PruneWorkspace::new();
    let (sessions, home, chosen) = (
        workspace.sessions(),
        workspace.imported(),
        workspace.elsewhere(),
    );
    let store = &super::store::DiskStore;
    let name = format!("{KEPT}.mp4");
    for by_retention in [false, true] {
        finished_live(&workspace, KEPT);
        let recorded = workspace.file(&home, &name);
        let edited = workspace.file(&chosen, &name);
        recorded_in(&sessions, KEPT, &[&recorded]);
        super::set_aside_in(&sessions, KEPT, Part::Recording, &chosen).unwrap();
        super::delete_aside_in(&sessions, KEPT, Part::Recording).unwrap();

        let lives = super::reports_in(&sessions, Some(&chosen), 0);
        assert!(!lives[0].has_video && lives[0].leaving.is_none());
        super::prune_videos_in(store, &sessions, Some(&chosen), 0, false);
        if by_retention {
            assert!(super::prune_sessions(store, &sessions, 0).is_empty());
        } else {
            let left = super::set_aside_in(&sessions, KEPT, Part::Live, &chosen);
            assert_eq!(left, Ok(vec![]));
            super::delete_aside_in(&sessions, KEPT, Part::Live).unwrap();
        }
        assert!(!sessions.join(format!("{KEPT}.ndjson")).exists());
        assert!(!recorded.exists() && intact(&edited));
    }
}

#[test]
fn a_live_stuck_in_the_history_is_gone_all_the_same() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    finished_live(&workspace, KEPT);
    let journal = sessions.join(format!("{KEPT}.ndjson"));
    let video = workspace.file(&sessions, &format!("{KEPT}.mp4"));
    super::history::save(&sessions, &journal).unwrap();
    aside(&sessions, KEPT, Part::Live);

    let held = held_by_another_program(&sessions.join("history.ndjson"));
    super::delete_aside_in(&sessions, KEPT, Part::Live).unwrap();
    drop(held);
    assert!(!journal.exists() && !video.exists());
    assert!(super::lives_in(&sessions).is_empty());

    super::delete_left_in(&sessions, super::removing::load(&sessions));
    assert!(super::history::load(&sessions).unwrap().is_empty());
    assert_eq!(super::removing::load(&sessions), Removing::default());
}

#[test]
fn a_live_never_loses_only_part_of_its_files() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    let names = [
        format!("{KEPT}.mp4"),
        format!("{KEPT}.p2.mp4"),
        format!("{KEPT}.chat.ndjson"),
        format!("{KEPT}.ndjson"),
    ];
    let files = names.clone().map(|name| sessions.join(name));
    for stuck in 0..files.len() {
        finished_live(&workspace, KEPT);
        workspace.file(&sessions, &names[0]);
        workspace.file(&sessions, &names[1]);
        aside(&sessions, KEPT, Part::Live);
        let held = held_by_another_program(&files[stuck]);
        assert!(super::delete_aside_in(&sessions, KEPT, Part::Live).is_err());
        assert!(
            files.iter().all(|file| file.exists()),
            "{} in use",
            names[stuck]
        );
        drop(held);
        assert_eq!(listed(&sessions), [(KEPT.to_owned(), true)]);
        aside(&sessions, KEPT, Part::Live);
        super::delete_aside_in(&sessions, KEPT, Part::Live).unwrap();
        assert!(!files.iter().any(|file| file.exists()));
    }
}

/// Keeps the file from being deleted while the answer lives.
#[cfg(windows)]
fn held_by_another_program(path: &Path) -> impl Sized {
    use std::os::windows::fs::OpenOptionsExt;
    use windows::Win32::Storage::FileSystem::{FILE_SHARE_READ, FILE_SHARE_WRITE};
    let share = FILE_SHARE_READ | FILE_SHARE_WRITE;
    let mut options = std::fs::File::options();
    options.read(true).share_mode(share.0).open(path).unwrap()
}

/// Nothing keeps an open file there, so a folder stands in for one that cannot be deleted.
#[cfg(unix)]
fn held_by_another_program(path: &Path) -> impl Sized {
    struct Folder(PathBuf, PathBuf);
    impl Drop for Folder {
        fn drop(&mut self) {
            std::fs::remove_dir(&self.0).unwrap();
            std::fs::rename(&self.1, &self.0).unwrap();
        }
    }
    let kept = path.with_extension("kept");
    std::fs::rename(path, &kept).unwrap();
    std::fs::create_dir(path).unwrap();
    Folder(path.to_path_buf(), kept)
}

/// Not even reading it works while the answer lives.
#[cfg(windows)]
fn closed_by_another_program(path: &Path) -> impl Sized {
    use std::os::windows::fs::OpenOptionsExt;
    let mut options = std::fs::File::options();
    options.read(true).share_mode(0).open(path).unwrap()
}

#[cfg(unix)]
use held_by_another_program as closed_by_another_program;

#[test]
fn a_list_that_cannot_be_read_is_not_an_empty_one() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    let store = &super::store::DiskStore;
    for id in [OLDER, KEPT] {
        finished_live(&workspace, id);
        workspace.file(&sessions, &format!("{id}.mp4"));
    }
    let whole = || {
        [OLDER, KEPT].iter().all(|id| {
            [".ndjson", ".chat.ndjson", ".mp4"]
                .iter()
                .all(|end| sessions.join(format!("{id}{end}")).exists())
        })
    };
    for part in [Part::Live, Part::Recording] {
        aside(&sessions, KEPT, part);
        let closed = closed_by_another_program(&sessions.join("removing.json"));
        assert!(
            super::set_aside_in(&sessions, OLDER, Part::Live, &sessions).is_err(),
            "the first one would lose its place on the list"
        );
        assert!(super::prune_sessions(store, &sessions, 0).is_empty());
        super::prune_videos_in(store, &sessions, None, 0, false);
        assert!(
            super::delete_aside_in(&sessions, KEPT, part).is_err(),
            "nothing was deleted, and the next start would do it unannounced"
        );
        drop(closed);

        assert!(whole());
        super::removing::bring_back(&sessions, KEPT, part).unwrap();
        super::delete_left_in(&sessions, super::removing::load(&sessions));
        assert!(whole());
    }
}

#[test]
fn what_was_asked_back_stays_even_while_another_program_holds_the_list() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    let list = sessions.join("removing.json");
    let whole = [(KEPT.to_owned(), true), (OLDER.to_owned(), true)];
    for id in [OLDER, KEPT] {
        finished_live(&workspace, id);
        workspace.file(&sessions, &format!("{id}.mp4"));
    }
    for part in [Part::Recording, Part::Live] {
        for readable in [false, true] {
            // Each time it is deleted counts, no matter how the one before came back.
            aside(&sessions, KEPT, part);
            assert_ne!(listed(&sessions), whole);
            let closed = (!readable).then(|| closed_by_another_program(&list));
            let held = readable.then(|| held_by_another_program(&list));
            super::removing::bring_back(&sessions, KEPT, part).unwrap();
            assert_eq!(listed(&sessions), whole);
            // Without the list, it cannot know what there is to delete, and says so.
            let known = std::fs::read(&list).is_ok();
            assert_eq!(super::delete_aside_in(&sessions, KEPT, part).is_ok(), known);
            drop((closed, held));

            assert_eq!(listed(&sessions), whole);
            super::delete_left_in(&sessions, super::removing::load(&sessions));
            assert_eq!(listed(&sessions), whole);
            assert!(intact(&sessions.join(format!("{KEPT}.mp4"))));
        }
    }
    // Another change of the list leaves nothing of that behind.
    aside(&sessions, OLDER, Part::Recording);
    super::delete_aside_in(&sessions, OLDER, Part::Recording).unwrap();
    let left = std::fs::read_dir(&sessions).unwrap().flatten();
    let notes = left.filter(|entry| entry.path().extension().is_some_and(|end| end == "back"));
    assert_eq!(notes.count(), 0);
    assert_eq!(
        listed(&sessions),
        [whole[0].clone(), (OLDER.to_owned(), false)]
    );
    // And what could not be cleared then does not bring back what is deleted later.
    std::fs::write(sessions.join(format!("{OLDER}.live.back")), "").unwrap();
    aside(&sessions, OLDER, Part::Live);
    assert_eq!(listed(&sessions), whole[..1]);
    // Only what was asked back: this recording had been deleted before its live.
    aside(&sessions, KEPT, Part::Recording);
    aside(&sessions, KEPT, Part::Live);
    let held = held_by_another_program(&list);
    super::removing::bring_back(&sessions, KEPT, Part::Live).unwrap();
    drop(held);
    assert_eq!(listed(&sessions), [(KEPT.to_owned(), false)]);
}

#[test]
fn a_part_that_cannot_be_reached_is_never_called_deleted() {
    let workspace = PruneWorkspace::new();
    let (sessions, drive, other) = (
        workspace.sessions(),
        workspace.imported(),
        workspace.elsewhere(),
    );
    finished_live(&workspace, KEPT);
    let parts = [
        workspace.file(&sessions, &format!("{KEPT}.mp4")),
        workspace.file(&drive, &format!("{KEPT}.p2.mp4")),
    ];
    recorded_in(&sessions, KEPT, &[&parts[0], &parts[1]]);
    let unplugged = drive.with_extension("unplugged");
    std::fs::rename(&drive, &unplugged).unwrap();
    for part in [Part::Live, Part::Recording] {
        // Connecting the drive or choosing another folder solves it.
        assert!(super::set_aside_in(&sessions, KEPT, part, &drive).is_err());
        assert_eq!(super::removing::load(&sessions), Removing::default());
        // With another folder chosen, that drive may never be back.
        let stays = super::set_aside_in(&sessions, KEPT, part, &other);
        assert_eq!(stays, Ok(vec![Stays::Away(drive.clone())]));
        super::removing::bring_back(&sessions, KEPT, part).unwrap();
    }
    // Nothing of it is here to delete.
    std::fs::remove_file(&parts[0]).unwrap();
    assert!(super::set_aside_in(&sessions, KEPT, Part::Recording, &other).is_err());
    assert!(super::set_aside_in(&sessions, KEPT, Part::Live, &other).is_ok());
    super::removing::bring_back(&sessions, KEPT, Part::Live).unwrap();

    // The folder is there, so whoever took the file out of it knows where it is.
    std::fs::create_dir(&drive).unwrap();
    for part in [Part::Live, Part::Recording] {
        let stays = super::set_aside_in(&sessions, KEPT, part, &other);
        assert_eq!(stays, Ok(vec![]));
        super::removing::bring_back(&sessions, KEPT, part).unwrap();
    }

    // Each part was on a drive of its own, and neither is here.
    let drives = ["one", "two"].map(|name| workspace.root.join(name));
    let parts = [
        drives[0].join(format!("{KEPT}.mp4")),
        drives[1].join(format!("{KEPT}.p2.mp4")),
    ];
    finished_live(&workspace, KEPT);
    recorded_in(&sessions, KEPT, &[&parts[0], &parts[1]]);
    let stays = super::set_aside_in(&sessions, KEPT, Part::Live, &other);
    assert_eq!(stays, Ok(drives.map(Stays::Away).to_vec()));
}

#[test]
fn a_recording_is_only_where_its_own_live_says() {
    let here = std::env::temp_dir();
    let at = |name: &str| here.join(name).to_string_lossy().into_owned();
    let line = |seg, path: &str| domain::recording_line(seg, 1, path, "h264", false).to_string();
    let journal = [
        line(1, &at(&format!("{KEPT}.mp4"))),
        line(2, &at(&format!("{OLDER}.p2.mp4"))),
        line(3, &format!("{KEPT}.p3.mp4")),
        line(4, &at("family.mp4")),
        line(5, &at(&format!("{KEPT}.p5.mp4"))),
        "{\"kind\":\"marker\",\"label\":\"recording\"}".to_owned(),
        "\"recording\"".to_owned(),
    ]
    .join("\n");
    let told: Vec<_> = domain::recorded_at(&journal, KEPT).into_iter().collect();
    assert_eq!(
        told,
        [
            (1, here.join(format!("{KEPT}.mp4"))),
            (5, here.join(format!("{KEPT}.p5.mp4")))
        ]
    );
}

#[test]
fn a_recording_that_cannot_be_found_is_not_called_deleted() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    for id in [UNKNOWN, OLDER, KEPT] {
        finished_live(&workspace, id);
    }
    let journal = |id: &str| sessions.join(format!("{id}.ndjson"));
    let mut recorded = std::fs::read_to_string(journal(KEPT)).unwrap();
    recorded += &domain::recording_line(1, 1, "one.mp4", "h264", false).to_string();
    std::fs::write(journal(KEPT), recorded).unwrap();
    for id in [OLDER, KEPT] {
        super::history::save(&sessions, &journal(id)).unwrap();
    }
    let unplugged = workspace.root.join("unplugged");
    let set_aside = |id, part| super::set_aside_in(&sessions, id, part, &unplugged);
    for part in [Part::Live, Part::Recording] {
        for id in [UNKNOWN, KEPT] {
            assert!(set_aside(id, part).is_err());
        }
    }
    assert_eq!(listed(&sessions).len(), 3);
    // This one was never recorded, so there is nothing to look for.
    set_aside(OLDER, Part::Live).unwrap();
    assert_eq!(listed(&sessions).len(), 2);
}

#[test]
fn recordings_waiting_in_two_folders_all_leave() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    let drives = [workspace.imported(), workspace.elsewhere()];
    finished_live(&workspace, KEPT);
    let recorded = [
        workspace.file(&drives[0], &format!("{KEPT}.mp4")),
        workspace.file(&drives[1], &format!("{KEPT}.p2.mp4")),
    ];
    recorded_in(&sessions, KEPT, &[&recorded[0], &recorded[1]]);
    super::set_aside_in(&sessions, KEPT, Part::Recording, &drives[0]).unwrap();
    super::set_aside_in(&sessions, KEPT, Part::Live, &drives[0]).unwrap();
    let unplugged = |drive: &PathBuf| drive.with_extension("unplugged");
    for drive in &drives {
        std::fs::rename(drive, unplugged(drive)).unwrap();
    }
    super::delete_left_in(&sessions, super::removing::load(&sessions));
    assert!(!sessions.join(format!("{KEPT}.ndjson")).exists());

    for drive in &drives {
        std::fs::rename(unplugged(drive), drive).unwrap();
    }
    super::delete_left_in(&sessions, super::removing::load(&sessions));
    assert!(recorded.iter().all(|file| !file.exists()));
    assert_eq!(super::removing::load(&sessions), Removing::default());
}

#[test]
fn retention_keeps_the_report_a_recording_can_still_come_back_to() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    let store = &super::store::DiskStore;
    for id in [OLDER, KEPT] {
        finished_live(&workspace, id);
        workspace.file(&sessions, &format!("{id}.mp4"));
    }
    aside(&sessions, OLDER, Part::Recording);
    let removing = super::removing::load(&sessions);
    let pinned = HashSet::new();
    assert!(super::expected_session_prune(store, &sessions, 1, &pinned, &removing).is_empty());
    assert!(super::prune_sessions(store, &sessions, 1).is_empty());

    super::removing::bring_back(&sessions, OLDER, Part::Recording).unwrap();
    assert!(listed(&sessions).contains(&(OLDER.to_owned(), true)));
    assert_eq!(super::prune_sessions(store, &sessions, 1), [OLDER]);
}

#[test]
fn a_live_being_deleted_makes_no_other_leave_in_its_place() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    let store = &super::store::DiskStore;
    for id in [OLDER, KEPT] {
        finished_live(&workspace, id);
        workspace.file(&sessions, &format!("{id}.mp4"));
    }
    aside(&sessions, KEPT, Part::Live);
    let removing = super::removing::load(&sessions);
    let pinned = HashSet::new();
    assert!(super::expected_session_prune(store, &sessions, 1, &pinned, &removing).is_empty());
    assert!(super::prune_sessions(store, &sessions, 1).is_empty());
    assert_eq!(
        super::prune_videos_in(store, &sessions, None, 0, false),
        0,
        "the older recording is the only one that still counts, and it leaves"
    );
    assert!(
        sessions.join(format!("{KEPT}.mp4")).exists(),
        "retention never takes what can still come back"
    );
}

#[test]
fn a_damaged_list_of_deletions_deletes_nothing() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    finished_live(&workspace, KEPT);
    let precious = workspace.file(&workspace.elsewhere(), "family.mp4");
    let as_it_is = super::Recording::at(&precious).unwrap();
    let request = json!({ "id": uuid::Uuid::nil(), "files": [as_it_is], "no_return": true });
    let damaged = [
        json!({ "lives": { "../config": [] } }).to_string(),
        json!({ "recordings": { KEPT: request } }).to_string(),
        json!({ "recordings": { KEPT: [&precious] } }).to_string(),
        json!({ "lives": [KEPT] }).to_string(),
        "{\"lives\":".to_owned(),
    ];
    for text in damaged {
        std::fs::write(sessions.join("removing.json"), &text).unwrap();
        super::delete_left_in(&sessions, super::removing::load(&sessions));
        assert_eq!(listed(&sessions), [(KEPT.to_owned(), false)], "{text}");
        assert!(intact(&precious), "{text}");
    }
}

#[test]
fn the_list_shows_a_platform_that_joined_after_the_start() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    let target = |id: &str, enabled: bool| -> crate::config::Target {
        serde_json::from_value(serde_json::json!({
            "id": id, "platformId": id, "name": id, "enabled": enabled, "protocol": "rtmp",
            "ingestUrl": "rtmp://127.0.0.1/app", "hasKey": true,
            "encoding": { "action": "copy", "encoder": "auto" },
        }))
        .unwrap()
    };
    let mut config = crate::config::AppConfig {
        targets: vec![target("first", true), target("late", false)],
        ..Default::default()
    };
    let path = sessions.join(format!("{KEPT}.ndjson"));
    let start: u64 = KEPT.parse().unwrap();
    std::fs::write(&path, format!("{}\n", super::meta_of(start, &config))).unwrap();
    config.targets[1].enabled = true;
    super::record_platforms(&path, &config);
    super::end_session(&path);
    super::history::save(&sessions, &path).unwrap();

    let names = |list: &[super::SessionMeta]| -> Vec<String> {
        list[0]
            .platforms
            .as_array()
            .unwrap()
            .iter()
            .map(|platform| platform["platformId"].as_str().unwrap().to_owned())
            .collect()
    };
    let mut list = super::list_in(&super::store::DiskStore, &sessions, &[]);
    assert_eq!(names(&list), ["first"]);
    super::add_late_platforms(&mut list, &super::history::load(&sessions).unwrap());
    assert_eq!(names(&list), ["first", "late"]);
}

#[test]
fn nothing_leaves_while_the_history_is_unreadable() {
    let workspace = PruneWorkspace::new();
    let sessions = workspace.sessions();
    let store = &super::store::DiskStore;
    finished_live(&workspace, KEPT);
    let video = workspace.file(&sessions, &format!("{KEPT}.mp4"));
    let orphan = workspace.file(&sessions, &format!("{UNKNOWN}.mp4"));
    std::fs::create_dir(sessions.join("history.ndjson")).unwrap();

    assert!(super::prune_sessions(store, &sessions, 0).is_empty());
    super::prune_videos_in(store, &sessions, None, 0, false);
    assert!(sessions.join(format!("{KEPT}.ndjson")).is_file());
    assert!(intact(&video), "it could be pinned");
    assert!(!orphan.exists(), "a recording without a report has no pin");
}
