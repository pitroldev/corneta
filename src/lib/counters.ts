import { insertAt } from "./configOps";
import type { MessageKey } from "./i18n";
import type { AppSettings, Counter, CounterIcon } from "./types";
import { uid } from "./utils";

// The native side applies the same limits.
export const MAX_COUNTERS = 6;
export const MAX_COUNTER_VALUE = 99_999;
export const MAX_COUNTER_NAME = 24;
const MAX_DECK_KEYS = 10;

export const COUNTER_PRESETS: readonly {
  icon: CounterIcon;
  name: MessageKey;
}[] = [
  { icon: "skull", name: "counter.preset.deaths" },
  { icon: "trophy", name: "counter.preset.wins" },
  { icon: "flag", name: "counter.preset.losses" },
  { icon: "star", name: "counter.preset.other" },
];

const deckKey = (id: string) => `counter:${id}`;

/** The one the keyboard shortcuts change: the first that viewers see, as on the native side. */
export const byShortcut = <One extends Pick<Counter, "shown">>(
  counters: readonly One[],
): One | undefined => counters.find(({ shown }) => shown) ?? counters[0];

/**
 * Adds a counter that viewers see. The phone's built-in keys include every shown counter, but a
 * customized set only gets the ones placed in it.
 */
export function withCounter(
  { counters, deckLayout }: AppSettings,
  icon: CounterIcon,
  name: string,
): Partial<AppSettings> {
  const counter: Counter = { id: uid("cnt"), name, icon, shown: true };
  const room = deckLayout.length > 0 && deckLayout.length < MAX_DECK_KEYS;
  return {
    counters: [...counters, counter],
    ...(room && { deckLayout: [...deckLayout, deckKey(counter.id)] }),
  };
}

export function withoutCounter(
  { counters, deckLayout }: AppSettings,
  id: string,
): Partial<AppSettings> {
  return {
    counters: counters.filter((counter) => counter.id !== id),
    deckLayout: deckLayout.filter((key) => key !== deckKey(id)),
  };
}

/**
 * Puts a removed counter back where it was in `before`, with its key on a customized phone. Whatever
 * else changed since then stays.
 */
export function withCounterBack(
  { counters, deckLayout }: AppSettings,
  before: AppSettings,
  id: string,
): Partial<AppSettings> {
  const index = before.counters.findIndex((counter) => counter.id === id);
  if (index < 0 || counters.some((counter) => counter.id === id)) return {};
  const key = deckKey(id);
  const others = before.deckLayout.filter((other) => other !== key);
  const sameKeys = others.join() === deckLayout.join();
  const room = deckLayout.length > 0 && deckLayout.length < MAX_DECK_KEYS;
  return {
    counters: insertAt(counters, before.counters[index]!, index),
    ...(others.length < before.deckLayout.length &&
      (sameKeys || room) && {
        deckLayout: insertAt(deckLayout, key, before.deckLayout.indexOf(key)),
      }),
  };
}

/** The number a person typed, inside what a counter can show. */
export function counterValue(text: string): number {
  const digits = text.replace(/\D/g, "");
  return Math.min(MAX_COUNTER_VALUE, Number(digits || 0));
}
