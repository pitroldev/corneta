import { useEffect, useMemo, useState } from "react";
import { api, type AccountChatChannel } from "../../lib/api";
import { sameChatChannel } from "../../lib/chatChannel";
import { useStore } from "../../lib/store";
import type { ChatSource } from "../../lib/types";
import { uid } from "../../lib/utils";
import { ACCOUNT_PLATFORMS } from "../../platforms";

/** The channels of the signed-in accounts that the chat does not have yet. */
export function useAccountSuggestions(enabled: boolean): AccountChatChannel[] {
  const sources = useStore((s) => s.config?.settings.chatSources);
  // A login or logout changes which channels can be suggested.
  const logins = useStore((s) =>
    ACCOUNT_PLATFORMS.map((id) => s.chatLogin[id].state).join(),
  );
  const [channels, setChannels] = useState<AccountChatChannel[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    api.accountChatChannels().then(
      (found) => {
        if (!cancelled) setChannels(found);
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [enabled, logins]);
  return useMemo(
    () =>
      enabled
        ? channels.filter(
            (channel) =>
              !sources?.some(
                (source) =>
                  source.platform === channel.platform &&
                  [channel.value, ...channel.aliases].some((spelling) =>
                    sameChatChannel(channel.platform, source.value, spelling),
                  ),
              ),
          )
        : [],
    [enabled, channels, sources],
  );
}

export const accountSource = (channel: AccountChatChannel): ChatSource => ({
  id: uid("src"),
  platform: channel.platform,
  value: channel.value,
  name: channel.name,
  enabled: true,
});
