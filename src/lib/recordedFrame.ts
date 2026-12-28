import type { FramePoint } from "./bestMoments";
import { createStillVideo } from "./stillVideo";

const FRAME_WIDTH = 480;

/**
 * Reads one small picture of each point, in order. One element reads them all, because a second
 * decoder on the same file would only slow the first. Rejects at the first one it cannot read.
 */
export async function readFrames(
  points: readonly FramePoint[],
  signal: AbortSignal,
  onFrame: (picture: string, index: number) => void,
): Promise<void> {
  const still = createStillVideo();
  const canvas = document.createElement("canvas");
  try {
    for (const [index, { path, seconds }] of points.entries()) {
      if (await still.show(path, seconds, signal)) {
        const { videoWidth, videoHeight } = still.video;
        canvas.width = Math.min(FRAME_WIDTH, videoWidth);
        canvas.height = Math.round((canvas.width * videoHeight) / videoWidth);
      }
      canvas
        .getContext("2d")!
        .drawImage(still.video, 0, 0, canvas.width, canvas.height);
      onFrame(canvas.toDataURL("image/jpeg", 0.82), index);
    }
  } finally {
    await still.release();
  }
}
