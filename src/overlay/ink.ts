/** Letters filled with more than one colour. */
import { el } from "./dom";
import { letters } from "./letters";
import type { FullLook } from "./options";

const EMOJI = /\p{RI}|\p{EPres}|\ufe0f/u;

function spare(node: Node): void {
  for (const child of [...node.childNodes]) {
    if (child.nodeType !== 3) {
      spare(child);
      continue;
    }
    const text = child.textContent ?? "";
    if (!EMOJI.test(text)) continue;
    const parts: (Node | string)[] = [];
    for (const letter of letters(text)) {
      const last = parts.length - 1;
      if (EMOJI.test(letter)) parts.push(el("span", "ov-emoji", letter));
      else if (typeof parts[last] === "string") parts[last] += letter;
      else parts.push(letter);
    }
    (child as ChildNode).replaceWith(...parts);
  }
}

/** Fills a text with the look's paint. Its emoji keep their own colours. */
export function paintInk(text: HTMLElement, { inkPaint }: FullLook): void {
  if (inkPaint === "plain") return;
  text.classList.add("ov-coat");
  spare(text);
}
