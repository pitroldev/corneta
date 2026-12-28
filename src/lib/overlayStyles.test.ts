import { describe, expect, it } from "vitest";
import { change, follows, presetStyle } from "../overlay/edit";
import { SURFACES, type Surface } from "../overlay/look";
import type { Look } from "../overlay/options";
import { PRESETS, type PresetId } from "../overlay/presets";
import { OTHER_SURFACES, wornLook } from "../overlay/settings";
import { defaultConfig } from "./factory";
import {
  allFollow,
  followChat,
  leaveChat,
  putStyle,
  styleRow,
  withChannelColor,
} from "./overlayStyles";
import type { AppSettings } from "./types";

const plain = defaultConfig().settings;
const PINK = "#ff4fa3";
const preset = (id: PresetId) =>
  presetStyle(PRESETS.find((one) => one.id === id)!);
const wearing = (id: PresetId, surface: Surface = "chat", from = plain) => ({
  ...from,
  ...putStyle(from, surface, preset(id)),
});
const colored = (accent: string, from: AppSettings = plain) => ({
  ...from,
  ...withChannelColor(from, accent),
});
const tuned = (surface: Surface, look: Look, from: AppSettings = plain) => ({
  ...from,
  ...change(from, surface, look),
});
const ids = (s: AppSettings, surface: Surface) =>
  styleRow(s, surface).choices.map(({ id }) => id);

describe("styleRow", () => {
  it("starts on Corneta's own style, on every overlay", () => {
    for (const surface of SURFACES) {
      expect(styleRow(plain, surface).worn).toBe("corneta");
      expect(ids(plain, surface)).toHaveLength(6);
    }
  });

  it("brings in the style from the editor when it is not one of the six", () => {
    const s = wearing("neon");
    for (const surface of SURFACES) {
      expect(styleRow(s, surface).worn).toBe("neon");
      expect(ids(s, surface)[5]).toBe("neon");
      expect(ids(s, surface)).toHaveLength(6);
    }
  });

  it.each(SURFACES)(
    "knows a ready-made style in any colour, on every overlay (%s)",
    (surface) => {
      for (const { id } of PRESETS)
        for (const accent of ["#ffb323", PINK]) {
          const { worn } = styleRow(colored(accent, wearing(id)), surface);
          expect([id, accent, worn]).toEqual([id, accent, id]);
        }
    },
  );

  it("offers the styles in their own colours until the channel has one", () => {
    const accents = (s: AppSettings) =>
      styleRow(s, "chat").choices.map(({ style }) => style.look.accent);
    expect(new Set(accents(plain)).size).toBeGreaterThan(3);
    expect(new Set(accents(colored(PINK)))).toEqual(new Set([PINK]));
  });

  it("names a style the streamer saved", () => {
    const saved = { id: "look_1", name: "Friday", look: { tilt: 3 } };
    const s = {
      ...tuned("chat", { tilt: 3 }),
      overlaySavedLooks: [saved],
    };
    expect(styleRow(s, "chat").worn).toBe("look_1");
    expect(styleRow(s, "chat").choices[5]).toMatchObject({
      name: "Friday",
      style: { look: { tilt: 3 } },
    });
  });

  it("keeps a look of the streamer's own in the row", () => {
    const s = tuned("chat", { tilt: 3 });
    const { worn, choices } = styleRow(s, "chat");
    expect(worn).toBe("own");
    expect(choices[5]).toMatchObject({
      id: "own",
      style: { look: { tilt: 3 } },
    });
  });

  it("does not take an overlay that was moved for another style", () => {
    const s = tuned("chat", { align: "right", nudgeY: -40 }, wearing("paper"));
    expect(styleRow(s, "chat").worn).toBe("paper");
  });
});

describe("putStyle", () => {
  it("dresses the ones that follow the chat and leaves the others alone", () => {
    const apart = wearing("arcade", "alerts");
    const s = wearing("paper", "chat", apart);
    expect(styleRow(s, "highlight").worn).toBe("paper");
    expect(styleRow(s, "alerts").worn).toBe("arcade");
  });

  it("changes a single overlay when it is not the chat", () => {
    const s = wearing("band", "counter");
    expect(styleRow(s, "counter").worn).toBe("band");
    expect(styleRow(s, "chat").worn).toBe("corneta");
    expect(styleRow(s, "alerts").worn).toBe("corneta");
  });

  it("leaves every overlay where the streamer put it", () => {
    const moved = tuned(
      "alerts",
      { nudgeX: 80 },
      tuned("chat", { align: "right", nudgeY: -40 }),
    );
    const s = wearing("neon", "chat", moved);
    expect(wornLook(s, "chat")).toMatchObject({ align: "right", nudgeY: -40 });
    expect(wornLook(s, "alerts").nudgeX).toBe(80);
    expect(follows(s, "alerts")).toBe(true);
  });
});

describe("withChannelColor", () => {
  it("reaches the overlays with a style of their own too", () => {
    const s = colored(PINK, wearing("arcade", "alerts"));
    for (const surface of SURFACES)
      expect(wornLook(s, surface).accent).toBe(PINK);
    expect(styleRow(s, "alerts").worn).toBe("arcade");
  });

  it("goes back to nothing with the colour everybody starts with", () => {
    expect(withChannelColor(colored(PINK), "#ffb323")).toEqual({
      overlayLook: {},
      overlaySurfaceLooks: {},
    });
  });
});

describe("following the chat", () => {
  it("puts the chat's style on the others, over whatever they had", () => {
    const s = wearing("paper", "chat", wearing("arcade", "alerts"));
    expect(allFollow(s)).toBe(false);
    const next = { ...s, ...followChat(s, OTHER_SURFACES) };
    expect(allFollow(next)).toBe(true);
    for (const surface of SURFACES)
      expect(styleRow(next, surface).worn).toBe("paper");
  });

  it("can bring back a single one", () => {
    const s = wearing("arcade", "alerts", wearing("band", "counter"));
    const next = { ...s, ...followChat(s, ["alerts"]) };
    expect(styleRow(next, "alerts").worn).toBe("corneta");
    expect(styleRow(next, "counter").worn).toBe("band");
  });

  it("takes a look of the streamer's own from the chat as well", () => {
    const s = tuned("chat", { tilt: 3 }, wearing("arcade", "alerts"));
    const next = { ...s, ...followChat(s, ["alerts"]) };
    expect(wornLook(next, "alerts").tilt).toBe(3);
    expect(wornLook(next, "alerts").shape).toBe("box");
  });

  it("stops without changing how anything looks", () => {
    const s = wearing("neon");
    const next = { ...s, ...leaveChat(s, OTHER_SURFACES) };
    for (const surface of OTHER_SURFACES) {
      expect(follows(next, surface)).toBe(false);
      expect(wornLook(next, surface)).toEqual(wornLook(s, surface));
    }
    const later = wearing("paper", "chat", next);
    expect(styleRow(later, "alerts").worn).toBe("neon");
  });
});
