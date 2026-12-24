import { lazy } from "react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, m } from "framer-motion";
import {
  Clapperboard,
  AlertTriangle,
  Check,
  ChevronRight,
  Eye,
  FileText,
  Loader2,
  MapPin,
  Plus,
  Radio,
  RefreshCw,
  Square,
  Zap,
  X,
  Smartphone,
} from "lucide-react";
import { useStore } from "../lib/store";
import { audienceTooltip, audienceTotal, showAudience } from "../lib/audience";
import { api, START_CANCELLED } from "../lib/api";
import { bandFit, estimate } from "../lib/estimates";
import { PLATFORMS, platformName } from "../lib/platforms";
import {
  joinNames,
  obsConfigured,
  youtubeAutoTargetId,
} from "../lib/readiness";
import { shortcutLabel } from "../lib/shortcuts";
import { saveMarker } from "../lib/saveMarker";
import { attention, useAttention } from "../lib/liveAttention";
import { toast } from "../lib/toast";
import { updateBusy, useUpdate } from "../lib/updater";
import { useConfirm } from "../lib/useConfirm";
import { useEncoder } from "../lib/useEncoder";
import { useReadiness, useReadinessContext } from "../lib/useReadiness";
import { liveTargetRows } from "../lib/liveTargets";
import { engineErrorCause } from "../lib/engineError";
import { armDeckOffer, closeDeckOffer, deckOfferDue } from "../lib/deckOffer";
const DeckStep = lazy(() =>
  import("../components/setup/DeckStep").then((m) => ({ default: m.DeckStep })),
);
import { cn, errMsg } from "../lib/utils";
import type { EngineState } from "../lib/types";
import { isUuid } from "../lib/telemetry-schema";
import type { Screen } from "../components/Sidebar";
import { rich, useI18n, useT } from "../lib/i18n";
import {
  Button,
  Card,
  CopyField,
  PlatformGlyph,
  SectionTitle,
  Toggle,
} from "../components/ui";
const ObsWizard = lazy(() =>
  import("../components/ObsWizard").then((m) => ({ default: m.ObsWizard })),
);
import { Modal } from "../components/Modal";
const RehearsalPanel = lazy(() =>
  import("../components/Rehearsal").then((m) => ({
    default: m.RehearsalPanel,
  })),
);
const ObsQualityGuide = lazy(() =>
  import("../components/ObsQualityGuide").then((m) => ({
    default: m.ObsQualityGuide,
  })),
);
import { modeTitleKey } from "../components/QualityModes";
import {
  ReadinessDrawer,
  ReadinessTiles,
  type ReadinessPanel,
} from "./golive/Readiness";
import { LeavingLives } from "./golive/LeavingLives";
import { LiveCockpit } from "./golive/LiveCockpit";
import { StreamInfoCard } from "./golive/StreamInfoCard";
import { BrbNowButton } from "./golive/parts";

import { runWhenIdle } from "../lib/idle";
// The preflight bypass lasts only for this process; persisting it would hide future OBS warnings.
let skippedPreflightOnce = false;
/** How long a rejected start waits for the engine's error snapshot before falling back to a toast. */
const ERROR_PANEL_GRACE_MS = 400;

