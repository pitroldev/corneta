mod abr;
mod args;
mod hybrid;
mod runtime;
mod scenes;

// MediaMTX can deliver AAC before the next video keyframe. Let FFmpeg probe until it knows the dimensions.
pub(crate) const RTMP_VIDEO_INPUT_OPTIONS: [&str; 2] = ["-rtmp_enhanced_codecs", "hvc1,av01"];

pub use abr::{AutoBitrate, BitrateAction};
#[cfg(test)]
pub(crate) use args::pick_frames;
pub use args::{
    ffmpeg_args_for_audio_decoder, ffmpeg_args_for_decoder, ffmpeg_args_for_encoder,
    ffmpeg_args_for_slate_audio, ffmpeg_args_for_slate_video, ffmpeg_args_for_target,
    has_vertical_feed, ingest_path_name, ingest_url, mediamtx_config, program_path_name,
    program_spec, program_url, vertical_ingest_path_name, vertical_ingest_url, ProgramSpec,
    MEDIAMTX_API_PORT,
};
pub(crate) use args::{ffmpeg_args_for_relay, fit_frame, reframe_filter, shorten_conversion_probe};
#[cfg(test)]
pub use hybrid::copy_limits;
pub(crate) use hybrid::effective_preset;
pub use hybrid::{
    apply_source_signal, destination_accepts_codec, effective_action, smart_transcodes,
    strictest_copy_limits, CopyLimits, SourceSignal,
};
pub use runtime::{
    Ago, EngineActivityGuard, EngineRuntime, EngineSnapshot, LiveOutputs, LostBroadcast, ObsStats,
    Parking, PlatformCheck, PlatformCheckState, RecorderLaunch, TargetStatus,
};
pub(crate) use scenes::{
    accept_scene_changes, crop_command, crops_main_canvas, EncoderLine, EncoderLog, PauseView,
    SceneSlots, CARD_FORMAT,
};
