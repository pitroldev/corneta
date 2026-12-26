/**
 * What the settings keep about the overlays. The site type-checks the settings and knows nothing of
 * Vite's CSS imports, so nothing here may reach the modules that draw.
 */
import type { AlertKind } from "../lib/types";
import type { Surface } from "./look";
import type { FullLook, Look } from "./options";
import type { SoundChoice } from "./sounds";

export type OtherSurface = Exclude<Surface, "chat">;

/** How an overlay other than the chat relates to the channel's look. */
export interface SurfaceLook {
  /** True leaves the chat's look alone; false adds `look` on top of it. */
  apart: boolean;
  look: Look;
}
export type SurfaceLooks = Partial<Record<OtherSurface, SurfaceLook>>;

/** A complete style: the chat's look and how the other overlays relate to it. */
export interface OverlayStyle {
  look: Look;
  surfaces?: SurfaceLooks;
}
export interface SavedLook extends OverlayStyle {
  id: string;
  name: string;
}

/** How an alert appears and sounds, when it is not like the others. */
export interface AlertChange<Worn = Look> {
  /** A style of its own, instead of the one the other alerts wear. */
  look?: Worn;
  emoji?: string;
  /** A picture, GIF or short video of the streamer, by its file; it takes the emoji's place. */
  image?: string;
  /** Replaces the phrase; `{name}`, `{amount}` and `{item}` are filled in. */
  text?: string;
  color?: string;
  /** Percent of the usual size. */
  size?: number;
  enter?: FullLook["enter"];
  party?: FullLook["party"];
  /** Seconds on screen instead of the usual time. */
  secs?: number;
  /** `video` is the sound of the chosen video itself. */
  sound?: SoundChoice | "none" | "video";
  /** Percent of the usual volume. */
  volume?: number;
}
/** What the streamer changed for one kind of alert. */
export interface AlertRule<Worn = Look> extends AlertChange<Worn> {
  off?: boolean;
  /** Smaller amounts stay off the screen. */
  min?: number;
  /** What changes on top of the rest once the amount reaches `from`. */
  big?: BigChange<Worn>;
}
export interface BigChange<Worn = Look> extends AlertChange<Worn> {
  from: number;
}
export type AlertRules<Worn = Look> = Partial<
  Record<AlertKind, AlertRule<Worn>>
>;

/** CSS over Corneta's drawing, a page of the streamer, or a theme made for Streamlabs. */
export type CodeUse = "css" | "html" | "streamlabs";

export interface CodePage {
  html?: string;
  css?: string;
  js?: string;
  /** The custom fields of a Streamlabs theme, as the JSON its author wrote. */
  fields?: string;
}

/** The streamer's own code. Each way of using it keeps its text while another one is on. */
export interface OwnCode {
  /** Absent leaves an overlay to Corneta, and a kind of alert to what all of them use. */
  use?: CodeUse | "none";
  css?: string;
  html?: CodePage;
  streamlabs?: CodePage;
  /** The area a Streamlabs theme was drawn for, in pixels. */
  width?: number;
  height?: number;
  /** What Streamlabs keeps outside an alert's code: its way in, its way out and how the name moves. */
  show?: string;
  hide?: string;
  letters?: string;
}

export type CodeKey = Surface | `alerts.${AlertKind}`;
export type OverlayCode = Partial<Record<CodeKey, OwnCode>>;
