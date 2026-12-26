import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  AppWindow,
  Bell,
  Eye,
  Gamepad2,
  Headphones,
  Maximize2,
  Minimize2,
  Minus,
  Settings2,
  Trash2,
  Wifi,
  Search,
  MapPin,
  X,
} from "lucide-react";
import * as Tabs from "@radix-ui/react-tabs";
import { Pin } from "lucide-react";
import { DisconnectChat } from "./chat/DisconnectChat";
import { LiveNotice } from "../components/LiveNotice";
import { bindAttention, useAttention } from "../lib/liveAttention";
import { saveMarker } from "../lib/saveMarker";
import { GameChat } from "./chat/GameChat";
import { QuestionsPanel } from "./chat/QuestionsPanel";
import { bindQuestionSession, useQuestions } from "./chat/questionSession";
import type { AppSettings } from "../lib/types";
import { hydratePopout } from "../lib/store/chat";
import { useChatActions } from "./chat/useChatActions";
import { chatProvider, type ChatPlatform } from "../platforms";
import { useConfirm } from "../lib/useConfirm";
import { api, IS_TAURI } from "../lib/api";
import { audienceTooltip, audienceTotal, showAudience } from "../lib/audience";
import { useCanPinWindows } from "../lib/desktop";
import { GAME_CHAT_TITLE } from "../lib/gameChat";
import { useGameChat, useGameChatKeys } from "../lib/useGameChat";
import { useStore } from "../lib/store";
import { type Translate } from "../lib/chatSend";
import { useI18n } from "../lib/i18n";
import { shortcutLabel } from "../lib/shortcuts";
import { toast } from "../lib/toast";
import { cn, errMsg } from "../lib/utils";
import { Mascot } from "../components/decor";
import { ChatComposer } from "./chat/ChatComposer";
import { Button, Toggle } from "../components/ui";
import { Select } from "../components/Select";
import { Slider } from "../components/Slider";
import { type ChatView } from "../components/ChatFeed";
import { AudienceDetails } from "../components/AudienceDetails";
import {
  AlertCountLabel,
  LiveAlertsFeed,
  LiveChatFeed,
} from "./chat/LiveFeeds";

// Keep Tailwind classes literal so the compiler discovers both layouts.
const BOTH_DIR: Record<string, string> = {
  auto: "flex-col min-[820px]:flex-row",
  row: "flex-row",
  col: "flex-col",
};
const DIVIDER_CLS: Record<string, string> = {
  auto: "h-1.5 w-full cursor-row-resize min-[820px]:h-auto min-[820px]:w-1.5 min-[820px]:cursor-col-resize",
  row: "w-1.5 cursor-col-resize",
  col: "h-1.5 w-full cursor-row-resize",
};
const layoutOpts = (t: Translate) => [
  { value: "auto", label: t("chat.popout.bothLayout.auto") },
  { value: "row", label: t("chat.popout.bothLayout.row") },
  { value: "col", label: t("chat.popout.bothLayout.col") },
];

