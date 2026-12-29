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

  it("brings the article that has the words", () => {
    expect(searchPublishedEditorial(documents, "upload multistream")).toEqual([
      documents[0],
    ]);
    expect(searchPublishedEditorial(documents, "live encoder")).toEqual([
      documents[1],
    ]);
  });

  it("finds a whole sentence by its telling words, whatever their ending", () => {
    expect(
      searchPublishedEditorial(documents, "a minha live fica travando"),
    ).toEqual([documents[1]]);
    expect(searchPublishedEditorial(documents, "quantos uploads")).toEqual([
      documents[0],
    ]);
  });

  it("ignores a word that no article has, unless there is nothing else", () => {
    expect(searchPublishedEditorial(documents, "upload zoado")).toEqual([
      documents[0],
    ]);
    expect(searchPublishedEditorial(documents, "bolo de cenoura")).toEqual([]);
  });

  it("answers while a word is being typed", () => {
    expect(searchPublishedEditorial(documents, "mul")).toEqual([documents[0]]);
  });

  it("does not take a whole short word for the start of a longer one", () => {
    const mac = document("Corneta no Mac", "Baixe o DMG.", "corneta mac");
    const macro = document("Macros", "Teclas em sequência.", "macros de tecla");
    expect(searchPublishedEditorial([macro, mac], "mac")).toEqual([mac]);
  });

  it("puts the rare word above the one that is everywhere", () => {
    const list = ["Chat", "Clipe", "Título", "Chave"].map((name) =>
      document(`${name} da live`, "Para a sua live.", `${name} live`),
    );
    expect(searchPublishedEditorial(list, "clipe da live")[0]).toBe(list[1]);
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
