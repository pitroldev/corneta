import { describe, expect, it } from "vitest";
import { LOCALES } from "../../../../lib/i18n/locale";
import { SURFACES } from "../../../../overlay/look";
import { inLanguage, slotsBy } from "../../../../overlay/code/slots";
import { readProblems } from "./problems";
import { has, PARTS_OF, RECIPES, toggled, written } from "./recipes";
import { pageFrom, SCRIPTS, STARTERS, type Starter } from "./starters";

const text = () => "";

describe.each(SURFACES)("the ready-made code of the %s", (surface) => {
  const slots = slotsBy(surface);
  const known = (name: string) => slots.has(name);

  const starters: readonly Starter[] = STARTERS[surface];
  it.each([...starters])("starts from $id with words it knows", (starter) => {
    for (const lang of LOCALES) {
      const page = pageFrom(starter, surface, lang, text);
      expect(readProblems({ use: "html", html: page }, known)).toEqual([]);
      // The editor offers these words in the language of the app.
      for (const code of [page.html ?? "", page.css ?? ""])
        for (const [word] of code.matchAll(/\{[\p{L}_][\p{L}\d_]*\}/gu))
          expect(inLanguage(word, surface, lang), starter.id).toBe(word);
      expect(() => new Function(page.js ?? "")).not.toThrow();
    }
  });

  it("has an example of a script that at least can be read", () => {
    expect(() => new Function(SCRIPTS[surface])).not.toThrow();
  });

  it("puts each recipe in and takes it out, whatever else is there", () => {
    const all = RECIPES[surface].map((recipe) =>
      written(recipe, (id) => `note ${id}`, 'Death "1"'),
    );
    const mine = ".mine {\n  color: red;\n}";
    let code = mine;
    for (const recipe of all) {
      expect(recipe).not.toContain("[[");
      code = toggled(code, recipe);
      expect(has(code, recipe)).toBe(true);
    }
    const imports = code.lastIndexOf("@import");
    if (imports >= 0) expect(imports).toBeLessThan(code.indexOf("{"));
    for (const recipe of all) {
      code = toggled(code, recipe);
      expect(has(code, recipe)).toBe(false);
    }
    expect(code).toBe(mine);
  });

  it("names each part once", () => {
    const parts = Object.values(PARTS_OF[surface]);
    expect(new Set(parts).size).toBe(parts.length);
  });
});
