/** Which code of the streamer draws an overlay, and what Corneta tells it. */
import type { AlertKind } from "../../lib/types";
import type { Surface } from "../look";
import { OPTIONS, type FullLook } from "../options";
import type {
  CodeKey,
  CodePage,
  CodeUse,
  OverlayCode,
  OwnCode,
} from "../saved";

/** Bytes of each text, and of all of them. Match `MAX_TEXT` and `MAX_ALL` in `overlay_code.rs`. */
export const MAX_CODE = 400_000;
export const MAX_CODES = 2_000_000;

export const fits = (text: string, most = MAX_CODE): boolean =>
  text.length * 3 <= most || new TextEncoder().encode(text).length <= most;

/** Streamlabs has a widget for the chat and one for the alerts. */
export const USES: Record<Surface, readonly CodeUse[]> = {
  chat: ["css", "html", "streamlabs"],
  alerts: ["css", "html", "streamlabs"],
  highlight: ["css", "html"],
  counter: ["css", "html"],
};

/** A part of the screen, in pixels of the stream. */
export interface Area {
  width: number;
  height: number;
}
/** What Streamlabs suggests for each widget, so what most themes were drawn for. */
const AREAS: Partial<Record<Surface, Area>> = {
  chat: { width: 600, height: 600 },
  alerts: { width: 800, height: 600 },
};
export const areaOf = (surface: Surface, code: OwnCode = {}): Area => {
  const usual = AREAS[surface] ?? { width: 600, height: 600 };
  return {
    width: code.width ?? usual.width,
    height: code.height ?? usual.height,
  };
};

/** Letters in pixels, on overlays whose size nobody changed. */
export const USUAL_SIZE: Record<Surface, number> = {
  chat: 22,
  alerts: 32,
  highlight: 28,
  counter: 40,
};

/** What the style editor lends to the code. */
export interface Wear {
  accent: string;
  accent2: string;
  ink: string;
  /** A font of the overlays, by its id. */
  font: string;
  /** Letter size in pixels. */
  size: number;
  /** What the streamer changed on purpose, which a theme does not get to decide. */
  chosen: Record<"accent" | "ink" | "size", boolean>;
}

export interface Place extends Area {
  /** A corner or a side of the screen, such as `bottom-left`. */
  at: string;
  margin: number;
  x: number;
  y: number;
  /** Percent of the screen that a page of the streamer may take from side to side. */
  span: number;
}

export interface Motion {
  show: string;
  hide: string;
  letters: string;
}
/** How a Streamlabs alert moves until somebody chooses. */
export const MOTION: Motion = {
  show: "fadeIn",
  hide: "fadeOut",
  letters: "none",
};

/** An overlay drawn by code of the streamer. */
export interface Coded {
  use: "html" | "streamlabs";
  page: Required<CodePage>;
  wear: Wear;
  place: Place;
  motion: Motion;
}

/** The code of an overlay, or of one kind of alert when it has its own. */
export function codeFor(
  codes: OverlayCode | undefined,
  surface: Surface,
  kind?: AlertKind,
): OwnCode {
  const own = kind && codes?.[`alerts.${kind}`];
  return (own?.use ? own : codes?.[surface]) ?? {};
}

/** Corneta keeps drawing until there is something to draw in its place. */
export function pageOf(code: OwnCode): Coded["use"] | null {
  const { use } = code;
  if (use === "html") return code.html?.html?.trim() ? use : null;
  if (use !== "streamlabs") return null;
  const { html, css, js } = code.streamlabs ?? {};
  return [html, css, js].some((text) => text?.trim()) ? use : null;
}

/**
 * Whether code draws the overlay instead of Corneta, which takes another page. Alerts decide it one by
 * one.
 */
export const codeDraws = (
  codes: OverlayCode | undefined,
  surface: Surface,
): boolean => surface !== "alerts" && !!pageOf(codeFor(codes, surface));

export const extraCss = (
  codes: OverlayCode | undefined,
  surface: Surface,
): string => {
  const { use, css } = codes?.[surface] ?? {};
  return use === "css" ? (css ?? "") : "";
};

const INKS: Record<string, string> = {
  auto: "#ffffff",
  white: "#ffffff",
  black: "#0b0805",
};

export function codedBy(
  code: OwnCode,
  surface: Surface,
  look: FullLook,
  at: string,
  size: number,
): Coded | null {
  const use = pageOf(code);
  if (!use) return null;
  const { accent, accent2, ink } = look;
  return {
    use,
    page: { html: "", css: "", js: "", fields: "", ...code[use] },
    wear: {
      accent,
      accent2,
      ink:
        ink === "accent"
          ? accent
          : ink === "accent2"
            ? accent2
            : (INKS[ink] ?? ink),
      font: look.font,
      size,
      chosen: {
        accent: accent !== OPTIONS.accent.base,
        ink: ink !== OPTIONS.ink.base,
        size: size !== USUAL_SIZE[surface],
      },
    },
    place: {
      at,
      margin: look.margin,
      x: look.nudgeX,
      y: look.nudgeY,
      span: surface === "chat" ? look.width : 100,
      ...areaOf(surface, code),
    },
    motion: {
      show: code.show ?? MOTION.show,
      hide: code.hide ?? MOTION.hide,
      letters: code.letters ?? MOTION.letters,
    },
  };
}

/** Whether an overlay, or any kind of alert, is set to use code, even while there is none. */
export const usesCode = (
  codes: OverlayCode | undefined,
  surface: Surface,
): boolean =>
  (Object.entries(codes ?? {}) as [CodeKey, OwnCode][]).some(
    ([key, { use }]) => use && use !== "none" && key.split(".")[0] === surface,
  );
