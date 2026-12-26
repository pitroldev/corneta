import type { ChatMessage } from "../lib/types";
import { backdrop } from "./backdrop";
import { badgesOf, type BadgeInks } from "./badges";
import boxCss from "./box.css?inline";
import type { Coded } from "./code/options";
import {
  addStyle,
  cssColor,
  el,
  fragmentNodes,
  platformMark,
  platformTile,
} from "./dom";
import highlightCss from "./highlight.css?inline";
import { enter, idle, leave } from "./motion";
import type { FullLook } from "./options";
import { applyStyle, createPainter, type Painter } from "./paint";
import { palette } from "./color";
import { celebrate } from "./party";
import { paintInk } from "./ink";
import { avatarOf, dance, nameOf, roleOf } from "./person";
import { reveal } from "./reveal";

export interface HighlightOptions {
  position: string;
  theme: "dark" | "light";
  /** Multiplies the size; 1 is the medium one. */
  scale: number;
  look: FullLook | null;
  coded: Coded | null;
}

export interface HighlightView {
  style(options: HighlightOptions): void;
  /** Zero keeps the message until it is cleared. */
  show(message: ChatMessage, ms: number): void;
  clear(): void;
  /** Keeps a message on screen for the preview; `lively` plays its entrance. */
  hold(message: ChatMessage, lively: boolean): void;
}

const BADGES: BadgeInks = {
  broadcaster: ["#ff5a36", "#0b0805"],
  moderator: ["#15803d", "#ffffff"],
  vip: ["#a21caf", "#ffffff"],
  subscriber: ["#ffb323", "#2a1c00"],
  staff: ["#2563eb", "#ffffff"],
  partner: ["#2563eb", "#ffffff"],
};

const OTHER_BADGE = ["#3d301c", "#fcf3e3"] as const;

export function createHighlight(body: HTMLElement): HighlightView {
  addStyle(body, highlightCss + boxCss);
  const stage = el("div");
  stage.id = "stage";
  body.append(stage);

  let options: HighlightOptions;
  let painter: Painter | null = null;
  let current: { message: ChatMessage; card: HTMLElement } | null = null;
  let hide: ReturnType<typeof setTimeout> | undefined;
  let stopParty = () => {};

  function build(m: ChatMessage): HTMLElement {
    const look = painter?.look;
    const color = cssColor(m.color);
    const card = el("article", "card");
    Object.assign(card.dataset, {
      platform: m.platform ?? "",
      author: m.author ?? "",
    });
    const words = el(
      "div",
      m.action ? "body action" : "body",
      ...fragmentNodes(m),
    );
    if (look) return dress(card, m, look, words);
    const author = el("span", "author", m.author ?? "");
    if (color && options.theme === "dark") author.style.color = color;
    const meta = el("div", "meta", ...badgesOf(m, BADGES, OTHER_BADGE), author);
    card.append(platformTile(m.platform), el("div", "content", meta, words));
    return card;
  }

  function dress(
    card: HTMLElement,
    m: ChatMessage,
    look: FullLook,
    words: HTMLElement,
  ): HTMLElement {
    const role = roleOf(m, look);
    const style = painter!.box({
      platform: platformMark(m.platform).color,
      person: cssColor(m.color) ?? undefined,
      who: m.author ?? "",
      role: role?.color,
    });
    card.classList.add("ov-box");
    card.dataset.layout = look.highlightLayout;
    applyStyle(card, style);

    const face = look.avatar && avatarOf(m.author ?? "", look);
    // A quote has no room at its side.
    const large =
      face && look.avatarPlace !== "inline" && look.highlightLayout !== "quote";
    const tile = !look.iconSize
      ? ""
      : large
        ? el("div", "glyph face", face)
        : platformTile(m.platform);
    const badges = badgesOf(m, BADGES, OTHER_BADGE);
    const sign = role?.sign ? el("span", "sign", role.sign) : "";
    if (sign) dance([sign], look.roleMotion);
    const meta = el(
      "div",
      "meta",
      face && !large ? face : "",
      sign,
      ...(look.badgePlace === "before" ? badges : []),
    );
    // Whoever was picked gets the credit, even when the chat shows no names.
    const author = nameOf(m.author ?? "", look, { special: !!role });
    author.classList.add("author");
    meta.append(author);
    if (look.badgePlace === "after") meta.append(...badges);
    meta.normalize();
    dance(
      words.querySelectorAll<HTMLElement>(".emote, .stack"),
      look.emoteMotion,
    );
    paintInk(words, look);
    if (look.lines) words.classList.add("ov-lines");
    if (tile) dance([tile], look.iconMotion);

    card.append(...backdrop(card, painter!, style));
    const strip = look.shape === "card" || look.shape === "window";
    if (strip) meta.classList.add("ov-bar");
    const apart = strip || look.highlightLayout === "tab";
    if (apart) card.append(meta);
    card.append(tile, el("div", "content", apart ? "" : meta, words));
    return card;
  }

  function draw(message: ChatMessage, lively: boolean) {
    clearTimeout(hide);
    stage.replaceChildren();
    const card = build(message);
    stage.append(card);
    current = { message, card };
    stopParty();
    if (!painter) {
      if (!lively) card.style.animation = "none";
      return;
    }
    const { look } = painter;
    idle(card, look);
    if (!lively) return;
    enter(card, look);
    reveal([card.querySelector<HTMLElement>(".body")!], look);
    stopParty = celebrate(stage, look, card, {
      colors: [...palette(look.accent, look.accent2), "#ffffff"],
      emoji: "💬",
    });
  }

  function clear() {
    clearTimeout(hide);
    if (!current) return;
    const { card } = current;
    current = null;
    let ms = 210;
    if (painter) {
      const { duration } = leave(card, painter.look).effect!.getTiming();
      ms = Number(duration);
    } else card.classList.add("leaving");
    setTimeout(() => card.remove(), ms);
  }

  return {
    clear,
    hold: draw,
    show(message, ms) {
      draw(message, true);
      if (ms > 0) hide = setTimeout(clear, ms);
    },
    style(next) {
      options = next;
      painter = next.look && createPainter(next.look, "highlight");
      body.dataset.pos = next.position;
      body.dataset.theme = next.theme;
      stage.removeAttribute("style");
      for (const mark of Object.keys(stage.dataset)) delete stage.dataset[mark];
      stage.style.setProperty("--scale", String(next.scale));
      if (painter) {
        stage.dataset.look = "";
        applyStyle(stage, painter.root);
        stage.style.fontSize = `${(22 * next.scale * painter.look.size) / 100}px`;
      }
      if (!current) return;
      const fresh = build(current.message);
      if (painter) idle(fresh, painter.look);
      else fresh.style.animation = "none";
      current.card.replaceWith(fresh);
      current.card = fresh;
    },
  };
}
