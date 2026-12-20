type ReplayVideo = Pick<
  HTMLVideoElement,
  | "currentSrc"
  | "currentTime"
  | "duration"
  | "paused"
  | "seeking"
  | "readyState"
  | "HAVE_CURRENT_DATA"
>;

export function createReplaySeeker() {
  let pending: { url: string; seconds: number; paused: boolean } | null = null;

  return {
    seek(video: ReplayVideo, target: number) {
      // WebKit needs data for the first seek. During a seek the same file can
      // briefly return to HAVE_METADATA without firing loadeddata again.
      if (
        video.readyState < video.HAVE_CURRENT_DATA &&
        !(video.seeking && pending?.url === video.currentSrc)
      )
        return false;
      // The prepared file can end a few milliseconds before the fragmented preview.
      const seconds = Number.isFinite(video.duration)
        ? Math.min(target, video.duration)
        : target;
      if (video.currentTime === seconds && !video.seeking) {
        pending = null;
        return true;
      }
      pending = { url: video.currentSrc, seconds, paused: video.paused };
      video.currentTime = seconds;
      return true;
    },
    position(video: ReplayVideo) {
      return pending?.url === video.currentSrc &&
        (video.paused || video.seeking)
        ? pending.seconds
        : video.currentTime;
    },
    settled(video: ReplayVideo) {
      if (!pending || video.seeking || pending.url !== video.currentSrc) return;
      const { seconds, paused } = pending;
      pending = null;
      // WebKit can finish the first paused seek in a new segment at its start.
      if (
        paused &&
        video.paused &&
        Math.abs(video.currentTime - seconds) > 1 / 60
      ) {
        video.currentTime = seconds;
      }
    },
  };
}
