import type { StoreApi } from "zustand";
import type { Surface } from "../../overlay/look";
import type { AccountPlatform } from "../../platforms";
import type { ChatReply, SignOutOutcome } from "../api";
import type { EndedLive } from "../endedLive";
import type { I18n } from "../i18n";
import type { BitrateTrails, TargetLosses } from "../liveTargets";
import type { SettingsTopic } from "../settingsTopics";
import type { OwnTargets } from "../setupPicks";
import type { ObsStart } from "../startObs";
import type {
  AppConfig,
  AppSettings,
  ChatMessage,
  ChatModes,
  ChatPoll,
  EncoderInfo,
  EncodingMode,
  EngineSnapshot,
  IngestConfig,
  LiveEnding,
  ObsCheck,
  ObsEnvironment,
  ObsStream,
  RehearsalReport,
  PlatformId,
  Target,
  Viewers,
} from "../types";
export type T = I18n["t"];

/** What a chat source keeps on screen besides its messages. */
export interface ChatSide {
  platform: string;
  source: string;
  modes: ChatModes;
  pin: ChatMessage | null;
  poll: ChatPoll | null;
}

export const chatSideKey = (platform: string, source: string) =>
  `${platform}:${source}`;
export interface LoginState {
  state: string;
  login?: string;
  userCode?: string;
  verifyUri?: string;
  /** Full authorization URL when the provider supports one. */
  verifyUriComplete?: string;
  message?: string;
  /** Scopes this login lacks; the features that need them ask to reconnect. */
  missingScopes?: string[];
}
export interface OauthModes {
  officialReady: boolean;
  ownCreds: boolean;
  usingOwnCreds: boolean;
}
/**
 * What comes before the engine in a start, such as pointing OBS here. `wanted` turns false once
 * the start is cancelled; answering false gives the start up without a word.
 */
export type Prepare = (wanted: () => boolean) => Promise<boolean>;

export interface StartRequest {
  /** What to do about a live that fell; without it, the engine decides. */
  resume?: boolean;
  prepare?: Prepare;
  /** The name that a phone gave to this live, to cancel this one and no other. */
  id?: string;
}

export interface RehearsalResult {
  rehearsal: RehearsalReport;
  /** False when the platforms or the quality changed before it ended. */
  stands: boolean;
}

/** A platform taken off its list. */
export interface RemovedTarget {
  target: Target;
  /** Where it was among the others. */
  order: readonly string[];
  bringBack: () => void;
}

export interface State {
  loaded: boolean;
  bootError: string | null;
  config: AppConfig | null;
  snapshot: EngineSnapshot;
  downCount: number;
  totalKbps: number;
  targetsSignature: string;
  targetStates: Pick<
    import("../types").TargetStatus,
    "targetId" | "name" | "state"
  >[];
  /** The message about the last failure was closed; the next failure shows again. */
  errorClosed: boolean;
  /** Closes what went wrong in the last live, or in the last try to start one. */
  closeError: () => void;
  /** The frames each destination lost lately, as this window saw it. */
  losses: TargetLosses;
  /** The last bitrates of each destination in this live. */
  bitrates: BitrateTrails;
  encoders: EncoderInfo[];
  /** An empty encoder list caused by probe failure, not confirmed absence. */
  encodersError: boolean;
  uploadMbps: number | null;
  /** Latest long-running operation, retained after failure for support diagnostics. */
  lastOperationId: string | null;

  loadForPopout: (t: T) => Promise<void>;
  loadAuthStatus: () => Promise<void>;
  load: (t: T) => Promise<void>;
  bindEngine: (t: T) => () => void;
  bindConfigSync: () => () => void;

  /** Return the new ID so the caller can focus the added destination. */
  addTarget: (platformId: PlatformId) => string | undefined;
  /** What setup does with the platforms the streamer marked. */
  markPlatforms: (marked: readonly PlatformId[], own: OwnTargets) => void;
  updateTarget: (id: string, patch: Partial<Target>) => void;
  removeTarget: (id: string) => RemovedTarget | undefined;
  toggleTarget: (id: string) => void;
  /** Adds a destination to the running live, and to the next ones. */
  joinTarget: (id: string) => Promise<void>;
  reorderTargets: (ordered: Target[]) => void;
  duplicateTarget: (id: string) => void;
  moveTarget: (id: string, dir: -1 | 1) => void;

