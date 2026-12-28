import type { AlertKind, AppSettings } from "../lib/types";
import type { AlertOptions, CodedAlerts } from "./alerts";
import type { ChatOptions } from "./chat";
import { codedBy, codeFor, USUAL_SIZE, type Coded } from "./code/options";
import type { CounterOptions } from "./counter";
import type { HighlightOptions } from "./highlight";
import {
  completeLook,
  isEmptyLook,
  readLook,
  sharedLook,
  SURFACES,
  type Surface,
} from "./look";
import type { FullLook, Look } from "./options";
import type { AlertChange, AlertRules, OtherSurface } from "./saved";
import { isSound } from "./sounds";

/** Letter size of a counter. */
export const COUNTER_PIXELS: Record<string, number> = {
  sm: 30,
  md: USUAL_SIZE.counter,
  lg: 54,
};

export const OTHER_SURFACES = SURFACES.filter(
  (surface): surface is OtherSurface => surface !== "chat",
);

/** Settings as they arrive on a page: from a newer or an older Corneta, with anything missing. */
export type OverlaySettings = {
  [
    K in keyof AppSettings as K extends `overlay${string}` ? K : never
  ]?: AppSettings[K];
};

const clamp = (value: unknown, min: number, max: number, base: number) => {
  const n = typeof value === "number" ? value : parseInt(String(value), 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : base;
};

export const isOff = (settings: OverlaySettings, surface: Surface): boolean =>
  settings.overlayOff?.includes(surface) ?? false;

/** Everything a surface wears, before the options nobody touched are filled in. */
export function lookOf(settings: OverlaySettings, surface: Surface): Look {
  const chat = readLook(settings.overlayLook);
  if (surface === "chat") return chat;
  const own = settings.overlaySurfaceLooks?.[surface];
  const changes = readLook(own?.look);
  return own?.apart ? changes : { ...sharedLook(chat), ...changes };
}

/**
 * Every value a surface ends up with, which is also what the controls of the editor show; `more` is
 * worn on top of what is saved.
 */
export function wornLook(
  settings: OverlaySettings,
  surface: Surface,
  more: Look = {},
): FullLook {
  const look = { ...lookOf(settings, surface), ...more };
  if (surface === "highlight" && settings.overlayHighlightTheme === "light")
    look.fill ??= "light";
  return completeLook(look, surface);
}

/** What sits where its position says turns shapes with a direction the same way. */
const facing = (look: FullLook, position: string): FullLook => ({
  ...look,
  align: position.endsWith("left")
    ? "left"
    : position.endsWith("right")
      ? "right"
      : "center",
});

function fullLook(
  settings: OverlaySettings,
  surface: Surface,
  position?: string,
): FullLook | null {
  if (isEmptyLook(lookOf(settings, surface))) return null;
  const full = wornLook(settings, surface);
  return position === undefined ? full : facing(full, position);
}

/**
 * The kinds of alert that wear something else, with nothing left out. Corneta's own drawing has a
 * single size, way in and no party, so `bare` alerts that ask for one put on the plain style.
 */
function dressedRules(
  rules: AlertRules,
  position: string,
  bare: boolean,
): AlertRules<FullLook> {
  const dress = <T extends AlertChange>(
    { look: raw, ...change }: T,
    bare: boolean,
  ) => {
    const look = readLook(raw);
    const asks = change.size || change.enter || change.party;
    if (isEmptyLook(look) && !(bare && asks)) return change;
    return { ...change, look: facing(completeLook(look, "alerts"), position) };
  };
  return Object.fromEntries(
    Object.entries(rules).map(([kind, { big, ...rule }]) => {
      const usual = dress(rule, bare);
      const large = big && dress(big, bare && !("look" in usual));
      return [kind, { ...usual, ...(large && { big: large }) }];
    }),
  );
}

/** Where an overlay goes, as a corner or a side of the screen. */
export function placeOf(settings: OverlaySettings, surface: Surface): string {
  switch (surface) {
    case "chat":
      return `${settings.overlayChatPosition || "bottom"}-${wornLook(settings, "chat").align}`;
    case "alerts":
      return settings.overlayPosition || "top";
    case "highlight":
      return settings.overlayHighlightPosition || "bottom";
    case "counter":
      return settings.overlayCounterPosition ?? "top-right";
  }
}

/** The streamer's code, when it is what draws the overlay; `size` is in pixels. */
function coded(
  settings: OverlaySettings,
  surface: Surface,
  size: number,
  kind?: AlertKind,
): Coded | null {
  const code = codeFor(settings.overlayCode, surface, kind);
  if (!code.use) return null;
  const look = wornLook(settings, surface);
  const grown = surface === "chat" ? size : (size * look.size) / 100;
  return codedBy(code, surface, look, placeOf(settings, surface), grown);
}

function codedAlerts(settings: OverlaySettings, size: number): CodedAlerts {
  const kinds = Object.entries(settings.overlayCode ?? {}).flatMap(
    ([key, code]) => {
      const kind = key.split(".")[1] as AlertKind | undefined;
      return kind && code?.use
        ? [[kind, coded(settings, "alerts", size, kind)] as const]
        : [];
    },
  );
  return {
    all: coded(settings, "alerts", size),
    kinds: Object.fromEntries(kinds),
  };
}

/** Every look an overlay can show, for what has to be loaded before it does. */
export function looksIn(settings: OverlaySettings, surface: Surface): Look[] {
  const main = lookOf(settings, surface);
  if (surface !== "alerts") return [main];
  const own = Object.values(settings.overlayAlertRules ?? {}).flatMap(
    ({ look, big }) => [look, big?.look],
  );
  return [main, ...own.map(readLook)];
}

export function chatOptions(s: OverlaySettings): ChatOptions {
  const size = clamp(s.overlayChatSize, 10, 48, USUAL_SIZE.chat);
  return {
    position: s.overlayChatPosition === "top" ? "top" : "bottom",
    size,
    max: clamp(s.overlayChatMax, 1, 40, 12),
    badges: s.overlayChatBadges ?? true,
    platform: s.overlayChatPlatform ?? true,
    hideCommands: s.overlayChatHideCommands ?? false,
    hideBots: s.overlayChatHideBots ?? false,
    hiddenNames: (s.overlayChatHiddenNames ?? []).map((name) =>
      name.toLowerCase(),
    ),
    fadeSecs: clamp(s.overlayChatFadeSecs, 0, 600, 0),
    look: fullLook(s, "chat"),
    coded: coded(s, "chat", size),
  };
}

export function alertOptions(s: OverlaySettings): AlertOptions {
  const position = s.overlayPosition || "top";
  const look = fullLook(s, "alerts", position);
  const scale = { sm: 0.8, lg: 1.25 }[s.overlayScale ?? ""] ?? 1;
  return {
    position,
    seconds: clamp(s.overlayDurationSecs, 2, 30, 6),
    scale,
    sound:
      s.overlaySound === false
        ? null
        : isSound(s.overlayAlertSound)
          ? s.overlayAlertSound
          : "chime",
    volume: clamp(s.overlayAlertVolume, 0, 100, 100),
    follows: s.overlayShowFollows ?? true,
    rules: dressedRules(s.overlayAlertRules ?? {}, position, !look),
    look,
    coded: codedAlerts(s, USUAL_SIZE.alerts * scale),
  };
}

export function highlightOptions(s: OverlaySettings): HighlightOptions {
  const places = ["bottom", "bottom-left", "bottom-right", "top"];
  const position = places.includes(s.overlayHighlightPosition ?? "")
    ? s.overlayHighlightPosition!
    : "bottom";
  const scale = { sm: 0.85, lg: 1.2 }[s.overlayScale ?? ""] ?? 1;
  return {
    position,
    theme: s.overlayHighlightTheme === "light" ? "light" : "dark",
    scale,
    look: fullLook(s, "highlight", position),
    coded: coded(s, "highlight", USUAL_SIZE.highlight * scale),
  };
}

export function counterOptions(s: OverlaySettings): CounterOptions {
  const position = s.overlayCounterPosition ?? "top-right";
  const scale = s.overlayCounterScale ?? "md";
  return {
    position,
    scale,
    look: fullLook(s, "counter", position),
    coded: coded(s, "counter", COUNTER_PIXELS[scale] ?? COUNTER_PIXELS.md!),
  };
}

type Pin = (value: string) => OverlaySettings;
const number = (value: string) => parseInt(value, 10) || 0;

/**
 * Corneta used to write its options into the address of the OBS source. Those addresses are still
 * out there and keep deciding what they name.
 */
const PINS: Record<Surface, Record<string, Pin>> = {
  chat: {
    pos: (v) => ({ overlayChatPosition: v }),
    size: (v) => ({ overlayChatSize: number(v) || USUAL_SIZE.chat }),
    max: (v) => ({ overlayChatMax: number(v) || 12 }),
    badges: (v) => ({ overlayChatBadges: v !== "0" }),
    platform: (v) => ({ overlayChatPlatform: v !== "0" }),
    nocmd: (v) => ({ overlayChatHideCommands: v === "1" }),
    fade: (v) => ({ overlayChatFadeSecs: number(v) }),
  },
  alerts: {
    sound: (v) => ({ overlaySound: v !== "0" }),
    pos: (v) => ({ overlayPosition: v }),
    dur: (v) => ({ overlayDurationSecs: number(v) || 6 }),
    scale: (v) => ({ overlayScale: v }),
    follows: (v) => ({ overlayShowFollows: v !== "0" }),
  },
  highlight: {
    pos: (v) => ({ overlayHighlightPosition: v }),
    theme: (v) => ({
      overlayHighlightTheme: v === "light" ? "light" : "dark",
    }),
    scale: (v) => ({ overlayScale: v }),
  },
  counter: {},
};

export function pinnedOptions(
  surface: Surface,
  query: URLSearchParams,
): OverlaySettings {
  return Object.entries(PINS[surface]).reduce<OverlaySettings>(
    (pinned, [name, read]) => {
      const value = query.get(name);
      return value ? { ...pinned, ...read(value) } : pinned;
    },
    {},
  );
}
