import { useMemo, useState } from "react";
import { api } from "./api";
import { useI18n, type I18n } from "./i18n";
import { toast } from "./toast";
import type { SessionMeta } from "./types";
import { errMsg } from "./utils";

const ALLOWED_KEY = "corneta.leaving-allowed";

function readAllowed(): Set<string> {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(ALLOWED_KEY) ?? "[]");
    return new Set(Array.isArray(ids) ? ids.map(String) : []);
  } catch {
    return new Set();
  }
}

/** What the next live removes, while there is still time to keep it. */
export function useLeaving(
  sessions: readonly SessionMeta[] | null,
  onKept: () => void,
) {
  const { t } = useI18n();
  const [allowed, setAllowed] = useState(readAllowed);
  const [busy, setBusy] = useState<string | null>(null);
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const leaving = useMemo(
    () =>
      (sessions ?? []).filter(
        (s) => s.leaving && !allowed.has(s.id) && !kept.has(s.id),
      ),
    [sessions, allowed, kept],
  );

  const keep = async (id: string) => {
    setBusy(id);
    try {
      await api.setSessionPinned(id, true);
      setKept((ids) => new Set(ids).add(id));
      toast.success(t("lives.pin.done"));
      onKept();
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setBusy(null);
    }
  };
  const allow = () => {
    const ids = new Set((sessions ?? []).map((s) => s.id));
    const next = new Set(
      [...allowed, ...leaving.map((s) => s.id)].filter((id) => ids.has(id)),
    );
    setAllowed(next);
    try {
      localStorage.setItem(ALLOWED_KEY, JSON.stringify([...next]));
    } catch {
      /* The notice only comes back after a restart. */
    }
  };
  return { leaving, busy, keep, allow };
}

export const onlyRecordings = (leaving: readonly SessionMeta[]) =>
  leaving.every((s) => s.leaving === "space");

export function leavingTitle(
  leaving: readonly SessionMeta[],
  { t, tp, fmt }: Pick<I18n, "t" | "tp" | "fmt">,
): string {
  const [first] = leaving;
  if (leaving.length > 1)
    return tp(
      onlyRecordings(leaving)
        ? "lives.leaving.recordings"
        : "lives.leaving.many",
      leaving.length,
    );
  return t(
    first.leaving === "space"
      ? "lives.leaving.recording"
      : first.hasVideo
        ? "lives.leaving.both"
        : "lives.leaving.report",
    { day: fmt.day(first.startedAt) },
  );
}
