/** Everything the streamer can change on an overlay, with the values each option accepts. */

export type Hex = `#${string}`;
interface ColorSpec {
  kind: "color";
  base: Hex;
}
/** A named colour of the look, or a colour of its own. */
interface PaintSpec<T extends string> {
  kind: "paint";
  base: T;
  values: readonly T[];
}
interface ChoiceSpec<T extends string> {
  kind: "choice";
  base: T;
  values: readonly T[];
  /** Options with the same list share its texts under this name. */
  names?: string;
}
type Unit = "%" | "px" | "deg" | "s" | "count" | "weight";
interface RangeSpec {
  kind: "range";
  base: number;
  min: number;
  max: number;
  step: number;
  unit: Unit;
}
interface FlagSpec {
  kind: "flag";
  base: boolean;
}
interface TextSpec {
  kind: "text";
  base: string;
  max: number;
}
interface FontSpec {
  kind: "font";
  base: string;
}
/** A picture the streamer brought, by the name of Corneta's copy. */
interface MediaSpec {
  kind: "media";
  base: string;
}
export type Spec =
  | ColorSpec
  | PaintSpec<string>
  | ChoiceSpec<string>
  | RangeSpec
  | FlagSpec
  | TextSpec
  | FontSpec
  | MediaSpec;

const color = (base: Hex): ColorSpec => ({ kind: "color", base });
const paint = <const T extends string>(
  base: T,
  ...others: T[]
): PaintSpec<T> => ({ kind: "paint", base, values: [base, ...others] });
const choice = <const T extends string>(
  base: T,
  ...others: T[]
): ChoiceSpec<T> => ({ kind: "choice", base, values: [base, ...others] });
const range = (
  base: number,
  min: number,
  max: number,
  step = 1,
  unit: Unit = "%",
): RangeSpec => ({ kind: "range", base, min, max, step, unit });
const flag = (base = false): FlagSpec => ({ kind: "flag", base });
const text = (base: string, max: number): TextSpec => ({
  kind: "text",
  base,
  max,
});
const typeface = (): FontSpec => ({ kind: "font", base: "" });
const picture = (): MediaSpec => ({ kind: "media", base: "" });

/** Movements that never stop, for whatever is small enough to dance. */
const move = () => ({
  ...choice(
    "none",
    "bounce",
    "jump",
    "float",
    "pulse",
    "heart",
    "jelly",
    "shake",
    "ring",
    "wobble",
    "swing",
    "dance",
    "spin",
    "flip",
    "orbit",
  ),
  names: "move",
});
/** Letters filled with something other than one colour. */
const finish = () => ({
  ...choice(
    "plain",
    "fade",
    "gold",
    "silver",
    "fire",
    "ice",
    "candy",
    "rainbow",
    "chrome",
  ),
  names: "finish",
});
/** One of eight directions, clockwise from the top. */
const direction = (base: number) => range(base, 0, 315, 45, "deg");
/** A colour that only counts once somebody chooses it. */
const maybe = () =>
  paint("same", "accent", "accent2", "white", "black", "platform", "person");

/**
 * Sizes in pixels are next to a 22 px letter and grow with it; `margin` and the nudges are pixels of
 * the stream, and percentages are of what the name says.
 */
