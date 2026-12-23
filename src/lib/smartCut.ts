import { api, type ClipSegmentSlice } from "./api";
import {
  MAX_FRAME_SIDE,
  proposeCamera,
  type CameraFrame,
} from "./cameraDetection";

function waitFor(
  video: HTMLVideoElement,
  event: "loadeddata" | "seeked",
  signal: AbortSignal,
) {
  return new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(fail, 12000);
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
      reject(new Error("Cannot read replay frame"));
    }
    signal.addEventListener("abort", fail, { once: true });
    video.addEventListener(event, ready, { once: true });
    video.addEventListener("error", fail, { once: true });
  });
}

function detect(worker: Worker, frame: ImageData, signal: AbortSignal) {
  const { data: rgba, width, height } = frame;
  return new Promise<CameraFrame>((resolve, reject) => {
    const timeout = setTimeout(fail, 10000);
    function finish() {
      clearTimeout(timeout);
      signal.removeEventListener("abort", fail);
      worker.onerror = null;
      worker.onmessage = null;
    }
    function fail() {
      finish();
      reject(new Error("Camera analysis failed"));
    }
    signal.addEventListener("abort", fail, { once: true });
    worker.onerror = fail;
    worker.onmessage = ({ data }) => {
      if (data.error) fail();
      else {
        finish();
        resolve(data);
      }
    };
    worker.postMessage({ width, height, rgba }, [rgba.buffer]);
  });
}

export function sampleSlices(slices: ClipSegmentSlice[]) {
  const total = slices.reduce((sum, s) => sum + s.endMs - s.startMs, 0);
  if (!slices.length || total <= 0) throw new Error("Empty clip");
  return Array.from({ length: 5 }, (_, i) => {
    let remaining = total * ((i + 0.5) / 5);
    for (const slice of slices) {
      if (remaining < slice.endMs - slice.startMs)
        return {
          path: slice.path,
          seconds: (slice.startMs + remaining) / 1000,
        };
      remaining -= slice.endMs - slice.startMs;
    }
    throw new Error("Invalid clip bounds");
  });
}

export async function analyzeClip(
  slices: ClipSegmentSlice[],
  signal: AbortSignal,
  onProgress: (n: number) => void,
) {
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  video.crossOrigin = "anonymous";
  video.playsInline = true;
  const canvas = document.createElement("canvas"),
    context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas unavailable");
  const worker = new Worker(new URL("./camera.worker.ts", import.meta.url), {
    type: "module",
  });
  let path: string | undefined,
    url: string | undefined,
    frame = "",
    aspect = 0;
  const frames: CameraFrame[] = [];
  async function release() {
    if (!url) return;
    const previous = url;
    url = undefined;
    video.pause();
    video.removeAttribute("src");
    video.load();
    await api.releaseRecordVideo(previous).catch(() => {});
  }
  try {
    for (const point of sampleSlices(slices)) {
      signal.throwIfAborted();
      if (path !== point.path) {
        await release();
        signal.throwIfAborted();
        path = point.path;
        url = await api.recordVideoUrl(path);
        signal.throwIfAborted();
        const ready = waitFor(video, "loadeddata", signal);
        video.src = url;
        await ready;
        const ratio = video.videoWidth / video.videoHeight;
        if (
          !Number.isFinite(ratio) ||
          ratio < 0.5 ||
          ratio > 4 ||
          (aspect && Math.abs(aspect - ratio) > 0.02)
        )
          throw new Error("Inconsistent dimensions");
        // Later recordings keep the first one's size, because frames are compared pixel by pixel.
        if (!aspect) {
          aspect = ratio;
          const side = Math.max(video.videoWidth, video.videoHeight);
          const scale = Math.min(1, MAX_FRAME_SIDE / side);
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
        }
      }
      signal.throwIfAborted();
      const target = Math.max(
        0,
        Math.min(point.seconds, video.duration - 0.05),
      );
      if (Math.abs(target - video.currentTime) > 0.01) {
        const ready = waitFor(video, "seeked", signal);
        video.currentTime = target;
        await ready;
      }
      signal.throwIfAborted();
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      if (frames.length === 2) frame = canvas.toDataURL("image/jpeg", 0.9);
      frames.push(
        await detect(
          worker,
          context.getImageData(0, 0, canvas.width, canvas.height),
          signal,
        ),
      );
      onProgress(frames.length);
    }
    return {
      frame,
      aspect,
      proposal: proposeCamera(frames, canvas.width, canvas.height),
    };
  } finally {
    worker.terminate();
    await release();
  }
}
