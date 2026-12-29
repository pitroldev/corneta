/** Sound at 160 kbps, added to every platform that gets a picture. */
const SOUND = 0.16;
/** The 20% that Corneta asks for on top of the sum. */
export const LEAST = 1.2;
const MOST = 1000;

/** What was typed, with a comma or a dot, in megabits per second. */
export function readMbps(typed: string): number {
  const number = Number(typed.trim().replace(",", "."));
  return Number.isFinite(number) ? Math.min(MOST, Math.max(0, number)) : 0;
}

/** For a field: `readMbps` finds the same number in it, so nothing is grouped or rounded away. */
export const writeMbps = (value: number, locale: string): string =>
  new Intl.NumberFormat(locale, {
    maximumFractionDigits: 3,
    useGrouping: false,
  }).format(value);

/** For reading: one decimal is as much as an estimate can promise. */
export const showMbps = (value: number, locale: string): string =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);

export const withSound = (video: number): number =>
  video > 0 ? video + SOUND : 0;

/** Rounded up, forgiving the dust that floating point leaves behind. */
const atLeast = (value: number) => Math.max(0, Math.ceil(value - 1e-6));

export const uploadFor = (total: number) => ({
  least: atLeast(total * LEAST),
  calm: [atLeast(total * 1.5), atLeast(total * 2)] as const,
});

export function answerFor(have: number, total: number) {
  if (have >= total * 1.5) return "plenty";
  if (have >= total * LEAST) return "fits";
  return have >= total ? "tight" : "over";
}
