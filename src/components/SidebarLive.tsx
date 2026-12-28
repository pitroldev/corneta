import {
  AlertTriangle,
  Circle,
  Eye,
  Loader2,
  MapPin,
  Pause,
} from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { audienceTooltip, audienceTotal, showAudience } from "../lib/audience";
import { useI18n, type MessageKey } from "../lib/i18n";
import {
  lostObs,
  pausePhase,
  pauseReach,
  type PausePhase,
} from "../lib/livePause";
import { useStore } from "../lib/store";
import type { TargetState } from "../lib/types";
import { cn } from "../lib/utils";
import { BackButton } from "./BackButton";
import { KeyTip } from "./KeyTip";
import { LiveUptime } from "./LiveUptime";
import { PauseClock } from "./PauseClock";
import { usePause } from "./pauseSession";
import { Tooltip } from "./Tooltip";
import { useHandOver } from "./useHandOver";
import { useLiveQuick } from "./useLiveQuick";

/** What went wrong stays here until the streamer closes it, on whichever screen that was. */
const useLiveState = () =>
  useStore(({ snapshot: { state }, errorClosed }) =>
    state === "error" && errorClosed ? "stopped" : state,
  );

const LIVE_LABEL: Record<PausePhase, MessageKey> = {
  off: "sidebar.state.live",
  entering: "golive.pause.entering",
  on: "sidebar.state.pause",
  returning: "golive.pause.returning",
};

function useStateLabel() {
  const { t } = useI18n();
  const state = useLiveState();
  const ingestLive = useStore((s) => s.snapshot.ingestLive ?? false);
  const pause = usePause(pausePhase);
  return t(
    state === "live"
      ? LIVE_LABEL[pause]
      : state === "starting"
        ? ingestLive
          ? "sidebar.state.connectingTargets"
          : "sidebar.state.starting"
        : state === "error"
          ? "sidebar.state.error"
          : "sidebar.state.stopped",
  );
}

const TROUBLE: Partial<Record<TargetState, { is: MessageKey; bad: boolean }>> =
  {
    error: { is: "golive.row.failed", bad: true },
    "signal-lost": { is: "golive.row.noPicture", bad: true },
    reconnecting: { is: "golive.row.reconnecting", bad: false },
  };

/** The worst thing that happens to the live now; a healthy one says nothing. */
function useTrouble() {
  const { t } = useI18n();
  const phase = usePause(pausePhase);
  const targets = useStore((s) => s.targetStates);
  const noObs = useStore((s) => lostObs(s.snapshot));
  const stuck = usePause((s) => s.stuck);
  const open = useStore(
    useShallow((s) =>
      phase === "on"
        ? pauseReach(s.snapshot.targets, phase).open.map(
            ({ targetId }) => targetId,
          )
        : [],
    ),
  );
  const troubled = targets.flatMap(({ name, targetId, state }) => {
    if (noObs && state === "signal-lost") return [];
    const trouble =
      TROUBLE[state] ??
      (open.includes(targetId) && {
        is: "sidebar.trouble.open" as const,
        bad: false,
      });
    return trouble
      ? [{ bad: trouble.bad, text: `${name}: ${t(trouble.is)}` }]
      : [];
  });
  if (noObs || stuck)
    troubled.unshift({
      bad: true,
      text: t(noObs ? "sidebar.trouble.obs" : "sidebar.trouble.pause"),
    });
  const worst = troubled.find(({ bad }) => bad) ?? troubled[0];
  return worst ? { ...worst, others: troubled.length - 1 } : null;
}

function TroubleLine({ className }: { className?: string }) {
  const trouble = useTrouble();
  if (!trouble) return null;
  return (
    <p
      title={trouble.text}
      className={cn(
        "flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold",
        trouble.bad ? "text-bad" : "text-warn",
        className,
      )}
    >
      <AlertTriangle className="size-3.5 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{trouble.text}</span>
      {trouble.others > 0 && <span>+{trouble.others}</span>}
    </p>
  );
}

function Rec({ className }: { className: string }) {
  const { t } = useI18n();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase leading-none tracking-wide",
        className,
      )}
    >
      <Circle className="size-2 fill-current" aria-hidden />
      {t("sidebar.quick.rec")}
    </span>
  );
}

/** The live state stays at the top of the menu so it is visible from every screen. */
export function LiveCard({ onOpen }: { onOpen: () => void }) {
  const { t } = useI18n();
  const state = useLiveState();
  const paused = usePause((s) => pausePhase(s) !== "off");
  const label = useStateLabel();
  const button = useHandOver();

  if (state === "live")
    return paused ? (
      <PausedCard label={label} back={button} onOpen={onOpen} />
    ) : (
      <OnAirCard label={label} pause={button} onOpen={onOpen} />
    );
  return (
    <button
      onClick={onOpen}
      title={t(
        state === "stopped" ? "sidebar.start.title" : "sidebar.live.title",
      )}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-left transition-colors",
        state === "starting"
          ? "bg-brass/15 text-brass"
          : state === "error"
            ? "bg-bad/15 text-bad"
            : "bg-surface-2 text-ink-muted hover:text-ink",
      )}
    >
      <span
        className={cn(
          "size-2.5 shrink-0 rounded-full",
          state === "starting"
            ? "animate-pulse bg-brass"
            : state === "error"
              ? "bg-bad"
              : "bg-ink-faint",
        )}
      />
      <span className="min-w-0 flex-1 truncate font-display text-sm font-extrabold uppercase tracking-wide">
        {label}
      </span>
    </button>
  );
}

