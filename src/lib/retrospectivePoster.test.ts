import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { contrast } from "../overlay/color";
import { CORNETA_FACE, type DrawnLook } from "./channelLook";
import { digestOf, FakeContext, logged } from "./fakeCanvas";
import { POSTER_SHAPES, POSTER_SIZE, type PosterShape } from "./poster";
import {
  drawRetrospective,
  type RetrospectivePoster,
} from "./retrospectivePoster";

const MARGIN = 48;
const corneta: DrawnLook = { ...CORNETA_FACE, name: "" };
const look = (color: string, letters: DrawnLook["letters"] = "full") => ({
  ...corneta,
  color,
  letters,
});

const poster = (
  overrides: Partial<RetrospectivePoster> = {},
): RetrospectivePoster => ({
  channel: "@channel",
  title: ["My 2026", "live"],
  stats: [
    { value: "148", label: "streams" },
    { value: "372", label: "hours on air" },
    { value: "1,204", label: "at peak" },
  ],
  bars: [4, 0, 9, 12, 7, 3, 0, 0, 14, 11, 6, 2],
  barsLabel: "Streams per month",
  best: { label: "Biggest crowd-puller", name: "Balatro" },
  platforms: [{ color: "#9146ff", ink: "#fff", icon: "M0 0h24v24z" }],
  footer: "streamed with Corneta",
  ...overrides,
});
const draw = (
  overrides: Partial<RetrospectivePoster> = {},
  worn = corneta,
  shape: PosterShape = "feed",
) => {
  const ctx = new FakeContext();
  drawRetrospective(
    ctx as unknown as CanvasRenderingContext2D,
    poster(overrides),
    worn,
    shape,
  );
  return ctx;
};
const columns = (ctx: FakeContext) =>
  ctx.rects.filter((rect) => rect.y > 700 && rect.y + rect.height === 942);
const crowded: Partial<RetrospectivePoster> = {
  channel: "@a_channel_with_a_very_long_handle",
  title: ["Meu setembro", "ao vivo"],
  stats: [
    { value: "1.234.567", label: "lives no ar com todas as plataformas" },
    { value: "98.765", label: "horas no ar" },
    { value: "7.654.321", label: "de pico" },
  ],
  best: {
    label: "O que mais encheu",
    name: "The Legend of the Extremely Long Game Name: Complete Edition",
  },
  platforms: Array.from({ length: 9 }, () => ({
    color: "#53fc18",
    ink: "#000",
  })),
};

beforeEach(() =>
  vi.stubGlobal(
    "Path2D",
    class {
      constructor(readonly d: string) {}
    },
  ),
);
afterEach(() => vi.unstubAllGlobals());

describe("drawRetrospective", () => {
  it("stays as it was, stroke by stroke, until a look is chosen", async () => {
    const log: unknown[] = [];
    drawRetrospective(
      logged(new FakeContext(), log),
      {
        channel: "@seucanal",
        title: ["Meu 2026", "ao vivo"],
        stats: [
          { value: "88", label: "lives" },
          { value: "310", label: "horas no ar" },
          { value: "1.332", label: "de pico" },
        ],
        bars: [3, 5, 0, 7, 9, 2, 4, 6, 8, 1, 10, 11],
        barsLabel: "Lives por mês",
        best: { label: "O que mais encheu", name: "Minecraft" },
        platforms: [
          { color: "#9146ff", ink: "#ffffff", icon: "M0 0h24v24H0z" },
          { color: "#ff0000", ink: "#ffffff" },
        ],
        footer: "transmitido com Corneta",
      },
      corneta,
      "feed",
    );
    expect(await digestOf(log)).toBe("afebe016cdfbc594");
  });

  it.each(POSTER_SHAPES)(
    "keeps every text on the picture, also with long names and numbers (%s)",
    (shape) => {
      const { width, height } = POSTER_SIZE[shape];
      for (const ctx of [
        draw({}, corneta, shape),
        draw(crowded, corneta, shape),
      ])
        for (const drawn of ctx.texts) {
          expect(drawn.x, drawn.text).toBeGreaterThanOrEqual(MARGIN);
          expect(drawn.x + drawn.width, drawn.text).toBeLessThanOrEqual(
            width - MARGIN,
          );
          expect(drawn.y, drawn.text).toBeLessThan(height - MARGIN);
        }
    },
  );

  it("can be read in any colour", () => {
    for (const color of [
      "#ff4fa3",
      "#7c5cff",
      "#2fd6c3",
      "#f4ead6",
      "#000000",
    ]) {
      const [name, ...others] = draw({}, look(color)).texts;
      const title = others[0]!;
      const credit = others[others.length - 1]!;
      for (const { color: ink, text } of [name!, title, credit])
        expect(contrast(ink, color), text).toBeGreaterThanOrEqual(4);
    }
  });

  it("draws one column per bar, with empty ones still visible", () => {
    const year = columns(draw());
    expect(year).toHaveLength(12);
    expect(Math.max(...year.map((rect) => rect.height))).toBe(236);
    expect(year[1].height).toBeGreaterThan(0);
    const month = columns(draw({ bars: Array(31).fill(1) }));
    expect(month).toHaveLength(31);
    expect(month[30].x + month[30].width).toBeLessThanOrEqual(1080 - MARGIN);
  });

  it("leaves out what the period does not have", () => {
    const ctx = draw({
      channel: "",
      best: undefined,
      platforms: [],
      stats: [{ value: "3", label: "streams" }],
    });
    expect(ctx.texts.map((drawn) => drawn.text)).toEqual([
      "My 2026",
      "live",
      "3",
      "streams",
      "Streams per month",
      "streamed with Corneta",
    ]);
  });
});
