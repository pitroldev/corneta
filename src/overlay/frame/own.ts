/** Runs a page of the streamer: its HTML drawn once for each message, alert or counter. */
import type { ChatMessage } from "../../lib/types";
import { badgesOf, CHAT_BADGES, PLAIN_BADGE } from "../badges";
import type { Dress, Scene } from "../code/protocol";
import { slotsBy, VARIABLES, type SlotId } from "../code/slots";
import { palette, pick } from "../color";
import type { StreamCounter } from "../counter";
import {
  cssColor,
  el,
  fragmentNodes,
  platformIcon,
  platformMark,
} from "../dom";
import { fontStack } from "../fonts";
import { drawIcon } from "../icons";
import { letters } from "../letters";
import { rankOf } from "../person";
import { emojiPicture, logoPicture, pictureOf } from "./art";
import { fill, tame, type Slot } from "./fill";
import ownCss from "./own.css?inline";
import { runCode, runScripts, scriptsIn, splitLibraries } from "./scripts";
import { goOut, IDLE, putWhole, sheet, skipAhead, type Stage } from "./stage";

type Slots = Partial<Record<SlotId, Slot>>;

const made = (text: string): Slot => ({ text, made: true });

/** Puts the page where the controls of the style editor say, in their colours and letters. */
function around({ wear, place }: Dress): string {
  const down = place.at.startsWith("top")
    ? "flex-start"
    : place.at.startsWith("bottom")
      ? "flex-end"
      : "center";
  const [across, margin] = place.at.endsWith("left")
    ? ["flex-start", "0 auto 0 0"]
    : place.at.endsWith("right")
      ? ["flex-end", "0 0 0 auto"]
      : ["center", "0 auto"];
  const moved = place.x || place.y;
  return (
    `:root{${VARIABLES.accent}:${wear.accent};${VARIABLES.accent2}:${wear.accent2};` +
    `${VARIABLES.ink}:${wear.ink};${VARIABLES.font}:${fontStack(wear.font)};--size:${wear.size}px}` +
    `body{justify-content:${down};align-items:${across};margin:${margin};` +
    `width:${place.span}%;padding:${place.margin}px` +
    `${moved ? `;transform:translate(${place.x}px,${place.y}px)` : ""}}`
  );
}

interface Page {
  /** Styles and links, which are for the whole page wherever they were written. */
  head: Element[];
  scripts: HTMLScriptElement[];
  /** What is drawn for each thing to show. */
  item: DocumentFragment;
  /** What stays on the screen around the items, with a mark where they go. */
  rest?: DocumentFragment;
  mark?: Comment;
}

function read(html: string): Page {
  const { content } = Object.assign(document.createElement("template"), {
    innerHTML: html,
  });
  content
    .querySelectorAll("base, meta, title")
    .forEach((node) => node.remove());
  const head = [...content.querySelectorAll("style, link")];
  const scripts = scriptsIn(content);
  for (const node of [...head, ...scripts]) node.remove();
  const own = content.querySelector("template");
  if (!own) return { head, scripts, item: content };
  const mark = document.createComment("");
  own.replaceWith(mark);
  return { head, scripts, item: own.content, rest: content, mark };
}

/** One element for each thing to show, so it can be told apart and taken away. */
function make(item: DocumentFragment): HTMLElement {
  const parts = [...document.importNode(item, true).childNodes].filter(
    (node) =>
      node.nodeType === 1 || (node.nodeType === 3 && node.textContent?.trim()),
  );
  const [only] = parts;
  return parts.length === 1 && only instanceof HTMLElement
    ? only
    : el("div", "", ...parts);
}

const markOf = (platform: string | undefined): Slots => {
  const mark = platformMark(platform);
  return {
    platform: { text: platform ? mark.name : "", id: platform },
    logo: {
      text: platform ? mark.name : "",
      url: logoPicture(mark),
      ...(platform && { nodes: () => [platformIcon(mark, "logo")] }),
    },
  };
};

