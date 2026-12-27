import { describe, expect, it } from "vitest";
import { BEST, cropHeight, LENGTH, MOMENTS, noise } from "./replay";

describe("replay desk", () => {
  it("is loudest where the chat gave a moment away", () => {
    const slices = 160;
    const bars = noise(slices);
    const loudest = bars.indexOf(Math.max(...bars));
    const second = ((loudest + 0.5) / slices) * LENGTH;
    expect(MOMENTS.every(({ burst }) => burst <= BEST.burst)).toBe(true);
    expect(Math.abs(second - BEST.at)).toBeLessThan(LENGTH / slices);
    expect(bars.every((bar) => bar > 0 && bar <= 1)).toBe(true);
  });

  it("keeps the crop's shape equal to the space below the camera", () => {
    const crop = { x: 0.3, y: 0, w: 0.4 };
    for (const share of [0.25, 0.35, 0.5]) {
      const height = cropHeight(crop, share);
      const shape = (crop.w * 16) / (height * 9);
      expect(shape).toBeCloseTo(9 / (16 * (1 - share)), 6);
    }
  });
});
