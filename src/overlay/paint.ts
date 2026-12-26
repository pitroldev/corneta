import { coat, gradient } from "./coat";
import {
  alpha,
  contrast,
  inkOn,
  luminance,
  mix,
  palette,
  pick,
  readable,
} from "./color";
import { decorColor, decorRoom } from "./decor";
import { fontStack } from "./fonts";
import type { Surface } from "./look";
import type { FullLook } from "./options";
import {
  drawingShadow,
  lift,
  textShadow,
  towards,
  type LetterColors,
  type Size,
} from "./shade";
import { drawingOf, isDrawn, ROUND, tail, type Edges } from "./shapes";
import { texture } from "./textures";

/** What comes with what is on screen, not with the look. */
export interface Colors {
  /** Replaces the look's main colour, as when each alert keeps its own. */
  accent?: string;
  platform?: string;
  person?: string;
  /** Decides which palette colour a name gets. */
  who?: string;
  /** The colour kept for this person's part in the channel. */
  role?: string;
  /** The side of the screen this one leans to, when it is not the same for all. */
  lean?: FullLook["align"];
}

/** CSS variables and `data-*` marks that the style sheets read. */
export interface Style {
  vars: Record<string, string>;
  marks: Record<string, string>;
  /** For the drawings, which cannot read a CSS variable. */
  decor?: string;
}

const NIGHT: Record<Surface, string> = {
  chat: "#0e0b06",
  alerts: "#0e0b06",
  highlight: "#1a130c",
  counter: "#14100a",
};
const PAPER = "#fff7e8";
/** Stands for the game behind a see-through background when choosing readable colours. */
const GAME = "#26221c";

/** Size of the main text in the box's own `em`: an alert's title is larger than its box's font. */
const TEXT_EM: Record<Surface, number> = {
  chat: 1,
  alerts: 1.375,
  highlight: 1,
  counter: 1,
};
/** Roomier surfaces keep their proportion when the chat's padding is shared with them. */
const ROOM: Record<Surface, readonly [number, number]> = {
  chat: [1, 1],
  alerts: [1.85, 2.65],
  highlight: [2, 3],
  counter: [1.4, 1.3],
};

/** How much of the letter's size one percent of the width is worth; the chat's is of the screen. */
const SPAN: Record<Surface, number | null> = {
  chat: null,
  alerts: 1.17,
  highlight: 0.85,
  counter: null,
};

const CASE: Record<FullLook["caps"], string> = {
  none: "none",
  upper: "uppercase",
  lower: "lowercase",
  title: "capitalize",
  small: "none",
};
const VARIANT = (caps: FullLook["caps"]) =>
  caps === "small" ? "small-caps" : "normal";

const SIDES: Record<FullLook["borderSide"], Edges> = {
  all: [1, 1, 1, 1],
  left: [0, 0, 0, 1],
  right: [0, 1, 0, 0],
  top: [1, 0, 0, 0],
  bottom: [0, 0, 1, 0],
  ends: [0, 1, 0, 1],
  edges: [1, 0, 1, 0],
};
export const sidesOf = ({ borderSide }: FullLook): Edges => SIDES[borderSide];

function sizeIn(surface: Surface): Size {
  const unit = TEXT_EM[surface] / 22;
  // `calc()` cannot add a bare zero to a length.
  return (px) => (px ? `${Number((px * unit).toFixed(4))}em` : "0px");
}

/** Rounder than any box, which leaves its ends as half circles. */
const FULL = 999;

/** Corner size in pixels next to a 22 px letter. */
function radiusOf(look: FullLook, surface: Surface): number {
  const { shape } = look;
  if (surface === "alerts" && look.alertLayout === "banner") return 0;
  if (surface === "counter" && look.counterLayout === "round") return FULL;
  if (shape === "band" || shape === "line") return 0;
  if (shape === "pill")
    // More lines than one would leave their first letters outside a full round end.
    return surface === "chat"
      ? (look.leading / 100) * 11 + look.padY + look.border
      : FULL;
  return look.radius;
}

