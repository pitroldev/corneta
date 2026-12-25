import { describe, expect, it } from "vitest";
import { pt } from "./pt";
import { en } from "./en";
import { es } from "./es";

// TypeScript checks dictionary keys but not matching placeholders inside translated values.

const VAR_RE = /\{(\w+)\}/g;
const varsOf = (text: string) =>
  [...text.matchAll(VAR_RE)].map((m) => m[1]).sort();

const entries = (dict: object) => Object.entries(dict) as [string, string][];
const keys = Object.keys(pt) as (keyof typeof pt)[];
const all = [...entries(pt), ...entries(en), ...entries(es)];

describe.each([
  ["en", en],
  ["es", es],
])("the %s dictionary, next to the Portuguese one,", (_locale, dict) => {
  it("contains exactly the same keys", () => {
    expect(Object.keys(dict).sort()).toEqual([...keys].sort());
  });

  it("uses matching placeholders in each message", () => {
    const mismatched = keys
      .map((key) => ({
        key,
        pt: varsOf(pt[key]),
        translated: varsOf(dict[key]),
      }))
      .filter((row) => row.pt.join(",") !== row.translated.join(","));
    expect(mismatched).toEqual([]);
  });

  it("uses bold markup in both locales or neither", () => {
    const halfMarked = keys.filter(
      (key) => pt[key].includes("**") !== dict[key].includes("**"),
    );
    expect(halfMarked).toEqual([]);
  });
});

describe("dictionaries", () => {
  it("do not contain ICU syntax unsupported by interpolate", () => {
    const icu = all
      .filter(([, text]) => /\{\s*\w+\s*,/.test(text))
      .map(([key]) => key);
    expect(icu).toEqual([]);
  });

  it("close every bold marker", () => {
    const unbalanced = all
      .filter(([, text]) => (text.match(/\*\*/g)?.length ?? 0) % 2 !== 0)
      .map(([key]) => key);
    expect(unbalanced).toEqual([]);
  });

  it("contain no empty messages", () => {
    const empty = all
      .filter(([, text]) => text.trim() === "")
      .map(([key]) => key);
    expect(empty).toEqual([]);
  });

  it("do not leak Portuguese into English copy", () => {
    // Preserve proper-name accents such as São Paulo.
    const ACCENTED_CHARACTER = /[áàâãéêíóôõúüçÁÀÂÃÉÊÍÓÔÕÚÜÇ]/;
    const PORTUGUESE_TERMS = ["JÁ VOLTO", "BORA AO VIVO", "BORA", "Mesa"];
    const PROPER_NAMES = /Corneta|São Paulo/g;
    const leaked = entries(en)
      .filter(([, text]) => {
        const cleaned = text.replace(PROPER_NAMES, "");
        return (
          ACCENTED_CHARACTER.test(cleaned) ||
          PORTUGUESE_TERMS.some((x) => cleaned.includes(x))
        );
      })
      .map(([key]) => key);
    expect(leaked).toEqual([]);
  });

  it("do not leak Portuguese into Spanish copy", () => {
    // Spanish has no such letters, and these words exist only in Portuguese.
    const PORTUGUESE =
      /[ãõâêôàç]|(?<!\p{L})(?:você|não|live|bora|tela|chave)(?!\p{L})/iu;
    const leaked = entries(es)
      .filter(([, text]) =>
        PORTUGUESE.test(text.replace(VAR_RE, "").replaceAll("São Paulo", "")),
      )
      .map(([key, text]) => `${key}: ${text}`);
    expect(leaked).toEqual([]);
  });

  it("open every Spanish question and exclamation", () => {
    // "(!)" names the character that starts a chat command.
    const count = (text: string, mark: string) =>
      text.replace("(!)", "").split(mark).length - 1;
    const unopened = entries(es)
      .filter(
        ([, text]) =>
          count(text, "¿") !== count(text, "?") ||
          count(text, "¡") !== count(text, "!"),
      )
      .map(([key, text]) => `${key}: ${text}`);
    expect(unopened).toEqual([]);
  });

  // Reject internal design-system vocabulary in user-facing copy; see docs/VOICE-AND-TONE.md.
  it("do not expose internal vocabulary in user-facing copy", () => {
    const INTERNAL_VOCABULARY =
      /\b(lat[ãa]o|breu|compositor|splicer|bomba|slate|ndjson|schemaVersion|halftone)\b/i;
    const leaked = all
      .filter(([, text]) => INTERNAL_VOCABULARY.test(text))
      .map(([key]) => key);
    expect(leaked).toEqual([]);
  });
});
