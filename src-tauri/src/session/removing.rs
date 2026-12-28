//! What the user deleted and can still bring back. The files leave the disk when the notice with
//! the way back is gone, or at the next start when Corneta closed before that.

use std::collections::BTreeMap;
use std::fs::File;
use std::io::{self, ErrorKind, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use uuid::Uuid;

use super::domain;

const FILE_NAME: &str = "removing.json";

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum Part {
    Live,
    Recording,
}

/// A recording as it was when it was deleted. Its drive can be gone for days, and by the time it is
/// back another file may have taken that name.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Recording {
    pub path: PathBuf,
    len: u64,
    /// Tells its content apart. A date does not: drives round it and move it with the time zone.
    sample: String,
}

pub enum Now {
    Same,
    /// Nothing is there, or something that nobody deleted.
    Gone,
    /// Neither is its folder.
    Unreachable,
}

/// Whether a folder cannot be read now, as when its drive is not connected.
pub fn is_away(dir: &Path) -> bool {
    std::fs::read_dir(dir).is_err()
}

impl Recording {
    pub fn at(path: &Path) -> io::Result<Self> {
        let mut file = File::open(path)?;
        let len = file.metadata()?.len();
        Ok(Self {
            path: path.to_path_buf(),
            len,
            sample: sample(&mut file, len)?,
        })
    }

    /// None when it is not there. One that is there and cannot be read is an error.
    pub fn find(path: &Path) -> io::Result<Option<Self>> {
        match Self::at(path) {
            Ok(recording) => Ok(Some(recording)),
            Err(error) if error.kind() == ErrorKind::NotFound => Ok(None),
            Err(_) if path.parent().is_none_or(is_away) => Ok(None),
            Err(error) => Err(error),
        }
    }

    pub fn now(&self) -> io::Result<Now> {
        match self.is_there() {
            Ok(true) => Ok(Now::Same),
            Ok(false) => Ok(Now::Gone),
            Err(_) if self.path.parent().is_none_or(is_away) => Ok(Now::Unreachable),
            Err(error) if error.kind() == ErrorKind::NotFound => Ok(Now::Gone),
            Err(error) => Err(error),
        }
    }

    pub fn is_there(&self) -> io::Result<bool> {
        self.is(&mut File::open(&self.path)?)
    }

    /// A longer one is the same: the recorder can still write for a moment after the live. An empty
    /// one has nothing in it to be known by, so it can only still be empty.
    pub fn is(&self, file: &mut File) -> io::Result<bool> {
        let len = file.metadata()?.len();
        Ok((self.len > 0 || len == 0) && sample(file, self.len)? == self.sample)
    }
}

/// A recording is too long to read whole: this reads pieces of it, from the first byte to the last.
fn sample(file: &mut File, len: u64) -> io::Result<String> {
    const PIECES: u64 = 16;
    let piece = len.min(16 * 1024);
    let (mut hash, mut bytes) = (Sha256::new(), Vec::new());
    for number in 0..PIECES {
        let start = (len - piece).saturating_mul(number) / (PIECES - 1);
        file.seek(SeekFrom::Start(start))?;
        bytes.clear();
        Read::by_ref(file).take(piece).read_to_end(&mut bytes)?;
        hash.update(&bytes);
    }
    Ok(URL_SAFE_NO_PAD.encode(hash.finalize()))
}

/// Something the user deleted, with the recordings it had then. Only those files leave the disk: the
/// streamer can choose another folder meanwhile, and there the same name is another file.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Request {
    /// Deleted again after it came back, the same live has a new way back.
    id: Uuid,
    pub files: Vec<Recording>,
    /// Set on a recording right before its files leave, so that a live that stays later does not bring
    /// it along. It can be here for long: a part of it waits for its drive, or the history could not
    /// be told.
    pub no_return: bool,
}

impl Request {
    fn new(files: Vec<Recording>) -> Self {
        Self {
            id: Uuid::new_v4(),
            files,
            no_return: false,
        }
    }
}

/// By the live they are about.
type Requests = BTreeMap<String, Request>;

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct Removing {
    lives: Requests,
    recordings: Requests,
}

impl Removing {
    pub fn live(&self, id: &str) -> bool {
        self.lives.contains_key(id)
    }

    pub fn recording(&self, id: &str) -> bool {
        self.live(id) || self.recordings.contains_key(id)
    }

    /// Lives come first: deleting one also deletes its recording.
    pub fn into_parts(self) -> impl Iterator<Item = (String, Part, Request)> {
        let of = |all: Requests, part| all.into_iter().map(move |(id, one)| (id, part, one));
        of(self.lives, Part::Live).chain(of(self.recordings, Part::Recording))
    }

