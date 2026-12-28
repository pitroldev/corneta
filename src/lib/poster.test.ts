import { afterEach, describe, expect, it, vi } from "vitest";
import { contrast } from "../overlay/color";
import { copyPoster, inksOn, posterToBlob } from "./poster";

describe("inksOn", () => {
  it("reads on any colour, and on a block filled with it", () => {
    for (const color of [
      "#ffb323",
      "#f4ead6",
      "#7c5cff",
      "#808080",
      "#000000",
    ]) {
      const [ink, other] = inksOn(color);
      expect(contrast(ink, color), color).toBeGreaterThanOrEqual(4);
      expect(contrast(other, ink), color).toBeGreaterThanOrEqual(7);
    }
  });
});

describe("posterToBlob", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("exports the canvas as PNG and fails when the browser returns nothing", async () => {
    const png = new Blob(["png"], { type: "image/png" });
    const toBlob = vi.fn((done: (blob: Blob | null) => void) => done(png));
    await expect(
      posterToBlob({ toBlob } as unknown as HTMLCanvasElement),
    ).resolves.toBe(png);
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), "image/png");
    const empty = {
      toBlob: (done: (blob: Blob | null) => void) => done(null),
    } as unknown as HTMLCanvasElement;
    await expect(posterToBlob(empty)).rejects.toThrow("Failed to generate PNG");
  });

  it("asks for the clipboard during the click, before the image is ready", async () => {
    let ready: (blob: Blob | null) => void = () => {};
    const canvas = {
      toBlob: (done: (blob: Blob | null) => void) => (ready = done),
    } as unknown as HTMLCanvasElement;
    const write = vi.fn(async ([item]: { data: Promise<Blob> }[]) => {
      await item.data;
    });
    vi.stubGlobal("navigator", { clipboard: { write } });
    vi.stubGlobal(
      "ClipboardItem",
      class {
        data: Promise<Blob>;
        constructor(items: Record<string, Promise<Blob>>) {
          this.data = items["image/png"];
        }
      },
    );
    const copied = copyPoster(canvas);
    expect(write).toHaveBeenCalledOnce();
    ready(new Blob(["png"], { type: "image/png" }));
    await expect(copied).resolves.toBeUndefined();
    const failed = copyPoster(canvas);
    ready(null);
    await expect(failed).rejects.toThrow("Failed to generate PNG");
  });
});
