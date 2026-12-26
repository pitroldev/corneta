/** What the style editor does to the settings. The screen only draws the result. */
import type { AppSettings } from "../lib/types";
import { isEmptyLook, readLook, sharedLook, type Surface } from "./look";
import { LOOK_KEYS, OPTIONS, type Look, type LookKey } from "./options";
import type { Preset } from "./presets";
import type {
  OtherSurface,
  OverlayStyle,
  SurfaceLook,
  SurfaceLooks,
} from "./saved";
import {
  lookOf,
  OTHER_SURFACES,
  wornLook,
  type OverlaySettings,
} from "./settings";

export type LookPatch = Partial<
  Pick<AppSettings, "overlayLook" | "overlaySurfaceLooks">
>;

/** What the streamer changed on this overlay itself, without what it takes from the chat. */
export const ownLook = (s: OverlaySettings, surface: Surface): Look =>
  readLook(
    surface === "chat" ? s.overlayLook : s.overlaySurfaceLooks?.[surface]?.look,
  );

export const follows = (s: OverlaySettings, surface: Surface): boolean =>
  surface !== "chat" && !s.overlaySurfaceLooks?.[surface]?.apart;

function withSurface(
  s: OverlaySettings,
  surface: OtherSurface,
  own: SurfaceLook,
): SurfaceLooks {
  const { [surface]: _, ...rest } = s.overlaySurfaceLooks ?? {};
  if (!own.apart && isEmptyLook(own.look)) return rest;
  return { ...rest, [surface]: own };
}

function write(s: OverlaySettings, surface: Surface, look: Look): LookPatch {
  if (surface === "chat") return { overlayLook: look };
  const apart = !follows(s, surface);
  return { overlaySurfaceLooks: withSurface(s, surface, { apart, look }) };
}

export function reset(
  s: OverlaySettings,
  surface: Surface,
  keys: readonly LookKey[],
): LookPatch {
  const look = ownLook(s, surface);
  for (const key of keys) delete look[key];
  return write(s, surface, look);
}

/** Sets options of one overlay, without keeping what would be the same if it were never touched. */
export function change(
  s: OverlaySettings,
  surface: Surface,
  patch: Look,
): LookPatch {
  let next = write(s, surface, { ...ownLook(s, surface), ...patch });
  for (const key of Object.keys(patch) as LookKey[]) {
    const without = reset({ ...s, ...next }, surface, [key]);
    if (wornLook({ ...s, ...without }, surface)[key] === patch[key])
      next = without;
  }
  return next;
}

/** An overlay that stops following the chat keeps only what was chosen on it. */
export function setFollowing(
  s: OverlaySettings,
  surfaces: readonly OtherSurface[],
  on: boolean,
): LookPatch {
  let looks = s.overlaySurfaceLooks ?? {};
  for (const surface of surfaces)
    looks = withSurface({ overlaySurfaceLooks: looks }, surface, {
      apart: !on,
      look: looks[surface]?.look ?? {},
    });
  return { overlaySurfaceLooks: looks };
}

/** A style as one of the overlays wears it by itself. */
export function dressed(style: OverlayStyle, surface: OtherSurface): Look {
  const own = style.surfaces?.[surface];
  return own?.apart ? own.look : { ...sharedLook(style.look), ...own?.look };
}

/**
 * Dresses an overlay in a style. On the chat the others get their part too; `keepApart` leaves alone
 * the ones the streamer separated from it.
 */
export function wear(
  s: OverlaySettings,
  surface: Surface,
  style: OverlayStyle,
  { keepApart = false } = {},
): LookPatch {
  if (surface !== "chat")
    return {
      overlaySurfaceLooks: withSurface(s, surface, {
        apart: true,
        look: dressed(style, surface),
      }),
    };
  const surfaces = { ...style.surfaces };
  if (keepApart)
    for (const other of OTHER_SURFACES) {
      const now = s.overlaySurfaceLooks?.[other];
      if (now?.apart) surfaces[other] = now;
    }
  return { overlayLook: style.look, overlaySurfaceLooks: surfaces };
}

