import { describe, expect, it } from "vitest";
import { rehypeUnbrokenWords, splitAtHyphenated } from "./unbroken";

describe("words that stay on one line", () => {
  it("takes the hyphenated word with its punctuation", () => {
    expect(splitAtHyphenated("the same Wi-Fi, always")).toEqual([
      "the same ",
      "Wi-Fi,",
      " always",
    ]);
  });

  it("leaves negative numbers, dashes and long names alone", () => {
    for (const text of [
      "-14 is louder than -18",
      "before - after",
      "corneta-backup-antes-do-import.json",
    ])
      expect(splitAtHyphenated(text)).toEqual([text]);
  });

  it("wraps the word in the page and keeps the text the same", () => {
    const tree = {
      type: "root",
      children: [
        {
          type: "element",
          tagName: "p",
          children: [
            { type: "text", value: "A low-end PC and " },
            {
              type: "element",
              tagName: "code",
              children: [{ type: "text", value: "espeak-ng" }],
            },
          ],
        },
      ],
    };
    rehypeUnbrokenWords()(tree);
    expect(tree.children[0].children).toEqual([
      { type: "text", value: "A " },
      {
        type: "element",
        tagName: "span",
        properties: { className: ["whitespace-nowrap"] },
        children: [{ type: "text", value: "low-end" }],
      },
      { type: "text", value: " PC and " },
      {
        type: "element",
        tagName: "code",
        children: [{ type: "text", value: "espeak-ng" }],
      },
    ]);
  });
});
