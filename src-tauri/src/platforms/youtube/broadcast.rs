//! Durable, serialized recovery for broadcasts created by Corneta.
//!
//! Google lifecycle: https://developers.google.com/youtube/v3/live/docs/liveBroadcasts
//! Never delete automatically: a created/ready observation can become stale before the next request.
//! One that never got a signal cannot be ended either, so it is hidden and becomes the next live.

use super::error::GoogleError;
use crate::i18n::Msg;
use crate::platforms::provider::{LiveEnd, Opening};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum Error {
    Api(GoogleError),
    Vault,
    SignIn,
    Pending,
    CreationUnknown,
    Cancelled,
}

impl From<GoogleError> for Error {
    fn from(value: GoogleError) -> Self {
        Self::Api(value)
    }
}

impl Error {
    pub(super) fn message(self) -> String {
        match self {
            Self::Api(error) => error.message(),
            Self::Vault => Msg::YoutubeRecoveryVaultFailed.now(),
            Self::SignIn => Msg::StreamInfoYoutubeSignIn.now(),
            Self::Pending => Msg::YoutubeRecoveryPending.now(),
            Self::CreationUnknown => Msg::YoutubeCreationUnknown.now(),
            Self::Cancelled => Msg::YoutubeCreationCancelled.now(),
        }
    }

