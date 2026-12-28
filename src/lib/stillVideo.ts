import { api } from "./api";

/** How long a late picture is worth waiting for. */
const LATE_MS = 500;
/** How long when nothing tells that it came, as in a window that nobody sees. */
const BLIND_MS = 100;
const BLIND_AFTER = 2;
/** A picture further than this from the instant asked for is still the one from before. */
const NEAR_SEC = 0.25;

function waitFor(
  video: HTMLVideoElement,
  event: "loadeddata" | "seeked",
  signal: AbortSignal,
) {
  return new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(fail, 12_000);
    function finish() {
      clearTimeout(timeout);
      video.removeEventListener(event, ready);
      video.removeEventListener("error", fail);
      signal.removeEventListener("abort", fail);
    }
    function ready() {
      finish();
      resolve();
    }
    function fail() {
      finish();
      reject(new Error("Cannot read the recording"));
    }
    signal.addEventListener("abort", fail, { once: true });
    video.addEventListener(event, ready, { once: true });
    video.addEventListener("error", fail, { once: true });
  });
}

/**
 * Tells of each picture that can be copied, and of its instant. `seeked` can come before it, and
 * what is copied then is the picture from before. Returns what ends it.
 */
export function onEachPicture(
  video: HTMLVideoElement,
  tell: (seconds: number) => void,
) {
  let request: number | undefined;
  const next = () => {
    if (typeof video.requestVideoFrameCallback !== "function") return;
    request = video.requestVideoFrameCallback((_now, { mediaTime }) => {
      tell(mediaTime);
      next();
    });
  };
  next();
  return () => {
    if (request !== undefined) video.cancelVideoFrameCallback(request);
  };
}

function followPicture(video: HTMLVideoElement) {
  let at = Number.NaN;
  let told = () => {};
  const isAt = (seconds: number) => Math.abs(at - seconds) <= NEAR_SEC;
  const stop = onEachPicture(video, (seconds) => {
    at = seconds;
    told();
  });
  return {
    /** Resolves when the picture of that instant can be copied, or to false when nothing told so. */
    reaches: (seconds: number, wait: number, signal: AbortSignal) =>
      new Promise<boolean>((resolve) => {
        const end = () => {
          clearTimeout(timeout);
          signal.removeEventListener("abort", end);
          resolve(isAt(seconds));
        };
        const timeout = setTimeout(end, wait);
        signal.addEventListener("abort", end, { once: true });
        told = () => isAt(seconds) && end();
        told();
      }),
    stop,
  };
}

/** A video that never plays nor shows: it holds one picture of a recording at a time. */
export function createStillVideo() {
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  // Without it the canvas that copies the picture could not be read.
  video.crossOrigin = "anonymous";
  video.playsInline = true;
  let path: string | undefined;
  let url: string | undefined;
  let untold = 0;

  async function release() {
    path = undefined;
    if (!url) return;
    const previous = url;
    url = undefined;
    video.pause();
    video.removeAttribute("src");
    video.load();
    await api.releaseRecordVideo(previous).catch(() => {});
  }

  return {
    video,
    release,
    /** Resolves once that instant of that file can be copied, and tells whether it had to open it. */
    async show(
      wanted: string,
      seconds: number,
      signal: AbortSignal,
    ): Promise<boolean> {
      signal.throwIfAborted();
      const opens = path !== wanted;
      if (opens) {
        await release();
        signal.throwIfAborted();
        url = await api.recordVideoUrl(wanted);
        signal.throwIfAborted();
      }
      const picture = followPicture(video);
      try {
        if (opens) {
          const ready = waitFor(video, "loadeddata", signal);
          video.src = url!;
          await ready;
          path = wanted;
        }
        const target = Math.max(0, Math.min(seconds, video.duration - 0.05));
        const moves = Math.abs(target - video.currentTime) > 0.01;
        if (moves) {
          const ready = waitFor(video, "seeked", signal);
          video.currentTime = target;
          await ready;
        }
        if (opens || moves) {
          const wait = untold < BLIND_AFTER ? LATE_MS : BLIND_MS;
          const came = await picture.reaches(target, wait, signal);
          signal.throwIfAborted();
          untold = came ? 0 : untold + 1;
        }
      } finally {
        picture.stop();
      }
      signal.throwIfAborted();
      return opens;
    },
  };
}
