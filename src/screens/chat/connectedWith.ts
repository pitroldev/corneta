import { create } from "zustand";
import { api, IS_TAURI } from "../../lib/api";
import { useStore } from "../../lib/store";
import type { ChatSource } from "../../lib/types";

/**
 * The channels that were set up when the chat connected, which are the ones it reads until it
 * connects again. null while this window has not heard it connect.
 */
export const useConnectedWith = create<{
  sources: readonly ChatSource[] | null;
}>(() => ({ sources: null }));

// Any window can connect the chat, and all of them hear it.
if (IS_TAURI)
  api.subscribeChatRunning((running) => {
    if (running)
      useConnectedWith.setState({
        sources: useStore.getState().config?.settings.chatSources ?? null,
      });
  });