    /// None once it came back.
    pub fn take(&mut self, id: &str, part: Part) -> Option<Request> {
        self.of(part).remove(id)
    }

    fn of(&mut self, part: Part) -> &mut Requests {
        match part {
            Part::Live => &mut self.lives,
            Part::Recording => &mut self.recordings,
        }
    }
}

/// Only for what does not delete anything: without an answer, nothing was set aside.
pub fn load(dir: &Path) -> Removing {
    read(dir).unwrap_or_else(|error| {
        log::warn!("report: could not read what is being deleted: {error}");
        Removing::default()
    })
}

/// Fails while another program holds the file, which is not the same as nothing in it.
pub fn read(dir: &Path) -> io::Result<Removing> {
    let mut removing = listed(dir)?;
    for part in [Part::Live, Part::Recording] {
        removing
            .of(part)
            .retain(|id, request| request.no_return || !back_note(dir, id, part).exists());
    }
    Ok(removing)
}

/// Stands next to the list for one that came back while another program held it.
fn back_note(dir: &Path, id: &str, part: Part) -> PathBuf {
    let part = match part {
        Part::Live => "live",
        Part::Recording => "recording",
    };
    dir.join(format!("{id}.{part}.back"))
}

/// A damaged list brings everything back, so it can only cost disk space.
fn listed(dir: &Path) -> io::Result<Removing> {
    let bytes = match std::fs::read(dir.join(FILE_NAME)) {
        Ok(bytes) => bytes,
        Err(error) if error.kind() == ErrorKind::NotFound => return Ok(Removing::default()),
        Err(error) => return Err(error),
    };
    let mut removing: Removing = serde_json::from_slice(&bytes).unwrap_or_default();
    for all in [&mut removing.lives, &mut removing.recordings] {
        all.retain(|id, _| domain::valid_session_id(id));
        for (id, Request { files, .. }) in all {
            files.retain(|file| domain::video_id_of(&file.path).as_ref() == Some(id));
        }
    }
    Ok(removing)
}

/// Changes what is set aside. Callers hold the recordings' mutation guard, so two changes cannot
/// lose each other.
fn change(dir: &Path, edit: impl FnOnce(&mut Removing)) -> io::Result<()> {
    let before = listed(dir)?;
    let mut all = read(dir)?;
    edit(&mut all);
    if all != before {
        let path = dir.join(FILE_NAME);
        if all == Removing::default() {
            std::fs::remove_file(path)?;
        } else {
            let bytes = serde_json::to_vec(&all)?;
            crate::config::replace_file(&path, |file| file.write_all(&bytes))?;
        }
    }
    let clear = |id: &str, part| match std::fs::remove_file(back_note(dir, id, part)) {
        Err(error) if error.kind() != ErrorKind::NotFound => Err(error),
        _ => Ok(()),
    };
    // The list says by itself what came back. A live that stays leaves a note for its recording too,
    // and that one may never have been on the list.
    for (id, _, _) in before.into_parts() {
        for part in [Part::Live, Part::Recording] {
            let _ = clear(&id, part);
        }
    }
    // Deleted again, and an old note would bring it back.
    all.into_parts()
        .filter(|(_, _, request)| !request.no_return)
        .try_for_each(|(id, part, _)| clear(&id, part))
}

pub fn set(dir: &Path, id: &str, part: Part, files: Vec<Recording>) -> io::Result<()> {
    change(dir, |all| {
        all.of(part).insert(id.to_owned(), Request::new(files));
    })
}

/// It cannot wait for whoever holds the list: the next start would delete it.
pub fn bring_back(dir: &Path, id: &str, part: Part) -> io::Result<()> {
    change(dir, |all| {
        all.of(part)
            .retain(|one, request| one != id || request.no_return);
    })
    .or_else(|_| File::create(back_note(dir, id, part)).map(drop))
}

pub fn set_no_return(dir: &Path, id: &str, no_return: bool) -> io::Result<()> {
    change(dir, |all| {
        if let Some(request) = all.recordings.get_mut(id) {
            request.no_return = no_return;
        }
    })
}

/// It was deleted, except for the recordings that could not be reached.
pub fn finished(dir: &Path, id: &str, part: Part, unreachable: Vec<Recording>) -> io::Result<()> {
    change(dir, |all| {
        all.take(id, part);
        // The live took along the recording that was deleted before it.
        all.take(id, Part::Recording);
        if !unreachable.is_empty() {
            let waiting = Request {
                no_return: true,
                ..Request::new(unreachable)
            };
            all.recordings.insert(id.to_owned(), waiting);
        }
    })
}