    /// YouTube does not accept the change. Everything else can work on another try.
    fn is_refusal(self) -> bool {
        matches!(
            self,
            Self::Api(error @ GoogleError::Http { status: 400 | 403 | 404, .. }) if !error.retryable()
        )
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum RemoteState {
    Missing,
    /// Created, and no video put it on the air.
    Unused {
        private: bool,
    },
    Live,
    Testing,
    Complete,
    Revoked,
    Starting,
}

impl RemoteState {
    /// Viewers can be there, with or without a signal arriving.
    fn on_air(self) -> bool {
        matches!(self, Self::Live | Self::Testing | Self::Starting)
    }
}

pub(super) trait Store {
    fn read(&mut self) -> Result<Option<String>, ()>;
    fn write(&mut self, value: &str) -> Result<(), ()>;
    fn clear(&mut self) -> Result<(), ()>;
}

pub(super) trait Remote {
    fn create(&mut self, title: &str) -> Result<String, Error>;
    /// Turns an unused broadcast into this live. False when YouTube has no way to.
    fn reuse(&mut self, id: &str, title: &str) -> Result<bool, Error>;
    /// Takes it off the channel page.
    fn hide(&mut self, id: &str) -> Result<(), Error>;
    /// Takes the stream back from it.
    fn release(&mut self, id: &str) -> Result<(), Error>;
    fn status(&mut self, id: &str) -> Result<RemoteState, Error>;
    fn complete(&mut self, id: &str) -> Result<RemoteState, Error>;
    fn connect(&mut self, id: &str) -> Result<(String, String), Error>;
    /// Address and key of the stream a broadcast on the air already has; it takes no other.
    fn reconnect(&mut self, id: &str) -> Result<(String, String), Error>;
    /// Gives YouTube a moment to finish what it is doing.
    fn pause(&mut self);
}

/// A broadcast on its way to the air can only be ended once it gets there.
const STARTING_LOOKS: u32 = 6;

/// YouTube answers 503 to changes in the first seconds of a broadcast.
const CHANGE_RETRIES: u32 = 3;

fn change<R: Remote, T>(
    remote: &mut R,
    ask: impl Fn(&mut R) -> Result<T, Error>,
) -> Result<T, Error> {
    let mut answer = ask(remote);
    for _ in 0..CHANGE_RETRIES {
        if !matches!(answer, Err(Error::Api(error)) if error.is_backend()) {
            break;
        }
        remote.pause();
        answer = ask(remote);
    }
    answer
}

struct Unused {
    id: String,
    private: bool,
}

struct Pending {
    id: Option<String>,
    // Not persisted: engine generations are process-local and restart at zero.
    owner: Option<u64>,
    /// A live may go back to it. False for rehearsals and once the streamer ended the live.
    resumable: bool,
    /// The owner found it open instead of creating it.
    resumed: bool,
    /// Never on the air and already hidden: nothing to end, only to use in the next live.
    unused: bool,
}

#[derive(Debug, PartialEq, Eq)]
pub(super) struct Provisioned {
    pub(super) id: String,
    pub(super) ingest: (String, String),
    pub(super) resumed: bool,
}

pub(super) struct Recovery {
    pending: Option<Pending>,
}

impl Recovery {
    pub(super) const fn new() -> Self {
        Self { pending: None }
    }

    fn load(&mut self, store: &mut impl Store) -> Result<(), Error> {
        if self.pending.is_none() {
            if let Some(raw) = store.read().map_err(|_| Error::Vault)? {
                let (mut resumable, mut unused) = (false, false);
                let id = if raw.starts_with('{') {
                    let value: serde_json::Value =
                        serde_json::from_str(&raw).map_err(|_| Error::Vault)?;
                    if value["version"] != 1 {
                        return Err(Error::Vault);
                    }
                    resumable = value["resumable"] == true;
                    unused = value["unused"] == true;
                    match value.get("id") {
                        Some(serde_json::Value::Null) => None,
                        Some(serde_json::Value::String(id)) if valid_id(id) => Some(id.clone()),
                        _ => return Err(Error::Vault),
                    }
                } else if valid_id(&raw) {
                    Some(raw)
                } else {
                    return Err(Error::Vault);
                };
                self.pending = Some(Pending {
                    id,
                    owner: None,
                    resumable,
                    resumed: false,
                    unused,
                });
            }
        }
        Ok(())
    }

    fn save(&self, store: &mut impl Store) -> Result<(), Error> {
        let pending = self.pending.as_ref().ok_or(Error::Pending)?;
        store
            .write(
                &serde_json::json!({
                    "version": 1, "id": pending.id,
                    "resumable": pending.resumable, "unused": pending.unused
                })
                .to_string(),
            )
            .map_err(|_| Error::Vault)
    }

    fn forget(&mut self, store: &mut impl Store) -> Result<(), Error> {
        store.clear().map_err(|_| Error::Vault)?;
        self.pending = None;
        Ok(())
    }

    /// Ends what an earlier live left, or returns it when it was never on the air.
    fn settle(
        &mut self,
        store: &mut impl Store,
        remote: &mut impl Remote,
    ) -> Result<Option<Unused>, Error> {
        self.load(store)?;
        let Some(pending) = &self.pending else {
            return Ok(None);
        };
        let id = pending.id.clone().ok_or(Error::CreationUnknown)?;
        let mut state = remote.status(&id)?;
        for _ in 0..STARTING_LOOKS {
            if state != RemoteState::Starting {
                break;
            }
            remote.pause();
            state = remote.status(&id)?;
        }
        match state {
            RemoteState::Missing | RemoteState::Complete | RemoteState::Revoked => {}
            RemoteState::Live | RemoteState::Testing => match remote.complete(&id)? {
                RemoteState::Missing | RemoteState::Complete | RemoteState::Revoked => {}
                _ => return Err(Error::Pending),
            },
            RemoteState::Unused { private } => return Ok(Some(Unused { id, private })),
            RemoteState::Starting => return Err(Error::Pending),
        }
        self.forget(store)?;
        Ok(None)
    }

    fn cleanup(&mut self, store: &mut impl Store, remote: &mut impl Remote) -> Result<(), Error> {
        let Some(left) = self.settle(store, remote)? else {
            return Ok(());
        };
        if !left.private {
            change(remote, |remote| remote.hide(&left.id))?;
        }
        self.pending = Some(Pending {
            id: Some(left.id),
            owner: None,
            resumable: false,
            resumed: false,
            unused: true,
        });
        self.save(store)
    }

    /// Whether the next live can go to a broadcast that was never on the air. One that YouTube
    /// will not change is forgotten, for a new one to take its place.
    fn take_over(
        &mut self,
        left: &Unused,
        title: &str,
        store: &mut impl Store,
        remote: &mut impl Remote,
    ) -> Result<bool, Error> {
        match change(remote, |remote| remote.reuse(&left.id, title)) {
            Ok(false) => {}
            Err(error) if error.is_refusal() => {}
            answer => return answer,
        }
        let unless_refused = |answer: Result<(), Error>| match answer {
            Err(error) if error.is_refusal() => Ok(()),
            answer => answer,
        };
        if !left.private {
            unless_refused(change(remote, |remote| remote.hide(&left.id)))?;
        }
        // Bound to the same stream, it would go on the air together with the new one.
        unless_refused(change(remote, |remote| remote.release(&left.id)))?;
        self.forget(store)?;
        Ok(false)
    }

    /// The broadcast a dropped live left, for the caller to ask YouTube whether it is still open.
    pub(super) fn waiting(&mut self, store: &mut impl Store) -> Result<Option<&str>, Error> {
        self.load(store)?;
        Ok(self
            .pending
            .as_ref()
            .filter(|pending| pending.resumable)
            .and_then(|pending| pending.id.as_deref()))
    }

    /// None when no live left one open.
    fn resume(
        &mut self,
        generation: u64,
        current: &impl Fn() -> bool,
        remote: &mut impl Remote,
        id: String,
    ) -> Result<Option<Provisioned>, Error> {
        if !remote.status(&id)?.on_air() {
            return Ok(None);
        }
        let ingest = remote.reconnect(&id)?;
        // Cancelled before it had an owner, it keeps waiting.
        if !current() {
            return Err(Error::Cancelled);
        }
        if let Some(pending) = &mut self.pending {
            pending.owner = Some(generation);
            pending.resumed = true;
        }
        Ok(Some(Provisioned {
            id,
            ingest,
            resumed: true,
        }))
    }

    pub(super) fn provision(
        &mut self,
        generation: u64,
        opening: Opening,
        current: impl Fn() -> bool,
        store: &mut impl Store,
        remote: &mut impl Remote,
        title: &str,
    ) -> Result<Provisioned, Error> {
        if !current() {
            return Err(Error::Cancelled);
        }
        self.load(store)?;
        if self
            .pending
            .as_ref()
            .is_some_and(|pending| pending.owner == Some(generation))
        {
            return Err(Error::Pending);
        }
        if let Some(id) = self.waiting(store)?.map(str::to_owned) {
            match opening {
                Opening::Resume => {
                    if let Some(found) = self.resume(generation, &current, remote, id)? {
                        return Ok(found);
                    }
                }
                // Ending it for a rehearsal would send away the viewers who stayed.
                Opening::Rehearsal if remote.status(&id)?.on_air() => return Err(Error::Pending),
                Opening::Rehearsal | Opening::New => {}
            }
        }
        let left = self.settle(store, remote)?;
        if !current() {
            return Err(Error::Cancelled);
        }
        let resumable = opening != Opening::Rehearsal;
        let ours = |id| Pending {
            id,
            owner: Some(generation),
            resumable,
            resumed: false,
            unused: false,
        };
        if let Some(left) = left {
            if self.take_over(&left, title, store, remote)? {
                self.pending = Some(ours(Some(left.id.clone())));
                return self.connect(left.id, &current, store, remote);
            }
            if !current() {
                return Err(Error::Cancelled);
            }
        }
        self.pending = Some(ours(None));
        // A restart after a lost POST response must not create a duplicate broadcast.
        if let Err(error) = self.save(store) {
            self.pending = None;
            return Err(error);
        }
        let id = match remote.create(title) {
            Ok(id) if valid_id(&id) => id,
            Ok(_) => return Err(Error::CreationUnknown),
            Err(error) => {
                if matches!(error, Error::Api(api) if !api.creation_outcome_unknown())
                    || error == Error::SignIn
                {
                    self.forget(store)?;
                    return Err(error);
                }
                return Err(Error::CreationUnknown);
            }
        };
        self.pending = Some(ours(Some(id.clone())));
        self.connect(id, &current, store, remote)
    }

    /// Gives the pending broadcast the stream this live sends to.
    fn connect(
        &mut self,
        id: String,
        current: &impl Fn() -> bool,
        store: &mut impl Store,
        remote: &mut impl Remote,
    ) -> Result<Provisioned, Error> {
        if let Err(error) = self.save(store) {
            // Keep the ID in memory and the unknown-creation marker on disk if compensation fails.
            let _ = self.cleanup(store, remote);
            return Err(error);
        }
        if !current() {
            let _ = self.cleanup(store, remote);
            return Err(Error::Cancelled);
        }
        let ingest = remote.connect(&id)?;
        if !current() {
            let _ = self.cleanup(store, remote);
            return Err(Error::Cancelled);
        }
        Ok(Provisioned {
            id,
            ingest,
            resumed: false,
        })
    }

    pub(super) fn stop(
        &mut self,
        generation: u64,
        end: LiveEnd,
        store: &mut impl Store,
        remote: &mut impl Remote,
    ) -> Result<(), Error> {
        self.load(store)?;
        let Some(pending) = &mut self.pending else {
            return Ok(());
        };
        if pending.owner.is_some_and(|owner| owner != generation) {
            return Ok(());
        }
        let waits = match end {
            LiveEnd::Finished => false,
            LiveEnd::Dropped => true,
            LiveEnd::NeverAired => pending.owner.is_none() || pending.resumed,
        };
        if waits && pending.resumable && pending.id.is_some() {
            pending.owner = None;
            return Ok(());
        }
        // The streamer is done with it, even when YouTube cannot hear that now.
        if std::mem::take(&mut pending.resumable) {
            let _ = self.save(store);
        }
        self.cleanup(store, remote)
    }

    pub(super) fn acknowledge_unknown(
        &mut self,
        confirmed: bool,
        stopped: bool,
        store: &mut impl Store,
    ) -> Result<(), Error> {
        if !confirmed || !stopped {
            return Err(Error::Pending);
        }
        self.load(store)?;
        match &self.pending {
            Some(pending) if pending.id.is_none() => self.forget(store),
            None => Ok(()),
            Some(_) => Err(Error::Pending),
        }
    }

    pub(super) fn status(&mut self, store: &mut impl Store) -> Result<&'static str, Error> {
        self.load(store)?;
        Ok(match &self.pending {
            None => "none",
            Some(pending) if pending.unused => "none",
            Some(pending) if pending.id.is_some() => "pending",
            Some(_) => "unknown",
        })
    }

    pub(super) fn retry_stopped(
        &mut self,
        stopped: bool,
        store: &mut impl Store,
        remote: &mut impl Remote,
    ) -> Result<(), Error> {
        if !stopped {
            return Err(Error::Pending);
        }
        self.cleanup(store, remote)
    }
}

pub(super) fn valid_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 128
        && id
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'_' | b'-'))
}

