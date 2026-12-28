import { useState } from "react";
import { Plus, RefreshCw, Wifi, X } from "lucide-react";
import { Button, ExperimentalBadge, PlatformGlyph } from "../../components/ui";
import { bold, useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { ChatPlatform, ChatSource } from "../../lib/types";
import { errMsg, uid } from "../../lib/utils";
import { CHAT_PROVIDERS } from "../../platforms";
import { CHAT_UI } from "../../platforms/ui";
import { ToggleRow } from "./primitives";
import { SourceCard } from "./SourceCard";
import { accountSource, useAccountSuggestions } from "./useAccountSuggestions";
import { useChannelsChanged } from "./useChatPlatforms";
import { useConnectChat } from "./useConnectChat";

/** The channels whose chat Corneta reads. */
export function ChannelsTab() {
  const t = useT();
  const sources = useStore((s) => s.config?.settings.chatSources) ?? [];
  const hasAlertSources = useStore(
    (s) => !!s.config?.settings.alertSources?.length,
  );
  const autoConnect = useStore(
    (s) => s.config?.settings.chatAutoConnect ?? true,
  );
  const setSettings = useStore((s) => s.setSettings);
  const suggestions = useAccountSuggestions(true);
  const changed = useChannelsChanged();
  const { connecting, connect } = useConnectChat();
  const [adding, setAdding] = useState(false);

  const add = (source: ChatSource) =>
    setSettings({ chatSources: [...sources, source] });
  const update = (id: string, patch: Partial<ChatSource>) =>
    setSettings({
      chatSources: sources.map((x) => (x.id === id ? { ...x, ...patch } : x)),
    });
  const remove = async (id: string) => {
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
  const addEmpty = (platform: ChatPlatform) => {
    add({ id: uid("src"), platform, value: "", name: "", enabled: true });
    setAdding(false);
  };

  return (
    <>
      <div className="mb-2 flex items-center justify-between">
        <h4 className="text-xs font-bold uppercase tracking-wide text-ink-faint">
          {t("chat.channels.section")}
        </h4>
        <Button
          variant={adding ? "ghost" : "subtle"}
          size="sm"
          onClick={() => setAdding(!adding)}
        >
          {adding ? <X className="size-3.5" /> : <Plus className="size-3.5" />}
          {adding ? t("chat.common.cancel") : t("chat.channels.add")}
        </Button>
      </div>

      {adding && (
        <div className="mb-2 flex flex-wrap items-center gap-2 rounded-md bg-surface-2 p-2">
          <span className="px-1 text-xs font-bold text-ink-faint">
            {t("chat.channels.which")}
          </span>
          {CHAT_PROVIDERS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => addEmpty(p.id)}
              className="flex min-h-9 items-center gap-1.5 rounded-md bg-surface px-2.5 text-xs font-bold transition-colors hover:bg-surface-3"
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

      {suggestions.length > 0 && (
        <div className="mb-2 flex flex-col gap-1.5 rounded-md bg-surface-2 p-2">
          <span className="px-1 text-xs font-bold text-ink-faint">
            {t("chat.channels.fromAccounts")}
          </span>
          {suggestions.map((channel) => (
            <div
              key={`${channel.platform}:${channel.value}`}
              className="flex items-center gap-2 px-1"
            >
              <PlatformGlyph id={channel.platform} size={18} />
              <span className="min-w-0 flex-1 truncate text-sm">
                {channel.name || channel.value}
              </span>
              <Button size="sm" onClick={() => add(accountSource(channel))}>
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
          {sources.map((source) => (
            <SourceCard
              key={source.id}
              src={source}
              onChange={(patch) => update(source.id, patch)}
              onRemove={() => void remove(source.id)}
            />
          ))}
        </div>
      )}

      {changed && (
        <div
          role="status"
          className="mt-2 flex items-center gap-3 rounded-md bg-surface-2 py-2 pr-2 pl-3 text-sm text-ink-muted"
        >
          <span className="min-w-0 flex-1">{t("chat.channels.pending")}</span>
          <Button
            size="sm"
            loading={connecting}
            onClick={() => void connect()}
            className="bg-surface-3"
          >
            {!connecting && <RefreshCw className="size-3.5" aria-hidden />}{" "}
            {t("chat.action.reconnect")}
          </Button>
        </div>
      )}

      {/* Alert-only setups also auto-connect, so they must expose this toggle. */}
      {(sources.length > 0 || hasAlertSources) && (
        <div className="mt-3 border-t border-border-soft pt-3">
          <ToggleRow
            icon={Wifi}
            label={t("chat.autoconnect.label")}
            hint={t("chat.autoconnect.hint")}
            checked={autoConnect}
            onChange={(v) => setSettings({ chatAutoConnect: v })}
          />
        </div>
      )}

      {CHAT_PROVIDERS.map(({ id }) => {
        const Settings = CHAT_UI[id]?.ChannelSettings;
        return Settings && sources.some((x) => x.platform === id) ? (
          <Settings key={id} />
        ) : null;
      })}
    </>
  );
}
