import type { I18n } from "./index";
import { makeFmt } from "./format";
import { interpolate, pluralSuffix, type Locale } from "./locale";
import type { Dict, MessageKey } from "./pt";

export function buildI18n(locale: Locale, dict: Dict, fallback?: I18n): I18n {
  const t: I18n["t"] = (key, vars) =>
    dict[key] === undefined && fallback
      ? fallback.t(key, vars)
      : interpolate(dict[key], vars);
  return {
    locale,
    t,
    tp: (key, count, vars) =>
      fallback && !(key in dict) && !(key + "." + pluralSuffix(count) in dict)
        ? fallback.tp(key, count, vars)
        : interpolate(
            dict[`${key}.${pluralSuffix(count)}` as MessageKey] ??
              dict[key as MessageKey],
            { count, ...vars },
          ),
    fmt: makeFmt(locale),
  };
}

const REPORTS_LOADERS = {
  "pt-BR": async () => {
    const [part, common] = await Promise.all([
      import("./reports-pt"),
      import("./shared-pt"),
    ]);
    return { ...part.reports, ...common.shared } as Dict;
  },
  en: async () => {
    const [part, common] = await Promise.all([
      import("./reports-en"),
      import("./shared-en"),
    ]);
    return { ...part.reports, ...common.shared } as Dict;
  },
};
const cache = new Map<Locale, Promise<I18n>>();
export function loadI18n(locale: Locale) {
  let result = cache.get(locale);
  if (!result) {
    result = REPORTS_LOADERS[locale]().then((dict) => buildI18n(locale, dict));
    cache.set(locale, result);
    void result.catch(() => cache.delete(locale));
  }
  return result;
}
