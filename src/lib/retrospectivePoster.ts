import { contrast } from "../overlay/color";
import { fit, fontOf, trimToWidth } from "./canvasText";
import type { DrawnLook } from "./channelLook";
import { inksOn, POSTER_SIZE, type PosterShape } from "./poster";
import type { PosterFact } from "./recap";

const TOMATO = "#ff5a36";
/** The tones this poster has in Corneta's own colour. */
const BRASS = {
  paper: "#ffb323",
  ink: "#241400",
  inkMuted: "rgba(36, 20, 0, 0.72)",
  onInk: "#ffb323",
  onInkMuted: "#e7cfa4",
  bar: "#2a1c00",
  best: TOMATO,
};

function tonesOf(paper: string): typeof BRASS {
  if (paper === BRASS.paper) return BRASS;
  const [ink, other] = inksOn(paper);
  return {
    paper,
    ink,
    inkMuted: ink,
    onInk: paper,
    onInkMuted: other,
    bar: ink,
    best: contrast(TOMATO, paper) > contrast(other, paper) ? TOMATO : other,
  };
}

interface Layout {
  channel: number;
  title: { y: number; size: number };
  stats: { top: number; height: number };
  bars: { top: number; height: number };
  best: { label: number; name: number; size: number };
  bottom: number;
}

const LAYOUT: Record<PosterShape, Layout> = {
  feed: {
    channel: 122,
    title: { y: 268, size: 168 },
    stats: { top: 470, height: 172 },
    bars: { top: 706, height: 236 },
    best: { label: 1072, name: 1158, size: 100 },
    bottom: 72,
  },
  // The apps write over the top and the bottom of a story.
  story: {
    channel: 230,
    title: { y: 396, size: 184 },
    stats: { top: 640, height: 210 },
    bars: { top: 940, height: 370 },
    best: { label: 1470, name: 1576, size: 120 },
    bottom: 160,
  },
  square: {
    channel: 100,
    title: { y: 208, size: 122 },
    stats: { top: 352, height: 144 },
    bars: { top: 536, height: 148 },
    best: { label: 792, name: 868, size: 82 },
    bottom: 60,
  },
};

export interface RetrospectivePoster {
  /** The channel's name; an empty one is left out. */
  channel: string;
  /** The period, over two lines. */
  title: [string, string];
  stats: PosterFact[];
  bars: number[];
  barsLabel: string;
  best?: { label: string; name: string };
  platforms: { color: string; ink: string; icon?: string }[];
  footer: string;
}

function drawGlyph(
  ctx: CanvasRenderingContext2D,
  platform: RetrospectivePoster["platforms"][number],
  x: number,
  y: number,
  size: number,
) {
  ctx.fillStyle = platform.color;
  ctx.fillRect(x, y, size, size);
  if (!platform.icon) return;
  const scale = (size * 0.56) / 24;
  ctx.save();
  ctx.translate(x + size * 0.22, y + size * 0.22);
  ctx.scale(scale, scale);
  ctx.fillStyle = platform.ink;
  ctx.fill(new Path2D(platform.icon));
  ctx.restore();
}

export function drawRetrospective(
  ctx: CanvasRenderingContext2D,
  poster: RetrospectivePoster,
  { color, letters }: DrawnLook,
  shape: PosterShape,
): void {
  const { width: W, height: H } = POSTER_SIZE[shape];
  const layout = LAYOUT[shape];
  const C = tonesOf(color);
  const small = letters === "full" ? "plain" : letters;
  const left = 72;
  const right = W - 72;
  const width = right - left;
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = C.ink;
  if (poster.channel) {
    fit(ctx, poster.channel, width, 44, 800, letters);
    ctx.fillText(trimToWidth(ctx, poster.channel, width), left, layout.channel);
  }
  const titleSize = Math.min(
    ...poster.title.map((line) =>
      fit(ctx, line, width, layout.title.size, 800, letters, 60),
    ),
  );
  ctx.font = fontOf(letters, 800, titleSize);
  poster.title.forEach((line, i) =>
    ctx.fillText(line, left - 4, layout.title.y + i * titleSize * 0.86),
  );

  const stats = poster.stats.slice(0, 3);
  const { top: statsTop, height: statHeight } = layout.stats;
  const grown = statHeight / LAYOUT.feed.stats.height;
  const gap = 20;
  const statWidth = (width - gap * (stats.length - 1)) / stats.length;
  stats.forEach((stat, i) => {
    const x = left + i * (statWidth + gap);
    ctx.fillStyle = C.ink;
    ctx.fillRect(x, statsTop, statWidth, statHeight);
    ctx.fillStyle = C.onInk;
    const value = Math.round(96 * grown);
    fit(ctx, stat.value, statWidth - 48, value, 800, letters, 34);
    ctx.fillText(stat.value, x + 24, statsTop + 100 * grown);
    ctx.fillStyle = C.onInkMuted;
    const label = Math.round(32 * grown);
    fit(ctx, stat.label, statWidth - 48, label, 700, small, 16);
    ctx.fillText(
      trimToWidth(ctx, stat.label, statWidth - 48),
      x + 24,
      statsTop + 144 * grown,
    );
  });

  const best = Math.max(...poster.bars);
  if (best > 0) {
    const { top, height } = layout.bars;
    const space = poster.bars.length > 12 ? 6 : 14;
    const barWidth =
      (width - space * (poster.bars.length - 1)) / poster.bars.length;
    const peak = poster.bars.indexOf(best);
    poster.bars.forEach((value, i) => {
      const bar = value > 0 ? Math.max(10, (value / best) * height) : 4;
      ctx.fillStyle = i === peak ? C.best : C.bar;
      ctx.fillRect(
        left + i * (barWidth + space),
        top + height - bar,
        barWidth,
        bar,
      );
    });
    ctx.fillStyle = C.inkMuted;
    fit(ctx, poster.barsLabel, width, 28, 700, small, 16);
    ctx.fillText(poster.barsLabel, left, top + height + 42);
  }

  if (poster.best) {
    ctx.fillStyle = C.inkMuted;
    fit(ctx, poster.best.label, width, 32, 700, small, 18);
    ctx.fillText(poster.best.label, left, layout.best.label);
    ctx.fillStyle = C.ink;
    fit(ctx, poster.best.name, width, layout.best.size, 800, letters, 44);
    ctx.fillText(
      trimToWidth(ctx, poster.best.name, width),
      left - 2,
      layout.best.name,
    );
  }

  const glyph = 68;
  const shown = poster.platforms.slice(0, 6);
  const glyphs = shown.length * (glyph + 14) - 14;
  // On another colour a platform's own could disappear.
  const own = C === BRASS ? {} : { color: C.ink, ink: C.paper };
  shown.forEach((platform, i) =>
    drawGlyph(
      ctx,
      { ...platform, ...own },
      right - glyphs + i * (glyph + 14),
      H - layout.bottom - glyph,
      glyph,
    ),
  );
  ctx.fillStyle = C.inkMuted;
  const footerWidth = width - (shown.length ? glyphs + 40 : 0);
  fit(ctx, poster.footer, footerWidth, 26, 600, small, 16);
  ctx.fillText(
    trimToWidth(ctx, poster.footer, footerWidth),
    left,
    H - layout.bottom - glyph / 2 + 9,
  );
}
