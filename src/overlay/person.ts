/** How the people of a chat appear: their name, a face and what they are to the channel. */
import type { ChatMessage } from "../lib/types";
import { pick } from "./color";
import { el } from "./dom";
import { letters } from "./letters";
import type { FullLook } from "./options";

export type RoleName = "host" | "mod" | "vip" | "sub" | "new";
export interface Role {
  name: RoleName;
  /** A colour of the look, when this one has its own. */
  color?: string;
  sign: string;
}

const BADGES: Record<Exclude<RoleName, "new">, RegExp> = {
  host: /^broadcaster$/,
  mod: /moderator/,
  vip: /^(vip|og)$/,
  sub: /^(subscriber|founder)$/,
};
const RANK = ["host", "mod", "vip", "sub", "new"] as const;

const isA = (name: RoleName, m: ChatMessage): boolean =>
  name === "new"
    ? m.highlight === "first"
    : !!m.badges?.some(({ kind }) => BADGES[name].test(kind));

/** The highest part this person has in the channel. */
export const rankOf = (m: ChatMessage): RoleName | undefined =>
  RANK.find((name) => isA(name, m));

/** The first part this person has among the ones the streamer dressed up. */
export function roleOf(m: ChatMessage, look: FullLook): Role | null {
  if (m.system) return null;
  const parts = RANK.map((name): Role => {
    const color = look[`${name}Color`];
    return {
      name,
      sign: look[`${name}Sign`],
      ...(color !== "same" && { color }),
    };
  });
  const dressed = parts.filter(({ color, sign }) => color || sign);
  // Until somebody chooses, special people are the ones who help run the channel.
  const special = dressed.length ? dressed : parts.slice(0, 3);
  return special.find(({ name }) => isA(name, m)) ?? null;
}

/** Motions that move each letter by itself. */
const BY_LETTER = new Set<FullLook["nameMotion"]>(["wave"]);

/** A name with everything a look does to it. */
export function nameOf(
  text: string,
  look: FullLook,
  {
    tag = "span",
    special = false,
  }: { tag?: "span" | "b"; special?: boolean } = {},
): HTMLElement {
  const all = letters(text);
  const shown =
    look.nameMax && all.length > look.nameMax
      ? [...all.slice(0, look.nameMax), "…"]
      : all;
  const motion =
    look.nameMotionWho === "special" && !special ? "none" : look.nameMotion;
  const name = el(tag, "ov-name");
  Object.assign(name.dataset, {
    name: look.nameStyle,
    ...(look.namePaint !== "plain" && { coat: "" }),
    ...(motion !== "none" && { motion }),
    ...((look.nameStyle !== "plain" ||
      look.namePaint !== "plain" ||
      motion !== "none") && { whole: "" }),
  });
  if (BY_LETTER.has(motion))
    shown.forEach((letter, i) => {
      const hop = el("i", "", letter);
      hop.style.setProperty("--i", String(i));
      name.append(hop);
    });
  else name.append(shown.join(""));
  return name;
}

const FACES: Record<Exclude<FullLook["avatarArt"], "letter">, string> = {
  animal: "🐶🐱🦊🐻🐼🐨🐯🦁🐮🐷🐸🐵🐔🐧🦉🦄🐙🐢🦈🦖🐝🦋🐹🐰",
  face: "😀😎🤠🥳🤖👽👻🤡😺😈🥸🤓😜🤩🧐😴🥶🤯😇🫠",
  food: "🍕🍔🍟🌭🍿🥓🍩🍪🍫🍦🍓🍉🍍🥑🌮🍣🥐🧀🍇🍒🥕🌽🍌🥥",
  nature: "🌵🌲🌴🍀🍁🍄🌸🌻🌹🌙⭐🌈🔥⚡❄️🌊🌋🪐☀️🌪️",
  thing: "🎮🎧🎸🎲🎯🚀🛸⚽🏀🎨🎬📷💎🔮🧸🪁🛹🎁🔑⚓🧲🕹️🎺🥁",
};
const faces = new Map<string, string[]>();

/** The same person always gets the same face. */
export function avatarOf(who: string, look: FullLook): HTMLElement {
  const { avatarArt: art } = look;
  let shown: string;
  if (art === "letter") shown = letters(who)[0] ?? "";
  else {
    if (!faces.has(art)) faces.set(art, letters(FACES[art]));
    // The letters of a name decide its colour too, so the two would always go together.
    shown = pick(`${art}${who}`, faces.get(art)!);
  }
  const avatar = el("i", "avatar", shown);
  Object.assign(avatar.dataset, {
    shape: look.avatarShape,
    art: art === "letter" ? "letter" : "emoji",
    at: look.avatarPlace,
  });
  return avatar;
}

/** Makes something small dance, each one at its own moment. */
export function dance(nodes: Iterable<HTMLElement>, move: string): void {
  if (move === "none") return;
  for (const node of nodes) {
    node.dataset.move = move;
    node.style.setProperty("--wait", `${-(Math.random() * 3).toFixed(2)}s`);
  }
}
