import { expect, it } from "vitest";
import { addressOf, CODE } from "./scripts";

const codeIn = (address: string) =>
  decodeURIComponent(address.slice(address.indexOf(",") + 1));

it("carries the code as it was written, and ends with the name that it goes by", () => {
  const code = "say('Olá, #1 & 100% \u{1f600}');\nthrow `${1 + 1}`;";
  const address = addressOf(code, CODE);
  expect(address).toMatch(/^data:text\/javascript;charset=utf-8,/);
  expect(address.endsWith(CODE)).toBe(true);
  expect(codeIn(address)).toBe(`${code}\n//# sourceURL=${CODE}`);
});

it("takes a code that a paste cut in the middle of an emoji", () => {
  expect(codeIn(addressOf("say('\ud83d')", CODE))).toContain("say('\ufffd')");
});
