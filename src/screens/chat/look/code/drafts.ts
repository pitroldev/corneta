/** Code being written, which only goes to OBS when the streamer says so. */
import { useMemo, useState } from "react";
import { sameCode, surfaceOf, withCode } from "../../../../overlay/code/edit";
import type { Surface } from "../../../../overlay/look";
import type { CodeKey, OverlayCode, OwnCode } from "../../../../overlay/saved";

export type Drafts = Readonly<Partial<Record<CodeKey, OwnCode>>>;

const keysOf = (drafts: Drafts, surface?: Surface) =>
  (Object.keys(drafts) as CodeKey[]).filter(
    (key) => !surface || surfaceOf(key) === surface,
  );

/** What the settings would be with the drafts in them. */
export const merged = (
  saved: OverlayCode,
  drafts: Drafts,
  surface?: Surface,
): OverlayCode =>
  keysOf(drafts, surface).reduce(
    (codes, key) => withCode(codes, key, drafts[key]!),
    saved,
  );

/** The drafts without the ones of an overlay, or without any. */
export const settled = (drafts: Drafts, surface?: Surface): Drafts =>
  Object.fromEntries(
    keysOf(drafts)
      .filter((key) => surface && surfaceOf(key) !== surface)
      .map((key) => [key, drafts[key]]),
  );

export const isDirty = (
  saved: OverlayCode,
  drafts: Drafts,
  surface?: Surface,
): boolean =>
  keysOf(drafts, surface).some((key) => !sameCode(drafts[key], saved[key]));

export function useDrafts(saved: OverlayCode) {
  const [drafts, setDrafts] = useState<Drafts>({});
  // The preview tells a change in the code by this being another object.
  const all = useMemo(() => merged(saved, drafts), [saved, drafts]);
  return { all, drafts, setDrafts };
}
