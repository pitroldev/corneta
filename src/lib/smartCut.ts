import type { ClipSegmentSlice } from "./api";
import {
  MAX_FRAME_SIDE,
  proposeCamera,
  type CameraFrame,
} from "./cameraDetection";
import { createStillVideo } from "./stillVideo";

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

/** Where the camera of the streamer is during a clip, or null when it shows no steady face. */
export async function analyzeClip(
  slices: ClipSegmentSlice[],
  signal: AbortSignal,
) {
  const still = createStillVideo();
  const { video } = still;
  const canvas = document.createElement("canvas"),
    context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas unavailable");
  const worker = new Worker(new URL("./camera.worker.ts", import.meta.url), {
    type: "module",
  });
  let aspect = 0;
  const frames: CameraFrame[] = [];
  try {
    for (const point of sampleSlices(slices)) {
      if (await still.show(point.path, point.seconds, signal)) {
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
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push(
        await detect(
          worker,
          context.getImageData(0, 0, canvas.width, canvas.height),
          signal,
        ),
      );
    }
    return proposeCamera(frames, canvas.width, canvas.height);
  } finally {
    worker.terminate();
    await still.release();
  }
}
