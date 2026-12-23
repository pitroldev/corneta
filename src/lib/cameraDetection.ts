import type { Face } from "./faceDetector";
import { SPLIT_RATIO, splitHeights, ZOOM_MIN } from "./reframe";
import type { Reframe } from "./types";

/** Longest side of an analyzed frame. In larger ones the detector takes longer and misses close faces. */
export const MAX_FRAME_SIDE = 960;

/** A sampled frame: the faces found in it and its brightness. */
export interface CameraFrame {
  faces: Face[];
  gray: Uint8Array;
}

interface Area {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const MIN_FACE_HEIGHT = 0.035;
const MIN_MOVEMENT = 0.2;
/** Share of a line that has to look like an edge, over all the frames. */
const MIN_EDGE = 0.5;

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

const median = (items: number[]) =>
  items.sort((a, b) => a - b)[(items.length - 1) >> 1];

/** The part of a face that is inside the frame, in whole pixels. */
function pixels(
  { x, y, width, height }: Face,
  frameWidth: number,
  frameHeight: number,
  inset = 0,
): Area {
  const column = (at: number) =>
    clamp(Math.round(x + width * at), 0, frameWidth - 1);
  const row = (at: number) =>
    clamp(Math.round(y + height * at), 0, frameHeight - 1);
  return {
    left: column(inset),
    right: column(1 - inset),
    top: row(inset),
    bottom: row(1 - inset),
  };
}

/** Faces seen around one place in most frames, with their usual box and the sum of their scores. */
function steadyFaces(frames: CameraFrame[], height: number): Face[] {
  const total = (faces: Face[]) =>
    faces.reduce((sum, { score }) => sum + score, 0);
  const groups = frames
    .flatMap(({ faces }) => faces)
    .filter((seed) => seed.height >= height * MIN_FACE_HEIGHT)
    .map((seed) =>
      frames.flatMap(({ faces }) => {
        let nearest: Face | undefined;
        let gap = seed.height;
        for (const face of faces) {
          const scale = face.height / seed.height;
          const distance = Math.hypot(
            face.x - seed.x + (face.width - seed.width) / 2,
            face.y - seed.y + (face.height - seed.height) / 2,
          );
          if (distance >= gap || scale < 0.6 || scale > 1.6) continue;
          gap = distance;
          nearest = face;
        }
        return nearest ? [nearest] : [];
      }),
    )
    .filter((group) => group.length >= Math.max(2, frames.length * 0.6))
    .sort((a, b) => total(b) - total(a));
  const taken = new Set<Face>();
  return groups.flatMap((group) => {
    if (group.some((face) => taken.has(face))) return [];
    group.forEach((face) => taken.add(face));
    return [
      {
        x: median(group.map((face) => face.x)),
        y: median(group.map((face) => face.y)),
        width: median(group.map((face) => face.width)),
        height: median(group.map((face) => face.height)),
        score: total(group),
      },
    ];
  });
}

/** How much a face changes over the clip against its own contrast, so that dark webcams still count. */
function movement(
  frames: CameraFrame[],
  width: number,
  height: number,
  face: Face,
) {
  // A box may stick out of a photo into the content that moves around it.
  const { left, right, top, bottom } = pixels(face, width, height, 1 / 6);
  let travel = 0;
  let sum = 0;
  let squares = 0;
  for (let y = top; y <= bottom; y++)
    for (let at = y * width + left; at <= y * width + right; at++) {
      let low = 255;
      let high = 0;
      for (const { gray } of frames) {
        const value = gray[at];
        if (value < low) low = value;
        if (value > high) high = value;
        sum += value;
        squares += value * value;
      }
      travel += high - low;
    }
  const count = (right - left + 1) * (bottom - top + 1);
  const mean = sum / count / frames.length;
  const variance = squares / count / frames.length - mean * mean;
  return travel / count / Math.sqrt(Math.max(1, variance));
}

/** Height that shows the head with some room around it. */
const comfortable = (face: Face, height: number) =>
  clamp(face.height * 2, height * 0.15, height * 0.72);

/**
 * The rectangle around a face. Where a webcam ends, the picture changes more abruptly than anywhere
 * near, all along the side. Outlines of hair, shoulders and furniture do so only here and there.
 */
function webcamArea(
  frames: CameraFrame[],
  width: number,
  height: number,
  face: Face,
): Area {
  const { left, right, top, bottom } = pixels(face, width, height);
  const reach = Math.round(comfortable(face, height) * 1.5);
  function side(
    start: number,
    direction: 1 | -1,
    size: number,
    across: number,
    along: number,
    from: number,
    to: number,
  ) {
    const lines: number[] = [];
    for (
      let at = start;
      at > 5 && at < size - 6 && lines.length < reach;
      at += direction
    ) {
      let steepest = 0;
      const last = at * across + to * along;
      for (const { gray } of frames)
        for (let p = at * across + from * along; p <= last; p += along) {
          const step = (away: number) =>
            Math.abs(
              gray[p + (away + 1) * across] - gray[p + (away - 1) * across],
            );
          const here = step(0);
          if (
            here > step(-2) &&
            here > step(2) &&
            here > step(-4) &&
            here > step(4)
          )
            steepest++;
        }
      lines.push(steepest / (to - from + 1) / frames.length);
    }
    const straightest = Math.max(0, ...lines);
    if (straightest < MIN_EDGE) return direction < 0 ? 0 : size;
    const nearest = lines.findIndex(
      (line) => line >= Math.max(MIN_EDGE, straightest * 0.8),
    );
    return start + direction * nearest;
  }
  const upper = side(top, -1, height, width, 1, left, right);
  const lower = side(bottom, 1, height, width, 1, left, right);
  // Long hair or a door frame may pass for a side next to the face, but not along the whole webcam.
  const from = Math.max(upper + 2, Math.round(top - face.height / 2));
  const to = Math.min(lower - 2, Math.round(bottom + face.height * 1.5));
  const rows = [Math.min(from, top), Math.max(to, bottom)] as const;
  return {
    left: side(left, -1, width, 1, width, ...rows),
    right: side(right, 1, width, 1, width, ...rows),
    top: upper,
    bottom: lower,
  };
}

/**
 * Movies, games and photos have faces too. The streamer's one moves, is close to a side of the
 * frame and sits in a rectangle that takes only part of it.
 */
function findStreamer(frames: CameraFrame[], width: number, height: number) {
  let best: { face: Face; webcam: Area; rank: number } | null = null;
  for (const face of steadyFaces(frames, height)) {
    if (movement(frames, width, height, face) < MIN_MOVEMENT) continue;
    const webcam = webcamArea(frames, width, height, face);
    const middle = (face.x + face.width / 2) / width;
    const share =
      ((webcam.right - webcam.left) * (webcam.bottom - webcam.top)) /
      (width * height);
    const rank =
      face.score *
      (1 - 1.3 * Math.min(middle, 1 - middle)) *
      (1 - 0.7 * share) *
      (face.height / height) ** 0.2;
    if (!best || rank > best.rank) best = { face, webcam, rank };
  }
  return best;
}

/** Keeps a span between two sides, or the sides inside it when it is the longer one. */
function within(
  start: number,
  length: number,
  low: number,
  high: number,
  total: number,
) {
  const sides = [low, high - length];
  return clamp(
    clamp(start, Math.min(...sides), Math.max(...sides)),
    0,
    total - length,
  );
}

const position = (start: number, length: number, total: number) =>
  total - length > 0.5 ? clamp(start / (total - length), 0, 1) : 0.5;

/** A portrait framing with the streamer's webcam above the content. */
export function proposeCamera(
  frames: CameraFrame[],
  width: number,
  height: number,
): Reframe | null {
  const found = findStreamer(frames, width, height);
  if (!found) return null;
  const { face, webcam } = found;
  const roomWidth = webcam.right - webcam.left;
  const roomHeight = webcam.bottom - webcam.top;
  const wanted = comfortable(face, height);
  // A narrow webcam gets a taller panel, whose shape fits the head in that width.
  const splitRatio = clamp(
    Math.ceil((56.25 * Math.min(wanted, face.height * 1.6)) / roomWidth) / 100,
    0.4,
    SPLIT_RATIO.max,
  );
  const [cameraRows, contentRows] = splitHeights(1920, splitRatio)!;

  const shape = 1080 / cameraRows;
  const cropHeight = Math.min(
    height,
    width / shape,
    Math.max(
      height * ZOOM_MIN.camera,
      face.height * 1.15,
      (face.width * 1.1) / shape,
      Math.min(wanted, roomHeight, roomWidth / shape),
    ),
  );
  const cropWidth = cropHeight * shape;
  const x = within(
    face.x + (face.width - cropWidth) / 2,
    cropWidth,
    webcam.left,
    webcam.right,
    width,
  );
  const y = within(
    face.y - Math.min(face.height * 0.42, (cropHeight - face.height) * 0.75),
    cropHeight,
    webcam.top,
    webcam.bottom,
    height,
  );

  const contentShape = 1080 / contentRows;
  const contentWidth = Math.min(width, height * contentShape);
  const besideRight = width - webcam.right > webcam.left;
  // The blended pixels of an edge belong to neither side.
  const free = Math.max(webcam.left, width - webcam.right) - 2;
  const content = { x: 0.5, y: 0.5, zoom: 1 };
  // Webcams this tall sit beside the content instead of over it. A centered crop would repeat part of
  // the webcam and leave out the far end of the content.
  if (roomHeight >= height / 2 && free >= contentWidth * 0.75) {
    const length = Math.min(contentWidth, free);
    const centered = (width - length) / 2;
    if (length < contentWidth) content.zoom = length / (height * contentShape);
    content.x = position(
      besideRight
        ? Math.max(centered, width - free)
        : Math.min(centered, free - length),
      length,
      width,
    );
  }

  return {
    ...content,
    layout: "split",
    splitRatio,
    top: {
      x: position(x, cropWidth, width),
      y: position(y, cropHeight, height),
      zoom: cropHeight / height,
    },
  };
}