export interface Painter {
  look: FullLook;
  surface: Surface;
  /** Letters and placement, once for the whole overlay. */
  root: Style;
  /** Size of the corners, in the box's own `em`. */
  corner: number;
  /** Width of the border, in the box's own `em`. */
  line: number;
  /** Colours and shape, for each message, alert or number. */
  box(colors?: Colors): Style;
}

export function createPainter(look: FullLook, surface: Surface): Painter {
  const em = sizeIn(surface);
  const own = (px: number) => (px * TEXT_EM[surface]) / 22;
  const cache = new Map<string, Style>();
  const radius = radiusOf(look, surface);
  return {
    look,
    surface,
    root: rootStyle(look, surface, em),
    corner: own(isDrawn(look.shape) ? Math.max(4, radius) : radius),
    line: own(lineOf(look)),
    box(colors = {}) {
      const key = [
        colors.accent,
        colors.platform,
        colors.person,
        colors.role,
        colors.lean,
        look.name === "palette" ? colors.who : "",
      ].join();
      let style = cache.get(key);
      if (!style) {
        // A busy chat brings a new colour with every name.
        if (cache.size > 200) cache.clear();
        style = boxStyle(asRole(look, colors.role), surface, colors, em);
        cache.set(key, style);
      }
      return style;
    },
  };
}

/** The look of somebody with a part in the channel, in the colour that part has. */
function asRole(look: FullLook, role: string | undefined): FullLook {
  if (!role) return look;
  const color = role as `#${string}`;
  const name: Partial<FullLook> = { name: color };
  const border: Partial<FullLook> = {
    borderColor: color,
    borderColor2: "same",
    border: Math.max(look.border, 2.5),
    borderSide: look.border ? look.borderSide : "all",
  };
  const glow: Partial<FullLook> = {
    lift: "glow",
    liftColor: color,
    liftSize: Math.max(look.liftSize, 9),
  };
  const change = {
    name,
    border,
    glow,
    fill: {
      fill: color,
      tone: 100,
      opacity: Math.max(look.opacity, 90),
      gradient: "none",
    } satisfies Partial<FullLook>,
    all: { ...name, ...border, ...glow },
  }[look.roleStyle];
  return { ...look, ...change };
}

const lineOf = ({ shape, border, borderStyle }: FullLook) => {
  if (shape === "none") return 0;
  // Two lines need room between them.
  return border && borderStyle === "double" ? Math.max(4, border) : border;
};

const percent = (value: number) => String(value / 100);

