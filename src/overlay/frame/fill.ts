/**
 * Fills code of the streamer with what viewers wrote. Whatever a viewer writes stays text in the
 * place the code asked for it, be it a line of HTML, a style, an address or a script.
 */
import { inScript } from "../code/slots";

export interface Slot {
  text: string;
  /** Made by Corneta, as a colour is, so it goes into the code as it is. */
  made?: boolean;
  /** For classes and `data-*`, which a name with spaces would break. */
  id?: string;
  /** For places that take pictures. */
  nodes?: () => readonly (Node | string)[];
  /** For `src` and the like. */
  url?: string;
}
/** Undefined leaves the word in the code, braces and all. */
export type Read = (name: string) => Slot | undefined;
export type How = (slot: Slot) => string;

const SLOT = /\{([\p{L}_][\p{L}\p{N}_-]*)\}/gu;

const hex = (char: string) => char.codePointAt(0)!.toString(16);

export const asText: How = ({ text }) => text;

/** CSS reads `\2f ` as one character of the name or string it is in. */
export const asStyle: How = ({ text, made, url }) =>
  made
    ? text
    : url
      ? url.replace(/[\s()'"\\]/g, "\\$&")
      : text.replace(/[^\p{L}\p{N}_-]/gu, (char) => `\\${hex(char)} `);

const asMarkup = (text: string) =>
  text.replace(/[&<>"'`]/g, (char) => `&#${char.charCodeAt(0)};`);

/** Escaped as HTML too, for scripts often write what they are given into the page. */
export const asScript: How = ({ text, made }) =>
  made
    ? text
    : asMarkup(text).replace(/[^\p{L}\p{N} _.,!?:;#&@-]/gu, (char) =>
        char
          .split("")
          .map((unit) => `\\u${hex(unit).padStart(4, "0")}`)
          .join(""),
      );

export const asAddress: How = ({ text, url }) =>
  url ?? encodeURIComponent(text.replace(/\p{Cs}/gu, "\ufffd"));

/** Text that a script may write into the page without making a tag of it. */
export const tame = (text: string): string =>
  text.replace(/<(?=[a-z/!?])/gi, "<\u200b");

const ADDRESSES =
  /^(?:src|srcset|href|xlink:href|poster|data|action|formaction|background)$/;

function howFor(attribute: string): How {
  if (attribute === "style") return asStyle;
  if (attribute.startsWith("on")) return asScript;
  if (attribute === "srcdoc") return ({ text }) => asMarkup(text);
  if (ADDRESSES.test(attribute)) return asAddress;
  return /^(?:class|id|for|name|data-.*)$/.test(attribute)
    ? ({ id, text }) => id ?? text
    : asText;
}
/** Elements whose content is code or plain letters, with no room for a picture. */
const CONTENTS: Record<string, How> = {
  style: asStyle,
  script: asScript,
  textarea: asText,
  title: asText,
  option: asText,
};

export function put(code: string, read: Read, how: How): string {
  const write = (part: string) =>
    part.replace(SLOT, (whole, name: string) => {
      const slot = read(name);
      return slot ? how(slot) : whole;
    });
  return how === asScript ? inScript(code, write) : write(code);
}

/**
 * Replaces every word between braces inside `root`, and returns what writes the current values again.
 * With `hide`, an element left without anything to show disappears.
 */
export function fill(root: Element, read: Read, hide = false): () => void {
  const updates: (() => void)[] = [];

  /** Runs now and again on every update, but only writes what changed. */
  function follow(make: () => string, write: (text: string) => void) {
    let last: string | undefined;
    const update = () => {
      const next = make();
      if (next !== last) write(next);
      last = next;
    };
    update();
    updates.push(update);
  }

  function attributes(element: Element) {
    for (const name of element.getAttributeNames()) {
      const code = element.getAttribute(name) ?? "";
      if (!code.includes("{")) continue;
      follow(
        () => put(code, read, howFor(name.toLowerCase())),
        (text) => element.setAttribute(name, text),
      );
    }
  }

  /** A word among others: what it stands for goes right before a mark that stays. */
  function hole(name: string, parent: Element): Text {
    const mark = document.createTextNode("");
    let shown: ChildNode[] = [];
    const draw = () => {
      const { text, nodes } = read(name) ?? { text: "" };
      for (const node of shown) node.remove();
      shown = (nodes?.() ?? [text]).map((node) =>
        typeof node === "string"
          ? document.createTextNode(node)
          : (node as ChildNode),
      );
      for (const node of shown) mark.parentNode!.insertBefore(node, mark);
      if (hide) vacate(parent);
    };
    let last: string | undefined;
    updates.push(() => {
      const next = read(name)?.text;
      if (next !== last) draw();
      last = next;
    });
    return mark;
  }

  /** Hides an element that has nothing in it, and whatever only had that element. */
  function vacate(element: Element) {
    let at: Element | null = element;
    while (at && at !== root) {
      const empty = [...at.childNodes].every((node) =>
        node.nodeType === 1
          ? (node as Element).hasAttribute("hidden")
          : node.nodeType !== 3 || !node.textContent?.trim(),
      );
      at.toggleAttribute("hidden", empty);
      at = at.parentElement;
    }
  }

  function words(node: Text, parent: Element) {
    const code = node.textContent ?? "";
    if (!code.includes("{")) return;
    const how = CONTENTS[parent.localName];
    if (how)
      return follow(
        () => put(code, read, how),
        (text) => (node.textContent = text),
      );
    const parts = code.split(SLOT);
    if (parts.length === 1) return;
    node.replaceWith(
      ...parts.map((part, i) =>
        i % 2 === 0 ? part : read(part) ? hole(part, parent) : `{${part}}`,
      ),
    );
  }

  (function walk(element: Element) {
    attributes(element);
    for (const child of [...element.childNodes])
      if (child.nodeType === 3) words(child as Text, element);
      else if (child.nodeType === 1) walk(child as Element);
  })(root);
  const update = () => updates.forEach((write) => write());
  update();
  return update;
}
