import { useStore } from "../lib/store";
import { ACCOUNT_PLATFORMS, chatProvider } from ".";
import { kickUi } from "./kick/ui";
import { twitchUi } from "./twitch/ui";
import type { AccountPlatform, ChatPlatform } from "./types";
import type { AccountUi, ChatUi } from "./uiTypes";
import { youtubeChatUi, youtubeUi } from "./youtube/ui";

/** Chat settings each account contributes; kept apart from the data registry so the store can import that one. */
export const ACCOUNT_UI: Partial<Record<AccountPlatform, AccountUi>> = {
  twitch: twitchUi,
  youtube: youtubeUi,
  kick: kickUi,
};

export const CHAT_UI: Partial<Record<ChatPlatform, ChatUi>> = {
  youtube: youtubeChatUi,
};

/**
 * Accounts the chat settings list: the ones a chat channel uses, plus any signed in
 * for a stream key or title, since those settings are the only place to sign out.
 */
export function accountPanels(
  sources: readonly { platform: string }[],
  login: Record<AccountPlatform, { state: string }>,
): AccountPlatform[] {
  return ACCOUNT_PLATFORMS.filter(
    (id) =>
      ACCOUNT_UI[id] &&
      (login[id].state === "connected" ||
        sources.some((x) => chatProvider(x.platform)?.account === id)),
  );
}

/** Whether each account can sign in right now, through the official client or the user's own app. */
export function useLoginReady(): Record<AccountPlatform, boolean> {
  const ready = useStore((s) => s.oauthReady);
  return Object.fromEntries(
    ACCOUNT_PLATFORMS.map((p) => [
      p,
      ACCOUNT_UI[p]?.loginReady ?? ready[p] ?? false,
    ]),
  ) as Record<AccountPlatform, boolean>;
}
