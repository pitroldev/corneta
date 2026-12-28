import type { Fmt } from "./i18n/format";
import { formatTag, LOCALES, type Locale } from "./i18n/locale";

const DAY = 86_400_000;

const STYLES = {
  short: { day: "2-digit", month: "2-digit" },
  shortYear: { day: "2-digit", month: "2-digit", year: "2-digit" },
  fullYear: { day: "2-digit", month: "2-digit", year: "numeric" },
  long: { day: "numeric", month: "long" },
  longYear: { day: "numeric", month: "long", year: "numeric" },
  words: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

const formatters = new Map<string, Intl.DateTimeFormat>();
function write(at: number, locale: Locale, style: keyof typeof STYLES) {
  const tag = formatTag(locale);
  const key = `${tag} ${style}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(tag, STYLES[style]);
    formatters.set(key, formatter);
  }
  return formatter.format(at);
}

const near = (days: number, locale: Locale) =>
  new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-days, "day");

const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);

/** Calendar days since then; a day with a clock change does not last 24 hours. */
export const daysAgo = (at: number, now: number) =>
  Math.round((midnight(now) - midnight(at)) / DAY);

const thisYear = (at: number, now: number) =>
  new Date(at).getFullYear() === new Date(now).getFullYear();

/** "26/12", with the year once it is another one. */
export const shortDay = (at: number, now: number, locale: Locale) =>
  write(at, locale, thisYear(at, now) ? "short" : "shortYear");

/** "26 de dezembro", with the year once it is another one. */
export const longDay = (at: number, now: number, locale: Locale) =>
  write(at, locale, thisYear(at, now) ? "long" : "longYear");

/** "hoje", "ontem" or the day in words. */
export function dayWords(at: number, now: number, locale: Locale): string {
  const days = daysAgo(at, now);
  return days === 0 || days === 1
    ? near(days, locale)
    : longDay(at, now, locale);
}

/** "1h04", or the seconds of what did not last a minute. */
export const lasted = (seconds: number, fmt: Pick<Fmt, "dur">): string =>
  seconds < 60 ? `${Math.floor(seconds)}s` : fmt.dur(seconds);

/** Every way a person may type a day: numbers as this language writes them, words in all of them. */
export function daySearchWords(
  at: number,
  now: number,
  locale: Locale,
): string[] {
  const numbers = [
    write(at, locale, "shortYear"),
    write(at, locale, "fullYear"),
  ];
  const days = daysAgo(at, now);
  return [
    ...numbers,
    ...numbers.map((day) => day.replace(/\b0(?=\d)/g, "")),
    ...LOCALES.map((one) => write(at, one, "words")),
    ...(days >= 0 && days <= 2 ? LOCALES.map((one) => near(days, one)) : []),
  ];
}
