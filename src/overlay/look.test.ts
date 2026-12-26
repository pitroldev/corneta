import { describe, expect, it } from "vitest";
import { toHsl } from "./color";
import { completeLook, readLook, SURFACES } from "./look";
import { OPTIONS, type Look, type LookKey } from "./options";
import { createPainter } from "./paint";
import { PRESETS } from "./presets";
import {
  alertOptions,
  chatOptions,
  counterOptions,
  highlightOptions,
  lookOf,
  pinnedOptions,
  wornLook,
} from "./settings";
import { colorName, PALETTES, strongColors, surprise } from "./surprise";
import { isUseful } from "./useful";

describe("a look", () => {
  it("keeps what it knows, inside each option's limits", () => {
    expect(
      readLook({
        accent: "#ABCDEF",
        fill: "#ABCDEF",
        name: "palette",
        opacity: 1000,
        weight: 640,
        tilt: 0.3,
        before: '"\\\u0000a\u200b🏴‍☠️bcdef',
        after: "",
        font: "local:Comic Sans MS",
        rgb: true,
      }),
    ).toEqual({
      accent: "#abcdef",
      fill: "#abcdef",
      name: "palette",
      opacity: 100,
      weight: 600,
      tilt: 0.5,
      before: "a🏴‍☠️bc",
      after: "",
      font: "local:Comic Sans MS",
      rgb: true,
    });
  });

  it("drops anything else", () => {
    expect(
      readLook({
        accent: "red",
        fill: "url(//x)",
        opacity: "50",
        shape: "constructor",
        rgb: "yes",
        font: 'local:x"};body{',
        nameFont: "unknown",
        toString: 1,
        somethingNewer: true,
      }),
    ).toEqual({});
    for (const raw of [null, 7, "look", [], undefined])
      expect(readLook(raw)).toEqual({});
  });

  it("starts from values its own options accept", () => {
    const start = Object.fromEntries(
      Object.entries(OPTIONS).map(([key, { base }]) => [key, base]),
    );
    expect(readLook(start)).toEqual(start);
    for (const surface of SURFACES) {
      const full = completeLook({}, surface);
      expect(readLook(full)).toEqual(full);
    }
  });

  it("shows a colour chosen alone and never overrides a choice", () => {
    const tinted = completeLook({ accent: "#ff4fa3" }, "chat");
    expect(tinted.fill).toBe("accent");
    const dark = completeLook({ accent: "#ff4fa3", fill: "dark" }, "chat");
    expect(dark.fill).toBe("dark");
    for (const shape of OPTIONS.shape.values)
      for (const surface of SURFACES) {
        const chosen: Look = {
          shape,
          border: 1,
          radius: 3,
          padY: 9,
          after: "",
        };
        expect(completeLook(chosen, surface)).toMatchObject(chosen);
      }
  });

  it("fits in what the app is willing to save", () => {
    const keys = Object.keys(OPTIONS) as LookKey[];
    expect(keys.length).toBeLessThanOrEqual(260);
    for (const key of keys) expect(key).toMatch(/^[A-Za-z0-9]{1,32}$/);
  });
});

describe("the ready-made styles", () => {
  it("only use options that exist, with values they accept", () => {
    for (const { id, theme, look, ...others } of PRESETS)
      for (const part of [look, ...Object.values(others)])
        expect(readLook(part), `${theme} ${id}`).toEqual(part);
    expect(new Set(PRESETS.map(({ id }) => id)).size).toBe(PRESETS.length);
  });

  it("surprise with styles that are valid too", () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const strong = (look: Look) =>
      Object.values(look).filter((value) => {
        const [, s, l] = toHsl(`${value}`);
        return String(value).startsWith("#") && s > 0.3 && l > 0.2;
      });
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const { from, look, surfaces } = surprise(random);
      seen.add(from);
      expect(readLook(look), from).toEqual(look);
      const before = strong(PRESETS.find(({ id }) => id === from)!.look);
      expect(
        strong(look).filter((hex) => before.includes(hex)),
        `${from} keeps a colour of its own`,
      ).toEqual([]);
      for (const own of Object.values(surfaces!))
        expect(readLook(own.look), from).toEqual(own.look);
    }
    expect(seen.size).toBeGreaterThan(15);
  });
});

