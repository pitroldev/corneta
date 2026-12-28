import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  Gamepad2,
  MapPin,
  PictureInPicture2,
  Settings2,
  Trash2,
  TriangleAlert,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { ChatView } from "../components/ChatFeed";
import { KeyTip } from "../components/KeyTip";
import { MenuItem, Popup } from "../components/Popup";
import { Button, IconButton } from "../components/ui";
import { api, IS_TAURI } from "../lib/api";
import { GAME_CHAT_TITLE } from "../lib/gameChat";
import { useI18n } from "../lib/i18n";
import { saveMarker } from "../lib/saveMarker";
import { useStore } from "../lib/store";
import { toast } from "../lib/toast";
import { useGameChat } from "../lib/useGameChat";
import { errMsg } from "../lib/utils";
import { ACCOUNT_PROVIDERS, chatProvider } from "../platforms";
import { ACCOUNT_UI } from "../platforms/ui";
import { AlertsButton, QuestionsButton } from "./chat/BarButtons";
import { ChannelList } from "./chat/ChannelList";
import { ChatBar } from "./chat/ChatBar";
import { ChatComposer } from "./chat/ChatComposer";
import { ChatConfig } from "./chat/ChatConfig";
import type { ChatSearch } from "./chat/ChatSearch";
import { ConnectOffer } from "./chat/ConnectOffer";
import {
  CONFIG_TABS,
  stoppedAlertSources,
  type ConfigTab,
} from "./chat/constants";
import { DisconnectDialog } from "./chat/DisconnectDialog";
import { DisconnectedLine } from "./chat/DisconnectedLine";
import { clearChat } from "./chat/feedLines";
import { LiveAlertsFeed, LiveChatFeed } from "./chat/LiveFeeds";
import { QuestionsPanel } from "./chat/QuestionsPanel";
import { ReopenForGame } from "./chat/ReopenForGame";
import { useAccountSuggestions } from "./chat/useAccountSuggestions";
import { useChatActions } from "./chat/useChatActions";
import { useChatPlatforms } from "./chat/useChatPlatforms";
import { useConnectChat } from "./chat/useConnectChat";

const report = (error: unknown) => toast.error(errMsg(error));

