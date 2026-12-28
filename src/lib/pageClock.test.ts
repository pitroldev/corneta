import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { heardAgo, onPageClock } from "./pageClock";

const MINUTE = 60_000;
beforeEach(() => vi.useFakeTimers({ now: 90 * MINUTE }));
afterEach(() => vi.useRealTimers());

it("counts the same time when the clock of the computer is set in the middle", () => {
  const before = Date.now() - 5 * MINUTE;
  const passed = () => performance.now() - onPageClock(before);
  expect(passed()).toBe(5 * MINUTE);
  for (const jump of [60 * MINUTE, -120 * MINUTE]) {
    vi.setSystemTime(Date.now() + jump);
    expect(passed()).toBe(5 * MINUTE);
  }
  vi.advanceTimersByTime(MINUTE);
  expect(passed()).toBe(6 * MINUTE);

  // What comes after that has the new time.
  const later = Date.now();
  vi.advanceTimersByTime(MINUTE);
  expect(performance.now() - onPageClock(later)).toBe(MINUTE);
});

it("believes the engine when the clock was set before the page opened", () => {
  const passed = (date: number) => performance.now() - onPageClock(date);
  for (const jump of [60 * MINUTE, -120 * MINUTE]) {
    // The engine dated it, someone set the clock, and only then did the page open.
    const date = Date.now() - 7 * MINUTE - jump;
    heardAgo(date, 7 * MINUTE);
    expect(passed(date)).toBe(7 * MINUTE);
    vi.advanceTimersByTime(MINUTE);
    heardAgo(date, 8 * MINUTE + 12);
    expect(passed(date)).toBe(8 * MINUTE);
  }
  heardAgo(null, MINUTE);
  heardAgo(Date.now(), undefined);
  expect(passed(Date.now() - 2 * MINUTE)).toBe(2 * MINUTE);
});

it("never counts back from a date that is still to come", () => {
  expect(performance.now() - onPageClock(Date.now() + MINUTE)).toBe(0);
});
