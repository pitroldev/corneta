//! One compact summary per live. It outlives the report and the recording, which retention removes.

use std::borrow::Cow;
use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs::File;
use std::io::{self, BufRead, BufReader, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::de::IgnoredAny;
use serde::{Deserialize, Deserializer, Serialize};
use serde_json::Value;

use super::domain;

const FILE_NAME: &str = "history.ndjson";
/// Decades of daily lives; Corneta never writes a file this large.
const MAX_BYTES: u64 = 32 * 1024 * 1024;
const CURVE_POINTS: u64 = 48;
const MAX_TITLE_CHARS: usize = 200;
/// Platforms can still report the previous live's category for a moment.
const MIN_CATEGORY_MS: u64 = 60_000;
/// Samples come every two seconds; a longer gap is a suspended computer, not time on air.
const MAX_SAMPLE_GAP_MS: u64 = 15_000;

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct LiveSummary {
    pub id: String,
    pub started_at: u64,
    pub ended_at: u64,
    /// Time with a destination on air. A start without OBS never gets any.
    pub air_sec: u64,
    pub mode: String,
    pub platforms: Vec<LivePlatform>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    /// Longest first.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub categories: Vec<CategoryTime>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub viewers: Option<ViewerSummary>,
    pub chat: u64,
    /// Alert kinds and how many of each arrived.
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    pub alerts: BTreeMap<String, u64>,
    pub bits: u64,
    pub raid_viewers: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub followers_gained: Option<i64>,
    pub recorded: bool,
    /// The streamer deleted its recording, so another video with that name is not it.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub recording_deleted: bool,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub pinned: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct LivePlatform {
    pub id: String,
    pub name: String,
    pub platform_id: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct CategoryTime {
    pub name: String,
    pub sec: u64,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct ViewerSummary {
    pub peak: u64,
    pub peak_at: u64,
    pub avg: f64,
    pub peak_by_platform: BTreeMap<String, u64>,
    pub avg_by_platform: BTreeMap<String, f64>,
    /// Viewers over the live; `None` where no platform told the count.
    pub curve: Vec<Option<u64>>,
}

#[derive(Deserialize)]
struct Kind<'a> {
    #[serde(borrow)]
    kind: Cow<'a, str>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Meta {
    started_at: u64,
    #[serde(default)]
    mode: String,
    #[serde(default)]
    platforms: Value,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Sample {
    t: u64,
    #[serde(default)]
    chat: Option<u64>,
    #[serde(default)]
    chat_by: Option<HashMap<String, IgnoredAny>>,
    #[serde(default)]
    targets: Vec<SampleTarget>,
}

#[derive(Deserialize)]
struct SampleTarget {
    #[serde(default)]
    state: String,
}

#[derive(Deserialize)]
struct Viewers {
    t: u64,
    #[serde(default, deserialize_with = "count")]
    total: Option<u64>,
    #[serde(default)]
    items: Vec<ViewerItem>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ViewerItem {
    platform: String,
    source: String,
    #[serde(default, deserialize_with = "count")]
    viewers: Option<u64>,
    #[serde(default)]
    audience_status: Option<String>,
    #[serde(default)]
    audience_origin: Option<String>,
}

#[derive(Deserialize)]
struct Followers {
    #[serde(default)]
    items: Vec<FollowerItem>,
}

#[derive(Deserialize)]
struct FollowerItem {
    platform: String,
    source: String,
    total: i64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Alert {
    platform: String,
    #[serde(default)]
    source: Option<String>,
    alert_kind: String,
    #[serde(default)]
    amount: Option<f64>,
}

#[derive(Deserialize)]
struct Info {
    t: u64,
    #[serde(default)]
    title: Option<String>,
    #[serde(default)]
    category: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct End {
    ended_at: u64,
    #[serde(default)]
    recovered: bool,
}

#[derive(Deserialize)]
struct ClockJump {
    delta: i64,
}

fn count<'de, D: Deserializer<'de>>(deserializer: D) -> Result<Option<u64>, D::Error> {
    Ok(Value::deserialize(deserializer)?.as_u64())
}

fn is_chat_platform(id: &str) -> bool {
    crate::platforms::chat_provider(id).is_some()
}

impl ViewerItem {
    fn reports_audience(&self) -> bool {
        self.audience_status.is_some() || self.audience_origin.is_some()
    }

    /// Embedded players belong to another platform, whose own counter already has them.
    fn counted(&self) -> Option<u64> {
        let excluded = self.audience_origin.is_some()
            || matches!(
                self.audience_status.as_deref(),
                Some("embedded" | "unavailable")
            );
        self.viewers.filter(|_| !excluded)
    }
}

/// The same total the report shows: a platform that lost its counter leaves the total unknown
/// instead of inventing a drop.
fn viewer_total(raw: Option<u64>, items: &[ViewerItem]) -> Option<u64> {
    if !items.iter().any(ViewerItem::reports_audience) {
        return raw;
    }
    let lost = items.iter().any(|item| {
        let status = item.audience_status.as_deref();
        status == Some("unavailable")
            || (status == Some("live")
                && item.audience_origin.is_none()
                && item.counted().is_none())
    });
    if lost {
        return None;
    }
    items
        .iter()
        .filter_map(ViewerItem::counted)
        .reduce(u64::saturating_add)
}

#[derive(Default)]
struct Channel {
    /// Seen in viewers, followers or chat, so an alert that names no channel can be its.
    known: bool,
    viewers: u64,
    readings: u64,
    reports_audience: bool,
    first_followers: i64,
    last_followers: i64,
    follower_readings: u32,
    follows: i64,
}

#[derive(Default)]
struct Summarizer {
    meta: Option<Meta>,
    /// How far someone moved the clock of the computer so far, which made the live no longer.
    moved_ms: i64,
    last_sample: Option<u64>,
    air_ms: u64,
    chat: u64,
    channels: HashMap<(String, String), Channel>,
    totals: Vec<(u64, Option<u64>)>,
    peak: Option<(u64, u64)>,
    peak_by_platform: BTreeMap<String, u64>,
    alerts: BTreeMap<String, u64>,
    bits: f64,
    raid_viewers: f64,
    /// Follow alerts without a channel, by platform.
    unassigned_follows: HashMap<String, i64>,
    /// Follow alerts from aggregators, which name no platform.
    aggregator_follows: i64,
    info: Vec<Info>,
    recorded: bool,
    end: Option<End>,
}

impl Summarizer {
    fn channel(&mut self, platform: &str, source: &str) -> &mut Channel {
        self.channels
            .entry((platform.to_owned(), source.to_owned()))
            .or_default()
    }

    /// On the clock the live started with.
    fn steady(&self, t: u64) -> u64 {
        t.saturating_add_signed(self.moved_ms.saturating_neg())
    }

    /// Unreadable lines are skipped, as in the report.
    fn line(&mut self, line: &[u8]) {
        let Ok(Kind { kind }) = serde_json::from_slice(line) else {
            return;
        };
        match &*kind {
            "meta" => self.meta = serde_json::from_slice(line).ok().or(self.meta.take()),
            "clockJump" => {
                if let Ok(ClockJump { delta }) = serde_json::from_slice(line) {
                    self.moved_ms = self.moved_ms.saturating_add(delta);
                }
            }
            "sample" => {
                if let Ok(mut sample) = serde_json::from_slice::<Sample>(line) {
                    sample.t = self.steady(sample.t);
                    self.sample(sample);
                }
            }
            "viewers" => {
                if let Ok(mut viewers) = serde_json::from_slice::<Viewers>(line) {
                    viewers.t = self.steady(viewers.t);
                    self.viewers(viewers);
                }
            }
            "followers" => {
                if let Ok(Followers { items }) = serde_json::from_slice(line) {
                    for item in items {
                        let channel = self.channel(&item.platform, &item.source);
                        channel.known = true;
                        if channel.follower_readings == 0 {
                            channel.first_followers = item.total;
                        }
                        channel.last_followers = item.total;
                        channel.follower_readings += 1;
                    }
                }
            }
            "alert" => {
                if let Ok(alert) = serde_json::from_slice(line) {
                    self.alert(alert);
                }
            }
            "info" => {
                if let Ok(mut info) = serde_json::from_slice::<Info>(line) {
                    info.t = self.steady(info.t);
                    self.info.push(info);
                }
            }
            "recording" => self.recorded = true,
            "end" => {
                if let Ok(mut end) = serde_json::from_slice::<End>(line) {
                    end.ended_at = self.steady(end.ended_at);
                    // Later annotations and an older version's recovery must not extend the live.
                    if self.end.as_ref().is_none_or(|e| end.ended_at < e.ended_at) {
                        self.end = Some(end);
                    }
                }
            }
            _ => {}
        }
    }

    fn sample(&mut self, sample: Sample) {
        let gap = sample
            .t
            .saturating_sub(self.last_sample.unwrap_or(sample.t));
        if gap <= MAX_SAMPLE_GAP_MS
            && sample
                .targets
                .iter()
                .any(|target| matches!(target.state.as_str(), "live" | "brb"))
        {
            self.air_ms += gap;
        }
        self.last_sample = Some(sample.t);
        self.chat = self.chat.saturating_add(sample.chat.unwrap_or(0));
        for key in sample.chat_by.unwrap_or_default().into_keys() {
            if let Some((platform, source)) = key.split_once(':') {
                if is_chat_platform(platform) {
                    self.channel(platform, source).known = true;
                }
            }
        }
    }

    fn viewers(&mut self, viewers: Viewers) {
        let items: Vec<ViewerItem> = viewers
            .items
            .into_iter()
            .filter(|item| is_chat_platform(&item.platform))
            .collect();
        let total = viewer_total(viewers.total, &items);
        self.totals.push((viewers.t, total));
        for item in &items {
            let reports_audience = item.reports_audience();
            let counted = item.counted();
            let channel = self.channel(&item.platform, &item.source);
            channel.known = true;
            channel.reports_audience |= reports_audience;
            if let Some(viewers) = counted {
                channel.viewers = channel.viewers.saturating_add(viewers);
                channel.readings += 1;
            }
        }
        let Some(total) = total else { return };
        let (peak, _) = self.peak.unwrap_or((0, 0));
        let higher = self.peak.is_none() || total > peak;
        if higher {
            self.peak = Some((total, viewers.t));
            self.peak_by_platform.clear();
        }
        if higher || (total == peak && self.peak_by_platform.is_empty()) {
            for item in &items {
                if let Some(viewers) = item.counted() {
                    *self
                        .peak_by_platform
                        .entry(item.platform.clone())
                        .or_default() += viewers;
                }
            }
        }
    }

    fn alert(&mut self, alert: Alert) {
        *self.alerts.entry(alert.alert_kind.clone()).or_default() += 1;
        let amount = alert.amount.filter(|a| a.is_finite()).unwrap_or(0.0);
        match alert.alert_kind.as_str() {
            "bits" => self.bits += amount,
            "raid" => self.raid_viewers += amount,
            "follow" => match alert.source {
                _ if !is_chat_platform(&alert.platform) => self.aggregator_follows += 1,
                Some(source) => self.channel(&alert.platform, &source).follows += 1,
                None => {
                    *self.unassigned_follows.entry(alert.platform).or_default() += 1;
                }
            },
            _ => {}
        }
    }

    fn followers_gained(&mut self) -> Option<i64> {
        for (platform, follows) in std::mem::take(&mut self.unassigned_follows) {
            let mut known = self
                .channels
                .iter_mut()
                .filter(|((id, _), channel)| *id == platform && channel.known);
            // Two channels on one platform leave the follow without an owner.
            if let (Some((_, channel)), None) = (known.next(), known.next()) {
                channel.follows += follows;
            }
        }
        let mut measured = false;
        let mut gains = Vec::new();
        for channel in self.channels.values() {
            if channel.follower_readings >= 2 {
                measured = true;
                gains.push(channel.last_followers - channel.first_followers);
            } else if channel.follows > 0 {
                gains.push(channel.follows);
            }
        }
        // A platform's counter already includes the follows an aggregator repeats.
        if !measured && self.aggregator_follows > 0 {
            gains.push(self.aggregator_follows);
        }
        (!gains.is_empty()).then(|| gains.iter().sum())
    }

    fn viewer_summary(&self, started_at: u64, ended_at: u64) -> Option<ViewerSummary> {
        let (peak, peak_at) = self.peak?;
        let known: Vec<u64> = self.totals.iter().filter_map(|(_, total)| *total).collect();
        let mut avg_by_platform = BTreeMap::new();
        for ((platform, _), channel) in &self.channels {
            if channel.readings == 0 {
                continue;
            }
            // Counters without a status report nothing while a channel is offline.
            let readings = if channel.reports_audience {
                channel.readings
            } else {
                self.totals.len() as u64
            };
            *avg_by_platform.entry(platform.clone()).or_default() +=
                channel.viewers as f64 / readings as f64;
        }
        for avg in avg_by_platform.values_mut() {
            *avg = two_decimals(*avg);
        }
        Some(ViewerSummary {
            peak,
            peak_at,
            avg: two_decimals(known.iter().sum::<u64>() as f64 / known.len() as f64),
            peak_by_platform: self.peak_by_platform.clone(),
            avg_by_platform,
            curve: curve(&self.totals, started_at, ended_at),
        })
    }

    fn finish(mut self, id: &str) -> Option<LiveSummary> {
        let meta = self.meta.take()?;
        let started_at = meta.started_at;
        let last_activity = self
            .last_sample
            .into_iter()
            .chain(self.totals.last().map(|(t, _)| *t))
            .max()
            .unwrap_or(started_at);
        // Recovery closes an interrupted live at the next launch, which can be days later.
        let ended_at = match &self.end {
            Some(end) if !end.recovered => end.ended_at,
            _ => last_activity,
        }
        .max(started_at);
        let viewers = self.viewer_summary(started_at, ended_at);
        let (title, categories) = stream_info(&self.info, started_at, ended_at);
        Some(LiveSummary {
            id: id.to_owned(),
            started_at,
            ended_at,
            air_sec: self.air_ms / 1000,
            mode: meta.mode,
            platforms: serde_json::from_value(meta.platforms).unwrap_or_default(),
            title,
            categories,
            viewers,
            chat: self.chat,
            followers_gained: self.followers_gained(),
            alerts: self.alerts,
            bits: self.bits as u64,
            raid_viewers: self.raid_viewers as u64,
            recorded: self.recorded,
            recording_deleted: false,
            pinned: false,
        })
    }
}

/// Rounding down keeps the whole number the report shows when it rounds the full average.
fn two_decimals(value: f64) -> f64 {
    (value * 100.0).floor() / 100.0
}

fn curve(totals: &[(u64, Option<u64>)], started_at: u64, ended_at: u64) -> Vec<Option<u64>> {
    let span = ended_at.saturating_sub(started_at).max(1);
    let points = (span / 60_000).clamp(1, CURVE_POINTS);
    let mut buckets = vec![(0_u64, 0_u64); points as usize];
    for (t, total) in totals {
        let Some(total) = total else { continue };
        let index = t.saturating_sub(started_at).min(span - 1) * points / span;
        let bucket = &mut buckets[index as usize];
        bucket.0 = bucket.0.saturating_add(*total);
        bucket.1 += 1;
    }
    buckets
        .into_iter()
        .map(|(sum, count)| (count > 0).then(|| (sum + count / 2) / count))
        .collect()
}

/// The title that stayed the longest, and the time spent in each category.
fn stream_info(
    info: &[Info],
    started_at: u64,
    ended_at: u64,
) -> (Option<String>, Vec<CategoryTime>) {
    let mut titles: Vec<(String, u64)> = Vec::new();
    let mut categories: Vec<(String, u64)> = Vec::new();
    let add = |list: &mut Vec<(String, u64)>, name: Option<&str>, ms: u64| {
        let Some(name) = name.map(str::trim).filter(|name| !name.is_empty()) else {
            return;
        };
        let key = name.to_lowercase();
        match list
            .iter_mut()
            .find(|(known, _)| known.to_lowercase() == key)
        {
            Some(entry) => {
                // What the platform answers comes after what was typed in Corneta.
                entry.0 = name.to_owned();
                entry.1 += ms;
            }
            None => list.push((name.to_owned(), ms)),
        }
    };
    let (mut title, mut category) = (None, None);
    for (index, item) in info.iter().enumerate() {
        title = item.title.as_deref().or(title);
        category = item.category.as_deref().or(category);
        let from = if index == 0 { started_at } else { item.t };
        let to = info.get(index + 1).map_or(ended_at, |next| next.t);
        let ms = to.min(ended_at).saturating_sub(from.max(started_at));
        add(&mut titles, title, ms);
        add(&mut categories, category, ms);
    }
    let longest_first = |list: &mut Vec<(String, u64)>| {
        list.sort_by_key(|(_, ms)| std::cmp::Reverse(*ms));
    };
    longest_first(&mut titles);
    longest_first(&mut categories);
    let real = categories
        .iter()
        .filter(|(_, ms)| *ms >= MIN_CATEGORY_MS)
        .count();
    categories.truncate(real.max(1));
    (
        titles
            .into_iter()
            .next()
            .map(|(title, _)| title.chars().take(MAX_TITLE_CHARS).collect()),
        categories
            .into_iter()
            .map(|(name, ms)| CategoryTime {
                name,
                sec: ms / 1000,
            })
            .collect(),
    )
}

struct Journal {
    /// None when the file holds no live.
    summary: Option<LiveSummary>,
    /// The running live has no end yet.
    ended: bool,
}

fn read_journal(path: &Path) -> io::Result<Journal> {
    let id = path
        .file_stem()
        .and_then(|id| id.to_str())
        .unwrap_or_default();
    let file = File::open(path)?.take(domain::MAX_SESSION_BYTES + domain::TAIL_BYTES);
    let mut reader = BufReader::with_capacity(64 * 1024, file);
    let mut summarizer = Summarizer::default();
    let mut line = Vec::new();
    loop {
        line.clear();
        if reader.read_until(b'\n', &mut line)? == 0 {
            return Ok(Journal {
                ended: summarizer.end.is_some(),
                summary: summarizer.finish(id),
            });
        }
        summarizer.line(&line);
    }
}

static WRITES: Mutex<()> = Mutex::new(());

fn writing() -> std::sync::MutexGuard<'static, ()> {
    WRITES.lock().unwrap_or_else(|error| error.into_inner())
}

fn id_of(line: &str) -> Option<String> {
    #[derive(Deserialize)]
    struct Id {
        id: String,
    }
    serde_json::from_str::<Id>(line).ok().map(|entry| entry.id)
}

/// An unreadable file is an error, never an empty history: the next save would replace it.
fn read_lines(dir: &Path) -> io::Result<Vec<String>> {
    let file = match File::open(dir.join(FILE_NAME)) {
        Ok(file) => file,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(error) => return Err(error),
    };
    let mut bytes = Vec::new();
    file.take(MAX_BYTES + 1).read_to_end(&mut bytes)?;
    if bytes.len() as u64 > MAX_BYTES {
        return Err(io::ErrorKind::FileTooLarge.into());
    }
    Ok(String::from_utf8_lossy(&bytes)
        .lines()
        .filter(|line| !line.trim().is_empty())
        .map(str::to_owned)
        .collect())
}

fn write_lines(dir: &Path, lines: &[String]) -> io::Result<()> {
    crate::config::replace_file(&dir.join(FILE_NAME), |file| {
        for line in lines {
            writeln!(file, "{line}")?;
        }
        Ok(())
    })
}

/// Every saved summary, newest first.
pub fn load(dir: &Path) -> io::Result<Vec<LiveSummary>> {
    let mut summaries: Vec<LiveSummary> = read_lines(dir)?
        .iter()
        .filter_map(|line| serde_json::from_str(line).ok())
        .filter(|summary: &LiveSummary| domain::valid_session_id(&summary.id))
        .collect();
    summaries.sort_by_key(|summary| std::cmp::Reverse(summary.started_at));
    Ok(summaries)
}

pub fn pinned_in(lives: &[LiveSummary]) -> HashSet<String> {
    ids_of(lives, |live| live.pinned)
}

pub fn without_recording(lives: &[LiveSummary]) -> HashSet<String> {
    ids_of(lives, |live| live.recording_deleted)
}

fn ids_of(lives: &[LiveSummary], which: impl Fn(&LiveSummary) -> bool) -> HashSet<String> {
    let lives = lives.iter().filter(|live| which(live));
    lives.map(|live| live.id.clone()).collect()
}

fn insert_missing(dir: &Path, summaries: Vec<(PathBuf, LiveSummary)>) -> io::Result<()> {
    let _writing = writing();
    let mut lines = read_lines(dir)?;
    let saved: HashSet<String> = lines.iter().filter_map(|line| id_of(line)).collect();
    let before = lines.len();
    for (journal, summary) in summaries {
        // The user can delete a live while its journal is being summarized.
        if !saved.contains(&summary.id) && journal.is_file() {
            lines.push(serde_json::to_string(&summary)?);
        }
    }
    if lines.len() == before {
        return Ok(());
    }
    write_lines(dir, &lines)
}

/// Saves the summary of one live. A file that holds no live has nothing to save.
pub fn save(dir: &Path, journal: &Path) -> io::Result<()> {
    match read_journal(journal)?.summary {
        Some(summary) => insert_missing(dir, vec![(journal.to_path_buf(), summary)]),
        None => Ok(()),
    }
}

/// Every finished live, newest first, after saving the summaries still missing.
pub fn list(dir: &Path) -> io::Result<Vec<LiveSummary>> {
    let saved = load(dir)?;
    let known: HashSet<&str> = saved.iter().map(|summary| summary.id.as_str()).collect();
    let mut missing = Vec::new();
    for entry in std::fs::read_dir(dir)?.flatten() {
        let path = entry.path();
        let id = path.file_stem().and_then(|id| id.to_str());
        if !domain::is_session_file(&path) || id.is_none_or(|id| known.contains(id)) {
            continue;
        }
        // One damaged report must not hide the other lives.
        if let Ok(Journal {
            summary: Some(summary),
            ended: true,
        }) = read_journal(&path)
        {
            missing.push((path, summary));
        }
    }
    if missing.is_empty() {
        return Ok(saved);
    }
    insert_missing(dir, missing)?;
    load(dir)
}

pub fn set_pinned(dir: &Path, id: &str, pinned: bool) -> io::Result<()> {
    set_flag(dir, id, "pinned", pinned)
}

pub fn set_recording_deleted(dir: &Path, id: &str) -> io::Result<()> {
    set_flag(dir, id, "recordingDeleted", true)
}

/// Only the changed line is rewritten, so fields from a newer version survive.
fn set_flag(dir: &Path, id: &str, flag: &str, on: bool) -> io::Result<()> {
    let _writing = writing();
    let mut lines = read_lines(dir)?;
    let mut found = false;
    for line in &mut lines {
        if id_of(line).as_deref() != Some(id) {
            continue;
        }
        let mut entry: serde_json::Map<String, Value> = serde_json::from_str(line)?;
        if on {
            entry.insert(flag.into(), true.into());
        } else {
            entry.remove(flag);
        }
        *line = serde_json::to_string(&entry)?;
        found = true;
    }
    if !found {
        return Err(io::ErrorKind::NotFound.into());
    }
    write_lines(dir, &lines)
}

pub fn remove(dir: &Path, id: &str) -> io::Result<()> {
    let _writing = writing();
    let mut lines = read_lines(dir)?;
    let before = lines.len();
    lines.retain(|line| id_of(line).as_deref() != Some(id));
    if lines.len() == before {
        return Ok(());
    }
    write_lines(dir, &lines)
}

#[cfg(test)]
mod tests;
