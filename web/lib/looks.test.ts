import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { look as appEn } from "../../src/lib/i18n/look-en";
import { look as appEs } from "../../src/lib/i18n/look-es";
import { look as appPt } from "../../src/lib/i18n/look-pt";
import { PRESETS } from "../../src/overlay/presets";
import { LOCALES, translator } from "./i18n";
import { lookName, LOOKS, lookSheet } from "./looks";

const APP: Record<(typeof LOCALES)[number], Record<string, string>> = {
  "pt-BR": appPt,
  en: appEn,
  es: appEs,
};

describe("overlay styles on the home page", () => {
  it.each(LOCALES)("carry the app's names in %s", (locale) => {
    const t = translator(locale);
    expect(LOOKS.map((look) => t(lookName(look)))).toEqual(
      LOOKS.map((look) => APP[locale][`look.preset.${look}`]),
    );
  });

  it.each(LOCALES)("count what the app has in %s", (locale) => {
    const t = translator(locale);
    for (const key of ["look.text", "content.features.overlay"] as const)
      expect(t(key)).toMatch(new RegExp(`\\b${PRESETS.length}\\b`));
  });

  it.each(LOCALES)("have a sheet for every style in %s", (locale) => {
    const missing = LOOKS.map((look) => lookSheet(locale, look)).filter(
      (src) =>
        !existsSync(fileURLToPath(new URL(`../public${src}`, import.meta.url))),
    );
    expect(missing).toEqual([]);
  });
});
