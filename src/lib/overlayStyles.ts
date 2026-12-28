/** The styles the overlays screen offers without opening the editor, and what choosing one does. */
import {
  change,
  dressed,
  follows,
  ownLook,
  presetStyle,
  wear,
  type Colors,
  type LookPatch,
} from "../overlay/edit";
import { readLook, SURFACES, type Surface } from "../overlay/look";
import {
  LOOK_KEYS,
  OPTIONS,
  type FullLook,
  type Look,
} from "../overlay/options";
import { PRESETS, type Preset, type PresetId } from "../overlay/presets";
import type { OtherSurface, OverlayStyle } from "../overlay/saved";
import { lookOf, OTHER_SURFACES, wornLook } from "../overlay/settings";
import type { AppSettings } from "./types";

/** As different from each other as six can be. */
const QUICK: readonly PresetId[] = [
  "corneta",
  "paper",
  "band",
  "balloon",
  "arcade",
  "text",
];

/** Where the streamer put an overlay, which a style has no say in. */
const PLACE = ["align", "nudgeX", "nudgeY"] as const;
const placeIn = (look: Look): Look =>
  Object.fromEntries(
    PLACE.filter((key) => key in look).map((key) => [key, look[key]]),
  );

/** A ready-made style in the channel's colours, written the way choosing a colour leaves it. */
function painted(preset: Preset, colors?: Colors): OverlayStyle {
  const style = presetStyle(preset, colors);
  // The colour everybody starts with counts as none, and each kind of alert goes back to its own.
  if (colors?.[0] === OPTIONS.accent.base) delete style.look.accent;
  return style;
}

/** Tells how an overlay would look in each style. It is asked about all of them at every change. */
function fittingRoom(s: AppSettings, surface: Surface) {
  const place = placeIn(lookOf(s, surface));
  const { overlayHighlightTheme } = s;
  return (style: OverlayStyle): FullLook =>
    wornLook({ overlayHighlightTheme }, surface, {
      ...readLook(surface === "chat" ? style.look : dressed(style, surface)),
      ...place,
    });
}

export interface StyleChoice {
  id: string;
  /** Set for the ready-made ones. */
  preset?: PresetId;
  /** What the streamer called it, for the ones they saved. */
  name?: string;
  style: OverlayStyle;
}

interface Worn {
  choice: StyleChoice;
  /** The channel's colours, unless the overlay wears a ready-made style just as it comes. */
  colors?: Colors;
}

/** Complete looks have the same options, and most differ at the very first. */
const same = (a: FullLook, b: FullLook): boolean =>
  LOOK_KEYS.every((key) => a[key] === b[key]);

/** What an overlay is wearing: a ready-made style, one the streamer saved or, with `own`, neither. */
function wornBy(s: AppSettings, surface: Surface): Worn {
  const now = wornLook(s, surface);
  const tryOn = fittingRoom(s, surface);
  const wears = (style: OverlayStyle) => same(tryOn(style), now);
  const ready = (colors?: Colors): StyleChoice | undefined => {
    for (const preset of PRESETS) {
      const style = painted(preset, colors);
      if (wears(style)) return { id: preset.id, preset: preset.id, style };
    }
  };
  const asItComes = ready();
  if (asItComes) return { choice: asItComes };
  const colors: Colors = [now.accent, now.accent2];
  const saved = s.overlaySavedLooks.find(wears);
  const choice =
    ready(colors) ??
    (saved
      ? { id: saved.id, name: saved.name, style: saved }
      : { id: "own", style: { look: lookOf(s, surface) } });
  return { choice, colors };
}

export interface StyleRow {
  choices: readonly StyleChoice[];
  /** The id of the one on the overlay. */
  worn: string;
}

/** Six styles, always with the one the overlay is wearing among them. */
export function styleRow(s: AppSettings, surface: Surface): StyleRow {
  const { choice, colors } = wornBy(s, surface);
  const quick = QUICK.map((id): StyleChoice => {
    const preset = PRESETS.find((one) => one.id === id)!;
    return { id, preset: id, style: painted(preset, colors) };
  });
  return {
    worn: choice.id,
    choices: quick.some(({ id }) => id === choice.id)
      ? quick
      : [...quick.slice(0, -1), choice],
  };
}

/**
 * Puts a style on an overlay and leaves it where it is on the screen. On the chat it also dresses the
 * ones that follow it or, with `everyone`, all of them.
 */
export function putStyle(
  s: AppSettings,
  surface: Surface,
  style: OverlayStyle,
  { everyone = false } = {},
): Required<LookPatch> {
  let next = {
    ...s,
    ...wear(s, surface, style, { keepApart: !everyone }),
  };
  for (const each of SURFACES)
    next = { ...next, ...change(next, each, placeIn(ownLook(s, each))) };
  const { overlayLook, overlaySurfaceLooks } = next;
  return { overlayLook, overlaySurfaceLooks };
}

/** One colour for the whole channel, whatever each overlay is wearing. */
export function withChannelColor(
  s: AppSettings,
  accent: string,
): Required<LookPatch> {
  let next = s;
  for (const surface of SURFACES)
    next = { ...next, ...change(next, surface, { accent }) };
  const { overlayLook, overlaySurfaceLooks } = next;
  return { overlayLook, overlaySurfaceLooks };
}

/** Whether every other overlay takes its look from the chat. */
export const allFollow = (s: AppSettings): boolean =>
  OTHER_SURFACES.every((surface) => follows(s, surface));

/** The other overlays put on what the chat is wearing, and change with it from then on. */
export const followChat = (
  s: AppSettings,
  surfaces: readonly OtherSurface[],
): LookPatch => {
  const { overlaySurfaceLooks: looks } = putStyle(
    s,
    "chat",
    wornBy(s, "chat").choice.style,
    { everyone: true },
  );
  const next = { ...s.overlaySurfaceLooks };
  for (const surface of surfaces) {
    const look = looks[surface];
    if (look) next[surface] = look;
    else delete next[surface];
  }
  return { overlaySurfaceLooks: next };
};

/** Each one keeps the look it has now, whatever happens to the chat's. */
export const leaveChat = (
  s: AppSettings,
  surfaces: readonly OtherSurface[],
): LookPatch => ({
  overlaySurfaceLooks: {
    ...s.overlaySurfaceLooks,
    ...Object.fromEntries(
      surfaces.map((surface) => [
        surface,
        { apart: true, look: lookOf(s, surface) },
      ]),
    ),
  },
});