describe("colours", () => {
  it("have the names people give them", () => {
    const named = {
      "#ffb323": "yellow",
      "#ff4fa3": "pink",
      "#7c5cff": "purple",
      "#2fd6c3": "teal",
      "#ff5a36": "red",
      "#f97316": "orange",
      "#5eb0ef": "sky",
      "#ffffff": "white",
      "#0b0805": "black",
      "#7a4f35": "brown",
      "#8b8b8b": "gray",
    };
    for (const [hex, name] of Object.entries(named))
      expect(colorName(hex), hex).toBe(name);
    for (const pair of PALETTES)
      for (const hex of pair) expect(hex).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("come out of a logo without its background, soft edges or holes", () => {
    const picture = (...parts: [count: number, ...rgba: number[]][]) => ({
      data: Uint8ClampedArray.from(
        parts.flatMap(([count, ...rgba]) =>
          Array.from({ length: count }, () => rgba).flat(),
        ),
      ),
    });
    const found = strongColors(
      picture(
        [600, 255, 255, 255, 255],
        [200, 31, 182, 255, 255],
        [100, 255, 61, 127, 255],
        [5, 143, 122, 191, 255],
        [400, 0, 255, 0, 0],
      ),
    );
    expect(found.slice(0, 2)).toEqual(["#1fb6ff", "#ff3d7f"]);
    expect(found).not.toContain("#8f7abf");
    expect(found).not.toContain("#00ff00");
    expect(strongColors(picture([100, 0, 0, 0, 0]))).toEqual([]);
  });
});

describe("what each overlay wears", () => {
  const chat: Look = { accent: "#ff4fa3", shape: "panel", margin: 4, padX: 30 };

  it("follows the chat, except for its place, until it is set apart", () => {
    const settings = {
      overlayLook: chat,
      overlaySurfaceLooks: {
        alerts: { apart: false, look: { tilt: 2 } },
        counter: { apart: true, look: { tilt: 3 } },
      },
    };
    const shared = { accent: "#ff4fa3", shape: "box" };
    expect(lookOf(settings, "chat")).toEqual(chat);
    expect(lookOf(settings, "highlight")).toEqual(shared);
    expect(lookOf(settings, "alerts")).toEqual({ ...shared, tilt: 2 });
    expect(lookOf(settings, "counter")).toEqual({ tilt: 3 });
  });

  it("is nothing at all until something is chosen", () => {
    expect(chatOptions({}).look).toBeNull();
    expect(alertOptions({}).look).toBeNull();
    expect(highlightOptions({}).look).toBeNull();
    expect(counterOptions({}).look).toBeNull();
  });

  it("leaves the text of the chat out of the counter", () => {
    const { root } = createPainter(
      completeLook({ leading: 200 }, "counter"),
      "counter",
    );
    expect(root).toEqual(
      createPainter(completeLook({}, "counter"), "counter").root,
    );
    const gold = completeLook({ inkPaint: "gold" }, "counter");
    expect(isUseful("ink", gold, "counter")).toBe(true);
  });

  it("leans to the side of the screen it is on", () => {
    const at = (overlayPosition: string) =>
      alertOptions({ overlayPosition, overlayLook: chat }).look!.align;
    expect(["top-left", "center", "bottom-right"].map(at)).toEqual([
      "left",
      "center",
      "right",
    ]);
  });

  it("keeps the light theme of the highlighted message", () => {
    const settings = {
      overlayHighlightTheme: "light" as const,
      overlayLook: { tilt: 1 },
    };
    expect(wornLook(settings, "highlight").fill).toBe("light");
    expect(wornLook(settings, "alerts").fill).toBe("dark");
  });
});

describe("the settings that reach a page", () => {
  it("are all doubted", () => {
    const strange = {
      overlayChatSize: "huge",
      overlayChatMax: 9999,
      overlayChatFadeSecs: -5,
      overlayChatPosition: "sideways",
      overlayAlertSound: "file:../secret.mp3",
      overlayAlertVolume: 900,
      overlayHighlightPosition: "center",
    } as object;
    expect(chatOptions(strange)).toMatchObject({
      size: 22,
      max: 40,
      fadeSecs: 0,
      position: "bottom",
    });
    expect(alertOptions(strange)).toMatchObject({
      sound: "chime",
      volume: 100,
    });
    expect(highlightOptions(strange).position).toBe("bottom");
  });

  it("give way to the ones an older address carries", () => {
    const pins = (surface: "chat" | "alerts" | "counter", query: string) =>
      pinnedOptions(surface, new URLSearchParams(query));
    expect(pins("chat", "pos=top&size=30&badges=0&nocmd=1&demo=1")).toEqual({
      overlayChatPosition: "top",
      overlayChatSize: 30,
      overlayChatBadges: false,
      overlayChatHideCommands: true,
    });
    expect(pins("alerts", "dur=x&sound=1&scale=")).toEqual({
      overlayDurationSecs: 6,
      overlaySound: true,
    });
    expect(pins("counter", "pos=top")).toEqual({});
  });
});
