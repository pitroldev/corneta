import { type ReactNode } from "react";
import { ArrowLeft, Image, MoreHorizontal, Pin, Trash2 } from "lucide-react";
import { Popup } from "../../components/Popup";
import { Button, IconButton } from "../../components/ui";
import { useI18n } from "../../lib/i18n";
import { dayWords, lasted } from "../../lib/liveDays";
import { liveName } from "../../lib/lives";
import type { LiveSummary, SessionMeta } from "../../lib/types";
import { useConfirm } from "../../lib/useConfirm";
import { cn } from "../../lib/utils";
import { LivePlatforms } from "./LivePlatforms";
import { NamePending } from "./LiveRows";
import { focusOnMount } from "./reportUtils";

/** Games named in full before the rest becomes a count. */
const GAMES = 3;

/** Stream titles go up to 140 letters; a long one shrinks so that it still fits in two lines. */
const titleSize = (name: string) =>
  name.length > 104
    ? "text-[22px]"
    : name.length > 70
      ? "text-[26px]"
      : "text-[34px]";

/** What does not depend on reading the report, so it is there from the first instant. */
export function ReportHeader({
  session,
  live,
  named,
  onAir,
  now,
  onPin,
  onBack,
  onRecap,
  onDelete,
  download,
}: {
  session: SessionMeta;
  live: LiveSummary | undefined;
  /** False while the name of the live is being read. */
  named: boolean;
  /** It is still running. */
  onAir: boolean;
  now: number;
  onPin: (pinned: boolean) => void;
  onBack: () => void;
  /** Absent until the report is read. */
  onRecap?: () => void;
  onDelete: () => void;
  download: ReactNode;
}) {
  const { t, fmt, locale } = useI18n();
  const {
    startedAt,
    endedAt,
    durationSec,
    platforms,
    pinned = false,
  } = session;
  const name = liveName(live, startedAt, now, { t, locale });
  const games = (live?.categories ?? [])
    .map((game) => game.name)
    .filter((game) => game !== name);
  const more = games.length - GAMES;
  const day = dayWords(startedAt, now, locale);
  const from = fmt.time(startedAt);
  const facts = [
    games.slice(0, GAMES).join(", ") + (more > 0 ? ` +${more}` : ""),
    onAir
      ? t("reports.list.onAir", { time: from })
      : endedAt
        ? t("reports.detail.when", { day, from, to: fmt.time(endedAt) })
        : `${day}, ${from}`,
    !onAir && lasted(durationSec, fmt),
  ].filter(Boolean);

  return (
    <header>
      <div className="flex items-center gap-1.5">
        <Button variant="ghost" className="mr-auto -ml-3" onClick={onBack}>
          <ArrowLeft className="size-4" aria-hidden />
          {t("reports.list.title")}
        </Button>
        <Button
          aria-pressed={pinned}
          title={t("reports.pin.title")}
          onClick={() => onPin(!pinned)}
        >
          <Pin
            className={cn("size-4", pinned && "fill-current text-brass")}
            aria-hidden
          />
          {t(pinned ? "reports.pin.on" : "reports.pin.keep")}
        </Button>
        <Button disabled={!onRecap} onClick={onRecap}>
          <Image className="size-4" aria-hidden />
          {t("reports.detail.recap")}
        </Button>
        {download}
        <Popup
          menu
          label={t("reports.detail.more")}
          className="w-60"
          trigger={(props) => (
            <IconButton label={t("reports.detail.more")} {...props}>
              <MoreHorizontal className="size-5" />
            </IconButton>
          )}
        >
          {(close) => (
            <DeleteItem
              onDelete={() => {
                close();
                onDelete();
              }}
            />
          )}
        </Popup>
      </div>
      <h2
        ref={focusOnMount}
        tabIndex={-1}
        className={cn(
          "mt-4 leading-[1.05] text-pretty wrap-anywhere",
          titleSize(name),
        )}
      >
        {named ? name : <NamePending />}
      </h2>
      <div className="mt-2.5 flex items-center gap-2.5 text-sm text-ink-muted">
        <LivePlatforms
          platforms={platforms}
          size={18}
          className="[&>div]:shadow-none"
        />
        <p className="min-w-0">{facts.join(" · ")}</p>
      </div>
    </header>
  );
}

/** Stays open for the second click, which is the one that deletes. */
function DeleteItem({ onDelete }: { onDelete: () => void }) {
  const { t } = useI18n();
  const remove = useConfirm(3000, { minDelayMs: 400 });
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      onClick={() => remove.confirm() && onDelete()}
      className={cn(
        "flex min-h-9 w-full items-center gap-2.5 rounded-sm px-3 py-1.5 text-left font-semibold text-bad outline-none transition-colors",
        remove.armed ? "bg-bad/15" : "hover:bg-surface-3 focus:bg-surface-3",
      )}
    >
      <Trash2 className="size-4 shrink-0" aria-hidden />
      {t(
        remove.armed
          ? "reports.detail.delete.confirm"
          : "reports.detail.delete",
      )}
    </button>
  );
}
