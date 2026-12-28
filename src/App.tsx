import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { MotionConfig, m } from "framer-motion";
import { FileText, RefreshCw } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "./lib/store";
import { bindQuestionSession } from "./screens/chat/questionSession";
import { api, IS_TAURI, START_CANCELLED } from "./lib/api";
import { MESA_ENABLED } from "./lib/flags";
import { toast, useToasts } from "./lib/toast";
import { brbSlateGeneration, renderBrbSlate } from "./lib/brbSlate";
import { forgetLeftSecrets } from "./lib/removal";
import { pauseLook } from "./lib/channelLook";
import { saveMarker } from "./lib/saveMarker";
import { LiveNotice } from "./components/LiveNotice";
import { switchPause } from "./components/pauseSession";
import { OpenGameNotice, OpenGameWatch } from "./components/OpenGame";
import { bindAttention } from "./lib/liveAttention";
import { bindLiveInfo } from "./lib/liveInfo";
import { answerDeck } from "./lib/deckRequests";
import { isRunning } from "./lib/liveTargets";
import { liveToggle, STOP_CONFIRM_MS, type StopArmed } from "./lib/liveToggle";
import { bindOnScreen } from "./lib/onScreen";
import { altWrites, bindKeyTips, useKeyTips } from "./lib/keyTips";
import { runWhenIdle } from "./lib/idle";
import { bindTextSize } from "./lib/textSize";
import { useAnnounceEnd } from "./lib/useAnnounceEnd";
import { useGameChat } from "./lib/useGameChat";
import { useCompactWindow } from "./lib/useMediaQuery";
import { cn, errMsg } from "./lib/utils";
import { applyTheme } from "./lib/theme";
import { useI18n, useT } from "./lib/i18n";
import {
  addStep,
  capture,
  captureException,
  flushTelemetry,
  setTelemetryLocale,
} from "./lib/telemetry";
import { NAV_ORDER, Sidebar, type Screen } from "./components/Sidebar";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Button } from "./components/ui";

// The sidebar's visual order defines the Alt+N shortcuts.
const SCREENS: Screen[] = NAV_ORDER;
import { TitleBar } from "./components/TitleBar";
import { UpdateBanner } from "./components/UpdateBanner";
import { LiveBar } from "./components/LiveBar";
import {
  desktopShortcutLabels,
  desktopShortcutsEnabled,
  holdShortcuts,
  navigationShortcutIndex,
  shortcutErrorKey,
  shortcuts,
} from "./lib/shortcuts";
import { Toaster } from "./components/Toaster";
import { Onboarding } from "./components/Onboarding";
import { TelemetryConsentNotice } from "./components/TelemetryConsent";
import { DeckPairPrompt } from "./components/DeckPairPrompt";
import { Mascot, SoundWaves } from "./components/decor";
const loadPlatformsScreen = () =>
  import("./screens/PlatformsScreen").then((m) => ({
    default: m.PlatformsScreen,
  }));
const PlatformsScreen = lazy(loadPlatformsScreen);
const loadEncodingScreen = () =>
  import("./screens/EncodingScreen").then((m) => ({
    default: m.EncodingScreen,
  }));
const EncodingScreen = lazy(loadEncodingScreen);
const loadOverlaysScreen = () =>
  import("./screens/OverlaysScreen").then((m) => ({
    default: m.OverlaysScreen,
  }));
const OverlaysScreen = lazy(loadOverlaysScreen);
const loadGoLiveScreen = () =>
  import("./screens/GoLiveScreen").then((m) => ({ default: m.GoLiveScreen }));
const GoLiveScreen = lazy(loadGoLiveScreen);
const loadChatScreen = () =>
  import("./screens/ChatScreen").then((m) => ({ default: m.ChatScreen }));
const ChatScreen = lazy(loadChatScreen);
const loadMesaScreen = () =>
  import("./screens/MesaScreen").then((m) => ({ default: m.MesaScreen }));
const MesaScreen = lazy(loadMesaScreen);
const loadReportsScreen = () =>
  import("./screens/ReportsScreen").then((m) => ({ default: m.ReportsScreen }));
const ReportsScreen = lazy(loadReportsScreen);
const loadAboutScreen = () =>
  import("./screens/AboutScreen").then((m) => ({ default: m.AboutScreen }));
const AboutScreen = lazy(loadAboutScreen);
const loadSettingsScreen = () =>
  import("./screens/SettingsScreen").then((m) => ({
    default: m.SettingsScreen,
  }));
const SettingsScreen = lazy(loadSettingsScreen);
const ShortcutsBox = lazy(() =>
  import("./screens/settings/ShortcutsBox").then((m) => ({
    default: m.ShortcutsBox,
  })),
);

