import { HEX } from "./color";
import { isFont } from "./fonts";
import { letters } from "./letters";
import { mediaKind } from "./media";
import {
  LOOK_KEYS,
  OPTIONS,
  type FullLook,
  type Look,
  type LookKey,
  type Spec,
} from "./options";

/** The four things Corneta draws over the stream. */
export const SURFACES = ["chat", "alerts", "highlight", "counter"] as const;
export type Surface = (typeof SURFACES)[number];

/** Lone combining marks and control characters could break out of the CSS string they end up in. */
const UNSAFE_TEXT = /[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}"\\]/gu;
/** Emoji join their parts with these two. */
const JOINERS = "\u200d\ufe0f";

function cleanText(raw: string, max: number): string {
  const kept = [...raw].filter(
    (char) => JOINERS.includes(char) || !char.match(UNSAFE_TEXT),
  );
  return letters(kept.join("")).slice(0, max).join("").slice(0, 32);
}

function clean(spec: Spec, value: unknown): unknown {
  switch (spec.kind) {
    case "color":
      return typeof value === "string" && HEX.test(value)
        ? value.toLowerCase()
        : undefined;
    case "paint":
      if (typeof value !== "string") return undefined;
      if (spec.values.includes(value)) return value;
      return HEX.test(value) ? value.toLowerCase() : undefined;
    case "choice":
      return typeof value === "string" && spec.values.includes(value)
        ? value
        : undefined;
    case "range": {
      if (typeof value !== "number" || !Number.isFinite(value))
        return undefined;
      const { min, max, step } = spec;
      const near = min + Math.round((value - min) / step) * step;
      return Math.min(max, Math.max(min, Number(near.toFixed(2))));
    }
    case "flag":
      return typeof value === "boolean" ? value : undefined;
    case "text":
      return typeof value === "string" ? cleanText(value, spec.max) : undefined;
    case "font":
      return typeof value === "string" && isFont(value) ? value : undefined;
    case "media":
      return value === "" || mediaKind(value) === "image" ? value : undefined;
  }
}

/** Saved, pasted and older looks may hold anything; only known options with valid values survive. */
export function readLook(raw: unknown): Look {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const look: Record<string, unknown> = {};
  for (const key of LOOK_KEYS) {
    if (!(key in raw)) continue;
    const value = clean(OPTIONS[key], (raw as Record<string, unknown>)[key]);
    if (value !== undefined) look[key] = value;
  }
  return look as Look;
}

const DEFAULTS = Object.fromEntries(
  LOOK_KEYS.map((key) => [key, OPTIONS[key].base]),
) as FullLook;

/** How each surface already looked before anyone could change it. */
const SURFACE_DEFAULTS: Record<Surface, Look> = {
  chat: {},
  alerts: {
    opacity: 82,
    radius: 14,
    border: 6,
    borderSide: "left",
    lift: "soft",
    liftSize: 14,
    weight: 800,
    leading: 115,
    margin: 48,
    width: 30,
    enter: "drop",
  },
  highlight: {
    opacity: 100,
    radius: 14,
    border: 3,
    lift: "hard",
    liftAngle: 135,
    leading: 140,
    margin: 32,
    width: 46,
    after: "",
    shadow: "none",
  },
  counter: {
    opacity: 90,
    radius: 8,
    border: 2,
    margin: 48,
    gap: 9,
    caps: "upper",
    weight: 800,
    shadow: "none",
    enter: "drop",
  },
};

/** Drawn shapes need room for their corners. */
const CORNERS: Partial<Record<FullLook["shape"], number>> = {
  shard: 12,
  cut: 14,
  octagon: 14,
  notch: 12,
  pixel: 12,
  cloud: 18,
  stamp: 14,
  torn: 14,
  receipt: 12,
  ticket: 14,
  label: 16,
  ribbon: 12,
  points: 14,
  arrow: 16,
  burst: 14,
  splat: 18,
  wave: 14,
  drip: 16,
  brush: 16,
  film: 14,
  plank: 12,
  bone: 16,
  scroll: 14,
  tab: 12,
  brackets: 14,
};

const isColored = (fill: FullLook["fill"]) =>
  fill !== "dark" && fill !== "light";

const DOWN = 180;
const CORNER = 135;

