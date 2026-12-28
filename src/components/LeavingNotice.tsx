import { HardDrive } from "lucide-react";
import { useI18n } from "../lib/i18n";
import { lasted } from "../lib/liveDays";
import type { SessionMeta } from "../lib/types";
import { leavingTitle, onlyRecordings, useLeaving } from "../lib/useLeaving";
import { cn } from "../lib/utils";
import { NoticeLine } from "./NoticeLine";
import { Button } from "./ui";

const SHOWN = 3;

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
  const i18n = useI18n();
  const { t, fmt } = i18n;
  const { leaving, busy, keep, allow } = useLeaving(sessions, onKept);
  if (!leaving.length) return null;

  const [first] = leaving;
  const single = leaving.length === 1;
  const title = single && titles?.get(first.id);
  const keepButton = (session: SessionMeta) => (
    <Button
      size="sm"
      loading={busy === session.id}
      disabled={busy !== null}
      aria-label={t("lives.leaving.keep.aria", {
        day: fmt.day(session.startedAt),
      })}
      onClick={() => void keep(session.id)}
    >
      {t("lives.leaving.keep")}
    </Button>
  );

  return (
    <div className={cn("rounded-lg bg-warn/12", className)}>
      <NoticeLine
        tone="warn"
        icon={HardDrive}
        title={`${leavingTitle(leaving, i18n)}.`}
        className="bg-transparent"
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={allow}>
              {t(single ? "lives.leaving.allow" : "lives.leaving.allowMany")}
            </Button>
            {single && keepButton(first)}
          </>
        }
      >
        <span className="block">
          {title && (
            <>
              <span className="inline-block max-w-56 truncate align-bottom">
                {title}
              </span>
              {" · "}
            </>
          )}
          {t(
            onlyRecordings(leaving)
              ? "lives.leaving.space"
              : "lives.leaving.count",
          )}
        </span>
      </NoticeLine>
      {!single && (
        <ul className="pb-1.5">
          {leaving.slice(0, SHOWN).map((session) => (
            <li
              key={session.id}
              className="flex min-h-10 items-center gap-3 pr-2 pl-[46px] text-sm"
            >
              <span className="shrink-0 font-bold">
                {fmt.day(session.startedAt)}
              </span>
              <span className="min-w-0 flex-1 truncate text-ink-muted">
                {titles?.get(session.id) ?? lasted(session.durationSec, fmt)}
              </span>
              {keepButton(session)}
            </li>
          ))}
          {leaving.length > SHOWN && (
            <li className="py-1.5 pl-[46px] text-[13px] text-ink-muted">
              {t("lives.leaving.more", { n: leaving.length - SHOWN })}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
