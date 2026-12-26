/** Which options change anything on an overlay, so the editor never offers one that does nothing. */
import { hasPath } from "./backdrop";
import { canColorDecor, canLiveDecor, canMoveDecor } from "./decor";
import { fontById } from "./fonts";
import type { Surface } from "./look";
import type { FullLook, LookKey } from "./options";
import { hasColors, isFlight } from "./party";
import { drawingOf, isDrawn } from "./shapes";

const CHAT: readonly Surface[] = ["chat"];
const ALERTS: readonly Surface[] = ["alerts"];
const COUNTER: readonly Surface[] = ["counter"];
const PEOPLE: readonly Surface[] = ["chat", "highlight"];
const NAMES: readonly Surface[] = ["chat", "alerts", "highlight"];
const SINGLE: readonly Surface[] = ["alerts", "highlight", "counter"];

/** Anything not listed here is used by every overlay. */
const USED_BY: Partial<Record<LookKey, readonly Surface[]>> = {
  wordSpacing: NAMES,
  leading: NAMES,
  lines: NAMES,
  inkPaint: NAMES,

  name: NAMES,
  nameBoost: NAMES,
  namePaint: NAMES,
  namePlace: CHAT,
  nameStyle: NAMES,
  nameMax: NAMES,
  before: PEOPLE,
  after: PEOPLE,
  nameMotion: NAMES,
  nameMotionWho: PEOPLE,

  tiltSwing: CHAT,
  align: CHAT,
  sides: CHAT,
  width: NAMES,
  height: CHAT,
  stretch: CHAT,
  gap: ["chat", "counter"],
  flow: CHAT,
  dim: CHAT,
  edge: CHAT,
  smooth: CHAT,

  mark: CHAT,
  avatar: PEOPLE,
  avatarArt: PEOPLE,
  avatarPlace: PEOPLE,
  avatarShape: PEOPLE,
  avatarSize: PEOPLE,
  time: CHAT,
  timeStyle: CHAT,
  badgeSize: PEOPLE,
  badgeShape: PEOPLE,
  badgePlace: PEOPLE,
  emoteSize: NAMES,
  emoteMotion: NAMES,
  bigEmotes: CHAT,
  gifs: CHAT,
  replies: CHAT,
  marks: CHAT,
  mention: PEOPLE,
  links: CHAT,
  divider: CHAT,

  roleStyle: PEOPLE,
  roleSize: CHAT,
  roleMotion: PEOPLE,
  hostColor: PEOPLE,
  hostSign: PEOPLE,
  modColor: PEOPLE,
  modSign: PEOPLE,
  vipColor: PEOPLE,
  vipSign: PEOPLE,
  subColor: PEOPLE,
  subSign: PEOPLE,
  newColor: PEOPLE,
  newSign: PEOPLE,

  size: SINGLE,
  alertLayout: ALERTS,
  alertColor: ALERTS,
  headSize: ALERTS,
  msgFont: ALERTS,
  msgSize: ["alerts", "highlight"],
  msgStyle: ALERTS,
  iconSize: SINGLE,
  iconFrame: ALERTS,
  iconColor: ["alerts", "counter"],
  iconMotion: SINGLE,
  pictureSize: ALERTS,
  pictureShape: ALERTS,
  alertPlatform: ALERTS,
  amount: ALERTS,
  amountSize: ALERTS,
  timer: ALERTS,
  timerColor: ALERTS,
  pause: ALERTS,

  highlightLayout: ["highlight"],

  counterLayout: COUNTER,
  counterFlow: COUNTER,
  counterIcon: COUNTER,
  numberFont: COUNTER,
  numberSize: COUNTER,
  numberColor: COUNTER,
  numberPaint: COUNTER,
  numberMotion: COUNTER,
  numberBefore: COUNTER,
  numberAfter: COUNTER,
  digits: COUNTER,

  textIn: NAMES,
  textSpeed: NAMES,

  party: SINGLE,
  partyFrom: SINGLE,
  partyColors: SINGLE,
  partyAmount: SINGLE,
  partySize: SINGLE,
  partyLong: SINGLE,
};

type Needs = (look: FullLook, surface: Surface) => boolean;

const not =
  <K extends LookKey>(key: K, ...values: FullLook[K][]): Needs =>
  (look) =>
    !values.includes(look[key]);
