import { useMemo, useState, type ComponentType } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  Clapperboard,
  ExternalLink,
  KeyRound,
  Loader2,
  MoreHorizontal,
  Pause,
  Play,
  Tags,
} from "lucide-react";
import { MenuItem, MenuNote, Popup } from "../../components/Popup";
import { Button, IconButton, PlatformGlyph } from "../../components/ui";
import { api } from "../../lib/api";
import { destinationAudience } from "../../lib/audience";
import { titleAccount } from "../../lib/destinationLine";
import { lastLoss, losingFrames } from "../../lib/frameLoss";
import { useI18n, useT } from "../../lib/i18n";
import {
  ROW_TONE,
  rowFlows,
  rowState,
  type RowState,
  type RowTone,
} from "../../lib/liveRow";
import {
  liveTargetRows,
  streamedTargets,
  TRAIL_LENGTH,
  type LiveTarget,
} from "../../lib/liveTargets";
import {
  describePlatformCheck,
  platformFix,
  type ObsGuide,
  type PlatformCheckLine,
} from "../../lib/platformCheck";
import { GUIDE_KEY, TOPIC_KEY } from "../../lib/platformCheckText";
import { PLATFORMS, platformName } from "../../lib/platforms";
import { comesWithAccount } from "../../lib/readiness";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import { useNow } from "../../lib/useNow";
import { useReadinessContext } from "../../lib/useReadiness";
import { cn, errMsg, fmtUptime, openExternal } from "../../lib/utils";
import { ACCOUNT_PLATFORMS, accountProvider } from "../../platforms";
import { DESTINATION_UI } from "../../platforms/destinationUi";
import { AddPlatform } from "./AddPlatform";
import { OwnInfo } from "./OwnInfo";

/** One line per platform: is it well, and who is watching there. */
export function LiveRows({ slim }: { slim: boolean }) {
  const signature = useStore((s) => s.targetsSignature);
  const targets = useStore((s) => s.config!.targets);
  const { rows, streamed } = useMemo(
    () => ({
      rows: liveTargetRows(signature, targets),
      streamed: streamedTargets(signature, targets),
    }),
    [signature, targets],
  );
  return (
    <div className="shrink-0">
      <ul className="divide-y divide-border-soft rounded-lg bg-surface [&>:first-child]:rounded-t-lg [&>:last-child]:rounded-b-lg">
        {rows.map((target) => (
          <LiveRow
            key={target.id}
            target={target}
            live={streamed}
            slim={slim}
          />
        ))}
      </ul>
      <AddPlatform slim={slim} />
    </div>
  );
}

const TONE: Record<RowTone, string> = {
  ok: "text-ok",
  brass: "font-semibold text-brass",
  warn: "font-semibold text-warn",
  bad: "font-semibold text-bad",
  quiet: "text-ink-muted",
};
const FILL: Partial<Record<RowTone, string>> = {
  warn: "bg-warn/10",
  bad: "bg-bad/10",
};

const ICON: Partial<
  Record<RowState, ComponentType<{ className?: string; strokeWidth?: number }>>
> = {
  live: Check,
  brb: Pause,
  paused: Pause,
  connecting: Loader2,
  reconnecting: Loader2,
  waiting: Loader2,
};

// The warning that led to a re-encode, so the OBS step stays reachable once the platform is happy.
const fixedGuides = new Map<string, ObsGuide>();

function useLosing(id: string) {
  const losses = useStore((s) => s.losses[id]);
  const now = useNow(losses !== undefined);
  return losses !== undefined && losingFrames(losses, now);
}

