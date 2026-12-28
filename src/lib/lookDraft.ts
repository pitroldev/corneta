/** The look only the streamer sees, while viewers still have the one before. */
import { useMemo } from "react";
import { create } from "zustand";
import { sameDrawings } from "./channelLook";
import { isRunning } from "./liveTargets";
import { useStore } from "./store";
import type { AppSettings } from "./types";
import { editedSince } from "./useDraft";

type Patch = Partial<AppSettings>;
type Key = keyof AppSettings;
/** The editor only changes the look; the screen also has what the streamer does during a live. */
export type LookPlace = "editor" | "screen";

/** What the streamer keeps to use later: no viewer sees it change. */
const SHELF: readonly Key[] = ["overlaySavedLooks", "overlayMedia"];
/** What is on the screen of the live and where, who appears in it and whether it makes noise. */
const COMMANDS: readonly Key[] = [
  "overlayEnabled",
  "overlayOff",
  "overlayPosition",
  "overlayChatPosition",
  "overlayHighlightPosition",
  "overlayCounterPosition",
  "overlaySound",
  "overlayShowFollows",
  "overlayChatHidden",
  "overlayChatHiddenNames",
  "overlayChatHideBots",
  "overlayChatHideCommands",
];

function waits(
  key: Key,
  value: unknown,
  saved: AppSettings,
  place: LookPlace,
): boolean {
  if (key === "channelLook")
    return !sameDrawings(value as AppSettings["channelLook"], saved[key]);
  return (
    key.startsWith("overlay") &&
    !SHELF.includes(key) &&
    !(place === "screen" && COMMANDS.includes(key))
  );
}

/** Whatever the order things were changed in, and with what is missing the same as undefined. */
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const [x, y] = [a, b] as Record<string, unknown>[];
  return (
    Array.isArray(a) === Array.isArray(b) &&
    Object.keys({ ...x, ...y }).every((key) => same(x![key], y![key]))
  );
}

const entries = (patch: Patch) => Object.entries(patch) as [Key, never][];

/** What viewers still do not have; null when they have it all. */
export function stillWaiting(
  saved: AppSettings,
  draft: Patch | null,
): Patch | null {
  const left = entries(draft ?? {}).filter(
    ([key, value]) => !same(value, saved[key]),
  );
  return left.length ? Object.fromEntries(left) : null;
}

/** Tells apart what a change does to the live now from what waits for the streamer. */
export function splitChange(
  saved: AppSettings,
  draft: Patch | null,
  change: Patch,
  place: LookPlace,
): { now: Patch; draft: Patch | null } {
  const now: Patch = {};
  const later: Patch = { ...draft };
  for (const [key, value] of entries(change)) {
    if (waits(key, value, saved, place)) later[key] = value;
    else {
      now[key] = value;
      // Otherwise what was waiting would take the place of what was just asked for.
      delete later[key];
    }
  }
  return { now, draft: stillWaiting({ ...saved, ...now }, later) };
}

interface LookDraft {
  draft: Patch | null;
  /** Somebody asked for the look of the channel, and the overlays screen has to open on it. */
  asked: boolean;
}
/** Outside the screens, so that leaving one of them loses nothing. */
export const useLookDraft = create<LookDraft>(() => ({
  draft: null,
  asked: false,
}));

/** The settings as the streamer sees them, and whether viewers have the same. */
function viewOf(saved: AppSettings, live: boolean, draft: Patch | null) {
  const waiting = stillWaiting(saved, draft);
  return {
    saved,
    live,
    waiting,
    settings: waiting ? { ...saved, ...waiting } : saved,
    /** Changes wait during a live and, after it, while the ones before them still do. */
    holding: waiting !== null || (live && !saved.lookStraightOnAir),
  };
}

let endedAt = -Infinity;
useStore.subscribe(({ snapshot }, { snapshot: before }) => {
  if (isRunning(before) && !isRunning(snapshot)) endedAt = performance.now();
});

const viewNow = () => {
  const { config, snapshot } = useStore.getState();
  const { draft } = useLookDraft.getState();
  // What was typed during a live was meant to wait, however late its field is left.
  const live = isRunning(snapshot) || editedSince() < endedAt;
  return config && viewOf(config.settings, live, draft);
};

export function useLook() {
  const saved = useStore((s) => s.config!.settings);
  const live = useStore((s) => isRunning(s.snapshot));
  const draft = useLookDraft((s) => s.draft);
  return useMemo(() => viewOf(saved, live, draft), [saved, live, draft]);
}

/** Changes the look: at once or, during a live, only for the streamer. */
export function changeLook(change: Patch, place: LookPlace): void {
  const now = viewNow();
  if (!now) return;
  const { setSettings } = useStore.getState();
  if (!now.holding) return setSettings(change);
  const next = splitChange(now.saved, now.waiting, change, place);
  if (Object.keys(next.now).length) setSettings(next.now);
  useLookDraft.setState({ draft: next.draft });
}

/** Viewers get everything that waits. Returns the way back, where it waits again. */
export function putOnAir(): () => void {
  const { saved: before, waiting } = viewNow() ?? {};
  if (!before || !waiting) return () => {};
  useStore.getState().setSettings(waiting);
  useLookDraft.setState({ draft: null });
  return () => {
    const { saved } = viewNow()!;
    // What changed again since then is newer, and stays.
    const back = entries(waiting).filter(([key, value]) =>
      same(saved[key], value),
    );
    useStore
      .getState()
      .setSettings(Object.fromEntries(back.map(([key]) => [key, before[key]])));
    useLookDraft.setState(({ draft }) => ({
      draft: { ...Object.fromEntries(back), ...draft },
    }));
  };
}

/** Viewers keep what they have. Returns the way back to what was waiting. */
export function dropDraft(): () => void {
  const { draft: dropped } = useLookDraft.getState();
  useLookDraft.setState({ draft: null });
  return () =>
    useLookDraft.setState(({ draft }) => ({ draft: { ...dropped, ...draft } }));
}

/** Goes to where the look of the channel is chosen, from any screen. */
export function openYourLook(): void {
  useLookDraft.setState({ asked: true });
  useStore.getState().requestNavigate("overlays");
}
