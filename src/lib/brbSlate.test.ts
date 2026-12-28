import { afterEach, describe, expect, it, vi } from "vitest";
import { contrast } from "../overlay/color";
import {
  brbSlateGeneration,
  drawBrbSlate,
  inTwoLines,
  renderBrbSlate,
  SLATE,
} from "./brbSlate";
import type { DrawnLook } from "./channelLook";
import { digestOf, FakeContext, logged } from "./fakeCanvas";
import { en } from "./i18n/en";
import { es } from "./i18n/es";
import { pt } from "./i18n/pt";

const LANGUAGES = { pt, en, es };
type Language = keyof typeof LANGUAGES;
const SHAPES = ["wide", "tall"] as const;

const look = (overrides: Partial<DrawnLook> = {}): DrawnLook => ({
  color: "#ff4fa3",
  letters: "full",
  name: "Nina ao vivo",
  ...overrides,
});
function draw(
  shape: (typeof SHAPES)[number],
  worn: DrawnLook | null,
  language: Language = "pt",
) {
  const ctx = new FakeContext();
  drawBrbSlate(
    ctx as unknown as CanvasRenderingContext2D,
    (key) => LANGUAGES[language][key],
    SLATE[shape],
    worn,
  );
  return ctx;
}
const written = (ctx: FakeContext) => ctx.texts.map(({ text }) => text);

describe("the pause screen of who never chose a look", () => {
  afterEach(() => vi.unstubAllGlobals());

  // What the version before the looks drew. An update must not change what is on the air.
  it.each([
    ["pt", "e358ee6b0e5acd8b", "5ccda968e5a3628a"],
    ["en", "d1023b5eda208bae", "094ccea48ccb8335"],
    ["es", "5ac171a0192f3a9c", "9b9824e4ddd5145d"],
  ] as const)(
    "stays as it was, stroke by stroke (%s)",
    async (id, ...before) => {
      const logs: unknown[][] = [];
      vi.stubGlobal("document", {
        createElement: () => {
          const log: unknown[] = [];
          logs.push(log);
          return {
            getContext: () => logged(new FakeContext(), log),
            toDataURL: () => "data:image/png;base64,AAAA",
          };
        },
      });
      const slate = await renderBrbSlate((key) => LANGUAGES[id][key], null);
      expect(slate).toEqual({ wide: "AAAA", tall: "AAAA" });
      expect(await Promise.all(logs.map(digestOf))).toEqual(before);
    },
  );

  it("is not drawn again for an update", () => {
    expect(brbSlateGeneration("pt-BR", null)).toBe("corneta-slate-v3-pt-BR");
  });
});

describe("the pause screen in the channel's look", () => {
  it.each(SHAPES)("has the channel where Corneta was (%s)", (shape) => {
    expect(written(draw(shape, null))).toContain("CORNETA · MULTI-STREAM");
    for (const language of ["pt", "en", "es"] as const) {
      const texts = written(draw(shape, look(), language));
      expect(texts[0]).toBe("Nina ao vivo");
      expect(texts.join(" ")).not.toMatch(/corneta/i);
    }
  });

  it.each(SHAPES)("leaves out a name nobody knows (%s)", (shape) => {
    const [title] = written(draw(shape, look({ name: "" })));
    expect(LANGUAGES.pt["brb.slate.title"]).toContain(title);
  });

  it("can be read in any colour", () => {
    for (const color of ["#ffb323", "#f4ead6", "#7c5cff", "#808080", "#000000"])
      for (const shape of SHAPES) {
        const { texts } = draw(shape, look({ color }));
        expect(contrast(texts[0]!.color, "#14100a")).toBeGreaterThanOrEqual(
          4.5,
        );
        expect(contrast(texts[1]!.color, color)).toBeGreaterThanOrEqual(4);
      }
  });

  it.each(SHAPES)("keeps the longest name on the screen (%s)", (shape) => {
    const name = "um nome de canal comprido de verdade 123";
    const [drawn] = draw(shape, look({ name })).texts;
    expect(drawn!.text).toBe(name);
    expect(drawn!.width).toBeLessThanOrEqual(SLATE[shape].block);
  });

  it.each(SHAPES)("cuts a name of letters too wide to fit (%s)", (shape) => {
    const [drawn] = draw(shape, look({ name: "W".repeat(90) })).texts;
    expect(drawn!.text).toMatch(/^W+…$/);
    expect(drawn!.width).toBeLessThanOrEqual(SLATE[shape].block);
  });

  it("is drawn again when anything on it changes", () => {
    const looks = [
      null,
      look(),
      look({ color: "#2fd6c3" }),
      look({ letters: "pixel" }),
      look({ name: "" }),
    ];
    const ids = (["pt-BR", "en"] as const).flatMap((locale) =>
      looks.map((worn) => brbSlateGeneration(locale, worn)),
    );
    expect(new Set(ids).size).toBe(ids.length);
    // The native side trims what it reads back before comparing.
    for (const id of ids) expect(id).toBe(id.trim());
  });
});

describe("the upright pause screen", () => {
  const letters = (text: string) => text.length;

  it("breaks the words where the lines are closest in width", () => {
    expect(inTwoLines("JÁ VOLTO", letters)).toEqual(["JÁ", "VOLTO"]);
    expect(inTwoLines("BE RIGHT BACK", letters)).toEqual(["BE RIGHT", "BACK"]);
    expect(inTwoLines("YA VUELVO", letters)).toEqual(["YA", "VUELVO"]);
  });

  it("keeps a single word on one line", () => {
    expect(inTwoLines("VOLTO", letters)).toEqual(["VOLTO"]);
  });
});
