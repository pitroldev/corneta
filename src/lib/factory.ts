import type { AppConfig, PlatformId, Target } from "./types";
import { PLATFORMS, STARTER_PLATFORMS } from "./platforms";
import { GAME_CHAT_KEYS } from "./shortcuts";
import { INGEST_URL_RE } from "./validation";
import { uid } from "./utils";

export function makeTarget(platformId: PlatformId): Target {
  const preset = PLATFORMS[platformId];
  return {
    id: uid("tgt"),
    platformId,
    name: preset.name,
    enabled: true,
    protocol: preset.protocol,
    ingestUrl: INGEST_URL_RE.test(preset.ingestUrl) ? preset.ingestUrl : "",
    hasKey: false,
    encoding: {
      action: "transcode",
      preset: { ...preset.recommended },
      encoder: "auto",
    },
  };
}

export function defaultConfig(): AppConfig {
  const targets = STARTER_PLATFORMS.map(makeTarget);
  const profId = uid("prof");
  return {
    schemaVersion: 1,
    revision: 0,
    ingest: {
      protocol: "rtmp",
      host: "127.0.0.1",
      port: 1935,
      app: "live",
      key: "obs",
    },
    mode: "hybrid",
    targets,
    settings: {
      minimizeToTray: true,
      autostart: false,
      obsPassword: "",
      autoStartObs: true,
      obsManual: false,
      encoderApp: null,
      liveShortcut: "CommandOrControl+Alt+L",
      markMomentShortcut: "",
      brbShortcut: "",
      youtubeApiKey: "",
      chatSources: [],
      alertSources: [],
      chatShowEmotes: true,
      chatShowBadges: true,
      chatShowPlatform: true,
      chatShowSource: false,
      chatShowTimestamps: false,
      chatShowViewers: true,
      theme: "dark",
      language: "auto",
      chatFontSize: 14,
      alertFontSize: 14,
      chatBothLayout: "auto",
      chatBothAlertsFirst: false,
      chatBothSplit: 35,
      brbEnabled: true,
      brbSlateKind: "auto",
      autoBitrate: true,
      loudnessNormalize: false,
      loudnessTargetLufs: -14,
      blackScreenAlert: false,
      frozenFrameAlert: false,
      silentAudioAlert: false,
      youtubeAutoLive: true,
      youtubePrivacy: "public",
      youtubeMadeForKids: false,
      streamTitle: "",
      streamCategory: "",
      streamOverrides: {},
      chatAutoConnect: true,
      chatPopoutTab: "both",
      chatShowAlertsPanel: false,
      overlayEnabled: false,
      overlaySound: true,
      overlayPosition: "top",
      overlayPort: 7393,
      deckEnabled: false,
      deckPort: 7394,
      deckLayout: [],
      deckCombos: [],
      deckDevices: [],
      overlayChatPosition: "bottom",
      overlayDurationSecs: 6,
      overlayScale: "md",
      overlayShowFollows: true,
      overlayChatSize: 22,
      overlayChatMax: 12,
      overlayChatBadges: true,
      overlayChatPlatform: true,
      overlayChatHideCommands: false,
      overlayChatFadeSecs: 0,
      overlayChatHidden: [],
      overlayHighlightPosition: "bottom",
      overlayHighlightDurationSecs: 0,
      overlayHighlightTheme: "dark",
      counters: [],
      overlayCounterPosition: "top-right",
      overlayCounterScale: "md",
      counterUpShortcut: "",
      counterDownShortcut: "",
      ...GAME_CHAT_KEYS,
      // Keep both recording defaults disabled, matching Rust Settings::default().
      recordVideo: false,
      recordVideoDir: "",
      recordVideoKeepGb: 20,
      recordChat: false,
    },
    profiles: [{ id: profId, name: "Padrão", mode: "hybrid", targets }],
    activeProfileId: profId,
  };
}

export function obsIngestUrl(cfg: AppConfig["ingest"]): string {
  return `${cfg.protocol}://${cfg.host}:${cfg.port}/${cfg.app}`;
}
