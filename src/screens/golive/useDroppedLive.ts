import { useCallback, useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { api } from "../../lib/api";
import { useT } from "../../lib/i18n";
import { accountsReached } from "../../lib/readiness";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { DroppedLiveInfo } from "../../lib/types";
import { useReadinessContext } from "../../lib/useReadiness";
import { errMsg } from "../../lib/utils";

const REFRESH_MS = 60_000;

/** A live that fell while its broadcast is still open on the platform, viewers and all. */
export function useDroppedLive() {
  const t = useT();
  const context = useReadinessContext();
  const accounts = useStore(
    useShallow((s) => accountsReached(s.config!.targets, context)),
  );
  const [dropped, setDropped] = useState<DroppedLiveInfo | null>(null);
  const [ending, setEnding] = useState(false);
  const load = useCallback(() => {
    if (!document.hidden)
      api
        .droppedLive()
        .then(setDropped)
        // Going live works without this offer.
        .catch(() => setDropped(null));
  }, []);
  useEffect(load, [load, accounts]);
  useEffect(() => {
    document.addEventListener("visibilitychange", load);
    window.addEventListener("focus", load);
    return () => {
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener("focus", load);
    };
  }, [load]);
  const found = dropped !== null;
  useEffect(() => {
    if (!found) return;
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [found, load]);

  const end = async () => {
    setEnding(true);
    try {
      await api.endDroppedLive();
      setDropped(null);
      toast.success(t("golive.dropped.ended"));
    } catch (error) {
      toast.error(errMsg(error));
      load();
    } finally {
      setEnding(false);
    }
  };
  // With its platform turned off, starting again would leave that live behind.
  const back = accounts.some((account) => account === dropped?.platform);
  return { dropped: back ? dropped : null, ending, end };
}

export type Dropped = ReturnType<typeof useDroppedLive>;
