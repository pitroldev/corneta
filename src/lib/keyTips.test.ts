import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { altWrites, bindKeyTips, useKeyTips } from "./keyTips";

const page = new EventTarget();
const press = (type: "keydown" | "keyup", key: string, held = {}) => {
  const event = Object.assign(new Event(type, { cancelable: true }), {
    key,
    code: /^\d$/.test(key) ? `Digit${key}` : key,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    ...held,
  });
  page.dispatchEvent(event);
  return event;
};
const shown = () => useKeyTips.getState().shown;

let ready = true;
let unbind = () => {};
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", new EventTarget());
  ready = true;
  unbind = bindKeyTips(() => ready);
});
afterEach(() => {
  unbind();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("shows the keys while Alt is held alone and not before it is a hold", () => {
  // Windows would otherwise open the window menu when Alt goes up.
  expect(press("keydown", "Alt", { altKey: true }).defaultPrevented).toBe(true);
  vi.advanceTimersByTime(200);
  // The system repeats a held key, which must not start the wait again.
  press("keydown", "Alt", { altKey: true });
  expect(shown()).toBe(false);
  vi.advanceTimersByTime(100);
  expect(shown()).toBe(true);
  press("keyup", "Alt");
  expect(shown()).toBe(false);
});

it("does not flash the keys for a quick Alt+Tab", () => {
  press("keydown", "Alt", { altKey: true });
  vi.advanceTimersByTime(100);
  page.dispatchEvent(new Event("blur"));
  vi.advanceTimersByTime(1000);
  expect(shown()).toBe(false);
});

it("keeps the keys from one screen to the next and drops them for any other key", () => {
  press("keydown", "Alt", { altKey: true });
  vi.advanceTimersByTime(300);
  const number = (event: Event) => event.preventDefault();
  page.addEventListener("keydown", number, { capture: true, once: true });
  press("keydown", "2", { altKey: true });
  expect(shown()).toBe(true);
  press("keydown", "Control", { altKey: true, ctrlKey: true });
  expect(shown()).toBe(false);
});

it("stays quiet when the keys do nothing or Alt comes with another key", () => {
  ready = false;
  expect(press("keydown", "Alt", { altKey: true }).defaultPrevented).toBe(
    false,
  );
  vi.advanceTimersByTime(1000);
  expect(shown()).toBe(false);
  ready = true;
  press("keydown", "Alt", { altKey: true, ctrlKey: true });
  vi.advanceTimersByTime(1000);
  expect(shown()).toBe(false);
});

it("leaves Alt to the text being written where it writes something", () => {
  const field = (writes: boolean) =>
    ({ matches: () => writes }) as unknown as Element;
  expect(altWrites("Digit2", field(true), true)).toBe(true);
  expect(altWrites("Digit2", field(false), true)).toBe(false);
  expect(altWrites("Digit2", null, true)).toBe(false);
  expect(altWrites("Digit2", field(true), false)).toBe(false);
  // Alt+0231 on the number pad is how Windows types a ç without the key.
  expect(altWrites("Numpad2", field(true), false)).toBe(true);
  expect(altWrites("Numpad2", field(false), false)).toBe(false);
});
