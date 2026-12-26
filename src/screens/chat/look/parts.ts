/** Where each option is in the style editor. */
import type { MessageKey } from "../../../lib/i18n";
import { SURFACES, type Surface } from "../../../overlay/look";
import type { LookKey } from "../../../overlay/options";

export type SectionId =
  | "styles"
  | "alerts"
  | "sound"
  | "colors"
  | "fill"
  | "letters"
  | "name"
  | "shape"
  | "decor"
  | "place"
  | "build"
  | "message"
  | "people"
  | "motion"
  | "party"
  | "code";

const BEFORE = ["colors", "fill", "letters", "name", "shape", "decor"] as const;

export const SECTIONS: Record<Surface, readonly SectionId[]> = {
  chat: ["styles", ...BEFORE, "place", "message", "people", "motion", "code"],
  alerts: [
    "styles",
    "alerts",
    "sound",
    ...BEFORE,
    "place",
    "build",
    "message",
    "motion",
    "party",
    "code",
  ],
  highlight: [
    "styles",
    ...BEFORE,
    "place",
    "build",
    "message",
    "people",
    "motion",
    "party",
    "code",
  ],
  counter: ["styles", ...BEFORE, "place", "build", "motion", "party", "code"],
};

/** Controls of a part that are settings of their own instead of options of a look. */
export interface More {
  on: readonly Surface[];
  /** What the search finds them by. */
  labels: readonly MessageKey[];
  /** Means nothing to code of the streamer, which draws in the place of Corneta. */
  drawn?: true;
}
interface PartSpec {
  id: string;
  keys: readonly LookKey[];
  more?: More;
}
const part = <const T extends string>(
  id: T,
  keys: readonly LookKey[],
  more?: More,
) => ({ id, keys, more }) satisfies PartSpec;

