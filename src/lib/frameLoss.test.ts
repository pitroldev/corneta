import { describe, expect, it } from "vitest";
import { addLoss, lastLoss, losingFrames, type FrameLoss } from "./frameLoss";

describe("lost frames", () => {
  it("needs a burst, and forgets it", () => {
    let losses: readonly FrameLoss[] = [];
    losses = addLoss(losses, 4, 1_000);
    expect(losingFrames(losses, 1_000)).toBe(false);
    losses = addLoss(losses, 8, 3_000);
    expect(losingFrames(losses, 3_000)).toBe(true);
    expect(losingFrames(losses, 15_900)).toBe(true);
    expect(losingFrames(losses, 16_100)).toBe(false);
  });

  it("stays quiet about a frame lost now and then", () => {
    let losses: readonly FrameLoss[] = [];
    for (let i = 1; i < 200; i++) {
      losses = addLoss(losses, 1, i * 4_000);
      expect(losingFrames(losses, i * 4_000)).toBe(false);
    }
    expect(losses.length).toBeLessThan(10);
  });

  it("keeps the same list while nothing is lost", () => {
    const losses = addLoss([], 3, 1_000);
    expect(addLoss(losses, 0, 90_000)).toBe(losses);
    expect(lastLoss(losses)).toBe(1_000);
    expect(lastLoss(undefined)).toBeUndefined();
  });
});
