import { memo, type ButtonHTMLAttributes } from "react";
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

/** What someone did and with what: "se inscreveu · T1 · 4 meses". */
function useDeed(alert: Alert) {
  const { t, tp } = useI18n();
  const given =
    alert.title && (alert.kind !== "superchat" || alert.image)
      ? alert.title
      : "";
  return [
    t(ALERT_KIND_META[alert.kind].verbKey),
    alertDetail(alert, { t, tp }),
    given,
  ]
    .filter(Boolean)
    .join(" · ");
}

function Attached({ alert }: { alert: Alert }) {
  return (
    <>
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
    </>
  );
}

function ThankButton({
  alert,
  thanked,
  className,
  onClick,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  alert: Alert;
  thanked: boolean;
  onClick: () => void;
}) {
  const t = useT();
  return (
    <button
      type="button"
      data-on-brass={thanked ? undefined : ""}
      aria-pressed={thanked}
      aria-label={`${t(thanked ? "chat.thanked" : "chat.thank")}: ${alert.user}`}
      onClick={onClick}
      className={cn(
        "inline-flex shrink-0 items-center rounded-sm font-bold",
        thanked
          ? "text-ok hover:bg-surface-3"
          : "bg-brass text-brass-ink hover:bg-brass-strong",
        className,
      )}
      {...rest}
    >
      <ThankLabel thanked={thanked} />
    </button>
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
  const { fmt } = useI18n();
  const thanked = useAttention((s) => s.thanked.has(alert.id));
  const deed = useDeed(alert);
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
        <span className={thanked ? "text-ink-faint" : "text-ink"}>{deed}</span>
        {TIP_SERVICES[alert.platform] && (
          <span className="ml-1.5 text-[0.8em] text-ink-faint">
            {TIP_SERVICES[alert.platform]}
          </span>
        )}
        <Attached alert={alert} />
      </div>
      <ThankButton
        // The feed stands still while the pointer is on it.
        data-moderation
        alert={alert}
        thanked={thanked}
        onClick={() =>
          attention({ type: "thanks", id: alert.id, value: !thanked })
        }
        className="h-8 px-2 text-xs"
      />
    </div>
  );
});

/** The same alert in a panel of its own, to be read from farther away. */
export const AlertCard = memo(function AlertCard({
  alert,
  fontSize,
  thanked,
  toggle,
}: {
  alert: Alert;
  fontSize: number;
  thanked: boolean;
  toggle: (id: string, value: boolean) => void;
}) {
  const deed = useDeed(alert);
  const service = TIP_SERVICES[alert.platform];
  return (
    <div
      data-alert-id={alert.id}
      style={{ fontSize }}
      className={cn(
        "[content-visibility:auto] [contain-intrinsic-size:auto_62px] flex items-center gap-3 rounded-md px-3 py-2.5 leading-snug transition-colors",
        thanked ? "bg-surface-2" : "bg-brass/15",
      )}
    >
      {!service && (
        <span className="hidden @min-[24rem]/alerts:block">
          <PlatformGlyph id={alert.platform as PlatformId} size={26} />
        </span>
      )}
      <div className="min-w-0 flex-1 wrap-anywhere">
        <span
          className={cn(
            "flex items-center gap-1.5 font-display text-[1.2em] font-bold leading-tight",
            thanked && "text-ink-muted",
          )}
        >
          {!service && (
            <span className="@min-[24rem]/alerts:hidden">
              <PlatformGlyph id={alert.platform as PlatformId} size={16} />
            </span>
          )}
          <bdi className="min-w-0">{alert.user}</bdi>
        </span>
        <span className={thanked ? "text-ink-faint" : "text-ink-muted"}>
          {deed}
        </span>
        {service && (
          <span className="ml-1.5 text-[0.8em] text-ink-faint">{service}</span>
        )}
        <Attached alert={alert} />
      </div>
      <ThankButton
        alert={alert}
        thanked={thanked}
        onClick={() => toggle(alert.id, !thanked)}
        className="h-9 px-2.5 font-display text-sm @min-[24rem]/alerts:px-3"
      />
    </div>
  );
});
