import type { Locale } from "../lib/i18n/locale";
import type { ChatDelete, ChatMessage } from "../lib/types";
import { backdrop } from "./backdrop";
import { badgesOf, CHAT_BADGES, PLAIN_BADGE } from "./badges";
import boxCss from "./box.css?inline";
import chatCss from "./chat.css?inline";
import type { Coded } from "./code/options";
import {
  addStyle,
  cssColor,
  el,
  fragmentNodes,
  onlyEmotes,
  platformIcon,
  platformMark,
} from "./dom";
import { ageOf, MEMORY, passes, removes, type Filters } from "./feed";
import type { FullLook } from "./options";
import { enter, idle, leave, settle, type Stance } from "./motion";
import { applyStyle, createPainter, type Painter } from "./paint";
import { paintInk } from "./ink";
import { avatarOf, dance, nameOf, roleOf } from "./person";
import { reveal } from "./reveal";

export interface ChatOptions extends Filters {
  position: "top" | "bottom";
  /** Letter size in pixels. */
  size: number;
  max: number;
  badges: boolean;
  platform: boolean;
  /** Zero keeps messages until newer ones push them out. */
  fadeSecs: number;
  /** Null draws the chat as Corneta always did. */
  look: FullLook | null;
  /** What draws it instead of Corneta. */
  coded: Coded | null;
}

export interface ChatView {
  style(options: ChatOptions): void;
  push(message: ChatMessage): void;
  snapshot(messages: readonly ChatMessage[]): void;
  remove(event: ChatDelete): void;
  reset(): void;
}

const HIGHLIGHT_COLOR: Record<string, string> = {
  first: "#3ccf8e",
  returning: "#5aa7ff",
  highlighted: "#bd73ff",
  redeemed: "#ffb323",
  announcement: "#9146ff",
  effect: "#ff7ad9",
  pinned: "#ffb323",
  celebration: "#53fc18",
};
interface Line {
  message: ChatMessage;
  /** When it reached the chat, which fading counts from. */
  since: number;
  /** Already seen on the stream: it must not blink when drawn again. */
  still: boolean;
  /** Newer lines pushed it out; only a change of options brings it back. */
  out: boolean;
  /** Alternates the tilt line by line. */
  turn: 1 | -1;
  /** Alternates the side of the screen each time somebody else speaks. */
  side: "left" | "right";
  box: HTMLElement | null;
  expiry: Animation | null;
}

