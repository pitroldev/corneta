import type { BrbSlate } from "../brbSlate";
import type { I18n } from "../i18n";
import type { Surface } from "../../overlay/look";
import type { OwnFile } from "../../overlay/media";
import type { AccountPlatform } from "../../platforms";

/** Matches the native `shortcut::Action`. */
export type ShortcutAction =
  | "toggleLive"
  | "markMoment"
  | "brb"
  | "counterUp"
  | "counterDown"
  | "gameChat"
  | "chatCorner";
/** Matches the native `game_chat::GameChat`. */
export type GameChatState = {
  /** Whether the chat can stay over a game now. */
  available: boolean;
  on: boolean;
  /** In the upper half of the screen, where the messages start at the top of the window. */
  upper: boolean;
  /** Over a game it stays where the streamer left the window, instead of only in the corners. */
  draggable: boolean;
  /**
   * Whether Corneta opens through X11, on a desktop where only that keeps the chat over a game, such as
   * GNOME on Wayland. Null everywhere else.
   */
  x11: boolean | null;
};
export type DesktopShortcutOperation =
  "status" | "restore" | "enable" | "configure" | "disable";
export type DesktopShortcutStatus = { active: boolean; canConfigure: boolean };
/** One name per action, in the order of the native `Action::ALL`. */
export type DesktopShortcutLabels = [
  string,
  string,
  string,
  string,
  string,
  string,
  string,
];
import {
  type TelemetryChoice,
  type TelemetryStatus,
} from "../telemetry-schema";
import type {
  Alert,
  AppConfig,
  CameraStatus,
  CategorySuggestion,
  ChatDelete,
  ChatMessage,
  ChatSideEvent,
  ChatPlatform,
  ChatStatus,
  CounterState,
  EncoderInfo,
  EngineSnapshot,
  ObsAnswer,
  ObsCheck,
  ObsEnvironment,
  ObsScenes,
  Reframe,
  RehearsalReport,
  ObsVideo,
  ObsStream,
  ObsVideoCheck,
  DeckDesktopRequest,
  DeckPairRequest,
  DeckPairTicket,
  DeckStatus,
  PlatformMark,
  RecordDirCheck,
  DroppedLiveInfo,
  LiveSummary,
  SessionMeta,
  StreamOverrides,
  VideoLeft,
  Viewers,
  StreamAlert,
} from "../types";

/** How a platform took a title, category, tags or cover. */
export interface StreamInfoResult {
  ok: boolean;
  error?: string;
  /** Part of it did not go. */
  warn?: string;
  /** Nothing to change yet: it goes with the broadcast the next live opens. */
  later?: boolean;
}

export interface ClipSegmentSlice {
  path: string;
  startMs: number;
  endMs: number;
}

export interface BatchClipSpec {
  slug: string;
  slices: ClipSegmentSlice[];
  reframe?: Reframe;
}

/**
 * `copy`: the recorded picture as it is, from the keyframe before the requested point.
 * `exact`: starts at that point, and only encodes again when copying cannot start there.
 */
export type ClipExportFormat = "copy" | "exact" | "vertical";

export interface ClipProgressEvent {
  failed?: number;
  active?: number;
  done: number;
  total: number;
  currentName: string;
  /** How much of the active clips is written, counting each whole clip as 1. */
  partial?: number;
}

export interface SavedClip {
  slug: string;
  path: string;
  /** How long before the requested point the file starts. */
  earlyMs: number;
  /** Its recording is in HDR, which is only copied. */
  hdr: boolean;
}

export interface BatchClipResult {
  failures?: { slug: string; reason: string }[];
  dir: string;
  saved: SavedClip[];
  cancelled: boolean;
  failed: number;
  /** What the disk lacks for these clips; nothing was written then. */
  missingBytes?: number | null;
}

/** A logged-in account's own channel, offered as a chat source. */
export interface AccountChatChannel {
  platform: ChatPlatform;
  value: string;
  /** Other spellings of the same channel, to recognize sources added by hand. */
  aliases: string[];
  name: string;
}

/** The message a send answers; Twitch and Kick thread it, YouTube gets a mention. */
export interface ChatSendResult {
  accepted: string[];
  failures: { id: string; label: string; error: string }[];
}
export interface ChatReply {
  nativeId?: string;
  author: string;
}

