/** Themes come as loose files, each for one tab. */
import type { Tab } from "../../../../overlay/code/edit";
import { readFields } from "../../../../overlay/code/fields";

export const ACCEPTED = ".html,.htm,.css,.js,.json,.txt";
/** Larger than any theme that could be saved. */
const MAX_BYTES = 2_000_000;

const BY_NAME: readonly [RegExp, Tab][] = [
  [/\.html?$/i, "html"],
  [/\.css$/i, "css"],
  [/\.js$/i, "js"],
  [/\.json$/i, "fields"],
  // Authors also send plain texts named after the tab.
  [/custom.?fields?|\bfields?\b|\bjson\b/i, "fields"],
  [/html/i, "html"],
  [/css|style/i, "css"],
  [/\bjs\b|java.?script|script/i, "js"],
];

export function tabOf(name: string, text: string): Tab {
  const named = BY_NAME.find(([pattern]) => pattern.test(name));
  if (named) return named[1];
  if (/^\s*\{/.test(text) && readFields(text)?.length) return "fields";
  if (/<\/?[a-z][^>]*>/i.test(text)) return "html";
  return /\b(?:function|const|let|var|document|window)\b|=>|\$\(/.test(text)
    ? "js"
    : "css";
}

/** A file that is no part of a theme. */
export class NotATheme extends Error {
  constructor(
    readonly why: "large" | "other",
    readonly file: string,
  ) {
    super(`${file}: ${why}`);
  }
}

/** What each file has, by its tab; two files of the same tab go one after the other. */
export async function readFiles(
  files: Iterable<File>,
): Promise<Partial<Record<Tab, string>>> {
  const found: Partial<Record<Tab, string>> = {};
  for (const file of files) {
    if (file.size > MAX_BYTES) throw new NotATheme("large", file.name);
    const text = (await file.text()).replace(/\r\n?/g, "\n");
    // macOS lets any file be picked, and no text has this character.
    if (text.includes("\0")) throw new NotATheme("other", file.name);
    const tab = tabOf(file.name, text);
    found[tab] = found[tab] ? `${found[tab]}\n\n${text}` : text;
  }
  return found;
}
