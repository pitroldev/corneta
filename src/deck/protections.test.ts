import { describe, expect, it } from "vitest";
import { en } from "../lib/i18n/en";
import { es } from "../lib/i18n/es";
import { pt } from "../lib/i18n/pt";
import { PROTECTIONS } from "../lib/protections";
import { DECK_PROTECTIONS } from "./protections";

describe("protections on the phone", () => {
  it.each([
    ["Portuguese", pt],
    ["English", en],
    ["Spanish", es],
  ])("are the ones of the PC, with the same names, in %s", (_, dict) => {
    expect(DECK_PROTECTIONS.map(({ name }) => dict[name])).toEqual(
      PROTECTIONS.map(({ name }) => dict[name]),
    );
  });
});