export const OPTIONS = {
  accent: color("#ffb323"),
  accent2: color("#ff5a36"),

  fill: paint("dark", "light", "accent", "accent2", "platform", "person"),
  tone: range(100, 5, 100, 5),
  opacity: range(72, 0, 100),
  gradient: paint(
    "none",
    "accent2",
    "accent",
    "dark",
    "light",
    "clear",
    "platform",
    "person",
  ),
  gradientShape: choice("line", "round", "turn", "split", "bands"),
  angle: direction(90),
  gradientAt: range(50, 10, 90, 5),
  texture: choice(
    "none",
    "dots",
    "halftone",
    "stripes",
    "lines",
    "grid",
    "checks",
    "plaid",
    "zigzag",
    "waves",
    "pavement",
    "scales",
    "bricks",
    "hexes",
    "triangles",
    "diamonds",
    "tiles",
    "plus",
    "confetti",
    "stars",
    "hearts",
    "paws",
    "flowers",
    "leaves",
    "drops",
    "bubbles",
    "moons",
    "bolts",
    "notes",
    "skulls",
    "pads",
    "circuit",
    "camo",
    "wood",
    "noise",
  ),
  textureStrength: range(20, 5, 100, 5),
  textureColor: paint("auto", "white", "black", "accent", "accent2"),
  textureSize: range(100, 40, 400, 10),
  textureMove: choice("none", "left", "right", "up", "down", "diagonal"),
  gloss: choice(
    "none",
    "glass",
    "candy",
    "bevel",
    "inner",
    "vignette",
    "corners",
  ),
  glossStrength: range(50, 10, 100, 5),
  fillMotion: choice(
    "none",
    "flow",
    "shine",
    "pulse",
    "scan",
    "sparkle",
    "rise",
    "fall",
    "bars",
  ),
  backImage: picture(),
  backFit: choice("cover", "tile", "stretch", "frame", "corner"),
  backStrength: range(100, 10, 100, 5),
  backSize: range(100, 20, 400, 10),

  font: typeface(),
  weight: range(600, 100, 900, 100, "weight"),
  italic: flag(),
  caps: choice("none", "upper", "lower", "title", "small"),
  spacing: range(0, -5, 30),
  wordSpacing: range(0, -10, 100, 5),
  leading: range(135, 90, 200, 5),
  lines: range(0, 0, 8, 1, "count"),
  ink: paint("auto", "white", "black", "accent", "accent2"),
  inkPaint: finish(),
  outline: range(0, 0, 8, 0.5, "px"),
  outlineColor: paint("auto", "black", "white", "accent", "accent2", "person"),
  shadow: choice("soft", "none", "hard", "deep", "split", "double", "glow"),
  shadowSize: range(3, 1, 20, 1, "px"),
  shadowAngle: direction(180),
  shadowColor: paint("auto", "black", "white", "accent", "accent2", "person"),

  name: paint(
    "auto",
    "person",
    "accent",
    "accent2",
    "platform",
    "palette",
    "ink",
  ),
  nameBoost: flag(true),
  namePaint: finish(),
  nameFont: typeface(),
  nameWeight: range(800, 100, 900, 100, "weight"),
  nameItalic: flag(),
  nameCaps: choice("same", "none", "upper", "lower", "title", "small"),
  nameSize: range(100, 60, 200, 5),
  nameSpacing: range(0, -5, 40),
  namePlace: choice("inline", "above", "below", "column", "outside", "none"),
  nameStyle: choice(
    "plain",
    "tag",
    "pill",
    "slant",
    "ribbon",
    "marker",
    "outline",
    "underline",
    "wavy",
    "glow",
  ),
  nameMax: range(0, 0, 30, 1, "count"),
  before: text("", 4),
  after: text(":", 4),
  nameMotion: choice(
    "none",
    "wave",
    "bounce",
    "pulse",
    "grow",
    "shake",
    "swing",
    "spin",
    "shine",
    "rainbow",
    "flow",
    "glow",
    "flicker",
    "glitch",
  ),
  nameMotionWho: choice("all", "special"),

  shape: choice(
    "box",
    "none",
    "pill",
    "balloon",
    "band",
    "fade",
    "skew",
    "shard",
    "cut",
    "octagon",
    "notch",
    "pixel",
    "cloud",
    "stamp",
    "torn",
    "receipt",
    "ticket",
    "label",
    "ribbon",
    "points",
    "arrow",
    "burst",
    "splat",
    "wave",
    "drip",
    "brush",
    "film",
    "plank",
    "bone",
    "scroll",
    "tab",
    "stack",
    "sketch",
    "brackets",
    "line",
    "card",
    "window",
    "panel",
  ),
  corners: choice(
    "all",
    "top",
    "bottom",
    "left",
    "right",
    "leaf",
    "petal",
    "bubble",
  ),
  radius: range(12, 0, 60, 1, "px"),
  slant: range(12, -30, 30, 2, "deg"),
  tail: choice("down", "up", "side", "thought"),
  tailSide: choice("auto", "left", "center", "right"),
  border: range(0, 0, 14, 0.5, "px"),
  borderColor: paint(
    "accent",
    "accent2",
    "white",
    "black",
    "ink",
    "platform",
    "person",
  ),
  borderColor2: maybe(),
  borderStyle: choice("solid", "dashed", "dotted", "double"),
  borderSide: choice("all", "left", "right", "top", "bottom", "ends", "edges"),
  borderMotion: choice(
    "none",
    "run",
    "chase",
    "march",
    "pulse",
    "rainbow",
    "draw",
  ),
  innerLine: range(0, 0, 6, 0.5, "px"),
  innerColor: paint("accent", "accent2", "white", "black", "ink", "platform"),
  lift: choice("none", "soft", "hard", "deep", "glow"),
  liftSize: range(6, 1, 30, 1, "px"),
  liftAngle: direction(180),
  liftColor: paint("black", "white", "accent", "accent2", "platform", "person"),
  rgb: flag(),
  padX: range(12, 0, 60, 1, "px"),
  padY: range(6, 0, 40, 1, "px"),
  tilt: range(0, -12, 12, 0.5, "deg"),
  tiltSwing: flag(),

  decor: choice(
    "none",
    "crown",
    "halo",
    "cat",
    "bunny",
    "bear",
    "horns",
    "bow",
    "party",
    "santa",
    "phones",
    "antenna",
    "wings",
    "flowers",
    "sparkles",
    "tape",
    "pin",
    "clip",
    "screws",
    "cobweb",
    "snow",
    "icicles",
    "lights",
    "bunting",
    "grass",
    "flames",
    "slime",
  ),
  decorColor: paint(
    "auto",
    "accent",
    "accent2",
    "white",
    "black",
    "platform",
    "person",
  ),
  decorSize: range(100, 50, 250, 10),
  decorSide: choice("auto", "left", "center", "right"),
  decorAlive: flag(),
  sticker: text("", 4),
  stickerImage: picture(),
  stickerPlace: choice(
    "top-right",
    "top",
    "top-left",
    "left",
    "bottom-left",
    "bottom",
    "bottom-right",
    "right",
  ),
  stickerSize: range(100, 40, 400, 10),
  stickerTilt: range(0, -45, 45, 5, "deg"),
  stickerMotion: move(),

  align: choice("left", "center", "right"),
  sides: flag(),
  width: range(100, 10, 100),
  height: range(100, 10, 100, 5),
  stretch: flag(),
  margin: range(20, 0, 300, 4, "px"),
  nudgeX: range(0, -960, 960, 4, "px"),
  nudgeY: range(0, -540, 540, 4, "px"),
  gap: range(6, 0, 60, 1, "px"),
  flow: choice("up", "down", "row"),
  dim: flag(),
  edge: range(0, 0, 60, 5),
  smooth: flag(),

  mark: choice("dot", "icon", "word", "bar"),
  avatar: flag(),
  avatarArt: choice("letter", "animal", "face", "food", "nature", "thing"),
  avatarPlace: choice("inline", "side", "outside"),
  avatarShape: choice("circle", "rounded", "square", "hexagon", "star", "none"),
  avatarSize: range(100, 60, 300, 10),
  time: flag(),
  timeStyle: choice("clock", "seconds", "brackets"),
  badgeSize: range(100, 60, 200, 10),
  badgeShape: choice("rounded", "pill", "square", "slant", "plain"),
  badgePlace: choice("before", "after"),
  emoteSize: range(100, 60, 400, 10),
  emoteMotion: move(),
  bigEmotes: flag(),
  gifs: flag(true),
  replies: flag(true),
  marks: flag(true),
  mention: choice("bold", "color", "tag"),
  links: choice("show", "site", "hide"),
  divider: choice("none", "solid", "dashed", "dotted", "fade"),

  roleStyle: choice("name", "fill", "border", "glow", "all"),
  roleSize: range(100, 80, 200, 5),
  roleMotion: move(),
  hostColor: maybe(),
  hostSign: text("", 4),
  modColor: maybe(),
  modSign: text("", 4),
  vipColor: maybe(),
  vipSign: text("", 4),
  subColor: maybe(),
  subSign: text("", 4),
  newColor: maybe(),
  newSign: text("", 4),

  size: range(100, 50, 250, 5),
  alertLayout: choice(
    "side",
    "right",
    "both",
    "top",
    "pop",
    "split",
    "poster",
    "banner",
    "tag",
    "text",
  ),
  alertColor: choice("channel", "kind"),
  headSize: range(100, 60, 200, 5),
  msgFont: typeface(),
  msgSize: range(100, 60, 200, 5),
  msgStyle: choice("plain", "quote", "bubble", "line"),
  iconSize: range(100, 0, 300, 10),
  iconFrame: choice(
    "none",
    "circle",
    "ring",
    "square",
    "diamond",
    "hexagon",
    "shield",
    "burst",
  ),
  iconColor: paint("accent", "accent2", "white", "black", "ink", "platform"),
  iconMotion: move(),
  pictureSize: range(120, 40, 600, 10, "px"),
  pictureShape: choice("plain", "rounded", "circle", "hexagon", "star"),
  alertPlatform: flag(true),
  amount: paint("ink", "accent", "accent2", "name"),
  amountSize: range(100, 60, 300, 10),
  timer: choice("none", "bottom", "top", "full"),
  timerColor: paint("accent", "accent2", "white", "black", "ink"),
  pause: range(0, 0, 15, 0.5, "s"),

  highlightLayout: choice("side", "right", "top", "quote", "tab"),

  counterLayout: choice(
    "row",
    "first",
    "stack",
    "over",
    "tag",
    "split",
    "round",
    "board",
    "plain",
  ),
  counterFlow: choice("column", "row"),
  counterIcon: flag(true),
  numberFont: typeface(),
  numberSize: range(100, 50, 200, 10),
  numberColor: paint("auto", "accent", "accent2", "ink"),
  numberPaint: finish(),
  numberMotion: choice(
    "bump",
    "none",
    "roll",
    "drop",
    "flip",
    "spin",
    "zoom",
    "shake",
    "flash",
    "glitch",
  ),
  numberBefore: text("", 4),
  numberAfter: text("", 4),
  digits: range(1, 1, 5, 1, "count"),

  enter: choice(
    "rise",
    "none",
    "fade",
    "drop",
    "left",
    "right",
    "side",
    "zoom",
    "slam",
    "pop",
    "bounce",
    "jelly",
    "stretch",
    "unfold",
    "curtain",
    "iris",
    "wipe",
    "tv",
    "flip",
    "door",
    "swing",
    "hang",
    "roll",
    "spin",
    "dash",
    "rocket",
    "boomerang",
    "float",
    "steps",
    "blur",
    "flicker",
    "glitch",
  ),
  leave: choice(
    "fade",
    "none",
    "back",
    "left",
    "right",
    "side",
    "rise",
    "fall",
    "shrink",
    "zoom",
    "pop",
    "fold",
    "close",
    "iris",
    "tv",
    "flip",
    "door",
    "roll",
    "spin",
    "dash",
    "tip",
    "blur",
    "glitch",
  ),
  speed: range(100, 25, 300, 25),
  leaveSpeed: range(100, 25, 300, 25),
  strength: range(100, 25, 300, 25),
  textIn: choice(
    "none",
    "type",
    "words",
    "rise",
    "drop",
    "pop",
    "slide",
    "wave",
    "spin",
    "blur",
    "flicker",
    "decode",
  ),
  textSpeed: range(100, 25, 300, 25),
  idle: choice(
    "none",
    "float",
    "drift",
    "breathe",
    "heart",
    "sway",
    "rock",
    "hop",
    "jelly",
    "shake",
    "ring",
    "blink",
  ),
  loopSpeed: range(100, 25, 300, 25),

  party: choice(
    "none",
    "confetti",
    "ribbons",
    "sparks",
    "fireworks",
    "shock",
    "stars",
    "bolts",
    "coins",
    "money",
    "hearts",
    "balloons",
    "bubbles",
    "notes",
    "emoji",
    "rain",
    "snow",
    "petals",
    "leaves",
    "bats",
  ),
  partyFrom: choice("auto", "box", "sides", "bottom", "top"),
  partyColors: choice("auto", "look", "rainbow", "gold", "white"),
  partyAmount: range(100, 25, 300, 25),
  partySize: range(100, 50, 300, 10),
  partyLong: range(100, 50, 300, 25),
} satisfies Record<string, Spec>;

export type LookKey = keyof typeof OPTIONS;

type ValueOf<S> = S extends { kind: "color" }
  ? string
  : S extends { kind: "paint"; values: readonly (infer T)[] }
    ? T | Hex
    : S extends { kind: "choice"; values: readonly (infer T)[] }
      ? T
      : S extends { kind: "range" }
        ? number
        : S extends { kind: "flag" }
          ? boolean
          : string;

/** Every option with a value. */
export type FullLook = {
  [K in LookKey]: ValueOf<(typeof OPTIONS)[K]>;
};
/** Only what the streamer changed; the rest stays as Corneta draws it. */
export type Look = Partial<FullLook>;

export const LOOK_KEYS = Object.keys(OPTIONS) as LookKey[];

/** Where the texts of an option's values are. */
export function namesOf(key: LookKey): string {
  const spec: Spec = OPTIONS[key];
  return (spec.kind === "choice" && spec.names) || key;
}
