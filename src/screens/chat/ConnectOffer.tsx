import { Plus, Wifi } from "lucide-react";
import { Button, PlatformGlyph } from "../../components/ui";
import type { AccountChatChannel } from "../../lib/api";
import { useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { accountSource } from "./useAccountSuggestions";

/** The way to start a chat that has nothing to show yet. */
export function ConnectOffer({
  suggestions,
  configured,
  connectLabel,
  connecting,
  onConnect,
  onChannels,
}: {
  /** Channels of the signed-in accounts, which connect in one click. */
  suggestions: readonly AccountChatChannel[];
  configured: boolean;
  connectLabel: string;
  connecting: boolean;
  onConnect: () => void;
  onChannels: () => void;
}) {
  const t = useT();
  const setSettings = useStore((s) => s.setSettings);
  if (suggestions.length > 0) {
    const connectAccounts = () => {
      const sources = useStore.getState().config?.settings.chatSources ?? [];
      setSettings({
        chatSources: [...sources, ...suggestions.map(accountSource)],
      });
      onConnect();
    };
    return (
      <div className="flex flex-col items-center gap-3">
        <ul className="w-72 rounded-lg bg-surface-2 px-3 text-left">
          {suggestions.map((channel) => (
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
          onClick={connectAccounts}
        >
          {!connecting && <Wifi className="size-4" />}{" "}
          {t("chat.feed.accounts.connect")}
        </Button>
        <button
          type="button"
          onClick={onChannels}
          className="inline-flex min-h-8 items-center text-sm font-bold text-brass hover:underline"
        >
          {t("chat.feed.accounts.other")}
        </button>
      </div>
    );
  }
  return configured ? (
    <Button variant="primary" loading={connecting} onClick={onConnect}>
      {!connecting && <Wifi className="size-4" />} {connectLabel}
    </Button>
  ) : (
    <Button variant="primary" onClick={onChannels}>
      <Plus className="size-4" /> {t("chat.channels.add")}
    </Button>
  );
}
