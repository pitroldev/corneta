export const LOCALES = ["pt-BR", "en", "es"] as const;
export type Locale = (typeof LOCALES)[number];

/** Visitors get English unless they signal Portuguese or Spanish. */
export const DEFAULT_LOCALE: Locale = "en";

// An explicit cookie preference must override automatic language negotiation.
export const LOCALE_COOKIE = "corneta.locale";

export const isLocale = (v: string): v is Locale =>
  (LOCALES as readonly string[]).includes(v);

// Portuguese pages keep their established unprefixed URLs; the root negotiates the
// language, so the Portuguese home has its own address.
export function localePath(locale: Locale, path = "/"): string {
  const clean = path === "/" ? "" : path.replace(/\/+$/, "");
  if (locale === "pt-BR") return clean || "/pt-BR";
  return `/${locale}${clean}`;
}

/** The same page's address in every language. */
export function languagePaths(
  hrefFor: (locale: Locale) => string,
): Record<Locale, string> {
  return Object.fromEntries(
    LOCALES.map((locale) => [locale, hrefFor(locale)]),
  ) as Record<Locale, string>;
}

export const LOCALE_LABEL: Record<Locale, string> = {
  "pt-BR": "Português",
  en: "English",
  es: "Español",
};

export const OG_LOCALE: Record<Locale, string> = {
  "pt-BR": "pt_BR",
  en: "en_US",
  es: "es_ES",
};

interface Preference {
  tag: string;
  q: number;
}

// RFC 9110 defaults q to 1; q=0 excludes a language rather than lowering its priority.
function parseAcceptLanguage(header: string): Preference[] {
  return header
    .split(",")
    .map((part): Preference | null => {
      const [tag, ...params] = part.trim().split(";");
      if (!tag) return null;
      const qParam = params
        .map((p) => p.trim())
        .find((p) => p.startsWith("q="));
      const q = qParam ? Number(qParam.slice(2)) : 1;
      if (!Number.isFinite(q) || q <= 0) return null;
      return { tag: tag.trim().toLowerCase(), q };
    })
    .filter((p): p is Preference => p !== null)
    .sort((a, b) => b.q - a.q);
}

function matchLocale(tag: string): Locale | null {
  const base = tag.split("-")[0];
  if (base === "pt") return "pt-BR";
  if (base === "en") return "en";
  if (base === "es") return "es";
  return null;
}

export function negotiateLocale(header: string | null | undefined): Locale {
  for (const { tag } of parseAcceptLanguage(header ?? "")) {
    if (tag === "*") return DEFAULT_LOCALE;
    const hit = matchLocale(tag);
    if (hit) return hit;
  }
  return DEFAULT_LOCALE;
}