export async function openOwn(scene: Scene): Promise<Stage> {
  const { surface, lang, chat } = scene;
  const page = read(scene.html);
  const known = slotsBy(surface);
  const clock = new Intl.DateTimeFormat(lang, {
    hour: "2-digit",
    minute: "2-digit",
  });
  let dressed: Dress = scene;
  const base = sheet(ownCss + around(scene));
  document.head.append(...page.head);
  const own = sheet(scene.css);
  const put = (node: HTMLElement) =>
    page.mark ? page.mark.before(node) : document.body.append(node);

  /** Tells the page's own script what happened. False when it takes care of it. */
  const tell = (type: string, detail: object) =>
    document.dispatchEvent(
      new CustomEvent("corneta", {
        bubbles: true,
        cancelable: true,
        detail: { type, ...detail },
      }),
    );

  function build(slots: Slots, marks: Record<string, string | undefined>) {
    const root = make(page.item);
    for (const [name, value] of Object.entries(marks))
      if (value && !(name in root.dataset)) root.dataset[name] = value;
    if (slots.color) root.style.setProperty(VARIABLES.color, slots.color.text);
    if (marks.platform)
      root.style.setProperty(
        VARIABLES.platform,
        platformMark(marks.platform).color,
      );
    const update = fill(
      root,
      (name) => {
        const id = known.get(name);
        return id && (slots[id] ?? { text: "" });
      },
      true,
    );
    return { root, update };
  }

  function said(m: ChatMessage, at?: number) {
    const color =
      cssColor(m.color) ??
      pick(m.author ?? "", palette(dressed.wear.accent, dressed.wear.accent2));
    const badges =
      chat?.badges === false ? [] : badgesOf(m, CHAT_BADGES, PLAIN_BADGE);
    const slots: Slots = {
      name: { text: m.system ? "" : (m.author ?? "") },
      message: { text: m.text ?? "", nodes: () => fragmentNodes(m) },
      badges: {
        text: badges.map(({ textContent }) => textContent).join(" "),
        nodes: () => badges,
      },
      color: made(color),
      initial: { text: (letters(m.author ?? "")[0] ?? "").toUpperCase() },
      time: { text: Number.isFinite(at) ? clock.format(at) : "" },
      reply: { text: m.reply ? `${m.reply.author}: ${m.reply.text}` : "" },
      ...markOf(m.platform),
    };
    const role = rankOf(m);
    return {
      ...build(slots, {
        platform: m.platform,
        role,
        highlight: m.highlight,
        ...(m.system && { system: "yes" }),
      }),
      detail: {
        id: m.id,
        name: tame(m.author ?? ""),
        text: tame(m.text ?? ""),
        color,
        platform: m.platform,
        role,
        highlight: m.highlight,
        badges: m.badges ?? [],
        reply: m.reply && {
          name: tame(m.reply.author),
          text: tame(m.reply.text),
        },
      },
    };
  }

  const [libraries, scripts] = splitLibraries(page.scripts);
  const alone = surface === "alerts" || surface === "highlight";
  if (page.rest) document.body.append(page.rest);
  await runScripts(libraries);
  if (!alone) {
    await runScripts(scripts);
    await runCode(scene.js);
  }

  let shown: HTMLElement | null = null;
  /** The page runs from start to end for each alert, which its script finds on the screen. */
  async function show(type: string, root: HTMLElement, detail: object) {
    shown = root;
    await putWhole(root, () => put(root));
    for (const video of root.querySelectorAll("video"))
      video.play().catch(() => {});
    await runScripts(scripts);
    await runCode(scene.js);
    tell(type, { ...detail, element: root });
  }

  async function goAway(root: HTMLElement) {
    let taken = false;
    await goOut(
      root,
      () => {
        root.classList.add("leaving");
        taken = !tell("leave", { element: root });
      },
      () => taken,
    );
    root.remove();
  }

  const lines = new Map<number, { root: HTMLElement; timer?: number }>();
  function drop(key: number, slowly: boolean) {
    const line = lines.get(key);
    if (!line) return;
    lines.delete(key);
    clearTimeout(line.timer);
    if (slowly) void goAway(line.root);
    else line.root.remove();
  }
  /** Old lines leave when there are too many, or when the edge of the screen cuts them. */
  function trim() {
    for (const [key] of [...lines].slice(0, -chat!.max)) drop(key, false);
    const all = [...lines];
    const newest = all.pop()?.[1].root;
    if (!newest) return;
    const cut = (oldest: HTMLElement) => {
      const { clientWidth, clientHeight } =
        oldest.offsetParent ?? document.body;
      return (
        oldest.offsetTop < 0 ||
        oldest.offsetLeft < 0 ||
        newest.offsetTop + newest.offsetHeight > clientHeight ||
        (newest.offsetTop === oldest.offsetTop &&
          newest.offsetLeft + newest.offsetWidth > clientWidth)
      );
    };
    for (const [key, { root }] of all) {
      if (!cut(root)) return;
      drop(key, false);
    }
  }
  interface Box {
    root: HTMLElement;
    now: StreamCounter;
    update(): void;
  }
  const boxes = new Map<string, Box>();
  function draw(counter: StreamCounter): Box {
    const box = { now: counter } as Box;
    const slots: Slots = {
      get name() {
        return { text: box.now.name };
      },
      get value() {
        return { text: String(box.now.value) };
      },
      get icon() {
        const { icon } = box.now;
        return { text: icon, nodes: () => [drawIcon(icon, "icon")] };
      },
    };
    return Object.assign(box, build(slots, { icon: counter.icon }));
  }
  function change(at: Box, next: StreamCounter) {
    const before = at.now;
    at.now = next;
    at.update();
    at.root.dataset.icon = next.icon;
    if (before.value === next.value) return;
    // Taking the class off and putting it back is what makes its animation play again.
    at.root.classList.remove("changed");
    void at.root.offsetWidth;
    at.root.dataset.change = next.value > before.value ? "up" : "down";
    at.root.classList.add("changed");
    tell("counter", { ...next, before: before.value, element: at.root });
  }

  return {
    ...IDLE,
    dress(next) {
      dressed = next;
      base(ownCss + around(next));
      own(next.css);
    },
    lines(added) {
      for (const { key, message, age, still } of added) {
        const { root, detail } = said(message, message.ts);
        const line: { root: HTMLElement; timer?: number } = { root };
        lines.set(key, line);
        put(root);
        if (still) skipAhead(root, age);
        if (chat?.fadeSecs)
          line.timer = window.setTimeout(
            () => drop(key, true),
            Math.max(0, chat.fadeSecs * 1000 - age),
          );
        tell("message", { ...detail, still, element: root });
      }
      trim();
    },
    drop(keys, event) {
      for (const key of keys) drop(key, !!event);
    },
    counters(next, again) {
      if (again) {
        for (const { root } of boxes.values()) root.remove();
        boxes.clear();
      }
      const ids = new Set(next.map(({ id }) => id));
      for (const [id, { root }] of boxes)
        if (!ids.has(id)) {
          boxes.delete(id);
          void goAway(root);
        }
      const before = [...boxes.keys()].join();
      for (const counter of next) {
        const at = boxes.get(counter.id);
        if (at) {
          change(at, counter);
          continue;
        }
        const fresh = draw(counter);
        boxes.set(counter.id, fresh);
        put(fresh.root);
        tell("counter", { ...counter, element: fresh.root });
      }
      const order = next.map(({ id }) => id).join();
      if (order.startsWith(before)) return;
      const sorted = next.map(({ id }) => [id, boxes.get(id)!] as const);
      boxes.clear();
      for (const [id, at] of sorted) {
        boxes.set(id, at);
        put(at.root);
      }
    },
    alert(given) {
      const { alert: a, vars, phrase, note, emoji, color, seconds } = given;
      const art = pictureOf(given);
      const parts = phrase.split(/\{(name|amount|item)\}/);
      const words = parts.map((part, i) =>
        i % 2 ? vars[part as keyof typeof vars] : part,
      );
      const text = a.message ?? "";
      const { root } = build(
        {
          phrase: {
            text: words.join(""),
            nodes: () =>
              words.map((word, i) => (i % 2 ? el("b", parts[i], word) : word)),
          },
          name: { text: vars.name },
          amount: { text: vars.amount },
          item: { text: vars.item },
          message: {
            text: text || note,
            nodes: () =>
              a.fragments?.length || text
                ? fragmentNodes({ text, fragments: a.fragments })
                : [note],
          },
          image: { text: emoji, url: art.url, nodes: () => [art.node] },
          emoji: { text: emoji, url: emojiPicture(emoji) },
          color: made(color),
          ...markOf(a.platform),
        },
        { platform: a.platform, kind: a.kind },
      );
      return show("alert", root, {
        kind: a.kind,
        name: tame(vars.name),
        amount: a.amount,
        currency: a.currency,
        item: tame(vars.item),
        phrase: tame(words.join("")),
        text: tame(text || note),
        platform: a.platform,
        color,
        seconds,
      });
    },
    highlight(message) {
      const { root, detail } = said(message, message.ts);
      return show("message", root, detail);
    },
    async leave() {
      const roots = [...lines.values(), ...boxes.values()].map(
        ({ root }) => root,
      );
      if (shown) roots.push(shown);
      shown = null;
      for (const { timer } of lines.values()) clearTimeout(timer);
      lines.clear();
      boxes.clear();
      await Promise.all(roots.map(goAway));
    },
  };
}
