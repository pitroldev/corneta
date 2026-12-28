/** Where each overlay is on the picture of the stream, in stream pixels. */
import { areaOf, codeFor, pageOf, type Area } from "../overlay/code/options";
import { SURFACES, type Surface } from "../overlay/look";
import { placeOf, wornLook, type OverlaySettings } from "../overlay/settings";

export interface Box extends Area {
  x: number;
  y: number;
}
export type Boxes = Partial<Record<Surface, Box>>;

export const STREAM: Area = { width: 1920, height: 1080 };

/** Room for each one with something in it, a little more than what Corneta draws. */
const USUAL: Record<Surface, Area> = {
  chat: { width: 760, height: 460 },
  alerts: { width: 480, height: 160 },
  highlight: { width: 760, height: 140 },
  counter: { width: 460, height: 150 },
};

/** Where an overlay should be, for one drawn by a page of the streamer, which does not tell. */
export function guessBox(settings: OverlaySettings, surface: Surface): Box {
  const code = codeFor(settings.overlayCode, surface);
  const { width, height } =
    pageOf(code) === "streamlabs" ? areaOf(surface, code) : USUAL[surface];
  const { margin, nudgeX, nudgeY } = wornLook(settings, surface);
  const place = placeOf(settings, surface);
  const [right, down] = [STREAM.width - width, STREAM.height - height];
  const x = place.endsWith("left")
    ? margin
    : place.endsWith("right")
      ? right - margin
      : right / 2;
  const y = place.startsWith("top")
    ? margin
    : place.startsWith("bottom")
      ? down - margin
      : down / 2;
  return { x: x + nudgeX, y: y + nudgeY, width, height };
}

const CORNERS = [
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
] as const;
export type Corner = (typeof CORNERS)[number];

/** Room for a label over the picture, even when the window is small. */
const LABEL: Area = { width: 480, height: 190 };

/** The first corner where a label hides no overlay. */
export const freeCorner = (settings: OverlaySettings): Corner =>
  CORNERS.find((corner) => {
    const left = corner.endsWith("left") ? 0 : STREAM.width - LABEL.width;
    const top = corner.startsWith("top") ? 0 : STREAM.height - LABEL.height;
    return SURFACES.every((surface) => {
      const { x, y, width, height } = guessBox(settings, surface);
      return (
        x >= left + LABEL.width ||
        x + width <= left ||
        y >= top + LABEL.height ||
        y + height <= top
      );
    });
  }) ?? "top-left";

/** The corner farthest from an overlay. */
export function cornerAcross(
  settings: OverlaySettings,
  surface: Surface,
): Corner {
  const place = placeOf(settings, surface);
  return `${place.startsWith("top") ? "bottom" : "top"}-${place.endsWith("left") ? "right" : "left"}`;
}

/** Whether it starts at the top of the picture, where a label or a cut would hide it. */
export const isAtTop = (settings: OverlaySettings, surface: Surface): boolean =>
  placeOf(settings, surface).startsWith("top");

/** The part of a box that viewers see. */
export function onScreen({ x, y, width, height }: Box): Box {
  const inside = (at: number, room: number) =>
    Math.min(room, Math.max(0, Math.round(at)));
  const [left, top] = [inside(x, STREAM.width), inside(y, STREAM.height)];
  return {
    x: left,
    y: top,
    width: inside(x + width, STREAM.width) - left,
    height: inside(y + height, STREAM.height) - top,
  };
}

const areaIn = (box: Box | undefined) => (box ? box.width * box.height : 0);

/** The small ones come last, on top, so that a large one never takes their clicks. */
export const pickingOrder = (boxes: Boxes): Surface[] =>
  [...SURFACES].sort((a, b) => areaIn(boxes[b]) - areaIn(boxes[a]));

/** Room a name needs outside the frame it belongs to. */
const NAME = 64;

/** Which line of the frame has room for the name. */
export const nameSide = ({ y, height }: Box): "top" | "bottom" | "inside" =>
  y >= NAME ? "top" : y + height <= STREAM.height - NAME ? "bottom" : "inside";