export function createChat(body: HTMLElement, lang: Locale): ChatView {
  addStyle(body, chatCss + boxCss);
  const parts = { hour: "2-digit", minute: "2-digit" } as const;
  const clock = new Intl.DateTimeFormat(lang, parts);
  const seconds = new Intl.DateTimeFormat(lang, {
    ...parts,
    second: "2-digit",
  });
  let options: ChatOptions;
  let painter: Painter | null = null;
  let feed: HTMLElement;
  let list: HTMLElement;
  let lines: Line[] = [];
  let turn: 1 | -1 = 1;
  let frame = 0;

  const fade = () => options.fadeSecs * 1000;
  const boxes = () => lines.flatMap(({ box }) => box ?? []);
  const slide = (change: () => void) =>
    painter ? settle(boxes(), change, painter.look) : change();

  function drop(line: Line) {
    line.expiry?.cancel();
    line.expiry = null;
    line.box?.remove();
    line.box = null;
  }

  function push(line: Line) {
    drop(line);
    line.out = true;
  }

  function forget(gone: (line: Line) => boolean) {
    slide(() => {
      lines.filter(gone).forEach(drop);
      lines = lines.filter((line) => !gone(line));
      refresh();
    });
  }

  function draw() {
    frame = 0;
    const waiting = lines.filter(
      (line) => !line.out && passes(line.message, options),
    );
    const visible = waiting.slice(-options.max);
    const fresh: Line[] = [];
    slide(() => {
      waiting.slice(0, -options.max).forEach(push);
      for (const line of visible) {
        if (line.box) continue;
        line.box = build(line);
        fresh.push(line);
        list.append(line.box);
      }
      refresh();
      fit(visible);
    });
    for (const line of fresh) {
      if (!line.box) continue;
      if (painter) arrive(line, line.box, painter.look);
      expire(line);
      line.still = true;
    }
  }

  function arrive(line: Line, box: HTMLElement, look: FullLook) {
    idle(box, look);
    if (line.still) return;
    enter(box, look, stance(line));
    const said = box.querySelector<HTMLElement>(".body");
    if (said) reveal([said], look);
  }

  /** A message cut in half at the edge of the screen looks broken, so it waits outside. */
  function fit(visible: readonly Line[]) {
    if (!painter) return;
    const { flow, margin, height } = painter.look;
    const row = flow === "row";
    const room =
      (row ? feed.clientWidth : (feed.clientHeight * height) / 100) -
      margin * 2;
    if (room <= 0) return;
    const newest = visible[visible.length - 1]?.box;
    const long = (oldest: HTMLElement) =>
      row
        ? newest!.offsetLeft + newest!.offsetWidth - oldest.offsetLeft
        : list.offsetHeight;
    for (const line of visible.slice(0, -1)) {
      if (!line.box || long(line.box) <= room) return;
      push(line);
      refresh();
    }
  }

  /** What depends on how many lines are up: the panel around them and how faded each one is. */
  function refresh() {
    const up = boxes();
    list.toggleAttribute("data-empty", !up.length);
    if (painter?.look.dim)
      up.forEach((box, i) =>
        box.style.setProperty("--age", String(up.length - 1 - i)),
      );
  }

  function expire(line: Line) {
    if (!options.fadeSecs || !line.box) return;
    const delay = Math.min(fade(), fade() - (Date.now() - line.since));
    line.expiry = painter
      ? leave(line.box, painter.look, { delay, ...stance(line) })
      : line.box.animate([{ opacity: 1 }, { opacity: 0 }], {
          delay,
          duration: 500,
          easing: "ease",
          fill: "forwards",
        });
    line.expiry.onfinish = () => forget((other) => other === line);
  }

  const tilt = (line: Line) =>
    painter!.look.tilt * (painter!.look.tiltSwing ? line.turn : 1);
  const stance = (line: Line): Required<Stance> => ({
    tilt: tilt(line),
    lean: painter!.look.sides ? line.side : painter!.look.align,
  });

  function add(message: ChatMessage, since: number, still: boolean) {
    if (!message || message.deleted) return;
    if (message.id && lines.some(({ message: { id } }) => id === message.id))
      return;
    turn = turn === 1 ? -1 : 1;
    const last = lines[lines.length - 1];
    const same = last?.message.author === message.author;
    lines.push({
      message,
      since,
      still,
      turn,
      side: !last || same === (last.side === "left") ? "left" : "right",
      out: false,
      box: null,
      expiry: null,
    });
    if (lines.length > MEMORY) drop(lines.shift()!);
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function platformSign(m: ChatMessage, look: FullLook | undefined) {
    const mark = platformMark(m.platform);
    switch (look?.mark ?? "dot") {
      case "icon":
        return platformIcon(mark, "icon");
      case "word": {
        const word = el("span", "badge", mark.name);
        word.style.background = mark.color;
        word.style.color = "#0b0805";
        return word;
      }
      case "bar":
        return "";
      default: {
        const dot = el("span", "dot");
        if (!look) dot.style.background = mark.color;
        return dot;
      }
    }
  }

  function build(line: Line): HTMLElement {
    const m = line.message;
    const look = painter?.look;
    const highlight = m.highlight && !m.system && (look?.marks ?? true);
    const box = el(
      "div",
      "msg" +
        (highlight ? " hl" : "") +
        (m.action ? " action" : "") +
        (m.system ? " system" : ""),
    );
    const accent = cssColor(m.accent) ?? HIGHLIGHT_COLOR[m.highlight ?? ""];
    if (accent) box.style.setProperty("--hl", accent);
    if (line.still && !look) box.style.animation = "none";
    Object.assign(box.dataset, {
      ...(m.id && { id: m.id }),
      platform: m.platform ?? "",
      source: m.source ?? "",
      author: m.author ?? "",
      ...(m.nativeId && { nativeId: m.nativeId }),
      ...(m.authorId && { authorId: m.authorId }),
    });

    const color = cssColor(m.color);
    const text = el(
      "span",
      "body",
      ...fragmentNodes(m, {
        gifs: look?.gifs ?? true,
        links: look?.links ?? "show",
      }),
    );
    const reply =
      m.reply && !m.system && (look?.replies ?? true)
        ? el(
            "span",
            "reply",
            `↳ ${m.reply.author ?? ""}: ${m.reply.text ?? ""}`,
          )
        : "";
    if (look) {
      dress(box, line, look, reply, text, highlight ? accent : undefined);
      return box;
    }
    const who = el("span", "who");
    if (options.platform) who.append(platformSign(m, look));
    if (!m.system) {
      if (options.badges) who.append(...badgesOf(m, CHAT_BADGES, PLAIN_BADGE));
      const author = el("span", "author", m.author ?? "");
      author.style.color = color ?? "var(--brass)";
      who.append(author);
    }
    if (m.action && color) text.style.color = color;
    box.append(reply, who, text);
    return box;
  }

  function timeOf({ ts }: ChatMessage, look: FullLook): HTMLElement | "" {
    if (!look.time || !Number.isFinite(ts)) return "";
    const said = (look.timeStyle === "seconds" ? seconds : clock).format(ts);
    return el(
      "span",
      "time",
      look.timeStyle === "brackets" ? `[${said}]` : said,
    );
  }

  /** Puts a line together the way the look asks for. */
  function dress(
    box: HTMLElement,
    line: Line,
    look: FullLook,
    reply: HTMLElement | "",
    text: HTMLElement,
    highlight: string | undefined,
  ) {
    const m = line.message;
    const mark = platformMark(m.platform);
    const role = roleOf(m, look);
    const style = painter!.box({
      platform: mark.color,
      person: cssColor(m.color) ?? undefined,
      who: m.author ?? "",
      role: role?.color,
      ...(look.sides && { lean: line.side }),
    });
    box.classList.add("ov-box");
    applyStyle(box, style);
    if (look.tiltSwing) box.style.setProperty("--tilt", `${tilt(line)}deg`);
    if (look.bigEmotes && onlyEmotes(m.fragments)) box.classList.add("emotes");
    if (role && look.roleSize !== 100) box.dataset.special = "";

    const named = !m.system && look.namePlace !== "none";
    const inline = look.namePlace === "inline" || look.namePlace === "none";
    const face =
      named && look.avatar ? avatarOf(m.author ?? "", look) : undefined;
    const badges =
      options.badges && !m.system ? badgesOf(m, CHAT_BADGES, PLAIN_BADGE) : [];
    const sign = role?.sign ? el("span", "sign", role.sign) : "";
    if (sign) dance([sign], look.roleMotion);
    const time = timeOf(m, look);
    const who = el(
      "span",
      "who",
      inline ? time : "",
      options.platform ? platformSign(m, look) : "",
      face && look.avatarPlace === "inline" ? face : "",
      sign,
      ...(look.badgePlace === "before" ? badges : []),
    );
    if (named) {
      const author = nameOf(m.author ?? "", look, { special: !!role });
      author.classList.add("author");
      who.append(author);
    }
    if (look.badgePlace === "after") who.append(...badges);
    if (!inline) who.append(time);
    who.normalize();

    const strip = look.shape === "card" || look.shape === "window";
    if (strip && who.hasChildNodes() && !m.system) {
      who.classList.add("ov-bar");
      box.dataset.place = "above";
    }
    if (m.system) box.dataset.place = "inline";
    if (face && look.avatarPlace !== "inline")
      box.dataset.face = look.avatarPlace;

    const stripe =
      highlight ??
      (look.mark === "bar" && options.platform ? mark.color : undefined);
    if (stripe) {
      box.classList.add("striped");
      box.style.setProperty("--stripe", stripe);
    }
    if (look.shape === "panel") {
      box.dataset.shape = "inside";
      if (role?.color && look.roleStyle !== "name")
        box.dataset.role = look.roleStyle;
    }
    dance(
      text.querySelectorAll<HTMLElement>(".emote, .stack"),
      look.emoteMotion,
    );
    paintInk(text, look);

    const first = ["above", "outside"].includes(box.dataset.place ?? "");
    const said =
      box.dataset.place === "below"
        ? [reply, text, who]
        : first
          ? [who, reply, text]
          : box.dataset.place === "column"
            ? [who, el("span", "said", reply, text)]
            : [reply, who, text];
    // What is cut after some lines cannot be the box itself, or its shadow would be cut too.
    const clamped = look.lines > 0 && !strip && inline;
    box.append(
      ...(look.shape === "panel" ? [] : backdrop(box, painter!, style)),
      stripe ? el("i", "ov-stripe") : "",
      face && look.avatarPlace !== "inline" ? face : "",
      ...(clamped ? [el("span", "ov-lines", ...said)] : said),
    );
    if (look.lines && !clamped) text.classList.add("ov-lines");
  }

  function style(next: ChatOptions) {
    options = next;
    painter = next.look && createPainter(next.look, "chat");
    const now = Date.now();
    lines = lines.filter((line) => {
      drop(line);
      line.still = true;
      line.out = false;
      return !next.fadeSecs || now - line.since < fade();
    });
    body.dataset.pos = next.position;
    feed?.remove();
    list = el("div", "list");
    feed = el("div", "", list);
    feed.id = "feed";
    feed.style.fontSize = `${next.size}px`;
    if (painter) {
      feed.dataset.look = "";
      applyStyle(feed, painter.root);
      if (painter.look.shape === "panel") {
        const box = painter.box();
        const marks = { ...box.marks, shape: "box" };
        list.classList.add("ov-box");
        applyStyle(list, { ...box, marks });
        list.append(...backdrop(list, painter, box));
      }
    }
    body.append(feed);
    draw();
  }

  function reset() {
    lines.forEach(drop);
    lines = [];
    refresh();
  }

  return {
    style,
    reset,
    push: (message) => add(message, Date.now(), false),
    snapshot(messages) {
      reset();
      const now = Date.now();
      for (const message of messages) {
        const age = ageOf(message, now);
        if (options.fadeSecs && age >= fade()) continue;
        add(message, now - age, true);
      }
    },
    remove(event) {
      if (event) forget(({ message }) => removes(event, message));
    },
  };
}