function rootStyle(look: FullLook, surface: Surface, em: Size): Style {
  const span = SPAN[surface];
  const nameCaps = look.nameCaps === "same" ? look.caps : look.nameCaps;
  return {
    vars: {
      "--font": fontStack(look.font),
      "--name-font": fontStack(look.nameFont || look.font),
      "--msg-font": fontStack(look.msgFont || look.font),
      "--number-font": fontStack(look.numberFont || look.font),
      "--weight": String(look.weight),
      "--name-weight": String(look.nameWeight),
      "--slant": look.italic ? "italic" : "normal",
      "--name-slant": look.nameItalic || look.italic ? "italic" : "normal",
      "--case": CASE[look.caps],
      "--name-case": CASE[nameCaps],
      "--variant": VARIANT(look.caps),
      "--name-variant": VARIANT(nameCaps),
      "--spacing": `${look.spacing / 100}em`,
      "--name-spacing": `${(look.nameSpacing || look.spacing) / 100}em`,
      "--word-spacing": `${look.wordSpacing / 100}em`,
      // A counter is a single line, whatever the chat it follows does with its own.
      "--leading": percent(surface === "counter" ? 120 : look.leading),
      "--name-size": `${look.nameSize / 100}em`,
      "--name-wide": percent(look.nameSize),
      // The same for every line, and never a percentage: a box as wide as its text cannot solve one.
      "--column": `min(${look.nameSize / 10}em, ${look.width * 0.42} * var(--vw, 1vw))`,
      "--badge-size": percent(look.badgeSize),
      "--emote-size": percent(look.emoteSize),
      "--avatar-size": percent(look.avatarSize),
      "--role-size": percent(look.roleSize),
      "--head-size": percent(look.headSize),
      "--msg-size": percent(look.msgSize),
      "--amount-size": percent(look.amountSize),
      "--decor-size": percent(look.decorSize),
      "--sticker-size": percent(look.stickerSize),
      "--sticker-turn": `${look.stickerTilt}deg`,
      "--before": JSON.stringify(look.before),
      "--after": JSON.stringify(look.after),
      "--margin": `${look.margin}px`,
      "--nudge-x": `${look.nudgeX}px`,
      "--nudge-y": `${look.nudgeY}px`,
      "--gap": em(look.gap),
      "--width": span
        ? `${Number((look.width * span).toFixed(2))}em`
        : `${look.width}%`,
      "--height": `${look.height}%`,
      "--fades": `${(look.height * (100 - look.edge)) / 100}%`,
      "--lines": String(look.lines),
      // An alert is only up for a moment, so it stops somewhere even when nobody asked.
      "--said-lines": String(look.lines || 3),
      "--icon-size": percent(look.iconSize),
      "--picture": String(look.pictureSize / 16),
      "--number-size": percent(look.numberSize),
      // Loops divide their time by this one and multiply their distance by the other.
      "--loop": String(Number((100 / look.loopSpeed).toFixed(3))),
      "--k": percent(look.strength),
      "--pace": String(Number((100 / look.speed).toFixed(3))),
      "--emoji":
        '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif',
      "--back-alpha": percent(look.backStrength),
      "--back-size": percent(look.backSize),
      "--gloss": percent(look.glossStrength),
    },
    marks: {
      align: look.align,
      flow: look.flow,
      shape: look.shape,
      stretch: String(look.stretch || look.shape === "band"),
      dim: String(look.dim),
      rgb: String(look.rgb),
      edge: String(look.edge > 0),
      divider: look.divider,
      badge: look.badgeShape,
      mention: look.mention,
      row: String(look.counterFlow === "row"),
    },
  };
}

