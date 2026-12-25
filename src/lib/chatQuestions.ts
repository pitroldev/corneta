import type { ChatMessage, ChatPlatform } from "./types";

export const questionWindow = 20 * 60_000;
export type PlatformFilter = Record<ChatPlatform, boolean> | null;
export interface Question {
  message: ChatMessage;
  text: string;
  key: string;
  author: string;
}
export interface QuestionGroup {
  items: Question[];
  authors: Set<string>;
}

const equivalents: Record<string, string> = {
  cfg: "config",
  configuracao: "config",
  configuracoes: "config",
  settings: "config",
  setup: "config",
  quando: "horario",
  horas: "horario",
  hora: "horario",
  comeca: "comecar",
  inicio: "comecar",
  falta: "resta",
  faltam: "resta",
  minutos: "tempo",
  quanto: "quantos",
  chegam: "chegar",
  chega: "chegar",
  cade: "onde",
  ta: "esta",
  to: "estou",
  vc: "voce",
  vcs: "voces",
  qual: "que",
  quais: "que",
  pc: "computador",
  game: "jogo",
  games: "jogos",
  usando: "usa",
  utiliza: "usa",
  q: "que",
  pq: "porque",
  tb: "tambem",
  pra: "para",
  stream: "live",
  streaming: "live",
  ajustes: "config",
  configuracion: "config",
  cuando: "horario",
  empieza: "comecar",
  empiezas: "comecar",
  comienza: "comecar",
  comienzas: "comecar",
  faltan: "resta",
  tiempo: "tempo",
  cuanto: "quantos",
  cuantos: "quantos",
  cuanta: "quantos",
  cuantas: "quantos",
  donde: "onde",
  estoy: "estou",
  cual: "que",
  cuales: "que",
  xq: "porque",
  tambien: "tambem",
  ordenador: "computador",
  computadora: "computador",
  compu: "computador",
  juego: "jogo",
  juegos: "jogos",
  usas: "usa",
  utilizas: "usa",
  directo: "live",
  transmision: "live",
};
const fillers = new Set([
  "o",
  "a",
  "as",
  "os",
  "um",
  "uma",
  "de",
  "da",
  "do",
  "das",
  "dos",
  "em",
  "no",
  "na",
  "voce",
  "seu",
  "sua",
  "e",
  "por",
  "favor",
  "ai",
  "gente",
  "the",
  "an",
  "your",
  "please",
  "el",
  "la",
  "los",
  "las",
  "un",
  "una",
  "del",
  "al",
  "en",
  "y",
  "tu",
  "tus",
  "porfa",
]);
export function questionKey(text: string) {
  const words =
    text
      // Without its accent, the Portuguese "lá" (there) would pass for the Spanish article.
      .replace(/(?<!\p{L})lá(?!\p{L})/giu, "ali")
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/@\S+/gu, " ")
      .replace(/\bpor que\b/g, "porque")
      .match(/[\p{L}\p{N}]+/gu) ?? [];
  const key = words
    .map((w) =>
      Object.prototype.hasOwnProperty.call(equivalents, w) ? equivalents[w] : w,
    )
    .filter((w) => !fillers.has(w));
  if (key.includes("horario") && key.includes("que"))
    key.splice(key.indexOf("que"), 1);
  return key.length
    ? Array.from(new Set(key)).sort().join(" ")
    : words.join(" ");
}

export function questionOf(message: ChatMessage): Question | null {
  if (
    message.own ||
    message.deleted ||
    message.system ||
    message.action ||
    message.fragments.some((f) => f.kind === "link")
  )
    return null;
  const text = message.text
    .replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
  if (
    text.length > 240 ||
    !/[?？]/u.test(text) ||
    !/\p{L}{2}/u.test(text) ||
    /(?:https?:|www\.|\b[\p{L}\d-]+\.(?:com|net|org|gg|br|io|tv)\b)/iu.test(
      text,
    )
  )
    return null;
  const key = questionKey(text);
  if (key.length < 2) return null;
  return {
    message,
    text,
    key,
    author:
      message.platform +
      ":" +
      (message.authorId || message.author.toLowerCase()),
  };
}

export function isMember(m: ChatMessage) {
  return m.badges.some((b) =>
    ["subscriber", "member", "founder", "sponsor"].includes(b.kind),
  );
}

// Chat batches replace changed messages. Playback needs fresh Question identities.
const questionByMessage = new WeakMap<ChatMessage, Question | null>();

export function groupQuestions(
  messages: ChatMessage[],
  now: number,
  filter: PlatformFilter,
  removed: ReadonlySet<string>,
  split: ReadonlySet<string>,
) {
  const groups = new Map<string, QuestionGroup>();
  for (const message of messages) {
    if (
      (filter && !filter[message.platform]) ||
      message.deleted ||
      (removed.size > 0 && removed.has(message.id)) ||
      now - message.ts > questionWindow
    )
      continue;
    let item = questionByMessage.get(message);
    if (item === undefined) {
      item = questionOf(message);
      questionByMessage.set(message, item);
    }
    if (!item) continue;
    const key = split.has(message.id) ? "#" + message.id : item.key;
    let group = groups.get(key);
    if (!group) {
      group = { items: [], authors: new Set<string>() };
      groups.set(key, group);
    }
    group.items.push(item);
    group.authors.add(item.author);
  }
  return [...groups.values()].sort(
    (a, b) =>
      b.authors.size - a.authors.size ||
      b.items.length - a.items.length ||
      b.items[b.items.length - 1].message.ts -
        a.items[a.items.length - 1].message.ts,
  );
}

export function spokenText(item: Question) {
  return item.text
    .replace(/@\S+/gu, " ")
    .replace(/[?？!]+/gu, "?")
    .replace(/\s+/gu, " ")
    .trim();
}
