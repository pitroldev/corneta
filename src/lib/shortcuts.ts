import type { DesktopShortcutLabels, ShortcutAction } from "./api/types";
import type { MessageKey } from "./i18n";
import type { AppSettings } from "./types";

export type ShortcutSetting =
  | "liveShortcut"
  | "markMomentShortcut"
  | "brbShortcut"
  | "counterUpShortcut"
  | "counterDownShortcut"
  | "gameChatShortcut"
  | "chatCornerShortcut";

export interface AppShortcut {
  action: ShortcutAction;
  key: ShortcutSetting;
  label: MessageKey;
}

/** The shortcuts every system has, in the order of the native `Action::ALL`. */
const EVERYWHERE = [
  { action: "toggleLive", key: "liveShortcut", label: "settings.hotkey.live" },
  {
    action: "markMoment",
    key: "markMomentShortcut",
    label: "settings.hotkey.markMoment",
  },
  { action: "brb", key: "brbShortcut", label: "settings.hotkey.brb" },
  {
    action: "counterUp",
    key: "counterUpShortcut",
    label: "settings.hotkey.counterUp",
  },
  {
    action: "counterDown",
    key: "counterDownShortcut",
    label: "settings.hotkey.counterDown",
  },
] as const satisfies readonly AppShortcut[];

export const GAME_CHAT_SHORTCUTS = [
  {
    action: "gameChat",
    key: "gameChatShortcut",
    label: "settings.hotkey.gameChat",
  },
  {
    action: "chatCorner",
    key: "chatCornerShortcut",
    label: "settings.hotkey.chatCorner",
  },
] as const satisfies readonly AppShortcut[];

/** Settings travel between systems, so one that cannot put the chat over a game may still have its keys. */
export function shortcuts(gameChat: boolean): readonly AppShortcut[] {
  return gameChat ? [...EVERYWHERE, ...GAME_CHAT_SHORTCUTS] : EVERYWHERE;
}

/** The keys the chat over a game comes with, the same as in the native settings. */
export const GAME_CHAT_KEYS = {
  gameChatShortcut: "Control+Alt+KeyH",
  chatCornerShortcut: "Control+Alt+KeyY",
} as const satisfies Partial<Record<ShortcutSetting, string>>;

export interface RefusedShortcut {
  key: ShortcutSetting;
  error: unknown;
  /** Whether the streamer chose it, instead of it coming with the app. */
  chosen: boolean;
}

/**
 * Takes the saved keys from the system and tells which ones it refused. They go in order, so a key
 * saved twice stays with the first one: what the streamer chose comes before what came with the app.
 */
export async function holdShortcuts<Key extends ShortcutSetting>(
  saved: Readonly<Pick<AppSettings, Key>>,
  wanted: readonly (AppShortcut & { key: Key })[],
  register: (value: string, action: ShortcutAction) => Promise<void>,
): Promise<RefusedShortcut[]> {
  const cameSet: Partial<Record<ShortcutSetting, string>> = GAME_CHAT_KEYS;
  const refused: RefusedShortcut[] = [];
  for (const { action, key } of wanted) {
    const value = saved[key];
    if (!value) continue;
    try {
      await register(value, action);
    } catch (error) {
      refused.push({ key, error, chosen: value !== cameSet[key] });
    }
  }
  return refused;
}

/**
 * Whether another action already has this key. The system only refuses a key that is held, and the one
 * that moves the chat is not while the chat is closed.
 */
export function takenByAnother(
  saved: Readonly<Pick<AppSettings, ShortcutSetting>>,
  actions: readonly AppShortcut[],
  key: ShortcutSetting,
  value: string,
): boolean {
  return (
    value !== "" &&
    actions.some((other) => other.key !== key && saved[other.key] === value)
  );
}

const DESKTOP_SHORTCUTS_KEY = "corneta.desktop-shortcuts";

export function desktopShortcutsEnabled(): boolean {
  try {
    return localStorage.getItem(DESKTOP_SHORTCUTS_KEY) === "enabled";
  } catch {
    return false;
  }
}

export function rememberDesktopShortcuts(enabled: boolean): void {
  try {
    if (enabled) localStorage.setItem(DESKTOP_SHORTCUTS_KEY, "enabled");
    else localStorage.removeItem(DESKTOP_SHORTCUTS_KEY);
  } catch {
    // The active portal session remains usable when persistent storage is unavailable.
  }
}

export function desktopShortcutLabels(
  translate: (key: MessageKey) => string,
): DesktopShortcutLabels {
  const [live, mark, brb, up, down] = EVERYWHERE;
  const [gameChat, corner] = GAME_CHAT_SHORTCUTS;
  return [
    translate(live.label),
    translate(mark.label),
    translate(brb.label),
    translate(up.label),
    translate(down.label),
    translate(gameChat.label),
    translate(corner.label),
  ];
}

export type ShortcutFailureCode =
  | "invalid"
  | "inUse"
  | "unavailable"
  | "registerFailed"
  | "unregisterFailed"
  | "cleanupFailed";

const failureKeys: Record<ShortcutFailureCode, MessageKey> = {
  invalid: "settings.hotkey.toast.invalid",
  inUse: "settings.hotkey.toast.inUse",
  unavailable: "settings.hotkey.toast.unavailable",
  registerFailed: "settings.hotkey.toast.registerFailed",
  unregisterFailed: "settings.hotkey.toast.unregisterFailed",
  cleanupFailed: "settings.hotkey.toast.cleanupFailed",
};

