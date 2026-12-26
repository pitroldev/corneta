import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakePage, type FakeElement } from "../fakeDom";
import {
  asAddress,
  asScript,
  asStyle,
  fill,
  put,
  tame,
  type Slot,
} from "./fill";

beforeEach(() => void fakePage());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Tries to get out of a tag, an attribute, a string, a style and a template, all at once. */
const HOSTILE =
  "\"'`><img src=x onerror=alert(1)>{message}${alert(1)}\\3c ;}</style></script>";

function h(
  tag: string,
  attributes: Record<string, string> = {},
  ...children: (FakeElement | string)[]
): FakeElement {
  const node = document.createElement(tag) as unknown as FakeElement;
  for (const [name, value] of Object.entries(attributes))
    node.setAttribute(name, value);
  node.append(...children);
  return node;
}

const filled = (
  root: FakeElement,
  slots: Record<string, Slot>,
  hide?: boolean,
) => fill(root as unknown as Element, (name) => slots[name], hide);

describe("filling the streamer's code with what viewers write", () => {
  it("keeps it text where the code asked for text", () => {
    const line = h("b", {}, "[{name}] {name}");
    filled(line, { name: { text: HOSTILE }, message: { text: "secret" } });
    expect(line.children).toEqual([]);
    expect(line.textContent).toBe(`[${HOSTILE}] ${HOSTILE}`);
  });

  it("leaves no way out of a style", () => {
    const styled = h("p", {
      style: "background: url('{name}'); color: {name}",
    });
    const sheet = h("style", {}, ".a::after { content: '{name}' }");
    filled(styled, { name: { text: HOSTILE } });
    filled(sheet, { name: { text: HOSTILE } });
    const inside = (code: string, before: string, after: string) => {
      expect(code.startsWith(before) && code.endsWith(after), code).toBe(true);
      return code.slice(before.length, code.length - after.length);
    };
    const escaped = asStyle({ text: HOSTILE });
    expect(escaped).toMatch(/^(?:[\p{L}\p{N}_-]|\\[0-9a-f]+ )+$/u);
    expect(
      inside(styled.getAttribute("style")!, "background: url('", escaped),
    ).toBe(`${escaped}'); color: `);
    expect(inside(sheet.textContent, ".a::after { content: '", "' }")).toBe(
      escaped,
    );
  });

  it("stays in the string of a script, whatever quotes it uses", () => {
    const code = put(
      "return ['{name}', \"{name}\", `{name}`, `${name}`]",
      (name) => (name === "name" ? { text: HOSTILE } : undefined),
      asScript,
    );
    const run = new Function("name", code) as (name: string) => string[];
    const [mine, ...texts] = run("mine").reverse();
    expect(mine).toBe("mine");
    for (const text of texts) {
      // What a script writes into the page is still not markup.
      expect(text).not.toMatch(/[<>"'`]/);
      const read = text.replace(/&#(\d+);/g, (_, code) =>
        String.fromCharCode(Number(code)),
      );
      expect(read).toBe(HOSTILE);
    }
  });

  it("makes no address that runs", () => {
    const link = h("a", {
      href: "{name}",
      onclick: "say('{name}')",
      "data-name": "{name}",
    });
    filled(link, { name: { text: "javascript:alert(1)" } });
    expect(link.getAttribute("href")).toBe("javascript%3Aalert(1)");
    expect(link.getAttribute("onclick")).toBe(
      "say('javascript:alert\\u00281\\u0029')",
    );
    expect(link.getAttribute("data-name")).toBe("javascript:alert(1)");
    expect(asAddress({ text: "\ud800 a" })).toBe("%EF%BF%BD%20a");
    expect(asAddress({ text: "", url: "https://a.b/c d" })).toBe(
      "https://a.b/c d",
    );
  });

  it("does not let an event of the page carry a tag", () => {
    expect(tame("<b> < 3 </b> <3 <!-- <?")).toBe(
      "<\u200bb> < 3 <\u200b/b> <3 <\u200b!-- <\u200b?",
    );
  });

  it("puts pictures among words, and what Corneta made as it is", () => {
    const picture = h("img");
    const line = h("p", { style: "color: {color}" }, "{name}: {message}!");
    filled(line, {
      name: { text: "maria" },
      color: { text: "#ff0000", made: true },
      message: {
        text: "oi Kappa",
        nodes: () => ["oi ", picture as unknown as Node],
      },
    });
    expect(line.getAttribute("style")).toBe("color: #ff0000");
    expect(line.textContent).toBe("maria: oi !");
    expect(line.children).toEqual([picture]);
  });

  it("leaves alone words it does not know", () => {
    const line = h("p", { title: "{nada}" }, "{nada} {name}");
    filled(line, { name: { text: "maria" } });
    expect(line.getAttribute("title")).toBe("{nada}");
    expect(line.textContent).toBe("{nada} maria");
  });

  it("hides what has nothing to show, and brings it back", () => {
    const quote = h("i", {}, "{reply}");
    const around = h("small", {}, quote);
    const card = h("div", {}, around, h("b", {}, "{name}"));
    const slots = { name: { text: "maria" }, reply: { text: "" } };
    const update = filled(card, slots, true);
    expect(around.hasAttribute("hidden")).toBe(true);
    expect(card.hasAttribute("hidden")).toBe(false);
    slots.reply.text = "ana: oi";
    update();
    expect(around.hasAttribute("hidden")).toBe(false);
    expect(card.textContent).toBe("ana: oimaria");
  });
});