/** Back to how Corneta draws it; every overlay but the chat then wears what the chat does. */
export const undress = (s: OverlaySettings, surface: Surface): LookPatch =>
  surface === "chat"
    ? wear(s, "chat", { look: {} }, { keepApart: true })
    : {
        overlaySurfaceLooks: withSurface(s, surface, {
          apart: false,
          look: {},
        }),
      };

/** What an overlay is wearing, ready to be saved or sent to somebody. */
export const styleOf = (s: OverlaySettings, surface: Surface): OverlayStyle =>
  surface === "chat"
    ? { look: ownLook(s, "chat"), surfaces: { ...s.overlaySurfaceLooks } }
    : { look: lookOf(s, surface) };

export const isPlain = ({ look, surfaces = {} }: OverlayStyle): boolean =>
  isEmptyLook(look) && !Object.keys(surfaces).length;

export type Colors = readonly [accent: string, second: string];

/** A ready-made style, in its own colours or in the channel's. */
export function presetStyle(preset: Preset, colors?: Colors): OverlayStyle {
  const [accent, accent2] = colors ?? [];
  const surfaces: SurfaceLooks = {};
  for (const surface of OTHER_SURFACES) {
    const look = preset[surface];
    if (look) surfaces[surface] = { apart: false, look };
  }
  return {
    look: { ...preset.look, ...(accent && accent2 && { accent, accent2 }) },
    surfaces,
  };
}

const sorted = (value: unknown): unknown =>
  value && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value)
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([key, inner]) => [key, sorted(inner)]),
      )
    : value;
/** Whether two looks are the same, whatever order their options are in. */
export const sameLook = (a: Look, b: Look): boolean =>
  JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

/** Whether an overlay looks exactly like a style. */
export const isWearing = (
  s: OverlaySettings,
  surface: Surface,
  style: OverlayStyle,
): boolean =>
  sameLook(
    lookOf(s, surface),
    surface === "chat" ? readLook(style.look) : dressed(style, surface),
  );

const CODE = "CORNETA-";
const PICTURES = LOOK_KEYS.filter((key) => OPTIONS[key].kind === "media");

/** A look as another streamer can wear it: pictures never leave the computer they are on. */
function portable(raw: unknown): Look {
  const look = readLook(raw);
  for (const key of PICTURES) delete look[key];
  return look;
}

/** A style as text two streamers can send to each other. */
export function styleCode(style: OverlayStyle): string {
  const bytes = new TextEncoder().encode(JSON.stringify(readStyle(style)));
  return (
    CODE +
    btoa(String.fromCharCode(...bytes))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replaceAll("=", "")
  );
}

function readStyle(raw: unknown): OverlayStyle {
  const { look, surfaces } = (raw ?? {}) as Partial<OverlayStyle>;
  const clean: SurfaceLooks = {};
  for (const surface of OTHER_SURFACES) {
    const own = surfaces?.[surface];
    if (!own || typeof own !== "object") continue;
    const apart = own.apart === true;
    const worn = portable(own.look);
    if (apart || !isEmptyLook(worn)) clean[surface] = { apart, look: worn };
  }
  return { look: portable(look), surfaces: clean };
}

/** The style in a text somebody sent, with only what this version knows. */
export function readStyleCode(text: string): OverlayStyle | null {
  const packed = text.trim().match(/CORNETA-([\w-]{2,20000})/)?.[1];
  if (!packed) return null;
  try {
    const bytes = Uint8Array.from(
      atob(packed.replaceAll("-", "+").replaceAll("_", "/")),
      (char) => char.charCodeAt(0),
    );
    const style = readStyle(JSON.parse(new TextDecoder().decode(bytes)));
    return isPlain(style) ? null : style;
  } catch {
    return null;
  }
}
