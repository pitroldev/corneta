import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ClipSegmentSlice } from "../../../lib/api";
import { CENTERED, configuredFraming } from "../../../lib/export/framing";
import { analyzeClip } from "../../../lib/smartCut";
import { useStore } from "../../../lib/store";
import type { Reframe } from "../../../lib/types";
import type { PictureTaker } from "./pictures";

interface Known {
  /** What someone arranged by hand. */
  own?: Reframe;
  /** Where the camera was found, or null when no steady face showed up. */
  found?: Reframe | null;
  /** The search broke, or was called off. */
  missed?: "failed" | "cancelled";
}

const NOTHING: Known = {};

/** How each cut fills an upright picture. Whoever never arranged one gets their camera found. */
export function useFramings(pictures: PictureTaker | null) {
  const targets = useStore((s) => s.config?.targets);
  const usual = useMemo(() => configuredFraming(targets ?? []), [targets]);
  const [known, setKnown] = useState<Readonly<Record<string, Known>>>({});
  const [searching, setSearching] = useState<string | null>(null);
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  const learn = useCallback(
    (id: string, news: Known) =>
      setKnown((all) => ({ ...all, [id]: { ...all[id], ...news } })),
    [],
  );
  const stop = useCallback(() => {
    running.current?.abort();
    running.current = null;
    setSearching(null);
  }, []);
  const find = useCallback(
    async (id: string, slices: ClipSegmentSlice[]) => {
      running.current?.abort();
      const token = new AbortController();
      running.current = token;
      setSearching(id);
      // Both read the same files, and someone is waiting for this one.
      const letGo = pictures?.hold();
      let news: Known;
      try {
        news = {
          found: await analyzeClip(slices, token.signal),
          own: undefined,
          missed: undefined,
        };
      } catch {
        news = { missed: "failed" };
      }
      letGo?.();
      if (token.signal.aborted) return;
      learn(id, news);
      stop();
    },
    [learn, pictures, stop],
  );

  return {
    searching,
    known: (id: string) => known[id] ?? NOTHING,
    /** Undefined while its camera was never looked for. */
    decided(id: string): Reframe | undefined {
      const { own, found, missed } = known[id] ?? NOTHING;
      const settled = found !== undefined || missed !== undefined;
      return own ?? found ?? usual ?? (settled ? CENTERED : undefined);
    },
    find,
    /** Leaves the search for later. */
    stop,
    learn,
    /** Someone would rather arrange it by hand. */
    giveUp(id: string) {
      stop();
      learn(id, { missed: "cancelled" });
    },
    arrange(id: string, own: Reframe) {
      if (searching) stop();
      learn(id, { own });
    },
    /** Back to what it was before anyone touched it. */
    restore: (id: string) => learn(id, { own: undefined }),
  };
}

export type Framings = ReturnType<typeof useFramings>;
