/** What is behind the text of a box: plain CSS while that is enough, and drawings when it is not. */
import { decorate } from "./decor";
import { el, prefersStillness, setAll, svg } from "./dom";
import { ownPicture } from "./media";
import type { FullLook } from "./options";
import { sidesOf, type Painter, type Style } from "./paint";
import { dance } from "./person";
import { drawingOf, isDrawn, outlineOf } from "./shapes";

/** Sizes in pixels. */
type Redraw = (width: number, height: number, letter: number) => void;
const drawn = new WeakMap<Element, Redraw>();

/** Fires before the first paint too, so a box is never seen without its shape. */
const sizes =
  typeof ResizeObserver === "function"
    ? new ResizeObserver((entries) => {
        for (const { target, borderBoxSize } of entries) {
          const { inlineSize = 0, blockSize = 0 } = borderBoxSize[0] ?? {};
          if (!inlineSize) continue;
          const letter = parseFloat(getComputedStyle(target).fontSize);
          drawn.get(target)?.(inlineSize, blockSize, letter);
        }
      })
    : null;

/** Shapes whose line follows a path, so it can have two colours or move. */
export const hasPath = ({ shape }: FullLook): boolean =>
  shape !== "none" && shape !== "sketch";
export const isLively = ({ borderColor2, borderMotion }: FullLook): boolean =>
  borderColor2 !== "same" || borderMotion !== "none";

const RAINBOW = [
  "#ff5a5a",
  "#ffb323",
  "#f7f05b",
  "#3ccf8e",
  "#5aa7ff",
  "#bd73ff",
  "#ff5a5a",
];
let made = 0;

interface Lines {
  node: SVGSVGElement;
  draw(path: string, ...size: Parameters<Redraw>): void;
}

/** Strokes along the outline. A cut-out shape hides the outer half of each one. */
function lines(look: FullLook, cut: boolean): Lines {
  const { borderMotion: motion } = look;
  const id = `ov-${++made}`;
  const paths: SVGElement[] = [];
  const path = (name: string, more = {}) => {
    const one = svg("path", { class: name, ...more });
    paths.push(one);
    return one;
  };
  const parts: SVGElement[] = [];
  const areas: SVGElement[] = [];
  const mask = (name: string, ...drawing: SVGElement[]) => {
    const area = svg(
      "mask",
      { id: name, maskUnits: "userSpaceOnUse" },
      ...drawing,
    );
    areas.push(area);
    return area;
  };
  const double = look.borderStyle === "double" && motion !== "march";
  if (double) {
    const gap = path("ov-gap");
    gap.style.setProperty("--gap-size", cut ? ".667" : ".333");
    parts.push(
      mask(`${id}d`, path("ov-wide"), gap, ...(cut ? [path("ov-wide")] : [])),
    );
  }
  const laps = motion === "run" || motion === "chase";
  const colorful = motion === "rainbow";
  const gradient =
    colorful || (look.borderColor2 !== "same" && !laps)
      ? svg(
          "linearGradient",
          {
            id,
            gradientUnits: "userSpaceOnUse",
            ...(colorful && { spreadMethod: "repeat" }),
          },
          ...(colorful
            ? RAINBOW.map((color, i) =>
                svg("stop", {
                  offset: i / (RAINBOW.length - 1),
                  "stop-color": color,
                }),
              )
            : [svg("stop"), svg("stop", { offset: 1 })]),
        )
      : null;
  let slide: SVGElement | null = null;
  if (colorful && !prefersStillness()) {
    slide = svg("animateTransform", {
      attributeName: "gradientTransform",
      type: "translate",
      repeatCount: "indefinite",
      dur: `${(320 / look.loopSpeed).toFixed(2)}s`,
      from: "0 0",
    });
    gradient!.append(slide);
  }
  if (gradient) parts.push(gradient);
  const line = path("ov-line", {
    ...(gradient && { stroke: `url(#${id})` }),
    ...(motion === "draw" && { pathLength: 100 }),
    ...(double && { mask: `url(#${id}d)` }),
  });
  parts.push(line);
  if (laps) parts.push(path("ov-lap", { pathLength: 100 }));
  if (motion === "chase") parts.push(path("ov-lap", { pathLength: 100 }));

  if (cut && look.innerLine) {
    const within = svg("rect", { class: "ov-within", mask: `url(#${id}m)` });
    areas.push(within);
    parts.push(mask(`${id}m`, path("ov-keep"), path("ov-hide")), within);
  }

  const node = svg("svg", { class: "ov-rim", "aria-hidden": "true" }, ...parts);
  if (motion !== "none") node.dataset.run = motion;
  return {
    node,
    draw(d, w, h, letter) {
      for (const one of paths) one.setAttribute("d", d);
      // Half of a line that nothing cuts is outside the box.
      const room = letter * 2;
      const [width, height] = [w + room * 2, h + room * 2];
      for (const area of areas)
        setAll(area, { x: -room, y: -room, width, height });
      if (colorful) {
        const long = letter * 14;
        setAll(gradient!, { x2: long, y2: long * 0.25 });
        slide?.setAttribute("to", `${long} ${long * 0.25}`);
      } else if (gradient) setAll(gradient, { x2: w, y2: h });
      // A whole number of dashes closes the loop without a seam.
      if (motion === "march")
        line.setAttribute(
          "pathLength",
          String(5 * Math.max(4, Math.round((w + h) / (letter * 0.42)))),
        );
    },
  };
}

