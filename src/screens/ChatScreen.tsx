import { useChatStore } from "../lib/store/chat";
import * as RTabs from "@radix-ui/react-tabs";
import { useConfirm } from "../lib/useConfirm";
import { GAME_CHAT_TITLE } from "../lib/gameChat";
import { useGameChat } from "../lib/useGameChat";
import {
  AtSign,
  BadgeCheck,
  Bell,
  Clock,
  Eye,
  Gamepad2,
  LogIn,
  MapPin,
  PictureInPicture2,
  Plus,
  RefreshCw,
  Settings2,
  Smile,
  Trash2,
  TriangleAlert,
  Tv2,
  Wifi,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type ChatView } from "../components/ChatFeed";
import { AudienceDetails } from "../components/AudienceDetails";
import { LegalLink } from "../components/legal";
import { Modal } from "../components/Modal";
import { ChatComposer } from "./chat/ChatComposer";
import { DisconnectChat } from "./chat/DisconnectChat";
import { ReopenForGame } from "./chat/ReopenForGame";
import { QuestionsPanel } from "./chat/QuestionsPanel";
import { useQuestions } from "./chat/questionSession";
import { MessagesSquare, Headphones } from "lucide-react";
import { Slider } from "../components/Slider";
import { Tooltip } from "../components/Tooltip";
import {
  Button,
  Card,
  ExperimentalBadge,
  PlatformGlyph,
  SectionTitle,
} from "../components/ui";
import { api, IS_TAURI, type AccountChatChannel } from "../lib/api";
import { saveMarker } from "../lib/saveMarker";
import { sameChatChannel } from "../lib/chatChannel";
import { audienceTooltip, audienceTotal, showAudience } from "../lib/audience";
import { useChatActions } from "./chat/useChatActions";
import { bold, useI18n } from "../lib/i18n";
import { legalUrl } from "../lib/legal";
import { useStore } from "../lib/store";
import { toast } from "../lib/toast";
import type {
  AlertSource,
  AlertSourceKind,
  ChatPlatform,
  ChatSource,
} from "../lib/types";
import { cn, errMsg, uid } from "../lib/utils";
import { AlertSourceCard } from "./chat/AlertSourceCard";
import {
  ALERT_META,
  alertSourceLabel,
  CONFIG_TABS,
  ConfigTab,
  statusDot,
  statusExplain,
  statusLabel,
} from "./chat/constants";
import { OverlayCard } from "./chat/OverlaySettings";
import { FilterChip, splitAt, ToggleRow } from "./chat/primitives";
import { SourceCard } from "./chat/SourceCard";
import { ModeChips } from "./chat/ChatSide";
import {
  ACCOUNT_PLATFORMS,
  ACCOUNT_PROVIDERS,
  CHAT_PLATFORMS,
  CHAT_PROVIDERS,
  chatProvider,
} from "../platforms";
import { ACCOUNT_UI, accountPanels, CHAT_UI } from "../platforms/ui";
import {
  AlertCountLabel,
  LiveAlertsFeed,
  LiveChatFeed,
} from "./chat/LiveFeeds";

