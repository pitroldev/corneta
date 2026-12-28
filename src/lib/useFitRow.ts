import { useLayoutEffect, useRef } from "react";

/**
 * Keeps a bar on one line: its `data-fit` gains "1", then "1 2"… until everything fits, and the
 * children hide what each step can do without.
 */
export function useFitRow(steps: number) {
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = row.current!;
    const fit = () => {
      const taken: number[] = [];
      el.dataset.fit = "";
      while (taken.length < steps && el.scrollWidth > el.clientWidth) {
        taken.push(taken.length + 1);
        el.dataset.fit = taken.join(" ");
      }
    };
    fit();
    const size = new ResizeObserver(fit);
    size.observe(el);
    // Counts change inside the children, without a render of the bar.
    const content = new MutationObserver(fit);
    content.observe(el, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    void document.fonts.ready.then(fit);
    return () => {
      size.disconnect();
      content.disconnect();
    };
  }, [steps]);
  return row;
}
