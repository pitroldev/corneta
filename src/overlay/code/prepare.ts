/** Fills in what is the same for the whole page, before a frame gets the code. */
import type { Surface } from "../look";
import { fillFields, readFields, type Field } from "./fields";
import type { Coded } from "./options";
import type { ChatRules } from "./protocol";
import { inScript, slotsBy, VARIABLES, type StyleSlot } from "./slots";
import { completeTheme } from "./theme";

export interface Texts {
  html: string;
  css: string;
  js: string;
}

/** Only https gets in, and old themes still write addresses the old ways. */
const secure = (code: string) =>
  code
    .replace(/\bhttp:\/\/(?!www\.w3\.org|localhost|127\.)/gi, "https://")
    .replace(
      /(["'(=])\/\/(?=[\w-]+(?:\.[\w-]+)+(?:[/:?"')]|$))/g,
      "$1https://",
    );

type Read = (name: string) => string | undefined;

const words = (code: string, read: Read) =>
  code.replace(
    /\{([\p{L}_][\p{L}\p{N}_-]*)\}/gu,
    (whole, name: string) => read(name) ?? whole,
  );

/** Authors sign their HTML the way they sign their CSS, where it would show as text. */
const unsigned = (html: string) => html.replace(/^\s*\/\*[^]*?\*\//, "");

/** Streamlabs brings the letters picked in a field, so the CSS of the theme only names them. */
function pickedFonts(fields: readonly Field[], css: string): string {
  const names = fields
    .filter(({ kind, value }) => kind === "font" && /^[\w ]+$/.test(value))
    .map(({ value }) => encodeURIComponent(value.trim()).replace(/%20/g, "+"));
  return [...new Set(names)]
    .filter((name) => !css.includes(`family=${name}`))
    .map(
      (name) =>
        `@import url("https://fonts.googleapis.com/css?family=${name}:300,400,600,700,900&display=swap");\n`,
    )
    .join("");
}

/** In a page of the streamer's own, scripts get the same through an event instead. */
function ownWords({ wear }: Coded, surface: Surface, tab: keyof Texts): Read {
  if (tab === "js") return () => undefined;
  const known = slotsBy(surface);
  return (name) => {
    const id = known.get(name) as StyleSlot | undefined;
    if (!id || !(id in VARIABLES)) return undefined;
    return tab === "html" &&
      (id === "accent" || id === "accent2" || id === "ink")
      ? wear[id]
      : tab === "css" || id === "font"
        ? `var(${VARIABLES[id]})`
        : undefined;
  };
}

/** What a Streamlabs theme finds without having a field for it. */
function builtIns({ wear }: Coded, chat: ChatRules | undefined): Read {
  const known = new Map([
    ["font_size", `${wear.size}px`],
    ["font_weight", "700"],
    ["text_color", wear.ink],
    ["font_color", wear.ink],
    ["font_color2", wear.accent],
    ["background_color", "transparent"],
    // The usual CSS fades each line out after this long, so "never" has to be a time too.
    ["message_hide_delay", chat?.fadeSecs ? `${chat.fadeSecs}s` : "99999999s"],
  ]);
  return (name) => known.get(name);
}

export function prepare(
  coded: Coded,
  surface: Surface,
  chat?: ChatRules,
): Texts {
  const each = (write: (tab: keyof Texts) => string): Texts => ({
    html: secure(write("html")),
    css: secure(write("css")),
    js: secure(write("js")),
  });
  const { use, page } = coded;
  if (use === "html")
    return each((tab) => words(page[tab], ownWords(coded, surface, tab)));
  const whole = completeTheme({ ...page, html: unsigned(page.html) }, surface);
  const fields = readFields(page.fields) ?? [];
  const usual = builtIns(coded, chat);
  const put = (code: string) => words(fillFields(code, fields), usual);
  const texts = each((tab) =>
    tab === "js" ? inScript(whole.js, put) : put(whole[tab]),
  );
  return { ...texts, css: pickedFonts(fields, texts.css) + texts.css };
}
