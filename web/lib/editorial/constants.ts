export const EDITORIAL_LOCALES = ["pt-BR", "en", "es"] as const;
export const EDITORIAL_COLLECTIONS = ["help", "guides"] as const;
export const EDITORIAL_KINDS = [
  "guide",
  "help",
  "comparison",
  "troubleshooting",
] as const;
export const EDITORIAL_INTENTS = [
  "informational",
  "support",
  "commercial",
  "navigational",
] as const;

export const HELP_CATEGORIES = [
  "getting-started",
  "streaming-software",
  "platforms",
  "quality",
  "during-the-stream",
  "chat-and-alerts",
  "reports-and-data",
  "troubleshooting",
] as const;

export const GUIDE_CATEGORIES = [
  "multistream",
  "quality",
  "operations",
  "security",
  "comparisons",
] as const;

export const EDITORIAL_CATEGORIES = [
  ...HELP_CATEGORIES,
  ...GUIDE_CATEGORIES,
] as const;

export const EDITORIAL_IMAGE_KINDS = [
  "screenshot",
  "diagram",
  "generated",
] as const;

export const EDITORIAL_IMAGE_SOURCES = [
  "corneta",
  "obs",
  "twitch",
  "youtube",
  "kick",
  "original",
  "generated",
] as const;

export const EDITORIAL_IMAGE_RIGHTS = ["owned", "permitted"] as const;
export const EDITORIAL_IMAGE_LANGUAGES = [
  ...EDITORIAL_LOCALES,
  "none",
] as const;

export const EDITORIAL_SOURCE_KINDS = [
  "official",
  "primary",
  "internal",
  "reference",
] as const;

export const DEFAULT_READING_WORDS_PER_MINUTE = 220;

export const EDITORIAL_CONTENT_ID_PATTERN =
  /^(?:help|guide)_[a-z0-9]+(?:_[a-z0-9]+)*$/;
export const LOWERCASE_ASCII_KEBAB_CASE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const TRANSLATION_KEY_PATTERN = /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/;

// These path categories require human approval; matching a pattern is not evidence.
// Bump the policy version when the approval contract changes.
export const EDITORIAL_ENGLISH_PATH_APPROVALS = {
  version: 5,
  paths: [
    "/guides/multistream/obs-multistream",
    "/guides/multistream/twitch-youtube-simultaneously",
    "/guides/multistream/local-vs-cloud",
    "/guides/multistream/twitch-youtube-kick",
    "/guides/quality/multistream-upload-speed",
    "/guides/quality/twitch-youtube-kick-bitrate",
    "/guides/quality/live-stream-encoders",
    "/guides/quality/copy-vs-transcode",
    "/guides/quality/why-stream-lags",
    "/guides/quality/dropped-frames",
    "/guides/multistream/one-platform-disconnected",
    "/guides/multistream/simulcasting-rules",
    "/guides/operations/unified-chat-rules",
    "/guides/operations/obs-closed-during-stream",
    "/guides/operations/analyze-stream-drop",
    "/guides/security/protect-stream-key",
    "/guides/comparisons/restream-alternative",
    "/guides/multistream/horizontal-and-vertical-live",
    "/guides/operations/chat-alerts-obs",
    "/guides/quality/multistream-low-end-pc",
    "/guides/quality/resolution-and-fps",
    "/guides/quality/streaming-glossary",
    "/guides/comparisons/multistream-tools",
    "/help/getting-started/first-stream",
    "/help/streaming-software/automatic-obs-setup",
    "/help/platforms/manage-platform",
    "/help/platforms/streaming-keys-and-urls",
    "/help/quality/quality-modes",
    "/help/quality/test-upload",
    "/help/quality/stream-metrics",
    "/help/quality/auto-bitrate",
    "/help/streaming-software/brb-screen",
    "/help/chat-and-alerts/unified-chat-setup",
    "/help/chat-and-alerts/obs-browser-source-overlay",
    "/help/reports-and-data/export-safe-diagnostic",
    "/help/reports-and-data/post-live-report",
    "/help/troubleshooting/stream-statuses",
    "/help/troubleshooting/obs-not-found",
    "/help/troubleshooting/platform-reconnecting",
    "/help/getting-started/install-and-update",
    "/help/getting-started/rehearsal",
    "/help/streaming-software/streamlabs-and-other-software",
    "/help/platforms/sign-in-accounts",
    "/help/platforms/title-tags-category",
    "/help/platforms/youtube-automatic",
    "/help/quality/audio-level",
    "/help/during-the-stream/live-screen",
    "/help/during-the-stream/phone-deck",
    "/help/during-the-stream/shortcuts",
    "/help/chat-and-alerts/chat-over-game",
    "/help/chat-and-alerts/chat-questions",
    "/help/chat-and-alerts/counters",
    "/help/chat-and-alerts/overlay-styles",
    "/help/reports-and-data/move-to-another-pc",
    "/help/reports-and-data/recording-and-clips",
    "/help/reports-and-data/what-leaves-your-pc",
    "/help/reports-and-data/year-in-review",
    "/guides/quality/best-obs-settings",
    "/guides/quality/bitrate-quality-test",
    "/guides/multistream/what-is-multistream",
    "/guides/multistream/kick-live-with-obs",
    "/guides/multistream/instagram-live-from-pc",
    "/guides/multistream/tiktok-live-from-pc",
    "/guides/operations/black-screen-no-sound",
    "/guides/operations/chat-on-one-monitor",
    "/guides/operations/vertical-clips-from-stream",
    "/guides/quality/blurry-stream",
  ],
} as const;