function LiveRow({
  target,
  live,
  slim,
}: {
  target: LiveTarget;
  live: ReturnType<typeof streamedTargets>;
  slim: boolean;
}) {
  const t = useT();
  const requestNavigate = useStore((s) => s.requestNavigate);
  const losing = useLosing(target.id);
  const context = useReadinessContext();
  const { state, message, broadcast, check, action, reencoded } = useStore(
    useShallow((s) => {
      const status = s.snapshot.targets[target.id];
      return {
        state: status?.state,
        message: status?.message,
        broadcast: status?.broadcast,
        check: status?.platform,
        action: status?.action ?? "copy",
        reencoded: status?.reencoded ?? false,
      };
    }),
  );
  const logins = useStore((s) => s.chatLogin);
  const { withAccount, account } = useMemo(
    () => ({
      withAccount: comesWithAccount(target, live, context),
      account: titleAccount(
        target,
        live,
        ACCOUNT_PLATFORMS.filter((id) => logins[id].state === "connected"),
      ),
    }),
    [target, live, logins, context],
  );

  const [fixing, setFixing] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [below, setBelow] = useState<"own" | "guide" | null>(null);
  const line = check ? describePlatformCheck(check) : null;
  const row = rowState(state && { state, broadcast }, {
    losing,
    check: line,
    fixed: reencoded,
  });
  const fix = platformFix(
    line,
    action,
    reencoded,
    fixedGuides.get(target.id) ?? null,
  );
  const guide = "guide" in fix ? fix.guide : null;
  const tone = fixing ? "brass" : ROW_TONE[row];
  const flows = rowFlows(state);
  const name = target.name || platformName(target.platformId, t);
  const OnAirStep = DESTINATION_UI[target.platformId]?.OnAirStep;
  const canChangeInfo =
    !!account && !accountProvider(account)!.streamInfo.fixedOnAir;

  const run = async (
    step: () => Promise<unknown>,
    busy: (on: boolean) => void,
  ) => {
    busy(true);
    try {
      await step();
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      busy(false);
    }
  };
  const reencode = () =>
    run(async () => {
      await api.reencodeTarget(target.id);
      if (guide) fixedGuides.set(target.id, guide);
    }, setFixing);
  const retry = () => run(() => api.retryTarget(target.id), setRetrying);
  const openAccount = () => {
    useStore.setState({ targetFocus: target.id });
    requestNavigate("platforms");
  };
  const setPaused = (paused: boolean) =>
    void api
      .setTargetPaused(target.id, paused)
      .catch((error) => toast.error(errMsg(error)));
  const accountLabel = t(
    withAccount || broadcast
      ? "golive.target.seeAccount"
      : "golive.target.swapKey",
  );

  const solve =
    row === "warned" && fix.kind === "reencode"
      ? {
          label: t("golive.row.fix"),
          why: t("golive.row.fix.why"),
          run: () => void reencode(),
        }
      : row === "warned" && fix.kind === "preset"
        ? {
            label: t("golive.row.quality"),
            run: () => requestNavigate("encoding"),
          }
        : row === "hidden"
          ? { label: accountLabel, run: openAccount }
          : null;
  const Icon = fixing
    ? Loader2
    : row === "live" && line?.kind === "confirmed"
      ? BadgeCheck
      : (ICON[row] ?? AlertTriangle);
  return (
    <li className={cn("transition-colors", !fixing && FILL[tone])}>
      <div
        className={cn(
          "flex items-center gap-3.5 pl-4 pr-2",
          slim ? "min-h-[68px]" : "min-h-[76px]",
        )}
      >
        <span className={cn(row === "paused" && "opacity-40")}>
          <PlatformGlyph id={target.platformId} size={slim ? 34 : 38} />
        </span>
        <div className="min-w-0 flex-1 py-2">
          <p className="truncate font-display text-[17px] font-bold leading-tight">
            {name}
          </p>
          <p
            role="status"
            className={cn(
              "flex flex-wrap items-center gap-x-2 text-[13px]",
              TONE[tone],
            )}
          >
            <span
              className="flex min-w-0 items-center gap-1.5"
              title={
                Icon === BadgeCheck
                  ? t("golive.target.platform.confirmed", {
                      platform: platformName(target.platformId, t),
                    })
                  : undefined
              }
            >
              <Icon
                className={cn(
                  "size-3.5 shrink-0",
                  Icon === Loader2 && "animate-spin",
                )}
                strokeWidth={Icon === AlertTriangle ? 2.4 : 3}
              />
              {fixing
                ? t("golive.row.fixing")
                : row === "warned"
                  ? t(TOPIC_KEY[topicOf(line)])
                  : t(`golive.row.${row}`)}
            </span>
            {solve && !fixing && (
              <button
                type="button"
                title={solve.why}
                onClick={solve.run}
                className="inline-flex min-h-6 items-center font-bold text-ink underline decoration-2 underline-offset-4 decoration-warn"
              >
                {solve.label}
              </button>
            )}
          </p>
          {message && (row === "failed" || row === "ended") && (
            <p
              data-selectable
              className="mt-0.5 text-pretty break-words text-[13px] text-ink-muted"
            >
              {message}
            </p>
          )}
        </div>
        {row === "failed" || row === "ended" ? (
          <Button
            variant="primary"
            size="sm"
            loading={retrying}
            onClick={() => void retry()}
          >
            {t(
              row === "ended"
                ? "golive.target.openAnother"
                : "golive.target.retry",
            )}
          </Button>
        ) : row === "paused" ? (
          <Button size="sm" onClick={() => setPaused(false)}>
            <Play className="size-4" /> {t("golive.row.resume")}
          </Button>
        ) : (
          flows && <Audience target={target} live={live} slim={slim} />
        )}
        <Popup
          menu
          label={t("golive.row.more", { name })}
          className="w-64"
          trigger={(props, open) => (
            <IconButton
              label={t("golive.row.more", { name })}
              on={open}
              {...props}
            >
              <MoreHorizontal className="size-5" />
            </IconButton>
          )}
        >
          <MenuItem
            icon={row === "paused" ? Play : Pause}
            onClick={() => setPaused(row !== "paused")}
          >
            {t(row === "paused" ? "golive.row.resume" : "golive.row.pause")}
          </MenuItem>
          {PLATFORMS[target.platformId]?.liveUrl && (
            <MenuItem
              icon={ExternalLink}
              onClick={() =>
                void openExternal(PLATFORMS[target.platformId]!.liveUrl!)
              }
            >
              {t("golive.row.channel")}
            </MenuItem>
          )}
          {canChangeInfo && (
            <MenuItem icon={Tags} onClick={() => setBelow("own")}>
              {t("golive.row.own")}
            </MenuItem>
          )}
          {(row === "failed" || row === "ended") && (
            <MenuItem icon={KeyRound} onClick={openAccount}>
              {accountLabel}
            </MenuItem>
          )}
          {guide && (
            <MenuItem icon={Clapperboard} onClick={() => setBelow("guide")}>
              {t("golive.target.platform.guide.toggle")}
            </MenuItem>
          )}
          {flows && <Facts target={target} />}
        </Popup>
      </div>
      {flows && OnAirStep && !withAccount && (
        <div className="pb-3 pl-[68px] pr-4">
          <OnAirStep targetId={target.id} />
        </div>
      )}
      {below === "guide" && guide && (
        <div className="flex items-start gap-3 pb-3 pl-[68px] pr-2">
          <p className="min-w-0 flex-1 text-pretty text-[13px] text-ink-muted">
            {t(GUIDE_KEY[guide])}
          </p>
          <Button variant="ghost" size="sm" onClick={() => setBelow(null)}>
            {t("golive.bar.close")}
          </Button>
        </div>
      )}
      {below === "own" && canChangeInfo && (
        <div className="flex flex-col items-end gap-2 pb-3 pl-[68px] pr-4">
          <div className="w-full">
            <OwnInfo platform={account} onAir />
          </div>
          <Button variant="ghost" size="sm" onClick={() => setBelow(null)}>
            {t("golive.bar.close")}
          </Button>
        </div>
      )}
    </li>
  );
}

