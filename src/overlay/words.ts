import { overlay as en } from "../lib/i18n/overlay-en";
import { overlay as es } from "../lib/i18n/overlay-es";
import { overlay as pt } from "../lib/i18n/overlay-pt";
import {
  DEFAULT_LOCALE,
  interpolate,
  isLocale,
  type Locale,
  type Vars,
} from "../lib/i18n/locale";

const DICTS: Record<Locale, Record<keyof typeof pt, string>> = {
  "pt-BR": pt,
  en,
  es,
};

export type Say = (key: keyof typeof pt, vars?: Vars) => string;

export const wordsIn =
  (lang: Locale): Say =>
  (key, vars) =>
    interpolate(DICTS[lang][key], vars);

export const localeOf = (tag: string): Locale =>
  isLocale(tag) ? tag : DEFAULT_LOCALE;
