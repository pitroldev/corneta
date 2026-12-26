import { useEffect, useState } from "react";
import { api } from "./api";
import type { GameChatState } from "./api/types";
import {
  GAME_CHAT_SHORTCUTS,
  holdShortcuts,
  type RefusedShortcut,
} from "./shortcuts";
import type { AppSettings } from "./types";

/** Whether the chat can sit over a game on this system, and how it does now. */
export function useGameChat(): GameChatState {
  const [state, setState] = useState<GameChatState>(() => ({
    available: false,
    // A chat opened over a game must not paint its background while it waits for the answer.
    on: new URLSearchParams(window.location.search).has("game"),
    upper: false,
    draggable: true,
    x11: null,
  }));
  useEffect(() => {
    let open = true;
    let heard = false;
    const stop = api.subscribeGameChat((change) => {
      heard = true;
      setState(change);
    });
    void api
      .gameChat()
      .then((answer) => {
        // A change announced in the meantime is newer than this answer.
        if (open && !heard) setState(answer);
      })
      .catch(() => undefined);
    return () => {
      open = false;
      stop();
    };
  }, []);
  return state;
}

/**
 * The keys that work over a game, or empty for one that does not. The key that moves the chat is held
 * only while the chat is open, so its own window asks for it.
 */
export function useGameChatKeys(
  available: boolean,
  settings: AppSettings | undefined,
): { leave: string; corner: string } {
  const gameChatShortcut = settings?.gameChatShortcut ?? "";
  const chatCornerShortcut = settings?.chatCornerShortcut ?? "";
  const [refused, setRefused] = useState<readonly RefusedShortcut[]>([]);
  useEffect(() => {
    if (!available) return;
    let open = true;
    void holdShortcuts(
      { gameChatShortcut, chatCornerShortcut },
      GAME_CHAT_SHORTCUTS,
      (shortcut, action) => api.registerShortcut(shortcut, action),
    ).then((answer) => {
      if (open) setRefused(answer);
    });
    return () => {
      open = false;
    };
  }, [available, gameChatShortcut, chatCornerShortcut]);
  const working = (key: RefusedShortcut["key"], shortcut: string) =>
    refused.some((one) => one.key === key) ? "" : shortcut;
  return {
    leave: working("gameChatShortcut", gameChatShortcut),
    corner: working("chatCornerShortcut", chatCornerShortcut),
  };
}
