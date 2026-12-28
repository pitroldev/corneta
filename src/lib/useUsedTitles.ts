import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { api } from "./api";
import { finishedLives } from "./finishedLives";
import { useT } from "./i18n";
import { runWhenIdle } from "./idle";
import type { LiveSummary } from "./types";
import { usedTitles, type RemovedTitles, type UsedTitle } from "./usedTitles";

const REMOVED_KEY = "corneta.titles.removed";
const MOST_REMOVED = 200;

function readRemoved(): RemovedTitles {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(REMOVED_KEY) ?? "{}",
    );
    return saved && typeof saved === "object" ? (saved as RemovedTitles) : {};
  } catch {
    return {};
  }
}

const useMemory = create<{
  lives: readonly LiveSummary[];
  removed: RemovedTitles;
}>(() => ({ lives: [], removed: readRemoved() }));

function keepRemoved(removed: RemovedTitles) {
  const newest = Object.entries(removed)
    .sort(([, a], [, b]) => b - a)
    .slice(0, MOST_REMOVED);
  const kept = Object.fromEntries(newest);
  useMemory.setState({ removed: kept });
  try {
    localStorage.setItem(REMOVED_KEY, JSON.stringify(kept));
  } catch {
    /* It only comes back the next time the app opens. */
  }
}

/** Takes a title off the list and returns the way back. */
export function removeTitle({ key }: UsedTitle): () => void {
  keepRemoved({ ...useMemory.getState().removed, [key]: Date.now() });
  return () => {
    const { [key]: _, ...others } = useMemory.getState().removed;
    keepRemoved(others);
  };
}

/** The titles of the lives so far, read out of the way and again after each live. */
export function useUsedTitles(): UsedTitle[] {
  const t = useT();
  useEffect(() => {
    let current = true;
    const read = () =>
      void finishedLives(t).then(
        (lives) => {
          if (current) useMemory.setState({ lives });
        },
        // Writing a title works without this help.
        () => {},
      );
    const cancel = runWhenIdle(read);
    const unsubscribe = api.subscribeSessionsChanged(read);
    return () => {
      current = false;
      cancel();
      unsubscribe();
    };
  }, [t]);
  const lives = useMemory((s) => s.lives);
  const removed = useMemory((s) => s.removed);
  return useMemo(() => usedTitles(lives, removed), [lives, removed]);
}