#[cfg(test)]
mod tests {
    use super::super::error::GoogleReason;
    use super::*;
    use std::cell::Cell;

    #[derive(Default)]
    struct MemoryStore {
        value: Option<String>,
        writes: usize,
        fail_write: Option<usize>,
        fail_clear: bool,
        fail_read: bool,
    }
    impl Store for MemoryStore {
        fn read(&mut self) -> Result<Option<String>, ()> {
            if self.fail_read {
                Err(())
            } else {
                Ok(self.value.clone())
            }
        }
        fn write(&mut self, value: &str) -> Result<(), ()> {
            self.writes += 1;
            if self.fail_write == Some(self.writes) {
                return Err(());
            }
            self.value = Some(value.into());
            Ok(())
        }
        fn clear(&mut self) -> Result<(), ()> {
            if self.fail_clear {
                Err(())
            } else {
                self.value = None;
                Ok(())
            }
        }
    }
    /// Created with the audience and the privacy of a public live.
    const READY: RemoteState = RemoteState::Unused { private: false };

    struct FakeRemote {
        state: RemoteState,
        /// Told before `state`, one per question.
        first: Vec<RemoteState>,
        error: Option<Error>,
        create_error: Option<Error>,
        transition_error: Option<Error>,
        reuse: Result<bool, Error>,
        /// Refused this many times before YouTube takes a change.
        too_soon: usize,
        calls: Vec<&'static str>,
    }
    impl FakeRemote {
        fn new(state: RemoteState) -> Self {
            Self {
                state,
                first: vec![],
                error: None,
                create_error: None,
                transition_error: None,
                reuse: Ok(true),
                too_soon: 0,
                calls: vec![],
            }
        }
        fn call(&mut self, name: &'static str) -> Result<(), Error> {
            self.calls.push(name);
            self.error.map_or(Ok(()), Err)
        }
        fn change(&mut self, name: &'static str) -> Result<(), Error> {
            self.call(name)?;
            if self.too_soon > 0 {
                self.too_soon -= 1;
                return Err(http(503, GoogleReason::Backend));
            }
            Ok(())
        }
    }
    fn http(status: u16, reason: GoogleReason) -> Error {
        Error::Api(GoogleError::Http { status, reason })
    }
    impl Remote for FakeRemote {
        fn create(&mut self, _: &str) -> Result<String, Error> {
            self.call("create")?;
            self.create_error.map_or(Ok("new-id".into()), Err)
        }
        fn reuse(&mut self, _: &str, _: &str) -> Result<bool, Error> {
            self.change("reuse")?;
            self.reuse
        }
        fn hide(&mut self, _: &str) -> Result<(), Error> {
            self.change("hide")?;
            if let RemoteState::Unused { private } = &mut self.state {
                *private = true;
            }
            Ok(())
        }
        fn release(&mut self, _: &str) -> Result<(), Error> {
            self.change("release")
        }
        fn status(&mut self, _: &str) -> Result<RemoteState, Error> {
            self.call("status")?;
            Ok(if self.first.is_empty() {
                self.state
            } else {
                self.first.remove(0)
            })
        }
        fn complete(&mut self, _: &str) -> Result<RemoteState, Error> {
            self.call("complete")?;
            self.transition_error.map_or(Ok(RemoteState::Complete), Err)
        }
        fn connect(&mut self, _: &str) -> Result<(String, String), Error> {
            self.call("connect")?;
            Ok(("address".into(), "fixture-key".into()))
        }
        fn reconnect(&mut self, _: &str) -> Result<(String, String), Error> {
            self.call("reconnect")?;
            Ok(("address".into(), "fixture-key".into()))
        }
        fn pause(&mut self) {
            self.calls.push("pause");
        }
    }
    fn pending_store() -> MemoryStore {
        MemoryStore {
            value: Some("old-id".into()),
            ..Default::default()
        }
    }

