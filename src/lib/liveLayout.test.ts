import { describe, expect, it } from "vitest";
import { defaultConfig } from "./factory";
import { chatLetters } from "./liveLayout";

describe("the letters of the chat", () => {
  const { chatFontSize } = defaultConfig().settings;

  it("grow in the big window for whoever never chose a size", () => {
    expect(chatLetters(chatFontSize)).toBe(chatFontSize);
    expect(chatLetters(chatFontSize, true)).toBe(17);
    expect(chatLetters(undefined, true)).toBe(17);
  });

  it("stay as the streamer chose, bigger or smaller", () => {
    for (const chosen of [12, 13, 16, 17, 20]) {
      expect(chatLetters(chosen, true)).toBe(chosen);
      expect(chatLetters(chosen, false)).toBe(chosen);
    }
  });
});
