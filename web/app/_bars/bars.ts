import type { PlatformId } from "../_components/platform-logos";

export type BarId = Exclude<PlatformId, "custom">;

export interface Bar {
  id: BarId;
  color: string;
  /** Logo and lettering on top of the color. */
  mark: string;
}

export const INK = "#17110a";
export const BRASS = "#ffb323";
export const CREAM = "#fff3da";

/** The bars of a TV test card, left to right, with one platform in each. */
export const BARS: readonly Bar[] = [
  { id: "x", color: INK, mark: "#ffffff" },
  { id: "tiktok", color: "#25f4ee", mark: INK },
  { id: "kick", color: "#53fc18", mark: INK },
  { id: "instagram", color: "#ff3d8b", mark: INK },
  { id: "youtube", color: "#ff0000", mark: "#ffffff" },
  { id: "facebook", color: "#1877f2", mark: "#ffffff" },
  { id: "twitch", color: "#9146ff", mark: "#ffffff" },
];

export const BAR_IDS = BARS.map(({ id }) => id);

export const barOf = (id: BarId) => BARS.find((bar) => bar.id === id)!;