/** The gloss of a cut-out shape, where an inset shadow would follow the wrong outline. */
function shine(look: FullLook): Lines | null {
  if (look.gloss !== "bevel" && look.gloss !== "inner") return null;
  const paths = Array.from({ length: look.gloss === "bevel" ? 2 : 1 }, () =>
    svg("path"),
  );
  const node = svg(
    "svg",
    { class: "ov-gloss", "aria-hidden": "true" },
    ...paths,
  );
  node.dataset.gloss = `cut-${look.gloss}`;
  return {
    node,
    draw(d) {
      for (const one of paths) one.setAttribute("d", d);
    },
  };
}

const layer = (name: string, marks: Record<string, string> = {}) => {
  const node = el("i", name);
  Object.assign(node.dataset, marks);
  return node;
};

/** How many pieces each movement of the background is made of. */
const LIVE: Partial<Record<FullLook["fillMotion"], number>> = {
  sparkle: 3,
  rise: 2,
  fall: 2,
  bars: 3,
};

/** Everything between the background colour and the text. */
function layers(look: FullLook, cut: boolean): HTMLElement[] {
  const { backImage, backFit, texture, textureMove, fillMotion, gloss } = look;
  const flows = fillMotion === "flow";
  const live = (motion: string) => {
    const node = layer("ov-live", { live: motion });
    for (let i = 0; i < (LIVE[fillMotion] ?? 0); i++) node.append(el("i"));
    return node;
  };
  return [
    ...(flows ? [live("flow")] : []),
    ...(backImage && backFit !== "frame"
      ? [ownPicture(layer("ov-back", { fit: backFit }), backImage)]
      : []),
    ...(texture !== "none" && (textureMove !== "none" || flows || backImage)
      ? [layer("ov-grain", { moves: String(textureMove !== "none") })]
      : []),
    ...(fillMotion !== "none" && !flows ? [live(fillMotion)] : []),
    ...(gloss !== "none" && !(cut && (gloss === "bevel" || gloss === "inner"))
      ? [layer("ov-gloss", { gloss })]
      : []),
  ];
}

export interface Extras {
  /** A part of the box on a colour of its own, as wide as what is in it. */
  block?: { of: HTMLElement; side: "left" | "right" };
  /** Bar that shows how long the box still stays. */
  timer?: HTMLElement;
}

function sticker({
  sticker: text,
  stickerImage: file,
  stickerPlace,
  stickerMotion,
}: FullLook): HTMLElement[] {
  if (!text && !file) return [];
  const drawing = file
    ? ownPicture(el("i", "ov-own"), file)
    : el("i", "", text);
  dance([drawing], stickerMotion);
  const holder = el("i", "ov-sticker", drawing);
  holder.dataset.at = stickerPlace;
  return [holder];
}

/** Draws `box`'s background and what hangs on it, and keeps both the size of the box. */
export function backdrop(
  box: HTMLElement,
  { look, corner, line }: Painter,
  { vars, marks, decor }: Style,
  { block, timer }: Extras = {},
): HTMLElement[] {
  const { shape, backImage, backFit } = look;
  const back = el("i", "ov-bg");
  const redraws: Redraw[] = [];
  const cut = isDrawn(shape);
  const inside = shape === "line" ? [] : layers(look, cut);

  if (block) {
    const colored = layer("ov-block", { side: block.side });
    inside.push(colored);
    redraws.push(() => {
      const { offsetLeft: x, offsetWidth: w } = block.of;
      const far = block.side === "left" ? x + w : box.offsetWidth - x;
      colored.style.width = `calc(${far}px + var(--unit) * .4)`;
    });
  }
  if (timer) inside.push(timer);

  if (cut) {
    const { path, open, faces } = drawingOf(shape);
    const gloss = shine(look);
    const rim = lines(look, !open);
    const face = el("i", "ov-cut");
    // Its line goes over the edge, which nothing else may do.
    face.append(
      ...(open && inside.length ? [el("i", "ov-face", ...inside)] : inside),
    );
    face.append(...(gloss ? [gloss.node] : []), rim.node);
    if (faces && marks.lean === "right") face.style.transform = "scaleX(-1)";
    back.append(face);
    redraws.push((w, h, letter) => {
      const d = path(w, h, Math.min(corner * letter, h / 2, w / 2));
      gloss?.draw(d, w, h, letter);
      rim.draw(d, w, h, letter);
      // Holes in a shape are outlines of their own inside the first one.
      if (!open) face.style.clipPath = `path(evenodd, "${d}")`;
    });
  } else {
    if (look.innerLine && hasPath(look)) inside.push(el("i", "ov-inner"));
    if (inside.length) back.append(el("i", "ov-face", ...inside));
    if (line && isLively(look) && hasPath(look)) {
      const rim = lines(look, false);
      back.dataset.rim = "";
      back.append(rim.node);
      redraws.push((w, h, letter) => {
        const radii = ["--r1", "--r2", "--r3", "--r4"].map(
          (name) => parseFloat(vars[name]!) * letter,
        );
        const half = (line * letter) / 2;
        rim.draw(outlineOf(w, h, radii, sidesOf(look), half), w, h, letter);
      });
    }
  }
  if (backImage && backFit === "frame")
    back.append(ownPicture(layer("ov-back", { fit: backFit }), backImage));

  if (redraws.length) {
    drawn.set(box, (...size) => redraws.forEach((redraw) => redraw(...size)));
    sizes?.observe(box, { box: "border-box" });
  }
  const { behind, over } = decorate(look, decor);
  return [
    ...(shape === "stack" ? [el("i", "ov-sheets")] : []),
    ...behind,
    back,
    ...over,
    ...sticker(look),
  ];
}
