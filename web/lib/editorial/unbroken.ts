/** A word with a hyphen, short enough to fit on a line at any width. */
const HYPHENATED = /((?<!\S)(?=\S{3,24}(?!\S))[^\s-]+(?:-[^\s-]+)+)/u;

/** The text cut so that every odd piece is a word that must stay on one line. */
export const splitAtHyphenated = (text: string): string[] =>
  text.split(HYPHENATED);

interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

/** Browsers may end a line right after a hyphen, and a line that ends in "Wi-" reads as a mistake. */
export function rehypeUnbrokenWords() {
  const visit = (node: HastNode) => {
    if (node.tagName === "code") return;
    node.children = node.children?.flatMap((child): HastNode[] => {
      if (child.type !== "text" || !child.value) {
        visit(child);
        return [child];
      }
      const pieces = splitAtHyphenated(child.value);
      if (pieces.length === 1) return [child];
      return pieces
        .map((value, index): HastNode =>
          index % 2
            ? {
                type: "element",
                tagName: "span",
                properties: { className: ["whitespace-nowrap"] },
                children: [{ type: "text", value }],
              }
            : { type: "text", value },
        )
        .filter(({ value }) => value !== "");
    });
  };
  return visit;
}