const all =
  (...needs: Needs[]): Needs =>
  (look, surface) =>
    needs.every((met) => met(look, surface));
const any =
  (...needs: Needs[]): Needs =>
  (look, surface) =>
    needs.some((met) => met(look, surface));
/** Letters filled with a paint that has no use for their colour. */
const coated =
  (key: "inkPaint" | "namePaint" | "numberPaint"): Needs =>
  (look) =>
    look[key] !== "plain" && look[key] !== "fade";

const boxed = not("shape", "none");
const filled = not("shape", "none", "line");
/** Only the chat can hide who is talking. */
const named: Needs = ({ namePlace }, surface) =>
  surface !== "chat" || namePlace !== "none";

const lined = all(boxed, ({ border }) => border > 0);
const raised = all(filled, not("lift", "none"));
const patterned = all(filled, not("texture", "none"));
const pictured = all(filled, ({ backImage }) => !!backImage);
/** Two colours that meet somewhere; the ones that flow meet everywhere. */
const graded = all(filled, not("gradient", "none"), not("fillMotion", "flow"));
const framed = all(
  filled,
  hasPath,
  ({ shape }) => !(isDrawn(shape) && drawingOf(shape).open),
);
const cornered = not("shape", "none", "pill", "band", "line", "sketch");
const faced: Needs = ({ avatar }) => avatar;
const stuck: Needs = ({ sticker, stickerImage }) => !!(sticker || stickerImage);
const partying = not("party", "none");

const painted = coated("namePaint");
const onName = not(
  "nameStyle",
  "plain",
  "underline",
  "wavy",
  "outline",
  "glow",
);

const isBanner = (look: FullLook, surface: Surface) =>
  surface === "alerts" && look.alertLayout === "banner";
const isRound = (look: FullLook, surface: Surface) =>
  surface === "counter" && look.counterLayout === "round";
const hasIcon: Needs = (look, surface) =>
  ({
    chat: false,
    alerts: look.alertLayout !== "text",
    highlight: look.highlightLayout !== "quote",
    counter: look.counterIcon,
  })[surface];
const ROLES = ["host", "mod", "vip", "sub", "new"] as const;

/** Some fonts have a single drawing for every weight. */
const drawings = (font: string) => {
  const { weights } = fontById(font) ?? {};
  return !weights || weights[0] !== weights[1];
};

const signed: Needs = (look) => ROLES.some((role) => look[`${role}Sign`]);
const moving = any(
  not("idle", "none"),
  not("nameMotion", "none"),
  not("iconMotion", "none"),
  not("emoteMotion", "none"),
  ({ rgb }) => rgb,
  all(filled, not("fillMotion", "none")),
  all(patterned, not("textureMove", "none")),
  all(lined, hasPath, not("borderMotion", "none")),
  all(stuck, not("stickerMotion", "none")),
  all(signed, not("roleMotion", "none")),
  ({ decor, decorAlive }) => decorAlive && canLiveDecor(decor),
);

