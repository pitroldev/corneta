import { describe, expect, it } from "vitest";
import { locate, plan, stagger } from "./track";

describe("bars along the page", () => {
  const rests = plan(
    [
      { from: 0, to: 200 },
      { from: 900, to: 1100 },
      { from: 2000, to: 2300 },
    ],
    5000,
  );

  it("rests in a dock and travels between docks", () => {
    expect(locate(rests, -50)).toMatchObject({ at: 0, t: 0 });
    expect(locate(rests, 150)).toMatchObject({ at: 0, t: 0 });
    expect(locate(rests, 550)).toEqual({ at: 0, next: 1, t: 0.5 });
    expect(locate(rests, 1000)).toMatchObject({ at: 1, t: 0 });
    expect(locate(rests, 9000)).toMatchObject({ at: 2, t: 0 });
  });

  it("never lets two rests overlap", () => {
    const tight = plan(
      [
        { from: 0, to: 600 },
        { from: 500, to: 900 },
        { from: 910, to: 1200 },
      ],
      5000,
    );
    for (let i = 1; i < tight.length; i++) {
      expect(tight[i].from).toBeGreaterThan(tight[i - 1].to);
      expect(tight[i].to).toBeGreaterThanOrEqual(tight[i].from);
    }
  });

  it("arrives at the last dock even when the page ends early", () => {
    const short = plan(
      [
        { from: 0, to: 100 },
        { from: 900, to: 1200 },
      ],
      700,
    );
    expect(locate(short, 700)).toMatchObject({ at: 1, t: 0 });
  });

  it("starts every bar at rest and brings all of them home", () => {
    for (const order of [0, 0.5, 1]) {
      expect(stagger(0, order)).toBe(0);
      expect(stagger(1, order)).toBe(1);
    }
    expect(stagger(0.4, 0)).toBeGreaterThan(stagger(0.4, 1));
  });
});