export function shortcutErrorKey(error: unknown): MessageKey {
  const code =
    error && typeof error === "object" && "code" in error ? error.code : null;
  return typeof code === "string" &&
    Object.prototype.hasOwnProperty.call(failureKeys, code)
    ? failureKeys[code as ShortcutFailureCode]
    : failureKeys.registerFailed;
}

export function navigationShortcutIndex(
  event: Pick<
    KeyboardEvent,
    | "key"
    | "code"
    | "altKey"
    | "ctrlKey"
    | "metaKey"
    | "shiftKey"
    | "isComposing"
    | "defaultPrevented"
  >,
): number {
  if (
    !event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.isComposing ||
    event.defaultPrevented
  )
    return -1;
  if (/^[1-9]$/.test(event.key)) return Number(event.key) - 1;
  // Option can produce a symbol even when the physical key is on the number row.
  if (!event.shiftKey && /^Digit[1-9]$/.test(event.code))
    return Number(event.code.slice(-1)) - 1;
  return -1;
}

export type ShortcutCaptureResult =
  | { kind: "cancel" | "ignore" | "needsModifier" | "unsupported" }
  | { kind: "shortcut"; value: string };

const namedCodes = new Set([
  "Backquote",
  "Backslash",
  "BracketLeft",
  "BracketRight",
  "Pause",
  "Comma",
  "Equal",
  "Minus",
  "Period",
  "Quote",
  "Semicolon",
  "Slash",
  "Backspace",
  "CapsLock",
  "Enter",
  "Space",
  "Tab",
  "Delete",
  "End",
  "Home",
  "Insert",
  "PageDown",
  "PageUp",
  "PrintScreen",
  "ScrollLock",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "NumLock",
  "NumpadAdd",
  "NumpadDecimal",
  "NumpadDivide",
  "NumpadEnter",
  "NumpadEqual",
  "NumpadMultiply",
  "NumpadSubtract",
  "AudioVolumeDown",
  "AudioVolumeUp",
  "AudioVolumeMute",
  "MediaPlay",
  "MediaPause",
  "MediaPlayPause",
  "MediaStop",
  "MediaTrackNext",
  "MediaTrackPrevious",
]);

/** Match backend physical Code names, not layout-dependent characters. */
export function captureShortcut(
  event: Pick<
    KeyboardEvent,
    | "code"
    | "ctrlKey"
    | "altKey"
    | "shiftKey"
    | "metaKey"
    | "isComposing"
    | "repeat"
  >,
): ShortcutCaptureResult {
  const code = event.code;
  if (event.isComposing || event.repeat) return { kind: "ignore" };
  if (code === "Escape") return { kind: "cancel" };
  if (/^(Control|Alt|Shift|Meta|OS)(Left|Right)$/.test(code))
    return { kind: "ignore" };
  const modifiers = [];
  if (event.ctrlKey) modifiers.push("Control");
  if (event.metaKey) modifiers.push("Super");
  if (event.altKey) modifiers.push("Alt");
  if (event.shiftKey) modifiers.push("Shift");
  if (!modifiers.length) return { kind: "needsModifier" };
  if (
    !namedCodes.has(code) &&
    !/^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|F(?:[1-9]|1[0-9]|2[0-4]))$/.test(code)
  )
    return { kind: "unsupported" };
  return { kind: "shortcut", value: [...modifiers, code].join("+") };
}

const MODIFIER_LABELS: Record<string, string> = {
  CommandOrControl: "Ctrl",
  CmdOrCtrl: "Ctrl",
  Control: "Ctrl",
  Ctrl: "Ctrl",
  Super: "Win",
  Meta: "Win",
  Alt: "Alt",
  Option: "Alt",
  Shift: "Shift",
};

/** What the keyboard has printed on it. Punctuation is left out: its codes change place with the layout. */
const KEY_LABELS: Record<string, string> = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  NumpadAdd: "Num +",
  NumpadSubtract: "Num -",
  NumpadMultiply: "Num *",
  NumpadDivide: "Num /",
  NumpadEnter: "Num Enter",
};

/** The keys of a stored accelerator, one by one: "CommandOrControl+Alt+KeyL" → Ctrl, Alt, L. */
export function shortcutKeys(
  value: string,
  mac = typeof navigator !== "undefined" && /Mac/.test(navigator.platform),
): string[] {
  const labels = mac
    ? {
        ...MODIFIER_LABELS,
        CommandOrControl: "⌘",
        CmdOrCtrl: "⌘",
        Super: "⌘",
        Meta: "⌘",
        Option: "⌥",
        Alt: "⌥",
      }
    : MODIFIER_LABELS;
  return value
    .split("+")
    .filter(Boolean)
    .map(
      (part) =>
        labels[part] ??
        KEY_LABELS[part] ??
        part
          .replace(/^Key([A-Z])$/, "$1")
          .replace(/^Digit(\d)$/, "$1")
          .replace(/^Numpad(\d)$/, "Num $1"),
    );
}

/** Human label for a stored accelerator: "CommandOrControl+Alt+KeyL" → "Ctrl+Alt+L". */
export const shortcutLabel = (value: string, mac?: boolean): string =>
  shortcutKeys(value, mac).join("+");
