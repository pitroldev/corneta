import { afterEach, expect, it, vi } from "vitest";
import { createCounter, type StreamCounter } from "./counter";
import { fakePage } from "./fakeDom";
import { counterOptions, type OverlaySettings } from "./settings";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function overlay() {
  const page = fakePage();
  const { draw, reset, style } = createCounter(page.host);
  const wear = (settings: OverlaySettings) => style(counterOptions(settings));
  wear({});
  return {
    draw,
    reset,
    wear,
    place: page.body.dataset,
    boxes: () => page.all("counter"),
    names: () => page.all("name").map(({ textContent }) => textContent),
    values: () =>
      page
        .all("value")
        .map(({ textContent, className }) => [textContent, className]),
  };
}

const deaths: StreamCounter = {
  id: "k_d",
  name: "Deaths",
  icon: "skull",
  value: 27,
};
const wins: StreamCounter = {
  id: "k_w",
  name: "Wins",
  icon: "trophy",
  value: 3,
};

it("jumps only when a number changes", () => {
  const counter = overlay();
  counter.draw([deaths, wins]);
  expect(counter.values()).toEqual([
    ["27", "value"],
    ["3", "value"],
  ]);
  counter.draw([{ ...deaths, value: 28 }, wins]);
  expect(counter.values()).toEqual([
    ["28", "value changed"],
    ["3", "value"],
  ]);
});

it("keeps the boxes in place while names, order and visibility change", () => {
  const counter = overlay();
  counter.draw([deaths, wins]);
  const [first, second] = counter.boxes();
  counter.draw([{ ...deaths, name: "Falls", icon: "flag" }, wins]);
  expect(counter.names()).toEqual(["Falls", "Wins"]);
  expect([first!.placed, second!.placed]).toEqual([1, 1]);
  counter.draw([wins, deaths]);
  expect(counter.names()).toEqual(["Wins", "Deaths"]);
  counter.draw([wins]);
  expect(counter.boxes()).toEqual([second]);
});

it("arrives again without the boxes of before", () => {
  const counter = overlay();
  counter.wear({ overlayLook: { shape: "ticket" } });
  counter.draw([deaths, wins]);
  counter.reset();
  expect(counter.boxes()).toEqual([]);
  counter.draw([deaths, wins]);
  expect(counter.names()).toEqual(["Deaths", "Wins"]);
});

it("only draws the boxes again when their look changes", () => {
  const counter = overlay();
  counter.draw([deaths, wins]);
  const [first] = counter.boxes();
  counter.wear({
    overlayCounterPosition: "bottom-left",
    overlayCounterScale: "lg",
  });
  expect(counter.place).toEqual({ position: "bottom-left", scale: "lg" });
  expect(counter.boxes()[0]).toBe(first);
  counter.wear({ overlayLook: { shape: "ticket" } });
  expect(counter.boxes()[0]).not.toBe(first);
  expect(counter.boxes()[0]!.classList.contains("ov-box")).toBe(true);
  expect(counter.names()).toEqual(["Deaths", "Wins"]);
  expect(counter.values()).toEqual([
    ["27", "value"],
    ["3", "value"],
  ]);
});
