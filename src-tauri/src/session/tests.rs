use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};

use serde_json::json;

use super::domain::{self, Recovery, VideoFile};
use super::store::MemStore;
use super::{chat_path, parse_video_name, valid_session_id, SentInfo, SessionStore, SENT_INFO_MS};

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
        super::apply_video_prune_with(&store, plan, |path| path == protected),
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
    let plan = domain::VideoPrunePlan {
        orphans: vec![protected.into()],
        candidates: vec![],
        total: 0,
        budget: 0,
    };
    assert_eq!(super::apply_video_prune_with(&store, plan, |_| true), bytes);
    assert!(store.read(protected).is_some());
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
    let pruned =
        super::prune_sessions_with(&super::store::DiskStore, &sessions, 0, |_| false, |_| true);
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

fn link_dir(target: &Path, link: &Path) -> bool {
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
    let pruned =
        super::prune_sessions_with(&super::store::DiskStore, &sessions, 0, |_| false, |_| true);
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
    super::prune_sessions_with(&store, Path::new("/s"), 1, |_| false, |_| true);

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

#[test]
fn attachment_deletion_is_idempotent_and_propagates_real_errors() {
    let root = std::env::temp_dir().join(uuid::Uuid::new_v4().to_string());
    std::fs::create_dir(&root).unwrap();
    let file = root.join("fixture.mp4");
    std::fs::write(&file, [1u8]).unwrap();
    super::remove_attachment(&file).unwrap();
    super::remove_attachment(&file).unwrap();
    assert!(super::remove_attachment(&root).is_err());
    assert!(root.is_dir());
    std::fs::remove_dir(root).unwrap();
}

fn finished_live(workspace: &PruneWorkspace, id: &str) {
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
    let pinned = super::history::pinned(&sessions).unwrap();

    let by_count = super::expected_session_prune(store, &sessions, 1, &pinned);
    assert_eq!(by_count, HashSet::from([OLDER.to_string()]));
    let by_space =
        super::expected_video_prune(store, &sessions, None, 0, false, &by_count, &pinned);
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