const topicOf = (line: PlatformCheckLine | null) =>
  line?.kind === "confirmedWithIssue" ? line.topic : "other";

function Audience({
  target,
  live,
  slim,
}: {
  target: LiveTarget;
  live: readonly LiveTarget[];
  slim: boolean;
}) {
  const { t, fmt } = useI18n();
  const watching = useStore((s) => {
    const account = PLATFORMS[target.platformId]?.account;
    return destinationAudience(
      target,
      live,
      s.viewers.items,
      s.config!.settings.chatSources,
      account && s.chatLogin[account].login,
    );
  });
  if (watching === "none")
    return (
      <span className="text-right text-xs text-ink-faint">
        {t("golive.row.noCount")}
      </span>
    );
  const known = watching !== "unknown";
  return (
    <span
      className="text-right leading-none"
      title={known ? undefined : t("audience.unavailable")}
    >
      <span
        className={cn(
          "block font-display text-[22px] font-extrabold tabular-nums",
          !known && "text-ink-faint",
        )}
      >
        {known ? fmt.num(watching) : "—"}
      </span>
      <span
        className={cn(
          "mt-0.5 block text-[11px] text-ink-faint",
          slim && "sr-only",
        )}
      >
        {t("golive.viewers.label")}
      </span>
    </span>
  );
}

