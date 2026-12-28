import type { FilmMedia } from "@/app/_bars/clips";
import type { Locale } from "./i18n";

// Each language has its own film, with its own voices, so the chapters start at different times.

type ChapterId = "obs" | "platforms" | "golive" | "chat";

type LocaleMedia = {
  video: { webm: string; mp4: string; captions: string; seconds: number };
  poster: { src: string; width: number; height: number };
  chapters: Record<ChapterId, number>;
};

// Visitors keep what is in `/video/` for days, so a new cut needs a name that nobody has stored yet.
const CUT = 2;

const film = (
  locale: Locale,
  seconds: number,
  chapters: LocaleMedia["chapters"],
): LocaleMedia => ({
  video: {
    webm: `/video/film-${locale}-${CUT}.webm`,
    mp4: `/video/film-${locale}-${CUT}.mp4`,
    captions: `/video/film-${locale}-${CUT}.vtt`,
    seconds,
  },
  poster: {
    src: `/images/lp/${locale}/film.webp`,
    width: 1920,
    height: 1080,
  },
  chapters,
});

const MEDIA: Record<Locale, LocaleMedia> = {
  "pt-BR": film("pt-BR", 184, {
    obs: 19.3,
    platforms: 25.4,
    golive: 51.5,
    chat: 64.3,
  }),
  en: film("en", 199, {
    obs: 20.7,
    platforms: 28.2,
    golive: 57.1,
    chat: 70.9,
  }),
  es: film("es", 206, {
    obs: 22.2,
    platforms: 29.7,
    golive: 58.9,
    chat: 72.5,
  }),
};

// Illustrative footage for the simulated stream: two webcams and a game that does not exist. None of it
// carries text, so every language shares it.
export const films: FilmMedia = {
  caio: { video: "/video/caio.mp4", still: "/images/lp/caio.webp" },
  nina: { video: "/video/nina.mp4", still: "/images/lp/nina.webp" },
  game: { video: "/video/game.mp4", still: "/images/lp/game.webp" },
};

export const lpMedia = (locale: Locale) => MEDIA[locale];

export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
