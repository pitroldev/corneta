import { describe, expect, it } from "vitest";
import type { Reframe, TargetEncoding } from "../types";
import {
  CAMERA_ON_TOP,
  CENTERED,
  configuredFraming,
  editRegion,
  frameParts,
  movePart,
  regionOf,
} from "./framing";

const WIDE = 16 / 9;

describe("what goes into the upright picture", () => {
  it("takes the full height of the middle of a wide recording", () => {
    const [part, ...rest] = frameParts(CENTERED, WIDE);
    expect(rest).toEqual([]);
    expect(part).toMatchObject({ id: "main", top: 0, h: 1 });
    expect(part.w).toBeCloseTo(0.3164, 4);
    expect(part.left).toBeCloseTo((1 - part.w) / 2, 6);
    expect([part.outTop, part.outHeight]).toEqual([0, 1]);
  });

  it("stacks the camera over the game without stretching either of them", () => {
    for (const aspect of [WIDE, 21 / 9, 4 / 3, 1]) {
      const parts = frameParts(CAMERA_ON_TOP, aspect);
      expect(parts.map(({ id }) => id)).toEqual(["camera", "main"]);
      const [camera, main] = parts;
      expect(camera.outTop).toBe(0);
      expect(main.outTop).toBeCloseTo(camera.outHeight, 6);
      expect(camera.outHeight + main.outHeight).toBeCloseTo(1, 6);
      for (const part of parts) {
        const shown = (part.w * aspect) / part.h;
        expect(shown).toBeCloseTo(1080 / (1920 * part.outHeight), 6);
        expect(part.left + part.w).toBeLessThanOrEqual(1 + 1e-9);
        expect(part.top + part.h).toBeLessThanOrEqual(1 + 1e-9);
      }
    }
  });

  it("uses the engine's height for a camera that never got one", () => {
    const old: Reframe = { ...CAMERA_ON_TOP, splitRatio: undefined };
    expect(frameParts(old, WIDE)[0].outHeight).toBeCloseTo(672 / 1920, 6);
  });
});

describe("moving a piece", () => {
  it("puts its corner where it was dropped, inside the picture", () => {
    const [part] = frameParts(CENTERED, WIDE);
    const moved = movePart(CENTERED, part, 0.6, 0);
    expect(frameParts(moved, WIDE)[0].left).toBeCloseTo(0.6, 6);
    // The window is as tall as the picture, so dragging it down changes nothing.
    expect(movePart(CENTERED, part, 0.6, 0.4).y).toBe(CENTERED.y);
    expect(
      frameParts(movePart(CENTERED, part, 5, 0), WIDE)[0].left,
    ).toBeCloseTo(1 - part.w, 6);
    expect(movePart(CENTERED, part, -5, 0).x).toBe(0);
  });

  it("moves the camera without touching the game, and the other way round", () => {
    const [camera, main] = frameParts(CAMERA_ON_TOP, WIDE);
    const left = movePart(CAMERA_ON_TOP, camera, 0, 0);
    expect(regionOf(left, "camera")).toMatchObject({ x: 0, y: 0 });
    expect(regionOf(left, "main")).toMatchObject({ x: 0.5, y: 0.5, zoom: 1 });
    const right = movePart(CAMERA_ON_TOP, main, 1, 0);
    expect(regionOf(right, "main").x).toBe(1);
    expect(right.top).toBe(CAMERA_ON_TOP.top);
  });

  it("keeps sizes within what the engine accepts", () => {
    expect(editRegion(CENTERED, "main", { zoom: 0.01 }).zoom).toBe(0.25);
    expect(editRegion(CAMERA_ON_TOP, "camera", { zoom: 0 }).top?.zoom).toBe(
      0.1,
    );
    expect(editRegion(CENTERED, "main", { zoom: 3 }).zoom).toBe(1);
    expect(editRegion(CENTERED, "main", { x: NaN }).x).toBe(0);
  });
});

describe("the framing someone already made", () => {
  const target = (enabled: boolean, encoding: Partial<TargetEncoding>) => ({
    enabled,
    encoding: {
      action: "copy",
      encoder: "auto",
      ...encoding,
    } as TargetEncoding,
  });
  const upright = { width: 720, height: 1280 } as TargetEncoding["preset"];
  const wide = { width: 1920, height: 1080 } as TargetEncoding["preset"];
  const a = { ...CENTERED, x: 0.1 };
  const b = { ...CENTERED, x: 0.2 };

  it("prefers the one of a platform in use that takes upright video", () => {
    const targets = [
      target(true, { preset: wide, reframe: a }),
      target(false, { preset: upright, reframe: a }),
      target(true, { preset: upright }),
      target(true, { preset: upright, reframe: b }),
    ];
    expect(configuredFraming(targets)).toBe(b);
    expect(configuredFraming(targets.slice(0, 3))).toBe(a);
    expect(configuredFraming([target(true, { preset: upright })])).toBeNull();
    expect(configuredFraming([])).toBeNull();
  });
});
