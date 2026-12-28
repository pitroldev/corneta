import {
  AlertTriangle,
  Circle,
  Eye,
  Loader2,
  MapPin,
  Pause,
  Play,
} from "lucide-react";
import { audienceTooltip, audienceTotal, showAudience } from "../lib/audience";
import { useI18n, type MessageKey } from "../lib/i18n";
import { useStore } from "../lib/store";
import type { TargetState } from "../lib/types";
import { cn } from "../lib/utils";
import { LiveUptime } from "./LiveUptime";
import { Tooltip } from "./Tooltip";
import { useLiveQuick } from "./useLiveQuick";

function useStateLabel() {
  const { t } = useI18n();
  const state = useStore((s) => s.snapshot.state);
  const ingestLive = useStore((s) => s.snapshot.ingestLive ?? false);
  return t(
    state === "live"
      ? "sidebar.state.live"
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

/** The worst thing that happens to a platform now; a healthy live says nothing. */
function useTrouble() {
  const { t } = useI18n();
  const targets = useStore((s) => s.targetStates);
  const troubled = targets.flatMap(({ name, state }) => {
    const trouble = TROUBLE[state];
    return trouble ? [{ name, ...trouble }] : [];
  });
  const worst = troubled.find(({ bad }) => bad) ?? troubled[0];
  if (!worst) return null;
  return {
    bad: worst.bad,
    text: `${worst.name}: ${t(worst.is)}`,
    others: troubled.length - 1,
  };
}

/** The live state stays at the top of the menu so it is visible from every screen. */
export function LiveCard({ onOpen }: { onOpen: () => void }) {
  const { t, fmt } = useI18n();
  const state = useStore((s) => s.snapshot.state);
  const startedAt = useStore((s) => s.snapshot.startedAt);
  const recording = useStore((s) => s.snapshot.recording);
  const viewers = useStore((s) => s.viewers);
  const quick = useLiveQuick();
  const label = useStateLabel();
  const trouble = useTrouble();

  if (state !== "live")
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
            {quick.paused ? t("sidebar.quick.brb") : label}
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
            {recording && (
              <span className="inline-flex items-center gap-1 rounded bg-black/35 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                <Circle className="size-2 fill-current" aria-hidden />
                {t("sidebar.quick.rec")}
              </span>
            )}
          </span>
        )}
      </button>

      {trouble && (
        <p
          title={trouble.text}
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold",
            trouble.bad ? "text-bad" : "text-warn",
          )}
        >
          <AlertTriangle className="size-3.5 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{trouble.text}</span>
          {trouble.others > 0 && <span>+{trouble.others}</span>}
        </p>
      )}

      <div className="flex gap-1.5 bg-surface-2 p-1.5">
        <button
          type="button"
          disabled={quick.locked}
          onClick={(event) => void quick.togglePause(event)}
          title={quick.pauseTitle}
          className={cn(
            "inline-flex h-8 min-w-0 flex-auto items-center justify-center rounded px-1.5 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45",
            quick.paused
              ? "bg-tomato text-night"
              : "bg-surface text-ink hover:bg-surface-3",
          )}
        >
          <span className="truncate">
            {t(quick.paused ? "golive.brb.back" : "sidebar.quick.brb")}
          </span>
        </button>
        <button
          type="button"
          disabled={quick.marking}
          onClick={() => void quick.mark()}
          title={t("chat.markMoment.title")}
          className="inline-flex h-8 min-w-0 flex-auto items-center justify-center rounded bg-brass px-1.5 text-xs font-extrabold text-brass-ink transition-colors hover:bg-brass-strong disabled:opacity-50"
        >
          <span className="truncate">{t("chat.markMoment")}</span>
        </button>
      </div>
    </div>
  );
}

/** The live state in the slim menu; off air it takes no space. */
export function LiveTile({ onOpen }: { onOpen: () => void }) {
  const { t } = useI18n();
  const state = useStore((s) => s.snapshot.state);
  const startedAt = useStore((s) => s.snapshot.startedAt);
  const quick = useLiveQuick();
  const label = useStateLabel();
  const trouble = useTrouble();
  if (state === "stopped") return null;
  const live = state === "live";
  const about = live && trouble ? trouble.text : label;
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
              disabled={quick.locked}
              onClick={(event) => void quick.togglePause(event)}
              aria-label={t(
                quick.paused ? "golive.brb.back" : "sidebar.quick.brb",
              )}
              className={cn(
                "grid h-9 w-11 place-items-center rounded-md disabled:cursor-not-allowed disabled:opacity-45",
                quick.paused
                  ? "bg-tomato text-night"
                  : "bg-surface-2 text-ink hover:bg-surface-3",
              )}
            >
              {quick.paused ? (
                <Play className="size-4" />
              ) : (
                <Pause className="size-4" />
              )}
            </button>
          </Tooltip>
          <Tooltip side="right" content={t("chat.markMoment.title")}>
            <button
              type="button"
              disabled={quick.marking}
              onClick={() => void quick.mark()}
              aria-label={t("chat.markMoment")}
              className="grid h-9 w-11 place-items-center rounded-md bg-surface-2 text-ink hover:bg-surface-3 disabled:opacity-50"
            >
              <MapPin className="size-4" />
            </button>
          </Tooltip>
        </div>
      )}
    </div>
  );
}
