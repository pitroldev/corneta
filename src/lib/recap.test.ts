import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { contrast } from "../overlay/color";
import type { DrawnLook } from "./channelLook";
import { FakeContext, type DrawnText } from "./fakeCanvas";
import { POSTER_SHAPES, POSTER_SIZE, type PosterShape } from "./poster";
import { drawLivePoster, type LivePoster } from "./recap";

/** Nothing but the photo gets closer to the edge than this. */
const MARGIN = 60;
const NIGHT = "#1a0f04";

const look = (overrides: Partial<DrawnLook> = {}): DrawnLook => ({
  color: "#ffb323",
  letters: "full",
  name: "Nina ao vivo",
  ...overrides,
});
const photo = { width: 1280, height: 720 } as HTMLCanvasElement;
const poster = (overrides: Partial<LivePoster> = {}): LivePoster => ({
  title: "Rumo ao Radiante",
  when: "18 de outubro · VALORANT",
  credit: "feito com a Corneta",
  platforms: [
    { name: "Twitch", icon: "M0 0h24v24z" },
    { name: "YouTube", icon: "M0 0h24v24z" },
  ],
  facts: [
    { value: "1.234", label: "no pico" },
    { value: "3h 12min", label: "no ar" },
    { value: "+81", label: "seguidores" },
  ],
  ...overrides,
});

/** What is tilted is drawn around its middle, so the canvas keeps where that is on the picture. */
class PosterContext extends FakeContext {
  private at = { x: 0, y: 0, turn: 0 };
  private kept: (typeof this.at)[] = [];
  private path: number[][] = [];
  /** What the photo is seen through. */
  frame?: { x: number; y: number; turn: number; width: number; height: number };
  photos: { width: number; height: number }[] = [];
  private place(x: number, y: number) {
    const { turn } = this.at;
    return {
      x: this.at.x + x * Math.cos(turn) - y * Math.sin(turn),
      y: this.at.y + x * Math.sin(turn) + y * Math.cos(turn),
    };
  }
  save() {
    this.kept.push(this.at);
  }
  restore() {
    this.at = this.kept.pop()!;
  }
  translate(x: number, y: number) {
    this.at = { ...this.at, ...this.place(x, y) };
  }
  rotate(by: number) {
    this.at = { ...this.at, turn: this.at.turn + by };
  }
  beginPath() {
    this.path = [];
  }
  arcTo(x: number, y: number) {
    this.path.push([x, y]);
  }
  clip() {
    const [left, right] = [0, 1].map((i) =>
      (i ? Math.max : Math.min)(...this.path.map(([x]) => x!)),
    ) as [number, number];
    const [top, bottom] = [0, 1].map((i) =>
      (i ? Math.max : Math.min)(...this.path.map(([, y]) => y!)),
    ) as [number, number];
    this.frame = { ...this.at, width: right - left, height: bottom - top };
  }
  fillText(text: string, x: number, y: number) {
    const at = this.place(x, y);
    super.fillText(text, at.x, at.y);
  }
  drawImage(...placed: unknown[]) {
    const [width, height] = placed.slice(-2) as [number, number];
    this.photos.push({ width, height });
  }
}
function draw(
  overrides: Partial<LivePoster> = {},
  { shape = "feed" as PosterShape, worn = look() } = {},
) {
  const ctx = new PosterContext();
  drawLivePoster(
    ctx as unknown as CanvasRenderingContext2D,
    poster(overrides),
    worn,
    shape,
  );
  return ctx;
}

const all = (ctx: FakeContext) => ctx.texts.map(({ text }) => text);
const find = (ctx: FakeContext, text: string) =>
  ctx.texts.find((drawn) => drawn.text === text)!;
const leftOf = ({ align, x, width }: DrawnText) =>
  align === "right" ? x - width : align === "center" ? x - width / 2 : x;
interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
const boxOf = (drawn: DrawnText): Box => ({
  left: leftOf(drawn),
  right: leftOf(drawn) + drawn.width,
  top: drawn.y - drawn.size * 0.5,
  bottom: drawn.y + (/[gjpqy|]/.test(drawn.text) ? drawn.size * 0.2 : 0),
});
const touch = (one: Box, other: Box) =>
  one.left < other.right &&
  other.left < one.right &&
  one.top < other.bottom &&
  other.top < one.bottom;
