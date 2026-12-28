import { useEffect, useRef, useState, type RefObject } from "react";
import { m } from "framer-motion";
import { AlertTriangle, Check } from "lucide-react";
import { NoticeLine } from "../../components/NoticeLine";
import { Button, PlatformGlyph } from "../../components/ui";
import { api } from "../../lib/api";
import { airedSec, type EndedLive } from "../../lib/endedLive";
import { I18nProvider, useI18n, type MessageKey } from "../../lib/i18n";
import { lasted } from "../../lib/liveDays";
import { useTitleReach } from "../../lib/liveInfo";
import { useStore } from "../../lib/store";
import { cn } from "../../lib/utils";
import { accountProvider } from "../../platforms";
import { EndedReport } from "./EndedReport";
import type { Dropped } from "./useDroppedLive";
import { useEndedReport } from "./useEndedReport";

/** The live that has just ended, on the screen where it ran, until someone closes it. */
export function Ended({
  ended,
  still,
  slim,
  mouseOnBar,
  onAgain,
}: {
  ended: EndedLive;
  still: Dropped;
  slim: boolean;
  mouseOnBar: RefObject<boolean>;
  onAgain: () => void;
}) {
  const { t, fmt, locale } = useI18n();
  const found = useEndedReport(ended);
  const reached = useTitleReach().all.length > 0;
  const title = found.live?.title ?? (reached ? ended.title : "");
  const open = useLeftOpen(still);
  useSeen(found.live?.id);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // The button that ended the live left with its screen.
    if (document.activeElement === document.body)
      heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <m.div
      className="mx-auto flex min-h-full max-w-4xl flex-col"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
    >
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <h2
            ref={heading}
            tabIndex={-1}
            className={cn("text-balance", slim ? "text-[32px]" : "text-[42px]")}
          >
            {t("golive.ended.title", { time: lasted(airedSec(ended), fmt) })}
          </h2>
          {title && (
            <p
              title={title}
              className="mt-1.5 truncate text-[15px] text-ink-muted"
            >
              {title}
            </p>
          )}
        </div>
        <LeftPlatforms platforms={ended.platforms} open={open !== null} />
      </div>
      {open && (
        <NoticeLine
          tone="warn"
          icon={AlertTriangle}
          title={t("golive.dropped.title", { platform: open })}
          actions={
            <Button
              size="sm"
              loading={still.ending}
              onClick={() => void still.end()}
            >
              {t("golive.dropped.end")}
            </Button>
          }
          className="mt-3"
        />
      )}
      <I18nProvider language={locale} scope="reports">
        <EndedReport
          ended={ended}
          found={found}
          slim={slim}
          mouseOnBar={mouseOnBar}
          onAgain={onAgain}
        />
      </I18nProvider>
    </m.div>
  );
}

const OFF: MessageKey[] = [
  "golive.ended.off",
  "golive.ended.off.two",
  "golive.ended.off.three",
  "golive.ended.off.four",
];

/** Where the live went, which it left. */
function LeftPlatforms({
  platforms,
  open,
}: {
  platforms: EndedLive["platforms"];
  /** One of them has not closed it. */
  open: boolean;
}) {
  const { t } = useI18n();
  if (platforms.length === 0) return null;
  return (
    <div className="mt-1.5 flex shrink-0 flex-col items-end gap-1.5">
      <div className="flex max-w-[186px] flex-wrap justify-end gap-1.5">
        <span className="sr-only">
          {platforms.map(({ name }) => name).join(", ")}
        </span>
        {platforms.map(({ id, platformId }) => (
          <PlatformGlyph key={id} id={platformId} size={26} />
        ))}
      </div>
      {!open && (
        <p className="flex items-center gap-1.5 text-sm font-semibold text-ok">
          <Check className="size-4" strokeWidth={3} aria-hidden />
          {t(OFF[platforms.length - 1] ?? "golive.ended.off.all")}
        </p>
      )}
    </div>
  );
}

/** The engine closes the broadcast after it tells that the live is over. */
const CLOSING_MS = 5_000;

/** The platform where the live is still open once there was time to close it. */
function useLeftOpen({ dropped }: Dropped): string | null {
  const { locale } = useI18n();
  const platform = dropped?.platform;
  const [checked, setChecked] = useState<string | null>(null);
  useEffect(() => {
    if (!platform) return;
    let current = true;
    const id = setTimeout(
      () =>
        void api.droppedLive().then(
          (left) => current && setChecked(left?.platform ?? null),
          () => {},
        ),
      CLOSING_MS,
    );
    return () => {
      current = false;
      clearTimeout(id);
    };
  }, [platform]);
  if (!platform || checked !== platform) return null;
  const { pt, name } = accountProvider(platform)!;
  return locale === "pt-BR" ? pt.of : name;
}

/** Whoever has this in front of them has seen the report, so the menu stops calling it new. */
function useSeen(report: string | undefined) {
  const unseen = useStore((s) => s.unseenReport);
  useEffect(() => {
    const note = () => {
      if (!document.hidden) useStore.getState().markReportSeen();
    };
    note();
    document.addEventListener("visibilitychange", note);
    return () => document.removeEventListener("visibilitychange", note);
    // The report is closed a moment after the live, so it is seen again once it is ready.
  }, [report, unseen]);
}
