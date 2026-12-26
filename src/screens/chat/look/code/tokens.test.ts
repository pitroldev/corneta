import { describe, expect, it } from "vitest";
import { linesOf, typosIn, type Language } from "./tokens";

const known = (name: string) => name === "nome";
const inks = (code: string, language: Language, strict = false) =>
  linesOf(code, language, { known, strict })
    .flat()
    .filter(({ ink }) => ink)
    .map(({ text, ink }) => `${ink}:${text}`);

describe("the colours of code", () => {
  it("loses nothing of what was written", () => {
    const pages: [string, Language][] = [
      [
        '<p class="a > b">{nome}</p>\n<style>\np { color: red }\n</style>',
        "html",
      ],
      ["<script>\nif (a < b) x('</p>')\n</script><b", "html"],
      ["a { b: c }\n\n/* open", "css"],
      ["const a = `b\n${c}`; // d\n'open", "js"],
      ['{ "a": 1, /* b */ "c": [true] }', "json"],
      ["", "html"],
      ["\n\n", "css"],
    ];
    for (const [code, language] of pages)
      expect(
        linesOf(code, language, { known })
          .map((line) => line.map(({ text }) => text).join(""))
          .join("\n"),
      ).toBe(code);
  });

  it("tells tags, attributes and words apart", () => {
    expect(inks('<b title="oi {nome}">{nome}</b>', "html")).toEqual([
      "tag:<b",
      "name:title",
      'string:"oi ',
      "word:{nome}",
      'string:"',
      "tag:>",
      "word:{nome}",
      "tag:</b",
      "tag:>",
    ]);
  });

  it("reads styles and scripts inside the page in their own language", () => {
    const found = inks(
      "<style>p{color:red}</style><script>const a = 1</script>",
      "html",
    );
    expect(found).toContain("name:color");
    expect(found).toContain("keyword:const");
    expect(found).toContain("tag:</script");
  });

  it("reads a script that holds a piece of page as a page", () => {
    const found = inks(
      '<script type="text/template" id="x"><b>{nome}</b></script><script type="text/javascript">let a</script><p>{nome}</p>',
      "html",
    );
    expect(found).toContain("tag:<b");
    expect(found.filter((piece) => piece === "word:{nome}")).toHaveLength(2);
    expect(found).toContain("keyword:let");
    expect(found[found.length - 1]).toBe("tag:>");
  });

  it("knows a property from a selector", () => {
    expect(inks("a:hover{color:#fff;--x:2px}", "css")).toEqual([
      "name:color",
      "number:#fff",
      "name:--x",
      "number:2px",
    ]);
    expect(inks(".msg:last-child {\n  top: 1em\n}", "css")).toEqual([
      "tag:.msg",
      "name:top",
      "number:1em",
    ]);
    expect(inks("b{color:{nome};top:0}", "css")).toEqual([
      "name:color",
      "word:{nome}",
      "name:top",
      "number:0",
    ]);
  });

  it("points at words that stand for nothing, but not at code", () => {
    const page =
      "<p>{nome} {nmoe}</p><style>{nada}</style><script>({nada})</script>{nmoe}";
    expect(typosIn(page, known)).toEqual(["{nmoe}"]);
    expect(inks(page, "html")).not.toContain("typo:{nmoe}");
  });

  it("stays quick on a theme written in a single line", () => {
    const code = "a{b:c}".repeat(30_000);
    const start = performance.now();
    linesOf(code, "css", { known });
    linesOf(`<p>${"<b x='".repeat(4000)}`, "html", { known });
    expect(performance.now() - start).toBeLessThan(1500);
  });
});
