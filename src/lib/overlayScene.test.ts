import { describe, expect, it } from "vitest";
import { defaultConfig } from "./factory";
import {
  cornerAcross,
  freeCorner,
  guessBox,
  nameSide,
  onScreen,
  pickingOrder,
} from "./overlayScene";

const plain = defaultConfig().settings;

describe("guessBox", () => {
  it("follows the place the streamer chose", () => {
    const at = (overlayCounterPosition: string) =>
      guessBox({ ...plain, overlayCounterPosition }, "counter");
    const [left, right] = [at("top-left"), at("bottom-right")];
    expect(left.x).toBe(left.y);
    expect(right.x + right.width).toBe(1920 - left.x);
    expect(right.y + right.height).toBe(1080 - left.y);
    const middle = guessBox({ ...plain, overlayPosition: "center" }, "alerts");
    expect(middle.x + middle.width / 2).toBe(960);
    expect(middle.y + middle.height / 2).toBe(540);
  });

  it("knows how large a theme from Streamlabs is", () => {
    const code = {
      use: "streamlabs",
      streamlabs: { html: "<p>{name}</p>" },
      width: 400,
      height: 900,
    } as const;
    expect(
      guessBox({ ...plain, overlayCode: { chat: code } }, "chat"),
    ).toMatchObject({ width: 400, height: 900 });
  });

  it("goes along when the overlay was dragged", () => {
    const { x, y } = guessBox(plain, "chat");
    const moved = guessBox(
      { ...plain, overlayLook: { nudgeX: 40, nudgeY: -80 } },
      "chat",
    );
    expect([moved.x - x, moved.y - y]).toEqual([40, -80]);
  });
});

describe("freeCorner", () => {
  it("stays out of the way of the overlays", () => {
    expect(freeCorner(plain)).toBe("top-left");
    const counter = { ...plain, overlayCounterPosition: "top-left" };
    expect(freeCorner(counter)).toBe("top-right");
    const chat = { ...plain, overlayChatPosition: "top" };
    expect(freeCorner(chat)).toBe("bottom-left");
  });

  it("knows where an overlay was dragged to", () => {
    const counter = { apart: true, look: { nudgeX: -1300 } };
    const overlaySurfaceLooks = { counter };
    expect(freeCorner({ ...plain, overlaySurfaceLooks })).toBe("top-right");
  });
});

describe("cornerAcross", () => {
  it("is the one an overlay never reaches", () => {
    expect(cornerAcross(plain, "chat")).toBe("top-right");
    expect(cornerAcross(plain, "alerts")).toBe("bottom-left");
    expect(cornerAcross(plain, "highlight")).toBe("top-left");
    expect(cornerAcross(plain, "counter")).toBe("bottom-left");
    const top = { ...plain, overlayChatPosition: "top" };
    expect(cornerAcross(top, "chat")).toBe("bottom-right");
  });
});

describe("onScreen", () => {
  it("leaves out what nobody sees", () => {
    expect(onScreen({ x: -30, y: 900, width: 600, height: 400 })).toEqual({
      x: 0,
      y: 900,
      width: 570,
      height: 180,
    });
  });

  it("has no size when the overlay is somewhere else", () => {
    expect(onScreen({ x: 2000, y: 10, width: 100, height: 100 })).toMatchObject(
      { width: 0 },
    );
  });
});

describe("pickingOrder", () => {
  it("keeps a small overlay within reach over a large one", () => {
    const order = pickingOrder({
      chat: { x: 0, y: 0, width: 800, height: 900 },
      counter: { x: 40, y: 40, width: 200, height: 80 },
      alerts: { x: 0, y: 0, width: 900, height: 200 },
      highlight: { x: 0, y: 0, width: 600, height: 150 },
    });
    expect(order).toEqual(["chat", "alerts", "highlight", "counter"]);
  });
});

describe("nameSide", () => {
  it("puts the name where it is not cut off", () => {
    const box = { x: 0, width: 400 };
    expect(nameSide({ ...box, y: 300, height: 200 })).toBe("top");
    expect(nameSide({ ...box, y: 0, height: 200 })).toBe("bottom");
    expect(nameSide({ ...box, y: 0, height: 1080 })).toBe("inside");
  });
});