const SCREEN_PRELOADERS: Partial<Record<Screen, () => Promise<unknown>>> = {
  platforms: loadPlatformsScreen,
  overlays: loadOverlaysScreen,
  encoding: loadEncodingScreen,
  golive: loadGoLiveScreen,
  chat: loadChatScreen,
  mesa: loadMesaScreen,
  reports: loadReportsScreen,
  settings: loadSettingsScreen,
  about: loadAboutScreen,
};

const dialogOpen = () => document.querySelector('[role="dialog"]') !== null;

/** These lay themselves out to the window's height and bring their own bottom edge. */
const FILLS_WINDOW: ReadonlySet<Screen> = new Set<Screen>([
  "golive",
  "chat",
  "overlays",
]);

export function initialScreen(): Screen {
  try {
    const stored = localStorage.getItem("corneta.screen") as Screen | null;
    return stored && SCREENS.includes(stored) ? stored : "golive";
  } catch {
    return "golive";
  }
}
export function preloadScreen(screen: Screen) {
  void SCREEN_PRELOADERS[screen]?.();
}

function ScreenLoading() {
  const t = useT();
  return (
    <div className="mx-auto max-w-3xl py-8" role="status" aria-live="polite">
      <div className="mb-5 flex items-center gap-3 text-sm font-bold text-ink-muted">
        <span className="size-2 animate-pulse rounded-full bg-brass" />
        {t("components.app.loading.screen")}
      </div>
      <div className="space-y-3" aria-hidden>
        <div className="h-8 w-2/5 animate-pulse rounded-sm bg-surface-3" />
        <div className="h-24 animate-pulse rounded-md bg-surface-2" />
        <div className="h-16 animate-pulse rounded-md bg-surface-2" />
      </div>
    </div>
  );
}

