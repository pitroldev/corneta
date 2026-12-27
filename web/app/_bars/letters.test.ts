import { describe, expect, it } from "vitest";
import { LOCALES, translator } from "../../lib/i18n";
import { BARS } from "./bars";
import { spell } from "./letters";

describe("the words that the bars spell", () => {
  const words = [
    "C|o|r|n|e|t|a",
    ...LOCALES.map((locale) => translator(locale)("price.word")),
  ];

  it.each(words)("gives %s one letter per bar, with a known width", (word) => {
    const { letters, sum } = spell(word);
    expect(letters).toHaveLength(BARS.length);
    for (const { text, wide } of letters) {
      expect([...text]).toHaveLength(1);
      expect(wide).toBeGreaterThan(0);
    }
    const last = letters.at(-1)!;
    expect(last.from + last.wide).toBeCloseTo(sum);
  });

  it("leaves a gap only between words", () => {
    const { letters } = spell("N|O |P|A|G|A|S");
    const gaps = letters
      .slice(1)
      .map(({ from }, i) => from - letters[i].from - letters[i].wide);
    expect(gaps.map((gap) => gap > 0.01)).toEqual([
      false,
      true,
      false,
      false,
      false,
      false,
    ]);
  });
});