/** The line around the photo. */
const BORDER = 12;
/** Looks at the text the way the photo is tilted. */
function overPhoto(
  { frame }: PosterContext,
  { left, right, top, bottom }: Box,
) {
  if (!frame) return false;
  const [cos, sin] = [Math.cos(-frame.turn), Math.sin(-frame.turn)];
  const corners = [left, right].flatMap((x) =>
    [top, bottom].map((y) => ({
      x: (x - frame.x) * cos - (y - frame.y) * sin,
      y: (x - frame.x) * sin + (y - frame.y) * cos,
    })),
  );
  const [xs, ys] = [corners.map(({ x }) => x), corners.map(({ y }) => y)];
  const half = { x: frame.width / 2 + BORDER, y: frame.height / 2 + BORDER };
  return touch(
    { left: -half.x, right: half.x, top: -half.y, bottom: half.y },
    {
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    },
  );
}
const everyFact = [
  { value: "1.234.567", label: "no pico" },
  { value: "98.765", label: "mensagens" },
  { value: "23h 59min", label: "no ar" },
  { value: "+12.345", label: "seguidores" },
  { value: "870.123", label: "de média" },
  { value: "56", label: "inscrições" },
  { value: "7.890", label: "bits" },
  { value: "3", label: "raids" },
];
const numbered = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ name: `Platform ${i + 1}` }));
const words = (count: number) =>
  Array.from({ length: count }, (_, i) => `word${i}`).join(" ");
const crowded: Partial<LivePoster> = {
  title: words(24),
  when: "Saturday, October 18, 2026 · The Legend of the Extremely Long Name",
  platforms: numbered(14),
  facts: everyFact,
  moment: { heading: "Best moment", text: words(30) },
};

beforeEach(() => vi.stubGlobal("Path2D", class {}));
afterEach(() => vi.unstubAllGlobals());

