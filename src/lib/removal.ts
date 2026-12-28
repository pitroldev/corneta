import { api } from "./api";
import type { I18n } from "./i18n";
import { insertAt } from "./configOps";
import {
  holdSecret,
  leftSecrets,
  markSecret,
  releaseSecret,
} from "./leftSecrets";
import { MAX_COUNTERS, withCounterBack, withoutCounter } from "./counters";
import { platformName } from "./platforms";
import { ignoreSecondClick } from "./secondClick";
import { useStore } from "./store";
import type { RemovedTarget } from "./store/types";
import { toast, UNDO_MS } from "./toast";
import type { AppSettings, CounterState } from "./types";
import { errMsg } from "./utils";

/** The lists of the settings whose items have a way back once deleted. */
type Lists = Pick<
  AppSettings,
  "alertSources" | "chatSources" | "overlaySavedLooks"
>;

const settingsNow = () => useStore.getState().config?.settings;

/** The notice is one line on the title bar, and a title can have more than a hundred letters. */
const MAX_SAID = 40;

/** Says what was deleted, with the way back; `forGood` runs once nobody can take it anymore. */
export function sayDeleted(
  t: I18n["t"],
  name: string,
  bringBack: () => void,
  {
    said = "core.deleted",
    notes,
    forGood,
    list,
    at,
  }: {
    /** `core.unlisted` is for what goes on existing somewhere else. */
    said?: "core.deleted" | "core.unlisted";
    notes?: readonly string[];
    forGood?: () => void;
    list?: FullList;
    at?: number;
  } = {},
): void {
  const letters = [...name];
  const short =
    letters.length > MAX_SAID
      ? `${letters
          .slice(0, MAX_SAID - 1)
          .join("")
          .trimEnd()}…`
      : name;
  toast.deleted(
    {
      message: t(said, { name: short }),
      notes,
      bringBack,
      forGood,
      list,
      at,
    },
    t("core.undo"),
  );
}

/** The native side applies the same limit. */
export const MAX_SAVED_LOOKS = 30;

/** The lists where only so many fit; the native side cuts what goes over. */
const ROOM = {
  counters: MAX_COUNTERS,
  overlaySavedLooks: MAX_SAVED_LOOKS,
} as const;
type FullList = keyof typeof ROOM;

/** What was deleted from a full list has nowhere to come back to once something new takes its place. */
export function makeRoom(list: FullList): void {
  const used = settingsNow()?.[list].length ?? 0;
  for (let left = toast.leaving(list); left > 0; left--)
    if (used + left >= ROOM[list]) toast.placeTaken(list);
}

/** False, saying so, when the list was filled in some other way meanwhile. */
function hasRoom(list: string, used: number, t: I18n["t"]): boolean {
  if (used < (ROOM[list as FullList] ?? Infinity)) return true;
  toast.error(t("core.undo.full"));
  return false;
}

/**
 * Takes an item out of a list of the settings. Undoing puts back that item alone, so whatever else
 * changed in those seconds stays.
 */
export function removeListed<List extends keyof Lists>(
  list: List,
  id: string,
  {
    name,
    t,
    secret,
    takeOut = (patch) => useStore.getState().setSettings(patch),
  }: {
    /** Absent when there is nothing in it to miss. */
    name?: string;
    t: I18n["t"];
    /** Where its credential is, which goes only when the item can no longer come back. */
    secret?: string;
    /** For a screen that keeps a history of its changes. */
    takeOut?: (patch: Partial<AppSettings>) => void;
  },
): void {
  type Item = NonNullable<Lists[List]>[number];
  const itemsNow = () => (settingsNow()?.[list] ?? []) as Item[];
  const patch = (items: Item[]) => ({ [list]: items }) as Partial<AppSettings>;

  const before = itemsNow();
  const index = before.findIndex((item) => item.id === id);
  const removed = before[index];
  if (!removed) return;
  ignoreSecondClick();
  takeOut(patch(before.filter((item) => item !== removed)));
  const secrets = holdSecrets(secret ? [secret] : []);
  if (!name) return secrets.forget();
  sayDeleted(
    t,
    name,
    () => {
      secrets.keep();
      const now = itemsNow();
      if (now.some((item) => item.id === id)) return;
      if (!hasRoom(list, now.length, t)) return;
      useStore.getState().setSettings(patch(insertAt(now, removed, index)));
    },
    {
      forGood: secrets.forget,
      list: list === "overlaySavedLooks" ? list : undefined,
    },
  );
}

/** Takes a counter off the stream and the phone. Undoing puts it back with its number. */
export function removeCounter(
  { id, name, value }: CounterState,
  t: I18n["t"],
): void {
  const before = settingsNow();
  if (!before) return;
  ignoreSecondClick();
  const { setSettings } = useStore.getState();
  setSettings(withoutCounter(before, id));
  const bringBack = () => {
    const now = settingsNow();
    if (!now || !hasRoom("counters", now.counters.length, t)) return;
    setSettings(withCounterBack(now, before, id));
    // Counting on another one meanwhile leaves this number out of the file, and only a counter that
    // is already saved takes a number.
    const stop = api.subscribeCounters((counters) => {
      if (!counters.some((counter) => counter.id === id)) return;
      stop();
      api
        .setCounter(id, value)
        .catch((error: unknown) => void toast.error(errMsg(error)));
    });
  };
  sayDeleted(t, name, bringBack, { list: "counters" });
}

/** A platform off the list, while a line there takes its place. */
export interface RemovedPlatform extends RemovedTarget {
  name: string;
  /** Its line left the screen. A notice takes over when its ten seconds are not over. */
  leaveList: () => void;
}

export function removePlatform(
  id: string,
  t: I18n["t"],
): RemovedPlatform | undefined {
  const removed = useStore.getState().removeTarget(id);
  if (!removed) return;
  ignoreSecondClick();
  const { target, order } = removed;
  const at = performance.now();
  const secrets = holdSecrets(target.hasKey ? [id] : []);
  const name = target.name.trim() || platformName(target.platformId, t);
  const bringBack = () => {
    secrets.keep();
    removed.bringBack();
  };
  return {
    target,
    order,
    name,
    bringBack,
    leaveList() {
      if (performance.now() - at >= UNDO_MS) return secrets.forget();
      sayDeleted(t, name, bringBack, {
        said: "core.unlisted",
        forGood: secrets.forget,
        at,
      });
    },
  };
}

/**
 * Keeps the credentials of something deleted while it can come back. Some may be of a platform that
 * another profile also uses, and those stay.
 */
export function holdSecrets(ids: readonly string[]) {
  ids.forEach(holdSecret);
  return {
    keep() {
      for (const id of ids.filter(releaseSecret)) markSecret(id, false);
    },
    forget() {
      for (const id of ids.filter(releaseSecret))
        void useStore.getState().forgetKey(id);
    },
  };
}

/** Finishes what the last run was still holding back. */
export async function forgetLeftSecrets(): Promise<void> {
  for (const id of leftSecrets()) await useStore.getState().forgetKey(id);
}
