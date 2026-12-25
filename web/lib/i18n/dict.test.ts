import { describe, expect, it } from "vitest";
import { pt } from "./pt";
import { en } from "./en";
import { es } from "./es";

const VAR_RE = /\{(\w+)\}/g;
const varsOf = (text: string) =>
  [...text.matchAll(VAR_RE)].map((m) => m[1]).sort();

const entries = (dict: object) => Object.entries(dict) as [string, string][];

const TRANSLATIONS = { en, es };

describe("site dictionaries", () => {
  it.each(Object.entries(TRANSLATIONS))(
    "have exactly the same keys in pt and %s",
    (_, dict) => {
      expect(Object.keys(dict).sort()).toEqual(Object.keys(pt).sort());
    },
  );

  it.each(Object.entries(TRANSLATIONS))(
    "use matching placeholders in pt and %s",
    (_, dict) => {
      const mismatched = (Object.keys(pt) as (keyof typeof pt)[]).filter(
        (key) => varsOf(pt[key]).join(",") !== varsOf(dict[key]).join(","),
      );
      expect(mismatched).toEqual([]);
    },
  );

  it("contain no empty messages", () => {
    const empty = [...entries(pt), ...entries(en), ...entries(es)]
      .filter(([, text]) => text.trim() === "")
      .map(([key]) => key);
    expect(empty).toEqual([]);
  });

  it("do not leak Portuguese into English copy", () => {
    const ACCENT = /[áàâãéêíóôõúüçÁÀÂÃÉÊÍÓÔÕÚÜÇ]/;
    const PORTUGUESE_TERMS = ["JÁ VOLTO", "BORA AO VIVO", "BORA", "Mesa"];
    const leaked = entries(en)
      .filter(([, text]) => {
        const withoutBrand = text.replace(/Corneta/g, "");
        return (
          ACCENT.test(withoutBrand) ||
          PORTUGUESE_TERMS.some((x) => withoutBrand.includes(x))
        );
      })
      .map(([key]) => key);
    expect(leaked).toEqual([]);
  });

  it("do not leak Portuguese or regional Spanish into Spanish copy", () => {
    const PORTUGUESE =
      /[ãõçâêôàÃÕÇÂÊÔÀ]|\b(voc[eê]|n[aã]o|uma|pra|pro|voltar|baixar|celular)\b/i;
    const REGIONAL =
      /\b(vosotros|ustedes|vos|ordenador(es)?|computadoras?|v[ií]deo?s? en directo|vídeos?|pinchar?|chequear)\b/i;
    const leaked = entries(es)
      .filter(([, text]) => PORTUGUESE.test(text) || REGIONAL.test(text))
      .map(([key]) => key);
    expect(leaked).toEqual([]);
  });

  it("open every Spanish question and exclamation", () => {
    const unbalanced = entries(es)
      .filter(
        ([, text]) =>
          text.split("¿").length !== text.split("?").length ||
          text.split("¡").length !== text.split("!").length,
      )
      .map(([key]) => key);
    expect(unbalanced).toEqual([]);
  });

  it("do not leak internal terminology into public copy", () => {
    const INTERNAL_TERMS =
      /\b(lat[ãa]o|breu|compositor|splicer|bomba|slate|ndjson|schemaVersion|halftone)\b/i;
    const leaked = [...entries(pt), ...entries(en), ...entries(es)]
      .filter(([, text]) => INTERNAL_TERMS.test(text))
      .map(([key]) => key);
    expect(leaked).toEqual([]);
  });
});
