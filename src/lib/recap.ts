/** The picture of a live to post: the title large, the photo of its best moment and the numbers. */
import { fillBox, fit, fontOf, leading, trimToWidth } from "./canvasText";
import type { DrawnLook } from "./channelLook";
import { inksOn, POSTER_SIZE, type PosterShape } from "./poster";
import type { Letters } from "./types";

export interface PosterFact {
  value: string;
  label: string;
}

export interface LivePoster {
  title: string;
  /** The day and, when it is known, the game. */
  when: string;
  credit: string;
  platforms: { name: string; icon?: string }[];
  /** The first one is the large one. */
  facts: PosterFact[];
  moment?: { heading: string; text: string };
  /** Null while it is being taken: its frame is already there. */
  photo?: HTMLCanvasElement | null;
}

interface Layout {
  top: number;
  bottom: number;
  /** Largest title with a photo, and without one. */
  title: readonly [number, number];
  /** Largest number with a photo, and without one. */
  number: readonly [number, number];
  /** Whether a large number takes the whole width when there is no photo. */
  wide: boolean;
  /** Shortest and tallest photo. */
  photo: readonly [number, number];
  /** How wide the numbers are beside the photo, in a picture too short for both one over the other. */
  column?: number;
  scale: number;
}

const LAYOUT: Record<PosterShape, Layout> = {
  feed: {
    top: 64,
    bottom: 64,
    title: [146, 230],
    number: [150, 330],
    wide: true,
    photo: [490, 640],
    scale: 1,
  },
  // The apps write over the top and the bottom of a story.
  story: {
    top: 180,
    bottom: 160,
    title: [190, 250],
    number: [190, 380],
    wide: true,
    photo: [560, 760],
    scale: 1.1,
  },
  square: {
    top: 60,
    bottom: 60,
    title: [150, 180],
    number: [150, 200],
    wide: false,
    photo: [340, 640],
    column: 300,
    scale: 0.8,
  },
};

const SIDE = 70;
const SMALLEST_TITLE = 42;
/** The room a title never gives up, however much else there is. */
const LEAST_TITLE = 150;
const HEAD = 97;
/** More platforms than this would leave no room for the name. */
const MOST_MARKS = 12;
const TILT = -0.035;
const PHOTO_TILT = -0.044;

/** The colours and the letters everything is written with. */
interface Pen {
  ctx: CanvasRenderingContext2D;
  ink: string;
  other: string;
  letters: Letters;
}

const px = (n: number) => Math.round(n);
const setFont = ({ ctx, letters }: Pen, weight: number, size: number) => {
  ctx.font = fontOf(letters, weight, px(size));
};
/** How tall capitals are in the font in use. */
const caps = (ctx: CanvasRenderingContext2D) =>
  ctx.measureText("H").actualBoundingBoxAscent;

function roundedPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const [right, bottom] = [x + width, y + height];
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(right, y, right, bottom, radius);
  ctx.arcTo(right, bottom, x, bottom, radius);
  ctx.arcTo(x, bottom, x, y, radius);
  ctx.arcTo(x, y, right, y, radius);
  ctx.closePath();
}

const initialOf = (name: string) =>
  (name.match(/[\p{L}\p{N}]/u)?.[0] ?? [...name][0]!).toLocaleUpperCase();

/** One letter in the middle of a shape that was just filled with the ink. */
function drawInitial(
  pen: Pen,
  name: string,
  x: number,
  y: number,
  size: number,
) {
  const { ctx } = pen;
  ctx.fillStyle = pen.other;
  ctx.textAlign = "center";
  setFont(pen, 800, size);
  ctx.fillText(initialOf(name), x, y + caps(ctx) / 2);
}

