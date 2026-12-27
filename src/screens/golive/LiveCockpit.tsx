import { GUIDE_KEY, TOPIC_KEY } from "../../lib/platformCheckText";
import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useShallow } from "zustand/react/shallow";
import { AnimatePresence, m } from "framer-motion";
import {
  AlertTriangle,
  BadgeCheck,
  ChevronRight,
  Circle,
  ExternalLink,
  Eye,
  MessageSquare,
  Pause,
  Play,
  Plug,
} from "lucide-react";
import { api } from "../../lib/api";
import {
  audienceTooltip,
  audienceTotal,
  showAudience,
} from "../../lib/audience";
import { useStore } from "../../lib/store";
import { acceptsCodec } from "../../lib/estimates";
import { PLATFORMS, platformName } from "../../lib/platforms";
import { ChatComposer } from "../chat/ChatComposer";
import {
  describePlatformCheck,
  obsGuide,
  platformFix,
  type ObsGuide,
  type PlatformIssueTopic,
} from "../../lib/platformCheck";
import { toast } from "../../lib/toast";
import { cn, errMsg, fmtUptime, openExternal } from "../../lib/utils";
import { useI18n, useT } from "../../lib/i18n";
import type { EncodingAction, PlatformCheck } from "../../lib/types";
import type { LiveTarget } from "../../lib/liveTargets";
import { comesWithAccount, readinessContext } from "../../lib/readiness";
import type { Screen } from "../../components/Sidebar";
import type { ChatView } from "../../components/ChatFeed";
import { LiveChatFeed } from "../chat/LiveFeeds";
import { Button, Card, PlatformGlyph } from "../../components/ui";
import { LeftOutTargets } from "./LeftOutTargets";
import { LiveCounters } from "./LiveCounters";
import { DESTINATION_UI } from "../../platforms/destinationUi";
import { MiniStat, StatePill, Usage } from "./parts";
import { useRoomAboveBar } from "./useRoomAboveBar";

/** While on air: unified vital strip + per-platform status on the left, unified chat beside them. */
export const LiveCockpit = memo(function LiveCockpit({
  targets,
  onNavigate,
}: {
  targets: LiveTarget[];
  onNavigate?: (s: Screen) => void;
}) {
  return (
    <div className="flex flex-col gap-4 @min-[50rem]:grid @min-[50rem]:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="@container relative z-10 flex min-w-0 flex-col gap-3 bg-bg">
        <VitalsStrip />
        <VerticalIngestBanner />
        <LiveTargetList targets={targets} onNavigate={onNavigate} />
        <LeftOutTargets onNavigate={onNavigate} />
        <LiveCounters />
      </div>
      <LiveChatPanel onNavigate={onNavigate} />
    </div>
  );
});

function VerticalIngestBanner() {
  const t = useT();
  const state = useStore((s) => s.snapshot.state);
  const ingestLive = useStore((s) => s.snapshot.ingestLive);
  const verticalLive = useStore((s) => s.snapshot.verticalIngestLive);
  const key = useStore((s) => s.config?.ingest.key ?? "obs");
  if (state !== "live" || !ingestLive || verticalLive !== false) return null;
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-lg border border-warn/40 bg-warn/10 px-3.5 py-2.5 text-xs text-ink"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
      <span className="leading-relaxed">
        {t("golive.verticalIngest.waiting", { key: `${key}_vertical` })}
      </span>
    </div>
  );
}

function UploadBitrate() {
  const { t, fmt } = useI18n();
  const totalKbps = useStore((s) => s.totalKbps);
  return totalKbps > 0 ? (
    <span className="flex items-baseline gap-1.5 text-xs">
      <span className="font-bold uppercase tracking-wide text-ink-faint">
        {t("golive.vitals.upload")}
      </span>
      <span className="font-display text-sm font-extrabold tabular-nums text-ink">
        {fmt.bitrate(totalKbps)}
      </span>
    </span>
  ) : null;
}