export function ChatScreen() {
  const { t, locale } = useI18n();
  const settings = useStore((s) => s.config?.settings);
  const setSettings = useStore((s) => s.setSettings);
  const connected = useStore((s) => s.chatConnected);
  const alertStatuses = useStore((s) => s.alertStatuses);
  const isLive = useStore((s) => s.snapshot.state === "live");
  const configRequest = useStore((s) => s.chatConfigRequest);
  const requestChatConfig = useStore((s) => s.requestChatConfig);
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
  const gameChat = useGameChat();

  const [configTab, setConfigTab] = useState<ConfigTab | null>(null);
  useEffect(() => {
    if (!configRequest) return;
    setConfigTab(configRequest as ConfigTab);
    requestChatConfig(null);
  }, [configRequest, requestChatConfig]);
  const [disconnecting, setDisconnecting] = useState(false);
  const [questions, setQuestions] = useState(false);
  const [search, setSearch] = useState<ChatSearch | null>(null);
  // Preview the letter sizes while dragging; the setting is saved once when the drag ends.
  const [fontPreview, setFontPreview] = useState<number | null>(null);
  const [alertFontPreview, setAlertFontPreview] = useState<number | null>(null);

  const sources = settings?.chatSources ?? [];
  const configured =
    sources.some((x) => x.enabled && x.value.trim()) ||
    (settings?.alertSources ?? []).some((x) => x.enabled && x.hasToken);
  const suggestions = useAccountSuggestions(!configured);
  const enabled = sources.filter((x) => x.enabled).map((x) => x.platform);
  const sharedPlatform = new Set(enabled).size < enabled.length;
  const view: ChatView = useMemo(
    () => ({
      emotes: settings?.chatShowEmotes ?? true,
      badges: settings?.chatShowBadges ?? true,
      platform: settings?.chatShowPlatform ?? true,
      source: (settings?.chatShowSource ?? false) || sharedPlatform,
      timestamps: settings?.chatShowTimestamps ?? false,
      fontSize: fontPreview ?? settings?.chatFontSize ?? 14,
    }),
    [settings, sharedPlatform, fontPreview],
  );
  if (!settings) return null;

  const showAlerts = !questions && (settings.chatShowAlertsPanel ?? false);
  const audience = settings.chatShowViewers ?? true;
  // Turning the chat off stops them too, and each one still says that it stopped.
  const stopped = connected ? stoppedAlertSources(alertStatuses) : [];
  const canSignIn = ACCOUNT_PROVIDERS.some(
    ({ id }) =>
      ACCOUNT_UI[id]?.setupAvailable &&
      sources.some((x) => chatProvider(x.platform)?.account === id),
  );
  const openChannels = () => setConfigTab("canais");
  const connectChat = () => {
    if (IS_TAURI && !configured) openChannels();
    else void connect();
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col pb-4">
      <header className="flex items-center gap-2">
        <h2 className="flex-1 text-3xl">{t("chat.header.title")}</h2>
        {isLive && (
          // The menu keeps this button, except in a window too short for it.
          <IconButton
            label={t("chat.markMoment")}
            onClick={() => void saveMarker({ t, locale })}
            className="relative hidden size-10 bg-surface-2 [@media(max-height:719px)]:grid"
          >
            <MapPin className="size-4" />
            <KeyTip of="markMomentShortcut" />
          </IconButton>
        )}
        {IS_TAURI && (
          <Button
            onClick={() => void api.openChatWindow().catch(report)}
            title={t("chat.action.popout.title")}
          >
            <PictureInPicture2 className="size-4" /> {t("chat.action.popout")}
          </Button>
        )}
        {!gameChat.available && gameChat.x11 !== null && <ReopenForGame />}
        {gameChat.available && (
          <Button
            variant={gameChat.on ? "primary" : "subtle"}
            className="relative"
            onClick={() => void api.setGameChat(!gameChat.on).catch(report)}
            title={t(GAME_CHAT_TITLE)}
          >
            <Gamepad2 className="size-4" />{" "}
            {t(gameChat.on ? "chat.game.leave" : "chat.game.enter")}
            <KeyTip of="gameChatShortcut" />
          </Button>
        )}
        <Popup
          menu
          label={t("chat.menu")}
          trigger={(button) => (
            <IconButton
              label={t("chat.menu")}
              {...button}
              className="size-10 bg-surface-2"
            >
              <Settings2 className="size-[18px]" />
            </IconButton>
          )}
        >
          {CONFIG_TABS.map(({ id, icon, labelKey }) => (
            <MenuItem key={id} icon={icon} onClick={() => setConfigTab(id)}>
              {t(labelKey)}
            </MenuItem>
          ))}
          <hr className="my-1 border-border-soft" />
          <MenuItem icon={Trash2} onClick={() => clearChat(t)}>
            {t("chat.clear")}
          </MenuItem>
          {connected ? (
            <MenuItem icon={WifiOff} onClick={() => setDisconnecting(true)}>
              {t("chat.action.disconnect")}
            </MenuItem>
          ) : (
            <MenuItem icon={Wifi} onClick={connectChat}>
              {connectLabel}
            </MenuItem>
          )}
        </Popup>
      </header>

      <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-surface">
        <ChatBar
          chat={chat}
          audience={audience}
          connecting={connecting}
          onReconnect={() => void connect()}
          search={search}
          onSearch={setSearch}
          details={
            chat.platforms.length > 0 && (
              <Popup
                label={t("chat.channels.see")}
                align="start"
                className="w-80"
                trigger={(button) => (
                  <IconButton
                    label={t("chat.channels.see")}
                    {...button}
                    className="size-8"
                  >
                    <ChevronDown className="size-4" />
                  </IconButton>
                )}
              >
                {(close) => (
                  <ChannelList
                    platforms={chat.platforms}
                    connected={connected}
                    connectLabel={connectLabel}
                    connecting={connecting}
                    onConnect={() => void connect()}
                  >
                    <Button
                      size="sm"
                      onClick={() => {
                        close();
                        openChannels();
                      }}
                      className="bg-surface-3"
                    >
                      {t("chat.channels.manage")}
                    </Button>
                  </ChannelList>
                )}
              </Popup>
            )
          }
        >
          <QuestionsButton
            filter={chat.filter}
            label={t("questions.tab")}
            on={questions}
            onClick={() => setQuestions(!questions)}
          />
          <AlertsButton
            label={t("chat.alerts.button")}
            on={showAlerts}
            stopped={stopped}
            onClick={() => {
              setQuestions(false);
              setSettings({ chatShowAlertsPanel: !showAlerts });
            }}
          />
        </ChatBar>

        <div className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            <DisconnectedLine
              label={connectLabel}
              connecting={connecting}
              onConnect={connectChat}
            />
            <LiveChatFeed
              search={search ?? undefined}
              platformFilter={chat.filter}
              view={view}
              connected={connected}
              className="flex-1"
              onFontSize={(chatFontSize) => setSettings({ chatFontSize })}
              modLevel={modLevel}
              onModerate={onModerate}
              canReply={canReply}
              onReply={startReply}
              mentionHandles={mentionHandles}
              emptyTitle={
                configured || connected ? undefined : t("chat.status.empty")
              }
              disconnectedHint={t(
                suggestions.length > 0
                  ? "chat.feed.hint.accounts"
                  : !configured
                    ? "chat.feed.hint.setup"
                    : (settings.chatAutoConnect ?? true)
                      ? "chat.status.ready.auto"
                      : "chat.feed.hint.ready",
              )}
              emptyAction={
                <ConnectOffer
                  suggestions={suggestions}
                  configured={configured}
                  connectLabel={connectLabel}
                  connecting={connecting}
                  onConnect={() => void connect()}
                  onChannels={openChannels}
                />
              }
            />
            {IS_TAURI && (
              <ChatComposer
                replyTo={replyTo}
                onReply={setReplyTo}
                inputRef={composerRef}
                onSignIn={canSignIn ? () => setConfigTab("conta") : undefined}
              />
            )}
          </div>
          {questions && (
            <div className="flex w-[45%] max-w-96 shrink-0 border-l border-border-soft">
              <QuestionsPanel
                filter={chat.filter}
                onClose={() => setQuestions(false)}
              />
            </div>
          )}
          {showAlerts && (
            <div className="flex w-80 shrink-0 flex-col border-l border-border-soft">
              {stopped.map((source) => (
                <button
                  key={source}
                  type="button"
                  onClick={() => setConfigTab("alertas")}
                  className="flex min-h-9 shrink-0 items-center gap-2 border-b border-border-soft bg-warn/10 px-3 py-1 text-left text-xs font-semibold text-ink hover:bg-warn/20"
                >
                  <TriangleAlert
                    className="size-4 shrink-0 text-warn"
                    aria-hidden
                  />
                  {t("chat.alerts.sourceDown", { source })}
                </button>
              ))}
              <LiveAlertsFeed
                className="flex-1"
                fontSize={alertFontPreview ?? settings.alertFontSize ?? 14}
              />
            </div>
          )}
        </div>
      </div>

      {configTab && (
        <ChatConfig
          tab={configTab}
          onTab={setConfigTab}
          onClose={() => setConfigTab(null)}
          view={view}
          channelLocked={sharedPlatform}
          onFontPreview={setFontPreview}
          onAlertFontPreview={setAlertFontPreview}
        />
      )}
      {disconnecting && (
        <DisconnectDialog onClose={() => setDisconnecting(false)} />
      )}
    </div>
  );
}
