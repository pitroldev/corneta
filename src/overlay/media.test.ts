import { describe, expect, it } from "vitest";
import { isSeeThrough, mediaKind, mediaType } from "./media";

const name = "0123456789abcdef0123456789abcdef";

describe("the streamer's files", () => {
  it("knows what they are only by the names Corneta gives", () => {
    expect(mediaType(`${name}.webm`)).toBe("video/webm");
    expect(mediaKind(`${name}.gif`)).toBe("image");
    for (const other of ["clip.webm", `${name}.exe`, `../${name}.png`, 7])
      expect(mediaType(other)).toBeUndefined();
  });

  it("tells a video with transparency from the others", async () => {
    const webm = (...track: number[]) =>
      new Blob([
        new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, ...Array(300).fill(0)]),
        new Uint8Array(track),
        new Uint8Array(200),
      ]);
    expect(await isSeeThrough(webm(0x53, 0xc0, 0x81, 1))).toBe(true);
    expect(await isSeeThrough(webm(0x53, 0xc0, 0x81, 0))).toBe(false);
    expect(await isSeeThrough(webm())).toBe(false);
    expect(await isSeeThrough(new Blob([]))).toBe(false);
  });
});
