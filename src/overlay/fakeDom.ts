/** Enough of a page for tests to follow what the overlays put on it, with a clock they control. */
import { vi } from "vitest";

type Timing = { delay?: number; duration: number };

class FakeText {
  nodeType = 3;
  parent: FakeElement | null = null;
  constructor(public textContent: string) {}
  get parentNode() {
    return this.parent;
  }
  get previousSibling(): FakeElement | FakeText | null {
    return before(this);
  }
  remove() {
    this.parent?.nodes.splice(this.parent.nodes.indexOf(this), 1);
    this.parent = null;
  }
  replaceWith(...nodes: (FakeElement | FakeText | string)[]) {
    replace(this, nodes);
  }
}
const before = (node: FakeElement | FakeText) =>
  node.parent?.nodes[node.parent.nodes.indexOf(node) - 1] ?? null;
const asNode = (node: FakeElement | FakeText | string) =>
  typeof node === "string" ? new FakeText(node) : node;
function replace(
  node: FakeElement | FakeText,
  others: (FakeElement | FakeText | string)[],
) {
  for (const other of others) node.parent!.insertBefore(asNode(other), node);
  node.remove();
}

export class FakeElement extends EventTarget {
  [property: string]: unknown;
  nodeType = 1;
  localName = "";
  parent: FakeElement | null = null;
  nodes: (FakeElement | FakeText)[] = [];
  className = "";
  dataset: Record<string, string> = {};
  attributes: Record<string, string> = {};
  style: Record<string, unknown> = {
    setProperty: (name: string, value: string) => (this.style[name] = value),
  };
  /** A box that is moved plays its entrance again, so tests count how often each one was placed. */
  placed = 0;
  offsetWidth = 0;
  offsetHeight = 0;
  clientWidth = 0;
  clientHeight = 0;

  /** Whatever strangers write has to stay text. */
  set innerHTML(_: string) {
    throw new Error("The overlays must not parse markup.");
  }

  get children() {
    return this.nodes.filter((node) => node instanceof FakeElement);
  }
  get childNodes() {
    return this.nodes;
  }
  get parentNode() {
    return this.parent;
  }
  get parentElement() {
    return this.parent;
  }
  get previousSibling(): FakeElement | FakeText | null {
    return before(this);
  }
  get firstElementChild() {
    return this.children[0] ?? null;
  }
  get isConnected(): boolean {
    return this.parent ? this.parent.isConnected : !!this.root;
  }
  get textContent(): string {
    return this.nodes.map((node) => node.textContent).join("");
  }
  set textContent(text: string) {
    this.replaceChildren(text);
  }
  get classList() {
    const names = () => this.className.split(" ").filter(Boolean);
    return {
      contains: (name: string) => names().includes(name),
      add: (name: string) =>
        (this.className = [...new Set([...names(), name])].join(" ")),
      remove: (name: string) =>
        (this.className = names()
          .filter((other) => other !== name)
          .join(" ")),
    };
  }

  insertBefore(
    node: FakeElement | FakeText,
    before: FakeElement | FakeText | null,
  ) {
    node.remove();
    const at = before ? this.nodes.indexOf(before) : this.nodes.length;
    this.nodes.splice(at, 0, node);
    node.parent = this;
    if (node instanceof FakeElement) node.placed++;
  }
  append(...nodes: (FakeElement | FakeText | string)[]) {
    for (const node of nodes) this.insertBefore(asNode(node), null);
  }
  prepend(node: FakeElement) {
    this.insertBefore(node, this.children[0] ?? null);
  }
  replaceChildren(...nodes: (FakeElement | string)[]) {
    [...this.nodes].forEach((node) => node.remove());
    this.append(...nodes);
  }
  replaceWith(...nodes: (FakeElement | FakeText | string)[]) {
    replace(this, nodes);
  }
  remove() {
    this.parent?.nodes.splice(this.parent.nodes.indexOf(this), 1);
    this.parent = null;
  }
  hasChildNodes() {
    return this.nodes.length > 0;
  }
  /** Only by class, which is all the overlays ask for. */
  querySelectorAll(selector: string): FakeElement[] {
    const names = selector.split(", ").map((name) => name.slice(1));
    return this.children.flatMap((child) => [
      ...(names.some((name) => child.classList.contains(name)) ? [child] : []),
      ...child.querySelectorAll(selector),
    ]);
  }
  querySelector(selector: string) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  setAttribute(name: string, value: string) {
    if (name === "class") this.className = value;
    else this.attributes[name] = value;
  }
  getAttribute(name: string) {
    return (name === "class" ? this.className : this.attributes[name]) ?? null;
  }
  getAttributeNames() {
    return [...(this.className && ["class"]), ...Object.keys(this.attributes)];
  }
  hasAttribute(name: string) {
    return this.getAttributeNames().includes(name);
  }
  removeAttribute(name: string) {
    delete this.attributes[name];
  }
  toggleAttribute(name: string, on: boolean) {
    if (on) this.attributes[name] = "";
    else this.removeAttribute(name);
  }
  normalize() {
    this.nodes
      .filter((node) => node instanceof FakeText && !node.textContent)
      .forEach((node) => node.remove());
  }
  getRootNode() {
    return null;
  }
  animate(_frames: Keyframe[], timing: Timing) {
    const animation = {
      onfinish: null as (() => void) | null,
      cancel: () => clearTimeout(timer),
      effect: { getTiming: () => timing, target: this },
    };
    const timer = setTimeout(
      () => animation.onfinish?.(),
      (timing.delay ?? 0) + timing.duration,
    );
    return animation;
  }
}
class FakeVideo extends FakeElement {
  play = () => Promise.resolve();
}

/** Puts a page where the overlays look for one. Undo it with `vi.unstubAllGlobals()`. */
export function fakePage() {
  vi.useFakeTimers();
  const body = new FakeElement();
  body.root = true;
  const documentElement = { lang: "en" };
  const createElement = (tag: string) =>
    Object.assign(tag === "video" ? new FakeVideo() : new FakeElement(), {
      localName: tag,
    });
  vi.stubGlobal("document", {
    body,
    documentElement,
    head: new FakeElement(),
    createElement,
    createElementNS: (_space: string, tag: string) => createElement(tag),
    createTextNode: (text: string) => new FakeText(text),
  });
  vi.stubGlobal("ShadowRoot", class {});
  vi.stubGlobal("HTMLVideoElement", FakeVideo);
  vi.stubGlobal("requestAnimationFrame", (draw: () => void) =>
    setTimeout(draw, 16),
  );
  vi.stubGlobal("cancelAnimationFrame", clearTimeout);
  return {
    documentElement,
    /** The same page, as the overlays take it. */
    host: body as unknown as HTMLElement,
    body,
    all: (name: string) => body.querySelectorAll(`.${name}`),
  };
}