    #[test]
    fn temporary_failure_or_absent_token_retains_id_and_blocks_new_creation() {
        for error in [
            Error::SignIn,
            Error::Api(GoogleError::Transport),
            Error::Api(GoogleError::Http {
                status: 503,
                reason: GoogleReason::Backend,
            }),
            Error::Api(GoogleError::Http {
                status: 403,
                reason: GoogleReason::DailyQuota,
            }),
        ] {
            let mut store = pending_store();
            let mut remote = FakeRemote::new(RemoteState::Live);
            remote.error = Some(error);
            let mut recovery = Recovery::new();
            assert_eq!(
                recovery.stop(1, LiveEnd::Finished, &mut store, &mut remote),
                Err(error)
            );
            assert_eq!(
                recovery.provision(2, Opening::New, || true, &mut store, &mut remote, "title"),
                Err(error)
            );
            assert_eq!(store.value.as_deref(), Some("old-id"));
            assert_eq!(remote.calls, ["status", "status"]);
        }
    }

    #[test]
    fn only_a_broadcast_that_is_over_is_forgotten() {
        for state in [
            RemoteState::Missing,
            READY,
            RemoteState::Live,
            RemoteState::Testing,
            RemoteState::Complete,
            RemoteState::Revoked,
            RemoteState::Starting,
        ] {
            let mut store = pending_store();
            let mut remote = FakeRemote::new(state);
            let mut recovery = Recovery::new();
            let result = recovery.stop(1, LiveEnd::Finished, &mut store, &mut remote);
            let starting = state == RemoteState::Starting;
            assert_eq!(store.value.is_some(), starting || state == READY);
            assert_eq!(result.is_err(), starting);
            let told = if starting { "pending" } else { "none" };
            assert_eq!(recovery.status(&mut store), Ok(told));
            assert_eq!(Recovery::new().status(&mut store), Ok(told));
        }
    }

