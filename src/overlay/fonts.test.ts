import { expect, it, vi } from "vitest";
import { BASE_FAMILY, fontStack, isFont, localFont } from "./fonts";
import { createShelf, mediaKind, mediaType } from "./media";
import { isSound } from "./sounds";

it("takes fonts installed on the computer by a name that cannot break the CSS", () => {
  for (const name of ["Comic Sans MS", "Segoe UI Emoji", "微軟正黑體", "A&B's"])
    expect(isFont(localFont(name)), name).toBe(true);
  for (const name of ["", 'x"', "a;b", "a{", "a\\b", " x", "x".repeat(65)])
    expect(isFont(localFont(name)), name).toBe(false);
  expect(fontStack(localFont("Impact"))).toBe(`"Impact", ${BASE_FAMILY}`);
  expect(fontStack("fredoka")).toBe(`"Corneta Fredoka", ${BASE_FAMILY}`);
  expect(fontStack("")).toBe(BASE_FAMILY);
});

const NAME = "0123456789abcdef".repeat(2);

it("only recognizes the names Corneta gives to its copies", () => {
  expect(mediaType(`${NAME}.jpg`)).toBe("image/jpeg");
  expect(mediaKind(`${NAME}.webm`)).toBe("video");
  expect(isSound(`file:${NAME}.mp3`)).toBe(true);
  expect(isSound(`file:${NAME}.png`)).toBe(false);
  for (const file of [`../${NAME}.png`, `${NAME}.svg`, `${NAME}.toString`, 7])
    expect(mediaKind(file), String(file)).toBeUndefined();
});

it("reads each file once, but gives one that failed another chance", async () => {
  const source = vi
    .fn<(file: string) => Promise<Blob | null>>()
    .mockRejectedValueOnce(new Error("away"))
    .mockResolvedValue(new Blob(["gif"]));
  const shelf = createShelf(source);
  expect(await shelf.open("a")).toBeNull();
  const first = await shelf.open("a");
  const second = await shelf.open("a");
  // A GIF starts over only from an address it was not playing from.
  expect(first).not.toBe(second);
  expect(source).toHaveBeenCalledTimes(2);
  shelf.keep(["b"]);
  await shelf.open("a");
  expect(source.mock.calls).toEqual([["a"], ["a"], ["b"], ["a"]]);
});