/** The first option of a part is the one its title answers for. */
export const PARTS = {
  colors: [part("colors", ["accent", "accent2"])],
  fill: [
    part("fill", ["fill", "tone", "opacity"]),
    part("gradient", ["gradient", "gradientShape", "angle", "gradientAt"]),
    part("texture", [
      "texture",
      "textureStrength",
      "textureColor",
      "textureSize",
      "textureMove",
    ]),
    part("fillMotion", ["fillMotion"]),
    part("gloss", ["gloss", "glossStrength"]),
    part("back", ["backImage", "backFit", "backStrength", "backSize"]),
  ],
  letters: [
    part("font", ["font", "weight", "italic", "caps"], {
      on: ["chat"],
      labels: ["look.opt.size"],
    }),
    part("ink", ["ink", "inkPaint"]),
    part("shadow", ["shadow", "shadowSize", "shadowAngle", "shadowColor"]),
    part("outline", ["outline", "outlineColor"]),
    part("spacing", ["spacing", "wordSpacing", "leading", "lines"]),
  ],
  name: [
    part("nameColor", ["name", "namePaint", "nameBoost"]),
    part("nameStyle", ["nameStyle", "namePlace", "before", "after", "nameMax"]),
    part("nameFont", [
      "nameFont",
      "nameWeight",
      "nameSize",
      "nameItalic",
      "nameCaps",
      "nameSpacing",
    ]),
    part("nameMotion", ["nameMotion", "nameMotionWho"]),
  ],
  shape: [
    part("shape", ["shape", "radius", "corners", "slant", "tail", "tailSide"]),
    part("border", [
      "border",
      "borderColor",
      "borderColor2",
      "borderStyle",
      "borderSide",
      "innerLine",
      "innerColor",
    ]),
    part("borderMotion", ["borderMotion", "rgb"]),
    part("lift", ["lift", "liftSize", "liftAngle", "liftColor"]),
    part("room", ["padX", "padY", "tilt", "tiltSwing"]),
  ],
  decor: [
    part("decor", [
      "decor",
      "decorColor",
      "decorSize",
      "decorSide",
      "decorAlive",
    ]),
    part("sticker", [
      "sticker",
      "stickerImage",
      "stickerPlace",
      "stickerSize",
      "stickerTilt",
      "stickerMotion",
    ]),
  ],
  place: [
    part("where", ["nudgeX", "nudgeY", "margin"], {
      on: SURFACES,
      labels: ["look.place.where"],
    }),
    part("size", ["size", "width", "height", "stretch"]),
    part("time", ["pause", "timer", "timerColor"], {
      on: ["chat", "alerts", "highlight"],
      labels: ["look.place.seconds", "look.place.max", "look.place.fade"],
    }),
    part("queue", ["flow", "sides", "gap", "divider", "dim", "edge", "smooth"]),
  ],
  build: [
    part("layout", [
      "alertLayout",
      "highlightLayout",
      "counterLayout",
      "counterFlow",
      "alertColor",
      "alertPlatform",
    ]),
    part("icon", ["counterIcon", "iconSize", "iconFrame", "iconColor"]),
    part("headline", ["headSize", "amountSize", "amount"]),
    part("number", [
      "numberSize",
      "numberColor",
      "numberPaint",
      "numberFont",
      "numberBefore",
      "numberAfter",
      "digits",
    ]),
    part("picture", ["pictureSize", "pictureShape"]),
  ],
  message: [
    part("said", ["msgSize", "msgStyle", "msgFont"]),
    part("mark", ["mark"], {
      on: ["chat"],
      labels: ["look.message.platform"],
      drawn: true,
    }),
    part("avatar", [
      "avatar",
      "avatarArt",
      "avatarPlace",
      "avatarShape",
      "avatarSize",
    ]),
    part("emotes", ["emoteSize", "emoteMotion", "bigEmotes", "gifs"]),
    part("badges", ["badgeSize", "badgeShape", "badgePlace", "marks"], {
      on: ["chat"],
      labels: ["look.message.badges"],
    }),
    part("words", ["replies", "mention", "links", "time", "timeStyle"]),
    part("hide", [], {
      on: ["chat"],
      labels: [
        "look.message.commands",
        "look.message.bots",
        "look.message.names",
      ],
    }),
  ],
  people: [
    part("host", ["hostColor", "hostSign"]),
    part("mod", ["modColor", "modSign"]),
    part("vip", ["vipColor", "vipSign"]),
    part("sub", ["subColor", "subSign"]),
    part("new", ["newColor", "newSign"]),
    part("roles", ["roleStyle", "roleSize", "roleMotion"]),
  ],
  motion: [
    part("enter", ["enter", "speed"]),
    part("textIn", ["textIn", "textSpeed"]),
    part("idle", ["idle", "iconMotion", "numberMotion"]),
    part("leave", ["leave", "leaveSpeed"], {
      on: ["chat"],
      labels: ["look.place.fade"],
      drawn: true,
    }),
    part("rhythm", ["strength", "loopSpeed"]),
  ],
  party: [
    part("party", [
      "party",
      "partyFrom",
      "partyColors",
      "partyAmount",
      "partySize",
      "partyLong",
    ]),
  ],
  code: [
    part("code", [], {
      on: SURFACES,
      labels: [
        "look.code.use.css",
        "look.code.use.html",
        "look.code.use.streamlabs",
      ],
    }),
  ],
} as const satisfies Partial<Record<SectionId, readonly PartSpec[]>>;

export type PartedSection = keyof typeof PARTS;
export type PartId = (typeof PARTS)[PartedSection][number]["id"];
export interface Part {
  id: PartId;
  keys: readonly LookKey[];
  more?: More;
}
export const partsOf = (section: SectionId): readonly Part[] =>
  section in PARTS ? PARTS[section as PartedSection] : [];

/** Everything else that moves, which lives beside what it moves. */
export const ELSEWHERE: readonly LookKey[] = [
  "nameMotion",
  "fillMotion",
  "textureMove",
  "borderMotion",
  "decorAlive",
  "stickerMotion",
  "emoteMotion",
  "roleMotion",
];

export function whereIs(
  key: LookKey,
  surface: Surface,
): { section: SectionId; part: PartId } | null {
  for (const section of SECTIONS[surface]) {
    const part = partsOf(section).find(({ keys }) => keys.includes(key));
    if (part) return { section, part: part.id };
  }
  return null;
}

/** Sections a draw by lot has something to do in. */
export const DRAWN: readonly SectionId[] = [
  "colors",
  "fill",
  "letters",
  "name",
  "shape",
  "decor",
  "build",
  "message",
  "people",
  "motion",
  "party",
];

/** Text as somebody in a hurry types it, without accents or capitals. */
export const plain = (text: string): string =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