function OnAirCard({
  label,
  pause,
  onOpen,
}: {
  label: string;
  pause: ReturnType<typeof useHandOver>;
  onOpen: () => void;
}) {
  const { t, fmt } = useI18n();
  const startedAt = useStore((s) => s.snapshot.startedAt);
  const recording = useStore((s) => s.snapshot.recording);
  const viewers = useStore((s) => s.viewers);
  const quick = useLiveQuick();
  const audience = showAudience(viewers);
  return (
    <div className="overflow-hidden rounded-lg border-2 border-live bg-surface pop">
      <button
        type="button"
        onClick={onOpen}
        title={t("sidebar.live.title")}
        className="flex w-full flex-col gap-1 bg-live px-3 py-2 text-left text-night transition-opacity hover:opacity-95"
      >
        <span className="flex w-full items-center gap-2">
          <span className="live-dot size-2.5 shrink-0 rounded-full bg-current" />
          <span className="min-w-0 flex-1 truncate font-display text-sm font-extrabold uppercase tracking-wide">
            {label}
          </span>
          {startedAt && (
            <span className="font-display text-sm font-extrabold tabular-nums">
              <LiveUptime startedAt={startedAt} />
            </span>
          )}
        </span>
        {(audience || recording) && (
          <span className="flex w-full items-center justify-between gap-2 text-xs font-semibold text-white/90">
            {audience ? (
              <span
                className="flex items-center gap-1.5"
                title={audienceTooltip(viewers.items, { t, fmt })}
              >
                <Eye className="size-3.5" />
                <span className="font-display font-extrabold text-white">
                  {audienceTotal(viewers, fmt)}
                </span>
                {t("sidebar.viewers")}
              </span>
            ) : (
              <span />
            )}
            {recording && <Rec className="bg-black/35 text-white" />}
          </span>
        )}
      </button>

      <TroubleLine />

      <div className="flex gap-1.5 bg-surface-2 p-1.5">
        <button
          type="button"
          title={quick.pauseTitle}
          className="relative inline-flex h-8 min-w-0 flex-auto items-center justify-center rounded bg-surface px-1.5 text-xs font-bold text-ink transition-colors hover:bg-surface-3 aria-disabled:cursor-not-allowed aria-disabled:opacity-45"
          {...quick.pauseButton}
          {...pause}
        >
          <span className="truncate">{t("sidebar.quick.brb")}</span>
          <KeyTip of="brbShortcut" />
        </button>
        <button
          type="button"
          disabled={quick.marking}
          onClick={(event) => void quick.mark(event)}
          title={t("chat.markMoment.title")}
          className="relative inline-flex h-8 min-w-0 flex-auto items-center justify-center rounded bg-brass px-1.5 text-xs font-extrabold text-brass-ink transition-colors hover:bg-brass-strong disabled:opacity-50"
        >
          <span className="truncate">{t("chat.markMoment")}</span>
          <KeyTip of="markMomentShortcut" />
        </button>
      </div>
    </div>
  );
}

function PausedCard({
  label,
  back,
  onOpen,
}: {
  label: string;
  back: ReturnType<typeof useHandOver>;
  onOpen: () => void;
}) {
  const { t, fmt } = useI18n();
  const startedAt = useStore((s) => s.snapshot.startedAt);
  const recording = useStore((s) => s.snapshot.recording);
  const viewers = useStore((s) => s.viewers);
  return (
    <div
      data-on-brass
      className="overflow-hidden rounded-lg bg-brass text-brass-ink pop-brass"
    >
      <button
        type="button"
        onClick={onOpen}
        title={t("sidebar.live.title")}
        className="flex w-full flex-col px-3 pt-2.5 text-left transition-opacity hover:opacity-90"
      >
        <span className="flex w-full items-center gap-2">
          <Pause className="size-4 shrink-0 fill-current" aria-hidden />
          <span className="min-w-0 flex-1 truncate font-display text-sm font-extrabold uppercase tracking-wide">
            {label}
          </span>
          {showAudience(viewers) && (
            <span
              className="flex items-center gap-1 font-display text-sm font-extrabold tabular-nums"
              title={audienceTooltip(viewers.items, { t, fmt })}
            >
              <Eye className="size-3.5" aria-hidden />
              {audienceTotal(viewers, fmt)}
              <span className="sr-only">{t("sidebar.viewers")}</span>
            </span>
          )}
        </span>
        <span className="flex w-full items-end justify-between gap-2">
          <PauseClock className="text-[40px]/10" long="text-[30px]/10" />
          <span className="flex flex-col items-end gap-1 pb-1.5 text-[11px] font-bold leading-none tabular-nums">
            {recording && <Rec className="bg-brass-ink/15" />}
            <span
              className="flex items-center gap-1"
              title={t("sidebar.state.live")}
            >
              <Circle className="size-2 fill-current" aria-hidden />
              <span className="sr-only">{t("sidebar.state.live")}: </span>
              <LiveUptime startedAt={startedAt} />
            </span>
          </span>
        </span>
      </button>
      <TroubleLine className="mt-1 bg-surface" />
      <BackButton
        icon="size-4"
        className="m-2 mt-1.5 h-9 w-[calc(100%-1rem)] gap-2 rounded-md text-[15px] font-bold"
        {...back}
      />
    </div>
  );
}