    #[test]
    fn a_start_cancelled_before_the_signal_is_hidden_and_becomes_the_next_live() {
        for opening in [Opening::New, Opening::Resume, Opening::Rehearsal] {
            let mut store = MemoryStore::default();
            let mut remote = FakeRemote::new(READY);
            let mut recovery = Recovery::new();
            recovery
                .provision(1, opening, || true, &mut store, &mut remote, "title")
                .unwrap();
            recovery
                .stop(1, LiveEnd::NeverAired, &mut store, &mut remote)
                .unwrap();
            assert_eq!(remote.calls, ["create", "connect", "status", "hide"]);
            assert_eq!(recovery.status(&mut store), Ok("none"));

            // Also after the app is opened again.
            let mut restarted = Recovery::new();
            assert_eq!(restarted.waiting(&mut store), Ok(None));
            remote.calls.clear();
            let next = restarted
                .provision(1, Opening::New, || true, &mut store, &mut remote, "title")
                .unwrap();
            assert_eq!(next.id, "new-id");
            assert!(
                !next.resumed,
                "it needs the title and the cover of this live"
            );
            assert_eq!(remote.calls, ["status", "reuse", "connect"]);
            assert_eq!(restarted.status(&mut store), Ok("pending"));
            assert_eq!(
                Recovery::new().waiting(&mut store),
                Ok(Some("new-id")),
                "if this one drops, the next goes back to it"
            );

            remote.state = RemoteState::Live;
            restarted
                .stop(1, LiveEnd::Finished, &mut store, &mut remote)
                .unwrap();
            assert!(store.value.is_none());
        }
    }

    #[test]
    fn a_broadcast_already_out_of_sight_costs_no_other_change() {
        let mut store = MemoryStore::default();
        let mut remote = FakeRemote::new(RemoteState::Unused { private: true });
        let mut recovery = Recovery::new();
        recovery
            .provision(
                1,
                Opening::Rehearsal,
                || true,
                &mut store,
                &mut remote,
                "title",
            )
            .unwrap();
        recovery
            .stop(1, LiveEnd::Finished, &mut store, &mut remote)
            .unwrap();
        assert_eq!(remote.calls, ["create", "connect", "status"]);
    }

    #[test]
    fn a_broadcast_youtube_will_not_change_gives_way_to_a_new_one() {
        for (state, reuse, calls) in [
            (
                RemoteState::Unused { private: true },
                Ok(false),
                &["status", "reuse", "release", "create", "connect"][..],
            ),
            (
                READY,
                Err(http(403, GoogleReason::Unknown)),
                &["status", "reuse", "hide", "release", "create", "connect"],
            ),
            (
                READY,
                Err(http(404, GoogleReason::BroadcastMissing)),
                &["status", "reuse", "hide", "release", "create", "connect"],
            ),
        ] {
            let mut store = pending_store();
            let mut remote = FakeRemote::new(state);
            remote.reuse = reuse;
            let opened = Recovery::new()
                .provision(1, Opening::New, || true, &mut store, &mut remote, "title")
                .unwrap();
            assert_eq!(opened.id, "new-id");
            assert_eq!(remote.calls, calls);
            assert_eq!(
                Recovery::new().waiting(&mut store),
                Ok(Some("new-id")),
                "the old one is forgotten"
            );
        }
    }