export function ChatPopout() {
  const { t, fmt, locale } = useI18n();
  const config = useStore((s) => s.config);
  const loaded = useStore((s) => s.loaded);
  const viewers = useStore((s) => s.viewers);
  const connected = useStore((s) => s.chatConnected);
  const connectChat = useStore((s) => s.connectChat);

  const clearChat = useStore((s) => s.clearChat);
  const clearAlerts = useStore((s) => s.clearAlerts);
  const setSettings = useStore((s) => s.setSettings);
  const load = useStore((s) => s.loadForPopout);
  const error = useStore((s) => s.bootError);
  const bindChat = useStore((s) => s.bindChat);
  const bindChatRunning = useStore((s) => s.bindChatRunning);
  const bindConfigSync = useStore((s) => s.bindConfigSync);
  const bindAlerts = useStore((s) => s.bindAlerts);
  const bindViewers = useStore((s) => s.bindViewers);
  const {
    connectLabel,
    modLevel,
    onModerate,
    canReply,
    startReply,
    mentionHandles,
    replyTo,
    setReplyTo,
    composerRef,
  } = useChatActions();
  const [compact, setCompact] = useState(false);
  const [pinned, setPinned] = useState(true);
  const canPin = useCanPinWindows();
  const [selected, setSelected] = useState<string>("");
  const platforms = useMemo(
    () => [
      ...new Set(
        config?.settings.chatSources
          ?.filter((s) => s.enabled)
          .map((s) => s.platform),
      ),
    ],
    [config?.settings.chatSources],
  );
  const platformFilter = useMemo(
    () =>
      platforms.some((p) => p === selected)
        ? (Object.fromEntries(
            platforms.map((p) => [p, p === selected]),
          ) as Record<ChatPlatform, boolean>)
        : null,
    [platforms, selected],
  );
  const bindChatAuth = useStore((s) => s.bindChatAuth);
  const bindAuthFlow = useStore((s) => s.bindAuthFlow);
  const savedTheme = useStore((s) => s.config?.settings.theme ?? "dark");
  const gameChat = useGameChat();
  const gameKeys = useGameChatKeys(gameChat.available, config?.settings);
  const overGame = gameChat.on;
  // Lines over a game sit on dark pills in every theme.
  const theme = overGame ? "dark" : savedTheme;
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-over-game", overGame);
  }, [overGame]);
  const [tab, setTab] = useState<AppSettings["chatPopoutTab"]>("both");
  const listening = useQuestions((s) => s.listening.enabled);
  const questions = tab === "questions";
  useEffect(() => (IS_TAURI ? bindQuestionSession("chat") : undefined), []);
  const [search, setSearch] = useState(false);
  const [showMark, setShowMark] = useState(true);
  const live = useAttention((s) => s.live);
  const canWrite = tab === "chat" || tab === "both";
  useEffect(() => (IS_TAURI ? bindAttention(true) : undefined), []);
  useEffect(() => {
    function openSearch(e: KeyboardEvent) {
      if (
        canWrite &&
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "f" &&
        !document.querySelector('[role="dialog"]')
      ) {
        e.preventDefault();
        setSearch(true);
      }
    }
    window.addEventListener("keydown", openSearch);
    return () => window.removeEventListener("keydown", openSearch);
  }, [canWrite]);
  const [showConfig, setShowConfig] = useState(false);
  const clearStep = useConfirm(3000, { resetKey: tab });
  const clearAlertsStep = useConfirm();
  const [maximized, setMaximized] = useState(false);

  const translation = useRef(t);
  useEffect(() => {
    translation.current = t;
  }, [t]);

  useEffect(() => {
    const translate: typeof translation.current = (key, vars) =>
      translation.current(key, vars);
    const unbindChat = bindChat();
    const unbindChatRunning = bindChatRunning();
    const unbindConfigSync = bindConfigSync();
    const unbindAlerts = bindAlerts();
    const unbindViewers = bindViewers();
    const unbindChatAuth = bindChatAuth();
    const unbindAuthFlow = bindAuthFlow(translate);
    void load(translate);
    const cancelHistory = hydratePopout();
    return () => {
      cancelHistory();
      unbindChat();
      unbindChatRunning();
      unbindConfigSync();
      unbindAlerts();
      unbindViewers();
      unbindChatAuth();
      unbindAuthFlow();
    };
  }, [
    load,
    bindChat,
    bindChatRunning,
    bindConfigSync,
    bindAlerts,
    bindViewers,
    bindChatAuth,
    bindAuthFlow,
  ]);
  useEffect(() => {
    document.documentElement.style.colorScheme =
      theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);
  useEffect(() => {
    if (!showConfig) return;
    const close = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !e.defaultPrevented &&
        !document.querySelector('[role="dialog"],[role="listbox"]')
      ) {
        e.preventDefault();
        setShowConfig(false);
      }
    };
    window.addEventListener("keydown", close, true);
    return () => window.removeEventListener("keydown", close, true);
  }, [showConfig]);
  // Window-edge gestures can maximize without using our button; resync on resize.
  useEffect(() => {
    if (!IS_TAURI) return;
    let alive = true;
    let unlisten: (() => void) | undefined;
    void (async () => {
      try {
        const w = (await import("@tauri-apps/api/window")).getCurrentWindow();
        const sync = async () => {
          const m = await w.isMaximized();
          if (alive) setMaximized(m);
        };
        await sync();
        unlisten = await w.onResized(() => void sync());
        if (!alive) unlisten();
      } catch {
        /* Window APIs are unavailable outside Tauri. */
      }
    })();
    return () => {
      alive = false;
      unlisten?.();
    };
  }, []);
  // Keep separator orientation aligned with the 820 px auto-layout breakpoint.
  const [wide, setWide] = useState(
    () =>
      typeof window.matchMedia === "function" &&
      window.matchMedia("(min-width: 820px)").matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(min-width: 820px)");
    const onChange = (e: MediaQueryListEvent) => setWide(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Preview the font size while dragging; the setting is saved once when the drag ends.
  const [fontPreview, setFontPreview] = useState<number | null>(null);
  const [alertFontPreview, setAlertFontPreview] = useState<number | null>(null);
  const st = config?.settings;
  const view: ChatView = useMemo(
    () => ({
      emotes: !compact && (st?.chatShowEmotes ?? true),
      badges: !compact && (st?.chatShowBadges ?? true),
      platform: st?.chatShowPlatform ?? true,
      source: st?.chatShowSource ?? false,
      timestamps: st?.chatShowTimestamps ?? false,
      fontSize: fontPreview ?? st?.chatFontSize ?? 14,
    }),
    [
      st?.chatShowEmotes,
      st?.chatShowBadges,
      st?.chatShowPlatform,
      st?.chatShowSource,
      st?.chatShowTimestamps,
      st?.chatFontSize,
      compact,
      fontPreview,
    ],
  );
  const bothLayout = st?.chatBothLayout ?? "auto";
  const alertsFirst = st?.chatBothAlertsFirst ?? false;
  const configured =
    (st?.chatSources ?? []).some((x) => x.enabled && x.value.trim()) ||
    (st?.alertSources ?? []).some((x) => x.enabled && x.hasToken);
  // Over a game nothing in the window can be pressed, so the chat connects by itself.
  const connectNow = overGame && loaded && configured && !connected;
  useEffect(() => {
    if (connectNow)
      connectChat(translation.current).catch(() =>
        toast.error(translation.current("chat.error.connect")),
      );
  }, [connectNow, connectChat]);
  const containerRef = useRef<HTMLDivElement>(null);
  // Keep drag state local and persist only on release.
  const [split, setSplit] = useState(35);
  useEffect(() => {
    if (st?.chatBothSplit != null) setSplit(st.chatBothSplit);
  }, [st?.chatBothSplit]);
  useEffect(() => {
    if (st?.chatPopoutTab) setTab(st.chatPopoutTab);
  }, [st?.chatPopoutTab]);

  if (error)
    return (
      <div role="alert" className="bg-panel p-3 text-bad">
        {error}
        <button className="block p-2" onClick={() => void load(t)}>
          {t("chat.popout.retry")}
        </button>
      </div>
    );
  if (!loaded || !config) {
    return overGame ? null : (
      <div
        data-tauri-drag-region
        className="grid h-screen place-items-center border border-border-soft bg-panel"
      >
        <div className="grid size-12 animate-shout place-items-center rounded-lg bg-brass text-brass-ink pop-brass">
          <Mascot className="size-7" />
        </div>
      </div>
    );
  }

  const iconBtn =
    "rounded p-1.5 text-ink-faint transition-colors hover:bg-surface-2 hover:text-ink";
  const winApi = async () =>
    (await import("@tauri-apps/api/window")).getCurrentWindow();
  // A window permission the capability does not grant rejects here, so without a
  // catch the button would simply do nothing and leave no trace.
  const winAction =
    (run: (w: Awaited<ReturnType<typeof winApi>>) => Promise<void>) => () =>
      void winApi()
        .then(run)
        .catch((error) => toast.error(errMsg(error)));
  const minimize = winAction((w) => w.minimize());
  const closeWin = winAction((w) => w.close());
  const toggleMaximize = winAction(async (w) => {
    await w.toggleMaximize();
    setMaximized(await w.isMaximized());
  });
  const togglePin = winAction(async (w) => {
    await w.setAlwaysOnTop(!pinned);
    setPinned(!pinned);
  });
  const openWindowMenu = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const { left, bottom } = event.currentTarget.getBoundingClientRect();
    api
      .openWindowMenu(left, bottom)
      .catch((error: unknown) => toast.error(errMsg(error)));
  };

  const pickTab = (next: typeof tab) => {
    setShowConfig(false);
    setSearch(false);
    setTab(next);
    setSettings({ chatPopoutTab: next });
  };

  const focusMain = async () => {
    try {
      const { WebviewWindow } = await import("@tauri-apps/api/webviewWindow");
      const main = await WebviewWindow.getByLabel("main");
      if (!main) return;
      // Closing the main window only hides it in the tray, where focus alone cannot reach it.
      await main.show();
      if (await main.isMinimized()) await main.unminimize();
      await main.setFocus();
    } catch {
      /* Window APIs are unavailable outside Tauri. */
    }
  };
  const doConnect = async () => {
    try {
      await connectChat(t);
    } catch {
      toast.error(t("chat.error.connect"));
    }
  };

  const isRow = bothLayout === "row" || (bothLayout === "auto" && wide);
  const nudgeSplit = (delta: number) => {
    const next = Math.max(15, Math.min(75, split + delta));
    if (next === split) return;
    setSplit(next);
    setSettings({ chatBothSplit: next });
  };
  const onDividerKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const fwd = isRow ? e.key === "ArrowRight" : e.key === "ArrowDown";
    const back = isRow ? e.key === "ArrowLeft" : e.key === "ArrowUp";
    if (!fwd && !back) return;
    e.preventDefault();
    nudgeSplit((fwd ? 5 : -5) * (alertsFirst ? 1 : -1));
  };

  const onDividerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const container = containerRef.current;
    if (!container) return;
    const r = container.getBoundingClientRect();
    let frame = 0;
    document.body.style.userSelect = "none";
    document.body.style.cursor = isRow ? "col-resize" : "row-resize";
    let latest = split;
    const move = (ev: PointerEvent) => {
      const pct = isRow
        ? alertsFirst
          ? ((ev.clientX - r.left) / r.width) * 100
          : ((r.right - ev.clientX) / r.width) * 100
        : alertsFirst
          ? ((ev.clientY - r.top) / r.height) * 100
          : ((r.bottom - ev.clientY) / r.height) * 100;
      latest = Math.max(15, Math.min(75, Math.round(pct)));
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setSplit(latest));
    };
    const up = () => {
      cancelAnimationFrame(frame);
      setSplit(latest);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      setSettings({ chatBothSplit: latest });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const alertsPanel = (
    <div
      key="alerts"
      style={{ flexBasis: `${split}%` }}
      className="flex min-h-0 min-w-0 shrink-0 grow-0 flex-col overflow-hidden"
    >
      <div className="flex shrink-0 items-center justify-between border-b-2 border-border-soft px-2.5 py-1.5">
        <span className="flex items-center gap-1.5 font-display text-xs font-extrabold">
          <Bell className="size-3.5 text-brass" />{" "}
          <AlertCountLabel>
            {(n) =>
              n > 0
                ? t("chat.popout.tab.alerts.count", { n })
                : t("chat.popout.tab.alerts")
            }
          </AlertCountLabel>
        </span>
      </div>
      <LiveAlertsFeed
        className="min-h-0 flex-1"
        fontSize={alertFontPreview ?? st?.alertFontSize ?? 14}
      />
    </div>
  );
  const chatPanel = (
    <LiveChatFeed
      searchable={search}
      onCloseSearch={() => setSearch(false)}
      key="chat"
      platformFilter={platformFilter}
      mentionHandles={mentionHandles}
      canReply={canReply}
      onReply={startReply}
      modLevel={modLevel}
      onModerate={onModerate}
      view={view}
      connected={connected}
      className="min-h-0 min-w-0 flex-1"
      onFontSize={(n) => setSettings({ chatFontSize: n })}
      disconnectedHint={
        configured
          ? t("chat.popout.feed.hint.ready")
          : t("chat.popout.feed.hint.setup")
      }
      emptyAction={
        configured ? (
          <Button variant="primary" size="sm" onClick={() => void doConnect()}>
            <Wifi className="size-4" /> {connectLabel}
          </Button>
        ) : (
          <Button variant="primary" size="sm" onClick={() => void focusMain()}>
            <AppWindow className="size-4" /> {t("chat.popout.openMain")}
          </Button>
        )
      }
    />
  );
  // WAI-ARIA separators support keyboard interaction; jsx-a11y treats this widget as decorative.
  const divider = (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      key="divider"
      role="separator"
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      aria-orientation={isRow ? "vertical" : "horizontal"}
      aria-valuenow={split}
      aria-valuemin={15}
      aria-valuemax={75}
      aria-label={t("chat.popout.divider")}
      onPointerDown={onDividerDown}
      onKeyDown={onDividerKey}
      title={t("chat.popout.divider")}
      className={cn(
        "shrink-0 bg-border-soft transition-colors hover:bg-brass focus-visible:bg-brass",
        DIVIDER_CLS[bothLayout],
      )}
    />
  );

  return (
    <Tabs.Root
      value={tab}
      onValueChange={(value) => pickTab(value as typeof tab)}
      className={cn(
        "flex h-screen flex-col",
        !overGame && "border border-border-soft bg-panel",
      )}
    >
      {!overGame && (
        <>
          <div
            data-tauri-drag-region
            className="flex h-8 shrink-0 items-center gap-2 border-b border-border-soft pl-2 select-none"
          >
            <div
              data-tauri-drag-region
              className="brand-tile brand-tile--small pointer-events-none grid size-5 place-items-center rounded bg-brass text-brass-ink"
            >
              <Mascot className="size-3.5" />
            </div>
            <span
              data-tauri-drag-region
              className="pointer-events-none min-w-0 truncate font-display text-xs font-extrabold"
            >
              <span className="max-[360px]:hidden">
                {t("chat.popout.windowTitle")}
              </span>
              <span className="min-[361px]:hidden">
                {t("chat.popout.tab.chat")}
              </span>
            </span>
            <div className="ml-auto flex h-full shrink-0 items-center">
              {gameChat.available && (
                <button
                  type="button"
                  onClick={() =>
                    void api
                      .setGameChat(true)
                      .catch((error) => toast.error(errMsg(error)))
                  }
                  title={t(GAME_CHAT_TITLE)}
                  aria-label={t("chat.game.enter")}
                  data-on-brass=""
                  className="mr-1 inline-flex h-6 items-center gap-1 rounded bg-brass px-2 font-display text-[11px] font-extrabold text-brass-ink hover:bg-brass-strong"
                >
                  <Gamepad2 className="size-3.5" aria-hidden />
                  <span className="max-[440px]:hidden">
                    {t("chat.game.enter")}
                  </span>
                </button>
              )}
              {live && showMark && (
                <button
                  className={iconBtn}
                  title={t("chat.markMoment.title")}
                  aria-label={t("chat.markMoment.title")}
                  onClick={() => void saveMarker({ t, locale })}
                >
                  <MapPin className="size-4 text-brass-text" />
                </button>
              )}
              {canWrite && (
                <button
                  className={cn(
                    iconBtn,
                    search && "bg-surface-3 text-brass-text",
                  )}
                  title={`${t("chat.feed.search")} · ${shortcutLabel("CmdOrCtrl+KeyF")}`}
                  aria-label={t("chat.feed.search")}
                  aria-pressed={search}
                  onClick={() => setSearch(!search)}
                >
                  <Search className="size-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowConfig(!showConfig)}
                aria-expanded={showConfig}
                aria-label={t("chat.menu")}
                title={t("chat.menu")}
                className={cn(
                  iconBtn,
                  "relative",
                  showConfig && "bg-surface-2 text-ink",
                )}
              >
                <Settings2 className="size-4" />
                <span
                  className={cn(
                    "absolute right-0.5 bottom-0.5 size-1.5 rounded-full",
                    connected ? "bg-ok" : "bg-ink-faint",
                  )}
                />
              </button>
              <button
                type="button"
                title={t(canPin ? "chat.popout.pin" : "chat.popout.pin.menu")}
                aria-label={t(
                  canPin ? "chat.popout.pin" : "chat.popout.pin.menu",
                )}
                aria-pressed={canPin ? pinned : undefined}
                className="grid w-8 place-items-center text-ink-faint aria-pressed:text-brass"
                onClick={canPin ? togglePin : openWindowMenu}
              >
                <Pin className="size-3.5" />
              </button>{" "}
              <WinBtn onClick={minimize} label={t("chat.popout.win.minimize")}>
                <Minus className="size-3.5" strokeWidth={2.4} />
              </WinBtn>
              <WinBtn
                onClick={toggleMaximize}
                label={
                  maximized
                    ? t("chat.popout.win.restore")
                    : t("chat.popout.win.maximize")
                }
              >
                {maximized ? (
                  <Minimize2 className="size-3.5" strokeWidth={2.4} />
                ) : (
                  <Maximize2 className="size-3.5" strokeWidth={2.4} />
                )}
              </WinBtn>
              <WinBtn
                onClick={closeWin}
                label={t("chat.popout.win.close")}
                danger
              >
                <X className="size-3.5" strokeWidth={2.4} />
              </WinBtn>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b-2 border-border-soft px-2 py-1.5">
            <Tabs.List
              aria-label={t("chat.popout.windowTitle")}
              onClick={(event) => {
                // Keyboard tab navigation keeps focus on the tab strip.
                if (event.detail && composerRef.current?.value && canWrite)
                  composerRef.current.focus();
              }}
              className="flex min-w-0 items-center gap-0.5 rounded-md bg-surface-2 p-0.5 max-[460px]:w-full [&>button]:min-w-0 [&>button]:grow [&>button]:whitespace-nowrap max-[360px]:[&>button]:px-1 [&>button]:truncate"
            >
              <Tabs.Trigger
                value="both"
                className="rounded px-2 py-1 font-display text-xs font-extrabold text-ink-faint hover:text-ink data-[state=active]:bg-brass data-[state=active]:text-brass-ink"
              >
                {t("chat.popout.tab.both")}
              </Tabs.Trigger>
              <Tabs.Trigger
                value="chat"
                className="rounded px-2 py-1 font-display text-xs font-extrabold text-ink-faint hover:text-ink data-[state=active]:bg-brass data-[state=active]:text-brass-ink"
              >
                {t("chat.popout.tab.chat")}
              </Tabs.Trigger>
              <Tabs.Trigger
                value="alerts"
                className="rounded px-2 py-1 font-display text-xs font-extrabold text-ink-faint hover:text-ink data-[state=active]:bg-brass data-[state=active]:text-brass-ink"
              >
                <AlertCountLabel>
                  {(n) =>
                    n > 0
                      ? t("chat.popout.tab.alerts.count", { n })
                      : t("chat.popout.tab.alerts")
                  }
                </AlertCountLabel>
              </Tabs.Trigger>
              <Tabs.Trigger
                value="questions"
                title={t("questions.title")}
                className="flex items-center justify-center gap-1 rounded px-2 py-1 font-display text-xs font-extrabold text-ink hover:text-ink data-[state=active]:bg-brass data-[state=active]:text-brass-ink"
              >
                {listening && (
                  <Headphones
                    className="size-3.5 shrink-0"
                    aria-label={t("questions.active")}
                  />
                )}
                {t("questions.tab")}
              </Tabs.Trigger>
            </Tabs.List>
          </div>
        </>
      )}
      <div
        className={cn(
          "shrink-0",
          overGame && "m-2 mb-0 overflow-hidden rounded-lg bg-night",
        )}
      >
        <LiveNotice focusMain={focusMain} />
      </div>
      {!overGame && !questions && (st?.chatShowViewers ?? true) && (
        <AudienceDetails items={viewers.items} />
      )}

      {showConfig && !overGame && (
        <div
          id="popout-settings"
          className="flex max-h-[min(60vh,calc(100vh-12rem))] shrink-0 flex-col overflow-y-auto gap-3 border-b-2 border-border-soft bg-surface-2 px-2.5 py-2.5 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <strong>{t("chat.menu")}</strong>
            {connected ? (
              <DisconnectChat />
            ) : configured ? (
              <Button size="sm" onClick={() => void doConnect()}>
                <Wifi className="size-4" />
                {connectLabel}
              </Button>
            ) : (
              <Button size="sm" onClick={() => void focusMain()}>
                <AppWindow className="size-4" />
                {t("chat.popout.openMain")}
              </Button>
            )}
          </div>
          {showAudience(viewers) && (
            <span
              className="flex items-center gap-1"
              title={audienceTooltip(viewers.items, { t, fmt })}
            >
              <Eye className="size-4" />
              {audienceTotal(viewers, fmt)}
            </span>
          )}
          <div className="flex flex-wrap gap-2">
            {[
              { step: clearStep, clear: clearChat, text: t("chat.clearchat") },
              {
                step: clearAlertsStep,
                clear: clearAlerts,
                text: t("chat.alerts.clear.title"),
              },
            ].map(({ step, clear, text }) => (
              <button
                type="button"
                className={cn(
                  "flex min-h-8 items-center gap-1 rounded-md bg-surface px-2 text-sm",
                  step.armed && "text-bad",
                )}
                key={text}
                onClick={() => {
                  if (step.confirm()) {
                    clear();
                    setShowConfig(false);
                  }
                }}
              >
                <Trash2 className="size-3.5" />
                {step.armed
                  ? t("chat.mod.confirmAction", { action: text })
                  : text}
              </button>
            ))}
          </div>
          <CfgToggle
            checked={showMark}
            onChange={setShowMark}
            label={t("live.markQuick")}
          />
          <CfgToggle
            checked={compact}
            onChange={setCompact}
            label={t("chat.popout.compact")}
          />
          <div>
            <span className="mb-1.5 block font-bold uppercase tracking-wide text-ink-faint">
              {t("chat.display.section")}
            </span>
            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-x-3 gap-y-1.5">
              {compact ? (
                <span className="col-span-full text-ink-muted">
                  {t("chat.compactHint")}
                </span>
              ) : (
                <>
                  <CfgToggle
                    label={t("chat.display.emotes")}
                    checked={view.emotes}
                    onChange={(v) => setSettings({ chatShowEmotes: v })}
                  />
                  <CfgToggle
                    label={t("chat.display.badges")}
                    checked={view.badges}
                    onChange={(v) => setSettings({ chatShowBadges: v })}
                  />
                </>
              )}
              <CfgToggle
                label={t("chat.display.platform")}
                checked={view.platform}
                onChange={(v) => setSettings({ chatShowPlatform: v })}
              />
              <CfgToggle
                label={t("chat.display.source")}
                checked={view.source}
                onChange={(v) => setSettings({ chatShowSource: v })}
              />
              <CfgToggle
                label={t("chat.display.timestamps")}
                checked={view.timestamps}
                onChange={(v) => setSettings({ chatShowTimestamps: v })}
              />
              <CfgToggle
                label={t("chat.display.viewers")}
                checked={st?.chatShowViewers ?? true}
                onChange={(v) => setSettings({ chatShowViewers: v })}
              />
            </div>
          </div>
          <label className="flex items-center gap-2.5">
            <span className="shrink-0 font-semibold text-ink-muted">
              {t("chat.popout.chatFont")}
            </span>
            <Slider
              className="ml-auto max-w-44 flex-1"
              value={st?.chatFontSize ?? 14}
              min={8}
              max={44}
              onChange={(v) => setSettings({ chatFontSize: v })}
              onPreview={setFontPreview}
              suffix="px"
              aria-label={t("chat.display.chatFontSize")}
            />
          </label>
          <label className="flex items-center gap-2.5">
            <span className="shrink-0 font-semibold text-ink-muted">
              {t("chat.popout.alertFont")}
            </span>
            <Slider
              className="ml-auto max-w-44 flex-1"
              value={st?.alertFontSize ?? 14}
              min={8}
              max={44}
              onChange={(v) => setSettings({ alertFontSize: v })}
              onPreview={setAlertFontPreview}
              suffix="px"
              aria-label={t("chat.display.alertFontSize")}
            />
          </label>
          {tab === "both" && (
            <div className="flex flex-col gap-2 border-t-2 border-border-soft pt-2.5">
              <span className="font-bold uppercase tracking-wide text-ink-faint">
                {t("chat.popout.bothLayout.section")}
              </span>
              <label className="flex items-center justify-between">
                <span className="font-semibold text-ink-muted">
                  {t("chat.popout.bothLayout.arrangement")}
                </span>
                <Select
                  className="w-32"
                  value={bothLayout}
                  options={layoutOpts(t)}
                  onChange={(v) =>
                    setSettings({ chatBothLayout: v as "auto" | "row" | "col" })
                  }
                />
              </label>
              <CfgToggle
                label={t("chat.popout.alertsFirst")}
                checked={alertsFirst}
                onChange={(v) => setSettings({ chatBothAlertsFirst: v })}
              />
            </div>
          )}
        </div>
      )}
      {overGame ? (
        <GameChat
          show={tab === "chat" || tab === "alerts" ? tab : "both"}
          view={view}
          platformFilter={platformFilter}
          upper={gameChat.upper}
          draggable={gameChat.draggable}
          shortcut={gameKeys.leave}
          cornerShortcut={gameKeys.corner}
          emptyHint={t(
            connected
              ? "chat.game.quiet"
              : configured
                ? "chat.feed.empty.disconnected.title"
                : "chat.popout.needSetup",
          )}
        />
      ) : (
        <Tabs.Content
          key={tab}
          value={tab}
          className="flex min-h-0 flex-1 flex-col"
        >
          {tab !== "alerts" && platforms.length > 1 && (
            <div className="flex shrink-0 flex-wrap gap-1 border-b border-border-soft p-1">
              <span className="self-center px-1 text-xs font-bold text-ink-muted">
                {t("chat.feed.see")}
              </span>
              {platforms.map((p) => (
                <button
                  type="button"
                  key={p}
                  className="rounded px-2 py-1 text-xs aria-pressed:bg-surface-3"
                  aria-pressed={!platformFilter || platformFilter[p]}
                  onClick={() => setSelected(selected === p ? "" : p)}
                >
                  {chatProvider(p)?.name ?? p}
                </button>
              ))}
            </div>
          )}
          {questions ? (
            <QuestionsPanel filter={platformFilter} />
          ) : tab === "both" ? (
            <div
              ref={containerRef}
              className={cn(
                "flex min-h-0 flex-1 overflow-hidden",
                BOTH_DIR[bothLayout],
              )}
            >
              {alertsFirst
                ? [alertsPanel, divider, chatPanel]
                : [chatPanel, divider, alertsPanel]}
            </div>
          ) : tab === "chat" ? (
            chatPanel
          ) : (
            <LiveAlertsFeed
              className="flex-1"
              fontSize={alertFontPreview ?? st?.alertFontSize ?? 14}
            />
          )}
        </Tabs.Content>
      )}
      {IS_TAURI && (
        <div hidden={!canWrite || overGame} className="shrink-0">
          <ChatComposer
            compact
            replyTo={replyTo}
            onReply={setReplyTo}
            inputRef={composerRef}
          />
        </div>
      )}
    </Tabs.Root>
  );
}

function CfgToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2">
      <span className="font-semibold text-ink-muted">{label}</span>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </label>
  );
}

function WinBtn({
  children,
  onClick,
  label,
  danger,
}: {
  children: ReactNode;
  onClick: () => void;
  label: string;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "grid h-full w-9 place-items-center text-ink-muted transition-colors",
        danger
          ? "hover:bg-bad hover:text-night"
          : "hover:bg-surface-2 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
