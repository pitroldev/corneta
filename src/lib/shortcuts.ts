import type { MessageKey } from "./i18n";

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
): [string, string, string] {
  return [
    translate("settings.hotkey.live"),
    translate("settings.hotkey.markMoment"),
    translate("settings.hotkey.brb"),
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

/** Human label for a stored accelerator: "CommandOrControl+Alt+KeyL" → "Ctrl+Alt+L". */
export function shortcutLabel(
  value: string,
  mac = typeof navigator !== "undefined" && /Mac/.test(navigator.platform),
): string {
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
        part.replace(/^Key([A-Z])$/, "$1").replace(/^Digit(\d)$/, "$1"),
    )
    .join("+");
}
