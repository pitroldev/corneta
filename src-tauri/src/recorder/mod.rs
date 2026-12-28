//! Recording failures must not stop streaming. Drop video before chat, reports or the live feed.
//! Fragmented MP4 survives interrupted writes; a final copy-only remux restores efficient seeking.

pub mod disk;
pub mod domain;
pub mod ffmpeg;
mod replay;
mod replay_index;

pub use disk::{check_dir, chosen_dir, free_bytes, resolve_dir};
pub use domain::{DirCheck, DISK_START_FLOOR, REASON_DISK, REASON_NO_DIR};
pub use ffmpeg::{run, test_record};
pub(crate) use replay::{active_preparation, Preparation};
pub use replay::{
    prepare_replay, preparing_session, remove_orphan_temporaries, replay_status, ReplayPreparation,
};

/// Register under this key so every engine shutdown also stops the recorder.
pub const RECORDER_KEY: &str = "__recorder";

#[cfg(test)]
mod tests;