  setMode: (mode: EncodingMode) => void;
  setIngest: (patch: Partial<IngestConfig>) => void;
  setSettings: (patch: Partial<AppSettings>) => void;

  loadProfile: (id: string) => void;
  addProfile: (label: (n: number) => string) => void;
  /** Returns the way back, or nothing when it is the only profile. */
  removeProfile: (id: string) => (() => void) | undefined;
  renameProfile: (id: string, name: string) => void;

  setKey: (id: string, key: string) => Promise<void>;
  /** Fetches a destination's key through its account; resolves with the account's login, which may be empty. */
  fetchStreamKey: (platform: AccountPlatform, id: string) => Promise<string>;
  clearKey: (id: string) => Promise<void>;
  /** Drops the credential of something deleted, unless the settings still use it. */
  forgetKey: (id: string) => Promise<void>;
  /** Counts what the settings do not show: another key for a destination looks the same there. */
  keyChanges: number;

  refreshEncoders: () => Promise<void>;
  runUploadTest: () => Promise<void>;

  obs: ObsCheck | "loading" | null;
  /** What OBS sends; `null` until it is read, or when nothing on this PC tells. */
  obsStream: ObsStream | null;
  refreshObsStream: () => Promise<void>;
  /** Use a short cache; force bypasses cached results. */
  runObsCheck: (force?: boolean) => Promise<void>;
  /** `null` until the first read, or when the backend cannot tell. */
  obsEnv: ObsEnvironment | null;
  refreshObsEnv: () => Promise<ObsEnvironment | null>;
  /** Latest progress of a rehearsal, kept after it ends so the result stays on screen. */
  rehearsal: RehearsalReport | null;
  rehearsing: boolean;
  /** One at a time: asking again answers for the one running. `null` if cancelled before it began. */
  runRehearsal: () => Promise<RehearsalResult | null>;
  cancelRehearsal: () => Promise<void>;
  clearRehearsal: () => void;
  /**
   * Moves the local ingest to a free port, for when another program holds the usual one, and tells
   * OBS. `false` when someone has to paste the new address into the streaming program.
   */
  moveIngestPort: () => Promise<boolean>;
  /** Fresh OBS check for the setup poll: no loading state and no usage event. */
  pollObs: () => Promise<void>;
  /** Explicit checks propagate save and connection failures. */
  checkObs: (force?: boolean) => Promise<ObsCheck>;
  configureObs: () => Promise<void>;

  /** Asking again while a live is on its way answers for that same live. */
  start: (how?: StartRequest) => Promise<void>;
  /** A live was asked for, and the engine has not told anything about it yet. */
  entering: boolean;
  /** Why the last start failed, when it never got as far as the engine's own error. */
  refusal: string | null;
  /** What became of OBS in the running start; "opening" until the OBS Corneta opened answers. */
  obsStart: ObsStart | "opening" | null;
  /** Points the OBS that would send the picture elsewhere at Corneta, and starts it. */
  pointObsAndStream: () => Promise<void>;
  /** Asks OBS for the picture again in the middle of a live. */
  resumeObsStream: () => Promise<void>;
  /** Ends the live of now, or only the one with this name. */
  stop: (id?: string) => Promise<LiveEnding>;
  /** Someone asked the live or its start to end, and that is under way. */
  stopping: boolean;
  /** The last live that ended with this window open, until it is closed or another begins. */
  ended: EndedLive | null;
  closeEnded: () => void;
  /** A live that fell is still open on a platform, or was until the streamer ended it there. */
  offerWayBack: (wayBack: boolean) => void;

