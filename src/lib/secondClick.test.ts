import { afterEach, beforeEach, expect, it, vi } from "vitest";

let ignoreSecondClick: () => void;
let listener: (event: object) => void;

beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal("window", {
    addEventListener: (
      _kind: string,
      heard: typeof listener,
      capture: boolean,
    ) => {
      expect(capture).toBe(true);
      listener = heard;
    },
  });
  ({ ignoreSecondClick } = await import("./secondClick"));
});
afterEach(() => vi.unstubAllGlobals());

/** Answers whether the page heard this click. */
const click = (at: number, { x = 900, y = 300, detail = 1 } = {}) => {
  let heard = true;
  listener({
    clientX: x,
    clientY: y,
    timeStamp: at,
    detail,
    preventDefault: () => {},
    stopImmediatePropagation: () => void (heard = false),
  });
  return heard;
};

it("drops the second half of a double click on something deleted", () => {
  expect(click(1_000)).toBe(true);
  ignoreSecondClick();
  expect(click(1_110)).toBe(false);
  expect(click(1_240, { x: 906, y: 304 })).toBe(false);
  expect(click(1_600)).toBe(true);
  expect(click(1_700)).toBe(true);
});

it("hears a quick click somewhere else, such as on the way back", () => {
  click(1_000);
  ignoreSecondClick();
  expect(click(1_150, { x: 640, y: 780 })).toBe(true);
  // Back on the first place, it is no longer the second half of anything.
  expect(click(1_250)).toBe(true);
});

it("never drops the keyboard, nor takes an old click for the one that deleted", () => {
  click(1_000);
  expect(click(5_000, { detail: 0 })).toBe(true);
  ignoreSecondClick();
  expect(click(5_100, { detail: 0 })).toBe(true);
  expect(click(5_200)).toBe(true);
});

it("leaves alone the double clicks that delete nothing", () => {
  expect(click(1_000)).toBe(true);
  expect(click(1_110)).toBe(true);
});
