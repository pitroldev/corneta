//! The broadcast Corneta opens on Instagram for each live.
//! https://developers.facebook.com/documentation/instagram-platform/live-api/get-started
//!
//! Instagram shows nothing until a broadcast is started, takes the start only once video arrives,
//! and never starts again one that ended.

use std::time::Duration;

use super::graph::GraphError;
use crate::i18n::Msg;
use crate::platforms::provider::Attended;

#[derive(Clone, Debug, PartialEq, Eq)]
pub(super) struct Created {
    pub(super) id: String,
    pub(super) url: String,
    pub(super) key: String,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum State {
    /// Only the account sees it.
    Preview,
    Started,
    /// On the air without video.
    Interrupted,
    Over,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) struct Reading {
    pub(super) state: State,
    /// Video arrives and the broadcast can start.
    pub(super) ready: bool,
}

pub(super) trait Remote {
    fn create(&self, account: &str, title: &str) -> Result<Created, GraphError>;
    fn read(&self, id: &str) -> Result<Reading, GraphError>;
    fn start(&self, id: &str) -> Result<(), GraphError>;
    fn end(&self, id: &str) -> Result<(), GraphError>;
}

/// Keeps the ID of the open broadcast across a crash, for the next live to end it.
pub(super) trait Store {
    fn read(&self) -> Option<String>;
    fn write(&self, id: &str);
    fn clear(&self);
}

struct Open {
    id: String,
    generation: u64,
    state: State,
}

pub(super) struct Broadcasts {
    open: Option<Open>,
}

impl Broadcasts {
    pub(super) const fn new() -> Self {
        Self { open: None }
    }

    /// `current` is whether the live this is for still runs.
    pub(super) fn open(
        &mut self,
        generation: u64,
        current: impl Fn() -> bool,
        store: &impl Store,
        remote: &impl Remote,
        account: &str,
        title: &str,
    ) -> Result<Created, GraphError> {
        let left = self.open.take().map(|open| open.id);
        if let Some(id) = left.or_else(|| store.read()) {
            if let Err(error) = remote.end(&id) {
                log::warn!("instagram: an earlier broadcast was not ended: {error:?}");
            }
        }
        if !current() {
            return Err(GraphError::Cancelled);
        }
        let created = match remote.create(account, title) {
            // Meta publishes no limit for the title, and a live without one beats no live.
            Err(GraphError::Refused(_)) if !title.is_empty() => remote.create(account, "")?,
            created => created?,
        };
        store.write(&created.id);
        self.open = Some(Open {
            id: created.id.clone(),
            generation,
            state: State::Preview,
        });
        if !current() {
            let _ = self.close(generation, store, Some(remote));
            return Err(GraphError::Cancelled);
        }
        Ok(created)
    }

    /// Ends the broadcast of that live. After an error, the next live ends it.
    pub(super) fn close(
        &mut self,
        generation: u64,
        store: &impl Store,
        remote: Option<&impl Remote>,
    ) -> Result<(), GraphError> {
        let Some(open) = self.open_in(generation) else {
            return Ok(());
        };
        match remote
            .ok_or(GraphError::SignIn)
            .and_then(|remote| remote.end(&open.id))
        {
            Ok(()) | Err(GraphError::NotFound) => {
                store.clear();
                self.open = None;
                Ok(())
            }
            Err(error) => Err(error),
        }
    }

    fn open_in(&self, generation: u64) -> Option<&Open> {
        self.open
            .as_ref()
            .filter(|open| open.generation == generation)
    }

    pub(super) fn id(&self, generation: u64) -> Option<String> {
        self.open_in(generation).map(|open| open.id.clone())
    }

    pub(super) fn saw(&mut self, id: &str, state: State) {
        if let Some(open) = self.open.as_mut().filter(|open| open.id == id) {
            open.state = state;
        }
    }

    /// What Instagram last said of the open broadcast.
    pub(super) fn state(&self) -> Option<State> {
        self.open.as_ref().map(|open| open.state)
    }
}

/// Why a broadcast is over while the live still sends to it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum Over {
    Ended,
    /// Instagram did not let it go on the air.
    Refused(GraphError),
}

