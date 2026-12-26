import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_LOCALE,
  isLocale,
  resolveLocale,
  type LanguageSetting,
  type Locale,
  type Vars,
} from "./locale";
import { makeFmt, type Fmt } from "./format";
import type { Dict, MessageKey } from "./pt";
import { buildI18n } from "./core";

export * from "./locale";
export { makeFmt, fileStamp, type Fmt } from "./format";
export { bold, rich, strong } from "./rich";
export type { Dict, MessageKey };

/** Load only the active dictionary to keep translations out of the initial bundle. */
const MAIN_LOADERS = {
  "pt-BR": async () => {
    const [part, common] = await Promise.all([
      import("./main-pt"),
      import("./shared-pt"),
    ]);
    return { ...part.main, ...common.shared } as Dict;
  },
  en: async () => {
    const [part, common] = await Promise.all([
      import("./main-en"),
      import("./shared-en"),
    ]);
    return { ...part.main, ...common.shared } as Dict;
  },
  es: async () => {
    const [part, common] = await Promise.all([
      import("./main-es"),
      import("./shared-es"),
    ]);
    return { ...part.main, ...common.shared } as Dict;
  },
};
const DECK_LOADERS = {
  "pt-BR": async () => {
    const [part, common] = await Promise.all([
      import("./deck-pt"),
      import("./shared-pt"),
    ]);
    return { ...part.deck, ...common.shared } as Dict;
  },
  en: async () => {
    const [part, common] = await Promise.all([
      import("./deck-en"),
      import("./shared-en"),
    ]);
    return { ...part.deck, ...common.shared } as Dict;
  },
  es: async () => {
    const [part, common] = await Promise.all([
      import("./deck-es"),
      import("./shared-es"),
    ]);
    return { ...part.deck, ...common.shared } as Dict;
  },
};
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
  es: async () => {
    const [part, common] = await Promise.all([
      import("./reports-es"),
      import("./shared-es"),
    ]);
    return { ...part.reports, ...common.shared } as Dict;
  },
};

const LOOK_LOADERS = {
  "pt-BR": async () => (await import("./look-pt")).look as unknown as Dict,
  en: async () => (await import("./look-en")).look as unknown as Dict,
  es: async () => (await import("./look-es")).look as unknown as Dict,
};
const LOADERS = {
  main: MAIN_LOADERS,
  deck: DECK_LOADERS,
  reports: REPORTS_LOADERS,
  look: LOOK_LOADERS,
};
/** Parts of the app that add their own texts to the ones already loaded. */
const NESTED = ["reports", "look"];

export interface I18n {
  locale: Locale;
  t: (key: MessageKey, vars?: Vars) => string;
  /** Select one/other and interpolate count. */
  tp: (key: string, count: number, vars?: Vars) => string;
  fmt: Fmt;
}

/** Leave missing keys visible; the provider withholds children until their dictionary loads. */
const LOADING: I18n = {
  locale: DEFAULT_LOCALE,
  t: (key) => key,
  tp: (key) => key,
  fmt: makeFmt(DEFAULT_LOCALE),
};

const Ctx = createContext<I18n>(LOADING);

export function I18nProvider({
  language,
  scope = "main",
  children,
}: {
  scope?: keyof typeof LOADERS;
  language: LanguageSetting | undefined;
  children: ReactNode;
}) {
  const parent = useContext(Ctx);
  const locale = useMemo(() => {
    if (language === undefined) {
      try {
        const cached = localStorage.getItem("corneta.locale");
        if (cached && isLocale(cached)) return cached;
      } catch {
        /* Storage is optional in restricted webviews. */
      }
    }
    return resolveLocale(language);
  }, [language]);
  const [dict, setDict] = useState<{ locale: Locale; dict: Dict } | null>(null);

  useEffect(() => {
    let alive = true;
    void LOADERS[scope][locale]().then((d) => {
      if (alive) {
        if (!NESTED.includes(scope)) document.documentElement.lang = locale;
        setDict({ locale, dict: d });
        try {
          localStorage.setItem("corneta.locale", locale);
        } catch {
          /* Storage is optional in restricted webviews. */
        }
      }
    });
    return () => {
      alive = false;
    };
  }, [locale, scope]);

  const value = useMemo(
    () =>
      dict
        ? buildI18n(
            dict.locale,
            dict.dict,
            NESTED.includes(scope) ? parent : undefined,
          )
        : LOADING,
    [dict, parent, scope],
  );

  // Do not render raw keys while the requested dictionary loads.
  if (!dict) return null;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useI18n = (): I18n => useContext(Ctx);

export const useT = (): I18n["t"] => useContext(Ctx).t;
