import { describe, it, expect } from "vitest";
import { proposeCamera } from "./cameraDetection";
import type { Face } from "./faceDetector";
import { sampleSlices } from "./smartCut";
import type { CropBox } from "./types";

type Box = Omit<Face, "score">;
type Shape = [width: number, height: number];
interface Picture extends Box {
  live?: boolean;
  light?: number;
  oval?: boolean;
}

function covers(picture: Picture, x: number, y: number) {
  const across = (x - picture.x) / picture.width - 0.5;
  const down = (y - picture.y) / picture.height - 0.5;
  return picture.oval
    ? across ** 2 + down ** 2 < 0.25
    : across >= -0.5 && across < 0.5 && down >= -0.5 && down < 0.5;
}

/** Five frames of content that changes everywhere, under pictures that stay in place. */
function clip(
  pictures: Picture[],
  faces: (frame: number) => Face[],
  [width, height]: Shape,
) {
  return Array.from({ length: 5 }, (_, frame) => {
    const gray = new Uint8Array(width * height);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const over = pictures.find((picture) => covers(picture, x, y));
        const light = over?.light ?? 200;
        gray[y * width + x] = over
          ? light +
            light * 0.15 * Math.sin((x + 2 * y) / 5 + (over.live ? frame : 0))
          : 70 +
            30 * Math.sin(x / 9 + y / 15 + frame * 2) +
            30 * Math.sin(x / 21 - y / 8 + frame * 4);
      }
    return { faces: faces(frame), gray };
  });
}

/** The pixels that a crop shows in a panel with this share of the portrait height. */
function visible(box: CropBox, share: number, [width, height]: Shape) {
  const ratio = 1080 / (1920 * share);
  const h = Math.min(height * box.zoom, width / ratio);
  const w = h * ratio;
  const x = box.x * (width - w);
  const y = box.y * (height - h);
  return { x, y, width: w, height: h };
}

function propose(
  pictures: Picture[],
  faces: Face[] | ((frame: number) => Face[]),
  shape: Shape = [480, 270],
) {
  const seen = typeof faces === "function" ? faces : () => faces;
  const proposal = proposeCamera(clip(pictures, seen, shape), ...shape);
  if (!proposal) return null;
  const ratio = proposal.splitRatio!;
  return {
    proposal,
    camera: visible(proposal.top!, ratio, shape),
    content: visible(proposal, 1 - ratio, shape),
  };
}

function expectInside(inner: Box, outer: Box) {
  expect(inner.x).toBeGreaterThanOrEqual(outer.x - 1);
  expect(inner.y).toBeGreaterThanOrEqual(outer.y - 1);
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width + 1);
  expect(inner.y + inner.height).toBeLessThanOrEqual(
    outer.y + outer.height + 1,
  );
}

