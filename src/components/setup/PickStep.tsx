import type { RefObject } from "react";
import { Check, Globe, X } from "lucide-react";
import { useT, type MessageKey } from "../../lib/i18n";
import { platformName, presetOf, SETUP_PLATFORMS } from "../../lib/platforms";
import { useStore } from "../../lib/store";
import type { PlatformId } from "../../lib/types";
import { cn, readableInk, readableOn } from "../../lib/utils";
import { Popup } from "../Popup";
import { ExperimentalBadge, Toggle } from "../ui";
import { StepHeader } from "./steps";

/** What to send, until the first step ends and saves it. */
export interface ConsentDraft {
  usage: boolean;
  crashReports: boolean;
}

/** The first question of setup: the platforms the streamer uses. */
export function PickStep({
  titleRef,
  compact,
  marked,
  kept,
  onMark,
  consent,
  onConsent,
}: {
  titleRef: RefObject<HTMLHeadingElement | null>;
  /** A small window, where everything still has to fit without scrolling. */
  compact: boolean;
  marked: readonly PlatformId[];
  /** Already on the streamer's list, where one that is not marked stays, turned off. */
  kept: readonly PlatformId[];
  onMark: (marked: PlatformId[]) => void;
  /** Present only while a telemetry decision is still pending. */
  consent: ConsentDraft | null;
  onConsent: (next: ConsentDraft) => void;
}) {
  const t = useT();
  return (
    <div className="@container">
      <StepHeader
        title={t("components.setup.platforms.title")}
        titleRef={titleRef}
      />
      <div
        role="group"
        aria-label={t("components.setup.platforms.title")}
        className={cn(
          "grid auto-rows-fr grid-cols-4",
          compact ? "gap-2.5" : "gap-3",
        )}
      >
        {SETUP_PLATFORMS.map((id) => {
          const on = marked.includes(id);
          return (
            <PlatformTile
              key={id}
              id={id}
              compact={compact}
              marked={on}
              kept={!on && kept.includes(id)}
              onToggle={() =>
                onMark(on ? marked.filter((x) => x !== id) : [...marked, id])
              }
            />
          );
        })}
      </div>
      {consent && (
        <CrashReports
          compact={compact}
          on={consent.crashReports}
          onChange={(crashReports) => onConsent({ ...consent, crashReports })}
        />
      )}
    </div>
  );
}

function PlatformTile({
  id,
  compact,
  marked,
  kept,
  onToggle,
}: {
  id: PlatformId;
  compact: boolean;
  marked: boolean;
  kept: boolean;
  onToggle: () => void;
}) {
  const t = useT();
  const light = useStore((s) => s.config!.settings.theme === "light");
  const { color, icon, experimental, userServer } = presetOf(id);
  const ink = readableOn(color);
  const logo = {
    className: compact ? "size-9" : "size-13",
    style: { color: marked ? ink : readableInk(color, light) },
    "aria-hidden": true,
  };
  const note: MessageKey | undefined = kept
    ? "components.setup.platforms.kept"
    : userServer
      ? "components.setup.platforms.custom"
      : undefined;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={marked}
      onClick={onToggle}
      style={marked ? { backgroundColor: color, color: ink } : undefined}
      className={cn(
        "relative flex min-w-0 flex-col justify-between rounded-xl text-left transition-[background-color,transform] active:scale-[.98]",
        compact ? "min-h-32 gap-3 p-3" : "min-h-44 gap-4 p-4",
        marked ? "pop" : "bg-surface hover:bg-surface-2",
      )}
    >
      {icon ? (
        <svg viewBox="0 0 24 24" fill="currentColor" {...logo}>
          <path d={icon} />
        </svg>
      ) : (
        <Globe strokeWidth={1.8} {...logo} />
      )}
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 font-display text-[15px] font-extrabold leading-tight @xl:text-lg">
          {platformName(id, t)}
          {experimental && <ExperimentalBadge size="icon" />}
        </span>
        {note && (
          <span
            className={cn(
              "mt-1 block text-xs leading-snug",
              !marked && "text-ink-muted",
            )}
          >
            {t(note)}
          </span>
        )}
      </span>
      <span
        aria-hidden
        style={marked ? { backgroundColor: ink, color } : undefined}
        className={cn(
          "absolute right-3 top-3 grid place-items-center rounded-md",
          compact ? "size-6" : "size-7",
          !marked && "border-2 border-border",
        )}
      >
        {marked && <Check className="size-[18px]" strokeWidth={3.5} />}
      </span>
    </button>
  );
}

const SENT: MessageKey[] = [
  "components.setup.crash.code",
  "components.setup.crash.system",
  "components.setup.crash.install",
];

function CrashReports({
  compact,
  on,
  onChange,
}: {
  compact: boolean;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const t = useT();
  const label = t("components.setup.crash.label");
  const what = t("components.setup.crash.what");
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px]",
        compact ? "mt-5" : "mt-7",
      )}
    >
      <label className="flex min-h-8 cursor-pointer items-center gap-3">
        <Toggle checked={on} onChange={onChange} label={label} />
        <span>{label}</span>
      </label>
      <Popup
        label={what}
        align="start"
        className="w-96"
        trigger={(props) => (
          <button
            type="button"
            {...props}
            className="min-h-8 font-semibold text-ink-muted underline decoration-border decoration-2 underline-offset-4 hover:text-ink"
          >
            {what}
          </button>
        )}
      >
        <ul className="flex flex-col gap-2">
          {SENT.map((key) => (
            <li key={key} className="flex gap-2.5">
              <Check
                className="mt-0.5 size-4 shrink-0 text-ok"
                strokeWidth={3}
                aria-hidden
              />
              {t(key)}
            </li>
          ))}
          <li className="flex gap-2.5 font-semibold">
            <X
              className="mt-0.5 size-4 shrink-0 text-bad"
              strokeWidth={3}
              aria-hidden
            />
            {t("components.setup.crash.never")}
          </li>
        </ul>
        <p className="mt-3 text-ink-muted">
          {t("components.setup.crash.later")}
        </p>
      </Popup>
    </div>
  );
}
