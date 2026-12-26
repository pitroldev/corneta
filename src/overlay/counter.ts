import type { CounterIcon, CounterState } from "../lib/types";
import { backdrop } from "./backdrop";
import boxCss from "./box.css?inline";
import type { Coded } from "./code/options";
import { inkOn, palette } from "./color";
import counterCss from "./counter.css?inline";
import { addStyle, el } from "./dom";
import { drawIcon } from "./icons";
import { enter, idle, leave } from "./motion";
import type { FullLook } from "./options";
import { applyStyle, createPainter, type Painter } from "./paint";
import { celebrate } from "./party";
import { dance } from "./person";
import { COUNTER_PIXELS } from "./settings";

export type StreamCounter = Pick<CounterState, "id" | "name" | "icon"> & {
  value: number;
};

export interface CounterOptions {
  position: string;
  scale: string;
  look: FullLook | null;
  coded: Coded | null;
}

export interface CounterView {
  style(options: CounterOptions): void;
  draw(counters: readonly StreamCounter[]): void;
  /** Takes them all off at once, for the next ones to arrive on an empty screen. */
  reset(): void;
}

interface Box {
  root: HTMLElement;
  icon: SVGElement;
  iconName: string;
  name: HTMLElement;
  value: HTMLElement;
  shown: number;
}

/** What a party of emoji throws for each kind of counter. */
const EMOJI: Record<CounterIcon, string> = {
  skull: "💀",
  trophy: "🏆",
  flag: "🚩",
  star: "⭐",
};

export function createCounter(body: HTMLElement): CounterView {
  addStyle(body, counterCss + boxCss);
  const list = el("div");
  list.id = "counters";
  const stage = el("div", "", list);
  stage.id = "stage";
  body.append(stage);

  let painter: Painter | null = null;
  let shown: readonly StreamCounter[] = [];
  let stopParty = () => {};
  const boxes = new Map<string, Box>();
  /** On their way out and no longer part of the list. */
  const leaving = new Set<Element>();

  const written = (value: number, { digits }: FullLook) =>
    (value < 0 ? "-" : "") + String(Math.abs(value)).padStart(digits, "0");

  /** The number, digit by digit, so only the ones that change move. */
  function number(value: number, look: FullLook, before?: number): HTMLElement {
    const text = written(value, look);
    const old = before === undefined ? text : written(before, look);
    const changed = before !== undefined && before !== value;
    const node = el(
      "span",
      changed ? "value changed" : "value",
      look.numberBefore ? el("i", "affix", look.numberBefore) : "",
      ...[...text].map((char, i) => {
        const past = old[old.length - text.length + i] ?? "";
        const digit = el("b", "", char);
        const cell = el("i", "digit", digit);
        if (past !== char) {
          digit.dataset.old = past;
          cell.dataset.fresh = "";
        }
        return cell;
      }),
      look.numberAfter ? el("i", "affix", look.numberAfter) : "",
    );
    node.dataset.change = look.numberMotion;
    if (look.numberPaint !== "plain") node.dataset.coat = "";
    return node;
  }

  function build(counter: StreamCounter): Box {
    const look = painter?.look;
    const box: Box = {
      root: el("div", "counter"),
      icon: drawIcon(counter.icon),
      iconName: counter.icon,
      name: el("span", "name", counter.name),
      value: look
        ? number(counter.value, look)
        : el("span", "value", String(counter.value)),
      shown: counter.value,
    };
    box.root.dataset.counter = counter.name;
    if (!look) {
      box.root.append(box.icon, box.name, box.value);
      return box;
    }
    const style = painter!.box();
    const { root, value, name } = box;
    const { counterLayout: layout } = look;
    root.classList.add("ov-box");
    root.dataset.layout = layout;
    applyStyle(root, style);
    root.style.setProperty("--tag-ink", inkOn(style.vars["--accent"]!));
    // The icon itself is replaced when the streamer picks another one.
    const holder = el("i", "pic", box.icon);
    dance([holder], look.iconMotion);
    const icon = look.counterIcon && look.iconSize ? holder : "";
    const strip = look.shape === "card" || look.shape === "window";
    root.append(
      ...backdrop(root, painter!, style, {
        ...(layout === "split" && {
          block: { of: value, side: "right" as const },
        }),
      }),
      ...(strip
        ? [el("div", "ov-bar", icon, name), value]
        : layout === "first" || layout === "over"
          ? [value, icon, name]
          : [icon, name, value]),
    );
    return box;
  }

  function update(box: Box, counter: StreamCounter) {
    if (box.iconName !== counter.icon) {
      const icon = drawIcon(counter.icon);
      box.icon.replaceWith(icon);
      box.icon = icon;
      box.iconName = counter.icon;
    }
    if (box.name.textContent !== counter.name) {
      box.name.textContent = counter.name;
      box.root.dataset.counter = counter.name;
    }
    if (box.shown === counter.value) return;
    const look = painter?.look;
    // A new element restarts the animation when two changes land close together.
    const next = look
      ? number(counter.value, look, box.shown)
      : el("span", "value changed", String(counter.value));
    const rose = counter.value > box.shown;
    box.value.replaceWith(next);
    box.value = next;
    box.shown = counter.value;
    if (!look || !rose) return;
    stopParty();
    stopParty = celebrate(stage, look, box.root, {
      colors: [...palette(look.accent, look.accent2), "#ffffff"],
      emoji: EMOJI[counter.icon] ?? "⭐",
    });
  }

  function remove({ root }: Box) {
    if (!painter) return root.remove();
    leaving.add(root);
    leave(root, painter.look).onfinish = () => {
      leaving.delete(root);
      root.remove();
    };
  }

  function reset() {
    list.replaceChildren();
    leaving.clear();
    boxes.clear();
  }

  function draw(counters: readonly StreamCounter[]) {
    shown = counters;
    const ids = new Set(counters.map(({ id }) => id));
    for (const [id, box] of boxes) {
      if (ids.has(id)) continue;
      remove(box);
      boxes.delete(id);
    }
    counters.forEach((counter, at) => {
      let box = boxes.get(counter.id);
      if (box) update(box, counter);
      else {
        boxes.set(counter.id, (box = build(counter)));
        if (painter) queueMicrotask(() => arrive(box!.root));
      }
      // Moving a box plays its entrance again, so only a new order moves one.
      const there = [...list.children].filter((node) => !leaving.has(node))[at];
      if (there !== box.root) list.insertBefore(box.root, there ?? null);
    });
  }

  function arrive(root: HTMLElement) {
    if (!painter || !root.isConnected) return;
    enter(root, painter.look);
    idle(root, painter.look);
  }

  return {
    draw,
    reset,
    style({ position, scale, look }) {
      const before = JSON.stringify(painter?.look ?? null);
      painter = look && createPainter(look, "counter");
      body.dataset.position = position;
      body.dataset.scale = scale;
      if (before === JSON.stringify(look)) {
        if (look) resize(scale, look);
        return;
      }
      stage.removeAttribute("style");
      for (const mark of Object.keys(stage.dataset)) delete stage.dataset[mark];
      if (painter && look) {
        stage.dataset.look = "";
        applyStyle(stage, painter.root);
        resize(scale, look);
      }
      reset();
      for (const counter of shown) {
        const box = build(counter);
        if (look) idle(box.root, look);
        else box.root.style.animation = "none";
        boxes.set(counter.id, box);
        list.append(box.root);
      }
    },
  };

  function resize(scale: string, look: FullLook) {
    stage.style.fontSize = `${((COUNTER_PIXELS[scale] ?? COUNTER_PIXELS.md!) * look.size) / 100}px`;
  }
}
