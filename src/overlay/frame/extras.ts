/** What a theme puts among the lines of its chat, which nobody else would ever take away. */

export function trackExtras() {
  const known = new WeakSet<Node>();
  return {
    /** What was there from the start, and what comes with each line. */
    know: (nodes: Iterable<Node>) => {
      for (const node of nodes) known.add(node);
    },
    /** Takes a line away with the separator, or the quoted message, that the theme put before it. */
    takeAway(line: ChildNode) {
      for (
        let extra = line.previousSibling;
        extra && !known.has(extra);
        extra = line.previousSibling
      )
        extra.remove();
      line.remove();
    },
  };
}