const NEEDS: Partial<Record<LookKey, Needs>> = {
  fill: filled,
  tone: all(filled, not("fill", "dark", "light")),
  opacity: filled,
  gradient: filled,
  gradientShape: graded,
  angle: all(graded, not("gradientShape", "round")),
  gradientAt: graded,
  texture: filled,
  textureStrength: patterned,
  textureColor: patterned,
  textureSize: patterned,
  textureMove: patterned,
  gloss: filled,
  glossStrength: all(filled, not("gloss", "none")),
  fillMotion: filled,
  backImage: filled,
  backFit: pictured,
  backStrength: pictured,
  backSize: pictured,

  weight: ({ font }) => drawings(font),
  outlineColor: ({ outline }) => outline > 0,
  shadowSize: not("shadow", "none"),
  shadowAngle: not("shadow", "none", "glow", "double"),
  shadowColor: not("shadow", "none"),

  // The names of the counters never take the paint of the text.
  ink: (look, surface) =>
    surface === "counter" || !coated("inkPaint")(look, surface),
  name: (look, surface) =>
    named(look, surface) && (!painted(look, surface) || !onName(look, surface)),
  nameBoost: (look, surface) =>
    named(look, surface) &&
    !painted(look, surface) &&
    !onName(look, surface) &&
    look.name !== "ink" &&
    !look.name.startsWith("#"),
  namePaint: named,
  nameFont: named,
  nameWeight: (look, surface) =>
    named(look, surface) && drawings(look.nameFont || look.font),
  nameItalic: named,
  nameCaps: named,
  nameSize: named,
  nameSpacing: named,
  nameStyle: named,
  nameMax: named,
  before: named,
  after: named,
  nameMotion: named,
  nameMotionWho: all(named, not("nameMotion", "none")),

  corners: all(cornered, ({ shape, radius }) => !isDrawn(shape) && radius > 0),
  radius: all(
    cornered,
    (look, surface) => !isBanner(look, surface) && !isRound(look, surface),
  ),
  slant: ({ shape }) => shape === "skew",
  tail: ({ shape }) => shape === "balloon",
  tailSide: ({ shape }) => shape === "balloon",
  border: boxed,
  borderColor: all(lined, not("borderMotion", "rainbow")),
  borderColor2: all(lined, hasPath, not("borderMotion", "rainbow")),
  borderStyle: all(lined, not("borderMotion", "march", "draw")),
  borderSide: all(lined, ({ shape }) => !isDrawn(shape)),
  borderMotion: all(lined, hasPath),
  innerLine: framed,
  innerColor: all(framed, ({ innerLine }) => innerLine > 0),
  lift: filled,
  liftSize: raised,
  liftAngle: all(raised, not("lift", "glow")),
  liftColor: raised,
  rgb: boxed,
  tiltSwing: ({ tilt }) => tilt !== 0,

  decorColor: ({ decor }) => canColorDecor(decor),
  decorSize: not("decor", "none"),
  decorSide: ({ decor }) => canMoveDecor(decor),
  decorAlive: ({ decor }) => canLiveDecor(decor),
  sticker: ({ stickerImage }) => !stickerImage,
  stickerPlace: stuck,
  stickerSize: stuck,
  stickerTilt: stuck,
  stickerMotion: stuck,

  sides: not("flow", "row"),
  padX: (look, surface) => !isRound(look, surface) && !isBanner(look, surface),
  padY: (look, surface) => !isRound(look, surface),
  width: (look, surface) =>
    !(surface === "chat" && look.flow === "row") && !isBanner(look, surface),
  height: not("flow", "row"),
  stretch: not("shape", "band"),

  avatar: named,
  avatarArt: faced,
  avatarPlace: faced,
  avatarShape: faced,
  avatarSize: faced,
  timeStyle: ({ time }) => time,

  roleStyle: (look) => ROLES.some((role) => look[`${role}Color`] !== "same"),
  roleMotion: signed,

  iconSize: hasIcon,
  iconFrame: (look, surface) => hasIcon(look, surface) && look.iconSize > 0,
  iconColor: (look, surface) =>
    hasIcon(look, surface) &&
    look.iconSize > 0 &&
    (surface === "counter" ||
      look.iconFrame !== "none" ||
      look.alertLayout === "split"),
  iconMotion: (look, surface) => hasIcon(look, surface) && look.iconSize > 0,
  msgFont: not("alertLayout", "tag"),
  msgSize: (look, surface) =>
    surface !== "alerts" || look.alertLayout !== "tag",
  msgStyle: not("alertLayout", "tag"),
  alertPlatform: not("alertLayout", "tag"),
  timer: boxed,
  timerColor: all(boxed, not("timer", "none")),

  numberColor: (look, surface) =>
    look.counterLayout === "split" || !coated("numberPaint")(look, surface),

  speed: not("enter", "none"),
  leaveSpeed: not("leave", "none"),
  strength: any(not("enter", "none"), not("leave", "none"), moving),
  textSpeed: not("textIn", "none"),
  loopSpeed: moving,

  partyFrom: ({ party }) => isFlight(party),
  partyColors: ({ party }) => hasColors(party),
  partyAmount: partying,
  partySize: partying,
  partyLong: partying,
};

/** Whether an overlay has any use for an option, whatever the rest of the look says. */
export const isUsed = (key: LookKey, surface: Surface): boolean =>
  USED_BY[key]?.includes(surface) ?? true;

export const isUseful = (
  key: LookKey,
  look: FullLook,
  surface: Surface,
): boolean => isUsed(key, surface) && (NEEDS[key]?.(look, surface) ?? true);
