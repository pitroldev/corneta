import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import {
  AppWindow,
  Eye,
  Gamepad2,
  MapPin,
  Maximize2,
  MessageSquare,
  Minimize2,
  Minus,
  MoreHorizontal,
  PanelBottom,
  Pin,
  Trash2,
  Tv2,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import type { ChatView } from "../components/ChatFeed";
import { Mascot } from "../components/decor";
import { LiveNotice } from "../components/LiveNotice";
import { MenuItem, Popup } from "../components/Popup";
import { Tooltip } from "../components/Tooltip";
import { Button, IconButton } from "../components/ui";
import { api, IS_TAURI } from "../lib/api";
import { useCanPinWindows } from "../lib/desktop";
import { GAME_CHAT_TITLE } from "../lib/gameChat";
import { useI18n } from "../lib/i18n";
import { bindAttention, useAttention } from "../lib/liveAttention";
import { saveMarker } from "../lib/saveMarker";
import { useStore } from "../lib/store";
import { hydratePopout } from "../lib/store/chat";
import { toast } from "../lib/toast";
import type { AppSettings } from "../lib/types";
import { useGameChat, useGameChatKeys } from "../lib/useGameChat";
import { cn, errMsg } from "../lib/utils";
import { AlertsButton, QuestionsButton } from "./chat/BarButtons";
import { ChannelList } from "./chat/ChannelList";
import { ChatBar } from "./chat/ChatBar";
import { ChatComposer } from "./chat/ChatComposer";
import type { ChatSearch } from "./chat/ChatSearch";
import { DisconnectDialog } from "./chat/DisconnectDialog";
import { DisconnectedLine } from "./chat/DisconnectedLine";
import { clearAlerts, clearChat } from "./chat/feedLines";
import { GameChat } from "./chat/GameChat";
import { LiveAlertsFeed, LiveChatFeed } from "./chat/LiveFeeds";
import { PopoutDisplay } from "./chat/PopoutDisplay";
import { PopoutPanel } from "./chat/PopoutPanel";
import { bindQuestionSession } from "./chat/questionSession";
import { QuestionsPanel } from "./chat/QuestionsPanel";
import { splitAlerts } from "./chat/SplitOptions";
import { SplitPanels } from "./chat/SplitPanels";
import { useChatActions } from "./chat/useChatActions";
import { useChatPlatforms } from "./chat/useChatPlatforms";
import { useConnectChat } from "./chat/useConnectChat";

type Tab = AppSettings["chatPopoutTab"];

/** Whether the window has a chat to search and to write in. */
const hasChat = (tab: Tab): tab is "both" | "chat" =>
  tab === "both" || tab === "chat";

export function ChatPopout() {
  const { t, locale } = useI18n();
  const config = useStore((s) => s.config);
  const loaded = useStore((s) => s.loaded);
  const connected = useStore((s) => s.chatConnected);
  const connectChat = useStore((s) => s.connectChat);
  const setSettings = useStore((s) => s.setSettings);
  const load = useStore((s) => s.loadForPopout);
  const error = useStore((s) => s.bootError);
  const bindChat = useStore((s) => s.bindChat);
  const bindChatRunning = useStore((s) => s.bindChatRunning);
  const bindConfigSync = useStore((s) => s.bindConfigSync);
  const bindAlerts = useStore((s) => s.bindAlerts);
  const bindViewers = useStore((s) => s.bindViewers);
  const bindChatAuth = useStore((s) => s.bindChatAuth);
  const bindAuthFlow = useStore((s) => s.bindAuthFlow);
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
  const chat = useChatPlatforms();
  const { connecting, connect } = useConnectChat();
  const [compact, setCompact] = useState(false);
  const [pinned, setPinned] = useState(true);
  const canPin = useCanPinWindows();
  const savedTheme = useStore((s) => s.config?.settings.theme ?? "dark");
  const gameChat = useGameChat();
  const gameKeys = useGameChatKeys(gameChat.available, config?.settings);
  const overGame = gameChat.on;
  // Lines over a game sit on dark pills in every theme.
  const theme = overGame ? "dark" : savedTheme;
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-over-game", overGame);
  }, [overGame]);
  useEffect(() => (IS_TAURI ? bindQuestionSession("chat") : undefined), []);
  const [markButton, setMarkButton] = useState(true);
  const live = useAttention((s) => s.live);
  useEffect(() => (IS_TAURI ? bindAttention(true) : undefined), []);
  const [search, setSearch] = useState<ChatSearch | null>(null);
  const [panel, setPanel] = useState<"display" | "channels" | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);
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

  // Preview the letter sizes while dragging; the setting is saved once when the drag ends.
  const [fontPreview, setFontPreview] = useState<number | null>(null);
  const [alertFontPreview, setAlertFontPreview] = useState<number | null>(null);
  const settings = config?.settings;
  const view: ChatView = useMemo(
    () => ({
      emotes: !compact && (settings?.chatShowEmotes ?? true),
      badges: !compact && (settings?.chatShowBadges ?? true),
      platform: settings?.chatShowPlatform ?? true,
      source: settings?.chatShowSource ?? false,
      timestamps: settings?.chatShowTimestamps ?? false,
      fontSize: fontPreview ?? settings?.chatFontSize ?? 14,
    }),
    [settings, compact, fontPreview],
  );
  const configured =
    (settings?.chatSources ?? []).some((x) => x.enabled && x.value.trim()) ||
    (settings?.alertSources ?? []).some((x) => x.enabled && x.hasToken);
  // Over a game nothing in the window can be pressed, so the chat connects by itself.
  const connectNow = overGame && loaded && configured && !connected;
  useEffect(() => {
    if (connectNow)
      connectChat(translation.current).catch(() =>
        toast.error(translation.current("chat.error.connect")),
      );
  }, [connectNow, connectChat]);

  const tab = settings?.chatPopoutTab ?? "both";
  // Where the window goes back to from the questions or the alerts.
  const home = useRef<"both" | "chat">("both");
  useEffect(() => {
    if (hasChat(tab)) home.current = tab;
  }, [tab]);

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

  const title = (children?: ReactNode) => (
    <div
      data-tauri-drag-region
      className="flex h-9 shrink-0 items-center gap-2 border-b border-border-soft bg-panel pl-2.5 select-none"
    >
      <div
        data-tauri-drag-region
        className="brand-tile brand-tile--small pointer-events-none grid size-5 shrink-0 place-items-center rounded-[5px] bg-brass text-brass-ink"
      >
        <Mascot className="size-3.5" />
      </div>
      {/* Without room for the whole word it wraps out of sight, instead of being cut to "C…". */}
      <span
        data-tauri-drag-region
        data-beside-dialogs
        className="pointer-events-auto flex h-full min-w-0 flex-1 flex-wrap items-center overflow-hidden font-display text-sm font-bold before:h-full before:w-px"
      >
        <span className="pointer-events-none">{t("chat.popout.tab.chat")}</span>
      </span>
      <div className="flex h-full shrink-0 items-center">{children}</div>
      <div
        data-beside-dialogs
        className="pointer-events-auto -ml-2 flex h-full shrink-0 items-center"
      >
        <WinBtn onClick={minimize} label={t("chat.popout.win.minimize")}>
          <Minus className="size-3.5" strokeWidth={2.4} />
        </WinBtn>
        <WinBtn
          onClick={toggleMaximize}
          label={t(
            maximized ? "chat.popout.win.restore" : "chat.popout.win.maximize",
          )}
        >
          {maximized ? (
            <Minimize2 className="size-3.5" strokeWidth={2.4} />
          ) : (
            <Maximize2 className="size-3.5" strokeWidth={2.4} />
          )}
        </WinBtn>
        <WinBtn onClick={closeWin} label={t("chat.popout.win.close")} danger>
          <X className="size-3.5" strokeWidth={2.4} />
        </WinBtn>
      </div>
    </div>
  );

  if (error)
    return (
      <div className="flex h-screen flex-col border border-border-soft bg-bg">
        {title()}
        <div
          role="alert"
          className="m-auto flex max-w-sm flex-col items-center gap-3 p-4 text-center text-sm text-bad"
        >
          {error}
          <Button onClick={() => void load(t)}>{t("chat.popout.retry")}</Button>
        </div>
      </div>
    );
  if (!loaded || !settings) {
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

  const show = (next: Tab, byPointer = false) => {
    setPanel(null);
    setSearch(null);
    setSettings({ chatPopoutTab: next });
    // A draft waits for whoever comes back to the chat; the keyboard stays where it is.
    if (byPointer && hasChat(next) && composerRef.current?.value)
      requestAnimationFrame(() => composerRef.current?.focus());
  };
  const flip = (which: "questions" | "alerts") => (event: ReactMouseEvent) =>
    show(tab === which ? home.current : which, event.detail > 0);
  const split = settings.chatPopoutSplit ?? false;
  const connectOrSetUp = () => void (configured ? connect() : focusMain());

  const alerts = (
    <LiveAlertsFeed
      className="min-h-0 flex-1"
      fontSize={alertFontPreview ?? settings.alertFontSize ?? 14}
    />
  );
  const messages = (withAlerts: boolean) => (
    <LiveChatFeed
      search={search ?? undefined}
      withAlerts={withAlerts}
      pinnedAndPolls={!panel}
      platformFilter={chat.filter}
      mentionHandles={mentionHandles}
      canReply={canReply}
      onReply={startReply}
      modLevel={modLevel}
      onModerate={onModerate}
      view={view}
      alertFontSize={alertFontPreview ?? settings.alertFontSize ?? 14}
      connected={connected}
      className="min-h-0 min-w-0 flex-1"
      onFontSize={(chatFontSize) => setSettings({ chatFontSize })}
      emptyTitle={configured || connected ? undefined : t("chat.status.empty")}
      disconnectedHint={t(
        configured
          ? "chat.popout.feed.hint.ready"
          : "chat.popout.feed.hint.setup",
      )}
      emptyAction={
        <Button variant="primary" loading={connecting} onClick={connectOrSetUp}>
          {configured ? (
            !connecting && <Wifi className="size-4" />
          ) : (
            <AppWindow className="size-4" />
          )}{" "}
          {configured ? connectLabel : t("chat.popout.openMain")}
        </Button>
      }
    />
  );

  return (
    <div
      className={cn(
        "flex h-screen flex-col",
        !overGame && "border border-border-soft bg-bg",
      )}
    >
      {!overGame && (
        <>
          {title(
            <>
              {live && markButton && (
                <IconButton
                  label={t("chat.markMoment.title")}
                  onClick={() => void saveMarker({ t, locale })}
                  className="size-8"
                >
                  <MapPin className="size-4 text-brass-text" />
                </IconButton>
              )}
              {gameChat.available && (
                <IconButton
                  label={`${t("chat.game.enter")}. ${t(GAME_CHAT_TITLE)}`}
                  aria-label={t("chat.game.enter")}
                  onClick={() =>
                    void api
                      .setGameChat(true)
                      .catch((error) => toast.error(errMsg(error)))
                  }
                  className="size-8"
                >
                  <Gamepad2 className="size-4" />
                </IconButton>
              )}
              <IconButton
                label={t(canPin ? "chat.popout.pin" : "chat.popout.pin.menu")}
                aria-pressed={canPin ? pinned : undefined}
                onClick={canPin ? togglePin : openWindowMenu}
                className="size-8 aria-pressed:text-brass-text"
              >
                <Pin className="size-4" />
              </IconButton>
              <Popup
                menu
                label={t("chat.menu")}
                className="w-72"
                trigger={(button) => (
                  <IconButton
                    label={t("chat.menu")}
                    {...button}
                    className="size-8"
                  >
                    <MoreHorizontal className="size-4" />
                  </IconButton>
                )}
              >
                <MenuItem
                  icon={PanelBottom}
                  checked={split && tab !== "chat"}
                  onClick={() => {
                    const on = !split || tab === "chat";
                    if (on) show("both");
                    setSettings(splitAlerts(on));
                  }}
                >
                  {t("chat.popout.split")}
                </MenuItem>
                <MenuItem
                  icon={MessageSquare}
                  checked={tab === "chat"}
                  onClick={() => show(tab === "chat" ? "both" : "chat")}
                >
                  {t("chat.popout.chatOnly")}
                </MenuItem>
                <hr className="my-1 border-border-soft" />
                <MenuItem icon={Eye} onClick={() => setPanel("display")}>
                  {t("chat.config.tab.display")}
                </MenuItem>
                <MenuItem icon={Tv2} onClick={() => setPanel("channels")}>
                  {t("chat.config.tab.channels")}
                </MenuItem>
                <hr className="my-1 border-border-soft" />
                <MenuItem icon={Trash2} onClick={() => clearChat(t)}>
                  {t("chat.clearchat")}
                </MenuItem>
                <MenuItem icon={Trash2} onClick={() => clearAlerts(t)}>
                  {t("chat.alerts.clear.title")}
                </MenuItem>
                <hr className="my-1 border-border-soft" />
                {connected ? (
                  <MenuItem
                    icon={WifiOff}
                    onClick={() => setDisconnecting(true)}
                  >
                    {t("chat.action.disconnect")}
                  </MenuItem>
                ) : (
                  configured && (
                    <MenuItem icon={Wifi} onClick={() => void connect()}>
                      {connectLabel}
                    </MenuItem>
                  )
                )}
                <MenuItem icon={AppWindow} onClick={() => void focusMain()}>
                  {t("chat.popout.openMain")}
                </MenuItem>
              </Popup>
            </>,
          )}
          <ChatBar
            compact
            chat={chat}
            audience={settings.chatShowViewers ?? true}
            connecting={connecting}
            onReconnect={() => void connect()}
            search={search}
            onSearch={hasChat(tab) ? setSearch : undefined}
          >
            <QuestionsButton
              compact
              filter={chat.filter}
              label={t("chat.feed.questions")}
              on={tab === "questions"}
              onClick={flip("questions")}
            />
            <AlertsButton
              compact
              label={t("chat.popout.alertsOnly")}
              on={tab === "alerts"}
              visible={tab === "alerts" || tab === "both"}
              onClick={flip("alerts")}
            />
          </ChatBar>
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
      {!overGame && panel === "display" && (
        <PopoutDisplay
          compact={compact}
          onCompact={setCompact}
          markButton={markButton}
          onMarkButton={setMarkButton}
          onFontPreview={setFontPreview}
          onAlertFontPreview={setAlertFontPreview}
          onClose={() => setPanel(null)}
        />
      )}
      {!overGame && panel === "channels" && (
        <PopoutPanel
          title={t("chat.config.tab.channels")}
          onClose={() => setPanel(null)}
          className="max-h-[max(50vh,100vh-16rem)]"
        >
          <ChannelList
            platforms={chat.platforms}
            connected={connected}
            connectLabel={connectLabel}
            connecting={connecting}
            onConnect={() => void connect()}
          >
            <Button
              size="sm"
              onClick={() => void focusMain()}
              className="bg-surface-3"
            >
              <AppWindow className="size-3.5" /> {t("chat.popout.openMain")}
            </Button>
          </ChannelList>
        </PopoutPanel>
      )}
      {overGame ? (
        <GameChat
          show={tab === "chat" || tab === "alerts" ? tab : "both"}
          view={view}
          platformFilter={chat.filter}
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
        <div key={tab} className="flex min-h-0 flex-1 flex-col">
          <DisconnectedLine
            label={connectLabel}
            connecting={connecting}
            onConnect={connectOrSetUp}
          />
          {tab === "questions" ? (
            <QuestionsPanel filter={chat.filter} />
          ) : tab === "alerts" ? (
            alerts
          ) : tab === "both" && split ? (
            <SplitPanels chat={messages(false)} alerts={alerts} />
          ) : (
            messages(tab === "both")
          )}
        </div>
      )}
      {IS_TAURI && (
        <div hidden={!hasChat(tab) || overGame} className="shrink-0">
          <ChatComposer
            compact
            replyTo={replyTo}
            onReply={setReplyTo}
            inputRef={composerRef}
            onSignIn={() => void focusMain()}
          />
        </div>
      )}
      {disconnecting && (
        <DisconnectDialog onClose={() => setDisconnecting(false)} />
      )}
    </div>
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
    <Tooltip content={label}>
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className={cn(
          "grid h-full w-9 place-items-center text-ink-muted transition-colors",
          danger
            ? "hover:bg-bad hover:text-night"
            : "hover:bg-surface-2 hover:text-ink",
        )}
      >
        {children}
      </button>
    </Tooltip>
  );
}
