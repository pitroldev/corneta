import { type TelemetryStatus } from "../telemetry-schema";
import type { Surface } from "../../overlay/look";
import { mediaType, type OwnFile } from "../../overlay/media";
import { ACCOUNT_PLATFORMS } from "../../platforms";
import type {
  Alert,
  AppConfig,
  CameraStatus,
  ChatDelete,
  ChatMessage,
  ChatModes,
  ChatPoll,
  ChatStatus,
  CounterState,
  EncoderInfo,
  EngineSnapshot,
  ObsAnswer,
  ObsCheck,
  ObsEnvironment,
  ObsScenes,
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
  Viewers,
} from "../types";
import {
  type AccountChatChannel,
  type ClipProgressEvent,
  CornetaApi,
  MesaServerInfo,
  OverlayInfo,
  type GameChatState,
  type ShortcutAction,
} from "./types";

/** Rust integer timestamps reject JSON floats; normalize interpolated milliseconds at the IPC boundary. */
function integerArg(value: number, name: string, unsigned = false): number {
  const rounded = Math.round(value);
  if (!Number.isSafeInteger(rounded) || (unsigned && rounded < 0)) {
    throw new TypeError(
      `${name} must be a safe${unsigned ? " non-negative" : ""} integer`,
    );
  }
  return rounded;
}

/** What each overlay calls its address. */
const PAGES = {
  alerts: "url",
  chat: "chatUrl",
  highlight: "highlightUrl",
  counter: "counterUrl",
} as const satisfies Record<Surface, keyof OverlayInfo>;