impl Over {
    pub(super) fn message(self) -> String {
        match self {
            Self::Ended => Msg::InstagramEnded.now(),
            Self::Refused(error) => error.message(),
        }
    }
}

const TICK: Duration = Duration::from_secs(1);

/// How long to wait before reading the broadcast again; None waits for video. Meta takes about 200
/// requests an hour from each person.
fn read_every(on_air: bool, flowing: bool, since_change: Duration) -> Option<Duration> {
    let changing = since_change < Duration::from_secs(60);
    let seconds = match (on_air, flowing) {
        (false, false) => return None,
        (false, true) if changing => 2,
        (false, true) => 20,
        // An ended broadcast drops the connection a moment before it reads as ended.
        (true, false) if changing => 5,
        (true, _) => 60,
    };
    Some(Duration::from_secs(seconds))
}

/// Puts the broadcast on the air when its video arrives, and watches it from there. None when the
/// live ends first.
pub(super) fn attend(
    id: &str,
    remote: &impl Remote,
    live: &dyn Attended,
    clock: impl Fn() -> Duration,
    mut saw: impl FnMut(State),
) -> Option<Over> {
    let mut on_air = false;
    let mut flowing = false;
    let mut changed = clock();
    let mut last_read = None;
    while live.wait(TICK) {
        let now = clock();
        if live.is_flowing() != flowing {
            flowing = !flowing;
            changed = now;
            last_read = None;
        }
        let Some(every) = read_every(on_air, flowing, now.saturating_sub(changed)) else {
            continue;
        };
        if last_read.is_some_and(|last| now.saturating_sub(last) < every) {
            continue;
        }
        last_read = Some(now);
        let state = match remote.read(id) {
            Ok(Reading {
                state: State::Preview,
                ready,
            }) => {
                if !ready {
                    continue;
                }
                match remote.start(id) {
                    Ok(()) => State::Started,
                    Err(error) if error.needs_the_user() => return Some(Over::Refused(error)),
                    Err(error) => {
                        log::warn!("instagram: the broadcast did not start yet: {error:?}");
                        continue;
                    }
                }
            }
            Ok(reading) => reading.state,
            Err(GraphError::NotFound) if on_air => State::Over,
            Err(error) if !on_air && error.needs_the_user() => {
                return Some(Over::Refused(error));
            }
            Err(error) => {
                log::debug!("instagram: broadcast state unavailable: {error:?}");
                continue;
            }
        };
        saw(state);
        if state == State::Over {
            return Some(Over::Ended);
        }
        on_air = true;
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::{Cell, RefCell};

    #[derive(Default)]
    struct MemoryStore(RefCell<Option<String>>);

    impl Store for MemoryStore {
        fn read(&self) -> Option<String> {
            self.0.borrow().clone()
        }
        fn write(&self, id: &str) {
            *self.0.borrow_mut() = Some(id.into());
        }
        fn clear(&self) {
            *self.0.borrow_mut() = None;
        }
    }

    struct FakeRemote {
        calls: RefCell<Vec<String>>,
        create: RefCell<Vec<Result<&'static str, GraphError>>>,
        reading: Cell<Result<Reading, GraphError>>,
        start: Cell<Result<(), GraphError>>,
        end: Cell<Result<(), GraphError>>,
    }

    impl Default for FakeRemote {
        fn default() -> Self {
            Self {
                calls: RefCell::default(),
                create: RefCell::default(),
                reading: Cell::new(Ok(Reading {
                    state: State::Preview,
                    ready: false,
                })),
                start: Cell::new(Ok(())),
                end: Cell::new(Ok(())),
            }
        }
    }

    impl FakeRemote {
        fn creating(answers: &[Result<&'static str, GraphError>]) -> Self {
            Self {
                create: RefCell::new(answers.to_vec()),
                ..Default::default()
            }
        }
        fn log(&self, call: String) {
            self.calls.borrow_mut().push(call);
        }
        fn taken(&self) -> Vec<String> {
            self.calls.take()
        }
        fn reads(&self) -> usize {
            self.taken().iter().filter(|call| *call == "read").count()
        }
    }

    impl Remote for FakeRemote {
        fn create(&self, account: &str, title: &str) -> Result<Created, GraphError> {
            self.log(format!("create {account} {title:?}"));
            self.create.borrow_mut().remove(0).map(|id| Created {
                id: id.into(),
                url: "rtmps://ingest.example.test/rtmp/".into(),
                key: "synthetic".into(),
            })
        }
        fn read(&self, _id: &str) -> Result<Reading, GraphError> {
            self.log("read".into());
            self.reading.get()
        }
        fn start(&self, id: &str) -> Result<(), GraphError> {
            self.log(format!("start {id}"));
            if self.start.get().is_ok() {
                self.reading.set(Ok(Reading {
                    state: State::Started,
                    ready: false,
                }));
            }
            self.start.get()
        }
        fn end(&self, id: &str) -> Result<(), GraphError> {
            self.log(format!("end {id}"));
            self.end.get()
        }
    }

    #[test]
    fn a_live_ends_the_broadcast_a_crash_left_and_then_its_own() {
        let store = MemoryStore::default();
        store.write("old");
        let remote = FakeRemote::creating(&[Ok("new")]);
        let mut broadcasts = Broadcasts::new();
        let created = broadcasts
            .open(7, || true, &store, &remote, "178", "Título")
            .unwrap();
        assert_eq!(created.id, "new");
        assert_eq!(remote.taken(), ["end old", "create 178 \"Título\""]);
        assert_eq!(store.read().as_deref(), Some("new"));
        assert_eq!(broadcasts.id(7).as_deref(), Some("new"));
        assert_eq!(broadcasts.id(6), None);

        // A stop that arrives late, from the live before this one.
        broadcasts.close(6, &store, Some(&remote)).unwrap();
        assert!(remote.taken().is_empty());

        remote.end.set(Err(GraphError::Unreachable));
        assert_eq!(
            broadcasts.close(7, &store, Some(&remote)),
            Err(GraphError::Unreachable)
        );
        assert_eq!(store.read().as_deref(), Some("new"));
        remote.end.set(Ok(()));
        broadcasts.close(7, &store, Some(&remote)).unwrap();
        assert_eq!((store.read(), broadcasts.id(7)), (None, None));
    }

    #[test]
    fn signing_out_keeps_the_broadcast_to_end_later() {
        let store = MemoryStore::default();
        let remote = FakeRemote::creating(&[Ok("new")]);
        let mut broadcasts = Broadcasts::new();
        broadcasts
            .open(1, || true, &store, &remote, "178", "")
            .unwrap();
        let signed_out: Option<&FakeRemote> = None;
        assert_eq!(
            broadcasts.close(1, &store, signed_out),
            Err(GraphError::SignIn)
        );
        assert_eq!(store.read().as_deref(), Some("new"));
    }

    #[test]
    fn a_refused_title_does_not_stop_the_live() {
        let store = MemoryStore::default();
        let remote = FakeRemote::creating(&[Err(GraphError::Refused(400)), Ok("new")]);
        let mut broadcasts = Broadcasts::new();
        broadcasts
            .open(1, || true, &store, &remote, "178", "long")
            .unwrap();
        assert_eq!(remote.taken(), ["create 178 \"long\"", "create 178 \"\""]);

        for error in [GraphError::NotEligible, GraphError::Unreachable] {
            let remote = FakeRemote::creating(&[Err(error)]);
            let opened =
                Broadcasts::new().open(1, || true, &MemoryStore::default(), &remote, "178", "long");
            assert_eq!(opened, Err(error));
        }
    }

    #[test]
    fn a_live_stopped_while_it_opens_leaves_nothing_behind() {
        let store = MemoryStore::default();
        let remote = FakeRemote::creating(&[Ok("new")]);
        let asked = Cell::new(0);
        let current = || {
            asked.set(asked.get() + 1);
            asked.get() == 1
        };
        let mut broadcasts = Broadcasts::new();
        assert_eq!(
            broadcasts.open(1, current, &store, &remote, "178", ""),
            Err(GraphError::Cancelled)
        );
        assert_eq!(remote.taken(), ["create 178 \"\"", "end new"]);
        assert_eq!((store.read(), broadcasts.id(1)), (None, None));
    }

    /// A live whose clock moves with its waits. `at` changes the world at a second.
    struct FakeLive<At> {
        now: Cell<u64>,
        lasts: u64,
        flowing: Cell<bool>,
        at: At,
    }

    impl<At: Fn(u64, &Cell<bool>)> Attended for FakeLive<At> {
        fn is_flowing(&self) -> bool {
            self.flowing.get()
        }
        fn wait(&self, duration: Duration) -> bool {
            self.now.set(self.now.get() + duration.as_secs());
            (self.at)(self.now.get(), &self.flowing);
            self.now.get() <= self.lasts
        }
    }

    fn watch(
        remote: &FakeRemote,
        lasts: u64,
        at: impl Fn(u64, &Cell<bool>),
    ) -> (Option<Over>, Vec<State>, u64) {
        let live = FakeLive {
            now: Cell::new(0),
            lasts,
            flowing: Cell::new(false),
            at,
        };
        let mut seen = Vec::new();
        let over = attend(
            "b1",
            remote,
            &live,
            || Duration::from_secs(live.now.get()),
            |state| seen.push(state),
        );
        (over, seen, live.now.get())
    }

    #[test]
    fn the_broadcast_starts_once_its_video_arrives() {
        let remote = FakeRemote::default();
        let (over, seen, _) = watch(&remote, 30, |now, flowing| {
            flowing.set(now >= 10);
            if now == 13 {
                remote.reading.set(Ok(Reading {
                    state: State::Preview,
                    ready: true,
                }));
            }
        });
        assert_eq!((over, seen), (None, vec![State::Started]));
        // Nothing is asked before there is video, and then every two seconds until it starts.
        assert_eq!(remote.taken(), ["read", "read", "read", "start b1"]);
    }

    #[test]
    fn instagram_is_asked_less_and_less() {
        let remote = FakeRemote::default();
        watch(&remote, 3_600, |now, flowing| flowing.set(now >= 1));
        assert!((180..=210).contains(&remote.reads()));

        let on_air = Ok(Reading {
            state: State::Started,
            ready: false,
        });
        remote.reading.set(on_air);
        watch(&remote, 3_600, |now, flowing| flowing.set(now >= 1));
        assert_eq!(remote.reads(), 60);
    }

    #[test]
    fn the_end_of_the_broadcast_is_noticed_when_the_connection_drops() {
        let remote = FakeRemote::default();
        let state = |state| {
            Ok(Reading {
                state,
                ready: false,
            })
        };
        remote.reading.set(state(State::Started));
        let (over, seen, ended_at) = watch(&remote, 9_999, |now, flowing| {
            flowing.set((1..3_600).contains(&now));
            match now {
                3_600 => remote.reading.set(state(State::Interrupted)),
                3_602 => remote.reading.set(state(State::Over)),
                _ => {}
            }
        });
        assert_eq!(over, Some(Over::Ended));
        assert_eq!(seen[seen.len() - 2..], [State::Interrupted, State::Over]);
        assert_eq!(ended_at, 3_605);

        remote.reading.set(state(State::Started));
        let (over, ..) = watch(&remote, 9_999, |now, flowing| {
            flowing.set(true);
            if now == 100 {
                remote.reading.set(Err(GraphError::NotFound));
            }
        });
        assert_eq!(over, Some(Over::Ended));
    }

    #[test]
    fn only_what_the_user_can_fix_gives_up_on_the_start() {
        let ready = Ok(Reading {
            state: State::Preview,
            ready: true,
        });
        let remote = FakeRemote::default();
        remote.reading.set(ready);
        remote.start.set(Err(GraphError::NotEligible));
        let (over, ..) = watch(&remote, 60, |_, flowing| flowing.set(true));
        assert_eq!(over, Some(Over::Refused(GraphError::NotEligible)));

        remote.start.set(Err(GraphError::Unreachable));
        let (over, seen, _) = watch(&remote, 60, |now, flowing| {
            flowing.set(true);
            if now == 20 {
                remote.start.set(Ok(()));
            }
        });
        assert_eq!((over, seen[0]), (None, State::Started));

        // Once on the air, a login that expired does not take the live down.
        remote.reading.set(Ok(Reading {
            state: State::Started,
            ready: false,
        }));
        let (over, ..) = watch(&remote, 600, |now, flowing| {
            flowing.set(true);
            if now == 100 {
                remote.reading.set(Err(GraphError::SignIn));
            }
        });
        assert_eq!(over, None);
    }
}
