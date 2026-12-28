import { create } from "zustand";
import { api } from "./api";
import { IS_MAC, IS_TAURI } from "./api/runtime";
import { shortcutKeys } from "./shortcuts";
import { useStore } from "./store";
import type { TextSize } from "./types";

export const TEXT_SIZES: readonly TextSize[] = ["normal", "larger", "largest"];

export const BIGGER_TEXT_KEYS = [...shortcutKeys("CommandOrControl"), "+"];

/** The window is too small for the chosen size, so the native side applies less of it. */
export const useTextHeldBack = create<{ heldBack: boolean }>(() => ({
  heldBack: false,
}));

const isBigger = (key: string) =>
  // On most layouts plus shares its key with equals, and nobody holds Shift for it.
  key === "+" || key === "=";

/** The size asked for with the keys every browser uses to zoom, or null for any other key. */
export function textSizeByKey(
  event: Pick<
    KeyboardEvent,
    "key" | "ctrlKey" | "metaKey" | "altKey" | "isComposing"
  >,
  now: TextSize,
  mac = IS_MAC,
): TextSize | null {
  const command = mac ? event.metaKey && !event.ctrlKey : event.ctrlKey;
  if (!command || event.altKey || event.isComposing) return null;
  const at = TEXT_SIZES.indexOf(now);
  if (isBigger(event.key))
    return TEXT_SIZES[Math.min(at + 1, TEXT_SIZES.length - 1)]!;
  if (event.key === "-" || event.key === "_")
    return TEXT_SIZES[Math.max(at - 1, 0)]!;
  return event.key === "0" ? "normal" : null;
}

/** The answer to a key comes after the choice is saved and the window redrawn. */
const ANSWER_MS = 2_000;

/** `noRoom` runs when someone asks for bigger letters than the window has room for. */
export function bindTextSize(noRoom: () => void): () => void {
  // In a browser these keys zoom the page, which does the same.
  if (!IS_TAURI) return () => {};
  let askedAt = -Infinity;
  const hear = (heldBack: boolean) => {
    useTextHeldBack.setState({ heldBack });
    if (heldBack && performance.now() - askedAt < ANSWER_MS) noRoom();
    askedAt = -Infinity;
  };
  const stop = api.subscribeTextHeldBack(hear);
  void api
    .textHeldBack()
    .then(hear)
    .catch(() => undefined);
  const onKey = (event: KeyboardEvent) => {
    const { config, setSettings } = useStore.getState();
    if (!config || event.defaultPrevented) return;
    const now = config.settings.textSize;
    const next = textSizeByKey(event, now);
    if (!next) return;
    event.preventDefault();
    if (next !== now) setSettings({ textSize: next });
    if (!isBigger(event.key)) return;
    if (useTextHeldBack.getState().heldBack) noRoom();
    else askedAt = performance.now();
  };
  window.addEventListener("keydown", onKey);
  return () => {
    stop();
    window.removeEventListener("keydown", onKey);
  };
}
