import type { CategorySuggestion } from "./types";

/** Tells how a game runs, not which one it is. */
const BUILD =
  /^(?:v?\d+(?:\.\d+)+[\w.+-]*|x64|x86|win32|win64|(?:32|64)-?bits?|dx\d+|d3d\d+|directx|vulkan|opengl)$/i;

function clean(text: string): string {
  return text
    .replace(/[™®]|\((?:tm|r)\)/gi, " ")
    .split(/[\s,()[\]{}*"~_]+/)
    .filter((word) => word && !BUILD.test(word))
    .join(" ");
}

function words(text: string): string[] {
  return (
    text
      .normalize("NFKD")
      .replace(/['’\p{M}]/gu, "")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

/**
 * What the game may be called, fullest first: some names have a subtitle, and some titles add a
 * version, a server or a joke after the name.
 */
export function gameNames(title: string): string[] {
  const marked = title.replace(/\((?:tm|r)\)/gi, " ");
  const beforeAside = marked.split(/\s[-–—|·•]\s|[©([{]/)[0];
  const beforeColon = beforeAside.split(/:\s/)[0];
  const names = [marked, beforeAside, beforeColon].map(clean);
  return [...new Set(names)].filter((name) => name.length >= 2);
}

const startsWith = (long: string[], short: string[]) =>
  short.every((word, i) => word === long[i]);

const EXACT = 1000;

/** How well a category fits the game; 0 is another game. */
function fit(names: string[], category: string): number {
  const wanted = words(category);
  if (wanted.length === 0) return 0;
  const spelled = names.map(words);
  const exact = spelled.findIndex(
    (name) => name.length === wanted.length && startsWith(name, wanted),
  );
  if (exact >= 0) return EXACT - exact;
  for (const name of spelled) {
    if (name.length === 0) continue;
    // "Counter-Strike 2" plays under "Counter-Strike", but "Inside the Backrooms" is not "Inside".
    if (startsWith(name, wanted) && wanted.length * 2 > name.length)
      return 100 + wanted.length;
    // "Overwatch" plays under "Overwatch 2".
    const extra = wanted.length - name.length;
    if (startsWith(wanted, name) && extra <= Math.min(2, name.length))
      return 10 - extra;
  }
  return 0;
}

/** The category of the game with that name; null when no platform has one that fits. */
export async function findGameCategory(
  title: string,
  search: (query: string) => Promise<CategorySuggestion[]>,
): Promise<CategorySuggestion | null> {
  const names = gameNames(title);
  // Not every search finds "Counter-Strike" when asked for "Counter-Strike 2".
  const unnumbered = names[names.length - 1]?.replace(/\s\d+$/, "") ?? "";
  let best: { category: CategorySuggestion; score: number } | null = null;
  for (const [asked, query] of [...new Set([...names, unnumbered])].entries()) {
    if (!query) continue;
    for (const category of await search(query)) {
      const score = fit(names, category.name);
      if (score > (best?.score ?? 0)) best = { category, score };
    }
    // A shorter name would only find a broader category.
    if (best && best.score >= EXACT - asked) break;
  }
  return best?.category ?? null;
}

/** On macOS and Linux a game can show under the name of what runs it, such as Java, or under its own. */
export async function findFirstCategory(
  names: string[],
  search: (query: string) => Promise<CategorySuggestion[]>,
): Promise<CategorySuggestion | null> {
  for (const name of names) {
    const category = await findGameCategory(name, search);
    if (category) return category;
  }
  return null;
}

export const sameCategory = (a: string, b: string) =>
  words(a).join(" ") === words(b).join(" ");