/** How the bitrate has been, next to its highest: short bars are an upload that struggles. */
function BitrateTrail({ targetId }: { targetId: string }) {
  const t = useT();
  const trail = useStore((s) => s.bitrates[targetId]) ?? [];
  const peak = Math.max(1000, ...trail);
  return (
    <span
      role="img"
      aria-label={t("golive.row.trail")}
      title={t("golive.row.trail")}
      className="flex h-4 shrink-0 items-end gap-0.5"
    >
      {Array.from({ length: TRAIL_LENGTH }, (_, at) => {
        const kbps = trail[at - TRAIL_LENGTH + trail.length] ?? 0;
        const part = kbps / peak;
        return (
          <span
            key={at}
            className={cn(
              "live-meter h-full w-1 origin-bottom rounded-[1px] transition-transform",
              kbps === 0
                ? "bg-surface-3"
                : part < 0.45
                  ? "bg-bad"
                  : part < 0.72
                    ? "bg-warn"
                    : "bg-ok",
            )}
            style={{ transform: `scaleY(${Math.max(0.2, part)})` }}
          />
        );
      })}
    </span>
  );
}

/** The numbers behind the line, for who asks. */
function Facts({ target }: { target: LiveTarget }) {
  const { t, tp, fmt } = useI18n();
  const status = useStore((s) => s.snapshot.targets[target.id]);
  const lastDrop = useStore((s) => lastLoss(s.losses[target.id]));
  const obs = useStore((s) => s.obs);
  if (!status) return null;
  const copied = status.action === "copy" && !status.reencoded;
  // Whatever Corneta re-encodes leaves as H.264, the codec every platform takes. OBS only tells the
  // codec of its main picture, so the vertical one goes without.
  const codec =
    copied && !status.verticalFeed && obs && obs !== "loading"
      ? obs.videoCodec
      : undefined;
  const drops = status.droppedFrames;
  return (
    <MenuNote>
      <div className="flex items-center justify-between gap-3">
        <span>
          {fmt.bitrate(status.bitrateKbps)} · {fmt.num(status.fps)} fps
          {codec && codec !== "h264" && ` · ${codec.toUpperCase()}`}
        </span>
        <BitrateTrail targetId={target.id} />
      </div>
      <p>{t(copied ? "golive.row.copy" : "golive.row.encoded")}</p>
      <p>
        {tp("golive.row.drops", drops)}
        {drops > 0 &&
          lastDrop !== undefined &&
          `, ${t("golive.row.drops.last", { time: fmt.time(lastDrop) })}`}
      </p>
      <p>{t("golive.row.uptime", { time: fmtUptime(status.uptimeSec) })}</p>
    </MenuNote>
  );
}
