import {
  DISPLAY,
  fit,
  RECAP_HEIGHT,
  RECAP_WIDTH,
  SANS,
  trimToWidth,
  type RecapStat,
} from "./recap";

const C = {
  paper: "#ffb323",
  ink: "#241400",
  inkMuted: "rgba(36, 20, 0, 0.72)",
  onInk: "#ffb323",
  onInkMuted: "#e7cfa4",
  bar: "#2a1c00",
  best: "#ff5a36",
};

export interface RetrospectivePoster {
  /** The channel's handle; an empty one is left out. */
  channel: string;
  /** The period, over two lines. */
  title: [string, string];
  stats: RecapStat[];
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
): void {
  const W = RECAP_WIDTH;
  const H = RECAP_HEIGHT;
  const left = 72;
  const right = W - 72;
  const width = right - left;
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = C.ink;
  if (poster.channel) {
    fit(ctx, poster.channel, width, 44, 800);
    ctx.fillText(trimToWidth(ctx, poster.channel, width), left, 122);
  }
  const titleSize = Math.min(
    ...poster.title.map((line) => fit(ctx, line, width, 168, 800, DISPLAY, 60)),
  );
  ctx.font = `800 ${titleSize}px ${DISPLAY}`;
  poster.title.forEach((line, i) =>
    ctx.fillText(line, left - 4, 268 + i * titleSize * 0.86),
  );

  const stats = poster.stats.slice(0, 3);
  const statsTop = 470;
  const statHeight = 172;
  const gap = 20;
  const statWidth = (width - gap * (stats.length - 1)) / stats.length;
  stats.forEach((stat, i) => {
    const x = left + i * (statWidth + gap);
    ctx.fillStyle = C.ink;
    ctx.fillRect(x, statsTop, statWidth, statHeight);
    ctx.fillStyle = C.onInk;
    fit(ctx, stat.value, statWidth - 48, 96, 800, DISPLAY, 34);
    ctx.fillText(stat.value, x + 24, statsTop + 100);
    ctx.fillStyle = C.onInkMuted;
    fit(ctx, stat.label, statWidth - 48, 32, 700, SANS, 16);
    ctx.fillText(
      trimToWidth(ctx, stat.label, statWidth - 48),
      x + 24,
      statsTop + 144,
    );
  });

  const best = Math.max(...poster.bars);
  if (best > 0) {
    const top = 706;
    const height = 236;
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
    fit(ctx, poster.barsLabel, width, 28, 700, SANS, 16);
    ctx.fillText(poster.barsLabel, left, top + height + 42);
  }

  if (poster.best) {
    ctx.fillStyle = C.inkMuted;
    fit(ctx, poster.best.label, width, 32, 700, SANS, 18);
    ctx.fillText(poster.best.label, left, 1072);
    ctx.fillStyle = C.ink;
    fit(ctx, poster.best.name, width, 100, 800, DISPLAY, 44);
    ctx.fillText(trimToWidth(ctx, poster.best.name, width), left - 2, 1158);
  }

  const glyph = 68;
  const shown = poster.platforms.slice(0, 6);
  const glyphs = shown.length * (glyph + 14) - 14;
  shown.forEach((platform, i) =>
    drawGlyph(
      ctx,
      platform,
      right - glyphs + i * (glyph + 14),
      H - 72 - glyph,
      glyph,
    ),
  );
  ctx.fillStyle = C.inkMuted;
  const footerWidth = width - (shown.length ? glyphs + 40 : 0);
  fit(ctx, poster.footer, footerWidth, 26, 600, SANS, 16);
  ctx.fillText(
    trimToWidth(ctx, poster.footer, footerWidth),
    left,
    H - 72 - glyph / 2 + 9,
  );
}
