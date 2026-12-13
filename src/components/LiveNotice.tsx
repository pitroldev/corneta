import { useEffect, useState } from "react";
import { AlertTriangle, ChevronRight } from "lucide-react";
import { attention, useAttention, type Incident } from "../lib/liveAttention";
import { useT } from "../lib/i18n";
export function LiveNotice({ focusMain }: { focusMain?: () => Promise<void> }) {
  const issue = useAttention((s) => s.issues.find((i) => !i.dismissed));
  if (!issue) return null;
  return <Notice key={issue.key} issue={issue} focusMain={focusMain} />;
}
function Notice({
  issue,
  focusMain,
}: {
  issue: Incident;
  focusMain?: () => Promise<void>;
}) {
  const t = useT();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const elapsed = Math.max(0, Math.floor((now - issue.since) / 1000));
  return (
    <div
      role="alert"
      className="flex shrink-0 items-center gap-1 bg-bad/15 px-2 text-sm font-bold text-bad"
    >
      <button
        onClick={() => {
          attention({ type: "panel" });
          void focusMain?.();
        }}
        title={t("live.issue.open")}
        className="flex min-h-9 min-w-0 flex-1 items-center gap-1.5"
      >
        <AlertTriangle className="size-4 shrink-0" />
        <span className="truncate">
          {t(`live.issue.${issue.kind}`)}
          {issue.source && " · " + issue.source}
        </span>
        <span aria-hidden className="text-xs tabular-nums">
          {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
        </span>
        <span className="shrink-0 text-xs underline">
          {t("live.issue.check")}
        </span>
        <ChevronRight className="size-4 shrink-0" />
      </button>
      {issue.kind !== "failed" && issue.kind !== "signal" && (
        <button
          className="shrink-0 px-1 text-xs underline"
          onClick={() => attention({ type: "dismiss", key: issue.key })}
        >
          {t("live.issue.dismiss")}
        </button>
      )}
    </div>
  );
}