export function GoLiveScreen({
  onNavigate,
}: {
  onNavigate?: (s: Screen) => void;
}) {
  const t = useT();
  // Narrow subscriptions: per-target metrics arrive up to four times a second while live.
  const state = useStore((s) => s.snapshot.state);
  const ingestLive = useStore((s) => s.snapshot.ingestLive ?? false);
  const engineMessage = useStore((s) => s.snapshot.message);
  const errorId = useStore((s) => s.snapshot.errorId);
  const obsManual = useStore((s) => s.config?.settings.obsManual ?? false);
  const encoder = useEncoder();
  const start = useStore((s) => s.start);
  const stop = useStore((s) => s.stop);
  const toggleTarget = useStore((s) => s.toggleTarget);
  const uploadMbps = useStore((s) => s.uploadMbps);
  const runUploadTest = useStore((s) => s.runUploadTest);
  const encoders = useStore((s) => s.encoders);
  const refreshEncoders = useStore((s) => s.refreshEncoders);
  const lastOperationId = useStore((s) => s.lastOperationId);
  const obs = useStore((s) => s.obs);
  const runObsCheck = useStore((s) => s.runObsCheck);

  const updating = useUpdate(updateBusy);
  const live = state === "live";
  const starting = state === "starting";
  const onAir = live || starting;
  const r = useReadiness();
  const signalLost = useStore((s) =>
    Object.values(s.snapshot.targets).some((x) => x.state === "signal-lost"),
  );
  const liveSignature = useStore((s) => s.targetsSignature);
  const configTargets = useStore((s) => s.config?.targets);
  const liveTargets = useMemo(
    () => liveTargetRows(liveSignature, configTargets ?? []),
    [liveSignature, configTargets],
  );
  const issues = useAttention((s) => s.issues);
  const blackScreen = issues.find(
    (i) => i.kind === "blackScreen" && !i.dismissed,
  );
  const frozenShown = issues.find(
    (i) => i.kind === "frozenScreen" && !i.dismissed,
  );
  const silentShown = issues.find(
    (i) => i.kind === "silentAudio" && !i.dismissed,
  );
  const deckEnabled = useStore((s) => s.config?.settings.deckEnabled ?? false);
  const [deckOffer, setDeckOffer] = useState(() => deckOfferDue(deckEnabled));
  const [showDeck, setShowDeck] = useState(false);
  const deckTitleRef = useRef<HTMLHeadingElement>(null);
  const answerDeckOffer = (open: boolean) => {
    closeDeckOffer();
    setDeckOffer(false);
    setShowDeck(open);
  };

  // Initialize from the current state so remounting during a stream does not announce a new transition.
  const prevState = useRef<EngineState>(state);
  useEffect(() => {
    if (state === "live" && prevState.current !== "live") {
      toast.success(t("golive.toast.live"));
    }
    if (state === "stopped" && prevState.current === "live") {
      armDeckOffer();
      setDeckOffer(deckOfferDue(deckEnabled));
    }
    prevState.current = state;
  }, [state, t, deckEnabled]);

  const [panel, setPanel] = useState<ReadinessPanel | null>(null);
  const [testing, setTesting] = useState(false);
  const [showObs, setShowObs] = useState(false);
  const [showRehearsal, setShowRehearsal] = useState(false);
  const [showErrorHelp, setShowErrorHelp] = useState(false);
  const [portBusy, setPortBusy] = useState(false);
  const errorCause = engineErrorCause(useStore((s) => s.snapshot.errorCode));
  const moveIngestPort = useStore((s) => s.moveIngestPort);
  const configureObs = useStore((s) => s.configureObs);
  const rehearsing = useStore((s) => s.rehearsing);
  const cancelRehearsal = useStore((s) => s.cancelRehearsal);
  const clearRehearsal = useStore((s) => s.clearRehearsal);
  const closeRehearsal = () => {
    // Closing the dialog mid-run stops the rehearsal instead of leaving it sending unseen.
    if (rehearsing) void cancelRehearsal();
    else clearRehearsal();
    setShowRehearsal(false);
  };
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (encoders.length === 0) return runWhenIdle(() => void refreshEncoders());
  }, [encoders.length, refreshEncoders]);
  const runObs = () => runObsCheck(true);
  const onTest = async () => {
    setTesting(true);
    try {
      await runUploadTest();
    } catch {
      toast.error(t("golive.toast.uploadTestFailed"));
    } finally {
      setTesting(false);
    }
  };

  useEffect(() => {
    if (onAir || uploadMbps != null) return;
    let cancel = () => {};
    const schedule = () => {
      cancel = runWhenIdle(() => {
        // After a login start in the tray, the test waits until the window opens.
        if (document.hidden)
          document.addEventListener("visibilitychange", schedule, {
            once: true,
          });
        else if (useStore.getState().snapshot.state === "stopped")
          void runUploadTest().catch(() => {});
      }, 5000);
    };
    schedule();
    return () => {
      cancel();
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [onAir, uploadMbps, runUploadTest]);

  useEffect(() => {
    if (onAir) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const refresh = () => {
      clearInterval(timer);
      if (document.hidden) return;
      void runObsCheck();
      timer = setInterval(() => void runObsCheck(), 6000);
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [onAir, runObsCheck]);

  // Block duplicate clicks locally while config persistence delays the native starting snapshot.
  const [startBusy, setStartBusy] = useState(false);
  const [preflightWarn, setPreflightWarn] = useState(false);
  const doStart = async () => {
    if (startBusy) return;
    setPreflightWarn(false);
    setStartBusy(true);
    const snapshotBefore = useStore.getState().snapshot;
    try {
      const obsRes = await start();
      if (obsRes === "obs-ok") toast.success(t("golive.toast.obsPlay"));
      else if (obsRes === "obs-failed")
        toast.action(
          t("golive.toast.obsPlayFailed"),
          t("golive.toast.obsPlayFailed.action"),
          () => setShowObs(true),
        );
      else
        toast.success(
          encoder.byHand
            ? t("golive.toast.serverUp.byHand", { app: encoder.name })
            : t("golive.toast.serverUp"),
        );
    } catch (e) {
      const msg = errMsg(e);
      // Cancellation uses a stable backend code, independent of the active locale.
      if (msg.includes(START_CANCELLED)) return;
      // An engine failure reaches the error panel, with its cause and fix, a moment after the
      // rejection; the toast is for failures that never got that far.
      await new Promise((resolve) => setTimeout(resolve, ERROR_PANEL_GRACE_MS));
      const after = useStore.getState().snapshot;
      if (after === snapshotBefore || after.state !== "error")
        toast.error(t("golive.toast.startFailed", { erro: msg }));
    } finally {
      setStartBusy(false);
    }
  };
  const onUseOtherPort = async () => {
    setPortBusy(true);
    try {
      await moveIngestPort();
      // OBS has to follow the new port; when it cannot be reached, the user is told to point it.
      await configureObs().catch(() =>
        toast.info(t("golive.error.port.repoint")),
      );
      onStart();
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setPortBusy(false);
    }
  };
  const onStart = () => {
    if (
      !skippedPreflightOnce &&
      obs !== null &&
      obs !== "loading" &&
      !obsConfigured(obs, obsManual, encoder.app)
    ) {
      setPreflightWarn(true);
      return;
    }
    void doStart();
  };
  const skipPreflightThisRun = () => {
    skippedPreflightOnce = true;
    void doStart();
  };
  // Pending platforms are switched off (and say so) instead of blocking the ready ones.
  const startWithoutPending = () => {
    const names = r.pending.map(
      (p) => p.target.name || platformName(p.target.platformId, t),
    );
    r.pending.forEach((p) => toggleTarget(p.target.id));
    toast.info(t("golive.partial.turnedOff", { names: joinNames(names, t) }));
    onStart();
  };

  const [rescue, setRescue] = useState(false);
  useEffect(() => {
    if (!starting || ingestLive) {
      setRescue(false);
      return;
    }
    const id = setTimeout(() => {
      setRescue(true);
      void runObsCheck(true);
    }, 20000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ingestLive, starting]);

  const onStop = async () => {
    try {
      await stop();
    } catch (e) {
      toast.error(errMsg(e));
      return;
    }
    toast.action(
      t("golive.toast.stopped"),
      t("golive.toast.stopped.action"),
      () => onNavigate?.("reports"),
    );
  };
  const onCancel = async () => {
    try {
      await stop();
    } catch (e) {
      toast.error(errMsg(e));
      return;
    }
    toast.info(t("golive.toast.canceled"));
  };

  const rescueHint =
    obs === null || obs === "loading"
      ? null
      : obs.authFailed
        ? t("golive.rescue.authFailed")
        : !obs.reachable
          ? t("golive.rescue.notReachable")
          : !obs.pointingAtCorneta
            ? t("golive.rescue.notPointing")
            : null;

  return (
    <div
      className={cn(
        "mx-auto transition-[max-width] duration-300",
        onAir ? "max-w-6xl" : "max-w-3xl",
      )}
    >
      <SectionTitle
        title={t("golive.header.title")}
        subtitle={t(
          live
            ? "golive.header.subtitle.live"
            : starting
              ? "golive.header.subtitle.starting"
              : "golive.header.subtitle",
        )}
      />

      {state === "error" && (
        <Card role="alert" className="mb-4 border-2 border-bad/40 bg-bad/10">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-bad" />
            <div>
              <div className="font-display text-lg font-bold leading-tight text-bad">
                {t(
                  errorCause === "port"
                    ? "golive.error.port.title"
                    : errorCause === "ingest"
                      ? "golive.error.ingest.title"
                      : "golive.error.title",
                )}
              </div>
              <div className="mt-1 text-sm text-ink-muted" data-selectable>
                {engineMessage || t("golive.error.body")}
              </div>
              {errorCause !== "generic" && (
                <p className="mt-1 text-sm text-ink-muted">
                  {t(
                    errorCause === "port"
                      ? "golive.error.port.hint"
                      : "golive.error.ingest.hint",
                  )}
                </p>
              )}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {errorCause === "port" && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => void onUseOtherPort()}
                loading={portBusy}
                disabled={portBusy || startBusy}
              >
                {!portBusy && <Zap className="size-4" />}
                {t("golive.error.port.cta")}
              </Button>
            )}
            <Button
              variant={errorCause === "port" ? "subtle" : "primary"}
              size="sm"
              onClick={onStart}
              loading={startBusy}
              disabled={startBusy || portBusy}
            >
              {!startBusy && <RefreshCw className="size-4" />}{" "}
              {t(
                errorCause === "port"
                  ? "golive.error.retryOnly"
                  : "golive.error.retry",
              )}
            </Button>
            {errorCause === "generic" && (
              <Button
                variant="subtle"
                size="sm"
                onClick={() => setShowObs(true)}
              >
                <Zap className="size-4 text-brass" /> {t("golive.obs.fixForMe")}
              </Button>
            )}
            <button
              type="button"
              aria-expanded={showErrorHelp}
              onClick={() => setShowErrorHelp((open) => !open)}
              className="ml-1 inline-flex min-h-6 items-center text-sm font-bold text-brass hover:underline"
            >
              {t("golive.error.help")}
            </button>
          </div>
          {showErrorHelp && (
            <div className="mt-3 border-t border-bad/20 pt-3">
              <p className="text-xs text-ink-muted">
                {t("golive.error.help.body")}
              </p>
              {lastOperationId && (
                <CopyField
                  className="mt-2"
                  label={t("golive.error.operationId")}
                  value={lastOperationId}
                  mono
                />
              )}
              {isUuid(errorId) && (
                <CopyField
                  className="mt-2"
                  label={t("golive.error.errorId")}
                  value={errorId}
                  mono
                />
              )}
              <Button
                variant="subtle"
                size="sm"
                className="mt-2"
                onClick={() => void api.openLogsDir()}
              >
                <FileText className="size-4" /> {t("golive.error.logs")}
              </Button>
            </div>
          )}
        </Card>
      )}

      {!onAir ? (
        <div className="flex flex-col gap-4">
          {deckOffer && state === "stopped" && (
            <Card className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brass/15 text-brass">
                <Smartphone className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-base leading-tight">
                  {t("golive.deckOffer.title")}
                </h3>
                <p className="text-pretty text-xs text-ink-muted">
                  {t("golive.deckOffer.body")}
                </p>
              </div>
              <Button
                variant="subtle"
                size="sm"
                onClick={() => answerDeckOffer(true)}
              >
                {t("golive.deckOffer.cta")}
              </Button>
              <button
                type="button"
                onClick={() => answerDeckOffer(false)}
                className="inline-flex min-h-6 items-center text-xs font-bold text-ink-faint hover:text-ink-muted"
              >
                {t("components.setup.deck.notNow")}
              </button>
            </Card>
          )}
          <LeavingLives />
          <ReadinessTiles onOpen={setPanel} testing={testing} />
          <StreamInfoCard />
          <Destinations
            onFix={() => setPanel("platforms")}
            onAdd={() => onNavigate?.("platforms")}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {live && signalLost && (
            <AlertCard
              tone="bad"
              title={t("golive.signalLost.title")}
              body={t("golive.signalLost.body")}
            >
              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowObs(true)}
              >
                <Zap className="size-4" /> {t("golive.obs.fixForMe")}
              </Button>
              <Button
                variant="subtle"
                size="sm"
                onClick={runObs}
                loading={obs === "loading"}
                disabled={obs === "loading"}
              >
                {obs !== "loading" && <RefreshCw className="size-4" />}{" "}
                {t("golive.obs.check")}
              </Button>
            </AlertCard>
          )}
          {live && blackScreen && !signalLost && (
            <AlertCard
              tone="bad"
              title={t("golive.blackScreen.title")}
              body={t("golive.blackScreen.body")}
            >
              <Button
                size="sm"
                onClick={() =>
                  attention({ type: "dismiss", key: blackScreen.key })
                }
              >
                {t("golive.watch.dismiss")}
              </Button>
            </AlertCard>
          )}
          {live && frozenShown && !signalLost && (
            <AlertCard
              tone="bad"
              title={t("golive.frozen.title")}
              body={t("golive.frozen.body")}
            >
              <Button
                variant="subtle"
                size="sm"
                onClick={() =>
                  attention({ type: "dismiss", key: frozenShown.key })
                }
              >
                {t("golive.watch.dismiss")}
              </Button>
            </AlertCard>
          )}
          {live && silentShown && !signalLost && (
            <AlertCard
              tone="bad"
              title={t("golive.silent.title")}
              body={t("golive.silent.body")}
            >
              <Button
                variant="subtle"
                size="sm"
                onClick={() =>
                  attention({ type: "dismiss", key: silentShown.key })
                }
              >
                {t("golive.watch.dismiss")}
              </Button>
            </AlertCard>
          )}
          {starting && !ingestLive && rescue && (
            <AlertCard
              tone="warn"
              title={t("golive.rescue.title")}
              body={
                <>
                  {rich(t, "golive.rescue.body", {
                    botao: (
                      <strong className="text-ink">
                        {t("golive.obs.startStreamingButton")}
                      </strong>
                    ),
                  })}{" "}
                  {rescueHint}
                </>
              }
            >
              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowObs(true)}
              >
                <Zap className="size-4" /> {t("golive.obs.fixForMe")}
              </Button>
              <Button
                variant="subtle"
                size="sm"
                onClick={runObs}
                loading={obs === "loading"}
              >
                {obs !== "loading" && <RefreshCw className="size-4" />}{" "}
                {t("golive.obs.check")}
              </Button>
            </AlertCard>
          )}
          <LiveCockpit targets={liveTargets} onNavigate={onNavigate} />
          <StreamInfoCard />
        </div>
      )}

      <ActionBar
        updating={updating}
        startBusy={startBusy}
        preflightWarn={preflightWarn}
        onStart={onStart}
        onStartWithoutPending={startWithoutPending}
        onRehearse={() => {
          // A result from first-run setup must not greet a new rehearsal.
          clearRehearsal();
          setShowRehearsal(true);
        }}
        onFix={(p) => setPanel(p)}
        onSetupObs={() => {
          setPreflightWarn(false);
          setShowObs(true);
        }}
        onSkipPreflight={skipPreflightThisRun}
        onDismissPreflight={() => setPreflightWarn(false)}
        onStop={onStop}
        onCancel={onCancel}
      />

      <ReadinessDrawer
        panel={panel}
        onClose={() => setPanel(null)}
        onNavigate={onNavigate}
        onSetupObs={() => setShowObs(true)}
        onRecheckObs={runObs}
        onGuide={() => setShowGuide(true)}
        onTest={() => void onTest()}
        testing={testing}
      />
      {showObs && (
        <ObsWizard
          onClose={() => {
            setShowObs(false);
            void runObs();
          }}
        />
      )}
      {showGuide && <ObsQualityGuide onClose={() => setShowGuide(false)} />}
      {showDeck && (
        <Modal
          title={t("components.setup.deck.title")}
          onClose={() => setShowDeck(false)}
          className="max-w-3xl rounded-xl bg-bg pop"
          initialFocusRef={deckTitleRef}
        >
          <div className="p-6">
            <DeckStep titleRef={deckTitleRef} />
            <div className="mt-5 flex justify-end">
              <Button variant="primary" onClick={() => setShowDeck(false)}>
                {t("encoding.close")}
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {showRehearsal && (
        <Modal
          title={t("golive.rehearsal.title")}
          onClose={closeRehearsal}
          className="max-w-2xl rounded-xl bg-bg pop"
          lockOutside
        >
          <div className="sticky top-0 z-10 flex items-center justify-between bg-brass px-5 py-4 text-brass-ink">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-lg bg-brass-ink text-brass">
                <Clapperboard className="size-5" strokeWidth={2.3} />
              </div>
              <div>
                <h2 className="text-xl">{t("golive.rehearsal.title")}</h2>
                <p className="text-xs font-semibold opacity-80">
                  {t("golive.rehearsal.hint")}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeRehearsal}
              className="grid size-8 place-items-center text-brass-ink/70 hover:text-brass-ink"
              aria-label={t("encoding.close")}
            >
              <X className="size-5" />
            </button>
          </div>
          <div className="p-5">
            <RehearsalPanel
              onGoLive={() => {
                closeRehearsal();
                onStart();
              }}
              onFixObs={() => {
                closeRehearsal();
                setShowObs(true);
              }}
            />
          </div>
        </Modal>
      )}
    </div>
  );
}

function AlertCard({
  tone,
  title,
  body,
  children,
}: {
  tone: "bad" | "warn";
  title: string;
  body: ReactNode;
  children?: ReactNode;
}) {
  return (
    <m.div
      role="alert"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "rounded-lg border-2 p-5",
        tone === "bad"
          ? "border-bad/40 bg-bad/10"
          : "border-warn/40 bg-warn/10",
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className={cn(
            "mt-0.5 size-5 shrink-0",
            tone === "bad" ? "text-bad" : "text-warn",
          )}
        />
        <div className="min-w-0 flex-1">
          <div
            className={cn(
              "font-display font-bold",
              tone === "bad" ? "text-bad" : "text-warn",
            )}
          >
            {title}
          </div>
          <div className="text-sm text-ink-muted">{body}</div>
        </div>
      </div>
      {children && (
        <div className="mt-3 flex flex-wrap items-center gap-2">{children}</div>
      )}
    </m.div>
  );
}

/** Where the stream goes: one actionable card per destination with format, status, and inline toggle. */
function Destinations({
  onFix,
  onAdd,
}: {
  onFix: () => void;
  onAdd: () => void;
}) {
  const t = useT();
  const config = useStore((s) => s.config!);
  const toggleTarget = useStore((s) => s.toggleTarget);
  const targets = config.targets;
  const activeProfile =
    config.profiles.length > 1
      ? config.profiles.find((p) => p.id === config.activeProfileId)
      : null;
  const r = useReadiness();
  const ctx = useReadinessContext();
  const autoYoutube = youtubeAutoTargetId(targets, ctx);
  return (
    <Card className="py-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg">{t("golive.destinations.title")}</h3>
          {activeProfile && (
            <span className="rounded-sm border border-border-soft bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-ink-muted">
              {t("golive.destinations.profile", {
                name: activeProfile.name || t("platforms.profile.untitled"),
              })}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onFix}
          className="flex min-h-6 items-center gap-0.5 text-xs font-bold text-brass hover:underline"
        >
          {t("golive.destinations.manage")}{" "}
          <ChevronRight className="size-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {targets.map((target, i) => {
          const pending = r.pending.some((p) => p.target.id === target.id);
          const name = target.name || platformName(target.platformId, t);
          const status = !target.enabled
            ? t("golive.destinations.off")
            : pending
              ? t("golive.destinations.pending")
              : target.id === autoYoutube && !target.hasKey
                ? t("golive.destinations.auto")
                : t("golive.destinations.ready");
          const preset =
            target.encoding.preset ?? PLATFORMS[target.platformId]?.recommended;
          const isPortrait = preset ? preset.height > preset.width : false;
          const isSplit =
            isPortrait && target.encoding.reframe?.layout === "split";
          const formatLabel = isSplit
            ? t("golive.destinations.format.split")
            : isPortrait
              ? t("golive.destinations.format.vertical")
              : t("golive.destinations.format.landscape");

          return (
            <m.div
              key={target.id}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.04 + i * 0.025, duration: 0.18 }}
              className={cn(
                "flex items-center gap-3 rounded-lg border border-l-4 bg-surface-2 px-3 py-2.5 transition-colors",
                !target.enabled
                  ? "border-border-soft border-l-border opacity-60"
                  : pending
                    ? "border-warn/45 border-l-warn bg-warn/8"
                    : "border-border-soft border-l-ok",
              )}
            >
              <PlatformGlyph id={target.platformId} size={30} />
              <div className="min-w-0 flex-1 leading-tight">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate font-display text-sm font-bold text-ink">
                    {name}
                  </span>
                  <span
                    className={cn(
                      "rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase",
                      isPortrait
                        ? "bg-brass text-brass-ink"
                        : "bg-surface-3 text-ink-muted",
                    )}
                  >
                    {formatLabel}
                  </span>
                </div>
                <span
                  className={cn(
                    "mt-0.5 flex items-center gap-1 text-xs",
                    pending && target.enabled
                      ? "font-semibold text-warn"
                      : target.enabled
                        ? "font-medium text-ok"
                        : "text-ink-faint",
                  )}
                >
                  {target.enabled && !pending && (
                    <Check className="size-3" strokeWidth={3} />
                  )}
                  {status}
                </span>
              </div>
              {target.enabled && pending && (
                <Button size="sm" variant="primary" onClick={onFix}>
                  {t("golive.destinations.fix")}
                </Button>
              )}
              <Toggle
                checked={target.enabled}
                onChange={() => toggleTarget(target.id)}
                label={t("golive.destinations.toggleAria", { name })}
              />
            </m.div>
          );
        })}
        <button
          type="button"
          onClick={onAdd}
          className={cn(
            "flex min-h-[3.25rem] items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border px-3 py-2 text-sm font-semibold text-ink-muted transition-colors hover:border-brass hover:text-ink",
            targets.length % 2 === 0 && "sm:col-span-2",
          )}
        >
          <Plus className="size-4" /> {t("golive.destinations.add")}
        </button>
      </div>
    </Card>
  );
}

