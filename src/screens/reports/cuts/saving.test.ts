import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BatchClipResult, BatchClipSpec } from "../../../lib/api";
import { limits } from "../../../lib/export/cuts";
import { CAMERA_ON_TOP, CENTERED } from "../../../lib/export/framing";
import type { Reframe } from "../../../lib/types";
import { cancelSaving, saveCutElsewhere, saveCuts, useSaving } from "./saving";

const api = vi.hoisted(() => ({
  exportClipsBatch: vi.fn(),
  exportClipSlices: vi.fn(),
  cancelClipsBatch: vi.fn(async () => {}),
  subscribeClipsProgress: vi.fn(),
}));
const analyzeClip = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/api", () => ({ api }));
vi.mock("../../../lib/smartCut", () => ({ analyzeClip }));

const cut = (slug: string, reframe?: Reframe): BatchClipSpec => ({
  slug,
  slices: [{ path: "a.mp4", startMs: 0, endMs: 5_000 }],
  ...(reframe && { reframe }),
});
const all = async (
  dir: string,
  clips: BatchClipSpec[],
): Promise<BatchClipResult> => ({
  dir: dir || "C:\\Videos",
  saved: clips.map(({ slug }) => ({
    slug,
    path: `C:\\Videos\\${slug}.mp4`,
    earlyMs: 0,
    hdr: false,
  })),
  cancelled: false,
  failed: 0,
});
const camera = CAMERA_ON_TOP;
let progress: (now: { done: number; partial: number }) => void;

beforeEach(() => {
  vi.clearAllMocks();
  api.exportClipsBatch.mockImplementation(all);
  analyzeClip.mockResolvedValue(null);
  api.subscribeClipsProgress.mockImplementation((listener) => {
    progress = listener;
    return () => {
      progress = () => {
        throw new Error("nobody listens any more");
      };
    };
  });
  useSaving.setState({ job: null });
});

describe("saving several cuts", () => {
  it("is known everywhere from the click on, so nobody starts another one", async () => {
    for (const format of ["exact", "copy", "vertical"] as const) {
      const saving = saveCuts("", [cut("a")], format);
      expect(useSaving.getState().job).not.toBeNull();
      await saving;
      expect(useSaving.getState().job).toBeNull();
    }
  });

  it("looks for the camera only in the upright cuts nobody framed", async () => {
    analyzeClip
      .mockResolvedValueOnce(camera)
      .mockRejectedValueOnce(new Error("unreadable"));
    const clips = [cut("a"), cut("b", CENTERED), cut("c")];
    const result = await saveCuts("", clips, "vertical");
    expect(analyzeClip).toHaveBeenCalledTimes(2);
    expect(result.found).toEqual({ a: camera });
    const sent = api.exportClipsBatch.mock.calls[0][1] as BatchClipSpec[];
    expect(sent.map(({ reframe }) => reframe)).toEqual([
      camera,
      CENTERED,
      CENTERED,
    ]);
    analyzeClip.mockClear();
    await saveCuts("", clips, "exact");
    expect(analyzeClip).not.toHaveBeenCalled();
  });

  it("goes on through more cuts than one request takes, and counts them as one job", async () => {
    const clips = Array.from({ length: limits.maxClips + 2 }, (_, i) =>
      cut(`c${i}`),
    );
    const seen: number[] = [];
    api.exportClipsBatch.mockImplementation(async (dir, batch) => {
      progress({ done: 1, partial: 0 });
      seen.push(useSaving.getState().job!.done);
      return all(dir, batch);
    });
    const result = await saveCuts("D:\\Cortes", clips, "exact");
    expect(seen).toEqual([1, limits.maxClips + 1]);
    expect(result.saved).toHaveLength(clips.length);
    expect(result.dir).toBe("D:\\Cortes");
    expect(useSaving.getState().job).toBeNull();
  });

  it("keeps what an earlier request saved when a later one breaks", async () => {
    const clips = Array.from({ length: limits.maxClips + 1 }, (_, i) =>
      cut(`c${i}`),
    );
    api.exportClipsBatch
      .mockImplementationOnce(all)
      .mockRejectedValueOnce(new Error("The disk is gone"));
    const result = await saveCuts("", clips, "exact");
    expect(result.saved).toHaveLength(limits.maxClips);
    expect(result.failures).toEqual([
      { slug: `c${limits.maxClips}`, reason: "The disk is gone" },
    ]);
    api.exportClipsBatch.mockRejectedValueOnce(new Error("The disk is gone"));
    await expect(saveCuts("", clips, "exact")).rejects.toThrow("disk is gone");
    expect(useSaving.getState().job).toBeNull();
  });

  it("stops between requests when it is called off, unless nothing was left to do", async () => {
    const late = async (dir: string, clips: BatchClipSpec[]) => {
      cancelSaving();
      return all(dir, clips);
    };
    api.exportClipsBatch.mockImplementationOnce(late);
    const few = await saveCuts("", [cut("a"), cut("b")], "exact");
    expect(few).toMatchObject({ cancelled: false, saved: [{}, {}] });

    api.exportClipsBatch.mockClear();
    api.exportClipsBatch.mockImplementationOnce(late);
    const clips = Array.from({ length: limits.maxClips + 1 }, (_, i) =>
      cut(`c${i}`),
    );
    const many = await saveCuts("", clips, "exact");
    expect(many.cancelled).toBe(true);
    expect(many.saved).toHaveLength(limits.maxClips);
    expect(api.exportClipsBatch).toHaveBeenCalledOnce();
  });

  it("writes nothing when it is called off while looking for the camera", async () => {
    analyzeClip.mockImplementationOnce(async () => {
      cancelSaving();
      throw new Error("aborted");
    });
    const clips = [cut("a"), cut("b")];
    const result = await saveCuts("", clips, "vertical");
    expect(result).toMatchObject({ cancelled: true, saved: [], found: {} });
    expect(analyzeClip).toHaveBeenCalledOnce();
    expect(api.exportClipsBatch).not.toHaveBeenCalled();
    // Calling one off says nothing about the next.
    expect((await saveCuts("", clips, "vertical")).saved).toHaveLength(2);
  });
});

describe("saving a cut somewhere else", () => {
  it("asks for the place with its name, once its camera was looked for", async () => {
    analyzeClip.mockResolvedValueOnce(camera);
    api.exportClipSlices.mockResolvedValueOnce(null);
    expect(await saveCutElsewhere(cut("a"), "vertical")).toBeNull();
    expect(api.exportClipSlices).toHaveBeenCalledWith(cut("a").slices, {
      format: "vertical",
      reframe: camera,
      name: "a",
    });
  });

  it("does not ask for a place after being called off", async () => {
    analyzeClip.mockImplementationOnce(async () => {
      cancelSaving();
      return null;
    });
    expect(await saveCutElsewhere(cut("a"), "vertical")).toBeNull();
    expect(api.exportClipSlices).not.toHaveBeenCalled();
    expect(useSaving.getState().job).toBeNull();
  });
});