function boxStyle(
  look: FullLook,
  surface: Surface,
  colors: Colors,
  em: Size,
): Style {
  const { shape } = look;
  const night = NIGHT[surface];
  const lean = colors.lean ?? look.align;
  const accent = colors.accent ?? look.accent;
  const person = colors.person ?? accent;
  const named = (token: string, ink = "#ffffff"): string =>
    ({
      accent,
      accent2: look.accent2,
      white: "#ffffff",
      black: "#0b0805",
      dark: night,
      light: PAPER,
      platform: colors.platform ?? accent,
      person,
      ink,
    })[token] ?? token;

  const hasFill = shape !== "none" && shape !== "line";
  /** The game is right behind the letters. */
  const bare = !hasFill || look.opacity < 40;
  const plain = look.fill === "dark" || look.fill === "light";
  const tint = (color: string) =>
    plain ? color : mix(color, night, look.tone / 100);
  const solid = tint(named(look.fill));
  const flows = look.fillMotion === "flow";
  const end =
    look.gradient === "none"
      ? flows
        ? tint(look.accent2)
        : solid
      : ({
          dark: mix("#000000", solid, 0.45),
          light: mix("#ffffff", solid, 0.4),
          clear: solid,
        }[look.gradient as string] ?? tint(named(look.gradient)));
  const middle = mix(end, solid, 0.4);
  /** What the text really sits on. */
  const ground = hasFill ? mix(middle, GAME, look.opacity / 100) : GAME;

  const ringed = look.outline >= 1;
  const ink =
    look.ink === "auto"
      ? inkOn(
          ringed && look.outlineColor !== "auto"
            ? named(look.outlineColor)
            : ground,
        )
      : named(look.ink);
  /** Around letters, the opposite of their own tone; the same one would only blur them. */
  const against = inkOn(ink) === "#ffffff" ? "#ffffff" : named("black");
  const outline =
    look.outlineColor === "auto" ? against : named(look.outlineColor);
  const lively2 = look.shadow === "split" || look.shadow === "double";
  const shadow =
    look.shadowColor === "auto"
      ? lively2
        ? accent
        : against
      : named(look.shadowColor);
  const around: LetterColors = {
    outline,
    shadow,
    second: shadow === look.accent2 ? accent : look.accent2,
    against,
  };
  /** An outline is what the eye sees around a letter, whatever is behind it. */
  const behind = (what: string) => (ringed ? outline : what);
  // On a colourful background a name in its own colour would fight with it.
  const strong = hasFill && !plain && luminance(ground) > 0.06;
  const outside = look.namePlace === "outside" && surface === "chat";
  const own =
    look.name === "auto"
      ? strong && !outside
        ? ink
        : person
      : look.name === "palette"
        ? pick(colors.who ?? "", palette(look.accent, look.accent2))
        : named(look.name, ink);
  const onName = ["tag", "pill", "slant", "ribbon", "marker"].includes(
    look.nameStyle,
  );
  const name =
    look.nameBoost && !onName && (own !== ink || outside)
      ? readable(own, behind(outside ? GAME : ground))
      : own;

  // On its own colour the accent would vanish, so numbers and labels fall back to the ink.
  const lively = strong && contrast(accent, ground) < 1.8 ? ink : accent;
  const number =
    look.numberColor === "auto" ? lively : named(look.numberColor, ink);
  /** The accent is what a sign has when nobody chose, so it has to be seen on any background. */
  const signed = look.iconColor === "accent" ? lively : named(look.iconColor);
  const amount = look.amount === "name" ? name : named(look.amount, ink);

  const flat = alpha(solid, look.opacity);
  const endAlpha = look.gradient === "clear" ? 0 : look.opacity;
  const far = alpha(end, endAlpha);
  const base = look.gradient === "none" ? flat : gradient(look, flat, far, em);
  const grain =
    look.textureColor !== "auto"
      ? named(look.textureColor)
      : luminance(ground) > 0.3
        ? "#000000"
        : "#ffffff";
  const pattern = texture(
    look.texture,
    grain,
    look.textureStrength,
    look.textureSize / 100,
  );
  const slides = look.textureMove !== "none";
  /** Something goes between the colour and the pattern, or the pattern moves over it. */
  const apart = slides || flows || !!look.backImage;
  const fill = [
    ...(apart ? [] : pattern.layers),
    flows ? "transparent" : base,
  ].join(", ");

  const width = lineOf(look);
  const line = named(look.borderColor, ink);
  const line2 =
    look.borderColor2 === "same" ? line : named(look.borderColor2, ink);
  const drawn = isDrawn(shape) ? drawingOf(shape) : null;
  const raised = lift(look, named(look.liftColor), em);
  const radius = radiusOf(look, surface);
  const turned = lean === "right";
  /** Kept free by the border or by the shape itself, in CSS order. */
  const edges = drawn
    ? drawn.room.map((corners) => corners * Math.max(4, radius) + width)
    : SIDES[look.borderSide].map((side) => side * width);
  if (drawn && "faces" in drawn && drawn.faces && turned)
    [edges[1], edges[3]] = [edges[3]!, edges[1]!];
  const [top, right, bottom, left] = edges.map(em);
  const round = [...ROUND[look.corners]];
  if (look.corners === "bubble" && turned)
    [round[2], round[3]] = [round[3]!, round[2]!];
  const [r1, r2, r3, r4] = round.map((on) => em(on * radius));
  const roomX =
    shape === "skew"
      ? Math.abs(look.slant) * 0.42
      : shape === "pill"
        ? surface === "chat"
          ? 3
          : 14
        : 0;
  const bar = shape === "window" ? accent : name;
  const tailSide = look.tailSide === "auto" ? lean : look.tailSide;
  const hang = balloonEnd(look, tailSide);
  const [over, under, beside] = decorRoom(look);
  const painted = coat(look.namePaint, name, look.accent2);
  const nameShadow = drawingShadow(look, around, em);
  /** A painted letter keeps an edge, or gold would fade into a light box. */
  const edged = (filter: string) =>
    [
      ...(luminance(ground) > 0.2
        ? [
            "drop-shadow(0 0 .03em #000000aa)",
            "drop-shadow(0 0 .03em #000000aa)",
          ]
        : []),
      ...(filter === "none" ? [] : [filter]),
    ].join(" ") || "none";
  const said = coat(look.inkPaint, ink, accent);
  const counted = coat(look.numberPaint, number, look.accent2);
  /** The block behind an alert's icon, or behind a counter's number. */
  const frame =
    surface === "counter"
      ? named(look.numberColor === "auto" ? "accent" : look.numberColor, ink)
      : named(look.iconColor, ink);

  return {
    vars: {
      "--fill": hasFill ? fill : "none",
      "--ink": ink,
      "--name": name,
      "--name-ink": inkOn(name),
      "--name2": look.accent2,
      "--accent": lively === ink ? ink : readable(lively, ground, 3),
      "--number": number === ink ? ink : readable(number, behind(ground), 3),
      // Without a colour of its own the amount shows the paint of the sentence around it.
      "--amount": said && look.amount === "ink" ? "transparent" : amount,
      "--halo": alpha(accent, 55),
      "--glow": alpha(accent, 70),
      "--plat": readable(colors.platform ?? accent, ground, 2.2),
      "--line": line,
      "--line2": line2,
      "--line-style": look.borderStyle,
      "--lt": top!,
      "--lr": right!,
      "--lb": bottom!,
      "--ll": left!,
      "--radius": em(radius),
      "--r1": r1!,
      "--r2": r2!,
      "--r3": r3!,
      "--r4": r4!,
      "--unit": em(22),
      "--over": em(over * 22),
      "--under": em(under * 22),
      "--beside": em(beside * 22),
      "--skew": `${-look.slant}deg`,
      "--lift": raised.box,
      "--drop": raised.drop,
      ...(raised.drop !== "none" &&
        (drawn || shape === "balloon") && { "--shade": raised.drop }),
      "--px": em(look.padX * ROOM[surface][0] + roomX),
      "--py": em(look.padY * ROOM[surface][1]),
      "--text-shadow": textShadow(look, bare, around, em),
      ...(bare && { "--icon-shadow": nameShadow }),
      // A see-through letter shows its own outline inside.
      ...((bare || look.outline) && { "--quiet": "1" }),
      ...(outside && {
        "--name-shadow": textShadow(
          look,
          true,
          { ...around, against: named("black"), shadow: named("black") },
          em,
        ),
      }),
      ...(painted && {
        "--coat": painted,
        "--coat-shadow": edged(nameShadow),
      }),
      ...(said && { "--ink-coat": said, "--ink-shadow": edged(nameShadow) }),
      ...(counted && {
        "--number-coat": counted,
        "--number-shadow": edged(nameShadow),
      }),
      "--tilt": `${look.tilt}deg`,
      "--bar": bar,
      "--bar-ink": inkOn(bar),
      ...(surface === "counter" && {
        "--sign": signed === ink ? ink : readable(signed, behind(ground), 2.2),
      }),
      "--frame": frame,
      "--frame-ink": inkOn(frame),
      "--timer": named(look.timerColor, ink),
      "--soft": alpha(ink, 14),
      "--softer": alpha(ink, 8),
      "--rule": alpha(ink, 32),
      "--gleam": mix("#ffffff", accent, 0.42),
      "--gleam2": mix("#ffffff", look.accent2, 0.3),
      ...(shape === "stack" && { "--sheet": mix("#000000", solid, 0.22) }),
      "--stroke": em(width * (drawn && !drawn.open ? 2 : 1)),
      "--dash": {
        solid: "none",
        double: "none",
        dashed: `${em(width * 3)} ${em(width * 2)}`,
        dotted: `0 ${em(width * 2)}`,
      }[look.borderStyle],
      ...(look.innerLine && {
        "--inner": em(look.innerLine),
        "--inner-gap": em(width + look.innerLine * 0.6 + 2.5),
        "--inner-line": named(look.innerColor, ink),
      }),
      ...(apart &&
        pattern.layers.length && {
          "--grain": pattern.layers.join(", "),
          ...(slides && slide(look, pattern.tile)),
        }),
      ...(flows && {
        "--flow": `linear-gradient(90deg, ${flat}, ${far}, ${flat})`,
      }),
      ...(shape === "balloon" && {
        // Under a border the tail has to hide the piece of line it grows from.
        "--tail": tail(
          look.tail,
          alpha(
            mix(end, solid, hang),
            look.opacity + (endAlpha - look.opacity) * hang,
          ),
          line,
          (width / 22) * 40,
        ),
      }),
    },
    marks: {
      shape: drawn ? "drawn" : shape,
      line: look.borderStyle === "dotted" ? "round" : "",
      place: look.namePlace,
      bare: String(bare),
      lean,
      ...(shape === "balloon" && { tail: look.tail, hang: tailSide }),
    },
    ...(look.decor !== "none" && {
      decor:
        look.decorColor === "auto"
          ? decorColor(
              look.decor,
              isPart(look) ? skin(look, solid, line) : accent,
            )
          : named(look.decorColor, ink),
    }),
  };
}

