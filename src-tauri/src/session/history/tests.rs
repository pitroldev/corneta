use std::path::{Path, PathBuf};

use serde_json::{json, Value};

use super::*;

const FIXTURE: &str = include_str!("../../../tests/fixtures/live-summary.ndjson");
/// `src/lib/lives.test.ts` checks the same values against the report.
const EXPECTED: &str = include_str!("../../../tests/fixtures/live-summary.json");
const FIXTURE_ID: &str = "1786000000000";
const START: u64 = 1_786_000_000_000;

struct Dir(PathBuf);

impl Dir {
    fn new() -> Self {
        let dir =
            std::env::temp_dir().join(format!("corneta-history-{}", uuid::Uuid::new_v4().simple()));
        std::fs::create_dir_all(&dir).unwrap();
        Self(dir)
    }

    fn journal(&self, id: &str, lines: &str) -> PathBuf {
        let path = self.0.join(domain::session_file_name(id));
        std::fs::write(&path, lines).unwrap();
        path
    }

    fn live(&self, id: &str) -> PathBuf {
        self.journal(id, &live(id))
    }

    fn history(&self) -> String {
        std::fs::read_to_string(self.0.join(FILE_NAME)).unwrap_or_default()
    }
}

impl Drop for Dir {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn lines(values: &[Value]) -> String {
    values.iter().map(|value| format!("{value}\n")).collect()
}

fn live(id: &str) -> String {
    let start: u64 = id.parse().unwrap();
    lines(&[
        domain::meta_line(start, "per-platform", vec![]),
        domain::viewers_line(start + 1_000, 7, &[]),
        domain::end_line(start + 600_000),
    ])
}

fn summary(lines: &str) -> LiveSummary {
    let mut summarizer = Summarizer::default();
    for line in lines.lines() {
        summarizer.line(line.as_bytes());
    }
    summarizer.finish(FIXTURE_ID).unwrap()
}

fn ids(lives: &[LiveSummary]) -> Vec<&str> {
    lives.iter().map(|live| live.id.as_str()).collect()
}

fn on_air(t: u64, state: &str) -> Value {
    json!({ "kind": "sample", "t": t, "targets": [{ "id": "a", "state": state }] })
}

#[test]
fn a_summary_tells_the_same_story_as_the_report() {
    let live = serde_json::to_value(summary(FIXTURE)).unwrap();
    assert_eq!(live, serde_json::from_str::<Value>(EXPECTED).unwrap());
    let back: LiveSummary = serde_json::from_value(live).unwrap();
    assert_eq!(back, summary(FIXTURE));
}

#[test]
fn a_live_nobody_measured_has_no_invented_numbers() {
    let live = summary(&lines(&[
        domain::meta_line(START, "general", vec![]),
        domain::end_line(START + 5_000),
    ]));
    assert_eq!(live.viewers, None);
    assert_eq!(live.followers_gained, None);
    assert_eq!(live.title, None);
    assert_eq!((live.air_sec, live.chat), (0, 0));
    let saved = serde_json::to_value(&live).unwrap();
    for absent in [
        "viewers",
        "followersGained",
        "title",
        "categories",
        "alerts",
        "pinned",
    ] {
        assert!(saved.get(absent).is_none(), "{absent}");
    }
}

#[test]
fn a_platform_that_joined_later_belongs_to_the_live() {
    let platform = |id: &str| json!({ "id": id, "name": id, "platformId": id });
    let live = summary(&lines(&[
        domain::meta_line(START, "per-platform", vec![platform("a")]),
        on_air(START, "live"),
        domain::meta_line(START, "per-platform", vec![platform("a"), platform("b")]),
        on_air(START + 2_000, "live"),
        domain::end_line(START + 90_000),
    ]));
    let ids: Vec<&str> = live.platforms.iter().map(|p| p.id.as_str()).collect();
    assert_eq!(ids, ["a", "b"]);
    assert_eq!((live.started_at, live.air_sec), (START, 2));
}

#[test]
fn an_interrupted_live_ends_at_its_last_activity() {
    let days_later = START + 3 * 86_400_000;
    let live = summary(&lines(&[
        domain::meta_line(START, "per-platform", vec![]),
        on_air(START, "live"),
        on_air(START + 2_000, "live"),
        domain::viewers_line(START + 90_000, 3, &[]),
        domain::recovered_end_line(days_later),
    ]));
    assert_eq!(live.ended_at, START + 90_000);
    assert_eq!(live.air_sec, 2);
}

#[test]
fn setting_the_clock_makes_no_live_longer_or_shorter() {
    let info = |t: u64, category: &str| json!({ "kind": "info", "t": t, "title": "Ranked", "category": category });
    for (first, second) in [(-3_600_000, 0), (90_000, -3_600_000), (31_536_000_000, 0)] {
        let after = |ms: u64, moved: i64| (START + ms).saturating_add_signed(moved);
        let moved = first + second;
        let live = summary(&lines(&[
            domain::meta_line(START, "per-platform", vec![]),
            info(START, "Chess"),
            on_air(START, "live"),
            on_air(START + 2_000, "live"),
            domain::clock_jump_line(after(4_000, first), first),
            on_air(after(4_000, first), "live"),
            domain::viewers_line(after(5_000, first), 3, &[]),
            domain::clock_jump_line(after(6_000, moved), second),
            on_air(after(6_000, moved), "live"),
            info(after(60_000, moved), "Go"),
            domain::viewers_line(after(90_000, moved), 9, &[]),
            domain::end_line(after(120_000, moved)),
        ]));
        assert_eq!(live.ended_at, START + 120_000);
        assert_eq!(live.air_sec, 6);
        assert_eq!(live.viewers.unwrap().peak_at, START + 90_000);
        let categories: Vec<_> = live.categories.iter().map(|c| c.sec).collect();
        assert_eq!(categories, [60, 60]);
    }
}

#[test]
fn legacy_counters_keep_the_reports_denominator() {
    let item = |source: &str, viewers: u64| json!({ "platform": "twitch", "source": source, "viewers": viewers });
    let live = summary(&lines(&[
        domain::meta_line(START, "per-platform", vec![]),
        domain::viewers_line(START, 10, &[item("a", 10)]),
        domain::viewers_line(START + 30_000, 0, &[]),
        domain::viewers_line(START + 60_000, 26, &[item("a", 20), item("b", 6)]),
        domain::end_line(START + 90_000),
    ]));
    let viewers = live.viewers.unwrap();
    assert_eq!((viewers.peak, viewers.avg), (26, 12.0));
    // (10 + 20) / 3 for one channel and 6 / 3 for the other.
    assert_eq!(viewers.avg_by_platform["twitch"], 12.0);
    assert_eq!(viewers.peak_by_platform["twitch"], 26);
}

#[test]
fn embedded_players_do_not_count_twice() {
    let live = summary(&lines(&[
        domain::meta_line(START, "per-platform", vec![]),
        domain::viewers_line(
            START,
            50,
            &[
                json!({ "platform": "twitch", "source": "a", "viewers": 50, "audienceStatus": "live" }),
                json!({ "platform": "cinefy", "source": "b", "viewers": null, "audienceStatus": "embedded", "audienceOrigin": "twitch", "embeddedViewers": 50 }),
            ],
        ),
        domain::end_line(START + 60_000),
    ]));
    let viewers = live.viewers.unwrap();
    assert_eq!(viewers.peak, 50);
    assert_eq!(viewers.peak_by_platform.len(), 1);
    assert_eq!(viewers.avg_by_platform.len(), 1);
}

#[test]
fn follows_from_an_aggregator_count_only_without_a_counter() {
    let follow = |platform: &str, source: Option<&str>| {
        let mut line =
            domain::alert_line(START, platform, source.unwrap_or(""), "follow", "x", None);
        if source.is_none() {
            line.as_object_mut().unwrap().remove("source");
        }
        line
    };
    let head = domain::meta_line(START, "per-platform", vec![]);
    let gained = |rest: &[Value]| {
        let mut all = vec![head.clone()];
        all.extend_from_slice(rest);
        summary(&lines(&all)).followers_gained
    };
    let counter = |total: i64| {
        domain::followers_line(
            START,
            &[json!({ "platform": "twitch", "source": "a", "total": total })],
        )
        .unwrap()
    };
    assert_eq!(gained(&[follow("streamlabs", Some("streamlabs"))]), Some(1));
    assert_eq!(
        gained(&[
            counter(10),
            counter(8),
            follow("streamlabs", Some("streamlabs"))
        ]),
        Some(-2),
        "a measured loss is not hidden by alerts"
    );
    assert_eq!(gained(&[counter(10)]), None, "one reading measures nothing");
    // A follow without a channel belongs to the platform's only channel, when there is one.
    assert_eq!(gained(&[follow("twitch", None)]), None);
    assert_eq!(gained(&[counter(10), follow("twitch", None)]), Some(1));
}

#[test]
fn unreadable_lines_are_skipped() {
    let noisy = format!("\u{0}\u{0}\n{{\"kind\":3}}\n[]\n{FIXTURE}{{\"kind\":\"sample\"\n");
    assert_eq!(summary(&noisy), summary(FIXTURE));
    assert!(Summarizer::default().finish(FIXTURE_ID).is_none());
}

#[test]
fn a_long_live_keeps_a_short_curve() {
    let totals: Vec<(u64, Option<u64>)> = (0..2_880)
        .map(|i| (START + i * 30_000, Some(i / 60)))
        .collect();
    let day = curve(&totals, START, START + 86_400_000);
    assert_eq!(day.len() as u64, CURVE_POINTS);
    assert_eq!((day[0], day[47]), (Some(0), Some(47)));
    assert_eq!(curve(&totals[..1], START, START), vec![Some(0)]);
}

#[test]
fn finished_lives_are_listed_and_the_running_one_waits() {
    let dir = Dir::new();
    dir.live("1786000000000");
    dir.live("1787000000000");
    let running = dir.journal(
        "1788000000000",
        &lines(&[domain::meta_line(1_788_000_000_000, "per-platform", vec![])]),
    );
    dir.journal("1785000000000", "not a journal\n");
    let lives = list(&dir.0).unwrap();
    assert_eq!(ids(&lives), ["1787000000000", "1786000000000"]);

    let mut ended = std::fs::read_to_string(&running).unwrap();
    ended += &lines(&[domain::end_line(1_788_000_090_000)]);
    std::fs::write(&running, ended).unwrap();
    assert_eq!(list(&dir.0).unwrap().len(), 3);
    assert_eq!(dir.history().lines().count(), 3, "each live is saved once");
}

#[test]
fn a_summary_outlives_its_report() {
    let dir = Dir::new();
    let path = dir.live(FIXTURE_ID);
    save(&dir.0, &path).unwrap();
    std::fs::remove_file(&path).unwrap();
    assert_eq!(ids(&list(&dir.0).unwrap()), [FIXTURE_ID]);
    remove(&dir.0, FIXTURE_ID).unwrap();
    assert!(list(&dir.0).unwrap().is_empty());
    remove(&dir.0, FIXTURE_ID).unwrap();
}

#[test]
fn a_live_deleted_while_being_summarized_stays_deleted() {
    let dir = Dir::new();
    let path = dir.live(FIXTURE_ID);
    let summary = read_journal(&path).unwrap().summary.unwrap();
    std::fs::remove_file(&path).unwrap();
    insert_missing(&dir.0, vec![(path, summary)]).unwrap();
    assert!(load(&dir.0).unwrap().is_empty());
}

#[test]
fn pinning_keeps_what_it_does_not_know() {
    let dir = Dir::new();
    std::fs::write(
        dir.0.join(FILE_NAME),
        format!(
            "{{\"id\":\"{FIXTURE_ID}\",\"startedAt\":{START},\"fromTheFuture\":[1]}}\nbroken\n"
        ),
    )
    .unwrap();
    set_pinned(&dir.0, FIXTURE_ID, true).unwrap();
    let pinned = || pinned_in(&load(&dir.0).unwrap());
    assert_eq!(pinned(), HashSet::from([FIXTURE_ID.into()]));
    assert!(dir.history().contains("\"fromTheFuture\":[1]"));
    set_pinned(&dir.0, FIXTURE_ID, false).unwrap();
    assert!(pinned().is_empty());
    assert!(dir.history().contains("\"fromTheFuture\":[1]"));
    assert!(dir.history().contains("broken"));
    assert_eq!(
        set_pinned(&dir.0, "1", true).unwrap_err().kind(),
        io::ErrorKind::NotFound
    );
}

#[test]
fn an_unreadable_history_is_never_replaced() {
    let dir = Dir::new();
    let path = dir.live(FIXTURE_ID);
    std::fs::create_dir(dir.0.join(FILE_NAME)).unwrap();
    assert!(load(&dir.0).is_err());
    assert!(save(&dir.0, &path).is_err());
    assert!(list(&dir.0).is_err());
    assert!(Path::new(&path).is_file());
}
