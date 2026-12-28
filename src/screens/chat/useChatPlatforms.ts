import { useMemo, useState } from "react";
import {
  channelsChanged,
  chatByPlatform,
  type PlatformChat,
  type RunningChat,
} from "../../lib/chatPlatforms";
import { useStore } from "../../lib/store";
import type { ChatPlatform } from "../../lib/types";
import { CHAT_PLATFORMS } from "../../platforms";
import { useConnectedWith } from "./connectedWith";

/** null while the chat is off: its last states and counts stay in the store. */
function useRunningChat(): RunningChat | null {
  const connected = useStore((s) => s.chatConnected);
  const statuses = useStore((s) => s.chatStatuses);
  const audience = useStore((s) => s.viewers.items);
  const connectedWith = useConnectedWith((s) => s.sources);
  return useMemo(
    () => (connected ? { statuses, audience, connectedWith } : null),
    [connected, statuses, audience, connectedWith],
  );
}

/** Whether the channels in the settings are not the ones the chat reads yet. */
export function useChannelsChanged(): boolean {
  const sources = useStore((s) => s.config?.settings.chatSources);
  const chat = useRunningChat();
  return chat !== null && channelsChanged(sources ?? [], chat);
}

export interface ChatPlatforms {
  platforms: PlatformChat[];
  /** Which platforms this window shows; null for all of them. */
  filter: Record<ChatPlatform, boolean> | null;
  toggle: (id: ChatPlatform) => void;
}

/** The platforms of the chat and the ones this window hides. */
export function useChatPlatforms(): ChatPlatforms {
  const sources = useStore((s) => s.config?.settings.chatSources);
  const chat = useRunningChat();
  const platforms = useMemo(
    () => chatByPlatform(sources ?? [], chat),
    [sources, chat],
  );
  const [hidden, setHidden] = useState<readonly ChatPlatform[]>([]);
  // A platform left alone always shows, because its button is gone.
  const hides =
    platforms.length > 1 && platforms.some(({ id }) => hidden.includes(id));
  const filter = useMemo(
    () =>
      hides
        ? (Object.fromEntries(
            CHAT_PLATFORMS.map((id) => [id, !hidden.includes(id)]),
          ) as Record<ChatPlatform, boolean>)
        : null,
    [hides, hidden],
  );
  return {
    platforms,
    filter,
    toggle: (id) =>
      setHidden((now) =>
        now.includes(id) ? now.filter((one) => one !== id) : [...now, id],
      ),
  };
}