/** Each account provider's own fields, read by its spec in src/platforms/<id>, plus the setup API state. */
export type AuthStatus = {
  /** null means the setup API responded successfully. */
  brokerError: string | null;
} & Readonly<Record<string, unknown>>;

export interface CornetaApi {
  getConfig(): Promise<AppConfig>;
  /** Name of a settings file set aside at startup because it could not be used, once. */
  takeConfigNotice(): Promise<string | null>;
  saveConfig(config: AppConfig): Promise<AppConfig>;
  /** Synchronize config saved by any webview to prevent cross-window overwrites. */
  subscribeConfigChanged(cb: (c: AppConfig) => void): () => void;
  setKey(targetId: string, key: string): Promise<void>;
  clearKey(targetId: string): Promise<void>;
  /** For something that was deleted. A credential still in use stays. */
  forgetKey(id: string): Promise<void>;
  detectEncoders(): Promise<EncoderInfo[]>;
  testUpload(): Promise<number>; // Mbps
  setAutostart(enabled: boolean): Promise<void>;
  /** `resume`: go back to a broadcast a live that fell left open, or open another. */
  start(operationId?: string, resume?: boolean): Promise<void>;
  stop(operationId?: string): Promise<void>;
  /** The live that fell and can go on in the same broadcast. */
  droppedLive(): Promise<DroppedLiveInfo | null>;
  endDroppedLive(): Promise<void>;
  /** Send the running live to one more destination; the others keep their connections. */
  joinTarget(targetId: string): Promise<void>;
  setTargetPaused(targetId: string, paused: boolean): Promise<void>;
  /** Reread a failed destination's vault key and retry without restarting the stream. */
  retryTarget(targetId: string): Promise<void>;
  /** Re-encode a destination that copies OBS's signal, until the live ends. */
  reencodeTarget(targetId: string): Promise<void>;
  /** Toggle manual BRB; requires protection to have been enabled at stream startup. */
  setForceBrb(on: boolean): Promise<void>;
  subscribe(
    cb: (s: EngineSnapshot) => void,
    onVideoStall?: () => void,
  ): () => void;
  /** Translation is used only for browser demo fixtures. */
  latestSessionEndedAt(t: I18n["t"]): Promise<number | null>;
  listSessions(t: I18n["t"]): Promise<SessionMeta[]>;
  /** A live ended and its report is ready, or one was deleted or came back. */
  subscribeSessionsChanged(cb: () => void): () => void;
  /** Every finished live, newest first, including those whose report is gone. */
  listLives(t: I18n["t"]): Promise<LiveSummary[]>;
  /** A pinned live keeps its report and recording until the user deletes them. */
  setSessionPinned(id: string, pinned: boolean): Promise<void>;
  sessionRevisions(ids: string[]): Promise<Record<string, string>>;
  readSession(id: string): Promise<string>;
  readSessionBytes(id: string, chat?: boolean): Promise<ArrayBuffer>;
  /** Recorded chat NDJSON; empty when chat was not recorded. */
  readSessionChat(id: string): Promise<string>;
  /**
   * Hides a live, or only its recording, with the files still on disk: `aside: false` brings it
   * back. What is still aside when Corneta closes is deleted at the next start. Answers the videos
   * that stay where they are.
   */
  setSessionAside(
    id: string,
    part: "live" | "recording",
    aside: boolean,
  ): Promise<VideoLeft[]>;
  deleteSession(id: string): Promise<void>;
  openSessionsDir(): Promise<void>;
  /** Check that the candidate directory exists and permits an actual write. */
  recordCheckDir(dir: string): Promise<RecordDirCheck>;
  /** null means the native folder picker was cancelled. */
  recordPickDir(): Promise<string | null>;
  /** Record a five-second test clip and return its path. */
  recordTest(dir: string): Promise<string>;
  recordRetry(): Promise<void>;
  /** Acquire a per-file playback capability; release it after detaching media elements. */
  recordVideoUrl(path: string): Promise<string>;
  releaseRecordVideo(url: string): Promise<void>;
  recordVideoStats(url: string): Promise<RecordVideoStats>;
  recordingReplayStatus(
    id: string,
    path: string,
  ): Promise<RecordingReplayStatus>;
  prepareRecordingReplay(
    id: string,
    path: string,
  ): Promise<RecordingReplayStatus>;
  subscribeRecordingReplay(
    cb: (event: { id: string }) => void,
    onReady?: () => void,
  ): () => void;
  /** Replay offset in milliseconds, clamped to ±30 seconds by the backend. */
  setSessionOffset(id: string, ms: number): Promise<void>;
  /** Delete session videos only, preserving reports and chat. */
  deleteSessionRecordings(id: string): Promise<void>;
  openRecordingFolder(): Promise<void>;
  /** t is the viewed timestamp, not the time of the click. */
  addSessionMarker(id: string, t: number, label: string): Promise<void>;
  /** Whether cuts of a recorded file are always copies: encoding HDR again washes its colors out. */
  clipOnlyCopied(path: string): Promise<boolean>;
  /** Saves one clip where the person chooses; null means they chose nowhere. */
  exportClipSlices(
    slices: ClipSegmentSlice[],
    options?: {
      format?: ClipExportFormat;
      reframe?: Reframe | null;
      name?: string;
    },
  ): Promise<SavedClip | null>;
  /** An empty directory stands for the system's folder of videos. */
  exportClipsBatch(
    dir: string,
    clips: BatchClipSpec[],
    format?: ClipExportFormat,
    reframe?: Reframe | null,
  ): Promise<BatchClipResult>;
  cancelClipsBatch(): Promise<void>;
  openClipsExportFolder(): Promise<void>;
  subscribeClipsProgress(cb: (progress: ClipProgressEvent) => void): () => void;
  /** Saves text, or bytes such as an image. false means the save dialog was cancelled. */
  saveTextFile(file: {
    name: string;
    label: string;
    ext: string;
    content: string | Uint8Array<ArrayBuffer>;
  }): Promise<boolean>;
  /** Translation is used only for browser demo fixtures. */
  chatStart(t: I18n["t"]): Promise<void>;
  chatStop(): Promise<void>;
  chatHistory(): Promise<[ChatMessage[], Alert[]]>;
  readQuestion(text: string, locale: string): Promise<ArrayBuffer>;
  /** Lets the main page start sounds while its window is out of sight. */
  setQuestionListening(on: boolean): Promise<void>;
  /** Runs in the main page a step that WebKit accepts only in answer to a click. */
  asClick(run: () => void): Promise<void>;
  chatRunning(): Promise<boolean>;
  /** Chat connection state is shared across webviews. */
  subscribeChatRunning(cb: (running: boolean) => void): () => void;
  chatSend(
    text: string,
    sources?: string[],
    reply?: ChatReply,
  ): Promise<ChatSendResult | void>;
  subscribeChatAuth(
    onAuth: (a: { source: string; login: string; ok: boolean }) => void,
  ): () => void;
  setOauthConfig(c: {
    officialClientIds: Partial<Record<AccountPlatform, string>>;
    setupApiUrl: string;
  }): Promise<void>;
  authStatus(): Promise<AuthStatus>;
  /** Starts signing in; progress arrives as auth events. The options ask for scopes granted on demand. */
  accountLoginStart(
    platform: AccountPlatform,
    options?: { moderation?: boolean; streamKey?: boolean },
  ): Promise<void>;
  accountLogout(platform: AccountPlatform): Promise<SignOutOutcome>;
  /** Stores the logged-in account's stream key in the vault; `url` is the account's server, if it has one. */
  fetchStreamKey(
    platform: AccountPlatform,
    targetId: string,
  ): Promise<{ login: string; url: string | null }>;
  youtubeBroadcastRecoveryStatus(): Promise<"none" | "pending" | "unknown">;
  youtubeRetryBroadcastCleanup(): Promise<void>;
  youtubeAcknowledgeUnknownBroadcast(confirmed: boolean): Promise<void>;
  /** What is left out stays as it is on the platforms. */
  setStreamInfo(info: {
    title?: string;
    category?: string;
    overrides?: StreamOverrides;
    /** Leaves the other accounts out. */
    platforms?: AccountPlatform[];
  }): Promise<Record<string, StreamInfoResult>>;
  /** Tags the platform shows now. */
  streamTags(platform: AccountPlatform): Promise<string[]>;
  /** Asks for a picture; null when the user gives up. */
  pickStreamCover(): Promise<string | null>;
  /** Data URL of a stored cover; empty when the file is gone. */
  streamCover(name: string): Promise<string>;
  /** Best effort: a platform that fails only leaves its matches out. */
  searchStreamCategories(query: string): Promise<CategorySuggestion[]>;
  /** What the game in the OBS scene on air may be called, best name first; empty when nobody can tell. */
  capturedGame(): Promise<string[]>;
  /** Saves the user's own OAuth app for an account and switches to it. */
  accountSaveOwnCredentials(
    platform: AccountPlatform,
    clientId: string,
    clientSecret: string,
  ): Promise<void>;
  accountClearOwnCredentials(platform: AccountPlatform): Promise<void>;
  /** Switch modes without deleting credentials; reject unavailable modes. */
  accountUseOfficial(platform: AccountPlatform): Promise<void>;
  accountUseOwnCredentials(platform: AccountPlatform): Promise<void>;
  chatModerate(
    sourceId: string,
    action: string,
    opts?: {
      nativeId?: string;
      author?: string;
      authorId?: string;
      seconds?: number;
    },
  ): Promise<void>;
  subscribeAuthFlow(
    onAuth: (
      who: string,
      a: {
        state: string;
        userCode: string;
        verifyUri: string;
        verifyUriComplete?: string;
        login: string;
      },
    ) => void,
  ): () => void;
  openChatWindow(): Promise<void>;
  /** Whether the window is too small for the chosen size of the letters. */
  textHeldBack(): Promise<boolean>;
  subscribeTextHeldBack(cb: (heldBack: boolean) => void): () => void;
  /** Whether this system can draw the chat over a game, and whether it is there now. */
  gameChat(): Promise<GameChatState>;
  /** Opens the floating chat when it is closed. */
  setGameChat(on: boolean): Promise<void>;
  /** Applies the next time Corneta opens. */
  openThroughX11(on: boolean): Promise<void>;
  /** Opens Corneta again through X11, with the chat over the game. Only a refusal answers. */
  reopenForGameChat(): Promise<void>;
  subscribeGameChat(cb: (state: GameChatState) => void): () => void;
  accountChatChannels(): Promise<AccountChatChannel[]>;
  subscribeChat(
    onMsg: (m: ChatMessage) => void,
    onStatus: (s: ChatStatus) => void,
    onDelete: (d: ChatDelete) => void,
    onReset?: () => void,
  ): () => void;
  /** Modes, the pinned message and the running poll of each source. */
  subscribeChatSide(onEvent: (e: ChatSideEvent) => void): () => void;
  subscribeAlerts(onAlert: (a: Alert) => void): () => void;
  alertsStart(): Promise<void>;
  alertsStop(): Promise<void>;
  subscribeAlertStatus(
    onStatus: (s: { source: string; status: string }) => void,
  ): () => void;
  subscribeViewers(onViewers: (v: Viewers) => void): () => void;
  /**
   * The order only stands for the live of `operationId`, which may be over by the time OBS answers.
   * It rejects when OBS does not answer.
   */
  obsSetStream(start: boolean, operationId?: string): Promise<ObsAnswer>;
  testTarget(targetId: string, t: I18n["t"]): Promise<string>;
  /** Resolve with a verification message or reject with the failure reason. */
  youtubeKeyCheck(key: string, t: I18n["t"]): Promise<string>;
  /** Resolve with a verification message or reject with the failure reason. */
  alertTest(sourceId: string, t: I18n["t"]): Promise<string>;
  openLogsDir(): Promise<void>;
  exportDiagnostics(): Promise<boolean>;
  /** A few technical lines without names, keys or chat, to go along with a message in public. */
  supportSummary(): Promise<string>;
  /** Telemetry preferences are stored separately from exportable AppConfig. */
  telemetryStatus(): Promise<TelemetryStatus>;
  telemetrySetConsent(input: {
    usage: TelemetryChoice;
    crashReports: TelemetryChoice;
    noticeVersion: string;
  }): Promise<TelemetryStatus>;
  /** Rotate the installation UUID only when both telemetry purposes are disabled. */
  telemetryRegenerateId(): Promise<TelemetryStatus>;
  /** Each webview gates its own telemetry; a preference change is announced to all of them. */
  subscribeTelemetryChanged(cb: () => void): () => void;
  notifyTelemetryChanged(): Promise<void>;
  registerShortcut(shortcut: string, action?: ShortcutAction): Promise<void>;
  usesDesktopShortcuts(): Promise<boolean>;
  /** False on Linux desktops that draw no tray icons, where closing the window quits. */
  hasTray(): Promise<boolean>;
  /** False on Wayland, where only the desktop keeps a window on top. */
  canPinWindows(): Promise<boolean>;
  /** Opens the menu that the desktop has for this window, at a point inside it. */
  openWindowMenu(x: number, y: number): Promise<void>;
  manageDesktopShortcuts(
    operation: DesktopShortcutOperation,
    labels: DesktopShortcutLabels,
  ): Promise<DesktopShortcutStatus>;
  subscribeShortcut(cb: (action: ShortcutAction) => void): () => void;
  /** Recorder notice kinds are stable protocol values; translate only their display text. */
  subscribeRecorder(
    cb: (e: { kind: string; detail?: string | null }) => void,
  ): () => void;
  obsCheck(): Promise<ObsCheck>;
  /** Process and settings-file facts about OBS; opens no connection. */
  obsEnvironment(): Promise<ObsEnvironment>;
  openObs(): Promise<void>;
  /** Moves the local ingest to a free port and returns the saved settings. */
  pickIngestPort(): Promise<AppConfig>;
  /** Runs a private rehearsal to the end; progress arrives through `subscribeRehearsal`. */
  runRehearsal(rehearsalId: string): Promise<RehearsalReport>;
  cancelRehearsal(rehearsalId: string): Promise<void>;
  subscribeRehearsal(cb: (report: RehearsalReport) => void): () => void;
  obsAutoconfigure(): Promise<void>;
  /** `null` when nothing on this PC tells. */
  obsStream(): Promise<ObsStream | null>;
  obsVideoCheck(): Promise<ObsVideoCheck>;
  obsVideoApply(): Promise<ObsVideo>;
  obsScenes(): Promise<ObsScenes>;
  /** A still of each scene, on air or not, delivered one by one as a data URL. */
  obsScenePictures(
    scenes: string[],
    onPicture: (scene: string, picture: string) => void,
    /** False leaves out the overlays that Corneta itself draws. */
    overlays?: boolean,
  ): Promise<void>;
  /** Restores the OBS video saved before Corneta's first adjustment. */
  obsVideoUndo(): Promise<void>;
  /** The report marker is always written; the result lists the platforms that were asked too. */
  markMoment(label?: string): Promise<PlatformMark[]>;
  /** A single-use QR link, valid for a couple of minutes. */
  deckPairStart(): Promise<DeckPairTicket>;
  deckPairAnswer(requestId: string, allow: boolean): Promise<void>;
  deckDeviceRemove(id: string): Promise<void>;
  /** `message` is why it failed, or a DeckNote, which the phone words itself. */
  deckRequestDone(id: string, ok: boolean, message?: string): Promise<void>;
  /** `status` hears how the deck is now and then every change. */
  subscribeDeck(handlers: {
    status?: (status: DeckStatus) => void;
    pairRequest?: (request: DeckPairRequest) => void;
    pairClosed?: (requestId: string) => void;
    request?: (request: DeckDesktopRequest) => void;
  }): () => void;
  /** The address in the QR of the phone camera. A phone keeps it. */
  cameraLink(): Promise<string>;
  /** The address of until now stops working. */
  cameraReplaceLink(): Promise<void>;
  /** Puts the phone's picture in the scene that is open in OBS. */
  cameraObsAddSource(): Promise<void>;
  /** Hears how the phone camera is now and then every change. */
  subscribeCamera(cb: (status: CameraStatus) => void): () => void;
  exportConfig(): Promise<boolean>;
  importConfig(): Promise<boolean>;
  saveBrbSlate(slate: BrbSlate, generation?: string): Promise<void>;
  brbSlateNeedsRefresh(generation: string): Promise<boolean>;
  /** null means media selection was cancelled. */
  setBrbSlate(): Promise<{ kind: "image" | "video"; fileName: string } | null>;
  clearBrbSlate(): Promise<void>;
  /** Base64 JPEG without a data: prefix; empty when unavailable. */
  getBrbSlatePreview(): Promise<string>;
  /** The same of the live on the air, which goes on with the one it began with. */
  getLivePausePicture(): Promise<string>;
  captureFrame(t: I18n["t"]): Promise<string>;
  mesaStartServer(): Promise<MesaServerInfo>;
  mesaStopServer(): Promise<void>;
  mesaObsAddSource(url: string): Promise<void>;
  /** OBS has the page of the Mesa and only opens it after it starts again. */
  mesaObsAsleep(): Promise<boolean>;
  mesaObsRemoveSource(): Promise<void>;
  overlayStart(): Promise<OverlayInfo>;
  overlayStop(): Promise<void>;
  overlayStatus(): Promise<OverlayInfo | null>;
  /**
   * The page of an overlay, for a preview to tell it what to draw. Null while the overlays are off.
   */
  overlayPage(surface: Surface): Promise<string | null>;
  /** Sends an example to the alerts in OBS. */
  overlayTest(alert?: StreamAlert): Promise<void>;
  overlayChatTest(): Promise<void>;
  overlayHighlightMessage(message: ChatMessage): Promise<ChatMessage>;
  overlayClearHighlight(): Promise<void>;
  overlayActiveHighlight(): Promise<ChatMessage | null>;
  overlayHighlightTest(): Promise<void>;
  subscribeHighlight(cb: (message: ChatMessage | null) => void): () => void;
  overlayObsAddSource(url: string, sourceName?: string): Promise<void>;
  /** Changes the address of an overlay already in OBS; returns how many sources showed it. */
  overlayObsUpdateSource(url: string): Promise<number>;
  /** Copies a picture or a sound of the streamer into Corneta; null means they cancelled. */
  overlayMediaPick(sound: boolean): Promise<OwnFile | null>;
  /** Null means the copy is gone. */
  overlayMedia(file: string): Promise<Blob | null>;
  /** Font families installed on this computer. */
  installedFonts(): Promise<string[]>;
  /** Calls back with every counter now and after each change, wherever it was made. */
  subscribeCounters(cb: (counters: CounterState[]) => void): () => void;
  /** Resolves with the new value. */
  changeCounter(id: string, delta: number): Promise<number>;
  setCounter(id: string, value: number): Promise<number>;
  openPrivacySettings(which: "camera" | "microphone"): Promise<void>;
}