    #[test]
    fn a_failure_that_passes_keeps_the_unused_broadcast_for_the_next_try() {
        for error in [
            Error::SignIn,
            Error::Api(GoogleError::Transport),
            http(403, GoogleReason::DailyQuota),
            http(401, GoogleReason::Unknown),
        ] {
            let mut store = pending_store();
            let mut remote = FakeRemote::new(READY);
            remote.reuse = Err(error);
            let mut recovery = Recovery::new();
            assert_eq!(
                recovery.provision(1, Opening::New, || true, &mut store, &mut remote, "title"),
                Err(error)
            );
            assert_eq!(remote.calls, ["status", "reuse"]);
            assert_eq!(store.value.as_deref(), Some("old-id"));

            remote.reuse = Ok(true);
            let opened = recovery
                .provision(1, Opening::New, || true, &mut store, &mut remote, "title")
                .unwrap();
            assert_eq!(opened.id, "old-id");
        }
    }

    #[test]
    fn a_change_that_comes_too_soon_is_asked_again() {
        let mut store = pending_store();
        let mut remote = FakeRemote::new(READY);
        remote.too_soon = 2;
        let mut recovery = Recovery::new();
        recovery
            .stop(1, LiveEnd::NeverAired, &mut store, &mut remote)
            .unwrap();
        assert_eq!(
            remote.calls,
            ["status", "hide", "pause", "hide", "pause", "hide"]
        );

        let mut store = pending_store();
        let mut remote = FakeRemote::new(READY);
        remote.too_soon = usize::MAX;
        let mut recovery = Recovery::new();
        assert!(recovery
            .stop(1, LiveEnd::NeverAired, &mut store, &mut remote)
            .is_err());
        assert_eq!(
            recovery.status(&mut store),
            Ok("pending"),
            "it may still be on the channel page"
        );
    }

    #[test]
    fn a_broadcast_on_its_way_to_the_air_is_ended_once_it_gets_there() {
        let mut store = pending_store();
        let mut remote = FakeRemote::new(RemoteState::Live);
        remote.first = vec![RemoteState::Starting; 2];
        Recovery::new()
            .stop(1, LiveEnd::NeverAired, &mut store, &mut remote)
            .unwrap();
        assert_eq!(
            remote.calls,
            ["status", "pause", "status", "pause", "status", "complete"]
        );
        assert!(store.value.is_none());
    }

    #[test]
    fn transition_failure_never_falls_back_to_delete() {
        for reason in [
            GoogleReason::InvalidTransition,
            GoogleReason::RedundantTransition,
            GoogleReason::Unknown,
            GoogleReason::Backend,
        ] {
            let mut remote = FakeRemote::new(RemoteState::Live);
            remote.transition_error = Some(Error::Api(GoogleError::Http {
                status: 403,
                reason,
            }));
            let mut store = pending_store();
            assert!(Recovery::new()
                .stop(1, LiveEnd::Finished, &mut store, &mut remote)
                .is_err());
            assert_eq!(remote.calls, ["status", "complete"]);
            assert!(store.value.is_some());
        }
    }

    #[test]
    fn failed_local_ack_remains_recoverable_without_recreating_a_broadcast() {
        let mut store = pending_store();
        store.fail_clear = true;
        let mut remote = FakeRemote::new(RemoteState::Complete);
        let mut recovery = Recovery::new();
        assert_eq!(
            recovery.provision(1, Opening::New, || true, &mut store, &mut remote, "title"),
            Err(Error::Vault)
        );
        assert_eq!(remote.calls, ["status"]);
        store.fail_clear = false;
        recovery
            .stop(1, LiveEnd::Finished, &mut store, &mut remote)
            .unwrap();
        assert!(store.value.is_none());
    }

    #[test]
    fn unreadable_vault_and_preflight_write_failure_prevent_remote_creation() {
        for fail_read in [false, true] {
            let mut store = MemoryStore {
                fail_read,
                fail_write: Some(1),
                ..Default::default()
            };
            let mut remote = FakeRemote::new(READY);
            assert_eq!(
                Recovery::new().provision(
                    1,
                    Opening::New,
                    || true,
                    &mut store,
                    &mut remote,
                    "title"
                ),
                Err(Error::Vault)
            );
            assert!(remote.calls.is_empty());
        }
    }

    #[test]
    fn failed_id_persistence_never_binds_and_retains_recovery_marker() {
        let mut store = MemoryStore {
            fail_write: Some(2),
            ..Default::default()
        };
        let mut remote = FakeRemote::new(READY);
        assert_eq!(
            Recovery::new().provision(1, Opening::New, || true, &mut store, &mut remote, "title"),
            Err(Error::Vault)
        );
        assert_eq!(remote.calls, ["create", "status", "hide"]);
        assert!(store.value.is_some());
    }

