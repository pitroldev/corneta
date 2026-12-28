import {
  useEffect,
  useState,
  type ComponentType,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  Bell,
  Headphones,
  MessageCircleQuestion,
  TriangleAlert,
} from "lucide-react";
import { Tooltip } from "../../components/Tooltip";
import type { PlatformFilter } from "../../lib/chatQuestions";
import { useI18n, useT } from "../../lib/i18n";
import { useChatStore } from "../../lib/store/chat";
import { cn } from "../../lib/utils";
import { useFreshAlerts } from "./LiveFeeds";
import { useQuestionGroups } from "./QuestionsPanel";
import { useQuestions } from "./questionSession";

/** Shows something other than the chat, and says how many wait there. */
function BarButton({
  icon: Icon,
  label,
  name = label,
  hint,
  count,
  on,
  compact,
  className,
  onClick,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  /** What a screen reader says instead of the label. */
  name?: string;
  hint: ReactNode;
  count: number;
  on: boolean;
  compact: boolean;
  className?: string;
  onClick: (event: MouseEvent) => void;
}) {
  return (
    <Tooltip content={hint}>
      <button
        type="button"
        aria-label={name}
        aria-pressed={on}
        data-on-brass={on ? "" : undefined}
        onClick={onClick}
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-md font-bold transition-colors group-data-[fit~=5]/bar:px-1",
          compact
            ? "h-8 min-w-8 gap-1 px-2 text-xs"
            : "h-9 gap-1.5 px-2.5 text-sm",
          on
            ? "bg-brass text-brass-ink"
            : "text-ink-muted hover:bg-surface-3 hover:text-ink",
          className,
        )}
      >
        <Icon className="size-4 shrink-0" />
        {!compact && (
          <span className="group-data-[fit~=3]/bar:hidden">{label}</span>
        )}
        {count > 0 && (
          <span
            className={cn(
              "tabular-nums",
              !compact && "rounded-sm px-1.5 text-xs leading-5",
              !compact && (on ? "bg-brass-ink/15" : "bg-surface-3"),
            )}
          >
            {count}
          </span>
        )}
      </button>
    </Tooltip>
  );
}

export function QuestionsButton({
  filter,
  label,
  on,
  compact = false,
  onClick,
}: {
  filter: PlatformFilter;
  label: string;
  on: boolean;
  compact?: boolean;
  onClick: (event: MouseEvent) => void;
}) {
  const t = useT();
  const waiting = useQuestionGroups(filter).length;
  const listening = useQuestions((s) => s.listening.enabled);
  return (
    <BarButton
      icon={listening ? Headphones : MessageCircleQuestion}
      label={label}
      name={[label, waiting || "", listening && t("questions.active")]
        .filter(Boolean)
        .join(", ")}
      hint={listening ? t("questions.active") : t("questions.title")}
      count={waiting}
      on={on}
      compact={compact}
      onClick={onClick}
    />
  );
}

const PULSE_MS = 3000;

export function AlertsButton({
  label,
  on,
  visible = on,
  stopped = [],
  compact = false,
  onClick,
}: {
  label: string;
  on: boolean;
  /** Whether a new alert is on the screen already, without this button. */
  visible?: boolean;
  /** Alert services that stopped. */
  stopped?: readonly string[];
  compact?: boolean;
  onClick: (event: MouseEvent) => void;
}) {
  const { t, tp } = useI18n();
  const fresh = useFreshAlerts();
  const [pulse, setPulse] = useState(false);
  useEffect(() => {
    if (visible) return setPulse(false);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = useChatStore.subscribe((now, before) => {
      if (now.alertsReceived <= before.alertsReceived) return;
      setPulse(true);
      clearTimeout(timer);
      timer = setTimeout(() => setPulse(false), PULSE_MS);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, [visible]);
  const news = fresh > 0 && tp("chat.alerts.fresh", fresh);
  const trouble = stopped.map((source) =>
    t("chat.alerts.sourceDown", { source }),
  );
  return (
    <BarButton
      icon={trouble.length ? TriangleAlert : Bell}
      label={label}
      name={[label, news, ...trouble].filter(Boolean).join(", ")}
      hint={[...trouble, news || label].map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
      count={fresh}
      on={on}
      compact={compact}
      className={cn(
        !on && trouble.length > 0 && "[&>svg]:text-warn",
        pulse && "animate-pulse text-brass-text",
      )}
      onClick={onClick}
    />
  );
}
