import { describe, it, expect } from "vitest";
import { stableCamera, detectCamera } from "./cameraDetection";
import { sampleSlices } from "./smartCut";

describe("camera suggestions", () => {
  it("selects a stable region despite missing frames and a brief second face", () => {
    const face = { x: 0.91, y: 0.88, size: 0.12, score: 24 };
    const r = stableCamera(
      [face, null, { ...face, x: 0.12 }, face, face],
      16 / 9,
    );
    expect(r?.layout).toBe("split");
    expect(r!.top!.x).toBeGreaterThan(0.96);
    expect(r!.top!.y).toBeLessThanOrEqual(1);
    expect(stableCamera([null, face, null, null, face], 16 / 9)).toBeNull();
  });
  it("does not invent a face in an empty frame or accept incompatible models", () => {
    const modelUrl = import.meta.glob<string>("./facefinder.bin", {
      query: "?url&inline",
      import: "default",
      eager: true,
    })["./facefinder.bin"];
    const model = Uint8Array.from(atob(modelUrl.split(",")[1]), (c) =>
      c.charCodeAt(0),
    ).buffer;
    const frame = new Uint8Array(160 * 90);
    expect(detectCamera(model, frame, 160, 90)).toBeNull();
    expect(() => detectCamera(new ArrayBuffer(16), frame, 160, 90)).toThrow();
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