  chatConnected: boolean;
  /** By `chatSideKey`: a channel often has the same name on two platforms. */
  chatStatuses: Record<
    string,
    { platform: string; source: string; status: string }
  >;
  /** Modes, pinned message and running poll per source, keyed by `chatSideKey`. */
  chatSide: Record<string, ChatSide>;
  /** Message currently displayed on the OBS highlight overlay, if any. */
  highlightedMessage: ChatMessage | null;
  highlightMessage: (message: ChatMessage) => Promise<void>;
  clearHighlight: () => Promise<void>;
  bindChat: () => () => void;
  bindChatRunning: () => () => void;
  connectChat: (t: T) => Promise<void>;
  disconnectChat: () => Promise<void>;
  /** Opens Corneta again so that the chat can stay over the game. Only a refusal answers. */
  reopenForGameChat: () => Promise<void>;

  alertStatuses: Record<string, { status: string }>;
  bindAlertStatus: () => () => void;
  setAlertToken: (id: string, token: string) => Promise<void>;

  chatAuth: Record<string, { login: string; ok: boolean }>;
  bindChatAuth: () => () => void;
  sendChat: (
    text: string,
    sources?: string[],
    reply?: ChatReply,
  ) => Promise<import("../api/types").ChatSendResult | void>;
  setChatSendToken: (id: string, token: string) => Promise<void>;

  chatLogin: Record<AccountPlatform, LoginState>;
  /**
   * How many times each account was signed in to since the app opened. Not every platform tells
   * whose account it is, so what was asked for one login is not for the next.
   */
  signIns: Record<AccountPlatform, number>;
  /** Whether each account can sign in, for accounts whose readiness the backend reports. */
  oauthReady: Partial<Record<AccountPlatform, boolean>>;
  /** Available mode switches must leave at least one usable login path. */
  oauthModes: Partial<Record<AccountPlatform, OauthModes>>;
  /** null means the setup API responded successfully. */
  oauthBrokerError: string | null;
  saveOwnOauth: (
    platform: AccountPlatform,
    clientId: string,
    clientSecret: string,
  ) => Promise<void>;
  /** Forgets the saved credentials; switching modes keeps them. */
  clearOwnOauth: (platform: AccountPlatform) => Promise<void>;
  switchToOfficialOauth: (platform: AccountPlatform) => Promise<void>;
  switchToOwnOauth: (platform: AccountPlatform) => Promise<void>;
  setupOauth: () => Promise<void>;
  bindAuthFlow: (t: T) => () => void;
  /** Starts a login on any account platform; `moderation` and `streamKey` ask for scopes granted on demand. */
  accountLogin: (
    platform: AccountPlatform,
    options?: { moderation?: boolean; streamKey?: boolean },
  ) => Promise<void>;
  accountLogout: (platform: AccountPlatform) => Promise<SignOutOutcome>;
  moderate: (
    sourceId: string,
    action: string,
    opts?: {
      nativeId?: string;
      author?: string;
      authorId?: string;
      seconds?: number;
    },
  ) => Promise<void>;
  /** Empties the chat of this window and returns the way back. */
  clearChat: () => () => void;

  bindAlerts: () => () => void;
  /** Empties the alerts of this window and returns the way back. */
  clearAlerts: () => () => void;

  viewers: Viewers;
  bindViewers: () => () => void;

  unseenReport: boolean;
  markReportSeen: () => void;

  tourNonce: number;
  replayTour: () => void;
  /** First-run setup covers the app; the shell goes inert while it is open. */
  setupOpen: boolean;
  setSetupOpen: (open: boolean) => void;

  /** The Settings subject another screen asked for. */
  settingsTopic: SettingsTopic | null;
  openSettingsTopic: (topic: SettingsTopic | null) => void;

  targetFocus?: string | null;
  /** The overlay another screen asked for. */
  overlayFocus?: Surface | null;
  navRequest: string | null;
  requestNavigate: (screen: string | null) => void;

  chatConfigRequest: string | null;
  requestChatConfig: (tab: string | null) => void;

  /** The live whose report another screen asked for. */
  reportRequest: string | null;
  /** Goes to the report of this live; `null` once it was opened. */
  openReport: (id: string | null) => void;
}
export interface SliceContext {
  set: StoreApi<State>["setState"];
  get: StoreApi<State>["getState"];
  persist: (config: AppConfig) => void;
  flushSave: () => Promise<void>;
}