export function ChatScreen() {
  const { t, fmt, locale } = useI18n();
  const config = useStore((s) => s.config);
  const setSettings = useStore((s) => s.setSettings);
  const connected = useStore((s) => s.chatConnected);
  const statuses = useStore((s) => s.chatStatuses);
  const chatSide = useStore((s) => s.chatSide);
  const connectChat = useStore((s) => s.connectChat);

  const clearChat = useStore((s) => s.clearChat);
  const clearAlerts = useStore((s) => s.clearAlerts);
  const viewers = useStore((s) => s.viewers);
  const isLive = useStore((s) => s.snapshot.state === "live");
  const [marking, setMarking] = useState(false);
  const setAlertToken = useStore((s) => s.setAlertToken);
  const alertStatuses = useStore((s) => s.alertStatuses);
  const chatLogin = useStore((s) => s.chatLogin);
  const oauthBrokerError = useStore((s) => s.oauthBrokerError);
  const chatConfigRequest = useStore((s) => s.chatConfigRequest);
  const requestChatConfig = useStore((s) => s.requestChatConfig);

  const [showConfig, setShowConfig] = useState(false);
  const [configTab, setConfigTab] = useState<ConfigTab>("canais");
  const [adding, setAdding] = useState(false);
  const [addingAlert, setAddingAlert] = useState(false);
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
    sendableSources,
  } = useChatActions();
  const [connecting, setConnecting] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const clearChatStep = useConfirm();
  const gameChat = useGameChat();
  const clearAlertsStep = useConfirm();
  const [alertPulse, setAlertPulse] = useState(false);
  useEffect(() => {
    if (!alertPulse) return;
    const timer = setTimeout(() => setAlertPulse(false), 3000);
    return () => clearTimeout(timer);
  }, [alertPulse]);
  const [filter, setFilter] = useState<Record<ChatPlatform, boolean>>(
    () =>
      Object.fromEntries(CHAT_PLATFORMS.map((p) => [p, true])) as Record<
        ChatPlatform,
        boolean
      >,
  );

  useEffect(() => {
    if (chatConfigRequest) {
      setConfigTab(chatConfigRequest as ConfigTab);
      setShowConfig(true);
      requestChatConfig(null);
    }
  }, [chatConfigRequest, requestChatConfig]);

  const [questionsOpen, setQuestionsOpen] = useState(false);
  const listening = useQuestions((s) => s.listening.enabled);
  const showAlerts =
    !questionsOpen && (config?.settings.chatShowAlertsPanel ?? false);
  // Do not auto-open on new alerts: reflow would interrupt reading during a live stream.
  // Watch the store directly so each alert does not re-render this whole screen.
  const showAlertsRef = useRef(showAlerts);
  useEffect(() => {
    showAlertsRef.current = showAlerts;
  }, [showAlerts]);
  useEffect(
    () =>
      useChatStore.subscribe((state, previous) => {
        if (
          state.alertsReceived > previous.alertsReceived &&
          !showAlertsRef.current
        )
          setAlertPulse(true);
      }),
    [],
  );

  // Preview the font size while dragging; the setting is saved once when the drag ends.
  const [fontPreview, setFontPreview] = useState<number | null>(null);
  const [alertFontPreview, setAlertFontPreview] = useState<number | null>(null);

  const [accountChannels, setAccountChannels] = useState<AccountChatChannel[]>(
    [],
  );
  const channelsTabOpen = showConfig && configTab === "canais";
  const sourceCount = useStore(
    (state) => state.config?.settings.chatSources?.length ?? 0,
  );
  // A login or logout changes which account channels can be suggested.
  const loginStates = ACCOUNT_PLATFORMS.map((p) => chatLogin[p].state).join();
  // The empty chat offers the signed-in accounts' channels, so they load before any setup too.
  const needsAccountChannels = channelsTabOpen || sourceCount === 0;
  useEffect(() => {
    if (!needsAccountChannels) return;
    let cancelled = false;
    api.accountChatChannels().then(
      (channels) => {
        if (!cancelled) setAccountChannels(channels);
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [needsAccountChannels, loginStates]);
  if (!config) return null;
  const s = config.settings;
  const sources = s.chatSources ?? [];
  const hasDup = (() => {
    const seen = new Set<string>();
    for (const x of sources)
      if (x.enabled) {
        if (seen.has(x.platform)) return true;
        seen.add(x.platform);
      }
    return false;
  })();
  const view: ChatView = {
    emotes: s.chatShowEmotes ?? true,
    badges: s.chatShowBadges ?? true,
    platform: s.chatShowPlatform ?? true,
    source: (s.chatShowSource ?? false) || hasDup,
    timestamps: s.chatShowTimestamps ?? false,
    fontSize: fontPreview ?? s.chatFontSize ?? 14,
  };
  const alertSources = s.alertSources ?? [];
  const configured =
    sources.some((x) => x.enabled && x.value.trim()) ||
    alertSources.some((x) => x.enabled && x.hasToken);
  const downAlertSources = Object.entries(alertStatuses)
    .filter(([, x]) => x.status === "error" || x.status === "disconnected")
    .map(([name]) => alertSourceLabel(name));
  const feedPlatforms = [
    ...new Set(
      sources.filter((x) => x.enabled && x.value.trim()).map((x) => x.platform),
    ),
  ];
  const showFilters = feedPlatforms.length > 1;
  const platformFilter =
    !showFilters || feedPlatforms.every((platform) => filter[platform])
      ? null
      : filter;

  const accountSuggestions = accountChannels.filter(
    (channel) =>
      !sources.some(
        (source) =>
          source.platform === channel.platform &&
          [channel.value, ...channel.aliases].some((spelling) =>
            sameChatChannel(channel.platform, source.value, spelling),
          ),
      ),
  );
  const addAccountSource = (channel: AccountChatChannel) =>
    setSettings({
      chatSources: [
        ...sources,
        {
          id: uid("src"),
          platform: channel.platform,
          value: channel.value,
          name: channel.name,
          enabled: true,
        },
      ],
    });

  const addSource = (platform: ChatPlatform) =>
    setSettings({
      chatSources: [
        ...sources,
        { id: uid("src"), platform, value: "", name: "", enabled: true },
      ],
    });
  const updateSource = (id: string, patch: Partial<ChatSource>) =>
    setSettings({
      chatSources: sources.map((x) => (x.id === id ? { ...x, ...patch } : x)),
    });
  const removeSource = async (id: string) => {
    try {
      await useStore.getState().clearChatSendToken(id);
      const current = useStore.getState().config?.settings.chatSources ?? [];
      setSettings({
        chatSources: current.filter((source) => source.id !== id),
      });
    } catch (error) {
      toast.error(errMsg(error));
    }
  };

  const addAlertSource = (kind: AlertSourceKind) =>
    setSettings({
      alertSources: [
        ...alertSources,
        { id: uid("alert"), kind, name: "", enabled: true },
      ],
    });
  const updateAlertSource = (id: string, patch: Partial<AlertSource>) =>
    setSettings({
      alertSources: alertSources.map((x) =>
        x.id === id ? { ...x, ...patch } : x,
      ),
    });
  const removeAlertSource = async (id: string) => {
    try {
      await useStore.getState().clearAlertToken(id);
      const current = useStore.getState().config?.settings.alertSources ?? [];
      setSettings({
        alertSources: current.filter((source) => source.id !== id),
      });
    } catch (error) {
      toast.error(errMsg(error));
    }
  };

  // Accounts whose login matters here: the user has a chat channel on that platform.
  const accountsWithChannel = ACCOUNT_PROVIDERS.filter((account) =>
    sources.some((x) => chatProvider(x.platform)?.account === account.id),
  );
  const canLoginSomewhere = accountsWithChannel.some(
    (account) => ACCOUNT_UI[account.id]?.setupAvailable,
  );
  const listedAccounts = accountPanels(sources, chatLogin);

  const doConnect = async () => {
    if (IS_TAURI && !configured) {
      setConfigTab("canais");
      setShowConfig(true);
      return;
    }
    setConnecting(true);
    try {
      await connectChat(t);
    } catch {
      toast.error(t("chat.error.connect"));
    } finally {
      setConnecting(false);
    }
  };
  // The accounts signed in for the platforms already name the channels, so the empty chat offers
  // them in one click instead of sending the user to the channel settings.
  const offerAccounts = !configured && accountSuggestions.length > 0;
  const connectAccounts = async () => {
    setSettings({
      chatSources: [
        ...sources,
        ...accountSuggestions.map((channel) => ({
          id: uid("src"),
          platform: channel.platform,
          value: channel.value,
          name: channel.name,
          enabled: true,
        })),
      ],
    });
    setConnecting(true);
    try {
      await connectChat(t);
    } catch {
      toast.error(t("chat.error.connect"));
    } finally {
      setConnecting(false);
    }
  };
  // Restart source generations and alerts without clearing message history.
  const hasErrored = Object.values(statuses).some((x) => x.status === "error");
  const reconnect = async () => {
    setReconnecting(true);
    try {
      await connectChat(t);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setReconnecting(false);
    }
  };

  const [privacyBefore, privacyAfter] = splitAt(
    t("chat.account.privacy.text"),
    "{link}",
  );

  return (
    <div className="mx-auto flex max-w-5xl flex-col">
      <SectionTitle
        title={t("chat.header.title")}
        subtitle={t("chat.header.subtitle")}
        right={
          <div className="flex items-center gap-2">
            {IS_TAURI && (
              <Button
                variant="subtle"
                size="sm"
                onClick={() =>
                  void api
                    .openChatWindow()
                    .catch((error: unknown) => toast.error(errMsg(error)))
                }
                title={t("chat.action.popout.title")}
              >
                <PictureInPicture2 className="size-4" />{" "}
                {t("chat.action.popout")}
              </Button>
            )}
            {!gameChat.available && gameChat.x11 !== null && <ReopenForGame />}
            {gameChat.available && (
              <Button
                variant={gameChat.on ? "primary" : "subtle"}
                size="sm"
                onClick={() =>
                  void api
                    .setGameChat(!gameChat.on)
                    .catch((error: unknown) => toast.error(errMsg(error)))
                }
                title={t(GAME_CHAT_TITLE)}
              >
                <Gamepad2 className="size-4" />{" "}
                {t(gameChat.on ? "chat.game.leave" : "chat.game.enter")}
              </Button>
            )}
            {connected ? (
              <DisconnectChat />
            ) : (
              <Button
                variant="primary"
                size="sm"
                loading={connecting}
                onClick={() => void doConnect()}
                title={
                  IS_TAURI && !configured
                    ? t("chat.action.connect.needChannel")
                    : undefined
                }
              >
                {!connecting && <Wifi className="size-4" />} {connectLabel}
              </Button>
            )}
          </div>
        }
      />

      <Card className="mb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {Object.keys(statuses).length === 0 ? (
              <span className="text-sm font-semibold text-ink-muted">
                {connected
                  ? t("chat.status.connecting")
                  : configured
                    ? (s.chatAutoConnect ?? true)
                      ? t("chat.status.ready.auto")
                      : t("chat.status.ready")
                    : t("chat.status.empty")}
              </span>
            ) : (
              Object.entries(statuses).map(([key, st]) => (
                <Tooltip
                  key={key}
                  content={t("chat.status.tooltip", {
                    source: st.source,
                    explain: statusExplain(t, st.platform, st.status),
                  })}
                >
                  <button
                    type="button"
                    className="flex cursor-help items-center gap-1.5 text-sm"
                  >
                    <PlatformGlyph id={st.platform as ChatPlatform} size={16} />
                    <span
                      className={cn(
                        "size-2 rounded-full",
                        statusDot(st.status),
                      )}
                      aria-hidden
                    />
                    <span className="text-ink-muted">{st.source}</span>
                    <ModeChips modes={chatSide[key]?.modes} />
                    {st.status !== "connected" ? (
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                        {statusLabel(t, st.status)}
                      </span>
                    ) : (
                      <span className="sr-only">
                        {statusLabel(t, st.status)}
                      </span>
                    )}
                  </button>
                </Tooltip>
              ))
            )}
            {connected && hasErrored && (
              <Button
                variant="subtle"
                size="sm"
                loading={reconnecting}
                onClick={() => void reconnect()}
                title={t("chat.action.reconnect.title")}
              >
                {!reconnecting && <RefreshCw className="size-3.5" />}{" "}
                {t("chat.action.reconnect")}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-3">
            {showAudience(viewers) && (s.chatShowViewers ?? true) && (
              <button
                type="button"
                onClick={() => {
                  setSettings({ chatShowViewers: false });
                  toast.action(
                    t("chat.viewers.hidden"),
                    t("chat.viewers.undo"),
                    () => setSettings({ chatShowViewers: true }),
                  );
                }}
                className="flex items-center gap-1.5 text-sm font-bold text-ink-muted transition-colors hover:text-ink"
                title={
                  audienceTooltip(viewers.items, { t, fmt }) +
                  "\n" +
                  t("chat.viewers.tooltip.hide")
                }
              >
                <Eye className="size-4 text-brass" />
                {t("chat.viewers.count", { n: audienceTotal(viewers, fmt) })}
              </button>
            )}
            <Button
              variant={configured ? "ghost" : "primary"}
              size="sm"
              onClick={() => setShowConfig(true)}
            >
              <Settings2 className="size-4" /> {t("chat.action.configure")}
            </Button>
          </div>
        </div>
        {(s.chatShowViewers ?? true) && (
          <AudienceDetails items={viewers.items} />
        )}
      </Card>

      {showConfig && (
        <Modal
          title={t("chat.config.title")}
          onClose={() => setShowConfig(false)}
          className="max-w-2xl rounded-xl bg-surface p-5 pop"
        >
          <div className="mb-4 flex items-center justify-between">
            <h3 id="chatcfg-title" className="text-xl">
              {t("chat.config.title")}
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowConfig(false)}
              aria-label={t("encoding.close")}
            >
              <X className="size-4" />
            </Button>
          </div>
          <RTabs.Root
            value={configTab}
            onValueChange={(v) => setConfigTab(v as ConfigTab)}
          >
            <RTabs.List className="mb-4 flex flex-wrap gap-2">
              {CONFIG_TABS.map((tab) => {
                const Icon = tab.icon;
                return (
                  <RTabs.Trigger
                    key={tab.id}
                    value={tab.id}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 font-display text-sm font-bold transition",
                      "bg-surface-2 text-ink-muted hover:bg-surface-3 hover:text-ink",
                      "data-[state=active]:bg-brass data-[state=active]:text-brass-ink data-[state=active]:pop-brass",
                    )}
                  >
                    <Icon className="size-4" strokeWidth={2.4} />{" "}
                    {t(tab.labelKey)}
                  </RTabs.Trigger>
                );
              })}
            </RTabs.List>

            <RTabs.Content value="canais">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-ink-faint">
                    {t("chat.channels.section")}
                  </span>
                  <Button
                    variant={adding ? "ghost" : "subtle"}
                    size="sm"
                    onClick={() => setAdding((v) => !v)}
                  >
                    {adding ? (
                      <X className="size-3.5" />
                    ) : (
                      <Plus className="size-3.5" />
                    )}
                    {adding ? t("chat.common.cancel") : t("chat.channels.add")}
                  </Button>
                </div>

                {adding && (
                  <div className="mb-2 flex flex-wrap items-center gap-2 rounded-md bg-surface-2 p-2">
                    <span className="px-1 text-[11px] font-bold uppercase tracking-wide text-ink-faint">
                      {t("chat.channels.which")}
                    </span>
                    {CHAT_PROVIDERS.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          addSource(p.id);
                          setAdding(false);
                        }}
                        className="flex items-center gap-1.5 rounded-md bg-surface px-2.5 py-1.5 text-xs font-bold ring-1 ring-border transition hover:-translate-y-px hover:text-ink"
                      >
                        <PlatformGlyph id={p.id} size={18} />
                        {p.name}
                        {p.experimental && (
                          <ExperimentalBadge className="ml-0.5 scale-90" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {accountSuggestions.length > 0 && (
                  <div className="mb-2 flex flex-col gap-1.5 rounded-md bg-surface-2 p-2">
                    <span className="px-1 text-[11px] font-bold uppercase tracking-wide text-ink-faint">
                      {t("chat.channels.fromAccounts")}
                    </span>
                    {accountSuggestions.map((channel) => (
                      <div
                        key={`${channel.platform}:${channel.value}`}
                        className="flex items-center gap-2 px-1"
                      >
                        <PlatformGlyph id={channel.platform} size={18} />
                        <span className="min-w-0 flex-1 truncate text-sm">
                          {channel.name || channel.value}
                        </span>
                        <Button
                          variant="subtle"
                          size="sm"
                          onClick={() => addAccountSource(channel)}
                        >
                          <Plus className="size-3.5" />{" "}
                          {t("chat.channels.fromAccounts.add")}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {sources.length === 0 ? (
                  <div className="rounded-md border-2 border-dashed border-border bg-surface-2 px-3 py-5 text-center text-sm text-ink-muted">
                    {bold(t, "chat.channels.empty")}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {sources.map((src) => (
                      <SourceCard
                        key={src.id}
                        src={src}
                        onChange={(p) => updateSource(src.id, p)}
                        onRemove={() => removeSource(src.id)}
                      />
                    ))}
                  </div>
                )}

                {/* Alert-only setups also auto-connect, so they must expose this toggle. */}
                {(sources.length > 0 || alertSources.length > 0) && (
                  <div className="mt-3 border-t border-border-soft pt-3">
                    <ToggleRow
                      icon={Wifi}
                      label={t("chat.autoconnect.label")}
                      hint={t("chat.autoconnect.hint")}
                      checked={s.chatAutoConnect ?? true}
                      onChange={(v) => setSettings({ chatAutoConnect: v })}
                    />
                  </div>
                )}

                {CHAT_PROVIDERS.map((p) => {
                  const Settings = CHAT_UI[p.id]?.ChannelSettings;
                  return Settings &&
                    sources.some((x) => x.platform === p.id) ? (
                    <Settings key={p.id} />
                  ) : null;
                })}
              </div>
            </RTabs.Content>

            <RTabs.Content value="alertas">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-ink-faint">
                    {t("chat.alertsrc.section")}
                  </span>
                  <Button
                    variant={addingAlert ? "ghost" : "subtle"}
                    size="sm"
                    onClick={() => setAddingAlert((v) => !v)}
                  >
                    {addingAlert ? (
                      <X className="size-3.5" />
                    ) : (
                      <Plus className="size-3.5" />
                    )}
                    {addingAlert
                      ? t("chat.common.cancel")
                      : t("chat.alertsrc.add")}
                  </Button>
                </div>
                <p className="mb-2 text-[11px] text-ink-faint">
                  {bold(t, "chat.alertsrc.lede")}
                </p>

                {addingAlert && (
                  <div className="mb-2 flex flex-wrap items-center gap-2 rounded-md bg-surface-2 p-2">
                    <span className="px-1 text-[11px] font-bold uppercase tracking-wide text-ink-faint">
                      {t("chat.channels.which")}
                    </span>
                    {(["streamlabs", "streamelements"] as const).map((k) => (
                      <button
                        key={k}
                        onClick={() => {
                          addAlertSource(k);
                          setAddingAlert(false);
                        }}
                        className="flex items-center gap-1.5 rounded-md bg-surface px-2.5 py-1.5 text-xs font-bold ring-1 ring-border transition hover:-translate-y-px hover:text-ink"
                      >
                        <Bell className="size-3.5 text-brass" />
                        {ALERT_META[k].label}
                      </button>
                    ))}
                  </div>
                )}

                {alertSources.length === 0 ? (
                  <div className="rounded-md border-2 border-dashed border-border bg-surface-2 px-3 py-4 text-center text-xs text-ink-muted">
                    {bold(t, "chat.alertsrc.empty")}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {alertSources.map((src) => (
                      <AlertSourceCard
                        key={src.id}
                        src={src}
                        status={
                          alertStatuses[src.name.trim() || src.kind]?.status
                        }
                        onChange={(p) => updateAlertSource(src.id, p)}
                        onRemove={() => removeAlertSource(src.id)}
                        onToken={(token) => setAlertToken(src.id, token)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </RTabs.Content>

            <RTabs.Content value="overlays">
              <OverlayCard settings={s} setSettings={setSettings} />
            </RTabs.Content>

            <RTabs.Content value="conta">
              {!IS_TAURI ? (
                <p className="text-xs text-ink-muted">
                  {t("chat.account.desktopOnly")}
                </p>
              ) : listedAccounts.length === 0 ? (
                <p className="text-xs text-ink-muted">
                  {bold(t, "chat.account.needChannel")}
                </p>
              ) : (
                <>
                  {oauthBrokerError && (
                    <p className="mb-2 rounded-md border-2 border-warn/40 bg-warn/10 px-3 py-2 text-[11px] leading-relaxed text-ink-muted">
                      {t("chat.account.brokerError", {
                        error: oauthBrokerError,
                      })}
                    </p>
                  )}
                  {/* Keep data-use disclosure visible during authorization. */}
                  <p className="mb-2 text-[11px] leading-relaxed text-ink-faint">
                    {privacyBefore}
                    <LegalLink href={legalUrl(locale, "privacy")}>
                      {t("chat.account.privacy.link")}
                    </LegalLink>
                    {privacyAfter}
                  </p>
                  <div className="flex flex-col gap-2">
                    {listedAccounts.map((id) => {
                      const Panel = ACCOUNT_UI[id]?.AccountPanel;
                      return Panel && <Panel key={id} />;
                    })}
                  </div>
                  <p className="mt-3 text-[11px] text-ink-faint">
                    {bold(t, "chat.account.footer")}
                  </p>
                </>
              )}
            </RTabs.Content>

            <RTabs.Content value="exibicao">
              <div>
                <span className="mb-2 block text-xs font-bold uppercase tracking-wide text-ink-faint">
                  {t("chat.display.section")}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <ToggleRow
                    icon={Smile}
                    label={t("chat.display.emotes")}
                    hint={t("chat.display.emotes.hint")}
                    checked={view.emotes}
                    onChange={(v) => setSettings({ chatShowEmotes: v })}
                  />
                  <ToggleRow
                    icon={BadgeCheck}
                    label={t("chat.display.badges")}
                    hint={t("chat.display.badges.hint")}
                    checked={view.badges}
                    onChange={(v) => setSettings({ chatShowBadges: v })}
                  />
                  <ToggleRow
                    icon={Tv2}
                    label={t("chat.display.platform")}
                    hint={t("chat.display.platform.hint")}
                    checked={view.platform}
                    onChange={(v) => setSettings({ chatShowPlatform: v })}
                  />
                  <ToggleRow
                    icon={AtSign}
                    label={t("chat.display.source")}
                    hint={t("chat.display.source.hint")}
                    checked={view.source}
                    onChange={(v) => setSettings({ chatShowSource: v })}
                  />
                  <ToggleRow
                    icon={Clock}
                    label={t("chat.display.timestamps")}
                    hint={t("chat.display.timestamps.hint")}
                    checked={view.timestamps}
                    onChange={(v) => setSettings({ chatShowTimestamps: v })}
                  />
                  <ToggleRow
                    icon={Eye}
                    label={t("chat.display.viewers")}
                    hint={t("chat.display.viewers.hint")}
                    checked={s.chatShowViewers ?? true}
                    onChange={(v) => setSettings({ chatShowViewers: v })}
                  />
                </div>
                <div className="mt-3 flex items-center gap-3 border-t border-border-soft pt-3">
                  <span className="shrink-0 text-sm font-semibold text-ink-muted">
                    {t("chat.display.chatFontSize")}
                  </span>
                  <Slider
                    className="ml-auto max-w-52 flex-1"
                    value={s.chatFontSize ?? 14}
                    min={8}
                    max={44}
                    onChange={(v) => setSettings({ chatFontSize: v })}
                    onPreview={setFontPreview}
                    suffix="px"
                    aria-label={t("chat.display.chatFontSize")}
                  />
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <span className="shrink-0 text-sm font-semibold text-ink-muted">
                    {t("chat.display.alertFontSize")}
                  </span>
                  <Slider
                    className="ml-auto max-w-52 flex-1"
                    value={s.alertFontSize ?? 14}
                    min={8}
                    max={44}
                    onChange={(v) => setSettings({ alertFontSize: v })}
                    onPreview={setAlertFontPreview}
                    suffix="px"
                    aria-label={t("chat.display.alertFontSize")}
                  />
                </div>
              </div>
            </RTabs.Content>
          </RTabs.Root>
        </Modal>
      )}

      <div className="mb-2 flex flex-wrap items-center gap-2">
        {showFilters && (
          <span className="text-xs font-bold text-ink-muted">
            {t("chat.feed.see")}
          </span>
        )}
        {showFilters &&
          feedPlatforms.map((p) => {
            const platStatuses = Object.values(statuses).filter(
              (st) => st.platform === p,
            );
            const worst = platStatuses.find((st) => st.status === "error")
              ? "error"
              : platStatuses.find((st) => st.status === "connecting")
                ? "connecting"
                : platStatuses.find((st) => st.status === "connected")
                  ? "connected"
                  : null;
            const platViewers = viewers.items
              .filter(
                (item) =>
                  item.platform === p &&
                  typeof item.viewers === "number" &&
                  item.viewers > 0,
              )
              .reduce((sum, item) => sum + (item.viewers ?? 0), 0);
            return (
              <FilterChip
                key={p}
                id={p}
                label={chatProvider(p)?.name ?? p}
                on={filter[p]}
                dotClass={worst ? statusDot(worst) : undefined}
                viewers={
                  (s.chatShowViewers ?? true) && platViewers > 0
                    ? fmt.num(platViewers)
                    : null
                }
                onClick={() => setFilter((f) => ({ ...f, [p]: !f[p] }))}
              />
            );
          })}
        {isLive && (
          <Button
            variant="subtle"
            size="sm"
            loading={marking}
            disabled={marking}
            title={t("chat.markMoment.title")}
            onClick={() => {
              if (marking) return;
              setMarking(true);
              void saveMarker({ t, locale }).finally(() => setMarking(false));
            }}
          >
            {!marking && <MapPin className="size-3.5 text-brass" />}{" "}
            {t("chat.markMoment")}
          </Button>
        )}
        <Button
          className="ml-auto"
          variant={questionsOpen ? "primary" : "ghost"}
          size="sm"
          aria-expanded={questionsOpen}
          onClick={() => setQuestionsOpen(!questionsOpen)}
        >
          {listening ? (
            <Headphones className="size-4" />
          ) : (
            <MessagesSquare className="size-4" />
          )}
          {t("questions.title")}
          {listening && (
            <span className="sr-only">{t("questions.active")}</span>
          )}
        </Button>
        <Button
          variant={showAlerts ? "primary" : "ghost"}
          size="sm"
          aria-expanded={showAlerts}
          className={cn(alertPulse && "animate-pulse text-brass")}
          onClick={() => {
            setAlertPulse(false);
            setQuestionsOpen(false);
            setSettings({ chatShowAlertsPanel: !showAlerts });
          }}
          title={alertPulse ? t("chat.alerts.newPulse") : undefined}
        >
          <Bell className="size-4" />{" "}
          <AlertCountLabel>
            {(n) =>
              n > 0
                ? t("chat.alerts.button.count", { n })
                : t("chat.alerts.button")
            }
          </AlertCountLabel>
        </Button>
        <Button
          variant={clearChatStep.armed ? "danger" : "ghost"}
          size="sm"
          onClick={() => {
            if (!clearChatStep.confirm()) return;
            clearChat();
          }}
        >
          <Trash2 className="size-4" />{" "}
          {clearChatStep.armed ? t("chat.clear.confirm") : t("chat.clear")}
        </Button>
      </div>

      <div
        className={cn(
          "flex min-h-0 flex-1 gap-3",
          questionsOpen
            ? "flex-col-reverse @min-[46rem]:flex-row"
            : "flex-col @min-[60rem]:flex-row",
        )}
      >
        <Card
          className={cn(
            "flex h-[clamp(20rem,55vh,52rem)] min-h-0 min-w-0 flex-col overflow-hidden p-0",
            questionsOpen ? "@min-[46rem]:flex-1" : "@min-[60rem]:flex-1",
          )}
        >
          <LiveChatFeed
            searchable
            platformFilter={platformFilter}
            view={view}
            connected={connected}
            className="flex-1"
            onFontSize={(n) => setSettings({ chatFontSize: n })}
            modLevel={modLevel}
            onModerate={onModerate}
            canReply={canReply}
            onReply={startReply}
            mentionHandles={mentionHandles}
            disconnectedHint={
              configured
                ? t("chat.feed.hint.ready")
                : offerAccounts
                  ? t("chat.feed.hint.accounts")
                  : t("chat.feed.hint.setup")
            }
            emptyAction={
              offerAccounts ? (
                <div className="flex flex-col items-center gap-3">
                  <ul className="w-72 rounded-lg bg-surface-2 px-3 text-left">
                    {accountSuggestions.map((channel) => (
                      <li
                        key={`${channel.platform}:${channel.value}`}
                        className="flex items-center gap-2.5 border-b border-border-soft py-2.5 last:border-0"
                      >
                        <PlatformGlyph id={channel.platform} size={26} />
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                          {channel.name || channel.value}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    variant="primary"
                    loading={connecting}
                    onClick={() => void connectAccounts()}
                  >
                    {!connecting && <Wifi className="size-4" />}{" "}
                    {t("chat.feed.accounts.connect")}
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfigTab("canais");
                      setShowConfig(true);
                    }}
                    className="inline-flex min-h-6 items-center text-xs font-bold text-brass hover:underline"
                  >
                    {t("chat.feed.accounts.other")}
                  </button>
                </div>
              ) : configured ? (
                <Button
                  variant="primary"
                  size="sm"
                  loading={connecting}
                  onClick={() => void doConnect()}
                >
                  {!connecting && <Wifi className="size-4" />} {connectLabel}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setConfigTab("canais");
                    setShowConfig(true);
                  }}
                >
                  <Plus className="size-4" /> {t("chat.channels.add")}
                </Button>
              )
            }
          />
        </Card>
        {questionsOpen && (
          <div className="grid h-[clamp(20rem,55vh,52rem)] min-w-0 shrink-0 grid-rows-[minmax(0,1fr)] @min-[46rem]:w-[45%] @min-[60rem]:w-[24rem]">
            <QuestionsPanel
              filter={platformFilter}
              onClose={() => setQuestionsOpen(false)}
            />
          </div>
        )}
        {showAlerts && (
          <Card className="flex h-64 min-w-0 shrink-0 @min-[60rem]:h-[clamp(20rem,55vh,52rem)] @min-[60rem]:w-72 flex-col overflow-hidden p-0">
            <div className="flex items-center justify-between border-b-2 border-border-soft px-3 py-2">
              <span className="flex items-center gap-1.5 font-display text-sm font-extrabold">
                <Bell className="size-4 text-brass" /> {t("chat.alerts.button")}
              </span>
              <button
                onClick={() => {
                  if (!clearAlertsStep.confirm()) return;
                  clearAlerts();
                }}
                className={cn(
                  "grid h-8 min-w-8 place-items-center rounded px-1 text-xs font-bold transition-colors",
                  clearAlertsStep.armed
                    ? "text-bad"
                    : "text-ink-faint hover:text-bad",
                )}
                title={
                  clearAlertsStep.armed
                    ? t("chat.alerts.clear.confirmTitle")
                    : t("chat.alerts.clear.title")
                }
                aria-label={
                  clearAlertsStep.armed
                    ? undefined
                    : t("chat.alerts.clear.title")
                }
              >
                {clearAlertsStep.armed ? (
                  t("chat.alerts.clear.confirmLabel")
                ) : (
                  <Trash2 className="size-3.5" />
                )}
              </button>
            </div>
            {downAlertSources.length > 0 && (
              <div
                role="status"
                className="flex flex-col gap-1 border-b-2 border-border-soft bg-warn/10 px-3 py-1.5 text-[11px] text-ink-muted"
              >
                {downAlertSources.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      setConfigTab("alertas");
                      setShowConfig(true);
                    }}
                    className="flex items-start gap-1.5 text-left font-semibold hover:underline"
                  >
                    <TriangleAlert className="mt-px size-3.5 shrink-0 text-warn" />
                    <span>{t("chat.alerts.sourceDown", { source: name })}</span>
                  </button>
                ))}
              </div>
            )}
            <LiveAlertsFeed
              className="flex-1"
              fontSize={alertFontPreview ?? s.alertFontSize ?? 14}
            />
          </Card>
        )}
      </div>

      {IS_TAURI && (
        <ChatComposer
          replyTo={replyTo}
          onReply={setReplyTo}
          inputRef={composerRef}
        />
      )}

      {IS_TAURI && sendableSources.length === 0 && canLoginSomewhere && (
        <button
          onClick={() => {
            setConfigTab("conta");
            setShowConfig(true);
          }}
          className="mt-3 flex w-full items-center gap-2 rounded-md bg-surface-2 px-3 py-2 text-sm text-ink-muted ring-1 ring-border transition-colors hover:text-ink"
        >
          <LogIn className="size-4 shrink-0 text-brass" />
          <span>{bold(t, "chat.login.prompt")}</span>
          <span className="ml-auto shrink-0 text-xs font-bold text-brass">
            {t("chat.login.prompt.cta")}
          </span>
        </button>
      )}
    </div>
  );
}
