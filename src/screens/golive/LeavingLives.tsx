import { useCallback, useEffect, useState } from "react";
import { LeavingNotice } from "../../components/LeavingNotice";
import { api } from "../../lib/api";
import { useT } from "../../lib/i18n";
import { runWhenIdle } from "../../lib/idle";
import { liveTitles } from "../../lib/lives";
import type { SessionMeta } from "../../lib/types";

/** Going live is what removes old recordings, so the warning also belongs next to that button. */
export function LeavingLives() {
  const t = useT();
  const [sessions, setSessions] = useState<SessionMeta[] | null>(null);
  const [titles, setTitles] = useState<ReadonlyMap<string, string>>();
  const load = useCallback(() => {
    void (async () => {
      const found = await api.listSessions(t);
      setSessions(found);
      if (found.some((session) => session.leaving))
        setTitles(liveTitles(await api.listLives(t)));
    })()
      // Reports shows the same warning and its own error.
      .catch(() => {});
  }, [t]);
  useEffect(() => runWhenIdle(load), [load]);
  return <LeavingNotice sessions={sessions} titles={titles} onKept={load} />;
}