    #[test]
    fn lost_creation_response_survives_restart_and_requires_explicit_stopped_ack() {
        let mut store = MemoryStore::default();
        let mut remote = FakeRemote::new(READY);
        remote.create_error = Some(Error::Api(GoogleError::Transport));
        assert_eq!(
            Recovery::new().provision(1, Opening::New, || true, &mut store, &mut remote, "title"),
            Err(Error::CreationUnknown)
        );
        let mut restarted = Recovery::new();
        assert_eq!(
            restarted.provision(2, Opening::New, || true, &mut store, &mut remote, "title"),
            Err(Error::CreationUnknown)
        );
        assert_eq!(remote.calls, ["create"]);
        for (confirmed, stopped) in [(false, true), (true, false)] {
            assert!(restarted
                .acknowledge_unknown(confirmed, stopped, &mut store)
                .is_err());
            assert!(store.value.is_some());
        }
        restarted
            .acknowledge_unknown(true, true, &mut store)
            .unwrap();
        assert!(store.value.is_none());
        assert!(Recovery::new()
            .acknowledge_unknown(true, true, &mut pending_store())
            .is_err());
    }

    #[test]
    fn definitive_creation_rejection_clears_marker_and_allows_retry() {
        let mut store = MemoryStore::default();
        let mut remote = FakeRemote::new(READY);
        remote.create_error = Some(Error::Api(GoogleError::Http {
            status: 401,
            reason: GoogleReason::Permission,
        }));
        assert!(Recovery::new()
            .provision(1, Opening::New, || true, &mut store, &mut remote, "title")
            .is_err());
        assert!(store.value.is_none());
    }

    #[test]
    fn stale_stop_and_duplicate_start_cannot_end_the_new_generation() {
        let mut recovery = Recovery::new();
        let mut store = MemoryStore::default();
        let mut remote = FakeRemote::new(RemoteState::Live);
        recovery
            .provision(2, Opening::New, || true, &mut store, &mut remote, "title")
            .unwrap();
        recovery
            .stop(1, LiveEnd::Finished, &mut store, &mut remote)
            .unwrap();
        assert_eq!(
            recovery.provision(2, Opening::New, || true, &mut store, &mut remote, "title"),
            Err(Error::Pending)
        );
        assert_eq!(remote.calls, ["create", "connect"]);
        recovery
            .stop(2, LiveEnd::Finished, &mut store, &mut remote)
            .unwrap();
        assert_eq!(remote.calls, ["create", "connect", "status", "complete"]);
    }

    #[test]
    fn cancellation_during_creation_never_binds_and_preserves_recovery() {
        let mut store = MemoryStore::default();
        let mut remote = FakeRemote::new(READY);
        let checks = Cell::new(0);
        let result = Recovery::new().provision(
            1,
            Opening::New,
            || {
                let previous = checks.get();
                checks.set(previous + 1);
                previous < 2
            },
            &mut store,
            &mut remote,
            "title",
        );
        assert_eq!(result, Err(Error::Cancelled));
        assert_eq!(remote.calls, ["create", "status", "hide"]);
        assert!(store.value.is_some());
    }

    /// A live that went on the air and dropped with the app, leaving only what is on disk.
    fn dropped_live() -> MemoryStore {
        let mut store = MemoryStore::default();
        Recovery::new()
            .provision(
                1,
                Opening::Resume,
                || true,
                &mut store,
                &mut FakeRemote::new(READY),
                "title",
            )
            .unwrap();
        store
    }

    #[test]
    fn a_dropped_live_goes_on_in_the_same_broadcast() {
        let mut store = dropped_live();
        let mut remote = FakeRemote::new(RemoteState::Live);
        let mut recovery = Recovery::new();
        assert_eq!(recovery.waiting(&mut store), Ok(Some("new-id")));
        let back = recovery
            .provision(
                1,
                Opening::Resume,
                || true,
                &mut store,
                &mut remote,
                "title",
            )
            .unwrap();
        assert!(back.resumed);
        assert_eq!(back.id, "new-id");
        assert_eq!(remote.calls, ["status", "reconnect"]);
        recovery
            .stop(1, LiveEnd::Finished, &mut store, &mut remote)
            .unwrap();
        assert_eq!(remote.calls[2..], ["status", "complete"]);
        assert!(store.value.is_none());
    }

    #[test]
    fn a_start_that_fails_leaves_the_viewers_waiting() {
        let mut store = dropped_live();
        let mut remote = FakeRemote::new(RemoteState::Live);
        let mut recovery = Recovery::new();
        // It failed before reaching YouTube.
        recovery
            .stop(1, LiveEnd::NeverAired, &mut store, &mut remote)
            .unwrap();
        // It failed after going back.
        recovery
            .provision(
                2,
                Opening::Resume,
                || true,
                &mut store,
                &mut remote,
                "title",
            )
            .unwrap();
        recovery
            .stop(2, LiveEnd::NeverAired, &mut store, &mut remote)
            .unwrap();
        // It was cancelled on the way back.
        let checks = Cell::new(0);
        let cancelled = recovery.provision(
            3,
            Opening::Resume,
            || {
                checks.set(checks.get() + 1);
                checks.get() < 2
            },
            &mut store,
            &mut remote,
            "title",
        );
        assert_eq!(cancelled, Err(Error::Cancelled));
        recovery
            .stop(3, LiveEnd::NeverAired, &mut store, &mut remote)
            .unwrap();
        assert!(!remote.calls.contains(&"complete"));
        assert_eq!(
            Recovery::new().waiting(&mut store),
            Ok(Some("new-id")),
            "also after the app is opened again"
        );
    }