function ActionBar({
  updating,
  startBusy,
  preflightWarn,
  onStart,
  onStartWithoutPending,
  onRehearse,
  onFix,
  onSetupObs,
  onSkipPreflight,
  onDismissPreflight,
  onStop,
  onCancel,
}: {
  updating: boolean;
  startBusy: boolean;
  preflightWarn: boolean;
  onStart: () => void;
  onStartWithoutPending: () => void;
  onRehearse: () => void;
  onFix: (panel: ReadinessPanel) => void;
  onSetupObs: () => void;
  onSkipPreflight: () => void;
  onDismissPreflight: () => void;
  onStop: () => Promise<void>;
  onCancel: () => Promise<void>;
}) {
  const t = useT();
  const state = useStore((s) => s.snapshot.state);
  const ingestLive = useStore((s) => s.snapshot.ingestLive ?? false);
  const autoStartObs = useStore((s) => s.config!.settings.autoStartObs);
  const live = state === "live";
  const starting = state === "starting";

  return (
    <div className="sticky -bottom-8 z-10 mt-6 bg-bg pb-6 pt-3">
      <AnimatePresence>
        {preflightWarn && !live && !starting && (
          <m.div
            initial={{ opacity: 0, y: 8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: 8, height: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="mb-2 rounded-lg border-2 border-warn/40 bg-warn/10 p-3">
              <div className="flex items-center gap-2 text-sm font-bold text-warn">
                <AlertTriangle className="size-4 shrink-0" />{" "}
                {t("golive.preflight.title")}
              </div>
              <p className="mt-0.5 text-xs text-ink-muted">
                {t("golive.preflight.body")}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button variant="primary" size="sm" onClick={onSetupObs}>
                  <Zap className="size-4" /> {t("golive.obs.fixForMe")}
                </Button>
                <Button variant="subtle" size="sm" onClick={onSkipPreflight}>
                  {t("golive.preflight.goAnyway")}
                </Button>
                <Button variant="ghost" size="sm" onClick={onDismissPreflight}>
                  {t("golive.cancel")}
                </Button>
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>
      <div
        className={cn(
          "flex min-h-[4.5rem] items-center gap-4 rounded-lg border-2 p-3 pl-4 pop transition-colors duration-300",
          live ? "border-live/50 bg-surface" : "border-border bg-surface",
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={live ? "live" : starting ? "starting" : "idle"}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2"
          >
            {live ? (
              <LiveControls onStop={onStop} />
            ) : starting ? (
              <>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Loader2 className="size-5 shrink-0 animate-spin text-brass" />
                  <div className="min-w-0">
                    <div className="font-display text-base font-extrabold">
                      {t(
                        ingestLive
                          ? "golive.starting.connectingTargets"
                          : "golive.starting.waiting",
                      )}
                    </div>
                    {!ingestLive && (
                      <p className="text-xs text-ink-muted">
                        {rich(
                          t,
                          autoStartObs
                            ? "golive.starting.autoObs"
                            : "golive.starting.manualObs",
                          {
                            botao: (
                              <strong className="text-ink">
                                {t("golive.obs.startStreamingButton")}
                              </strong>
                            ),
                          },
                        )}
                      </p>
                    )}
                  </div>
                </div>
                <Button variant="outline" onClick={() => void onCancel()}>
                  {t("golive.cancel")}
                </Button>
              </>
            ) : (
              <IdleControls
                updating={updating}
                startBusy={startBusy}
                onStart={onStart}
                onStartWithoutPending={onStartWithoutPending}
                onRehearse={onRehearse}
                onFix={onFix}
                onSetupObs={onSetupObs}
              />
            )}
          </m.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function StatusLine({
  tone,
  title,
  detail,
  action,
}: {
  tone: "ok" | "warn" | "bad";
  title: string;
  detail?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-md",
          tone === "ok"
            ? "bg-ok/15 text-ok"
            : tone === "warn"
              ? "bg-warn/15 text-warn"
              : "bg-bad/15 text-bad",
        )}
      >
        {tone === "ok" ? (
          <Check className="size-4" strokeWidth={2.8} />
        ) : (
          <AlertTriangle className="size-4" />
        )}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 font-display text-base font-extrabold leading-tight">
          {title}
          {action}
        </div>
        {detail && <p className="truncate text-xs text-ink-muted">{detail}</p>}
      </div>
    </div>
  );
}

function IdleControls({
  updating,
  startBusy,
  onStart,
  onStartWithoutPending,
  onRehearse,
  onFix,
  onSetupObs,
}: {
  updating: boolean;
  startBusy: boolean;
  onStart: () => void;
  onStartWithoutPending: () => void;
  onRehearse: () => void;
  onFix: (panel: ReadinessPanel) => void;
  onSetupObs: () => void;
}) {
  const { t, tp, fmt } = useI18n();
  const config = useStore((s) => s.config!);
  const obs = useStore((s) => s.obs);
  const uploadMbps = useStore((s) => s.uploadMbps);
  const r = useReadiness();
  const encoder = useEncoder();
  const shortcut = config.settings.liveShortcut
    ? shortcutLabel(config.settings.liveShortcut)
    : null;
  const pendingNames = joinNames(
    r.pending.map((p) => p.target.name || platformName(p.target.platformId, t)),
    t,
  );
  const fixLink = (
    <button
      type="button"
      onClick={() => onFix("platforms")}
      className="inline-flex min-h-6 items-center text-sm font-bold text-brass hover:underline"
    >
      {t("golive.bar.fix")}
    </button>
  );

  let status: ReactNode;
  let canGo = false;
  let partial = false;
  if (updating) {
    status = <StatusLine tone="warn" title={t("golive.block.updating")} />;
  } else if (r.enabled.length === 0) {
    status = (
      <StatusLine
        tone="bad"
        title={t("golive.bar.noPlatform")}
        detail={t("golive.bar.noPlatform.detail")}
        action={fixLink}
      />
    );
  } else if (r.ready.length === 0) {
    status = (
      <StatusLine
        tone="warn"
        title={t("golive.bar.pending", { names: pendingNames })}
        detail={t("golive.bar.pending.detail")}
        action={fixLink}
      />
    );
  } else if (r.pending.length > 0) {
    canGo = true;
    partial = true;
    status = (
      <StatusLine
        tone="warn"
        title={t("golive.bar.pending", { names: pendingNames })}
        detail={t("golive.bar.partial.detail", { names: pendingNames })}
        action={fixLink}
      />
    );
  } else {
    canGo = true;
    const est = estimate(config);
    const fit = bandFit(est.uploadKbps, uploadMbps);
    const obsChecked = obs !== null && obs !== "loading";
    status =
      obsChecked &&
      !obsConfigured(obs, config.settings.obsManual, encoder.app) ? (
        <StatusLine
          tone="warn"
          title={t("golive.bar.obs")}
          detail={t("golive.bar.obs.detail")}
          action={
            <button
              type="button"
              onClick={onSetupObs}
              className="inline-flex min-h-6 items-center text-sm font-bold text-brass hover:underline"
            >
              {t("golive.obs.fixForMe")}
            </button>
          }
        />
      ) : (
        <StatusLine
          tone={fit === "bad" ? "warn" : "ok"}
          title={t(
            fit === "bad" ? "golive.bar.readyTight" : "golive.bar.ready",
          )}
          detail={[
            tp("golive.bar.readyCount", r.ready.length),
            t(modeTitleKey(config.mode)),
            uploadMbps != null &&
              t("golive.bar.readyUpload", {
                need: fmt.dec(est.uploadKbps / 1000, 1),
                have: fmt.num(uploadMbps),
              }),
          ]
            .filter(Boolean)
            .join(" · ")}
        />
      );
  }

  return (
    <>
      {status}
      <Button
        variant="outline"
        size="lg"
        className="shrink-0 px-4"
        disabled={startBusy || updating}
        onClick={onRehearse}
        title={t("golive.rehearsal.hint")}
      >
        <Clapperboard className="size-5" />
        {t("golive.rehearsal.cta")}
      </Button>
      <Button
        variant="tomato"
        size="lg"
        className="shrink-0"
        disabled={!canGo || startBusy}
        loading={startBusy}
        onClick={partial ? onStartWithoutPending : onStart}
        aria-label={
          partial
            ? t("golive.cta.aria.partial", { names: pendingNames })
            : t("golive.cta.aria")
        }
      >
        {!startBusy && <Radio className="size-6" strokeWidth={2.5} />}
        <span className="flex flex-col items-start leading-none">
          <span>{t("golive.cta")}</span>
          {partial ? (
            <span className="mt-1 font-sans text-[11px] font-bold opacity-80">
              {t("golive.cta.without", { names: pendingNames })}
            </span>
          ) : (
            shortcut && (
              <span className="mt-1 font-sans text-[11px] font-bold opacity-70">
                {shortcut}
              </span>
            )
          )}
        </span>
      </Button>
    </>
  );
}

function LiveControls({ onStop }: { onStop: () => Promise<void> }) {
  const { t, fmt, locale } = useI18n();
  const markShortcut = useStore((s) => s.config?.settings.markMomentShortcut);
  const viewers = useStore((s) => s.viewers);
  const onAirCount = useStore((s) => s.onAirCount);
  const total = useStore((s) => s.targetStates.length);
  const stopStep = useConfirm(3000, { minDelayMs: 400 });
  const onMark = () => saveMarker({ t, locale });
  const onStopClick = () => {
    // minDelayMs requires a pause between clicks, so an accidental double-click cannot stop the stream.
    if (stopStep.confirm()) void onStop();
  };
  return (
    <>
      <div className="flex shrink-0 items-center gap-4">
        <span className="flex items-center gap-2 text-sm font-semibold text-ink-muted xl:hidden">
          <span className="size-2 rounded-full bg-live" />
          {t("golive.bar.liveCount", { live: onAirCount, total })}
        </span>
        {showAudience(viewers) && (
          <span
            className="hidden items-center gap-1.5 sm:flex"
            title={audienceTooltip(viewers.items, { t, fmt })}
          >
            <Eye className="size-4 text-ink-faint" />
            <span className="font-display text-xl font-extrabold leading-none tabular-nums">
              {audienceTotal(viewers, fmt)}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
              {t("golive.viewers.label")}
            </span>
          </span>
        )}
      </div>
      <span className="flex-1" />
      <Button
        variant="subtle"
        onClick={() => void onMark()}
        title={
          markShortcut
            ? t("golive.marker.titleShortcut", {
                shortcut: shortcutLabel(markShortcut),
              })
            : t("golive.marker.title")
        }
      >
        <MapPin className="size-4" /> {t("golive.marker.button")}
      </Button>
      <BrbNowButton live size="md" />
      <Button
        variant="danger"
        onClick={onStopClick}
        className={cn(stopStep.armed && "bg-bad text-night hover:bg-bad")}
      >
        <Square className="size-4" />{" "}
        {stopStep.armed ? t("golive.stop.confirm") : t("golive.stop")}
      </Button>
    </>
  );
}
