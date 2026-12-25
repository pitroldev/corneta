import type { Locale } from "./i18n";

// Portuguese and English have their own cut of the video, so chapter times differ between them;
// Spanish plays the English cut with Spanish captions.

type ChapterId = "obs" | "platforms" | "golive" | "chat";

type Still = { src: string; width: number; height: number };

export type DeckPin = "mark" | "brb" | "scene";

type LocaleMedia = {
  video: {
    webm: string;
    mp4: string;
    /** Spoken language; captions start on when it is not the page's. */
    language: Locale;
    captions: string;
    seconds: number;
  };
  poster: Still;
  chapters: Record<ChapterId, number>;
  features: Record<
    | "independent"
    | "chat"
    | "protection"
    | "deckSideways"
    | "deckComboSteps"
    | "deckComboKey"
    | "reportChart"
    | "reportMoments",
    Still
  >;
  // The quality screen wraps differently in each language, so these crops differ in height.
  honest: { wide: Still; narrow: Still };
  // Percent of the framed sideways deck; the rows of keys fall in other places in each language.
  deckPins: Record<DeckPin, { x: number; y: number }>;
};

const still = (
  locale: Locale,
  name: string,
  width: number,
  height: number,
) => ({
  src: `/images/lp/${locale}/${name}.webp`,
  width,
  height,
});

const shared = (locale: Locale) => ({
  poster: still(locale, "poster", 1920, 1080),
  features: {
    independent: still(locale, "feat-independent", 1496, 464),
    chat: still(locale, "feat-chat", 1496, 572),
    protection: still(locale, "feat-protection", 832, 942),
    deckSideways: still(locale, "feat-deck-sideways", 1688, 780),
    deckComboSteps: still(locale, "feat-deck-combo-steps", 780, 640),
    deckComboKey: still(locale, "feat-deck-combo-key", 780, 700),
    reportChart: still(locale, "feat-report", 1496, 692),
    reportMoments: still(locale, "feat-report-moments", 800, 658),
  },
});

const ENGLISH_VIDEO: LocaleMedia["video"] = {
  webm: "/video/corneta-en.webm",
  mp4: "/video/corneta-en.mp4",
  language: "en",
  captions: "/video/corneta-en.vtt",
  seconds: 92,
};

const ENGLISH_CHAPTERS: LocaleMedia["chapters"] = {
  obs: 28.4,
  platforms: 33.5,
  golive: 45.0,
  chat: 60.8,
};

const MEDIA: Record<Locale, LocaleMedia> = {
  "pt-BR": {
    video: {
      webm: "/video/corneta-pt-BR.webm",
      mp4: "/video/corneta-pt-BR.mp4",
      language: "pt-BR",
      captions: "/video/corneta-pt-BR.vtt",
      seconds: 94,
    },
    chapters: {
      obs: 28.5,
      platforms: 34.7,
      golive: 47.2,
      chat: 64.6,
    },
    honest: {
      wide: still("pt-BR", "honest-modes", 1528, 542),
      narrow: still("pt-BR", "honest-mode", 518, 486),
    },
    deckPins: {
      mark: { x: 64.1, y: 5.5 },
      brb: { x: 80.5, y: 5.5 },
      scene: { x: 47.4, y: 38.3 },
    },
    ...shared("pt-BR"),
  },
  en: {
    video: ENGLISH_VIDEO,
    chapters: ENGLISH_CHAPTERS,
    honest: {
      wide: still("en", "honest-modes", 1528, 574),
      narrow: still("en", "honest-mode", 518, 518),
    },
    deckPins: {
      mark: { x: 64.1, y: 5.5 },
      brb: { x: 80.5, y: 5.5 },
      scene: { x: 47.4, y: 43.3 },
    },
    ...shared("en"),
  },
  es: {
    video: { ...ENGLISH_VIDEO, captions: "/video/corneta-es.vtt" },
    chapters: ENGLISH_CHAPTERS,
    poster: still("es", "poster", 1920, 1080),
    // Captured from a later interface than the other two, so nearly every crop has its own size.
    features: {
      independent: still("es", "feat-independent", 1496, 476),
      chat: still("es", "feat-chat", 1496, 668),
      protection: still("es", "feat-protection", 832, 1342),
      deckSideways: still("es", "feat-deck-sideways", 1792, 828),
      deckComboSteps: still("es", "feat-deck-combo-steps", 780, 874),
      deckComboKey: still("es", "feat-deck-combo-key", 824, 828),
      reportChart: still("es", "feat-report", 1496, 694),
      reportMoments: still("es", "feat-report-moments", 780, 658),
    },
    honest: {
      wide: still("es", "honest-modes", 1528, 736),
      narrow: still("es", "honest-mode", 518, 526),
    },
    deckPins: {
      mark: { x: 97.1, y: 5.1 },
      brb: { x: 45.2, y: 33.6 },
      scene: { x: 79.8, y: 33.6 },
    },
  },
};

export const lpMedia = (locale: Locale) => MEDIA[locale];

export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
