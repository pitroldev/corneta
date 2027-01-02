import { describe, expect, it } from "vitest";
import { lensOf, troubleOf } from "./lens";

const trackWith = (capabilities: object | null, settings: object) =>
  ({
    ...(capabilities && { getCapabilities: () => capabilities }),
    getSettings: () => settings,
  }) as unknown as MediaStreamTrack;

describe("a camera of the phone", () => {
  it("offers only what it has", () => {
    const back = { torch: true, zoom: { min: 1, max: 8, step: 0.1 } };
    expect(
      lensOf(trackWith(back, { facingMode: "environment", zoom: 1 })),
    ).toEqual({
      facing: "environment",
      light: false,
      zoom: 1,
      zooms: [1, 2, 4],
    });
    const wide = { zoom: { min: 0.5, max: 2 } };
    expect(lensOf(trackWith(wide, { facingMode: "user" }))).toEqual({
      facing: "user",
      light: null,
      zoom: 1,
      zooms: [0.5, 1, 2],
    });
    // Firefox does not say what a camera can do, and a webcam has no side.
    expect(lensOf(trackWith(null, {}))).toEqual({
      facing: null,
      light: null,
      zoom: 1,
      zooms: [],
    });
  });

  it("says why it does not open", () => {
    const named = (name: string) => Object.assign(new Error(), { name });
    expect(troubleOf(named("NotAllowedError"))).toBe("blocked");
    expect(troubleOf(named("SecurityError"))).toBe("blocked");
    expect(troubleOf(named("NotFoundError"))).toBe("missing");
    expect(troubleOf(named("OverconstrainedError"))).toBe("missing");
    expect(troubleOf(named("NotReadableError"))).toBe("busy");
    expect(troubleOf("?")).toBe("busy");
  });
});