export default function App() {
  useEffect(() => {
    if (!IS_TAURI) return;
    const sub = import("@tauri-apps/api/event")
      .then(({ listen }) =>
        listen<{ message: string; stack: string }>(
          "chat://render-error",
          ({ payload }) => {
            captureException(new Error(payload.message), {
              handled: false,
              severity: "error",
              error_code: "chat_render_failed",
              stage: "chat_render",
              screen_id: "chat_popout",
              component_stack: payload.stack,
            });
          },
        ),
      )
      .catch(() => undefined);
    return () => {
      void sub.then((off) => off?.());
    };
  }, []);

  const { t, tp, locale } = useI18n();
  const loaded = useStore((s) => s.loaded);
  const bootError = useStore((s) => s.bootError);
  const load = useStore((s) => s.load);
  const bindEngine = useStore((s) => s.bindEngine);
  const bindConfigSync = useStore((s) => s.bindConfigSync);
  const bindChat = useStore((s) => s.bindChat);
  const bindChatRunning = useStore((s) => s.bindChatRunning);
  const bindAlerts = useStore((s) => s.bindAlerts);
  const bindViewers = useStore((s) => s.bindViewers);
  const bindAlertStatus = useStore((s) => s.bindAlertStatus);
  const bindChatAuth = useStore((s) => s.bindChatAuth);
  const bindAuthFlow = useStore((s) => s.bindAuthFlow);
  const setupOauth = useStore((s) => s.setupOauth);
  const liveState = useStore((s) => s.snapshot.state);
  const onAir = liveState === "live" || liveState === "starting";
  const ingestLive = useStore((s) => s.snapshot.ingestLive ?? false);
  const down = useStore((s) => s.downCount);
  const theme = useStore((s) => s.config?.settings.theme ?? "dark");
  const brbSlateKind = useStore((s) => s.config?.settings.brbSlateKind);
  const appStarted = useRef(false);
  const [help, setHelp] = useState(false);
  const showShortcuts = useCallback(() => setHelp(true), []);
  const setupOpen = useStore((s) => s.setupOpen);
  const compact = useCompactWindow();

  useEffect(() => {
    setTelemetryLocale(locale);
  }, [locale]);

  useEffect(() => {
    if (!loaded || appStarted.current) return;
    appStarted.current = true;
    addStep("app_ready");
    void forgetLeftSecrets();
  }, [loaded]);

  const liveLabel =
    liveState === "live"
      ? down > 0
        ? tp("components.app.live.aria.live.down", down)
        : t("components.app.live.aria.live")
      : liveState === "starting"
        ? t(
            ingestLive
              ? "components.app.live.aria.connectingTargets"
              : "components.app.live.aria.starting",
          )
        : liveState === "error"
          ? t("components.app.live.aria.error")
          : t("components.app.live.aria.stopped");
  const [screen, setScreen] = useState<Screen>(initialScreen);
  const navigate = useCallback((s: Screen) => {
    preloadScreen(s);
    setScreen(s);
    try {
      localStorage.setItem("corneta.screen", s);
    } catch {
      /* Storage may be unavailable; navigation remains usable. */
    }
  }, []);

  useEffect(() => preloadScreen(screen), [screen]);
  useAnnounceEnd(screen === "golive");

  useEffect(() => {
    if (!loaded) return;
    capture("screen_viewed", { screen_id: screen });
    addStep("screen_opened", { screen_id: screen });
  }, [loaded, screen]);

  useEffect(() => {
    const onClose = () => {
      void flushTelemetry(150);
    };
    window.addEventListener("beforeunload", onClose);
    return () => window.removeEventListener("beforeunload", onClose);
  }, []);

  const translation = useRef({ t, locale });
  useEffect(() => {
    translation.current = { t, locale };
  }, [t, locale]);
  useEffect(() => {
    const t: typeof translation.current.t = (key, vars) =>
      translation.current.t(key, vars);
    void load(t);
    void setupOauth();
    const unbind = bindEngine(t);
    const unbindConfigSync = bindConfigSync();
    const unbindChat = bindChat();
    const unbindAttention = bindAttention(false);
    const unbindLiveInfo = bindLiveInfo();
    const unbindOnScreen = bindOnScreen(t);
    const unbindQuestions = IS_TAURI ? bindQuestionSession("main") : undefined;
    const unbindChatRunning = bindChatRunning();
    const unbindAlerts = bindAlerts();
    const unbindViewers = bindViewers();
    const unbindAlertStatus = bindAlertStatus();
    const unbindChatAuth = bindChatAuth();
    const unbindAuthFlow = bindAuthFlow(t);
    const unbindDeck = api.subscribeDeck({
      request: (request) => void answerDeck(request, t),
    });
    const unbindShortcut = api.subscribeShortcut((action) => {
      const s = useStore.getState();
      if (action === "toggleLive") {
        const now = Date.now();
        const next = liveToggle(s, stopArmed.current, now);
        if (next === "arm") {
          stopArmed.current = { live: s.lastOperationId, at: now };
          stopNotice.current = toast.info(
            t("golive.toast.stopArmed"),
            STOP_CONFIRM_MS,
          );
        } else if (next) {
          (next === "stop" ? s.stop() : s.start()).catch((error: unknown) => {
            const msg = errMsg(error);
            // Cancellation uses a stable backend code, independent of the active locale.
            if (msg.includes(START_CANCELLED)) return;
            toast.error(
              next === "stop"
                ? msg
                : t("golive.toast.startFailed", { erro: msg }),
            );
          });
        }
        return;
      }
      // Moment and BRB keys act only on a running live, like their buttons.
      if (s.snapshot.state !== "live") return;
      if (action === "markMoment") {
        void saveMarker(translation.current);
        return;
      }
      void switchPause(t);
    });
    return () => {
      unbind();
      unbindConfigSync();
      unbindQuestions?.();
      unbindAttention();
      unbindLiveInfo();
      unbindOnScreen();
      unbindChat();
      unbindChatRunning();
      unbindAlerts();
      unbindViewers();
      unbindAlertStatus();
      unbindChatAuth();
      unbindAuthFlow();
      unbindShortcut();
      unbindDeck();
    };
  }, [
    load,
    setupOauth,
    bindEngine,
    bindConfigSync,
    bindChat,
    bindChatRunning,
    bindAlerts,
    bindViewers,
    bindAlertStatus,
    bindChatAuth,
    bindAuthFlow,
  ]);

  const firstTheme = useRef(true);
  useEffect(() => {
    applyTheme(theme, !firstTheme.current);
    firstTheme.current = false;
  }, [theme]);

  const pause = useStore(
    useShallow((s) =>
      s.config ? pauseLook(s.config.settings, s.chatLogin) : undefined,
    ),
  );
  // Generate a slate only after config loads and only in auto mode; never overwrite custom media.
  // Locale and look changes must regenerate the on-air image, not just interface labels.
  useEffect(() => {
    if (!IS_TAURI || !loaded || pause === undefined) return;
    const generation = brbSlateGeneration(locale, pause);
    if (brbSlateKind && brbSlateKind !== "auto") return;
    let cancelled = false;
    let cancelIdle = () => {};
    void api
      .brbSlateNeedsRefresh(generation)
      .then((needsRefresh) => {
        if (!needsRefresh || cancelled) return;
        cancelIdle = runWhenIdle(() => {
          if (cancelled) return;
          void renderBrbSlate(t, pause).then((slate) => {
            if (slate && !cancelled)
              void api
                .saveBrbSlate(slate, generation)
                .catch((error) =>
                  console.warn("Could not update the default slate", error),
                );
          });
        });
      })
      .catch((error) =>
        console.warn("Could not check the default slate", error),
      );
    return () => {
      cancelled = true;
      cancelIdle();
    };
  }, [loaded, brbSlateKind, locale, pause, t]);

  // Reset the shared scroll container on navigation.
  const scrollRef = useRef<HTMLDivElement>(null);
  // Move focus to the new screen so keyboard and screen-reader navigation follows the route.
  const screenRef = useRef<HTMLDivElement>(null);
  const screenChanged = useRef(false);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    // Do not steal initial focus from onboarding.
    if (!screenChanged.current) {
      screenChanged.current = true;
      return;
    }
    screenRef.current?.focus({ preventScroll: true });
  }, [screen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || setupOpen || dialogOpen()) return;
      const index = navigationShortcutIndex(e);
      if (index >= 0 && index < SCREENS.length && !altWrites(e.code)) {
        e.preventDefault();
        navigate(SCREENS[index]!);
        return;
      }
      const el = document.activeElement as HTMLElement | null;
      if (
        el &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.isContentEditable)
      )
        return;
      if (e.key === "?" && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        setHelp(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, setupOpen]);

  useEffect(
    () => bindKeyTips(() => !setupOpen && !dialogOpen() && !altWrites()),
    [setupOpen],
  );
  useEffect(() => {
    void api
      .usesDesktopShortcuts()
      .then((byDesktop) => useKeyTips.setState({ byDesktop }))
      .catch(() => undefined);
  }, []);

  useEffect(
    () =>
      bindTextSize(() =>
        toast.info(translation.current.t("settings.textSize.noRoom")),
      ),
    [],
  );

  // Recorder notices belong in the shell because users may be on any screen when recording fails.
  useEffect(() => {
    return api.subscribeRecorder(({ kind, detail }) => {
      switch (kind) {
        case "diskFull":
          toast.error(t("recorder.toast.diskFull"));
          break;
        case "noDir":
          toast.error(t("recorder.toast.noDir"));
          break;
        case "resumed":
          toast.info(t("recorder.toast.resumed"));
          break;
        case "waitingSource":
          toast.info(t("recorder.toast.waitingSource"));
          break;
        case "gaveUp":
          toast.errorAction(
            t("recorder.toast.gaveUp"),
            t("recorder.toast.retry"),
            () => {
              api
                .recordRetry()
                .then(() => toast.success(t("recorder.toast.retrying")))
                .catch((e: unknown) => toast.error(String(e)));
            },
          );
          break;
        case "estimatedAnchor":
          toast.info(t("recorder.toast.estimatedAnchor"));
          break;
        case "failed":
          toast.error(t("recorder.toast.failed", { error: detail ?? "" }));
          break;
        default:
      }
    });
  }, [t]);

  const requestChatConfig = useStore((s) => s.requestChatConfig);
  const navRequest = useStore((s) => s.navRequest);
  const requestNavigate = useStore((s) => s.requestNavigate);
  useEffect(() => {
    if (navRequest && SCREENS.includes(navRequest as Screen)) {
      navigate(navRequest as Screen);
      requestNavigate(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navRequest]);

  const gameChat = useGameChat().available;
  const shortcutBootDone = useRef(false);
  const stopArmed = useRef<StopArmed | null>(null);
  const stopNotice = useRef<string | null>(null);
  const ending = useStore(
    (s) => s.stopping || !(s.entering || isRunning(s.snapshot)),
  );
  // It asks how a live should end, so it does not outlast one.
  useEffect(() => {
    if (ending && stopNotice.current)
      useToasts.getState().dismiss(stopNotice.current);
  }, [ending]);
  useEffect(() => {
    if (!IS_TAURI || !loaded || shortcutBootDone.current) return;
    shortcutBootDone.current = true;
    const saved = useStore.getState().config?.settings;
    void api
      .usesDesktopShortcuts()
      .then(async (desktop) => {
        if (desktop) {
          if (desktopShortcutsEnabled()) {
            await api.manageDesktopShortcuts(
              "restore",
              desktopShortcutLabels(t),
            );
          }
          return;
        }
        if (!saved) return;
        const { available } = await api.gameChat();
        const refused = await holdShortcuts(
          saved,
          shortcuts(available),
          (shortcut, action) => api.registerShortcut(shortcut, action),
        );
        for (const { key, error, chosen } of refused) {
          if (chosen) toast.error(t(shortcutErrorKey(error)));
          // Another program has it and nobody here asked for it, so there is nothing to report.
          else useStore.getState().setSettings({ [key]: "" });
        }
      })
      .catch((error: unknown) => toast.error(t(shortcutErrorKey(error))));
  }, [loaded, t]);

  return (
    <MotionConfig reducedMotion="user">
      {help && loaded && (
        <Suspense fallback={null}>
          <ShortcutsBox gameChat={gameChat} onClose={() => setHelp(false)} />
        </Suspense>
      )}
      <div className="flex h-full flex-col overflow-hidden border border-border-soft">
        {/* The first setup leaves the title bar in sight, so the window must still move and close. */}
        <TitleBar />

        <div className="contents" inert={setupOpen}>
          <div className="sr-only" role="status" aria-live="polite">
            {liveLabel}
          </div>

          <UpdateBanner />

          {/* The Live screen shows the same status in its own bar. */}
          {screen !== "golive" && <LiveNotice />}
          {screen !== "golive" && <OpenGameNotice className="rounded-none" />}
          {screen !== "golive" && <LiveBar onOpen={() => navigate("golive")} />}
        </div>

        {!loaded ? (
          <div className="grid flex-1 place-items-center" role="status">
            <div className="flex flex-col items-center gap-4">
              <div
                className={
                  bootError
                    ? "brand-tile grid size-16 place-items-center rounded-lg bg-brass text-brass-ink"
                    : "brand-tile grid size-16 animate-shout place-items-center rounded-lg bg-brass text-brass-ink"
                }
              >
                <Mascot className="size-9" />
              </div>
              {bootError ? (
                <>
                  <p
                    role="alert"
                    className="max-w-sm text-center font-display text-sm font-bold text-ink"
                  >
                    {t("components.app.loading.error")}
                  </p>
                  <p
                    className="max-w-sm text-center text-xs text-ink-muted"
                    data-selectable
                  >
                    {bootError}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => void load(t)}
                    >
                      <RefreshCw className="size-4" /> {t("golive.error.retry")}
                    </Button>
                    <Button
                      variant="subtle"
                      size="sm"
                      onClick={() => void api.openLogsDir()}
                    >
                      <FileText className="size-4" /> {t("golive.error.logs")}
                    </Button>
                  </div>
                </>
              ) : (
                <span className="font-display text-sm font-bold text-ink-muted">
                  {t("components.app.loading.boot")}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1" inert={setupOpen}>
            <Sidebar
              slim={compact}
              screen={screen}
              onNavigate={navigate}
              onPreload={preloadScreen}
              onShortcuts={showShortcuts}
            />

            <main className="@container relative min-w-0 flex-1 overflow-hidden">
              <SoundWaves className="pointer-events-none absolute -bottom-20 -right-16 size-80 text-brass/[0.05]" />

              <div
                ref={scrollRef}
                id="screen-scroll"
                className={cn(
                  "h-full overflow-y-auto [scrollbar-gutter:stable]",
                  compact ? "px-4 pt-4" : "px-8 pt-7",
                  !FILLS_WINDOW.has(screen) && (compact ? "pb-4" : "pb-6"),
                )}
              >
                <m.div
                  key={screen}
                  ref={screenRef}
                  tabIndex={-1}
                  className={FILLS_WINDOW.has(screen) ? "h-full" : undefined}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.11, ease: "easeOut" }}
                >
                  <ErrorBoundary screenId={screen}>
                    <Suspense fallback={<ScreenLoading />}>
                      {screen === "platforms" && <PlatformsScreen />}
                      {screen === "overlays" && <OverlaysScreen />}
                      {screen === "encoding" && <EncodingScreen />}
                      {screen === "golive" && <GoLiveScreen />}
                      {screen === "chat" && <ChatScreen />}
                      {screen === "mesa" && MESA_ENABLED && <MesaScreen />}
                      {screen === "reports" && <ReportsScreen />}
                      {screen === "about" && <AboutScreen />}
                      {screen === "settings" && <SettingsScreen />}
                    </Suspense>
                  </ErrorBoundary>
                </m.div>
              </div>
            </main>
          </div>
        )}

        <Toaster />
        <Suspense fallback={<ScreenLoading />}>
          <Onboarding
            onDone={(next) => {
              if (next === "chat") requestChatConfig("canais");
              navigate(next);
            }}
          />
        </Suspense>
        <TelemetryConsentNotice />
        {loaded && <DeckPairPrompt />}
        {loaded && (screen === "golive" || onAir) && <OpenGameWatch />}
      </div>
    </MotionConfig>
  );
}
