import type { I18n } from "./index";
import { makeFmt } from "./format";
import { interpolate, isLocale, pluralSuffix, type Locale } from "./locale";
import type { Dict, MessageKey } from "./pt";

export function buildI18n(locale: Locale, dict: Dict, fallback?: I18n): I18n {
  // A missing text shows its key: an error here would take the whole page down.
  const t: I18n["t"] = (key, vars) =>
    dict[key] === undefined && fallback
      ? fallback.t(key, vars)
      : interpolate(dict[key] ?? key, vars);
  return {
    locale,
    t,
    tp: (key, count, vars) =>
      fallback && !(key in dict) && !(key + "." + pluralSuffix(count) in dict)
        ? fallback.tp(key, count, vars)
        : interpolate(
            dict[`${key}.${pluralSuffix(count)}` as MessageKey] ??
              dict[key as MessageKey] ??
              key,
            { count, ...vars },
          ),
    fmt: makeFmt(locale),
  };
}

const REPORT_PARTS = {
  "pt-BR": () => Promise.all([import("./reports-pt"), import("./shared-pt")]),
  en: () => Promise.all([import("./reports-en"), import("./shared-en")]),
  es: () => Promise.all([import("./reports-es"), import("./shared-es")]),
};

async function loadReportMessages(locale: Locale) {
  const [part, common] = await REPORT_PARTS[locale]();
  return buildI18n(locale, { ...part.reports, ...common.shared } as Dict);
}

const cache = new Map<Locale, Promise<I18n>>();
export function loadI18n(locale: Locale) {
  if (!isLocale(locale))
    return Promise.reject(new Error("Unsupported report locale"));
  let result = cache.get(locale);
  if (!result) {
    result = loadReportMessages(locale);
    cache.set(locale, result);
    void result.catch(() => cache.delete(locale));
  }
  return result;
}
