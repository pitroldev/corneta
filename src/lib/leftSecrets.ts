/**
 * The credentials of what was deleted and can still come back. Corneta may close before that is
 * over, and they must not outlive it.
 */
const STORAGE_KEY = "corneta.secrets-to-forget";

export function leftSecrets(): string[] {
  try {
    const left: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(left)
      ? left.filter((id) => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

/** How many things that can still come back use each one: two profiles may share a platform. */
const held = new Map<string, number>();

export const isHeld = (id: string) => held.has(id);

/** Keeps a credential while what used it can still come back. */
export function holdSecret(id: string): void {
  held.set(id, (held.get(id) ?? 0) + 1);
  markSecret(id, true);
}

/** False while something else that can still come back uses it. */
export function releaseSecret(id: string): boolean {
  const others = (held.get(id) ?? 1) - 1;
  if (others > 0) held.set(id, others);
  else held.delete(id);
  return others <= 0;
}

export function markSecret(id: string, leaving: boolean): void {
  const left = leftSecrets().filter((other) => other !== id);
  if (leaving) left.push(id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(left));
  } catch {
    /* Without storage, only closing Corneta within these seconds leaves the credential behind. */
  }
}
