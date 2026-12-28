import { create } from "zustand";
import {
  api,
  type BatchClipResult,
  type BatchClipSpec,
  type ClipExportFormat,
  type SavedClip,
} from "../../../lib/api";
import { limits } from "../../../lib/export/cuts";
import { CENTERED } from "../../../lib/export/framing";
import { analyzeClip } from "../../../lib/smartCut";
import type { Reframe } from "../../../lib/types";
import { errMsg } from "../../../lib/utils";

export interface SavingJob {
  /** Upright cuts nobody framed get their camera found before anything is written. */
  phase: "camera" | "files";
  done: number;
  total: number;
  /** 0 to 1, counting how much of the unfinished ones is written. */
  part: number;
  cancelling: boolean;
}

/** Outlives the screens, because a cut keeps being saved while someone looks at something else. */
export const useSaving = create<{ job: SavingJob | null }>()(() => ({
  job: null,
}));

export interface CutsSaved extends Pick<BatchClipResult, "dir" | "cancelled"> {
  saved: SavedClip[];
  failures: { slug: string; reason: string }[];
  /** What the disk lacks; the cuts that need it were not saved. */
  missingBytes: number;
  /** Where the camera was found in the cuts nobody framed, by their names. */
  found: Record<string, Reframe | null>;
}

const tell = (
  phase: SavingJob["phase"],
  done: number,
  total: number,
  partial = 0,
) =>
  useSaving.setState(({ job }) => ({
    job: {
      phase,
      done,
      total,
      part: Math.min(1, (done + partial) / total),
      cancelling: job?.cancelling ?? false,
    },
  }));

const cancelling = () => useSaving.getState().job?.cancelling === true;
let search: AbortController | null = null;

/** Cuts without a `reframe` that need one get it here. */
async function frame(
  clips: readonly BatchClipSpec[],
  found: CutsSaved["found"],
): Promise<BatchClipSpec[]> {
  const lacking = clips.filter(({ reframe }) => !reframe);
  const token = new AbortController();
  search = token;
  for (const [index, { slug, slices }] of lacking.entries()) {
    if (cancelling()) break;
    tell("camera", index, lacking.length);
    // A recording that cannot be read here can still be cut.
    await analyzeClip(slices, token.signal).then(
      (framing) => (found[slug] = framing),
      () => {},
    );
  }
  search = null;
  return clips.map((clip) => ({
    ...clip,
    reframe: clip.reframe ?? found[clip.slug] ?? CENTERED,
  }));
}

export async function saveCuts(
  dir: string,
  clips: readonly BatchClipSpec[],
  format: ClipExportFormat,
): Promise<CutsSaved> {
  const total = clips.length;
  const result: CutsSaved = {
    dir,
    saved: [],
    failures: [],
    cancelled: false,
    missingBytes: 0,
    found: {},
  };
  let before = 0;
  let unsubscribe: (() => void) | undefined;
  try {
    const ready =
      format === "vertical" ? await frame(clips, result.found) : clips;
    if (cancelling()) return { ...result, cancelled: true };
    tell("files", 0, total);
    unsubscribe = api.subscribeClipsProgress(({ done, partial }) =>
      tell("files", before + done, total, partial),
    );
    while (before < total && !result.cancelled && !result.missingBytes) {
      const batch = ready.slice(before, before + limits.maxClips);
      try {
        const out = await api.exportClipsBatch(dir, batch, format);
        result.dir = out.dir;
        result.saved.push(...out.saved);
        result.failures.push(...(out.failures ?? []));
        result.missingBytes = out.missingBytes ?? 0;
        // Called off after the last one was written, there was nothing left to call off.
        result.cancelled =
          out.cancelled || (cancelling() && before + batch.length < total);
      } catch (reason) {
        // What an earlier batch saved is still there to be told.
        if (!before) throw reason;
        result.failures.push(
          ...ready
            .slice(before)
            .map(({ slug }) => ({ slug, reason: errMsg(reason) })),
        );
        break;
      }
      before += batch.length;
    }
  } finally {
    unsubscribe?.();
    useSaving.setState({ job: null });
  }
  return result;
}

/** Null when no place was chosen, or the saving was cancelled. */
export async function saveCutElsewhere(
  clip: BatchClipSpec,
  format: ClipExportFormat,
): Promise<SavedClip | null> {
  const [{ slug, slices, reframe }] =
    format === "vertical" ? await frame([clip], {}) : [clip];
  const calledOff = cancelling();
  useSaving.setState({ job: null });
  if (calledOff) return null;
  // The saving only starts once a place is chosen, and then it says so.
  const unsubscribe = api.subscribeClipsProgress(({ done, partial }) =>
    tell("files", done, 1, partial),
  );
  try {
    return await api.exportClipSlices(slices, { format, reframe, name: slug });
  } finally {
    unsubscribe();
    useSaving.setState({ job: null });
  }
}

export function cancelSaving() {
  search?.abort();
  useSaving.setState(({ job }) => ({
    job: job && { ...job, cancelling: true },
  }));
  void api.cancelClipsBatch();
}
