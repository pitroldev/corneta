import { useEffect, useMemo, useState } from "react";
import { api } from "../../lib/api";
import { reportOf, type EndedLive } from "../../lib/endedLive";
import { finishedLives } from "../../lib/finishedLives";
import { useT } from "../../lib/i18n";
import { livesBefore, usualLive, type UsualLive } from "../../lib/lives";
import type { LiveSummary } from "../../lib/types";

/** How long after its end a live may take to have a report. */
const READY_MS = 20_000;

export interface EndedReport {
  /** Undefined until the engine has put it together. */
  live: LiveSummary | undefined;
  /** What the lives before this one got. */
  usual: UsualLive;
  /** It is taking longer than it should. */
  late: boolean;
  retry: () => void;
}

/** Finds the report of the live that has just ended as soon as there is one. */
export function useEndedReport(ended: EndedLive): EndedReport {
  const t = useT();
  const [lives, setLives] = useState<LiveSummary[]>([]);
  const [looked, setLooked] = useState(false);
  const [overdue, setOverdue] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let current = true;
    const look = async () => {
      const next = await finishedLives(t).catch(() => []);
      if (!current) return;
      // An older answer may come after the one that brought it.
      if (reportOf(next, ended)) setLives(next);
      setLooked(true);
    };
    void look();
    const unsubscribe = api.subscribeSessionsChanged(() => void look());
    return () => {
      current = false;
      unsubscribe();
    };
  }, [ended, t, round]);
  useEffect(() => {
    const left = ended.endedAt + READY_MS - Date.now();
    const id = setTimeout(() => setOverdue(true), Math.max(0, left));
    return () => clearTimeout(id);
  }, [ended]);

  const live = useMemo(() => reportOf(lives, ended), [lives, ended]);
  const usual = useMemo(
    () => usualLive(live ? livesBefore(lives, live.startedAt) : []),
    [lives, live],
  );
  return {
    live,
    usual,
    late: !live && looked && overdue,
    retry: () => {
      setLooked(false);
      setRound((n) => n + 1);
    },
  };
}