describe("camera suggestions", () => {
  it("frames a webcam beside the content without repeating it or showing its neighbors", () => {
    const photo = { x: 400, y: 10, width: 60, height: 60 };
    const streamer = { x: 62, y: 74, width: 54, height: 70, score: 0.8 };
    for (const width of [156, 250]) {
      const webcam = { x: 0, y: 30, width, height: 170, live: true };
      const { proposal, camera, content } = propose(
        [webcam, photo],
        (frame) => [
          { x: 412, y: 18, width: 34, height: 44, score: 0.95 },
          // The streamer is missed once, and a character shows up twice with a better score.
          ...(frame === 2 ? [] : [{ ...streamer, x: streamer.x + frame * 2 }]),
          ...(frame === 1 || frame === 2
            ? [{ x: 250, y: 60, width: 100, height: 130, score: 0.95 }]
            : []),
        ],
      )!;
      expect(proposal.layout).toBe("split");
      expectInside(streamer, camera);
      expectInside(camera, webcam);
      expectInside(content, {
        x: width,
        y: 0,
        width: 480 - width,
        height: 270,
      });
      expect(content.height).toBeGreaterThan(240);
    }
  });

  it("prefers the streamer's webcam to the faces of the content", () => {
    const webcam = { x: 318, y: 170, width: 150, height: 86, live: true };
    const window = { x: 140, y: 20, width: 200, height: 120, live: true };
    const smaller = { x: 58, y: 12, width: 60, height: 34, live: true };
    const streamer = { x: 376, y: 176, width: 34, height: 44, score: 0.7 };
    for (const [pictures, rival] of [
      [[], { x: 20, y: 50, width: 120, height: 150, score: 0.95 }],
      [[window], { x: 215, y: 40, width: 50, height: 64, score: 0.95 }],
      [[smaller], { x: 81, y: 18, width: 14, height: 18, score: 0.7 }],
    ] as [Picture[], Face][]) {
      const { proposal, camera } = propose(
        [webcam, ...pictures],
        [rival, streamer],
      )!;
      expectInside(streamer, camera);
      expectInside(camera, webcam);
      expect(proposal).toMatchObject({ x: 0.5, y: 0.5, zoom: 1 });
    }
  });

  it("does not take long hair that stays still for the sides of the webcam", () => {
    const webcam = { x: 0, y: 0, width: 240, height: 135, live: true };
    const hair = { x: 88, y: 16, width: 64, height: 92 };
    const face = { x: 101, y: 38, width: 38, height: 50 };
    const { camera } = propose(
      [
        { ...face, live: true, oval: true },
        { ...hair, height: 84, light: 60, oval: true },
        { ...hair, y: 58, height: 50, light: 60 },
        webcam,
      ],
      [{ ...face, score: 0.8 }],
    )!;
    expectInside(hair, camera);
    expectInside(camera, webcam);
  });

  it("leaves room around the head when the webcam fills the frame", () => {
    const face = { x: 210, y: 90, width: 54, height: 70, score: 0.9 };
    const webcam = { x: 0, y: 0, width: 480, height: 270, live: true };
    const { camera } = propose([webcam], [face])!;
    expect(camera.height).toBeCloseTo(140);
    expect(camera.x + camera.width / 2).toBeCloseTo(237);
    expectInside(face, camera);
  });

  it("gives a narrow webcam a taller panel and accepts a dark one", () => {
    const webcam = { x: 384, y: 0, width: 96, height: 270, live: true };
    const streamer = { x: 404, y: 60, width: 56, height: 72, score: 0.8 };
    const { proposal, camera } = propose(
      [{ ...webcam, light: 9 }],
      [streamer],
    )!;
    expect(proposal.splitRatio).toBeGreaterThan(0.4);
    expect(proposal.splitRatio).toBeLessThanOrEqual(0.5);
    expectInside(streamer, camera);
    expectInside(camera, webcam);
  });

  it("proposes nothing for photos, passing or tiny faces and empty frames", () => {
    const photo = { x: 20, y: 20, width: 50, height: 64 };
    const webcam = { ...photo, live: true };
    const face = { x: 25, y: 26, width: 40, height: 52, score: 0.95 };
    const larger = { x: 14, y: 12, width: 62, height: 80, score: 0.95 };
    const tiny = { x: 40, y: 40, width: 7, height: 9, score: 0.95 };
    expect(propose([webcam], [face])).not.toBeNull();
    expect(propose([photo], [face])).toBeNull();
    expect(propose([photo], [larger])).toBeNull();
    expect(propose([webcam], (frame) => (frame < 2 ? [face] : []))).toBeNull();
    expect(propose([webcam], [tiny])).toBeNull();
    expect(propose([], [])).toBeNull();
  });

  it("stays within the limits of the editor for every frame shape and face", () => {
    for (const [width, height] of [
      [480, 270],
      [270, 480],
      [360, 270],
      [640, 160],
    ])
      for (const size of [0.05, 0.3, 0.9])
        for (const at of [-0.05, 0.4, 0.95]) {
          const face = {
            x: width * at,
            y: height * at,
            width: height * size * 0.75,
            height: height * size,
            score: 0.9,
          };
          const { proposal } = propose([], [face], [width, height])!;
          for (const box of [proposal, proposal.top!]) {
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x).toBeLessThanOrEqual(1);
            expect(box.y).toBeGreaterThanOrEqual(0);
            expect(box.y).toBeLessThanOrEqual(1);
            expect(box.zoom).toBeGreaterThanOrEqual(0.1);
            expect(box.zoom).toBeLessThanOrEqual(1);
          }
        }
  });

  it("samples across files using timestamps local to each recording", () => {
    const samples = sampleSlices([
      { path: "one", startMs: 4000, endMs: 6000 },
      { path: "two", startMs: 500, endMs: 8500 },
    ]);
    expect(samples.map((s) => s.seconds)).toEqual([5, 1.5, 3.5, 5.5, 7.5]);
    expect(samples[1].path).toBe("two");
    expect(() => sampleSlices([])).toThrow();
  });
});
