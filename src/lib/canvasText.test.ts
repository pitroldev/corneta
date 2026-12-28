import { expect, it, vi } from "vitest";
import { fontById } from "../overlay/fonts";
import {
  DISPLAY,
  fontOf,
  LETTER_STACK,
  loadLetters,
  wrapWords,
} from "./canvasText";
import { FakeContext } from "./fakeCanvas";

/** The canvas of the tests starts with letters six pixels wide. */
const wrapped = (text: string, letters: number) =>
  wrapWords(
    new FakeContext() as unknown as CanvasRenderingContext2D,
    text,
    letters * 6,
  );

it("only asks for a weight the letters have", () => {
  expect(fontOf("full", 700, 30)).toBe(`700 30px ${DISPLAY}`);
  const [only, heaviest] = fontById("jersey-10")!.weights;
  expect(heaviest).toBe(only);
  expect(fontOf("pixel", 800, 64)).toBe(`${only} 64px ${LETTER_STACK.pixel}`);
});

it.each(["full", "plain", "pixel"] as const)(
  "waits for the letters even when the page does not use them (%s)",
  async (letters) => {
    let loaded = 0;
    const load = vi.fn(async (_font: string) => {
      await new Promise((resolve) => setTimeout(resolve));
      loaded++;
    });
    vi.stubGlobal("document", { fonts: { load, ready: Promise.resolve() } });
    try {
      await loadLetters(letters);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(load.mock.calls.flat()).toEqual(
      [700, 800].map((weight) => fontOf(letters, weight, 48)),
    );
    expect(loaded).toBe(2);
  },
);

it("breaks only between words, whatever was typed between them", () => {
  expect(wrapped("  rumo   ao\nradiante ", 7)).toEqual(["rumo ao", "radiante"]);
  expect(wrapped("", 7)).toEqual([""]);
});

it("never starts a line with what separates the parts of a title", () => {
  expect(wrapped("ranked | !discord | drops", 10)).toEqual([
    "ranked |",
    "!discord |",
    "drops",
  ]);
  expect(wrapped("day 3 — part two", 7)).toEqual(["day 3 —", "part", "two"]);
  expect(wrapped("rank -50 today", 7)).toEqual(["rank", "-50", "today"]);
});
