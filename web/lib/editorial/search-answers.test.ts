import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { editorialCopy } from "../editorial-copy";
import type { Locale } from "../i18n";
import { parseEditorialSource } from "./parse";
import { editorialAssetManifestSchema } from "./schema";
import { indexText, searchPublishedEditorial } from "./search";
import type { PublishedEditorialDocument } from "./types";

const CONTENT = path.resolve(import.meta.dirname, "../../content");

const { assets } = editorialAssetManifestSchema.parse(
  JSON.parse(readFileSync(path.join(CONTENT, "assets/manifest.json"), "utf8")),
);

const articles = (locale: Locale) =>
  readdirSync(path.join(CONTENT, locale), { recursive: true })
    .map(String)
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => {
      const document = parseEditorialSource(
        readFileSync(path.join(CONTENT, locale, file), "utf8"),
        `${locale}/${file.replaceAll("\\", "/")}`,
        assets,
      ) as PublishedEditorialDocument;
      return { ...document, searchText: indexText(document) };
    });

/** What a person who does not know the terms would write, and the article that answers it. */
const ASKED: Record<Locale, Record<string, string>> = {
  "pt-BR": {
    "minha live fica travando": "why-stream-lags",
    "o jogo aparece preto no obs": "black-screen-no-sound",
    "como faço live na twitch e no youtube ao mesmo tempo":
      "twitch-youtube-simultaneously",
    "minha voz está baixa": "audio-level",
    "não consigo instalar": "install-and-update",
    "vou trocar de pc": "move-to-another-pc",
    "o obs fechou": "obs-closed-during-stream",
  },
  en: {
    "my stream keeps lagging": "why-stream-lags",
    "game shows black in obs": "black-screen-no-sound",
    "how to stream on twitch and youtube at the same time":
      "twitch-youtube-simultaneously",
    "my mic is too quiet": "audio-level",
    "can't install": "install-and-update",
    "new computer": "move-to-another-pc",
    "obs crashed": "obs-closed-during-stream",
  },
  es: {
    "mi stream se traba": "why-stream-lags",
    "el juego sale negro en obs": "black-screen-no-sound",
    "cómo transmitir en twitch y youtube al mismo tiempo":
      "twitch-youtube-simultaneously",
    "mi micrófono se oye bajo": "audio-level",
    "no puedo instalar": "install-and-update",
    "cambiar de pc": "move-to-another-pc",
    "se cerró obs": "obs-closed-during-stream",
  },
};

/** The articles behind the shortcuts of the search page, in the order in which they appear there. */
const SHORTCUTS = [
  ["black-screen-no-sound"],
  ["why-stream-lags"],
  ["blurry-stream"],
  ["streaming-keys-and-urls", "protect-stream-key"],
  ["phone-deck"],
] as const;

describe.each(["pt-BR", "en", "es"] as const)("search in %s", (locale) => {
  const documents = articles(locale);
  const first = (query: string) =>
    searchPublishedEditorial(documents, query)[0]?.frontmatter.slug;

  it.each(Object.entries(ASKED[locale]))("answers “%s”", (query, slug) => {
    expect(first(query)).toBe(slug);
  });

  it("opens each shortcut with the article about it", () => {
    const { topics } = editorialCopy(locale).search;
    expect(topics).toHaveLength(SHORTCUTS.length);
    topics.forEach((topic, index) => {
      expect(SHORTCUTS[index]).toContain(first(topic));
    });
  });
});
