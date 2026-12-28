/** What the engine dated, by its date. */
const seen = new Map<number, number>();

/**
 * Takes the word of the engine for how long ago one of its dates was. The date alone tells another
 * time when the clock of the computer was set before this page opened.
 */
export function heardAgo(date?: number | null, agoMs?: number): void {
  if (date && agoMs !== undefined && !seen.has(date))
    seen.set(date, performance.now() - agoMs);
}

/**
 * When something the engine dated happened, on the clock of this page. Setting the clock of the
 * computer in the middle of it changes nothing.
 */
export function onPageClock(date: number): number {
  const known = seen.get(date);
  if (known !== undefined) return known;
  const at = performance.now() - Math.max(0, Date.now() - date);
  seen.set(date, at);
  return at;
}
