import { describe, expect, it } from "vitest";
import type { ShortcutAction } from "./api/types";
import {
  captureShortcut,
  GAME_CHAT_KEYS,
  holdShortcuts,
  navigationShortcutIndex,
  shortcutErrorKey,
  shortcutKeys,
  shortcutLabel,
  shortcuts,
  takenByAnother,
  type ShortcutSetting,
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

  it("separates the keys, so that each one gets its own cap", () => {
    expect(shortcutKeys("Control+Alt+KeyH", false)).toEqual([
      "Ctrl",
      "Alt",
      "H",
    ]);
    expect(shortcutKeys("", false)).toEqual([]);
  });

  it.each([
    ["CommandOrControl+Alt+L", "Ctrl+Alt+L"],
    ["Control+Alt+KeyL", "Ctrl+Alt+L"],
    [GAME_CHAT_KEYS.gameChatShortcut, "Ctrl+Alt+H"],
    ["Control+Shift+Digit1", "Ctrl+Shift+1"],
    ["Super+F9", "Win+F9"],
    ["Control+Alt+ArrowUp", "Ctrl+Alt+↑"],
    ["Control+Alt+ArrowDown", "Ctrl+Alt+↓"],
    ["Control+NumpadAdd", "Ctrl+Num +"],
    ["Alt+Numpad7", "Alt+Num 7"],
    ["Control+Comma", "Ctrl+Comma"],
  ])("shows %s as %s", (value, label) => {
    expect(shortcutLabel(value, false)).toBe(label);
  });
});

describe("keys taken when the app opens", () => {
  const saved = {
    liveShortcut: "CommandOrControl+Alt+L",
    markMomentShortcut: "",
    brbShortcut: "",
    counterUpShortcut: "Control+Alt+KeyU",
    counterDownShortcut: "",
    ...GAME_CHAT_KEYS,
  };
  /** Refuses these actions, as the system does when another program has the key. */
  const system = (...taken: ShortcutAction[]) => {
    const asked: string[] = [];
    return {
      asked,
      register: async (value: string, action: ShortcutAction) => {
        asked.push(`${action} ${value}`);
        if (taken.includes(action)) throw { code: "inUse" };
      },
    };
  };

  it("asks for every saved key, in order, and only where the chat can go over a game", async () => {
    const windows = system();
    expect(
      await holdShortcuts(saved, shortcuts(true), windows.register),
    ).toEqual([]);
    expect(windows.asked).toEqual([
      "toggleLive CommandOrControl+Alt+L",
      "counterUp Control+Alt+KeyU",
      "gameChat Control+Alt+KeyH",
      "chatCorner Control+Alt+KeyY",
    ]);
    const other = system();
    await holdShortcuts(saved, shortcuts(false), other.register);
    expect(other.asked).toHaveLength(2);
  });

  it("tells a key the streamer chose from one that came with the app", async () => {
    const { register } = system("counterUp", "gameChat");
    const refused = await holdShortcuts(saved, shortcuts(true), register);
    expect(refused.map(({ key, chosen }) => [key, chosen])).toEqual([
      ["counterUpShortcut", true],
      ["gameChatShortcut", false],
    ]);
    const changed = { ...saved, gameChatShortcut: "Control+Shift+KeyG" };
    expect(
      await holdShortcuts(changed, shortcuts(true), register),
    ).toMatchObject([
      { key: "counterUpShortcut", chosen: true },
      { key: "gameChatShortcut", chosen: true, error: { code: "inUse" } },
    ]);
  });

  it("gives a key saved twice to the action the streamer chose", async () => {
    const held = new Set<string>();
    const refused = await holdShortcuts(
      { ...saved, markMomentShortcut: GAME_CHAT_KEYS.gameChatShortcut },
      shortcuts(true),
      async (value) => {
        if (held.has(value)) throw { code: "inUse" };
        held.add(value);
      },
    );
    expect(refused).toMatchObject([{ key: "gameChatShortcut", chosen: false }]);
  });

  it("knows a key another action has while the system does not hold it", () => {
    const corner = GAME_CHAT_KEYS.chatCornerShortcut;
    const taken = (key: ShortcutSetting, value: string, gameChat = true) =>
      takenByAnother(saved, shortcuts(gameChat), key, value);
    expect(taken("markMomentShortcut", corner)).toBe(true);
    expect(taken("chatCornerShortcut", corner)).toBe(false);
    expect(taken("markMomentShortcut", "")).toBe(false);
    expect(taken("markMomentShortcut", corner, false)).toBe(false);
  });
});