describe("the picture of a live", () => {
  it.each(POSTER_SHAPES)("fills the whole picture (%s)", (shape) => {
    expect(draw({}, { shape }).rects[0]).toEqual({
      x: 0,
      y: 0,
      ...POSTER_SIZE[shape],
    });
  });

  it("has the channel, the title, the numbers and Corneta small at the end", () => {
    const ctx = draw();
    expect(all(ctx).filter((text) => !/^[NTY]$/.test(text))).toEqual([
      "Nina ao vivo",
      "feito com a Corneta",
      "18 de outubro · VALORANT",
      "no ar",
      "3h 12min",
      "seguidores",
      "+81",
      "1.234",
      "no pico",
      "Rumo ao",
      "Radiante",
    ]);
    const smallest = Math.min(...ctx.texts.map(({ size }) => size));
    expect(find(ctx, "feito com a Corneta").size).toBe(smallest);
  });

  it("shows the first letter of the channel in place of a face", () => {
    expect(all(draw())).toContain("N");
    expect(all(draw({}, { worn: look({ name: "_josé_" }) }))).toContain("J");
    expect(all(draw({}, { worn: look({ name: "🎮" }) }))).toContain("🎮");
  });

  it("leaves no hole where nobody knows the name of the channel", () => {
    const named = find(draw(), "Rumo ao");
    const nameless = draw({ platforms: [] }, { worn: look({ name: "" }) });
    expect(all(nameless)).not.toContain("");
    expect(find(nameless, "Rumo ao").y).toBeLessThan(named.y);
  });

  it("can be read in any colour", () => {
    for (const color of [
      "#ff4fa3",
      "#7c5cff",
      "#2fd6c3",
      "#f4ead6",
      "#000000",
    ]) {
      const ctx = draw({}, { worn: look({ color }) });
      expect(contrast(find(ctx, "Rumo ao").color, color)).toBeGreaterThan(4);
      expect(contrast(find(ctx, "no ar").color, color)).toBeGreaterThan(4);
    }
    expect(find(draw(), "1.234").color).not.toBe(NIGHT);
  });

  it.each(POSTER_SHAPES)(
    "keeps every text of a busy live inside the picture (%s)",
    (shape) => {
      const { width, height } = POSTER_SIZE[shape];
      for (const letters of ["full", "plain", "pixel"] as const)
        for (const picture of [undefined, photo]) {
          const worn = look({ letters, name: "n".repeat(40) });
          const ctx = draw({ ...crowded, photo: picture }, { shape, worn });
          for (const drawn of ctx.texts) {
            const left = leftOf(drawn);
            expect(left, drawn.text).toBeGreaterThanOrEqual(MARGIN);
            expect(left + drawn.width, drawn.text).toBeLessThanOrEqual(
              width - MARGIN,
            );
            expect(drawn.y - drawn.size / 2, drawn.text).toBeGreaterThan(
              MARGIN,
            );
            expect(drawn.y, drawn.text).toBeLessThanOrEqual(height - MARGIN);
          }
        }
    },
  );

  it.each(POSTER_SHAPES)(
    "never writes the title over the photo or the numbers (%s)",
    (shape) => {
      for (const picture of [undefined, photo]) {
        const ctx = draw({ ...crowded, photo: picture }, { shape });
        const title = ctx.texts.filter(({ text }) => /^word\d/.test(text));
        const heading = find(ctx, "Best moment");
        const above = title.filter(({ y }) => y < heading.y);
        expect(above.length).toBeGreaterThan(0);
        const end = Math.max(...above.map(({ y }) => y));
        const least = picture ? ctx.photos[0]!.height / 4 : 0;
        expect(heading.y - heading.size - end).toBeGreaterThan(least);
      }
    },
  );

  it.each(POSTER_SHAPES)(
    "writes nothing over the photo or over another text (%s)",
    (shape) => {
      for (const letters of ["full", "plain", "pixel"] as const)
        for (const picture of [undefined, photo])
          for (const busy of [{}, crowded, { ...crowded, moment: undefined }]) {
            const worn = look({ letters });
            const ctx = draw({ ...busy, photo: picture }, { shape, worn });
            const texts = ctx.texts.filter(({ text }) => text);
            texts.forEach((drawn, i) => {
              expect(overPhoto(ctx, boxOf(drawn)), drawn.text).toBe(false);
              for (const other of texts.slice(i + 1))
                expect(
                  touch(boxOf(drawn), boxOf(other)),
                  `${drawn.text} / ${other.text}`,
                ).toBe(false);
            });
          }
    },
  );

  it("shrinks a long title until it fits, and ends in an ellipsis past that", () => {
    const titled = (title: string) => {
      const ctx = draw({ title, photo });
      const facts = new Set(all(draw({ title: "", photo })));
      return ctx.texts.filter(({ text }) => text && !facts.has(text));
    };
    const [short] = titled("word");
    const long = titled(words(14));
    expect(long.map(({ text }) => text).join(" ")).toBe(words(14));
    expect(long[0]!.size).toBeLessThan(short!.size);
    const endless = titled(words(200));
    expect(endless[endless.length - 1]!.text).toMatch(/…$/);
  });

  it("gives the numbers the room of a photo that does not exist", () => {
    const size = (picture?: HTMLCanvasElement) =>
      find(draw({ photo: picture }), "1.234").size;
    expect(size()).toBeGreaterThan(size(photo));
  });

  it.each(POSTER_SHAPES)(
    "shows nearly all of a photo, where a face can be in any corner (%s)",
    (shape) => {
      for (const [width, height] of [
        [1920, 1080],
        [1440, 1080],
        [2560, 1080],
        [1080, 1920],
      ])
        for (const busy of [{}, crowded]) {
          const taken = { width, height } as HTMLCanvasElement;
          const ctx = draw({ ...busy, photo: taken }, { shape });
          for (const side of ["width", "height"] as const) {
            const seen = ctx.frame![side] / ctx.photos[0]![side];
            expect(seen).toBeLessThan(1.001);
            expect(seen).toBeGreaterThan(0.87);
          }
        }
    },
  );

  it("keeps the frame of a photo that is on its way", () => {
    const waiting = draw({ photo: null });
    expect(waiting.photos).toEqual([]);
    expect(waiting.frame).toEqual(draw({ photo }).frame);
  });

  it("puts the numbers beside the photo where the picture has no room under it", () => {
    const { frame, texts } = draw({ photo }, { shape: "square" });
    const [top, bottom] = [-1, 1].map(
      (side) => frame!.y + (side * frame!.height) / 2,
    );
    for (const value of ["1.234", "3h 12min", "+81"]) {
      const { y } = texts.find(({ text }) => text === value)!;
      expect(y).toBeGreaterThan(top!);
      expect(y).toBeLessThan(bottom!);
    }
  });

  it("does without numbers, a game or a moment", () => {
    const ctx = draw({ facts: [], when: "18 de outubro", platforms: [] });
    expect(all(ctx)).toEqual([
      "N",
      "Nina ao vivo",
      "feito com a Corneta",
      "18 de outubro",
      "Rumo ao",
      "Radiante",
    ]);
  });
});
