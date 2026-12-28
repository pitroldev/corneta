import { create } from "zustand";
import { IS_MAC } from "./api/runtime";

/** Long enough for Alt+Tab and a quick Alt+1 to pass without a flash of keys. */
const HOLD_MS = 280;

interface KeyTips {
  /** Alt is held: every button shows the keys that do the same. */
  shown: boolean;
  /** The desktop keeps the global shortcuts, and Corneta does not know their keys. */
  byDesktop: boolean;
}

export const useKeyTips = create<KeyTips>(() => ({
  shown: false,
  byDesktop: false,
}));

const TYPES =
  "input:not([type=checkbox], [type=radio], [type=range], [type=button]), textarea, [contenteditable=true]";

/**
 * Whether Alt with this key writes in the field with the focus. Option does with any key, and on
 * Windows the number pad types a character by its code.
 */
export const altWrites = (
  code = "",
  focused: Element | null = document.activeElement,
  mac = IS_MAC,
) =>
  (mac || code.startsWith("Numpad")) &&
  focused !== null &&
  focused.matches(TYPES);

/** `ready` tells whether the keys work now: not with a dialog open. */
export function bindKeyTips(ready: () => boolean): () => void {
  let waiting: ReturnType<typeof setTimeout> | undefined;
  const hide = () => {
    clearTimeout(waiting);
    waiting = undefined;
    if (useKeyTips.getState().shown) useKeyTips.setState({ shown: false });
  };
  const onDown = (event: KeyboardEvent) => {
    if (event.key !== "Alt") {
      // After one screen the next one may be a number away, so the keys stay.
      if (!/^Digit[1-9]$/.test(event.code)) hide();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.shiftKey || !ready()) return;
    // Windows gives a lone Alt to the window menu, which would take the next key.
    event.preventDefault();
    waiting ??= setTimeout(() => useKeyTips.setState({ shown: true }), HOLD_MS);
  };
  const onUp = (event: KeyboardEvent) => {
    if (event.key === "Alt") hide();
  };
  window.addEventListener("keydown", onDown);
  window.addEventListener("keyup", onUp);
  window.addEventListener("blur", hide);
  document.addEventListener("visibilitychange", hide);
  return () => {
    hide();
    window.removeEventListener("keydown", onDown);
    window.removeEventListener("keyup", onUp);
    window.removeEventListener("blur", hide);
    document.removeEventListener("visibilitychange", hide);
  };
}
