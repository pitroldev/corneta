import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { TextSize } from "./types";

const mocks = vi.hoisted(() => ({
  hear: (_heldBack: boolean) => {},
  textSize: "normal" as string,
}));
vi.mock("./api/runtime", () => ({ IS_MAC: false, IS_TAURI: true }));
vi.mock("./api", () => ({
  api: {
    textHeldBack: async () => false,
    subscribeTextHeldBack: (cb: (heldBack: boolean) => void) => {
      mocks.hear = cb;
      return () => {};
    },
  },
}));
vi.mock("./store", () => ({
  useStore: {
    getState: () => ({
      config: { settings: { textSize: mocks.textSize } },
      setSettings: (next: { textSize: TextSize }) => {
        mocks.textSize = next.textSize;
      },
    }),
  },
}));
import { bindTextSize, textSizeByKey, useTextHeldBack } from "./textSize";

const press = (key: string, held: Partial<KeyboardEvent> = {}) => ({
  key,
  ctrlKey: true,
  metaKey: false,
  altKey: false,
  isComposing: false,
  ...held,
});
const windows = (key: string, now: TextSize, held?: Partial<KeyboardEvent>) =>
  textSizeByKey(press(key, held), now, false);

it("walks the sizes with plus and minus and goes back with zero", () => {
  expect(windows("+", "normal")).toBe("larger");
  expect(windows("=", "larger")).toBe("largest");
  expect(windows("+", "largest")).toBe("largest");
  expect(windows("-", "largest")).toBe("larger");
  expect(windows("-", "normal")).toBe("normal");
  expect(windows("0", "largest")).toBe("normal");
});

it("leaves every other key alone", () => {
  expect(windows("1", "normal")).toBeNull();
  expect(windows("+", "normal", { ctrlKey: false })).toBeNull();
  // AltGr arrives as Ctrl and Alt together, and types on many layouts.
  expect(windows("+", "normal", { altKey: true })).toBeNull();
  expect(windows("+", "normal", { isComposing: true })).toBeNull();
});

it("follows the command key on a Mac", () => {
  const held = { ctrlKey: false, metaKey: true };
  expect(textSizeByKey(press("+", held), "normal", true)).toBe("larger");
  expect(textSizeByKey(press("+"), "normal", true)).toBeNull();
  expect(textSizeByKey(press("+", held), "normal", false)).toBeNull();
});

const page = new EventTarget();
const type = (key: string) => {
  const event = Object.assign(
    new Event("keydown", { cancelable: true }),
    press(key),
  );
  page.dispatchEvent(event);
  return event;
};
const noRoom = vi.fn();
let unbind = () => {};
beforeEach(async () => {
  vi.stubGlobal("window", page);
  mocks.textSize = "normal";
  noRoom.mockClear();
  unbind = bindTextSize(noRoom);
  await Promise.resolve();
});
afterEach(() => {
  unbind();
  vi.unstubAllGlobals();
});

it("tells about the lack of room only to who asked for bigger letters", () => {
  // The window was made smaller: nobody asked for anything now.
  mocks.hear(true);
  expect(useTextHeldBack.getState().heldBack).toBe(true);
  expect(noRoom).not.toHaveBeenCalled();
  mocks.hear(false);

  expect(type("+").defaultPrevented).toBe(true);
  expect(mocks.textSize).toBe("larger");
  expect(noRoom).not.toHaveBeenCalled();
  mocks.hear(true);
  expect(noRoom).toHaveBeenCalledTimes(1);

  // Asking again, with no room left to answer with.
  type("+");
  expect(noRoom).toHaveBeenCalledTimes(2);
  type("-");
  expect(noRoom).toHaveBeenCalledTimes(2);
});
