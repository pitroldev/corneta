import { createContext, useContext } from "react";
import type { AlertKind, AppSettings } from "../../../lib/types";
import type { Surface } from "../../../overlay/look";
import type {
  FullLook,
  Look,
  LookKey,
  OPTIONS,
} from "../../../overlay/options";
import type { Replay } from "../../../overlay/preview";
import type { Writing } from "./code/writing";
import type { Patch } from "./history";
import type { PartId, SectionId } from "./parts";

export type KeyOf<Kind extends string> = {
  [K in LookKey]: (typeof OPTIONS)[K] extends { kind: Kind } ? K : never;
}[LookKey];

/** A list long enough to take the whole panel: of fonts, or of styles for one kind of alert. */
export type Page = KeyOf<"font"> | "styles";

/** The groups of the editor of one kind of alert. */
export type KindPart =
  "words" | "look" | "image" | "arrival" | "sound" | "time";

/** What every control of the style editor works with. */
export interface Studio {
  surface: Surface;
  /** With the code as it is being written, which `save` does not take along. */
  settings: AppSettings;
  writing: Writing;
  /** What viewers have while changes wait for the streamer; null when OBS gets them at once. */
  air: { saved: AppSettings; waiting: boolean } | null;
  /** Whether the editor of code is on the screen. */
  coding: boolean;
  /** Every value of the overlay being edited. */
  look: FullLook;
  /** Only what the streamer changed on it. */
  own: Look;
  /** Quick changes with the same `group` are undone together. */
  save(patch: Patch, group?: string): void;
  /** Draws a change without saving it; null goes back to what is saved. */
  sketch(patch: Patch | null): void;
  set(look: Look, group?: string): void;
  sketchLook(look: Look | null): void;
  reset(keys: readonly LookKey[]): void;
  play(options?: Replay): void;
  /** Shows how the overlay leaves the screen. */
  leave(): void;
  openPage(page: Page): void;
  /** The alert being edited, which is also the one in the preview. */
  kind: AlertKind | null;
  editKind(kind: AlertKind | null): void;
  /** Whether what is being edited is what changes for its large amounts. */
  big: boolean;
  editBig(big: boolean): void;
  /** Stays open from one kind to the next, for who is changing the same thing in all of them. */
  kindPart: KindPart | null;
  openKindPart(part: KindPart | null): void;
  /** The part of a section that is open, when the streamer chose one. */
  openPart(section: SectionId): PartId | null | undefined;
  togglePart(section: SectionId, part: PartId | null): void;
  /** Leaves the search for a part of a section, or for one kind of alert. */
  goTo(section: SectionId, part: PartId): void;
  goToKind(kind: AlertKind): void;
}

export const StudioContext = createContext<Studio | null>(null);
export const useStudio = (): Studio => useContext(StudioContext)!;
