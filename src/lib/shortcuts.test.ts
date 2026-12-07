import { describe, expect, it } from "vitest";
import {
  captureShortcut,
  navigationShortcutIndex,
  shortcutErrorKey,
  shortcutLabel,
} from "./shortcuts";

const event = {
  code: "KeyK",
  ctrlKey: true,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  isComposing: false,
  repeat: false,
};

describe("sidebar navigation shortcuts", () => {
  const optionThree = {
    ...event,
    ctrlKey: false,
    altKey: true,
    code: "Digit3",
    key: "£",
    defaultPrevented: false,
  };

  it("identifies an Option-modified number row by position and preserves numeric keypad input", () => {
    expect(navigationShortcutIndex(optionThree)).toBe(2);
    expect(
      navigationShortcutIndex({ ...optionThree, code: "Numpad2", key: "2" }),
    ).toBe(1);
  });

  it.each([
    { altKey: false },
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
    { isComposing: true },
    { defaultPrevented: true },
    { code: "KeyE", key: "Dead" },
    { code: "", key: "" },
  ])("leaves other key combinations alone (%j)", (patch) => {
    expect(navigationShortcutIndex({ ...optionThree, ...patch })).toBe(-1);
  });
});

describe("global shortcut capture", () => {
  it.each([
    ["Space", false, "Control+Space"],
    ["Digit1", true, "Control+Shift+Digit1"],
    ["Equal", true, "Control+Shift+Equal"],
    ["NumpadAdd", false, "Control+NumpadAdd"],
    ["NumpadEnter", false, "Control+NumpadEnter"],
    ["NumpadDecimal", false, "Control+NumpadDecimal"],
    ["KeyQ", false, "Control+KeyQ"],
    ["F24", false, "Control+F24"],
  ])(
    "encodes %s with Shift=%s independently of the typed character",
    (code, shiftKey, value) => {
      expect(captureShortcut({ ...event, code, shiftKey })).toEqual({
        kind: "shortcut",
        value,
      });
    },
  );

  it("keeps the Windows/Super modifier distinct from Control", () => {
    expect(
      captureShortcut({ ...event, ctrlKey: false, metaKey: true }),
    ).toEqual({ kind: "shortcut", value: "Super+KeyK" });
    expect(captureShortcut({ ...event, metaKey: true })).toEqual({
      kind: "shortcut",
      value: "Control+Super+KeyK",
    });
  });

  it("cancels on Escape and ignores modifier-only, repeated and composition events", () => {
    expect(captureShortcut({ ...event, code: "Escape" })).toEqual({
      kind: "cancel",
    });
    for (const patch of [
      { code: "ControlLeft" },
      { code: "MetaRight" },
      { repeat: true },
      { isComposing: true },
    ])
      expect(captureShortcut({ ...event, ...patch })).toEqual({
        kind: "ignore",
      });
  });

  it("rejects unsupported codes without manufacturing an accelerator", () => {
    for (const code of ["", "Unidentified", "IntlBackslash", "F25"])
      expect(captureShortcut({ ...event, code })).toEqual({
        kind: "unsupported",
      });
    expect(captureShortcut({ ...event, ctrlKey: false })).toEqual({
      kind: "needsModifier",
    });
  });

  it("classifies typed errors without treating every failure as a conflict", () => {
    for (const code of [
      "invalid",
      "inUse",
      "unavailable",
      "registerFailed",
      "unregisterFailed",
      "cleanupFailed",
    ])
      expect(shortcutErrorKey({ code })).toBe(`settings.hotkey.toast.${code}`);
    expect(shortcutErrorKey("transport failed")).toBe(
      "settings.hotkey.toast.registerFailed",
    );
    expect(shortcutErrorKey({ code: "toString" })).toBe(
      "settings.hotkey.toast.registerFailed",
    );
  });
});

describe("shortcut labels", () => {
  it("shows Mac modifiers without changing the stored accelerator", () => {
    expect(shortcutLabel("CommandOrControl+Alt+KeyL", true)).toBe("⌘+⌥+L");
    expect(shortcutLabel("Super+F9", true)).toBe("⌘+F9");
  });

  it.each([
    ["CommandOrControl+Alt+L", "Ctrl+Alt+L"],
    ["Control+Alt+KeyL", "Ctrl+Alt+L"],
    ["Control+Shift+Digit1", "Ctrl+Shift+1"],
    ["Super+F9", "Win+F9"],
    ["Control+NumpadAdd", "Ctrl+NumpadAdd"],
  ])("shows %s as %s", (value, label) => {
    expect(shortcutLabel(value, false)).toBe(label);
  });
});
