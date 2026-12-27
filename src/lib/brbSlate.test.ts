import { describe, expect, it } from "vitest";
import { inTwoLines } from "./brbSlate";

describe("the upright pause screen", () => {
  const letters = (text: string) => text.length;

  it("breaks the words where the lines are closest in width", () => {
    expect(inTwoLines("JÁ VOLTO", letters)).toEqual(["JÁ", "VOLTO"]);
    expect(inTwoLines("BE RIGHT BACK", letters)).toEqual(["BE RIGHT", "BACK"]);
    expect(inTwoLines("YA VUELVO", letters)).toEqual(["YA", "VUELVO"]);
  });

  it("keeps a single word on one line", () => {
    expect(inTwoLines("VOLTO", letters)).toEqual(["VOLTO"]);
  });
});
