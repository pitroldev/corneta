import { describe, expect, it } from "vitest";
import type { PublishedEditorialDocument } from "./types";
import {
  indexText,
  normalizeEditorialSearch,
  sanitizeEditorialSearchQuery,
  searchPublishedEditorial,
} from "./search";

function document(
  title: string,
  summary: string,
  primaryQuery: string,
): PublishedEditorialDocument {
  return {
    href: `/guides/quality/${title.toLowerCase().replaceAll(" ", "-")}`,
    frontmatter: {
      title,
      summary,
      description: summary,
      primaryQuery,
      collection: "guides",
      category: "quality",
      slug: title.toLowerCase().replaceAll(" ", "-"),
      locale: "pt-BR",
    },
  } as PublishedEditorialDocument;
}

describe("editorial search", () => {
  const documents = [
    document(
      "Quanto upload é necessário para fazer multistream?",
      "Some o bitrate de todas as saídas.",
      "quanto upload precisa para multistream",
    ),
    document(
      "Por que minha live trava?",
      "Separe internet, GPU e encoder antes de mudar a qualidade.",
      "por que minha live trava OBS",
    ),
  ];

  it("ignores case, accents, and punctuation", () => {
    expect(normalizeEditorialSearch("  TRANSMISSÃO, estável! ")).toBe(
      "transmissao estavel",
    );
  });

  it("requires all terms and ranks by the most relevant field", () => {
    expect(searchPublishedEditorial(documents, "upload multistream")).toEqual([
      documents[0],
    ]);
    expect(searchPublishedEditorial(documents, "live encoder")).toEqual([
      documents[1],
    ]);
  });

  it("includes nested headings and normalized body excerpts from the public index", () => {
    const entry = {
      ...documents[0],
      source: "Ajuste a iluminação do cenário.",
      toc: [
        {
          id: "a",
          title: "Setup",
          level: 2 as const,
          children: [
            { id: "b", title: "Câmera", level: 3 as const, children: [] },
          ],
        },
      ],
    };
    const indexed = { ...entry, searchText: indexText(entry) };
    expect(searchPublishedEditorial([indexed], "camera iluminacao")).toEqual([
      indexed,
    ]);
  });
  it("indexes words after the 180th character while keeping the document budget", () => {
    const doc = {
      ...documents[0],
      source: "long ".repeat(60) + "authentication",
      toc: [],
    };
    const indexed = { ...doc, searchText: indexText(doc) };
    expect(searchPublishedEditorial([indexed], "authentication")).toEqual([
      indexed,
    ]);
    expect(
      indexText({
        ...doc,
        source: Array.from({ length: 1600 }, (_, i) => "token" + i).join(" "),
      }).length,
    ).toBeLessThanOrEqual(3200);
  });
  it("accepts only the first value and bounds query length", () => {
    expect(sanitizeEditorialSearchQuery(["  OBS  ", "upload"])).toBe("OBS");
    expect(sanitizeEditorialSearchQuery("x".repeat(200))).toHaveLength(120);
  });
});