/** Ears are part of the box, so they are made of the same thing. */
const isPart = ({ decor }: FullLook) =>
  decor === "cat" || decor === "bunny" || decor === "bear";
const skin = ({ border }: FullLook, solid: string, line: string) =>
  border ? line : mix("#ffffff", solid, 0.12);

/** How far and how fast a pattern slides before it is back where it started. */
function slide(
  { textureMove, loopSpeed }: FullLook,
  [w, h]: readonly [number, number],
): Record<string, string> {
  const [dx, dy] = {
    none: [0, 0],
    left: [-1, 0],
    right: [1, 0],
    up: [0, -1],
    down: [0, 1],
    diagonal: [1, 1],
  }[textureMove] as [number, number];
  const long = Math.hypot(dx * w, dy * h);
  return {
    "--grain-w": `${w}em`,
    "--grain-h": `${h}em`,
    "--grain-x": `${Number((dx * w).toFixed(3))}em`,
    "--grain-y": `${Number((dy * h).toFixed(3))}em`,
    "--grain-time": `${Number(((long / 0.45) * (100 / loopSpeed)).toFixed(2))}s`,
  };
}

/** How far along the gradient the balloon's tail sits, from 0 to 1. */
function balloonEnd(
  { gradient: kind, gradientShape, angle, tail: where }: FullLook,
  side: FullLook["align"],
): number {
  if (kind === "none") return 0;
  if (gradientShape === "round") return 1;
  const [dx, dy] = towards(angle, 1);
  const x = { left: -0.8, center: 0, right: 0.8 }[side];
  const y = { down: 1, thought: 1, up: -1, side: 0.5 }[where];
  return Math.min(
    1,
    Math.max(
      0,
      0.5 + (0.5 * (x * dx + y * dy)) / (Math.abs(dx) + Math.abs(dy)),
    ),
  );
}

export function applyStyle(
  el: HTMLElement,
  { vars, marks }: Omit<Style, "decor">,
): void {
  for (const [name, value] of Object.entries(vars))
    el.style.setProperty(name, value);
  Object.assign(el.dataset, marks);
}
