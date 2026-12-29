import { describe, expect, it } from "vitest";
import {
  covers,
  FIT,
  focusOn,
  openingZoom,
  sizeAt,
  ZOOM_LEVELS,
} from "./picture-view";

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 800 };
/** The main window of the app, exported at twice its size. */
const WINDOW = { width: 1656, height: 1174 };

describe("enlarged pictures", () => {
  it("opens a wide picture large enough to read on a phone, and whole on a desktop", () => {
    const level = openingZoom(PHONE, WINDOW);
    expect(ZOOM_LEVELS[level]).toBeGreaterThan(1);
    expect(sizeAt(level, PHONE, WINDOW).width).toBeGreaterThan(PHONE.width);

    expect(openingZoom(DESKTOP, WINDOW)).toBe(FIT);
    const { width, height } = sizeAt(FIT, DESKTOP, WINDOW);
    expect(width).toBeLessThan(DESKTOP.width);
    expect(height).toBeLessThan(DESKTOP.height);
  });

  it("never opens a small picture larger than its file", () => {
    const small = { width: 300, height: 200 };
    expect(sizeAt(openingZoom(DESKTOP, small), DESKTOP, small)).toEqual(small);
  });

  it("looks at the middle of a small mark and at the start of one wider than the screen", () => {
    const shown = { width: 780, height: 500 };
    const button = focusOn({ box: [80, 90, 10, 8] }, shown, PHONE);
    expect(button.x).toBeCloseTo(0.85);
    expect(button.y).toBeCloseTo(0.94);

    const wholeRow = focusOn({ box: [0, 40, 100, 10] }, shown, PHONE);
    const leftEdge = wholeRow.x * shown.width - PHONE.width / 2;
    expect(leftEdge).toBeLessThanOrEqual(0);
    expect(leftEdge).toBeGreaterThan(-PHONE.width * 0.1);
  });

  it("knows which mark was touched", () => {
    const mark = { box: [10, 20, 30, 10] } as const;
    expect(covers(mark, { x: 0.25, y: 0.25 })).toBe(true);
    expect(covers(mark, { x: 0.25, y: 0.35 })).toBe(false);
    expect(covers(mark, { x: 0.05, y: 0.25 })).toBe(false);
  });
});
