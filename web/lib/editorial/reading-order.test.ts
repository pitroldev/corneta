import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { EDITORIAL_COLLECTIONS } from "./constants";
import { inReadingOrder, READING_ORDER } from "./reading-order";
import type { EditorialCategory, EditorialCollection } from "./types";

const content = fileURLToPath(new URL("../../content/pt-BR", import.meta.url));

const article = (
  collection: EditorialCollection,
  category: EditorialCategory,
  slug: string,
) => ({ frontmatter: { collection, category, slug } });

describe("reading order", () => {
  it.each(EDITORIAL_COLLECTIONS)(
    "places every article of %s, once",
    (collection) => {
      const written = readdirSync(path.join(content, collection), {
        recursive: true,
        encoding: "utf8",
      })
        .filter((file) => file.endsWith(".mdx"))
        .map((file) => file.replaceAll("\\", "/").slice(0, -".mdx".length));

      expect([...READING_ORDER[collection]].sort()).toEqual(written.sort());
    },
  );

  it.each(EDITORIAL_COLLECTIONS)("keeps the topics of %s together", (name) => {
    const topics = READING_ORDER[name].map((address) => address.split("/")[0]);
    const runs = topics.filter((topic, index) => topic !== topics[index - 1]);
    expect(runs).toEqual([...new Set(topics)]);
  });

  it("puts help before guides, and an article it does not know last", () => {
    const guide = article("guides", "multistream", "what-is-multistream");
    const unknown = article("help", "getting-started", "not-listed-yet");
    const rehearsal = article("help", "getting-started", "rehearsal");
    const first = article("help", "getting-started", "first-stream");

    expect(inReadingOrder([guide, unknown, rehearsal, first])).toEqual([
      first,
      rehearsal,
      unknown,
      guide,
    ]);
  });
});
