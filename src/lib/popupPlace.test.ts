import { describe, expect, it } from "vitest";
import { popupPlace } from "./popupPlace";

const view = { width: 1000, height: 600 };
const box = { width: 200, height: 160 };
const button = (left: number, top: number) => ({
  left,
  right: left + 40,
  top,
  bottom: top + 40,
});

describe("popupPlace", () => {
  it("opens under the button, on the edge asked for", () => {
    expect(popupPlace(button(500, 100), box, view, "start")).toEqual({
      left: 500,
      top: 146,
    });
    expect(popupPlace(button(500, 100), box, view, "end")).toEqual({
      left: 340,
      top: 146,
    });
  });

  it("opens above when the window ends first", () => {
    expect(popupPlace(button(500, 500), box, view, "start").top).toBe(334);
  });

  it("stays inside the window even when it fits on neither side", () => {
    expect(popupPlace(button(980, 100), box, view, "start").left).toBe(792);
    expect(popupPlace(button(0, 100), box, view, "end").left).toBe(8);
    const tall = { width: 200, height: 560 };
    expect(popupPlace(button(500, 300), tall, view, "start").top).toBe(32);
  });
});
