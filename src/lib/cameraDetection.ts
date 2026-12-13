import type { Reframe } from "./types";

export const MAX_FRAME_WIDTH = 960;
export const MIN_FRAME_ASPECT = 0.5;

export interface Face {
  x: number;
  y: number;
  size: number;
  score: number;
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const median = (items: number[]) =>
  items.sort((a, b) => a - b)[Math.floor(items.length / 2)];

// Pico v3 stores six binary pixel comparisons per tree path and 64 leaf weights.
export function detectCamera(
  model: ArrayBuffer,
  gray: Uint8Array,
  width: number,
  height: number,
): Face | null {
  const codes = new Int8Array(model);
  const values = new Float32Array(model);
  const header = new Int32Array(model, 0, 4);
  if (
    header[0] !== 3 ||
    header[2] !== 6 ||
    header[3] !== 468 ||
    model.byteLength !== 239632 ||
    width * height !== gray.length
  )
    throw new Error("Invalid face cascade or frame dimensions");
  const candidates: Face[] = [];
  function classify(cx: number, cy: number, size: number) {
    let sum = 0;
    for (let base = 16; base < model.byteLength; base += 512) {
      let node = 1;
      for (let depth = 0; depth < 6; depth++) {
        const idx = base + (node - 1) * 4;
        const a =
          (cy + ((codes[idx] * size) >> 8)) * width +
          cx +
          ((codes[idx + 1] * size) >> 8);
        const b =
          (cy + ((codes[idx + 2] * size) >> 8)) * width +
          cx +
          ((codes[idx + 3] * size) >> 8);
        node = node * 2 + Number(gray[a] <= gray[b]);
      }
      sum += values[base / 4 + node - 1];
      if (sum <= values[base / 4 + 127]) return 0;
    }
    return sum - values[values.length - 1];
  }
  for (
    let size = Math.max(18, Math.round(height * 0.047));
    size < height * 0.39;
    size = Math.ceil(size * 1.14)
  ) {
    const radius = Math.ceil(size / 2) + 1;
    const step = Math.max(2, Math.floor(size * 0.075));
    for (let y = radius; y < height - radius; y += step) {
      for (let x = radius; x < width - radius; x += step) {
        const score = classify(x, y, size);
        if (score > 0) candidates.push({ x, y, size, score });
      }
    }
  }
  let best: Face | null = null;
  const ranked = candidates.sort((a, b) => b.score - a.score).slice(0, 256);
  for (const face of ranked.slice(0, 40)) {
    const peers = ranked.filter(
      (hit) =>
        Math.hypot(hit.x - face.x, hit.y - face.y) < face.size * 0.32 &&
        Math.abs(hit.size - face.size) < face.size * 0.45,
    );
    const score = peers.reduce((s, p) => s + p.score, 0);
    if (peers.length < 2 || score < 3 || (best && score <= best.score))
      continue;
    best = {
      x: median(peers.map((f) => f.x)) / width,
      y: median(peers.map((f) => f.y)) / height,
      size: median(peers.map((f) => f.size)) / height,
      score,
    };
  }
  return best;
}

export function stableCamera(
  frames: (Face | null)[],
  aspect: number,
): Reframe | null {
  const hits = frames.filter((f): f is Face => !!f);
  const cluster = hits
    .map((f) =>
      hits.filter(
        (p) =>
          Math.hypot((f.x - p.x) * aspect, f.y - p.y) <
          Math.max(0.055, f.size * 0.75),
      ),
    )
    .sort((a, b) => b.length - a.length)[0];
  if (!cluster || cluster.length < Math.max(2, Math.ceil(frames.length * 0.6)))
    return null;
  const cx = median(cluster.map((f) => f.x)),
    cy = median(cluster.map((f) => f.y));
  const h = Math.min(
    0.72,
    Math.max(0.15, median(cluster.map((f) => f.size)) * 2.35),
  );
  const w = (h * 1080) / 768 / aspect;
  return {
    layout: "split",
    splitRatio: 0.4,
    top: {
      x: w >= 1 ? 0.5 : clamp((cx - w / 2) / (1 - w)),
      y: clamp((cy - h * 0.46) / (1 - h)),
      zoom: h,
    },
    x: 0.5,
    y: 0.5,
    zoom: 1,
  };
}
