import { useMemo, useState } from "react";
import { HardDrive, Pin } from "lucide-react";
import { api } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { toast } from "../lib/toast";
import type { SessionMeta } from "../lib/types";
import { cn, errMsg } from "../lib/utils";
import { Button } from "./ui";

const ALLOWED_KEY = "corneta.leaving-allowed";
const SHOWN = 3;

function readAllowed(): Set<string> {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(ALLOWED_KEY) ?? "[]");
    return new Set(Array.isArray(ids) ? ids.map(String) : []);
  } catch {
    return new Set();
  }
}

/** Says what the next live removes while there is still time to keep it. */
export function LeavingNotice({
  sessions,
  titles,
  onKept,
  className,
}: {
  sessions: readonly SessionMeta[] | null;
  /** Stream titles by session, when they are known. */
  titles?: ReadonlyMap<string, string>;
  onKept: () => void;
  className?: string;
}) {
  const { t, tp, fmt } = useI18n();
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
  if (!leaving.length) return null;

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

  const [first] = leaving;
  const single = leaving.length === 1;
  const title = single ? titles?.get(first.id) : undefined;
  const onlyRecordings = leaving.every((s) => s.leaving === "space");
  const keepButton = (session: SessionMeta) => (
    <Button
      variant={single ? "primary" : "subtle"}
      size="sm"
      loading={busy === session.id}
      disabled={busy !== null}
      aria-label={t("lives.leaving.keep.aria", {
        day: fmt.day(session.startedAt),
      })}
      onClick={() => void keep(session.id)}
    >
      {busy !== session.id && <Pin className="size-4" />}
      {t("lives.leaving.keep")}
    </Button>
  );

  return (
    <section
      role="status"
      className={cn(
        "rounded-lg border-2 border-warn/50 bg-warn/12 p-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-md bg-warn text-night">
          <HardDrive className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <h3 className="text-xl leading-tight">
            {single
              ? t(
                  first.leaving === "space"
                    ? "lives.leaving.recording"
                    : first.hasVideo
                      ? "lives.leaving.both"
                      : "lives.leaving.report",
                  { day: fmt.day(first.startedAt) },
                )
              : tp(
                  onlyRecordings
                    ? "lives.leaving.recordings"
                    : "lives.leaving.many",
                  leaving.length,
                )}
          </h3>
          {title && <p className="mt-0.5 font-display font-bold">{title}</p>}
          <p className="mt-0.5 text-sm text-ink-muted">
            {t(onlyRecordings ? "lives.leaving.space" : "lives.leaving.count")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {single && keepButton(first)}
          <Button variant="ghost" size="sm" onClick={allow}>
            {t(single ? "lives.leaving.allow" : "lives.leaving.allowMany")}
          </Button>
        </div>
      </div>
      {!single && (
        <ul className="mt-3 flex flex-col gap-1.5">
          {leaving.slice(0, SHOWN).map((session) => (
            <li
              key={session.id}
              className="flex items-center gap-3 rounded-md bg-surface/70 py-1.5 pr-1.5 pl-3 text-sm"
            >
              <span className="font-display font-extrabold">
                {fmt.day(session.startedAt)}
              </span>
              <span className="min-w-0 flex-1 truncate text-ink-muted">
                {titles?.get(session.id) ?? fmt.dur(session.durationSec)}
              </span>
              {keepButton(session)}
            </li>
          ))}
          {leaving.length > SHOWN && (
            <li className="px-3 text-xs font-bold text-ink-muted">
              {t("lives.leaving.more", { n: leaving.length - SHOWN })}
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
