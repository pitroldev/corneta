//! Recent chat, and which chats of it the stream overlay shows. Every other reader gets all of them.
use super::{source_label, ChatMessage};
use crate::config::Settings;
use serde_json::{json, Value};
use std::collections::{HashSet, VecDeque};

pub(super) const CAP: usize = 200;
const STREAM_LINES: usize = 40;

#[derive(Clone, PartialEq)]
struct Channel {
    id: String,
    platform: String,
    label: String,
}

/// One lock covers the messages and the hidden chats: a line cannot reach the overlay after its chat
/// was hidden and cleared there.
#[derive(Default)]
pub(super) struct Recent {
    messages: VecDeque<ChatMessage>,
    /// Source IDs the streamer keeps off the stream.
    hidden: HashSet<String>,
    /// Messages carry the label their connection started with, which a rename does not change.
    connected: Vec<Channel>,
    current: Vec<Channel>,
}

/// An event for the overlay page, by name.
pub(super) type StreamEvent = (&'static str, Value);

fn channels(settings: &Settings) -> Vec<Channel> {
    settings
        .chat_sources
        .iter()
        .map(|source| Channel {
            id: source.id.clone(),
            platform: source.platform.clone(),
            label: source_label(source),
        })
        .collect()
}

impl Recent {
    pub(super) fn hides_any(&self) -> bool {
        !self.hidden.is_empty()
    }

    /// Two sources can share a label; hiding either one hides it, so nothing hidden slips through.
    pub(super) fn shows(&self, platform: &str, source: &str) -> bool {
        self.hidden.is_empty()
            || !self
                .connected
                .iter()
                .chain(&self.current)
                .any(|c| c.platform == platform && c.label == source && self.hidden.contains(&c.id))
    }

    /// Records a message and tells whether the stream overlay gets it.
    pub(super) fn add(&mut self, msg: &ChatMessage) -> bool {
        let on_stream = self.shows(&msg.platform, &msg.source)
            && !(msg.dedup_key.is_some()
                && self.messages.iter().any(|kept| {
                    kept.dedup_key == msg.dedup_key
                        && kept.platform == msg.platform
                        && self.shows(&kept.platform, &kept.source)
                }));
        if msg.stream_copy && !on_stream {
            return false;
        }
        if self.messages.len() >= CAP {
            self.messages.remove(self.oldest());
        }
        self.messages.push_back(msg.clone());
        on_stream
    }

    /// The message to drop for a new one: a busy hidden chat must not push out the shown lines.
    fn oldest(&self) -> usize {
        let shown = |m: &&ChatMessage| self.shows(&m.platform, &m.source);
        if self.hidden.is_empty() || self.messages.iter().filter(shown).count() > STREAM_LINES {
            return 0;
        }
        self.messages.iter().position(|m| !shown(&m)).unwrap_or(0)
    }

    pub(super) fn find(&self, id: &str) -> Option<ChatMessage> {
        self.messages
            .iter()
            .rev()
            .find(|m| m.id == id && !m.system)
            .cloned()
    }

    pub(super) fn tail(&self, limit: usize) -> Vec<ChatMessage> {
        last(self.messages.iter().filter(|m| !m.stream_copy), limit)
    }

    /// What the overlay shows when a page connects.
    pub(super) fn stream_tail(&self) -> Vec<ChatMessage> {
        let mut shared = HashSet::new();
        last(
            self.messages
                .iter()
                .filter(|m| self.shows(&m.platform, &m.source))
                .filter(|m| {
                    m.dedup_key
                        .as_ref()
                        .is_none_or(|key| shared.insert((&m.platform, key)))
                }),
            STREAM_LINES,
        )
    }

    pub(super) fn remove(&mut self, matches: impl Fn(&ChatMessage) -> bool) {
        self.messages.retain(|m| !matches(m));
    }

    pub(super) fn clear(&mut self) {
        self.messages.clear();
    }

    /// New connections are about to start with the labels in `settings`.
    pub(super) fn connect(&mut self, settings: &Settings) -> Vec<StreamEvent> {
        self.current = channels(settings);
        let known = &self.current;
        self.connected
            .retain(|old| known.iter().any(|new| new.id == old.id));
        for channel in known {
            if !self.connected.contains(channel) {
                self.connected.push(channel.clone());
            }
        }
        self.hide(settings.overlay_chat_hidden.iter().cloned().collect())
    }

    /// Settings changed under running connections. A hidden chat that was removed stays off the
    /// stream until its connection ends.
    pub(super) fn follow(&mut self, settings: &Settings) -> Vec<StreamEvent> {
        self.current = channels(settings);
        let mut hidden: HashSet<String> = settings.overlay_chat_hidden.iter().cloned().collect();
        hidden.extend(
            self.hidden
                .iter()
                .filter(|id| !self.current.iter().any(|c| &c.id == *id))
                .cloned(),
        );
        self.hide(hidden)
    }

    fn hide(&mut self, hidden: HashSet<String>) -> Vec<StreamEvent> {
        let shown_again = self.hidden.iter().any(|id| !hidden.contains(id));
        let gone: HashSet<String> = hidden.difference(&self.hidden).cloned().collect();
        self.hidden = hidden;
        if shown_again {
            return vec![("snapshot", json!(self.stream_tail()))];
        }
        let mut labels: Vec<(&str, &str)> = self
            .connected
            .iter()
            .chain(&self.current)
            .filter(|c| gone.contains(&c.id))
            .map(|c| (c.platform.as_str(), c.label.as_str()))
            .collect();
        labels.sort_unstable();
        labels.dedup();
        labels
            .into_iter()
            .map(|(platform, source)| {
                let all = json!({ "scope": "all", "platform": platform, "source": source });
                ("delete", all)
            })
            .collect()
    }
}

fn last<'a>(lines: impl Iterator<Item = &'a ChatMessage>, limit: usize) -> Vec<ChatMessage> {
    let lines: Vec<&ChatMessage> = lines.collect();
    lines[lines.len().saturating_sub(limit)..]
        .iter()
        .map(|m| (*m).clone())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::ChatSource;

    fn source(id: &str, platform: &str, name: &str) -> ChatSource {
        ChatSource {
            id: id.into(),
            platform: platform.into(),
            value: format!("{id}-channel"),
            name: name.into(),
            enabled: true,
            has_send_token: false,
        }
    }

    fn settings(sources: Vec<ChatSource>, hidden: &[&str]) -> Settings {
        Settings {
            chat_sources: sources,
            overlay_chat_hidden: hidden.iter().map(ToString::to_string).collect(),
            ..Default::default()
        }
    }

    fn line(id: &str, platform: &str, source: &str) -> ChatMessage {
        ChatMessage {
            id: id.into(),
            platform: platform.into(),
            source: source.into(),
            text: id.into(),
            ..Default::default()
        }
    }

    fn shared(id: &str, source: &str, copy: bool) -> ChatMessage {
        ChatMessage {
            dedup_key: Some("shared-1".into()),
            stream_copy: copy,
            ..line(id, "twitch", source)
        }
    }

    fn ids(lines: &[ChatMessage]) -> Vec<&str> {
        lines.iter().map(|m| m.id.as_str()).collect()
    }

    fn two_chats() -> Vec<ChatSource> {
        vec![source("a", "twitch", "Main"), source("b", "kick", "Second")]
    }

    #[test]
    fn hiding_a_chat_clears_only_its_lines_and_showing_it_brings_them_back() {
        let mut recent = Recent::default();
        assert!(recent.connect(&settings(two_chats(), &[])).is_empty());
        assert!(recent.add(&line("1", "twitch", "Main")));
        assert!(recent.add(&line("2", "kick", "Second")));

        let events = recent.follow(&settings(two_chats(), &["b"]));
        assert_eq!(
            events,
            [(
                "delete",
                json!({ "scope": "all", "platform": "kick", "source": "Second" })
            )]
        );
        assert!(!recent.add(&line("3", "kick", "Second")));
        assert!(recent.add(&line("4", "twitch", "Main")));
        assert_eq!(ids(&recent.stream_tail()), ["1", "4"]);
        assert_eq!(ids(&recent.tail(CAP)), ["1", "2", "3", "4"]);

        let events = recent.follow(&settings(two_chats(), &[]));
        assert_eq!(events.len(), 1);
        assert_eq!(events[0].0, "snapshot");
        assert_eq!(events[0].1.as_array().unwrap().len(), 4);
        assert!(recent.follow(&settings(two_chats(), &[])).is_empty());
    }

    #[test]
    fn a_hidden_chat_stays_hidden_after_a_rename_or_a_removal() {
        let mut recent = Recent::default();
        recent.connect(&settings(two_chats(), &["b"]));
        let renamed = vec![
            source("a", "twitch", "Main"),
            source("b", "kick", "Renamed"),
        ];
        recent.follow(&settings(renamed.clone(), &["b"]));
        assert!(!recent.shows("kick", "Second"));
        assert!(!recent.shows("kick", "Renamed"));

        recent.follow(&settings(vec![source("a", "twitch", "Main")], &[]));
        assert!(!recent.shows("kick", "Second"));

        recent.connect(&settings(vec![source("a", "twitch", "Main")], &[]));
        assert!(!recent.hides_any());
    }

    #[test]
    fn the_same_name_on_another_platform_is_another_chat() {
        let mut recent = Recent::default();
        let sources = vec![source("a", "twitch", "Same"), source("b", "kick", "Same")];
        recent.connect(&settings(sources, &["b"]));
        assert!(recent.shows("twitch", "Same"));
        assert!(!recent.shows("kick", "Same"));
        assert!(recent.shows("twitch", "unknown"));
    }

    #[test]
    fn a_shared_message_reaches_the_stream_through_the_chat_that_is_shown() {
        let sources = vec![
            source("mine", "twitch", "Mine"),
            source("friend", "twitch", "Friend"),
        ];
        let mut recent = Recent::default();
        recent.connect(&settings(sources.clone(), &["friend"]));
        assert!(!recent.add(&shared("1", "Friend", false)));
        assert!(recent.add(&shared("2", "Mine", true)));
        assert!(!recent.add(&shared("3", "Mine", true)));
        assert_eq!(ids(&recent.stream_tail()), ["2"]);
        assert_eq!(ids(&recent.tail(CAP)), ["1"]);

        recent.follow(&settings(sources, &[]));
        assert_eq!(ids(&recent.stream_tail()), ["1"]);
    }

    #[test]
    fn a_copy_delivered_before_the_first_message_is_not_shown_twice() {
        let sources = vec![
            source("mine", "twitch", "Mine"),
            source("other", "twitch", "Other"),
        ];
        let mut recent = Recent::default();
        recent.connect(&settings(sources, &[]));
        assert!(recent.add(&shared("copy", "Other", true)));
        assert!(!recent.add(&shared("first", "Mine", false)));
        assert_eq!(ids(&recent.stream_tail()), ["copy"]);
        assert_eq!(ids(&recent.tail(CAP)), ["first"]);
    }

    #[test]
    fn a_busy_hidden_chat_does_not_empty_the_overlay() {
        let mut recent = Recent::default();
        recent.connect(&settings(two_chats(), &["b"]));
        recent.add(&line("kept", "twitch", "Main"));
        for i in 0..CAP * 2 {
            recent.add(&line(&format!("hidden-{i}"), "kick", "Second"));
        }
        assert_eq!(ids(&recent.stream_tail()), ["kept"]);
        assert_eq!(recent.tail(CAP + 1).len(), CAP);
        for i in 0..CAP {
            recent.add(&line(&i.to_string(), "twitch", "Main"));
        }
        assert_eq!(recent.tail(CAP + 1).len(), CAP);
        assert_eq!(recent.stream_tail().len(), STREAM_LINES);
    }
}
