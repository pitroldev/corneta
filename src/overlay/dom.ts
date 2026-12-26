import { PLATFORMS, TIP_SERVICES } from "../lib/platforms";
import type { ChatFragment } from "../lib/types";
import { chatProvider } from "../platforms";
import { luminance } from "./color";

/** Everything on these pages comes from strangers, so text is only ever set as text. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

const RESET = "*{margin:0;padding:0;box-sizing:border-box}";

const OWN_STYLE = "data-corneta";

/** Goes first, so CSS typed into the OBS source keeps winning. */
export function addStyle(body: HTMLElement, css: string): void {
  const root = body.getRootNode();
  const style = el("style");
  style.setAttribute(OWN_STYLE, "");
  style.textContent = RESET + css;
  (root instanceof ShadowRoot ? root : document.head).prepend(style);
}

/**
 * Makes everything that is not Corneta's win over its styles, however short its selectors are.
 * Browsers from before layers go on comparing selectors.
 */
export function yieldStyles(): void {
  if (!("CSSLayerBlockRule" in window)) return;
  for (const style of document.head.querySelectorAll(
    `style[${OWN_STYLE}=""]`,
  )) {
    style.setAttribute(OWN_STYLE, "layer");
    style.textContent = `@layer corneta{${style.textContent}}`;
  }
}

const SVG = "http://www.w3.org/2000/svg";

type Attributes = Record<string, string | number>;

export function setAll(node: Element, attributes: Attributes): void {
  for (const [name, value] of Object.entries(attributes))
    node.setAttribute(name, String(value));
}

export function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Attributes = {},
  ...children: Node[]
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG, tag);
  setAll(node, attributes);
  node.append(...children);
  return node;
}

export const drawing = (
  className: string,
  paths: readonly string[],
  attributes: Record<string, string>,
): SVGSVGElement =>
  svg(
    "svg",
    {
      viewBox: "0 0 24 24",
      "aria-hidden": "true",
      ...(className && { class: className }),
      ...attributes,
    },
    ...paths.map((d) => svg("path", { d })),
  );

export function httpsUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export const cssColor = (raw: unknown): string | null =>
  typeof raw === "string" && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw.trim())
    ? raw.trim()
    : null;

export interface PlatformMark {
  name: string;
  /** For dots and words over a dark game. */
  color: string;
  brand: string;
  icon: string;
}

const UNKNOWN = "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z";

/** Nothing for the services that only send alerts, as the ones for tips. */
export function platformColor(id: string | undefined): string | undefined {
  const chat = chatProvider(id ?? "");
  return chat?.overlayColor ?? chat?.color ?? PLATFORMS[id ?? ""]?.color;
}

export function platformMark(id: string | undefined): PlatformMark {
  const chat = chatProvider(id ?? "");
  const preset = PLATFORMS[id ?? ""];
  return {
    name: chat?.name ?? preset?.name ?? TIP_SERVICES[id ?? ""] ?? id ?? "",
    color: platformColor(id) ?? "#999999",
    brand: preset?.color ?? chat?.color ?? "#ffb323",
    icon: preset?.icon ?? chat?.icon ?? UNKNOWN,
  };
}

export const platformIcon = (mark: PlatformMark, className: string) =>
  drawing(className, [mark.icon], { fill: "currentColor" });

/** The platform's sign on its own colour. */
export function platformTile(id: string | undefined): HTMLElement {
  const mark = platformMark(id);
  const tile = el(
    "div",
    "glyph",
    drawing("", [mark.icon], {
      fill: luminance(mark.brand) > 0.4 ? "#0b0805" : "#ffffff",
    }),
  );
  tile.style.backgroundColor = mark.brand;
  return tile;
}

export function picture(
  url: string,
  text: string,
  className: string,
): HTMLImageElement {
  const image = el("img", className);
  image.src = url;
  image.alt = text;
  return image;
}

export interface FragmentOptions {
  gifs: boolean;
  links: "show" | "site" | "hide";
}

const PLAIN: FragmentOptions = { gifs: true, links: "show" };

function siteOf(url: string | undefined, text: string): string {
  try {
    return new URL(url ?? text).hostname.replace(/^www\./, "");
  } catch {
    return text;
  }
}

function piece(f: ChatFragment, options: FragmentOptions): Node | string {
  const text = f.text ?? "";
  const url = httpsUrl(f.url);
  switch (f.kind) {
    case "emote":
      return url ? picture(url, text, f.giant ? "emote giant" : "emote") : text;
    case "gif":
    case "sticker":
      return url && options.gifs ? picture(url, text, "gif") : text;
    case "cheer": {
      if (!url) return el("span", "cheer", text);
      const cheer = el(
        "span",
        "cheer",
        picture(url, text, "emote"),
        String(f.amount ?? ""),
      );
      const color = cssColor(f.color);
      if (color) cheer.style.color = color;
      return cheer;
    }
    case "mention":
      return el("span", "mention", text);
    case "link":
      return options.links === "show"
        ? text
        : options.links === "site"
          ? siteOf(f.url, text)
          : "•••";
    default:
      return text;
  }
}

/** A message's text, emotes and GIFs. */
export function fragmentNodes(
  message: { text?: string; fragments?: readonly ChatFragment[] },
  options: FragmentOptions = PLAIN,
): (Node | string)[] {
  const fragments = message.fragments?.length
    ? message.fragments
    : [{ kind: "text", text: message.text } as ChatFragment];
  const nodes: (Node | string)[] = [];
  for (let i = 0; i < fragments.length; i++) {
    const layers = [piece(fragments[i]!, options)];
    // Zero-width emotes stack over the emote before them.
    if (fragments[i]!.kind === "emote")
      while (fragments[i + 1]?.overlay)
        layers.push(piece(fragments[++i]!, options));
    nodes.push(layers.length > 1 ? el("span", "stack", ...layers) : layers[0]!);
  }
  return nodes;
}

/** Whether a message is only pictures, which some looks draw larger. */
export const onlyEmotes = (fragments: readonly ChatFragment[] | undefined) =>
  !!fragments?.length &&
  fragments.every(
    (f) => f.kind === "emote" || (f.kind === "text" && !f.text?.trim()),
  ) &&
  fragments.some((f) => f.kind === "emote");

export const prefersStillness = (): boolean =>
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;
