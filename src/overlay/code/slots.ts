/** The words between braces that a page of the streamer can use. */
import type { Locale } from "../../lib/i18n/locale";
import type { Surface } from "../look";

/** Streamers write them in the language of their app, and code travels between languages. */
const NAMES = {
  name: ["nome", "name", "nombre"],
  message: ["mensagem", "message", "mensaje"],
  color: ["cor", "color", "color"],
  platform: ["plataforma", "platform", "plataforma"],
  logo: ["logo", "logo", "logo"],
  badges: ["selos", "badges", "insignias"],
  initial: ["inicial", "initial", "inicial"],
  time: ["hora", "time", "hora"],
  reply: ["resposta", "reply", "respuesta"],
  phrase: ["frase", "phrase", "frase"],
  amount: ["valor", "amount", "cantidad"],
  item: ["item", "item", "item"],
  image: ["imagem", "image", "imagen"],
  emoji: ["emoji", "emoji", "emoji"],
  value: ["valor", "value", "valor"],
  icon: ["icone", "icon", "icono"],
  accent: ["cor1", "color1", "color1"],
  accent2: ["cor2", "color2", "color2"],
  ink: ["texto", "text", "texto"],
  font: ["letra", "font", "letra"],
} as const satisfies Record<
  string,
  readonly [pt: string, en: string, es: string]
>;
export type SlotId = keyof typeof NAMES;

const COLUMN: Record<Locale, number> = { "pt-BR": 0, en: 1, es: 2 };

const SAID = [
  "name",
  "message",
  "badges",
  "platform",
  "logo",
  "color",
  "initial",
  "time",
  "reply",
] as const satisfies readonly SlotId[];
/** What the style editor lends, which is the same in the whole page. */
const WORN = [
  "accent",
  "accent2",
  "ink",
  "font",
] as const satisfies readonly SlotId[];

/** The words that CSS can use, by the property that carries each one. */
export const VARIABLES = {
  color: "--color",
  platform: "--platform",
  accent: "--color1",
  accent2: "--color2",
  ink: "--text",
  font: "--font",
} as const satisfies Partial<Record<SlotId, string>>;
export type StyleSlot = keyof typeof VARIABLES;

/** In the order the editor offers them. */
export const SLOTS: Record<Surface, readonly SlotId[]> = {
  chat: [...SAID, ...WORN],
  highlight: [...SAID, ...WORN],
  alerts: [
    "phrase",
    "name",
    "amount",
    "item",
    "message",
    "image",
    "emoji",
    "platform",
    "logo",
    "color",
    ...WORN,
  ],
  counter: ["name", "value", "icon", ...WORN],
};

export const slotName = (id: SlotId, lang: Locale): string =>
  NAMES[id][COLUMN[lang]]!;

/** Writes into a script but for `${name}`, which is a value of its own and not a word to fill in. */
export const inScript = (
  code: string,
  write: (part: string) => string,
): string => code.split("${").map(write).join("${");

/** What each word means on an overlay, whatever the language it was written in. */
export function slotsBy(surface: Surface): Map<string, SlotId> {
  const known = new Map<string, SlotId>();
  for (const id of SLOTS[surface])
    for (const name of [id, ...NAMES[id]]) known.set(name, id);
  return known;
}

/** Code written with the English names, as somebody using another language would write it. */
export const inLanguage = (
  code: string,
  surface: Surface,
  lang: Locale,
): string => {
  const known = slotsBy(surface);
  return code.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const id = known.get(name);
    return id ? `{${slotName(id, lang)}}` : whole;
  });
};

const OF_ALL: readonly StyleSlot[] = WORN;
export const styleSlots = (surface: Surface): readonly StyleSlot[] =>
  surface === "counter" ? OF_ALL : ["color", "platform", ...OF_ALL];
