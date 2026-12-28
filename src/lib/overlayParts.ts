/** Which overlays are on, and the next step for one of them to show up in OBS. */
import { SURFACES, type Surface } from "../overlay/look";
import { isOff } from "../overlay/settings";
import type { OverlayInfo } from "./api/types";
import type { ObsNeed } from "./obsNeed";
import type { AppSettings, EncoderApp } from "./types";

export type OverlaySwitches = Pick<
  AppSettings,
  "overlayEnabled" | "overlayOff"
>;

export const isOn = (switches: OverlaySwitches, surface: Surface): boolean =>
  switches.overlayEnabled && !isOff(switches, surface);

/**
 * Turns one overlay on or off. The pages OBS reads only run while at least one is on, so the first
 * one starts them, and the others stay off: nobody gets on the stream what they did not ask for.
 */
export function withSwitch(
  switches: OverlaySwitches,
  surface: Surface,
  on: boolean,
): OverlaySwitches {
  const others = SURFACES.filter((other) => other !== surface);
  const off = others.filter((other) => !isOn(switches, other));
  if (on) return { overlayEnabled: true, overlayOff: off };
  if (off.length === others.length)
    return { overlayEnabled: false, overlayOff: switches.overlayOff };
  return { overlayEnabled: true, overlayOff: [...off, surface] };
}

/** What each overlay calls the address of its page. */
const ADDRESSES = {
  alerts: "url",
  chat: "chatUrl",
  highlight: "highlightUrl",
  counter: "counterUrl",
} as const satisfies Record<Surface, keyof OverlayInfo>;

export const addressOf = (info: OverlayInfo, surface: Surface): string =>
  info[ADDRESSES[surface]];

export type ObsStep = "there" | "put" | "wait" | "byHand" | "fix";

export interface ObsSight {
  app: EncoderApp;
  need: ObsNeed;
  /** OBS answers Corneta right now. */
  reachable: boolean;
  /** OBS has this overlay. */
  there: boolean;
  /** The pages just started, and OBS may still be coming back to them. */
  settling: boolean;
}

/**
 * What the button about OBS does. Corneta only knows which overlays a running OBS has, so a closed one
 * is opened first instead of being told that the overlay is missing.
 */
export function obsStep({
  app,
  need,
  reachable,
  there,
  settling,
}: ObsSight): ObsStep {
  if (there) return "there";
  if (app !== "obs") return "byHand";
  if (need === "checking") return "wait";
  if (reachable) return settling ? "wait" : "put";
  // Whoever set OBS up by hand has no remote control for Corneta to use.
  return need === "ok" ? "byHand" : "fix";
}