function drawMark(
  pen: Pen,
  { name, icon }: LivePoster["platforms"][number],
  x: number,
  y: number,
  size: number,
) {
  const { ctx, ink } = pen;
  ctx.fillStyle = ink;
  if (!icon) {
    roundedPath(ctx, x, y, size, size, size / 5);
    ctx.fill();
    drawInitial(pen, name, x + size / 2, y + size / 2, size * 0.7);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.fill(new Path2D(icon));
  ctx.restore();
}

function drawHeader(
  pen: Pen,
  name: string,
  platforms: LivePoster["platforms"],
  top: number,
  right: number,
) {
  const { ctx, ink } = pen;
  const middle = top + HEAD / 2;
  const marks = platforms.slice(0, MOST_MARKS);
  const rows = marks.length > 5 ? 2 : 1;
  const columns = Math.ceil(marks.length / rows);
  const size = rows === 1 ? 54 : 42;
  const step = size + 13;
  const marksWidth = marks.length ? columns * step - 13 : 0;
  const from = name ? right - marksWidth : SIDE;
  marks.forEach((mark, i) =>
    drawMark(
      pen,
      mark,
      from + (i % columns) * step,
      middle + (Math.floor(i / columns) - rows / 2) * step + 13 / 2,
      size,
    ),
  );
  if (!name) return;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(SIDE + HEAD / 2, middle, HEAD / 2, 0, Math.PI * 2);
  ctx.fill();
  drawInitial(pen, name, SIDE + HEAD / 2, middle, 60);
  const x = SIDE + HEAD + 24;
  drawName(pen, name, x, middle, right - marksWidth - (marksWidth && 36) - x);
}

/** On one line, or on two when it would get too small. */
function drawName(
  { ctx, ink, letters }: Pen,
  name: string,
  x: number,
  middle: number,
  width: number,
) {
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  let size = fit(ctx, name, width, 48, 800, letters, 34);
  let lines = [name];
  if (ctx.measureText(name).width > width)
    ({ size, lines } = fillBox(
      ctx,
      name,
      { width, height: HEAD },
      [40, 24],
      letters,
    ));
  const first = middle + caps(ctx) / 2;
  lines.forEach((line, i) =>
    ctx.fillText(
      line,
      x,
      first + (i - (lines.length - 1) / 2) * leading(letters, size),
    ),
  );
}

/** Draws upwards from `bottom` and tells where it ended, like the ones below. */
function drawFooter(
  pen: Pen,
  { when, credit }: LivePoster,
  bottom: number,
  right: number,
): number {
  const { ctx } = pen;
  ctx.fillStyle = pen.ink;
  setFont(pen, 700, 30);
  ctx.textAlign = "right";
  ctx.fillText(credit, right, bottom);
  ctx.textAlign = "left";
  const room = right - SIDE - ctx.measureText(credit).width - 40;
  ctx.fillText(trimToWidth(ctx, when, room), SIDE, bottom);
  return bottom - 30 - 40;
}

const IN_A_ROW = 4;
const IN_COLUMN = 4;
/** Numbers that do not go next to the large one. */
function drawRows(
  pen: Pen,
  facts: PosterFact[],
  bottom: number,
  width: number,
  scale: number,
): number {
  if (!facts.length) return bottom;
  if (facts.length > IN_A_ROW)
    bottom = drawRows(pen, facts.slice(IN_A_ROW), bottom, width, scale);
  facts = facts.slice(0, IN_A_ROW);
  const { ctx } = pen;
  const column = width / facts.length;
  ctx.fillStyle = pen.ink;
  ctx.textAlign = "left";
  facts.forEach(({ value, label }, i) => {
    const x = SIDE + i * column;
    fit(ctx, label, column - 24, px(34 * scale), 700, pen.letters, 20);
    ctx.fillText(trimToWidth(ctx, label, column - 24), x, bottom);
    fit(ctx, value, column - 24, px(62 * scale), 800, pen.letters, 30);
    ctx.fillText(value, x, bottom - 40 * scale);
  });
  return bottom - 130 * scale;
}

/** The first number, large on a tilted block. Its corner at the bottom left goes where asked. */
function largeFact(
  pen: Pen,
  { value, label }: PosterFact,
  most: number,
  largest: number,
  scale: number,
) {
  const { ctx } = pen;
  const pad = 38 * scale;
  const room = most - 2 * pad;
  const labelSize = fit(ctx, label, room, px(46 * scale), 800, pen.letters);
  const labelWidth = ctx.measureText(label).width;
  const labelInk = caps(ctx);
  const size = fit(ctx, value, room, px(largest), 800, pen.letters, 40);
  const valueWidth = ctx.measureText(value).width;
  const valueInk = caps(ctx);
  const width = Math.max(valueWidth, labelWidth) + 2 * pad;
  const height = pad + valueInk + 26 * scale + labelInk + pad;
  const draw = (x: number, bottom: number) => {
    const [left, top] = [-width / 2, -height / 2];
    ctx.save();
    ctx.translate(x + width / 2, bottom - height / 2);
    ctx.rotate(TILT);
    ctx.fillStyle = pen.ink;
    roundedPath(ctx, left, top, width, height, 16);
    ctx.fill();
    ctx.fillStyle = pen.other;
    ctx.textAlign = "left";
    setFont(pen, 800, size);
    ctx.fillText(value, left + pad, top + pad + valueInk);
    setFont(pen, 800, labelSize);
    ctx.fillText(label, left + pad, -top - pad);
    ctx.restore();
  };
  return { width, height, draw };
}

/** One line for each number, up to the right side. */
function smallFacts(
  pen: Pen,
  facts: PosterFact[],
  room: number,
  scale: number,
) {
  const { ctx } = pen;
  const [large, small] = [74 * scale, 50 * scale];
  const widths = facts.map(({ value, label }) => {
    setFont(pen, 800, large);
    const number = ctx.measureText(`${value} `).width;
    setFont(pen, 800, small);
    return number + ctx.measureText(label).width;
  });
  const shrink = Math.min(1, ...widths.map((width) => room / width));
  const step = 88 * scale * shrink;
  const draw = (right: number, bottom: number) => {
    ctx.fillStyle = pen.ink;
    ctx.textAlign = "right";
    [...facts].reverse().forEach(({ value, label }, i) => {
      const y = bottom - i * step;
      setFont(pen, 800, small * shrink);
      ctx.fillText(label, right, y);
      const written = ctx.measureText(label).width;
      setFont(pen, 800, large * shrink);
      ctx.fillText(value, right - written - ctx.measureText(" ").width, y);
    });
  };
  return { height: facts.length * step, draw };
}

function drawFacts(
  pen: Pen,
  [first, ...rest]: PosterFact[],
  bottom: number,
  width: number,
  {
    largest,
    atSide,
    scale,
  }: { largest: number; atSide: number; scale: number },
): number {
  if (!first) return bottom;
  const beside = rest.slice(0, atSide);
  const base = drawRows(pen, rest.slice(atSide), bottom, width, scale);
  const most = beside.length ? width * 0.56 : width;
  const large = largeFact(pen, first, most, largest, scale);
  const small = smallFacts(pen, beside, width - large.width - 40, scale);
  large.draw(SIDE, base);
  small.draw(SIDE + width, base - 10 * scale);
  return base - Math.max(large.height, small.height) - 40 * scale;
}

/** The large number over the others, up to the right side. */
function factColumn(
  pen: Pen,
  [first, ...rest]: PosterFact[],
  width: number,
  largest: number,
  scale: number,
) {
  const large = largeFact(pen, first!, width, largest, scale);
  const small = smallFacts(pen, rest, width, scale);
  const under = rest.length && small.height + 14 * scale;
  const draw = (right: number, bottom: number) => {
    large.draw(right - large.width, bottom - under);
    small.draw(right, bottom - 10 * scale);
  };
  return { height: large.height + under, draw };
}

function drawMoment(
  pen: Pen,
  { heading, text }: NonNullable<LivePoster["moment"]>,
  bottom: number,
  width: number,
  scale: number,
): number {
  const { ctx } = pen;
  const largest = px(44 * scale);
  const box = { width, height: 2 * leading(pen.letters, largest) };
  const sizes = [largest, px(30 * scale)] as const;
  const { size, lines } = fillBox(ctx, text, box, sizes, pen.letters);
  const step = leading(pen.letters, size);
  ctx.fillStyle = pen.ink;
  ctx.textAlign = "left";
  lines.forEach((line, i) =>
    ctx.fillText(line, SIDE, bottom - (lines.length - 1 - i) * step),
  );
  const top = bottom - lines.length * step;
  setFont(pen, 700, 32 * scale);
  ctx.fillText(trimToWidth(ctx, heading, width), SIDE, top);
  return top - 32 * scale - 34 * scale;
}

const BORDER = 12;
/** Many streamers show their face in a corner, so no more than this of a photo is left out. */
const LEFT_OUT = 0.12;

/** Puts the largest frame that fits a place in the middle of it. */
function drawPhoto(
  pen: Pen,
  photo: HTMLCanvasElement | null,
  place: { x: number; y: number; width: number; height: number },
) {
  const { ctx } = pen;
  const ratio = photo ? photo.width / photo.height : 16 / 9;
  const height = Math.min(
    place.height - 2 * BORDER,
    (place.width - 2 * BORDER) / ratio,
  );
  const width = Math.min(
    place.width - 2 * BORDER,
    (height * ratio) / (1 - LEFT_OUT),
  );
  const [x, y] = [-width / 2, -height / 2];
  ctx.save();
  ctx.translate(place.x, place.y);
  ctx.rotate(PHOTO_TILT);
  ctx.fillStyle = pen.ink;
  roundedPath(
    ctx,
    x - BORDER,
    y - BORDER,
    width + 2 * BORDER,
    height + 2 * BORDER,
    26,
  );
  ctx.fill();
  roundedPath(ctx, x, y, width, height, 16);
  ctx.clip();
  if (photo) {
    const scale = Math.max(width / photo.width, height / photo.height);
    const [w, h] = [photo.width * scale, photo.height * scale];
    ctx.drawImage(photo, -w / 2, -h / 2, w, h);
  }
  ctx.restore();
}

export function drawLivePoster(
  ctx: CanvasRenderingContext2D,
  poster: LivePoster,
  look: DrawnLook,
  shape: PosterShape,
): void {
  const { width: W, height: H } = POSTER_SIZE[shape];
  const layout = LAYOUT[shape];
  const { color, letters } = look;
  const [ink, other] = inksOn(color);
  const pen: Pen = { ctx, ink, other, letters };
  const { photo, platforms, facts, moment } = poster;
  const alone = photo === undefined ? 1 : 0;
  const { scale } = layout;
  const width = W - 2 * SIDE;
  const right = W - SIDE;
  const gap = 40 * scale;

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";

  let { top } = layout;
  if (look.name || platforms.length) {
    drawHeader(pen, look.name, platforms, top, right);
    top += HEAD + gap;
  }
  let bottom = drawFooter(pen, poster, H - layout.bottom, right);
  const largest = layout.number[alone];
  const beside = (!alone && facts.length && layout.column) || 0;
  bottom = beside
    ? drawRows(pen, facts.slice(IN_COLUMN), bottom, width, scale)
    : drawFacts(pen, facts, bottom, width, {
        largest,
        atSide: alone && layout.wide ? 0 : 3,
        scale,
      });
  if (moment) bottom = drawMoment(pen, moment, bottom, width, scale);

  const room = bottom - top;
  const columnAt = (part: number) =>
    factColumn(
      pen,
      facts.slice(0, IN_COLUMN),
      beside,
      largest * part,
      scale * part,
    );
  let column = beside ? columnAt(1) : null;
  const most = room - LEAST_TITLE * scale - gap;
  if (column && column.height > most) column = columnAt(most / column.height);
  const [shortest, tallest] = layout.photo;
  const least = Math.max(shortest, column?.height ?? 0);
  const { size, lines } = fillBox(
    ctx,
    poster.title,
    {
      width,
      height: alone ? room : Math.max(LEAST_TITLE * scale, room - least - gap),
    },
    [layout.title[alone], SMALLEST_TITLE],
    letters,
  );
  const step = leading(letters, size);
  // With nothing else on it, the picture is its title.
  if (alone && !facts.length && !moment)
    top += (room - lines.length * step) / 2;
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  const first = top + caps(ctx);
  lines.forEach((line, i) => {
    // Its ink lines up with the rest, wherever these letters start.
    const { actualBoundingBoxLeft: before } = ctx.measureText(line);
    ctx.fillText(line, SIDE + before, first + i * step);
  });
  if (photo === undefined) return;
  const from = first + (lines.length - 1) * step + size * 0.2 + gap;
  const y = (from + bottom) / 2;
  column?.draw(right, y + column.height / 2);
  const wide = width + (beside ? -beside - 20 : 32);
  drawPhoto(pen, photo, {
    x: SIDE - 16 + wide / 2,
    y,
    width: wide,
    height: Math.min(tallest, bottom - from),
  });
}