/** Human-approved screens of the app. Each one exists once per language: the pt-BR file has no suffix, the others end in -en and -es. */
const EDITORIAL_SCREENS: Readonly<Record<string, readonly string[]>> = {
  chat: [
    "corneta-chat-alert-sources",
    "corneta-chat-channels",
    "corneta-chat-display",
    "corneta-chat-first-time",
    "corneta-chat-live",
    "corneta-chat-moderate",
    "corneta-chat-over-game",
    "corneta-chat-questions",
  ],
  live: [
    "corneta-category-suggestion",
    "corneta-live-add-platform",
    "corneta-live-change-title",
    "corneta-live-come-back",
    "corneta-live-ended",
    "corneta-live-losing",
    "corneta-live-obs-gone",
    "corneta-live-on-air",
    "corneta-live-opening-obs",
    "corneta-live-paused",
    "corneta-live-pc-load",
    "corneta-live-pc-strained",
    "corneta-live-ready",
    "corneta-live-row-menu",
    "corneta-live-row-numbers",
    "corneta-live-states",
    "corneta-obs-not-pointed",
    "corneta-rehearsal-done",
    "corneta-rehearsal-running",
    "corneta-title-cover",
    "corneta-title-own",
    "corneta-title-used-before",
    "corneta-warning-black-screen",
  ],
  overlays: [
    "corneta-overlay-bots",
    "corneta-overlay-by-hand",
    "corneta-overlay-code",
    "corneta-overlay-counter",
    "corneta-overlay-editor",
    "corneta-overlay-on-air",
    "corneta-overlay-panel",
    "corneta-overlay-sounds",
    "corneta-overlay-styles-wall",
    "corneta-overlay-which-chats",
    "corneta-overlay-your-look",
  ],
  phone: [
    "corneta-phone-allow",
    "corneta-phone-chat",
    "corneta-phone-deck",
    "corneta-phone-qr",
    "corneta-phone-turn-on",
  ],
  platforms: [
    "corneta-platform-account",
    "corneta-platform-instagram",
    "corneta-platform-key-paste",
    "corneta-platform-list",
    "corneta-platform-open",
    "corneta-platform-picker",
    "corneta-platform-upright",
    "corneta-profiles",
    "corneta-vertical-frame",
  ],
  quality: [
    "corneta-internet-measured",
    "corneta-obs-adjust",
    "corneta-quality-adjust",
    "corneta-quality-encoders",
    "corneta-quality-obs-guide",
    "corneta-quality-obs-sends",
    "corneta-quality-table",
  ],
  reports: [
    "corneta-clip-cutter",
    "corneta-clip-several",
    "corneta-clip-upright",
    "corneta-report-download",
    "corneta-report-image",
    "corneta-report-list",
    "corneta-report-live",
    "corneta-report-month",
    "corneta-report-replay",
    "corneta-report-technical",
    "corneta-report-year",
  ],
  settings: [
    "corneta-about-help",
    "corneta-audio-level",
    "corneta-bitrate-no-effect",
    "corneta-bitrate-protection",
    "corneta-data-backup",
    "corneta-data-diagnostic",
    "corneta-data-sending",
    "corneta-pause-screen-choose",
    "corneta-protections",
    "corneta-recording-settings",
    "corneta-settings-desktop",
    "corneta-settings-language",
    "corneta-settings-obs",
    "corneta-settings-obs-address",
    "corneta-shortcuts",
    "corneta-shortcuts-alt-held",
    "corneta-update-notice",
    "corneta-warnings-protection",
  ],
  setup: [
    "corneta-obs-program-picker",
    "corneta-setup-connect-platforms",
    "corneta-setup-obs-lights",
    "corneta-setup-obs-point",
    "corneta-setup-pick-platforms",
    "corneta-setup-rehearsal",
  ],
};

/** Human-approved public asset paths; baseName and the original's directory must mirror each one. */
export const EDITORIAL_ENGLISH_ASSET_PATH_APPROVALS: {
  readonly version: number;
  readonly paths: readonly string[];
} = {
  version: 14,
  paths: [
    "/images/editorial/shared/example-game-screen.webp",
    "/images/editorial/shared/example-score-38.webp",
    "/images/editorial/shared/example-score-58.webp",
    "/images/editorial/shared/example-score-79.webp",
    "/images/editorial/shared/example-stream-scene.webp",
    ...Object.entries(EDITORIAL_SCREENS).flatMap(([directory, names]) =>
      names.flatMap((name) =>
        ["", "-en", "-es"].map(
          (suffix) => `/images/editorial/${directory}/${name}${suffix}.webp`,
        ),
      ),
    ),
  ],
};

export const EDITORIAL_PUBLIC_ASSET_PATTERN =
  /^\/images\/editorial(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)+\.(?:avif|webp|svg)$/;
export const EDITORIAL_ORIGINAL_ASSET_PATTERN =
  /^assets\/originals(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)+\.(?:png|jpe?g|svg|webp|avif)$/;

export const EDITORIAL_ASSET_MAX_BYTES = 512 * 1024;
