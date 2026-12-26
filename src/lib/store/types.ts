import type { StoreApi } from "zustand";
import type { AccountPlatform } from "../../platforms";
import type { ChatReply, SignOutOutcome } from "../api";
import type { I18n } from "../i18n";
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
  ObsCheck,
  ObsEnvironment,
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
export interface State {
  loaded: boolean;
  bootError: string | null;
  config: AppConfig | null;
  snapshot: EngineSnapshot;
  downCount: number;
  onAirCount: number;
  totalKbps: number;
  targetsSignature: string;
  targetStates: Pick<
    import("../types").TargetStatus,
    "targetId" | "name" | "state"
  >[];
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
  setPlatforms: (ids: PlatformId[]) => void;
  updateTarget: (id: string, patch: Partial<Target>) => void;
  removeTarget: (id: string) => void;
  toggleTarget: (id: string) => void;
  /** Adds a destination to the running live, and to the next ones. */
  joinTarget: (id: string) => Promise<void>;
  reorderTargets: (ordered: Target[]) => void;
  duplicateTarget: (id: string) => void;
  moveTarget: (id: string, dir: -1 | 1) => void;
  undoRemoveTarget: () => void;

  setMode: (mode: EncodingMode) => void;
  setIngest: (patch: Partial<IngestConfig>) => void;
  setSettings: (patch: Partial<AppSettings>) => void;

  loadProfile: (id: string) => void;
  addProfile: (label: (n: number) => string) => void;
  removeProfile: (id: string) => void;
  renameProfile: (id: string, name: string) => void;

  setKey: (id: string, key: string) => Promise<void>;
  /** Fetches a destination's key through its account; resolves with the account's login, which may be empty. */
  fetchStreamKey: (platform: AccountPlatform, id: string) => Promise<string>;
  clearKey: (id: string) => Promise<void>;

  refreshEncoders: () => Promise<void>;
  runUploadTest: () => Promise<void>;

  obs: ObsCheck | "loading" | null;
  /** Use a short cache; force bypasses cached results. */
  runObsCheck: (force?: boolean) => Promise<void>;
  /** `null` until the first read, or when the backend cannot tell. */
  obsEnv: ObsEnvironment | null;
  refreshObsEnv: () => Promise<ObsEnvironment | null>;
  /** Latest progress of a rehearsal, kept after it ends so the result stays on screen. */
  rehearsal: RehearsalReport | null;
  rehearsing: boolean;
  runRehearsal: () => Promise<RehearsalReport>;
  cancelRehearsal: () => Promise<void>;
  clearRehearsal: () => void;
  /** Moves the local ingest to a free port, for when another program holds the usual one. */
  moveIngestPort: () => Promise<void>;
  /** Fresh OBS check for the setup poll: no loading state and no usage event. */
  pollObs: () => Promise<void>;
  /** Explicit checks propagate save and connection failures. */
  checkObs: (force?: boolean) => Promise<ObsCheck>;
  configureObs: () => Promise<void>;

  /** `resume` answers what to do about a live that fell; without it, the engine decides. */
  start: (resume?: boolean) => Promise<"obs-ok" | "obs-failed" | "manual">;
  stop: () => Promise<void>;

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
  clearAlertToken: (id: string) => Promise<void>;

  chatAuth: Record<string, { login: string; ok: boolean }>;
  bindChatAuth: () => () => void;
  sendChat: (
    text: string,
    sources?: string[],
    reply?: ChatReply,
  ) => Promise<import("../api/types").ChatSendResult | void>;
  setChatSendToken: (id: string, token: string) => Promise<void>;
  clearChatSendToken: (id: string) => Promise<void>;

  chatLogin: Record<AccountPlatform, LoginState>;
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
  clearChat: () => void;

  bindAlerts: () => () => void;
  clearAlerts: () => void;

  viewers: Viewers;
  bindViewers: () => () => void;

  unseenReport: boolean;
  markReportSeen: () => void;

  tourNonce: number;
  replayTour: () => void;
  /** First-run setup covers the app; the shell goes inert while it is open. */
  setupOpen: boolean;
  setSetupOpen: (open: boolean) => void;

  settingsTab: string | null;
  setSettingsTab: (v: string | null) => void;

  targetFocus?: string | null;
  navRequest: string | null;
  requestNavigate: (screen: string | null) => void;

  chatConfigRequest: string | null;
  requestChatConfig: (tab: string | null) => void;
}
export interface SliceContext {
  set: StoreApi<State>["setState"];
  get: StoreApi<State>["getState"];
  persist: (config: AppConfig) => void;
  flushSave: () => Promise<void>;
}