    #[test]
    fn a_live_that_fell_keeps_its_broadcast_for_the_next_one() {
        let mut store = MemoryStore::default();
        let mut remote = FakeRemote::new(RemoteState::Live);
        let mut recovery = Recovery::new();
        let go_live = |recovery: &mut Recovery, generation, store: &mut _, remote: &mut _| {
            recovery
                .provision(generation, Opening::Resume, || true, store, remote, "title")
                .unwrap()
                .resumed
        };
        assert!(!go_live(&mut recovery, 1, &mut store, &mut remote));
        recovery
            .stop(1, LiveEnd::Dropped, &mut store, &mut remote)
            .unwrap();
        // Closing the app next must not end it either.
        recovery
            .stop(1, LiveEnd::NeverAired, &mut store, &mut remote)
            .unwrap();
        assert!(go_live(&mut recovery, 2, &mut store, &mut remote));
        assert!(!remote.calls.contains(&"complete"));
    }

    #[test]
    fn a_new_broadcast_whose_start_failed_does_not_wait_for_anyone() {
        let mut store = MemoryStore::default();
        let mut remote = FakeRemote::new(RemoteState::Live);
        let mut recovery = Recovery::new();
        recovery
            .provision(
                1,
                Opening::Resume,
                || true,
                &mut store,
                &mut remote,
                "title",
            )
            .unwrap();
        recovery
            .stop(1, LiveEnd::NeverAired, &mut store, &mut remote)
            .unwrap();
        assert_eq!(remote.calls, ["create", "connect", "status", "complete"]);
        assert!(store.value.is_none());
    }

    #[test]
    fn a_live_the_streamer_ended_is_not_offered_again() {
        let mut store = dropped_live();
        let mut offline = FakeRemote::new(RemoteState::Live);
        offline.error = Some(Error::Api(GoogleError::Transport));
        let mut recovery = Recovery::new();
        assert!(recovery
            .stop(1, LiveEnd::Finished, &mut store, &mut offline)
            .is_err());
        let mut restarted = Recovery::new();
        assert_eq!(restarted.waiting(&mut store), Ok(None));
        assert_eq!(restarted.status(&mut store), Ok("pending"));
        let mut remote = FakeRemote::new(RemoteState::Live);
        let opened = restarted
            .provision(
                2,
                Opening::Resume,
                || true,
                &mut store,
                &mut remote,
                "title",
            )
            .unwrap();
        assert!(!opened.resumed);
        assert_eq!(remote.calls, ["status", "complete", "create", "connect"]);
    }

    #[test]
    fn asking_for_another_live_ends_the_open_one() {
        let mut store = dropped_live();
        let mut remote = FakeRemote::new(RemoteState::Live);
        let opened = Recovery::new()
            .provision(1, Opening::New, || true, &mut store, &mut remote, "title")
            .unwrap();
        assert!(!opened.resumed);
        assert_eq!(remote.calls, ["status", "complete", "create", "connect"]);
    }

    #[test]
    fn a_broadcast_that_is_over_gives_way_to_a_new_one() {
        for state in [RemoteState::Complete, RemoteState::Missing] {
            let mut store = dropped_live();
            let mut remote = FakeRemote::new(state);
            let opened = Recovery::new()
                .provision(
                    1,
                    Opening::Resume,
                    || true,
                    &mut store,
                    &mut remote,
                    "title",
                )
                .unwrap();
            assert!(!opened.resumed);
            assert_eq!(remote.calls, ["status", "status", "create", "connect"]);
        }
    }

    #[test]
    fn a_rehearsal_neither_ends_nor_shows_up_in_a_live_with_viewers() {
        let mut store = dropped_live();
        let mut remote = FakeRemote::new(RemoteState::Live);
        let mut recovery = Recovery::new();
        let rehearse = |recovery: &mut Recovery, store: &mut _, remote: &mut _| {
            recovery.provision(1, Opening::Rehearsal, || true, store, remote, "title")
        };
        assert_eq!(
            rehearse(&mut recovery, &mut store, &mut remote),
            Err(Error::Pending)
        );
        assert_eq!(remote.calls, ["status"]);
        assert_eq!(recovery.waiting(&mut store), Ok(Some("new-id")));

        let mut store = MemoryStore::default();
        rehearse(&mut Recovery::new(), &mut store, &mut remote).unwrap();
        assert_eq!(
            Recovery::new().waiting(&mut store),
            Ok(None),
            "the next live must not go to the rehearsal's private broadcast"
        );
    }
}
