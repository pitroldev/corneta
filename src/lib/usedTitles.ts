import { formatTag, type Locale } from "./i18n/locale";
import { daysAgo, dayWords } from "./liveDays";
import { wasLive } from "./lives";
import type { LiveSummary } from "./types";

/** A title of an earlier live, as its last use left it. */
export interface UsedTitle {
  /** The same however the title was capitalized, accented or spaced. */
  key: string;
  title: string;
  /** Where that live stayed the longest. */
  game?: string;
  at: number;
  peak?: number;
}

/** When each title was taken off the list, by its key. */
export type RemovedTitles = Readonly<Record<string, number>>;

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Every title that was live, the newest use of each one. Using a removed one again brings it back. */
export function usedTitles(
  lives: readonly LiveSummary[],
  removed: RemovedTitles,
): UsedTitle[] {
  const found = new Map<string, UsedTitle>();
  for (const live of [...lives].sort((a, b) => b.startedAt - a.startedAt)) {
    const title = live.title?.trim();
    if (!title || !wasLive(live)) continue;
    const key = plain(title);
    if (found.has(key) || live.startedAt <= (removed[key] ?? 0)) continue;
    found.set(key, {
      key,
      title,
      game: live.categories?.[0]?.name,
      at: live.startedAt,
      peak: live.viewers?.peak,
    });
  }
  return [...found.values()];
}

/** Nobody scrolls through years of lives: from here on, typing finds them. */
const MOST = 50;

/** The ones that change something in the fields, and that have every word of `typed`. */
export function titlesToOffer(
  used: readonly UsedTitle[],
  fields: { title: string; game: string },
  typed: string,
): UsedTitle[] {
  const words = plain(typed).split(" ");
  return used
    .filter(({ title, game = "" }) => {
      const text = plain(`${title} ${game}`);
      const there =
        title === fields.title.trim() && (!game || game === fields.game.trim());
      return !there && words.every((word) => text.includes(word));
    })
    .slice(0, MOST);
}

/** "ontem", "sexta" or the day. */
export function whenUsed(at: number, now: number, locale: Locale): string {
  const days = daysAgo(at, now);
  if (days < 2 || days > 6) return dayWords(at, now, locale);
  return new Intl.DateTimeFormat(formatTag(locale), { weekday: "long" })
    .format(at)
    .replace("-feira", "");
}

/** Room for this much is enough to open under the field. */
const ENOUGH = 180;
const GAP = 8;

interface Edges {
  top: number;
  bottom: number;
}

/** Which side of its field the list opens to and how tall it may get before it covers something. */
export function listRoom(
  field: Edges,
  free: Edges,
): { above: boolean; height: number } {
  const under = free.bottom - field.bottom - GAP * 2;
  const over = field.top - free.top - GAP * 2;
  const above = under < ENOUGH && over > under;
  return { above, height: Math.max(0, above ? over : under) };
}
