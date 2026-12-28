/** One look on the three places viewers see, or one on each. */
import { change } from "../overlay/edit";
import { SURFACES } from "../overlay/look";
import { wornLook } from "../overlay/settings";
import {
  CORNETA_FACE,
  drawnFace,
  isDressed,
  type Drawing,
} from "./channelLook";
import { withChannelColor } from "./overlayStyles";
import type { AppSettings, Face, Letters } from "./types";

export const PLACES = ["pause", "chat", "poster"] as const satisfies readonly (
  Drawing | "chat"
)[];
export type Place = (typeof PLACES)[number];

/**
 * The letters of the overlays. The pixel ones are not those of the pictures: small, they need the
 * weights a chat asks for.
 */
const FONTS: Record<Letters, string> = {
  full: "",
  plain: "inter",
  pixel: "pixelify-sans",
};
export const LETTERS = Object.keys(FONTS) as Letters[];

export type LookPatch = Partial<
  Pick<AppSettings, "channelLook" | "overlayLook" | "overlaySurfaceLooks">
>;

/** What a place wears now. The chat may have letters that are none of the three. */
export function faceAt(s: AppSettings, place: Place): Face {
  if (place !== "chat") return drawnFace(s.channelLook, place);
  const { accent, font } = wornLook(s, "chat");
  return { color: accent, letters: LETTERS.find((id) => FONTS[id] === font) };
}

/** What the three places have in common, once the streamer chose anything for all of them. */
export function sharedFace(s: AppSettings): Face {
  if (s.channelLook.apart || !isDressed(s.channelLook, "pause")) return {};
  const [first, ...others] = PLACES.map((place) => faceAt(s, place));
  const same = <K extends keyof Face>(key: K): Face[K] =>
    others.every((face) => face[key] === first![key]) ? first![key] : undefined;
  return { color: same("color"), letters: same("letters") };
}

/** Every overlay in the channel's letters, names and numbers included. */
function withLetters(s: AppSettings, letters: Letters): LookPatch {
  const fonts = {
    font: FONTS[letters],
    nameFont: "",
    msgFont: "",
    numberFont: "",
  };
  let next = s;
  for (const surface of SURFACES)
    next = { ...next, ...change(next, surface, fonts) };
  const { overlayLook, overlaySurfaceLooks } = next;
  return { overlayLook, overlaySurfaceLooks };
}

function onOverlays(s: AppSettings, { color, letters }: Face): LookPatch {
  const painted = color ? withChannelColor(s, color) : {};
  return letters ? withLetters({ ...s, ...painted }, letters) : painted;
}

/** Puts a colour or letters on one place or, without one, on the three together. */
export function withFace(
  s: AppSettings,
  place: Place | null,
  face: Face,
): LookPatch {
  if (place === "chat") return onOverlays(s, face);
  const { pause, poster, apart: _, ...common } = s.channelLook;
  if (place)
    return {
      channelLook: {
        ...s.channelLook,
        [place]: { ...{ pause, poster }[place], ...face },
      },
    };
  return { ...onOverlays(s, face), channelLook: { ...common, ...face } };
}

export const setApart = (s: AppSettings): LookPatch => ({
  channelLook: { ...s.channelLook, apart: true },
});

/** The three places wear what one of them has, and change together from then on. */
export const setTogether = (s: AppSettings, place: Place): LookPatch =>
  withFace(s, null, faceAt(s, place));

/** Back to how Corneta draws the three. */
export const withoutLook = (s: AppSettings): LookPatch => ({
  ...onOverlays(s, CORNETA_FACE),
  channelLook: {},
});

/**
 * The channel's colour as the panel of an overlay changes it: the pause screen and the pictures go
 * along while the three are the same.
 */
export const withPanelColor = (s: AppSettings, color: string): LookPatch =>
  withFace(s, sharedFace(s).color ? null : "chat", { color });