function VitalsStrip() {
  const { t, fmt } = useI18n();
  const state = useStore((s) => s.snapshot.state);
  const cpu = useStore((s) => s.snapshot.cpu);
  const gpu = useStore((s) => s.snapshot.gpu);
  const recordVideo = useStore((s) => s.config?.settings.recordVideo ?? false);
  const viewers = useStore((s) => s.viewers);
  const live = state === "live";
  const audience = live && showAudience(viewers);

  return (
    <Card className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5 border border-border-soft bg-surface-2 px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-ink-muted">
          {t("golive.machine.label")}
        </span>
        {live && recordVideo && (
          <span className="inline-flex items-center gap-1 rounded-sm border border-bad/35 bg-bad/12 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-bad">
            <Circle className="size-2 fill-current" aria-hidden />
            {t("golive.vitals.rec")}
          </span>
        )}
        {audience && (
          <span
            className="inline-flex items-center gap-1 rounded-sm border border-ok/35 bg-ok/12 px-2 py-0.5 text-[11px] font-bold tabular-nums text-ok"
            title={audienceTooltip(viewers.items, { t, fmt })}
          >
            <Eye className="size-3.5" aria-hidden />
            {audienceTotal(viewers, fmt)}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
        {live && <UploadBitrate />}
        <Usage label="CPU" value={cpu} />
        <Usage label="GPU" value={gpu} />
      </div>
    </Card>
  );
}

const VU_SLOTS = 6;

function BitrateMeter({
  samples,
  flowing,
  hasDrops,
}: {
  samples: readonly number[];
  flowing: boolean;
  hasDrops: boolean;
}) {
  const t = useT();
  const peak = Math.max(1000, ...samples);
  const padded = [
    ...Array<number>(Math.max(0, VU_SLOTS - samples.length)).fill(0),
    ...samples.slice(-VU_SLOTS),
  ];

  return (
    <div
      className="hidden h-5 items-end gap-0.5 rounded bg-surface-2 px-1.5 py-0.5 sm:inline-flex"
      role="img"
      aria-label={t("golive.stability.aria")}
    >
      {padded.map((kbps, i) => {
        const ratio = flowing && kbps > 0 ? kbps / peak : 0;
        const pct = ratio > 0 ? Math.max(22, Math.round(ratio * 100)) : 16;
        const tone =
          !flowing || kbps <= 0
            ? "bg-surface-3"
            : ratio < 0.45
              ? "bg-bad"
              : ratio < 0.72 || hasDrops
                ? "bg-warn"
                : "bg-ok";
        return (
          <span
            key={i}
            className={cn(
              "live-meter w-1 h-full origin-bottom rounded-[1px] transition-transform",
              tone,
            )}
            style={{ transform: "scaleY(" + pct / 100 + ")" }}
          />
        );
      })}
    </div>
  );
}

// Rows read their own metrics, so a stats update re-renders one row and never re-measures the list.
const LiveTargetList = memo(function LiveTargetList({
  targets,
  onNavigate,
}: {
  targets: LiveTarget[];
  onNavigate?: (s: Screen) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <AnimatePresence>
        {targets.map((target, i) => (
          <m.div
            key={target.id}
            layoutDependency={i}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            transition={{
              delay: i * 0.05,
              type: "spring",
              stiffness: 320,
              damping: 28,
            }}
          >
            <LiveTargetRow target={target} onNavigate={onNavigate} />
          </m.div>
        ))}
      </AnimatePresence>
    </div>
  );
});

function useBitrateHistory(targetId: string): number[] {
  const [samples, setSamples] = useState<number[]>(() => {
    const initial = useStore.getState().snapshot.targets[targetId]?.bitrateKbps;
    return initial && initial > 0 ? [initial] : [];
  });
  useEffect(
    () =>
      useStore.subscribe((state, prev) => {
        const next = state.snapshot.targets[targetId]?.bitrateKbps;
        const before = prev.snapshot.targets[targetId]?.bitrateKbps;
        if (next === before) return;
        if (next == null || next <= 0) return;
        setSamples((list) => [...list.slice(-(VU_SLOTS - 1)), next]);
      }),
    [targetId],
  );
  return samples;
}

const LiveTargetRow = memo(function LiveTargetRow({
  target,
  onNavigate,
}: {
  target: LiveTarget;
  onNavigate?: (s: Screen) => void;
}) {
  const { t, fmt } = useI18n();
  const st = useStore(
    useShallow((s) => {
      const metrics = s.snapshot.targets[target.id];
      const cfg = s.config?.targets.find((item) => item.id === target.id);
      const preset =
        cfg?.encoding.preset ?? PLATFORMS[target.platformId]?.recommended;
      const obsCodec =
        s.obs && s.obs !== "loading" ? s.obs.videoCodec : undefined;
      return {
        state: metrics?.state,
        message: metrics?.message,
        broadcast: metrics?.broadcast,
        withAccount:
          !!cfg &&
          comesWithAccount(
            cfg,
            s.config!.targets,
            readinessContext(s.config!.settings, s.chatLogin),
          ),
        bitrateKbps: metrics?.bitrateKbps,
        fps: metrics?.fps,
        droppedFrames: metrics?.droppedFrames,
        uptimeSec: metrics?.uptimeSec,
        platform: metrics?.platform,
        action: metrics?.action ?? "copy",
        reencoded: metrics?.reencoded ?? false,
        isPortrait: preset ? preset.height > preset.width : false,
        videoCodec:
          obsCodec &&
          obsCodec !== "h264" &&
          acceptsCodec(target.platformId, obsCodec)
            ? obsCodec
            : undefined,
      };
    }),
  );
  const samples = useBitrateHistory(target.id);
  const OnAirStep = DESTINATION_UI[target.platformId]?.OnAirStep;
  const paused = st.state === "paused";
  // Show only observed metrics, never preset values for a destination that is not transmitting.
  const flowing = st.state === "live" || st.state === "brb";
  const ended = st.state === "error" && !!st.broadcast?.ended;
  const isError =
    !ended && (st.state === "error" || st.state === "signal-lost");
  const isWarn =
    ended ||
    st.state === "reconnecting" ||
    st.state === "connecting" ||
    (flowing && (st.droppedFrames ?? 0) > 0);
  const accentCls = isError
    ? "border-l-bad border-bad/35 bg-bad/8"
    : isWarn
      ? "border-l-warn border-warn/35 bg-warn/8"
      : st.state === "brb"
        ? "border-l-brass border-border-soft"
        : flowing
          ? "border-l-ok border-border-soft"
          : "border-l-border border-border-soft";

  const codecTag =
    st.videoCodec === "av1" ? "AV1" : st.videoCodec === "hevc" ? "HEVC" : null;
  const routeLabel =
    st.action === "copy" && !st.reencoded
      ? codecTag
        ? `${t("golive.route.copy")} · ${codecTag}`
        : t("golive.route.copy")
      : st.isPortrait
        ? `${t("golive.route.vertical")} · ${t("golive.route.gpu")}`
        : codecTag
          ? `${t("golive.route.gpu")} · ${codecTag}`
          : t("golive.route.gpu");
  const routeTone =
    st.action === "copy" && !st.reencoded
      ? codecTag
        ? "bg-info/15 text-info"
        : "bg-surface-3 text-ink-muted"
      : st.isPortrait
        ? "bg-brass text-brass-ink"
        : "bg-surface-3 text-ink-muted";

  return (
    <Card
      className={cn(
        "flex flex-wrap items-center gap-x-3.5 border border-l-4 py-2.5 pl-3.5 transition-colors @min-[34rem]:gap-y-3.5 @min-[34rem]:py-3",
        accentCls,
        paused && "opacity-70",
      )}
    >
      <PlatformGlyph id={target.platformId} size={36} />
      <div className="min-w-28 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-display font-bold">{target.name}</span>
          {flowing && (
            <span
              className={cn(
                "rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide",
                routeTone,
              )}
            >
              {routeLabel}
            </span>
          )}
        </div>
        <StatePill state={ended ? "ended" : (st.state ?? "idle")} />
        {flowing && (st.platform || st.reencoded) && (
          <PlatformCheckNote
            check={st.platform}
            target={target}
            action={st.action}
            reencoded={st.reencoded}
            onNavigate={onNavigate}
          />
        )}
        {flowing && OnAirStep && !st.withAccount && (
          <OnAirStep targetId={target.id} />
        )}
        {st.message && (
          <div
            className={cn(
              "mt-0.5 text-xs font-medium",
              ended ? "text-ink" : "text-bad",
            )}
          >
            {st.message}
          </div>
        )}
        {st.state === "error" && (
          <div className="mt-0.5 flex flex-wrap gap-x-3">
            <button
              onClick={() =>
                void api
                  .retryTarget(target.id)
                  .catch((e) => toast.error(errMsg(e)))
              }
              className="my-1 min-h-9 rounded-md bg-brass px-3 text-sm font-bold text-brass-ink"
            >
              {t(ended ? "golive.target.openAnother" : "golive.target.retry")}
            </button>
            <button
              onClick={() => {
                useStore.setState({ targetFocus: target.id });
                onNavigate?.("platforms");
              }}
              className="text-xs font-bold text-brass hover:underline"
            >
              {t(
                st.broadcast
                  ? "golive.target.seeAccount"
                  : "golive.target.swapKey",
              )}
            </button>
          </div>
        )}
      </div>
      {flowing && (
        <details className="order-last min-w-0 basis-full @min-[34rem]:order-none @min-[34rem]:basis-auto">
          <summary className="cursor-pointer py-1 text-xs font-bold text-ink-muted @min-[34rem]:py-2">
            {t("live.stats")} · {fmt.bitrate(st.bitrateKbps ?? 0)}
            {(st.droppedFrames ?? 0) > 0 && (
              <span className="text-warn">
                {" "}
                · {st.droppedFrames} {t("golive.stat.drops")}
              </span>
            )}
          </summary>
          <div className="flex flex-wrap items-center gap-4">
            <BitrateMeter
              samples={samples}
              flowing={flowing}
              hasDrops={(st.droppedFrames ?? 0) > 0}
            />
            <MiniStat
              label={t("golive.stat.bitrate")}
              value={flowing ? fmt.bitrate(st.bitrateKbps ?? 0) : "—"}
            />
            <MiniStat
              label={t("golive.stat.drops")}
              value={flowing ? String(st.droppedFrames ?? 0) : "—"}
              tone={flowing && (st.droppedFrames ?? 0) > 0 ? "warn" : "default"}
            />
            <MiniStat
              label={t("golive.stat.fps")}
              value={flowing ? String(st.fps ?? 0) : "—"}
            />
            <div className="hidden 2xl:block">
              <MiniStat
                label={t("golive.stat.uptime")}
                value={flowing ? fmtUptime(st.uptimeSec ?? 0) : "—"}
              />
            </div>
          </div>
        </details>
      )}
      {PLATFORMS[target.platformId]?.liveUrl && (
        <button
          onClick={() =>
            void openExternal(PLATFORMS[target.platformId]!.liveUrl!)
          }
          className="grid size-9 shrink-0 place-items-center rounded-md text-ink-faint transition-colors hover:bg-surface-2 hover:text-ink"
          title={t("golive.target.openChannel.title")}
          aria-label={t("golive.target.openChannel.aria", {
            nome: target.name,
          })}
        >
          <ExternalLink className="size-4" />
        </button>
      )}
      <button
        onClick={() =>
          void api
            .setTargetPaused(target.id, !paused)
            .catch((e) => toast.error(errMsg(e)))
        }
        className={cn(
          "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-bold uppercase tracking-wide transition-colors",
          paused
            ? "bg-brass/15 text-brass hover:bg-brass/25"
            : "bg-surface-2 text-ink-muted hover:bg-surface-3 hover:text-ink",
        )}
        title={
          paused
            ? t("golive.target.resume.title")
            : t("golive.target.pause.title")
        }
      >
        {paused ? (
          <Play className="size-3.5" />
        ) : (
          <Pause className="size-3.5" />
        )}
        {paused ? t("golive.target.resume") : t("golive.target.pause")}
      </button>
    </Card>
  );
});

// The warning that led to a re-encode, so the OBS step stays reachable once the platform is happy.
const fixedGuides = new Map<string, ObsGuide>();

/** The platform's own word on the live, and what the row can do about a warning. */
function PlatformCheckNote({
  check,
  target,
  action,
  reencoded,
  onNavigate,
}: {
  check?: PlatformCheck;
  target: LiveTarget;
  action: EncodingAction;
  reencoded: boolean;
  onNavigate?: (s: Screen) => void;
}) {
  const t = useT();
  const [guideOpen, setGuideOpen] = useState(false);
  const [fixing, setFixing] = useState(false);
  const line = check ? describePlatformCheck(check) : null;
  const platform = platformName(target.platformId, t);
  const fix = platformFix(
    line,
    action,
    reencoded,
    fixedGuides.get(target.id) ?? null,
  );
  const guide =
    fix.kind === "reencode" || fix.kind === "reencoded" ? fix.guide : null;

  const reencode = async (topic: PlatformIssueTopic) => {
    setFixing(true);
    try {
      await api.reencodeTarget(target.id);
      const fixed = obsGuide(topic);
      if (fixed) fixedGuides.set(target.id, fixed);
      toast.success(t("golive.toast.reencoding", { target: target.name }));
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setFixing(false);
    }
  };

  const guideToggle = guide && (
    <button
      onClick={() => setGuideOpen((open) => !open)}
      className="text-xs font-bold text-brass hover:underline"
      aria-expanded={guideOpen}
    >
      {t("golive.target.platform.guide.toggle")}
    </button>
  );
  const guideText = guide && guideOpen && (
    <p className="mt-0.5 max-w-prose text-xs text-ink-muted">
      {t(GUIDE_KEY[guide])}
    </p>
  );

  let headline: ReactNode = null;
  if (line?.kind === "confirmed") {
    headline = (
      <div className="mt-0.5 flex items-center gap-1 text-xs text-ok">
        <BadgeCheck className="size-3.5 shrink-0" aria-hidden />
        {t("golive.target.platform.confirmed", { platform })}
      </div>
    );
  } else if (line?.kind === "notLive") {
    headline = (
      <div className="mt-0.5 flex items-start gap-1 text-xs text-warn">
        <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
        {t("golive.target.platform.notLive", { platform })}
      </div>
    );
  } else if (line?.kind === "confirmedWithIssue" && fix.kind !== "reencoded") {
    headline = (
      <div className="mt-0.5 flex items-start gap-1 text-xs text-warn">
        <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
        {t("golive.target.platform.issue", {
          platform,
          issue: t(TOPIC_KEY[line.topic]),
        })}
      </div>
    );
  }

  return (
    <>
      {headline}
      {fix.kind === "reencode" && line?.kind === "confirmedWithIssue" && (
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3">
          <button
            onClick={() => void reencode(line.topic)}
            disabled={fixing}
            title={t("golive.target.platform.fix.title")}
            className="text-xs font-bold text-brass hover:underline disabled:opacity-60"
          >
            {t("golive.target.platform.fix")}
          </button>
          {guideToggle}
        </div>
      )}
      {fix.kind === "reencoded" && (
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-ink-muted">
          <span>
            {line?.kind === "confirmedWithIssue"
              ? t("golive.target.platform.reencodedPending")
              : t("golive.target.platform.reencoded")}
          </span>
          {guideToggle}
        </div>
      )}
      {fix.kind === "preset" && (
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-ink-muted">
          <span>{t("golive.target.platform.transcoded")}</span>
          <button
            onClick={() => onNavigate?.("encoding")}
            className="font-bold text-brass hover:underline"
          >
            {t("golive.target.platform.transcoded.open")}
          </button>
        </div>
      )}
      {guideText}
    </>
  );
}

function LiveChatPanel({ onNavigate }: { onNavigate?: (s: Screen) => void }) {
  const t = useT();
  const settings = useStore((s) => s.config!.settings);
  const connected = useStore((s) => s.chatConnected);
  const connectChat = useStore((s) => s.connectChat);
  const [connecting, setConnecting] = useState(false);
  const sources = settings.chatSources ?? [];
  const hasSources = sources.some((x) => x.enabled && x.value.trim() !== "");
  const view: ChatView = useMemo(
    () => ({
      emotes: settings.chatShowEmotes,
      badges: settings.chatShowBadges,
      platform: settings.chatShowPlatform,
      source: settings.chatShowSource,
      timestamps: settings.chatShowTimestamps,
      fontSize: settings.chatFontSize ?? 14,
    }),
    [
      settings.chatShowEmotes,
      settings.chatShowBadges,
      settings.chatShowPlatform,
      settings.chatShowSource,
      settings.chatShowTimestamps,
      settings.chatFontSize,
    ],
  );
  const place = useRef<HTMLDivElement>(null);
  const room = useRoomAboveBar(place, connected);
  const connect = async () => {
    setConnecting(true);
    try {
      await connectChat(t);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div
      ref={place}
      style={room}
      className={cn(
        "min-w-0 @min-[50rem]:self-start",
        connected && "sticky h-[28rem] @min-[50rem]:top-0",
      )}
    >
      <Card className="flex h-full flex-col overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b border-border-soft px-4 py-3">
          <MessageSquare className="size-4 text-brass" />
          <h3 className="text-base">{t("golive.chat.title")}</h3>
          {connected && (
            <span className="flex items-center gap-1 text-xs font-semibold text-ok">
              <span className="size-1.5 rounded-full bg-ok" />
              {t("golive.chat.connected")}
            </span>
          )}
          <button
            type="button"
            onClick={() => onNavigate?.("chat")}
            className="ml-auto flex items-center gap-0.5 text-xs font-bold text-brass hover:underline"
          >
            {t("golive.chat.open")} <ChevronRight className="size-3.5" />
          </button>
        </div>
        {connected ? (
          <>
            <LiveChatFeed
              platformFilter={null}
              view={view}
              connected
              className="min-h-0 flex-1"
              aria-label={t("golive.chat.title")}
            />
            <ChatComposer compact />
          </>
        ) : (
          <div className="grid flex-1 place-items-center px-6 py-8 text-center">
            <div>
              <span className="mx-auto mb-3 grid size-12 -rotate-3 place-items-center rounded-lg bg-surface-2 text-brass">
                <Plug className="size-6" />
              </span>
              <p className="font-display text-lg font-extrabold">
                {t(
                  hasSources
                    ? "golive.chat.off.title"
                    : "golive.chat.none.title",
                )}
              </p>
              <p className="mx-auto mt-1 max-w-56 text-xs text-ink-muted">
                {t(
                  hasSources ? "golive.chat.off.body" : "golive.chat.none.body",
                )}
              </p>
              {hasSources ? (
                <Button
                  variant="primary"
                  size="sm"
                  className="mt-3"
                  onClick={() => void connect()}
                  loading={connecting}
                >
                  {t("golive.chat.connect")}
                </Button>
              ) : (
                <Button
                  variant="subtle"
                  size="sm"
                  className="mt-3"
                  onClick={() => onNavigate?.("chat")}
                >
                  {t("golive.chat.setup")}
                </Button>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