/** The live state in the slim menu; off air it takes no space. */
export function LiveTile({ onOpen }: { onOpen: () => void }) {
  const { t, fmt } = useI18n();
  const state = useLiveState();
  const startedAt = useStore((s) => s.snapshot.startedAt);
  const paused = usePause((s) => pausePhase(s) !== "off");
  const viewers = useStore((s) => s.viewers);
  const quick = useLiveQuick();
  const label = useStateLabel();
  const trouble = useTrouble();
  const button = useHandOver();
  if (state === "stopped") return null;
  const live = state === "live";
  const about =
    live && paused
      ? [
          label,
          showAudience(viewers) &&
            `${audienceTotal(viewers, fmt)} ${t("sidebar.viewers")}`,
          trouble?.text,
        ]
          .filter(Boolean)
          .join(" · ")
      : live && trouble
        ? trouble.text
        : label;
  if (live && paused)
    return (
      <div
        data-on-brass
        className="flex w-[54px] shrink-0 flex-col rounded-md bg-brass p-1 text-brass-ink pop-brass"
      >
        <Tooltip side="right" content={about}>
          <button
            type="button"
            onClick={onOpen}
            aria-label={`${about}. ${t("sidebar.live.title")}`}
            className="flex h-10 flex-col items-center justify-center gap-1"
          >
            {trouble ? (
              <AlertTriangle className="size-4" strokeWidth={2.6} />
            ) : (
              <Pause className="size-4 fill-current" />
            )}
            <PauseClock className="text-sm/3.5" long="text-[11px]/3.5" />
          </button>
        </Tooltip>
        <BackButton
          iconOnly
          icon="size-4"
          className="mt-0.5 h-9 w-full rounded"
          {...button}
        />
      </div>
    );
  return (
    <div className="flex flex-col items-center gap-1">
      <Tooltip side="right" content={about}>
        <button
          type="button"
          onClick={onOpen}
          aria-label={`${about}. ${t("sidebar.live.title")}`}
          className={cn(
            "flex h-10 w-[54px] flex-col items-center justify-center gap-0.5 rounded-md",
            live
              ? "bg-live text-night"
              : state === "error"
                ? "bg-bad text-night"
                : "bg-brass/20 text-brass",
          )}
        >
          {live ? (
            <>
              {trouble ? (
                <AlertTriangle className="size-3.5" strokeWidth={2.6} />
              ) : (
                <span className="live-dot size-2 rounded-full bg-current" />
              )}
              <span className="font-display text-[11px] font-extrabold leading-none tabular-nums">
                <LiveUptime startedAt={startedAt} />
              </span>
            </>
          ) : state === "error" ? (
            <AlertTriangle className="size-5" />
          ) : (
            <Loader2 className="size-5 animate-spin" />
          )}
        </button>
      </Tooltip>
      {live && (
        <div className="flex flex-col gap-1 [@media(max-height:719px)]:hidden">
          <Tooltip side="right" content={quick.pauseTitle}>
            <button
              type="button"
              aria-label={t("sidebar.quick.brb")}
              className="relative grid h-9 w-11 place-items-center rounded-md bg-surface-2 text-ink hover:bg-surface-3 aria-disabled:cursor-not-allowed aria-disabled:opacity-45"
              {...quick.pauseButton}
              {...button}
            >
              <Pause className="size-4" />
              <KeyTip of="brbShortcut" beside />
            </button>
          </Tooltip>
          <Tooltip side="right" content={t("chat.markMoment.title")}>
            <button
              type="button"
              disabled={quick.marking}
              onClick={(event) => void quick.mark(event)}
              aria-label={t("chat.markMoment")}
              className="relative grid h-9 w-11 place-items-center rounded-md bg-surface-2 text-ink hover:bg-surface-3 disabled:opacity-50"
            >
              <MapPin className="size-4" />
              <KeyTip of="markMomentShortcut" beside />
            </button>
          </Tooltip>
        </div>
      )}
    </div>
  );
}