export function tauriApi(): CornetaApi {
  let corePromise: Promise<typeof import("@tauri-apps/api/core")> | undefined;
  const core = () => (corePromise ??= import("@tauri-apps/api/core"));
  let eventPromise: Promise<typeof import("@tauri-apps/api/event")> | undefined;
  const event = () => (eventPromise ??= import("@tauri-apps/api/event"));

  /** Says how something is now and then every change. */
  const follow = <T>(
    changes: string,
    question: string,
    cb: (now: T) => void,
  ) => {
    let cancelled = false;
    let changed = false;
    let unlisten: (() => void) | undefined;
    void (async () => {
      const [{ listen }, { invoke }] = await Promise.all([event(), core()]);
      const stop = await listen<T>(changes, (e) => {
        changed = true;
        cb(e.payload);
      });
      if (cancelled) return stop();
      unlisten = stop;
      const now = await invoke<T>(question);
      // A change announced in the meantime is newer than this answer.
      if (!cancelled && !changed) cb(now);
    })().catch(() => undefined);
    return () => {
      cancelled = true;
      unlisten?.();
    };
  };

  return {
    async getConfig() {
      const { invoke } = await core();
      return invoke<AppConfig>("get_config");
    },
    async takeConfigNotice() {
      const { invoke } = await core();
      return invoke<string | null>("take_config_notice");
    },
    async saveConfig(config) {
      const { invoke } = await core();
      return invoke<AppConfig>("save_config", { config });
    },
    subscribeConfigChanged(cb) {
      let cancelled = false;
      let unlisten: (() => void) | null = null;
      void event().then(({ listen }) =>
        listen<AppConfig>("config://changed", (e) => cb(e.payload)).then((u) =>
          cancelled ? u() : (unlisten = u),
        ),
      );
      return () => {
        cancelled = true;
        unlisten?.();
        unlisten = null;
      };
    },
    async setKey(targetId, key) {
      const { invoke } = await core();
      await invoke("set_key", { targetId, key });
    },
    async clearKey(targetId) {
      const { invoke } = await core();
      await invoke("clear_key", { targetId });
    },
    async forgetKey(id) {
      const { invoke } = await core();
      await invoke("forget_key", { id });
    },
    async detectEncoders() {
      const { invoke } = await core();
      return invoke<EncoderInfo[]>("detect_encoders");
    },
    async testUpload() {
      const { invoke } = await core();
      return invoke<number>("test_upload");
    },
    async setAutostart(enabled) {
      const { invoke } = await core();
      await invoke("set_autostart", { enabled });
    },
    async start(operationId, resume) {
      const { invoke } = await core();
      await invoke("start_engine", {
        operationId: operationId ?? null,
        resume: resume ?? null,
      });
    },
    async stop(operationId) {
      const { invoke } = await core();
      await invoke("stop_engine", { operationId: operationId ?? null });
    },
    async droppedLive() {
      const { invoke } = await core();
      return invoke<DroppedLiveInfo | null>("dropped_live");
    },
    async endDroppedLive() {
      const { invoke } = await core();
      await invoke("end_dropped_live");
    },
    async joinTarget(targetId) {
      const { invoke } = await core();
      await invoke("join_target", { targetId });
    },
    async setTargetPaused(targetId, paused) {
      const { invoke } = await core();
      await invoke("set_target_paused", { targetId, paused });
    },
    async retryTarget(targetId) {
      const { invoke } = await core();
      await invoke("retry_target", { targetId });
    },
    async reencodeTarget(targetId) {
      const { invoke } = await core();
      await invoke("reencode_target", { targetId });
    },
    async setForceBrb(on) {
      const { invoke } = await core();
      await invoke("set_force_brb", { on });
    },
    subscribe(cb, onVideoStall) {
      let cancelled = false;
      const stops: Array<() => void> = [];
      const add = (stop: () => void) => (cancelled ? stop() : stops.push(stop));
      void event().then(({ listen }) => {
        void listen<EngineSnapshot>("engine://status", (e) =>
          cb(e.payload),
        ).then(add);
        if (onVideoStall)
          void listen("engine://video-stalled", onVideoStall).then(add);
      });
      return () => {
        cancelled = true;
        stops.forEach((stop) => stop());
        stops.length = 0;
      };
    },
    async latestSessionEndedAt() {
      return (await core()).invoke<number | null>("latest_session_ended_at");
    },
    subscribeSessionsChanged(cb) {
      let cancelled = false;
      let unlisten: (() => void) | null = null;
      void event().then(({ listen }) =>
        listen("sessions://changed", () => cb()).then((u) =>
          cancelled ? u() : (unlisten = u),
        ),
      );
      return () => {
        cancelled = true;
        unlisten?.();
        unlisten = null;
      };
    },
    async listSessions() {
      const { invoke } = await core();
      return invoke<SessionMeta[]>("list_sessions");
    },
    async listLives() {
      const { invoke } = await core();
      return invoke<LiveSummary[]>("list_lives");
    },
    async setSessionPinned(id, pinned) {
      const { invoke } = await core();
      await invoke("set_session_pinned", { id, pinned });
    },
    async sessionRevisions(ids) {
      const { invoke } = await core();
      return invoke<Record<string, string>>("session_revisions", { ids });
    },
    async readSession(id) {
      const { invoke } = await core();
      return invoke<string>("read_session", { id });
    },
    async readSessionBytes(id, chat = false) {
      const { invoke } = await core();
      return invoke<ArrayBuffer>("read_session_bytes", { id, chat });
    },
    async saveTextFile(file) {
      const { invoke } = await core();
      const { content, ...meta } = file;
      return invoke<boolean>(
        "save_text_file",
        typeof content === "string"
          ? new TextEncoder().encode(content)
          : content,
        {
          headers: {
            "x-corneta-file": btoa(
              String.fromCharCode(
                ...new TextEncoder().encode(JSON.stringify(meta)),
              ),
            ),
          },
        },
      );
    },
    async readSessionChat(id) {
      const { invoke } = await core();
      return invoke<string>("read_session_chat", { id });
    },
    async setSessionAside(id, part, aside) {
      const { invoke } = await core();
      return invoke("set_session_aside", { id, part, aside });
    },
    async deleteSession(id) {
      const { invoke } = await core();
      await invoke("delete_session", { id });
    },
    async openSessionsDir() {
      const { invoke } = await core();
      await invoke("open_sessions_dir");
    },
    async recordCheckDir(dir) {
      const { invoke } = await core();
      return invoke<RecordDirCheck>("record_check_dir", { dir });
    },
    async recordPickDir() {
      const { invoke } = await core();
      return (await invoke<string | null>("record_pick_dir")) ?? null;
    },
    async recordTest(dir) {
      const { invoke } = await core();
      return invoke<string>("record_test", { dir });
    },
    async recordRetry() {
      const { invoke } = await core();
      await invoke("record_retry");
    },
    async recordVideoUrl(path) {
      const { invoke } = await core();
      return invoke("record_video_url", { path });
    },
    async releaseRecordVideo(url) {
      const { invoke } = await core();
      await invoke("release_record_video", { url });
    },
    async recordVideoStats(url) {
      const { invoke } = await core();
      return invoke("record_video_stats", { url });
    },
    async recordingReplayStatus(id, path) {
      const { invoke } = await core();
      return invoke("recording_replay_status", { id, path });
    },
    async prepareRecordingReplay(id, path) {
      const { invoke } = await core();
      return invoke("prepare_recording_replay", { id, path });
    },
    subscribeRecordingReplay(cb, onReady) {
      let cancelled = false;
      let unlisten: (() => void) | undefined;
      void event()
        .then(({ listen }) =>
          listen<{ id: string }>("recorder://replay-preparation", (event) => {
            if (!cancelled) cb(event.payload);
          }),
        )
        .then((stop) => {
          if (cancelled) stop();
          else {
            unlisten = stop;
            onReady?.();
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
        unlisten?.();
      };
    },
    async setSessionOffset(id, ms) {
      const { invoke } = await core();
      await invoke("set_session_offset", { id, ms: integerArg(ms, "ms") });
    },
    async deleteSessionRecordings(id) {
      const { invoke } = await core();
      await invoke("delete_session_recordings", { id });
    },
    async openRecordingFolder() {
      const { invoke } = await core();
      await invoke("open_recording_folder");
    },
    async addSessionMarker(id, t, label) {
      const { invoke } = await core();
      await invoke("add_session_marker", {
        id,
        t: integerArg(t, "t", true),
        label,
      });
    },
    async clipOnlyCopied(path) {
      const { invoke } = await core();
      return invoke("clip_only_copied", { path });
    },
    async exportClipSlices(slices, options = {}) {
      const { invoke } = await core();
      return invoke("export_clip_slices", {
        slices: slices.map((slice) => ({
          path: slice.path,
          startMs: integerArg(slice.startMs, "startMs", true),
          endMs: integerArg(slice.endMs, "endMs", true),
        })),
        ...options,
      });
    },
    async exportClipsBatch(dir, clips, format = "copy", reframe = null) {
      const { invoke } = await core();
      return invoke("export_clips_batch", {
        dir,
        clips: clips.map((clip) => ({
          slug: clip.slug,
          ...(clip.reframe ? { reframe: clip.reframe } : {}),
          slices: clip.slices.map((slice) => ({
            path: slice.path,
            startMs: integerArg(slice.startMs, "startMs", true),
            endMs: integerArg(slice.endMs, "endMs", true),
          })),
        })),
        format,
        reframe,
      });
    },
    async cancelClipsBatch() {
      const { invoke } = await core();
      await invoke("cancel_clips_batch");
    },
    async openClipsExportFolder() {
      const { invoke } = await core();
      await invoke("open_clips_export_folder");
    },
    subscribeClipsProgress(cb) {
      let cancelled = false;
      let unlisten: (() => void) | null = null;
      void event().then(({ listen }) =>
        listen<ClipProgressEvent>("clips://progress", (e) =>
          cb(e.payload),
        ).then((u) => (cancelled ? u() : (unlisten = u))),
      );
      return () => {
        cancelled = true;
        unlisten?.();
        unlisten = null;
      };
    },
    async chatStart() {
      const { invoke } = await core();
      await invoke("chat_start");
    },
    async chatStop() {
      const { invoke } = await core();
      await invoke("chat_stop");
    },
    async readQuestion(text, locale) {
      const { invoke } = await core();
      return invoke<ArrayBuffer>("read_question", { text, locale });
    },
    async setQuestionListening(on) {
      const { invoke } = await core();
      await invoke("set_question_listening", { on });
    },
    async asClick(run) {
      const { once, emitTo } = await event();
      // WebKit treats a page that receives a native event as if the user had clicked in it.
      await once("page://click", run);
      await emitTo("main", "page://click");
    },
    async chatHistory() {
      const { invoke } = await core();
      return invoke<[ChatMessage[], Alert[]]>("chat_history");
    },
    async chatRunning() {
      const { invoke } = await core();
      return invoke<boolean>("chat_running");
    },
    subscribeChatRunning(cb) {
      let cancelled = false;
      let unlisten: (() => void) | null = null;
      void event().then(({ listen }) =>
        listen<boolean>("chat://running", (e) => cb(e.payload)).then((u) =>
          cancelled ? u() : (unlisten = u),
        ),
      );
      return () => {
        cancelled = true;
        unlisten?.();
        unlisten = null;
      };
    },
    async chatSend(text, sources, reply) {
      const { invoke } = await core();
      return invoke<import("./types").ChatSendResult>("chat_send", {
        text,
        sources: sources ?? null,
        reply: reply ?? null,
      });
    },
    subscribeChatAuth(onAuth) {
      let cancelled = false;
      let unlisten: (() => void) | null = null;
      void event().then(({ listen }) =>
        listen<{ source: string; login: string; ok: boolean }>(
          "chat://auth",
          (e) => onAuth(e.payload),
        ).then((u) => (cancelled ? u() : (unlisten = u))),
      );
      return () => {
        cancelled = true;
        unlisten?.();
        unlisten = null;
      };
    },
    async setOauthConfig(c) {
      const { invoke } = await core();
      await invoke("set_oauth_config", c);
    },
    async authStatus() {
      const { invoke } = await core();
      return await invoke("auth_status");
    },
    async accountLoginStart(platform, options) {
      const { invoke } = await core();
      await invoke("account_login_start", {
        platform,
        moderation: options?.moderation ?? null,
        streamKey: options?.streamKey ?? null,
      });
    },
    async accountLogout(platform) {
      const { invoke } = await core();
      return invoke("account_logout", { platform });
    },
    async fetchStreamKey(platform, targetId) {
      const { invoke } = await core();
      return invoke<{ login: string; url: string | null }>(
        "account_fetch_stream_key",
        { platform, targetId },
      );
    },
    async youtubeBroadcastRecoveryStatus() {
      const { invoke } = await core();
      return await invoke("youtube_broadcast_recovery_status");
    },
    async youtubeRetryBroadcastCleanup() {
      const { invoke } = await core();
      await invoke("youtube_retry_broadcast_cleanup");
    },
    async youtubeAcknowledgeUnknownBroadcast(confirmed) {
      const { invoke } = await core();
      await invoke("youtube_acknowledge_unknown_broadcast", { confirmed });
    },
    async setStreamInfo(info) {
      const { invoke } = await core();
      return await invoke("set_stream_info", info);
    },
    async streamTags(platform) {
      const { invoke } = await core();
      return await invoke("stream_tags", { platform });
    },
    async pickStreamCover() {
      const { invoke } = await core();
      return await invoke("pick_stream_cover");
    },
    async streamCover(name) {
      const { invoke } = await core();
      const picture = await invoke<string>("stream_cover", { name });
      return picture && `data:image/jpeg;base64,${picture}`;
    },
    async searchStreamCategories(query) {
      const { invoke } = await core();
      return await invoke("search_stream_categories", { query });
    },
    async capturedGame() {
      const { invoke } = await core();
      return await invoke("obs_captured_game");
    },
    async accountSaveOwnCredentials(platform, clientId, clientSecret) {
      const { invoke } = await core();
      await invoke("account_save_own_credentials", {
        platform,
        clientId,
        clientSecret,
      });
    },
    async accountClearOwnCredentials(platform) {
      const { invoke } = await core();
      await invoke("account_clear_own_credentials", { platform });
    },
    async accountUseOfficial(platform) {
      const { invoke } = await core();
      await invoke("account_use_official", { platform });
    },
    async accountUseOwnCredentials(platform) {
      const { invoke } = await core();
      await invoke("account_use_own_credentials", { platform });
    },
    async chatModerate(sourceId, action, opts) {
      const { invoke } = await core();
      await invoke("chat_moderate", {
        sourceId,
        action,
        nativeId: opts?.nativeId ?? null,
        author: opts?.author ?? null,
        authorId: opts?.authorId ?? null,
        seconds: opts?.seconds ?? null,
      });
    },
    subscribeAuthFlow(onAuth) {
      let cancelled = false;
      const uns: Array<() => void> = [];
      const add = (u: () => void) => (cancelled ? u() : uns.push(u));
      type AuthPayload = {
        state: string;
        userCode: string;
        verifyUri: string;
        verifyUriComplete?: string;
        login: string;
      };
      void event().then(({ listen }) => {
        for (const platform of ACCOUNT_PLATFORMS) {
          void listen<AuthPayload>(`auth://${platform}`, (e) =>
            onAuth(platform, e.payload),
          ).then(add);
        }
      });
      return () => {
        cancelled = true;
        uns.forEach((u) => u());
        uns.length = 0;
      };
    },
    async openChatWindow() {
      const { invoke } = await core();
      await invoke("open_chat_window");
    },
    async textHeldBack() {
      const { invoke } = await core();
      return invoke("text_held_back");
    },
    subscribeTextHeldBack(cb) {
      const sub = event().then(({ listen }) =>
        listen<boolean>("text-size://held-back", (e) => cb(e.payload)),
      );
      return () => {
        void sub.then((off) => off());
      };
    },
    async gameChat() {
      const { invoke } = await core();
      return invoke<GameChatState>("game_chat");
    },
    async setGameChat(on) {
      const { invoke } = await core();
      await invoke("set_game_chat", { on });
    },
    async openThroughX11(on) {
      const { invoke } = await core();
      await invoke("open_through_x11", { on });
    },
    async reopenForGameChat() {
      const { invoke } = await core();
      await invoke("reopen_for_game_chat");
    },
    subscribeGameChat(cb) {
      let cancelled = false;
      let unlisten: (() => void) | null = null;
      void event().then(({ listen }) =>
        listen<GameChatState>("chat://game", (e) => cb(e.payload)).then((u) =>
          cancelled ? u() : (unlisten = u),
        ),
      );
      return () => {
        cancelled = true;
        unlisten?.();
        unlisten = null;
      };
    },
    async accountChatChannels() {
      const { invoke } = await core();
      return invoke<AccountChatChannel[]>("account_chat_channels");
    },
    subscribeChat(onMsg, onStatus, onDelete, onReset) {
      // Async listeners may resolve after effect cleanup; unregister late subscriptions to avoid duplicates.
      let cancelled = false;
      const uns: Array<() => void> = [];
      const add = (u: () => void) => (cancelled ? u() : uns.push(u));
      void event().then(({ listen }) => {
        if (onReset) void listen("chat://reset", onReset).then(add);
        void listen<ChatMessage[]>("chat://messages", (e) =>
          e.payload.forEach((message) => onMsg(message)),
        ).then(add);
        void listen<ChatStatus>("chat://status", (e) =>
          onStatus(e.payload),
        ).then(add);
        void listen<ChatDelete>("chat://delete", (e) =>
          onDelete(e.payload),
        ).then(add);
      });
      return () => {
        cancelled = true;
        uns.forEach((u) => u());
        uns.length = 0;
      };
    },
    subscribeChatSide(onEvent) {
      let cancelled = false;
      const uns: Array<() => void> = [];
      const add = (u: () => void) => (cancelled ? u() : uns.push(u));
      void event().then(({ listen }) => {
        void listen<{ platform: string; source: string; modes: ChatModes }>(
          "chat://modes",
          (e) => onEvent({ kind: "modes", ...e.payload }),
        ).then(add);
        void listen<{
          platform: string;
          source: string;
          message: ChatMessage | null;
        }>("chat://pin", (e) => onEvent({ kind: "pin", ...e.payload })).then(
          add,
        );
        void listen<{
          platform: string;
          source: string;
          poll: ChatPoll | null;
        }>("chat://poll", (e) => onEvent({ kind: "poll", ...e.payload })).then(
          add,
        );
      });
      return () => {
        cancelled = true;
        uns.forEach((u) => u());
        uns.length = 0;
      };
    },
    subscribeAlerts(onAlert) {
      let cancelled = false;
      let unlisten: (() => void) | null = null;
      void event().then(({ listen }) =>
        listen<Alert>("alert://event", (e) => onAlert(e.payload)).then((u) =>
          cancelled ? u() : (unlisten = u),
        ),
      );
      return () => {
        cancelled = true;
        unlisten?.();
        unlisten = null;
      };
    },
    async alertsStart() {
      const { invoke } = await core();
      await invoke("alerts_start");
    },
    async alertsStop() {
      const { invoke } = await core();
      await invoke("alerts_stop");
    },
    subscribeAlertStatus(onStatus) {
      let cancelled = false;
      let unlisten: (() => void) | null = null;
      void event().then(({ listen }) =>
        listen<{ source: string; status: string }>("alert://status", (e) =>
          onStatus(e.payload),
        ).then((u) => (cancelled ? u() : (unlisten = u))),
      );
      return () => {
        cancelled = true;
        unlisten?.();
        unlisten = null;
      };
    },
    subscribeViewers(onViewers) {
      let cancelled = false;
      let unlisten: (() => void) | null = null;
      void event().then(({ listen }) =>
        listen<Viewers>("viewers://update", (e) => onViewers(e.payload)).then(
          (u) => (cancelled ? u() : (unlisten = u)),
        ),
      );
      return () => {
        cancelled = true;
        unlisten?.();
        unlisten = null;
      };
    },
    async obsSetStream(start, operationId) {
      const { invoke } = await core();
      return invoke<ObsAnswer>("obs_set_stream", {
        start,
        operationId: operationId ?? null,
      });
    },
    async testTarget(targetId) {
      const { invoke } = await core();
      return invoke<string>("test_target", { targetId });
    },
    async youtubeKeyCheck(key) {
      const { invoke } = await core();
      return invoke<string>("youtube_key_check", { key });
    },
    async alertTest(sourceId) {
      const { invoke } = await core();
      return invoke<string>("alert_test", { sourceId });
    },
    async openLogsDir() {
      const { invoke } = await core();
      await invoke("open_logs_dir");
    },
    async exportDiagnostics() {
      const { invoke } = await core();
      return invoke<boolean>("export_diagnostics");
    },
    async supportSummary() {
      const { invoke } = await core();
      return invoke<string>("support_summary");
    },
    async telemetryStatus() {
      const { invoke } = await core();
      return invoke<TelemetryStatus>("telemetry_status");
    },
    async telemetrySetConsent(input) {
      const { invoke } = await core();
      // The Rust command expects a named input argument; Tauri does not group these fields automatically.
      return invoke<TelemetryStatus>("telemetry_set_consent", { input });
    },
    async telemetryRegenerateId() {
      const { invoke } = await core();
      return invoke<TelemetryStatus>("telemetry_regenerate_id");
    },
    subscribeTelemetryChanged(cb) {
      let cancelled = false;
      let unlisten: (() => void) | null = null;
      void event().then(({ listen }) =>
        listen("telemetry://changed", () => cb()).then((u) =>
          cancelled ? u() : (unlisten = u),
        ),
      );
      return () => {
        cancelled = true;
        unlisten?.();
        unlisten = null;
      };
    },
    async notifyTelemetryChanged() {
      const { emit } = await event();
      await emit("telemetry://changed");
    },
    async registerShortcut(shortcut, action = "toggleLive") {
      const { invoke } = await core();
      await invoke("register_shortcut", { shortcut, action });
    },
    async usesDesktopShortcuts() {
      const { invoke } = await core();
      return invoke("uses_desktop_shortcuts");
    },
    async hasTray() {
      const { invoke } = await core();
      return invoke("has_tray");
    },
    async canPinWindows() {
      const { invoke } = await core();
      return invoke("can_pin_windows");
    },
    async openWindowMenu(x, y) {
      const { invoke } = await core();
      await invoke("open_window_menu", { x, y });
    },
    async manageDesktopShortcuts(operation, labels) {
      const { invoke } = await core();
      return invoke("manage_desktop_shortcuts", { operation, labels });
    },
    subscribeRecorder(cb) {
      let cancelled = false;
      let unlisten: (() => void) | null = null;
      void event().then(({ listen }) =>
        listen<{ kind: string; detail?: string | null }>(
          "recorder://status",
          (e) => cb(e.payload),
        ).then((u) => (cancelled ? u() : (unlisten = u))),
      );
      return () => {
        cancelled = true;
        unlisten?.();
      };
    },
    subscribeShortcut(cb) {
      let cancelled = false;
      let unlisten: (() => void) | null = null;
      void event().then(({ listen }) =>
        listen<ShortcutAction>("shortcut://action", (e) => cb(e.payload)).then(
          (u) => (cancelled ? u() : (unlisten = u)),
        ),
      );
      return () => {
        cancelled = true;
        unlisten?.();
        unlisten = null;
      };
    },
    async obsCheck() {
      const { invoke } = await core();
      return invoke<ObsCheck>("obs_check");
    },
    async obsEnvironment() {
      const { invoke } = await core();
      return invoke<ObsEnvironment>("obs_environment");
    },
    async openObs() {
      const { invoke } = await core();
      await invoke("open_obs");
    },
    async pickIngestPort() {
      const { invoke } = await core();
      return invoke<AppConfig>("pick_ingest_port");
    },
    async runRehearsal(rehearsalId) {
      const { invoke } = await core();
      return invoke<RehearsalReport>("run_rehearsal", { rehearsalId });
    },
    async cancelRehearsal(rehearsalId) {
      const { invoke } = await core();
      await invoke("cancel_rehearsal", { rehearsalId });
    },
    subscribeRehearsal(cb) {
      let cancelled = false;
      let unlisten: (() => void) | null = null;
      void event().then(({ listen }) =>
        listen<RehearsalReport>("rehearsal://progress", (e) =>
          cb(e.payload),
        ).then((u) => (cancelled ? u() : (unlisten = u))),
      );
      return () => {
        cancelled = true;
        unlisten?.();
        unlisten = null;
      };
    },
    async obsAutoconfigure() {
      const { invoke } = await core();
      await invoke("obs_autoconfigure");
    },
    async obsScenes() {
      const { invoke } = await core();
      return invoke<ObsScenes>("obs_scenes");
    },
    async obsScenePictures(scenes, onPicture, overlays = true) {
      const { invoke, Channel } = await core();
      const channel = new Channel<{ scene: string; picture: string }>();
      channel.onmessage = (still) => onPicture(still.scene, still.picture);
      await invoke("obs_scene_pictures", {
        scenes,
        overlays,
        onPicture: channel,
      });
    },
    async obsStream() {
      const { invoke } = await core();
      return invoke<ObsStream | null>("obs_stream");
    },
    async obsVideoCheck() {
      const { invoke } = await core();
      return invoke<ObsVideoCheck>("obs_video_check");
    },
    async obsVideoApply() {
      const { invoke } = await core();
      return invoke<ObsVideo>("obs_video_apply");
    },
    async obsVideoUndo() {
      const { invoke } = await core();
      await invoke("obs_video_undo");
    },
    async markMoment(label) {
      const { invoke } = await core();
      return invoke<PlatformMark[]>("mark_moment", { label: label ?? null });
    },
    async deckPairStart() {
      const { invoke } = await core();
      return invoke<DeckPairTicket>("deck_pair_start");
    },
    async deckPairAnswer(requestId, allow) {
      const { invoke } = await core();
      await invoke("deck_pair_answer", { requestId, allow });
    },
    async deckDeviceRemove(id) {
      const { invoke } = await core();
      await invoke("deck_device_remove", { id });
    },
    async deckRequestDone(id, ok, message) {
      const { invoke } = await core();
      await invoke("deck_request_done", { id, ok, message: message ?? null });
    },
    subscribeDeck(handlers) {
      let cancelled = false;
      const unlisteners: (() => void)[] = [];
      void event().then(async ({ listen }) => {
        let told = false;
        const tell = (status: DeckStatus) => {
          told = true;
          handlers.status?.(status);
        };
        const subscriptions = (
          await Promise.all([
            handlers.status &&
              listen<DeckStatus>("deck://status", (e) => tell(e.payload)),
            handlers.pairRequest &&
              listen<DeckPairRequest>("deck://pair-request", (e) =>
                handlers.pairRequest?.(e.payload),
              ),
            handlers.pairClosed &&
              listen<{ requestId: string }>("deck://pair-closed", (e) =>
                handlers.pairClosed?.(e.payload.requestId),
              ),
            handlers.request &&
              listen<DeckDesktopRequest>("deck://request", (e) =>
                handlers.request?.(e.payload),
              ),
          ])
        ).filter((u) => u !== undefined);
        if (cancelled) {
          subscriptions.forEach((u) => u());
          return;
        }
        unlisteners.push(...subscriptions);
        if (!handlers.status) return;
        // The deck can start while the listener is still being registered, so the first question comes after it.
        const { invoke } = await core();
        const now = await invoke<DeckStatus>("deck_status");
        if (!cancelled && !told) tell(now);
      });
      return () => {
        cancelled = true;
        unlisteners.splice(0).forEach((u) => u());
      };
    },
    async cameraLink() {
      const { invoke } = await core();
      return invoke<string>("camera_link");
    },
    async cameraReplaceLink() {
      const { invoke } = await core();
      await invoke("camera_replace_link");
    },
    async cameraObsAddSource() {
      const { invoke } = await core();
      await invoke("camera_obs_add_source");
    },
    subscribeCamera(cb) {
      return follow<CameraStatus>("camera://status", "camera_status", cb);
    },
    async exportConfig() {
      const { invoke } = await core();
      return invoke<boolean>("export_config");
    },
    async importConfig() {
      const { invoke } = await core();
      return invoke<boolean>("import_config");
    },
    async saveBrbSlate(slate, generation) {
      const { invoke } = await core();
      await invoke("save_brb_slate", {
        data: slate.wide,
        portrait: slate.tall,
        generation: generation ?? null,
      });
    },
    async brbSlateNeedsRefresh(generation) {
      const { invoke } = await core();
      return invoke<boolean>("brb_slate_needs_refresh", { generation });
    },
    async setBrbSlate() {
      const { invoke } = await core();
      return invoke<{ kind: "image" | "video"; fileName: string } | null>(
        "set_brb_slate",
      );
    },
    async clearBrbSlate() {
      const { invoke } = await core();
      await invoke("clear_brb_slate");
    },
    async getBrbSlatePreview() {
      const { invoke } = await core();
      return invoke<string>("get_brb_slate_preview");
    },
    async getLivePausePicture() {
      const { invoke } = await core();
      return invoke<string>("live_pause_picture");
    },
    async captureFrame() {
      const { invoke } = await core();
      return invoke<string>("capture_frame");
    },
    async mesaStartServer() {
      const { invoke } = await core();
      return invoke<MesaServerInfo>("mesa_start_server");
    },
    async mesaStopServer() {
      const { invoke } = await core();
      await invoke("mesa_stop_server");
    },
    async mesaObsAddSource(url) {
      const { invoke } = await core();
      await invoke("mesa_obs_add_source", { url });
    },
    async mesaObsAsleep() {
      const { invoke } = await core();
      return invoke<boolean>("mesa_obs_asleep");
    },
    async mesaObsRemoveSource() {
      const { invoke } = await core();
      await invoke("mesa_obs_remove_source");
    },
    async overlayStart() {
      const { invoke } = await core();
      return invoke<OverlayInfo>("overlay_start");
    },
    async overlayStop() {
      const { invoke } = await core();
      await invoke("overlay_stop");
    },
    async overlayStatus() {
      const { invoke } = await core();
      return invoke<OverlayInfo | null>("overlay_status");
    },
    async overlayPage(surface) {
      const { invoke } = await core();
      const info = await invoke<OverlayInfo | null>("overlay_status");
      return info && `${info[PAGES[surface]]}?preview=1`;
    },
    async overlayTest(alert) {
      const { invoke } = await core();
      await invoke("overlay_test", { alert: alert ?? null });
    },
    async overlayChatTest() {
      const { invoke } = await core();
      await invoke("overlay_chat_test");
    },
    async overlayHighlightMessage(message) {
      const { invoke } = await core();
      return invoke<ChatMessage>("overlay_highlight_message", { message });
    },
    async overlayClearHighlight() {
      const { invoke } = await core();
      await invoke("overlay_clear_highlight");
    },
    async overlayActiveHighlight() {
      const { invoke } = await core();
      return invoke<ChatMessage | null>("overlay_active_highlight");
    },
    async overlayHighlightTest() {
      const { invoke } = await core();
      await invoke("overlay_highlight_test");
    },
    subscribeHighlight(cb) {
      let unlisten: (() => void) | null = null;
      let stopped = false;
      void event().then(({ listen }) => {
        if (stopped) return;
        void listen<ChatMessage | null>("overlay://highlight", (ev) => {
          cb(ev.payload ?? null);
        }).then((fn) => {
          if (stopped) fn();
          else unlisten = fn;
        });
      });
      return () => {
        stopped = true;
        unlisten?.();
      };
    },
    async overlayObsAddSource(url, sourceName) {
      const { invoke } = await core();
      await invoke("overlay_obs_add_source", {
        url,
        ...(sourceName ? { sourceName } : {}),
      });
    },
    async overlayObsUpdateSource(url) {
      const { invoke } = await core();
      return invoke<number>("overlay_obs_update_source", { url });
    },
    async overlayMediaPick(sound) {
      const { invoke } = await core();
      return invoke<OwnFile | null>("overlay_media_pick", { sound });
    },
    async overlayMedia(file) {
      const { invoke } = await core();
      const bytes = await invoke<ArrayBuffer>("overlay_media", { file });
      return bytes.byteLength
        ? new Blob([bytes], { type: mediaType(file) })
        : null;
    },
    async installedFonts() {
      const { invoke } = await core();
      return invoke<string[]>("installed_fonts");
    },
    subscribeCounters(cb) {
      return follow<CounterState[]>("counters://changed", "list_counters", cb);
    },
    async changeCounter(id, delta) {
      const { invoke } = await core();
      return invoke<number>("change_counter", {
        id,
        delta: integerArg(delta, "delta"),
      });
    },
    async setCounter(id, value) {
      const { invoke } = await core();
      return invoke<number>("set_counter", {
        id,
        value: integerArg(value, "value", true),
      });
    },
    async openPrivacySettings(which) {
      const { invoke } = await core();
      await invoke("open_privacy_settings", { which });
    },
  };
}
