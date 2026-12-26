/** Splits code into coloured pieces, well enough to read it by. */

export type Language = "html" | "css" | "js" | "json";
export type Ink =
  | "comment"
  | "string"
  | "tag"
  | "name"
  | "number"
  | "keyword"
  | "word"
  | "typo";
export interface Piece {
  text: string;
  ink?: Ink;
}

const KEYWORDS =
  "async|await|break|case|catch|class|const|continue|default|delete|do|else|export|extends|finally|for|from|function|if|import|in|instanceof|let|new|null|of|return|static|super|switch|this|throw|true|false|try|typeof|undefined|var|void|while|yield";

const COMMENT = String.raw`(?<comment>\/\*[^]*?(?:\*\/|$)`;
const QUOTED = String.raw`"(?:[^"\\\n]|\\[^])*"?|'(?:[^'\\\n]|\\[^])*'?`;
const rule = (...parts: string[]) => new RegExp(parts.join("|"), "giu");

const RULES: Record<Exclude<Language, "html">, RegExp> = {
  css: rule(
    `${COMMENT})`,
    `(?<string>${QUOTED})`,
    String.raw`(?<keyword>@[\w-]+|!important)`,
    // A property, and not the start of a selector such as a:hover {
    String.raw`(?<name>--[\w-]+|(?<![\w.#-])[\w-]+(?=\s*:(?:[^{}\n]|\{[\p{L}\w-]+\}){0,400}(?:[;}\n]|$)))`,
    String.raw`(?<number>#[\da-f]{3,8}\b|(?<![\w-])-?(?:\d+\.?\d*|\.\d+)(?:[a-z]+|%)?)`,
    String.raw`(?<tag>[.#][a-z_-][\w-]*)`,
  ),
  js: rule(
    String.raw`${COMMENT}|\/\/[^\n]*)`,
    "(?<string>" + QUOTED + "|`(?:[^`\\\\]|\\\\[^])*`?)",
    String.raw`(?<keyword>(?<![\w$.])(?:${KEYWORDS})(?![\w$]))`,
    String.raw`(?<number>(?<![\w$])\d[\w.]*)`,
    String.raw`(?<name>(?<![\w$])[a-z_$][\w$]*(?=\())`,
  ),
  json: rule(
    String.raw`${COMMENT}|\/\/[^\n]*)`,
    String.raw`(?<name>"(?:[^"\\\n]|\\[^])*"(?=\s*:))`,
    `(?<string>${QUOTED})`,
    String.raw`(?<keyword>\b(?:true|false|null)\b)`,
    String.raw`(?<number>-?\d[\d.e+-]*)`,
  ),
};
const TAG = rule(
  String.raw`(?<tag>^<\/?[\w-]+|\/?>$)`,
  `(?<string>"[^"]*"?|'[^']*'?)`,
  String.raw`(?<name>[^\s"'<>\/=]+)`,
);
const ELEMENT = `<\\/?[a-z][\\w-]*(?:"[^"]*"|'[^']*'|[^<>"'])*>?`;
/** A script of this type is a piece of page that some other script picks up. */
const TEMPLATE = /type\s*=\s*["']?text\/(?!(?:java|ecma)script)/i;
const MARKUP = new RegExp(
  `(?<comment><!--[^]*?(?:-->|$))|(?<inner><(?<of>style|script)\\b[^>]*>)|(?<tag>${ELEMENT})`,
  "giu",
);

function scan(code: string, by: RegExp): Piece[] {
  const pieces: Piece[] = [];
  let at = 0;
  for (const { 0: text, index, groups } of code.matchAll(by)) {
    if (!text) continue;
    if (index > at) pieces.push({ text: code.slice(at, index) });
    const ink = Object.keys(groups!).find((name) => groups![name]) as Ink;
    pieces.push({ text, ink });
    at = index + text.length;
  }
  if (at < code.length) pieces.push({ text: code.slice(at) });
  return pieces;
}

function markup(code: string): (Piece & { foreign?: boolean })[] {
  const pieces: (Piece & { foreign?: boolean })[] = [];
  let at = 0;
  MARKUP.lastIndex = 0;
  for (let found; (found = MARKUP.exec(code)); at = MARKUP.lastIndex) {
    const { 0: text, index, groups } = found;
    if (index > at) pieces.push({ text: code.slice(at, index) });
    const { comment, of } = groups!;
    if (comment) pieces.push({ text, ink: "comment" });
    else pieces.push(...scan(text, TAG));
    if (!of) continue;
    // What is inside goes on until the tag that closes it, whatever it looks like.
    const start = index + text.length;
    const close = code.slice(start).search(new RegExp(`</${of}`, "i"));
    const end = close < 0 ? code.length : start + close;
    const inner = code.slice(start, end);
    const language = of.toLowerCase() === "style" ? "css" : "js";
    pieces.push(
      ...(language === "js" && TEMPLATE.test(text)
        ? markup(inner)
        : scan(inner, RULES[language]).map((piece) => ({
            ...piece,
            foreign: true,
          }))),
    );
    // Reading what was inside moved it.
    MARKUP.lastIndex = end;
  }
  if (at < code.length) pieces.push({ text: code.slice(at) });
  return pieces;
}

const WORD = /(\{[\p{L}_][\p{L}\p{N}_-]*\})/u;

export interface Words {
  /** The ones between braces that turn into something else. */
  known: (name: string) => boolean;
  /** Whether any other one is a mistake. */
  strict?: boolean;
}

/** The pieces of each line. */
export function linesOf(
  code: string,
  language: Language,
  { known, strict = false }: Words,
): Piece[][] {
  const pieces =
    language === "html" ? markup(code) : scan(code, RULES[language]);
  const lines: Piece[][] = [[]];
  const put = (text: string, ink?: Ink) =>
    text.split("\n").forEach((part, i) => {
      if (i) lines.push([]);
      if (part)
        lines[lines.length - 1]!.push(
          ink ? { text: part, ink } : { text: part },
        );
    });
  for (const piece of pieces) {
    const { text, ink } = piece;
    if (ink === "comment" || !text.includes("{")) {
      put(text, ink);
      continue;
    }
    const wrong = strict && !("foreign" in piece);
    text.split(WORD).forEach((part, i) => {
      if (i % 2 === 0) return put(part, ink);
      const name = part.slice(1, -1);
      put(part, known(name) ? "word" : wrong ? "typo" : ink);
    });
  }
  return lines;
}

/** The words between braces of a page that stand for nothing. */
export const typosIn = (code: string, known: Words["known"]): string[] => [
  ...new Set(
    linesOf(code, "html", { known, strict: true })
      .flat()
      .filter(({ ink }) => ink === "typo")
      .map(({ text }) => text),
  ),
];
