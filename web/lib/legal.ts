import { languagePaths, localePath, type Locale } from "./i18n/locale";

export const LEGAL_OPERATOR = "PCL DE SOUZA TECNOLOGIA";
export const LEGAL_CNPJ = "44.638.580/0001-12";

/** Copyright ownership is distinct from the legal operator. */
export const LEGAL_AUTHOR = "Petro Cardoso";

export const LEGAL_CONTACT = "contact@corneta.live";

export const LEGAL_VENUE = "Rio de Janeiro, RJ";

export const LEGAL_HOST = "Vercel Inc.";

// Informational revision date, not an acceptance reset. Keep labels static for SSR.
export const LEGAL_UPDATED_ISO = "2026-12-25";
export const LEGAL_UPDATED_LABEL_PT = "25 de dezembro de 2026";
export const LEGAL_UPDATED_LABEL_EN = "December 25, 2026";
export const LEGAL_UPDATED_LABEL_ES = "25 de diciembre de 2026";

// The terms and the privacy policy keep their own dates; neither is the telemetry notice version.
export const TERMS_UPDATED_ISO = "2026-12-25";
export const TERMS_UPDATED_LABEL_PT = "25 de dezembro de 2026";
export const TERMS_UPDATED_LABEL_EN = "December 25, 2026";
export const TERMS_UPDATED_LABEL_ES = "25 de diciembre de 2026";

// Mirror src/lib/legal.ts; change only for material terms that require renewed acceptance.
export const LEGAL_ACCEPT_VERSION = "2026-08-01";

// Unprefixed Portuguese paths are public contracts used by the installed desktop app.
export const LEGAL_ROUTES = {
  privacy: "/legal/privacy",
  terms: "/legal/terms-of-use",
} as const;

export function legalHref(
  locale: Locale,
  doc: keyof typeof LEGAL_ROUTES,
): string {
  return localePath(locale, LEGAL_ROUTES[doc]);
}

export function legalAlternates(doc: keyof typeof LEGAL_ROUTES) {
  return {
    ...languagePaths((locale) => legalHref(locale, doc)),
    "x-default": legalHref("en", doc),
  };
}