export interface RecordingReplayStatus {
  state: "ready" | "unprepared" | "preparing" | "failed" | "missing";
  reason?: string;
  requiredBytes?: number;
  availableBytes?: number;
}

/** These counters measure native file transport, not browser or decoder memory. */
export interface RecordVideoStats {
  fileBytes: number;
  bytesRead: number;
  requests: number;
  rangeRequests: number;
  activeRequests: number;
  peakBufferedBytes: number;
  nativeProcessMemoryBytes?: number | null;
}

export interface MesaServerInfo {
  port: number;
  /** LAN IPv4 used in invitations reachable by guests. */
  lanIp: string;
}

export type RemoteRevoke = "confirmed" | "unconfirmed";

export interface SignOutOutcome {
  remoteRevoke: RemoteRevoke;
}

export interface OverlayInfo {
  port: number;
  /** Base alert overlay URL without query parameters. */
  url: string;
  /** Base chat overlay URL without query parameters. */
  chatUrl: string;
  /** Base highlighted-message overlay URL without query parameters. */
  highlightUrl: string;
  /** Counter overlay URL; the page gets its position and size from Corneta. */
  counterUrl: string;
  /** Overlays open in OBS with an old address or page, which ignore some settings. */
  outdated: Surface[];
  /** Overlays that OBS has and only opens after it starts again. */
  asleep: Surface[];
  /** Overlays OBS has open right now. */
  inObs: Surface[];
}
