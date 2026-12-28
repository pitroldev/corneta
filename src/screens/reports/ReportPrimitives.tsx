import { Copy, Play } from "lucide-react";
import { IconButton } from "../../components/ui";
import { useI18n, useT } from "../../lib/i18n";
import type { ProblemWindow, ReportEvent } from "../../lib/report";
import { toast } from "../../lib/toast";
import { cn } from "../../lib/utils";

export function WindowCard({
  window,
  time,
  showCause = false,
  onSeek,
}: {
  window: ProblemWindow;
  time: string;
  showCause?: boolean;
  onSeek?: () => void;
}) {
  const { fmt } = useI18n();
  return (
    <div className="py-3">
      <div className="flex flex-wrap items-center gap-x-2 text-sm">
        <span className="font-display font-bold tabular-nums text-warn">
          {time}
        </span>
        <span className="text-xs text-ink-faint">
          ({fmt.time(window.tStart)} · {window.durationSec}s)
        </span>
        {showCause ? (
          <span className="font-semibold">{window.cause}</span>
        ) : null}
        <span className="ml-auto flex">
          {onSeek ? <SeekButton onSeek={onSeek} /> : null}
          <CopyTimeButton time={time} />
        </span>
      </div>
      {window.signals.length > 0 ? (
        <div className="mt-0.5 text-xs text-ink-muted">{window.signals[0]}</div>
      ) : null}
    </div>
  );
}

const EVENT_DOT: Record<ReportEvent["kind"], string> = {
  start: "bg-ok",
  end: "bg-ink-faint",
  reconnect: "bg-warn",
  error: "bg-bad",
  recover: "bg-ok",
  cpu: "bg-warn",
  marker: "bg-brass",
  signal: "bg-bad",
};

export function EventRow({
  event,
  time,
  onSeek,
}: {
  event: ReportEvent;
  time: string;
  onSeek?: () => void;
}) {
  const { fmt } = useI18n();
  return (
    <div className="flex min-h-10 items-center gap-2 py-1 text-sm">
      <span className="w-16 shrink-0 text-xs font-semibold tabular-nums text-ink">
        {time}
      </span>
      <span
        className={cn("size-2 shrink-0 rounded-full", EVENT_DOT[event.kind])}
      />
      <span className="flex-1 text-ink-muted">{event.label}</span>
      {onSeek ? <SeekButton onSeek={onSeek} /> : null}
      <span className="text-[11px] tabular-nums text-ink-faint">
        {fmt.time(event.t)}
      </span>
    </div>
  );
}

function SeekButton({ onSeek }: { onSeek: () => void }) {
  const t = useT();
  return (
    <IconButton
      label={t("replay.seek.cta")}
      onClick={onSeek}
      className="size-8"
    >
      <Play className="size-3.5" />
    </IconButton>
  );
}

/** Copies a time of the live as it reads on the platform's own recording. */
export function CopyTimeButton({ time }: { time: string }) {
  const t = useT();
  return (
    <IconButton
      label={t("reports.copyTime.value", { time })}
      onClick={() => {
        void navigator.clipboard?.writeText(time);
        toast.success(t("reports.copyTime.done"));
      }}
      className="size-8"
    >
      <Copy className="size-3.5" />
    </IconButton>
  );
}
