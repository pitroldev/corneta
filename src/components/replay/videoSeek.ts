type ReplayVideo = Pick<
  HTMLVideoElement,
  "currentSrc" | "currentTime" | "paused" | "seeking"
>;

export function createReplaySeeker() {
  let pending: { url: string; seconds: number } | null = null;

  return {
    seek(video: ReplayVideo, seconds: number) {
      if (video.currentTime === seconds && !video.seeking) {
        pending = null;
        return;
      }
      pending = video.paused ? { url: video.currentSrc, seconds } : null;
      video.currentTime = seconds;
    },
    position(video: ReplayVideo) {
      return pending?.url === video.currentSrc && video.paused
        ? pending.seconds
        : video.currentTime;
    },
    settled(video: ReplayVideo) {
      if (!pending || video.seeking || pending.url !== video.currentSrc) return;
      const { seconds } = pending;
      pending = null;
      // WebKit can finish the first paused seek in a new segment at its start.
      if (video.paused && Math.abs(video.currentTime - seconds) > 1 / 60) {
        video.currentTime = seconds;
      }
    },
  };
}
