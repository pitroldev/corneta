import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { useI18n } from "../../lib/i18n";
import type { LiveSummary, SessionMeta } from "../../lib/types";

let latest: LiveSummary[] | null = null;

/** Follows the reports: the first read also summarizes the ones that have no summary yet. */
export function useLives(sessions: SessionMeta[] | null): LiveSummary[] | null {
  const { t } = useI18n();
  const [lives, setLives] = useState(latest);
  useEffect(() => {
    if (!sessions) return;
    let current = true;
    void api
      .listLives(t)
      .then((next) => {
        latest = next;
        if (current) setLives(next);
      })
      // The reports still open without the summaries of the older lives.
      .catch(() => {
        if (current) setLives((known) => known ?? []);
      });
    return () => {
      current = false;
    };
  }, [sessions, t]);
  return lives;
}
