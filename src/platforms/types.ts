import type { AuthStatus } from "../lib/api/types";
import type { MessageKey } from "../lib/i18n";
import type { LoginState, OauthModes } from "../lib/store/types";

/** Platforms the app can sign in to; each one has an account provider. */
export type AccountPlatform = "twitch" | "youtube" | "kick" | "instagram";

/** Platforms the app reads chat from; Cinefy is a chat source, not a streaming destination. */
export type ChatPlatform = "twitch" | "youtube" | "kick" | "cinefy";

export interface ChatProviderSpec {
  id: ChatPlatform;
  name: string;
  /** Brand color for platforms without a destination preset. */
  color: string;
  /** Lighter brand color for the small marks viewers see over a dark game. */
  overlayColor?: string;
  /** SVG path for platforms without a destination preset, in a 24×24 box. */
  icon?: string;
  experimental?: boolean;
  /**
   * How themes made for Streamlabs know this chat: the name of the account, and whether a message
   * arrives with the fields of the YouTube API. The others come with the tags of Twitch.
   */
  themes: { account: string; api?: boolean };
  /** Account whose login lets this source send and moderate. */
  account?: AccountPlatform;
  /** "session": over the source's own chat connection (Twitch IRC); "account": through the signed-in API. */
  send?: "session" | "account";
  /** The chat echoes the user's own messages back under their login. */
  echoesOwnMessages?: boolean;
  /** Timeouts and bans need the author's platform ID, which older feed modes may not carry. */
  bansNeedAuthorId?: boolean;
  /** Replies thread on the message's native ID; without that the platform mentions the author instead. */
  repliesNeedNativeId: boolean;
  /** Longest message the platform accepts, in characters. */
  maxLength: number;
  copy: {
    channel: MessageKey;
    placeholder: MessageKey;
    hint: MessageKey;
    /** Why the connection dropped, when the platform has a known cause. */
    error?: MessageKey;
    /** What "waiting" means for this platform, when it differs from the default. */
    waiting?: MessageKey;
  };
  /** Idempotently normalizes a pasted handle, URL or ID; "" when nothing usable is left. */
  normalizeChannel(raw: string): string;
}

/** What a live can show on this platform only. */
export interface StreamInfoFields {
  titleMax: number;
  tags?: { max: number; maxLength: number };
  cover?: boolean;
  /** Each game is a category, found by name. */
  games?: boolean;
  /** Has a few broad categories, picked from the name of the game. */
  broadCategories?: boolean;
  /** The live opens with the title and keeps it until the end. */
  fixedOnAir?: boolean;
}

/** What an account reads from the shared auth status. */
export interface AccountStatus {
  login: LoginState;
  /** Whether signing in is possible now; absent when the UI knows it without the backend. */
  oauthReady?: boolean;
  /** Present for accounts that can also sign in through the user's own app. */
  modes?: OauthModes;
}

export interface AccountProviderSpec {
  id: AccountPlatform;
  name: string;
  /** OAuth scope needed before the stream key can be read through the login. */
  keyScope?: string;
  /** Scope behind timeouts and bans, when the platform asks for it separately. */
  banScope?: string;
  /** Why a timeout or ban needs that extra permission. */
  banScopeNotice?: MessageKey;
  /** Extra scopes are requested only when a feature needs them. */
  scopesOnDemand?: boolean;
  /** What signing in from a destination does: read its stream key, or let the account open each live. */
  connect: "fetch-key" | "auto-broadcast";
  /** The setting that keeps a signed-in account from opening lives, where there is one. */
  autoBroadcastSetting?: "youtubeAutoLive";
  streamInfo: StreamInfoFields;
  /** Portuguese forms with the article: "com a Twitch", "da Twitch", "na Twitch". */
  pt: { with: string; of: string; on: string };
  /** Reads this account's own fields; the Rust provider's `status` writes them. */
  readStatus(status: AuthStatus): AccountStatus;
}
