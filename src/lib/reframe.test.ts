import { describe, expect, it } from "vitest";
import {
  DEFAULT_SPLIT_TOP,
  SPLIT_RATIO,
  cropDraft,
  cropFractions,
  cropRegions,
  draftReframe,
  framingKey,
  reframeKey,
  splitHeights,
  splitParts,
} from "./reframe";

describe("split portrait geometry", () => {
  it("matches the native even heights for every ratio", () => {
    for (const outH of [1280, 1920, 1366, 960]) {
      for (let step = 0; step <= 50; step++) {
        const [top, bottom] = splitHeights(outH, 0.2 + step * 0.01)!;
        expect(top % 2, `${outH}`).toBe(0);
        expect(bottom % 2, `${outH}`).toBe(0);
        expect(top + bottom).toBe(outH);
      }
    }
    expect(splitHeights(1280, 0.35)).toEqual([448, 832]);
    expect(splitHeights(1280, Number.NaN)).toEqual([448, 832]);
    expect(splitHeights(40, 0.25)).toBeNull();
  });

  it("keeps split regions inside the stage while the single frame keeps its formula", () => {
    // 720x448 camera strip is wider than 16:9: its height shrinks instead of stretching.
    const wide = cropFractions(1, 720 / 320, true);
    expect(wide.w).toBeCloseTo(1);
    expect(wide.h).toBeLessThan(1);
    const portrait = cropFractions(0.8, 720 / 1280, false);
    expect(portrait.h).toBe(0.8);
    expect(portrait.w).toBeCloseTo((0.8 * 0.5625) / (16 / 9));
    expect(cropFractions(0.8, 720 / 1280, true)).toEqual(portrait);
  });

  it("fills the camera defaults the engine uses when a split has no region yet", () => {
    expect(splitParts({ x: 0.5, y: 0.5, zoom: 1, layout: "split" })).toEqual({
      top: DEFAULT_SPLIT_TOP,
      ratio: SPLIT_RATIO.default,
    });
  });
});

describe("crop being edited", () => {
  const size = { width: 720, height: 1280 };

  it("goes back to exactly what was saved", () => {
    const single = { x: 0.2, y: 0.5, zoom: 0.8 };
    expect(draftReframe(cropDraft(single), single)).toEqual(single);
    const split = {
      ...single,
      layout: "split" as const,
      top: { x: 0, y: 1, zoom: 0.3 },
      splitRatio: 0.4,
    };
    expect(draftReframe(cropDraft(split), split)).toEqual(split);
    expect(draftReframe(cropDraft())).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
  });

  it("remembers the camera when the split is turned off", () => {
    const camera = { x: 0, y: 0, zoom: 0.2 };
    const split = {
      x: 0.5,
      y: 0.5,
      zoom: 1,
      layout: "split" as const,
      top: camera,
    };
    const single = { ...cropDraft(split), layout: "single" as const };
    expect(draftReframe(single, split)).toMatchObject({
      layout: "single",
      top: camera,
    });
  });

  it("places every region inside the stage", () => {
    const [only, ...none] = cropRegions(cropDraft(), size);
    expect(none).toEqual([]);
    expect(only).toMatchObject({ id: "main", top: 0, h: 1 });
    expect(only!.left + only!.w / 2).toBeCloseTo(0.5);

    const regions = cropRegions({ ...cropDraft(), layout: "split" }, size);
    expect(regions.map((region) => region.id)).toEqual(["camera", "main"]);
    // The camera starts in the bottom right corner.
    expect(regions[0]!.left + regions[0]!.w).toBeCloseTo(1);
    expect(regions[0]!.top + regions[0]!.h).toBeCloseTo(1);
  });
});

describe("rendition key", () => {
  it("is unchanged for one frame and ignores leftover split fields", () => {
    expect(reframeKey()).toBe("0.5000:0.5000:1.0000");
    expect(
      reframeKey({
        x: 0.2,
        y: 0.5,
        zoom: 0.8,
        layout: "single",
        top: { x: 0, y: 0, zoom: 0.3 },
        splitRatio: 0.4,
      }),
    ).toBe("0.2000:0.5000:0.8000");
  });

  it("separates split crops and clamps them like the engine", () => {
    const split = {
      x: 0.5,
      y: 0.5,
      zoom: 1,
      layout: "split" as const,
      top: { x: 1, y: 1, zoom: 0.3 },
      splitRatio: 0.4,
    };
    expect(reframeKey(split)).toBe(
      "split:0.4000:1.0000:1.0000:0.3000:0.5000:0.5000:1.0000",
    );
    expect(reframeKey({ ...split, splitRatio: 9 })).toBe(
      reframeKey({ ...split, splitRatio: 0.5 }),
    );
    expect(reframeKey({ ...split, top: { x: 1, y: 1, zoom: 0 } })).toContain(
      "split:0.4000:1.0000:1.0000:0.1000:",
    );
  });

  it("tells apart crops that differ in some scene, whatever their order", () => {
    const shared = { x: 0.5, y: 0.5, zoom: 1 };
    const talk = { scene: "Talk", x: 0.1, y: 0.5, zoom: 0.8 };
    const game = { scene: "Game", x: 0.9, y: 0.5, zoom: 0.8 };
    const key = framingKey({ reframe: shared, sceneReframes: [talk, game] });
    expect(framingKey({ reframe: shared })).toBe(reframeKey(shared));
    expect(key).not.toBe(reframeKey(shared));
    expect(framingKey({ reframe: shared, sceneReframes: [game, talk] })).toBe(
      key,
    );
    expect(framingKey({ reframe: shared, sceneReframes: [game] })).not.toBe(
      key,
    );
    // A scene saved with the shared crop changes nothing.
    expect(framingKey({ sceneReframes: [{ scene: "Talk", ...shared }] })).toBe(
      reframeKey(shared),
    );
  });
});