/** What a shape brings along when nothing else was said about it. */
function shaped({ shape, border }: Look, surface: Surface): Look {
  const rest: Look = {};
  switch (shape) {
    case "none":
    case "line":
      // Letters on their own need something around them on every surface.
      Object.assign(rest, { shadow: "soft", shadowSize: 5 });
      if (shape === "line")
        Object.assign(rest, { border: 3, borderSide: "bottom", lift: "none" });
      else if (surface === "alerts")
        Object.assign(rest, { border: 0, borderSide: "all" });
      break;
    case "brackets":
      rest.border = 3;
      break;
    case "window":
      Object.assign(rest, {
        border: 2.5,
        borderSide: "all",
        radius: 4,
        lift: "hard",
        liftAngle: CORNER,
        after: "",
      });
      break;
    case "sketch":
      Object.assign(rest, { border: 2.5, borderSide: "all" });
      break;
    case "stack":
      Object.assign(rest, {
        radius: 3,
        lift: "soft",
        border: 0,
        borderSide: "all",
      });
      break;
    case "box":
    case undefined:
      if (border !== undefined && surface === "alerts") rest.borderSide = "all";
      break;
    default:
      // The side stripe belongs to the plain card.
      if (surface === "alerts")
        Object.assign(rest, { border: 0, borderSide: "all" });
  }
  if (shape === "card") {
    rest.after = "";
    if (surface !== "chat") rest.border = 0;
  }
  const corner = shape && CORNERS[shape];
  if (corner) rest.radius = corner;
  return rest;
}

/** What the way an alert is put together asks for. */
function alerted({ alertLayout, accent, shape }: Look, given: Look): Look {
  const rest: Look = {};
  // Without a channel colour each kind of alert keeps the one it always had.
  if (!accent) rest.alertColor = "kind";
  switch (alertLayout) {
    case "tag":
      return { ...rest, radius: 40, padY: 3, border: 0 };
    case "text":
      return shape
        ? rest
        : { ...rest, shape: "none", border: 0, shadowSize: 5 };
    case "split":
      return { ...rest, border: given.border ?? 0 };
    case "right":
      return { ...rest, borderSide: given.borderSide ?? "right" };
    case "top":
    case "pop":
    case "poster":
      // What is centred has no side for a stripe.
      return { ...rest, borderSide: given.borderSide ?? "top" };
    default:
      return rest;
  }
}

/** Values that make sense together when only some of them were chosen. */
function implied(look: Look, surface: Surface): Look {
  const rest = shaped(look, surface);
  // A colour on its own has to show, so it also tints the background.
  if (look.accent && !look.fill)
    Object.assign(rest, { fill: "accent", tone: 25, opacity: 88 });
  else if (look.fill && look.fill !== "dark")
    rest.opacity = isColored(look.fill) ? 100 : 96;
  if (surface === "alerts") Object.assign(rest, alerted(look, rest));
  if (look.shadow) {
    rest.shadowAngle =
      look.shadow === "hard" || look.shadow === "deep" ? CORNER : DOWN;
    if (look.shadow === "glow" && !look.shadowColor)
      Object.assign(rest, { shadowColor: "accent", shadowSize: 8 });
    if (look.shadow === "deep") rest.shadowSize = 8;
  }
  if (look.lift) {
    rest.liftAngle =
      look.lift === "hard" || look.lift === "deep" ? CORNER : DOWN;
    if (look.lift === "glow" && !look.liftColor)
      Object.assign(rest, { liftColor: "accent", liftSize: 10 });
  }
  if (
    (look.borderColor2 ?? "same") !== "same" ||
    (look.borderMotion ?? "none") !== "none"
  ) {
    if (!rest.border) rest.border = 3;
    rest.borderSide = "all";
  }
  if (look.nameStyle && look.nameStyle !== "plain") rest.after = "";
  if (look.namePlace && look.namePlace !== "inline") rest.after = "";
  return rest;
}

/** A look with nothing left out, which is also what the controls show. */
export function completeLook(look: Look, surface: Surface): FullLook {
  return {
    ...DEFAULTS,
    ...SURFACE_DEFAULTS[surface],
    ...implied(look, surface),
    ...look,
  };
}

/** Where the chat is on the screen and how long its lines are; other surfaces have their own. */
const CHAT_ONLY: readonly LookKey[] = [
  "align",
  "sides",
  "width",
  "height",
  "stretch",
  "margin",
  "nudgeX",
  "nudgeY",
  "gap",
  "flow",
  "edge",
  "lines",
];

/** The chat's look as the other surfaces wear it. */
export function sharedLook(look: Look): Look {
  const shared = { ...look };
  for (const key of CHAT_ONLY) delete shared[key];
  // A panel is one box around all the messages, with room to match.
  if (shared.shape === "panel") {
    shared.shape = "box";
    delete shared.padX;
    delete shared.padY;
  }
  return shared;
}

/** The streamer's own pictures a look shows. */
export const filesOf = ({ backImage, stickerImage }: Look): string[] =>
  [backImage, stickerImage].filter((file): file is string => !!file);

export const isEmptyLook = (look: Look): boolean => !Object.keys(look).length;
