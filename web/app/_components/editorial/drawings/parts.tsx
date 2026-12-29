import { Fragment, type CSSProperties, type ReactNode } from "react";
import { barOf, type BarId } from "@/app/_bars/bars";
import { PLATFORM_LOGOS } from "@/app/_components/platform-logos";
import type { Locale } from "@/lib/i18n";
import { cn } from "../../ui";

export interface DrawingProps {
  locale: Locale;
}

export type Copy<T> = Record<Locale, T>;

const NAMES: Record<BarId, string> = {
  x: "X",
  tiktok: "TikTok",
  kick: "Kick",
  instagram: "Instagram",
  youtube: "YouTube",
  facebook: "Facebook",
  twitch: "Twitch",
};

export const colorsOf = (id: BarId) => {
  const { color, mark } = barOf(id);
  // Small white letters on this red fall short of the 4.5:1 that reading needs.
  const text = id === "youtube" ? "var(--ink)" : mark;
  return { "--c": color, "--m": mark, "--t": text } as CSSProperties;
};

/** A platform as a square of its color, with its name beside it where there is room. */
export function Platform({ id, bare = false }: { id: BarId; bare?: boolean }) {
  return (
    <span className={cn("d-platform", bare && "is-bare")} style={colorsOf(id)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={PLATFORM_LOGOS[id]} />
      </svg>
      <span>{NAMES[id]}</span>
    </span>
  );
}

/** A stretch of road for the video, in the color of who gets it. */
export function Lane({ id, children }: { id?: BarId; children?: ReactNode }) {
  return (
    <span className="d-lane" style={id ? colorsOf(id) : undefined}>
      {children ? <span>{children}</span> : null}
    </span>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <p className="d-title">{children}</p>;
}

/** An address that, where it does not fit, breaks after a slash and never in the middle of a name. */
export const Address = ({ children }: { children: string }) =>
  children.split(/(?<=\/)(?!\/)/).map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <wbr />}
      {part}
    </Fragment>
  ));

/** Who writes in the example chat: the same people as in the pictures of the app, each always on one platform. */
export const VIEWERS: Copy<readonly { id: BarId; who: string }[]> = {
  "pt-BR": [
    { id: "twitch", who: "lari_sono" },
    { id: "youtube", who: "Tia Neide" },
    { id: "kick", who: "ze_marmita" },
    { id: "twitch", who: "gui_do_miojo" },
  ],
  en: [
    { id: "twitch", who: "sleepy_lara" },
    { id: "youtube", who: "Aunt Nelly" },
    { id: "kick", who: "leftover_joe" },
    { id: "twitch", who: "noodle_gus" },
  ],
  es: [
    { id: "twitch", who: "lari_siesta" },
    { id: "youtube", who: "Tía Nélida" },
    { id: "kick", who: "don_tupper" },
    { id: "twitch", who: "memo_ramen" },
  ],
};

/** The example stream: a game with the streamer's camera in the corner. */
export const SCENE = "/images/editorial/shared/example-stream-scene.webp";

/** The same game by itself, as it runs on the streamer's monitor. */
export const GAME = "/images/editorial/shared/example-game-screen.webp";
