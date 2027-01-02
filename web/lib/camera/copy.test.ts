import { describe, expect, it } from "vitest";
import { main as en } from "../../../src/lib/i18n/main-en";
import { main as es } from "../../../src/lib/i18n/main-es";
import { main as pt } from "../../../src/lib/i18n/main-pt";
import { LOCALES } from "../i18n/locale";
import { cameraCopy } from "./copy";

const APP: Record<(typeof LOCALES)[number], Record<string, string>> = {
  "pt-BR": pt,
  en,
  es,
};

describe("what the phone page says", () => {
  it.each(LOCALES)("names the controls of the app in %s", (locale) => {
    const app = APP[locale];
    const copy = cameraCopy(locale);
    expect(copy.title).toBe(app["settings.camera.name"]);
    for (const name of [
      "sidebar.settings",
      "settings.topic.phone",
      "settings.deck.pair.cta",
    ])
      expect(copy.unlinked.body).toContain(app[name]);
    // The window with the QR tells the streamer which button comes next on the phone.
    expect(app["settings.camera.qr.step3"]).toContain(copy.start);
  });
});
