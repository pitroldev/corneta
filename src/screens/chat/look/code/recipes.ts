/** Pieces of CSS for what the options of the style editor do not do. */
import type { Surface } from "../../../../overlay/look";

export interface Recipe {
  id: string;
  /** `[[…]]` is a note in the streamer's language, or the name of a counter of theirs. */
  css: string;
}

const letters = (where: string) =>
  `@import url("https://fonts.googleapis.com/css2?family=Caveat:wght@700&display=swap");
/* [[font]] */
${where} {
  font-family: "Caveat", cursive;
}`;
/** Any size of screen fits in it. */
const shade = (where: string) => `/* [[shade]] */
${where} {
  box-shadow: 0 0 0 200vmax rgba(0, 0, 0, 0.55);
}`;

const CHAT = [
  {
    id: "person",
    css: `/* [[person]] */
.msg[data-author="maria" i] {
  font-size: 1.3em;
  filter: drop-shadow(0 0 0.4em gold);
}`,
  },
  {
    id: "last",
    css: `/* [[last]] */
.msg:last-child {
  font-size: 1.35em;
}`,
  },
  { id: "font", css: letters(".msg, .msg .author") },
  {
    id: "side",
    css: `/* [[side]] */
#feed {
  transform: perspective(900px) rotateY(18deg);
  transform-origin: left;
}`,
  },
  {
    id: "mascot",
    css: `/* [[mascot]] */
body::after {
  content: "🐸";
  position: fixed;
  right: 40px;
  bottom: 40px;
  font-size: 110px;
  animation: mascot 1.6s ease-in-out infinite;
}
@keyframes mascot {
  50% {
    transform: translateY(-18px) rotate(8deg);
  }
}`,
  },
  {
    id: "loose",
    css: `/* [[loose]] */
.msg:nth-child(3n) {
  transform: rotate(-1.5deg);
}
.msg:nth-child(3n + 1) {
  transform: translateX(1em) rotate(1deg);
}`,
  },
] as const satisfies readonly Recipe[];

const ALERTS = [
  {
    id: "kind",
    css: `/* [[kind]] */
.alert[data-kind="tip"] {
  font-size: 1.4em;
  filter: drop-shadow(0 0 0.5em gold);
}`,
  },
  { id: "shade", css: shade(".alert") },
  { id: "font", css: letters(".alert .head, .alert .msg") },
  {
    id: "mascot",
    css: `/* [[mascot]] */
.alert::after {
  content: "🐸";
  position: absolute;
  right: 0.4em;
  bottom: 100%;
  font-size: 2.6em;
  line-height: 0.95;
  animation: mascot 0.7s ease-in-out infinite;
}
@keyframes mascot {
  50% {
    transform: translateY(-0.15em) rotate(10deg);
  }
}`,
  },
  {
    id: "above",
    css: `/* [[above]] */
.alert {
  flex-direction: column;
  text-align: center;
}`,
  },
] as const satisfies readonly Recipe[];

const HIGHLIGHT = [
  { id: "shade", css: shade(".card") },
  {
    id: "pin",
    css: `/* [[mascot]] */
.card::after {
  content: "📌";
  position: absolute;
  top: -0.7em;
  left: 50%;
  font-size: 1.6em;
}`,
  },
  { id: "font", css: letters(".card .body, .card .author") },
  {
    id: "loose",
    css: `/* [[loose]] */
.card {
  transform: rotate(-2deg);
}`,
  },
] as const satisfies readonly Recipe[];

const COUNTER = [
  {
    id: "single",
    css: `/* [[single]] */
.counter[data-counter="[[counter]]" i] {
  filter: hue-rotate(140deg) saturate(1.6);
}`,
  },
  {
    id: "stamp",
    css: `/* [[stamp]] */
.counter .changed {
  animation: stamp 0.5s cubic-bezier(0.2, 1.6, 0.4, 1);
}
@keyframes stamp {
  from {
    transform: scale(3) rotate(-20deg);
  }
}`,
  },
  { id: "font", css: letters(".counter .name, .counter .value") },
  {
    id: "loose",
    css: `/* [[loose]] */
.counter {
  transform: rotate(3deg);
}`,
  },
] as const satisfies readonly Recipe[];

export const RECIPES = {
  chat: CHAT,
  alerts: ALERTS,
  highlight: HIGHLIGHT,
  counter: COUNTER,
} as const satisfies Record<Surface, readonly Recipe[]>;
export type RecipeId = (typeof RECIPES)[Surface][number]["id"];
export type NoteId = Exclude<RecipeId, "pin">;

export const written = (
  { css }: Recipe,
  note: (id: NoteId) => string,
  counter: string,
): string =>
  css.replace(/\[\[(\w+)\]\]/g, (_, id: string) =>
    id === "counter" ? counter.replace(/["\\]/g, "\\$&") : note(id as NoteId),
  );

export const has = (code: string, recipe: string): boolean =>
  code.includes(recipe);

const tight = (code: string) => code.replace(/\n{3,}/g, "\n\n").trim();

/** Puts a recipe in the code, or takes it out while nobody changed it. */
export function toggled(code: string, recipe: string): string {
  if (has(code, recipe)) return tight(code.replace(recipe, "\n"));
  // The browser only reads an @import that comes before everything else.
  return tight(
    recipe.startsWith("@import")
      ? `${recipe}\n\n${code}`
      : `${code}\n\n${recipe}`,
  );
}

/** What each part of what Corneta draws is called, in the order the editor lists them. */
export const PARTS_OF = {
  chat: {
    list: "#feed",
    box: ".msg",
    fill: ".msg .ov-bg",
    who: ".who",
    author: ".author",
    body: ".body",
    badge: ".badge",
    emote: ".emote",
    platform: ".dot, .icon",
    reply: ".reply",
  },
  alerts: {
    box: ".alert",
    fill: ".alert .ov-bg",
    picture: ".emoji, .figure",
    phrase: ".head",
    author: ".head b",
    body: ".msg",
    platform: ".plat",
  },
  highlight: {
    box: ".card",
    fill: ".card .ov-bg",
    author: ".author",
    body: ".body",
    badge: ".badge",
    platform: ".glyph",
  },
  counter: {
    box: ".counter",
    fill: ".counter .ov-bg",
    icon: ".counter svg",
    name: ".name",
    value: ".value",
  },
} as const satisfies Record<Surface, Record<string, string>>;
export type PartName = {
  [S in Surface]: keyof (typeof PARTS_OF)[S];
}[Surface];
