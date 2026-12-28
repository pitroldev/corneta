/** A photo of a live, taken from its recording. */
import { bestFirst } from "./livePoster";
import {
  buildReplayIndex,
  globalAtEpoch,
  isPlayableCodec,
  pointAtGlobal,
} from "./replay";
import type { Highlight } from "./report";
import { createStillVideo } from "./stillVideo";
import type { SessionData } from "./types";

export interface PhotoSpot {
  path: string;
  seconds: number;
}

/** The chat reacts to what already happened, and it sees the live a few seconds late. */
const REACTION_SEC = 10;
const MOST_SPOTS = 12;

/** Where to take the photo, best first: what stood out, what the streamer marked or else the middle. */
export function photoSpots(
  {
    recordings,
    clockJumps,
    offsetMs,
    markers,
  }: Pick<SessionData, "recordings" | "clockJumps" | "offsetMs" | "markers">,
  highlights: readonly Highlight[],
): PhotoSpot[] {
  const replay = buildReplayIndex(
    recordings.filter(({ codec }) => isPlayableCodec(codec)),
    clockJumps,
    offsetMs,
  );
  if (!replay.segments.length) return [];
  const spotAt = (global: number, before = 0): PhotoSpot => {
    const { index, localSec } = pointAtGlobal(replay, global)!;
    return {
      path: replay.segments[index]!.path,
      seconds: Math.max(0, localSec - before),
    };
  };
  const spots = [
    ...bestFirst(highlights).map(({ t, kind }) => ({
      t,
      before: kind === "chat" ? REACTION_SEC : 0,
    })),
    ...markers.map(({ t }) => ({ t, before: 0 })),
  ].flatMap(({ t, before }) => {
    const global = globalAtEpoch(replay, t, "skip");
    return global === null ? [] : [spotAt(global, before)];
  });
  return spots.length
    ? spots.slice(0, MOST_SPOTS)
    : [spotAt(replay.totalMs / 2)];
}

const LARGEST_SIDE = 1920;

/** Only the photo stays in memory: the recording is closed before this ends, also when it fails. */
export async function takePhoto(
  { path, seconds }: PhotoSpot,
  signal: AbortSignal,
): Promise<HTMLCanvasElement> {
  const still = createStillVideo();
  try {
    await still.show(path, seconds, signal);
    const { videoWidth, videoHeight } = still.video;
    const scale = Math.min(1, LARGEST_SIDE / Math.max(videoWidth, videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(videoWidth * scale);
    canvas.height = Math.round(videoHeight * scale);
    // Some graphics drivers never hand back what the GPU drew, and the picture to post reads it.
    canvas
      .getContext("2d", { willReadFrequently: true })!
      .drawImage(still.video, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    void still.release();
  }
}
