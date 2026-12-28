import { memo } from "react";
import { Check } from "lucide-react";
import { ALERT_KIND_META, alertDetail } from "../lib/alertText";
import { useI18n, useT } from "../lib/i18n";
import { attention, useAttention } from "../lib/liveAttention";
import { TIP_SERVICES } from "../lib/platforms";
import type { Alert, PlatformId } from "../lib/types";
import { cn } from "../lib/utils";
import { ChatFragments } from "./ChatFragments";
import { PlatformGlyph } from "./ui";

/**
 * What comes before a name, centered on its capitals. Layout containment leaves it without a
 * baseline, so it sits the same with text or icons inside.
 */
export const AHEAD =
  "mr-2 inline-flex h-4 max-w-full items-center gap-1.5 align-[calc(0.364em-8px)] [contain:layout] empty:hidden";

/** Both words take their room all the time, so thanking someone never wraps the text beside it anew. */
export function ThankLabel({ thanked }: { thanked: boolean }) {
  const t = useT();
  return (
    <span className="grid justify-items-center *:[grid-area:1/1]">
      {(["chat.thank", "chat.thanked"] as const).map((key) => (
        <span
          key={key}
          className={cn(
            "inline-flex items-center gap-1",
            (key === "chat.thanked") !== thanked && "invisible",
          )}
        >
          <Check className="size-3.5" strokeWidth={3} aria-hidden />
          <span className="@max-[10.5rem]/alerts:hidden">{t(key)}</span>
        </span>
      ))}
    </span>
  );
}

/** An alert between two chat messages. */
export const AlertLine = memo(function AlertLine({
  alert,
  timestamps,
}: {
  alert: Alert;
  timestamps: boolean;
}) {
  const { t, tp, fmt } = useI18n();
  const thanked = useAttention((s) => s.thanked.has(alert.id));
  const detail = alertDetail(alert, { t, tp });
  const given =
    alert.title && (alert.kind !== "superchat" || alert.image)
      ? alert.title
      : "";
  const action = t(thanked ? "chat.thanked" : "chat.thank");
  return (
    <div
      data-chat-row
      className={cn(
        "mx-2 my-0.5 flex items-center gap-2.5 rounded-md px-2.5 py-1 leading-snug transition-colors",
        thanked ? "bg-surface-2" : "bg-brass/15",
      )}
    >
      {!TIP_SERVICES[alert.platform] && (
        <PlatformGlyph id={alert.platform as PlatformId} size={18} />
      )}
      <div className="min-w-0 flex-1 wrap-anywhere">
        {timestamps && (
          <span className={AHEAD}>
            <span className="text-[10px] tabular-nums text-ink-faint">
              {fmt.time(alert.ts)}
            </span>
          </span>
        )}
        <bdi
          className={cn(
            "font-bold",
            thanked ? "text-ink-muted" : "text-brass-text",
          )}
        >
          {alert.user}
        </bdi>{" "}
        <span className={thanked ? "text-ink-faint" : "text-ink"}>
          {[t(ALERT_KIND_META[alert.kind].verbKey), detail, given]
            .filter(Boolean)
            .join(" · ")}
        </span>
        {TIP_SERVICES[alert.platform] && (
          <span className="ml-1.5 text-[0.8em] text-ink-faint">
            {TIP_SERVICES[alert.platform]}
          </span>
        )}
        {(alert.fragments?.length || alert.message) && (
          <bdi className="block text-[0.93em] text-ink-muted">
            “
            {alert.fragments?.length ? (
              <ChatFragments fragments={alert.fragments} />
            ) : (
              alert.message
            )}
            ”
          </bdi>
        )}
        {alert.image && (
          <img
            decoding="async"
            src={alert.image}
            alt={alert.title ?? ""}
            loading="lazy"
            className="my-1 max-h-20 w-auto rounded-md"
          />
        )}
      </div>
      <button
        type="button"
        // The feed stands still while the pointer is on it.
        data-moderation
        data-on-brass={thanked ? undefined : ""}
        aria-pressed={thanked}
        aria-label={`${action}: ${alert.user}`}
        onClick={() =>
          attention({ type: "thanks", id: alert.id, value: !thanked })
        }
        className={cn(
          "inline-flex h-8 shrink-0 items-center rounded-sm px-2 text-xs font-bold",
          thanked
            ? "text-ok hover:bg-surface-3"
            : "bg-brass text-brass-ink hover:bg-brass-strong",
        )}
      >
        <ThankLabel thanked={thanked} />
      </button>
    </div>
  );
});
