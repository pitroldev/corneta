import { describe, expect, it } from "vitest";
import { change } from "../overlay/edit";
import { SURFACES } from "../overlay/look";
import type { Look } from "../overlay/options";
import { chatOptions, wornLook } from "../overlay/settings";
import {
  faceAt,
  setApart,
  setTogether,
  sharedFace,
  withFace,
  withoutLook,
  withPanelColor,
  type LookPatch,
} from "./channelPlaces";
import { defaultConfig } from "./factory";
import type { AppSettings, Face } from "./types";

const PINK = "#ff4fa3";
const TEAL = "#2fd6c3";
const BRASS = "#ffb323";
const plain = defaultConfig().settings;

type Step = (s: AppSettings) => LookPatch;
const after = (s: AppSettings, ...steps: Step[]): AppSettings =>
  steps.reduce((now, step) => ({ ...now, ...step(now) }), s);
const everywhere =
  (face: Face): Step =>
  (s) =>
    withFace(s, null, face);
const onChat =
  (look: Look): Step =>
  (s) =>
    change(s, "chat", look);
const overlays = (s: AppSettings, key: keyof Look) =>
  SURFACES.map((surface) => wornLook(s, surface)[key]);

describe("one look for the three places", () => {
  it("has nothing marked until something is chosen for all of them", () => {
    expect(sharedFace(plain)).toEqual({});
    const chatOnly = after(plain, (s) => withFace(s, "chat", { color: PINK }));
    expect(sharedFace(chatOnly)).toEqual({});
    expect(chatOnly.channelLook).toEqual({});
  });

  it("puts the colour on the pause screen, the pictures and every overlay", () => {
    const s = after(plain, everywhere({ color: PINK }));
    expect(faceAt(s, "pause")).toEqual({ color: PINK, letters: "full" });
    expect(faceAt(s, "poster")).toEqual({ color: PINK, letters: "full" });
    expect(overlays(s, "accent")).toEqual(SURFACES.map(() => PINK));
    expect(sharedFace(s)).toEqual({ color: PINK, letters: "full" });
  });

  it("puts the letters on them too, over the ones of a ready-made style", () => {
    const s = after(
      plain,
      onChat({ font: "bungee", nameFont: "silkscreen" }),
      everywhere({ letters: "pixel" }),
    );
    expect(faceAt(s, "pause").letters).toBe("pixel");
    expect(overlays(s, "font")).toEqual(SURFACES.map(() => "pixelify-sans"));
    expect(overlays(s, "nameFont")).toEqual(SURFACES.map(() => ""));
    expect(sharedFace(s).letters).toBe("pixel");
  });

  it("counts Corneta's own colour as a choice, and the overlays stay as they were", () => {
    const s = after(plain, everywhere({ color: BRASS }));
    expect(sharedFace(s).color).toBe(BRASS);
    expect(chatOptions(s)).toEqual(chatOptions(plain));
  });

  it("marks nothing the three do not agree on", () => {
    const s = after(
      plain,
      everywhere({ color: PINK }),
      onChat({ accent: TEAL }),
    );
    expect(sharedFace(s)).toEqual({ color: undefined, letters: "full" });
  });

  it("goes back to how Corneta draws everything", () => {
    const s = after(
      plain,
      everywhere({ color: PINK, letters: "plain" }),
      withoutLook,
    );
    expect(s.channelLook).toEqual({});
    expect(chatOptions(s)).toEqual(chatOptions(plain));
  });
});

describe("the colour in the panel of an overlay", () => {
  const paint: Step = (s) => withPanelColor(s, TEAL);

  it("changes the overlays alone, as it always did", () => {
    const s = after(plain, paint);
    expect(overlays(s, "accent")).toEqual(SURFACES.map(() => TEAL));
    expect(s.channelLook).toEqual({});
  });

  it("takes the others along while the three have one look", () => {
    const together = after(plain, everywhere({ color: PINK }));
    expect(after(together, paint).channelLook).toEqual({ color: TEAL });
    const apart = after(together, setApart, paint);
    expect(faceAt(apart, "pause").color).toBe(PINK);
    expect(faceAt(apart, "chat").color).toBe(TEAL);
  });
});

describe("a different look in each place", () => {
  const apart = after(plain, everywhere({ color: PINK }), setApart, (s) =>
    withFace(s, "pause", { color: TEAL }),
  );

  it("changes only the one chosen", () => {
    expect(faceAt(apart, "pause").color).toBe(TEAL);
    expect(faceAt(apart, "poster").color).toBe(PINK);
    expect(faceAt(apart, "chat").color).toBe(PINK);
    expect(sharedFace(apart)).toEqual({});
  });

  it("joins them again in the look of the one chosen", () => {
    const joined = after(apart, (s) => setTogether(s, "pause"));
    expect(joined.channelLook).toEqual({ color: TEAL, letters: "full" });
    expect(sharedFace(joined)).toEqual({ color: TEAL, letters: "full" });
    expect(overlays(joined, "accent")).toEqual(SURFACES.map(() => TEAL));
  });

  it("keeps the font of the chat when it is none of the three", () => {
    const own = after(
      plain,
      setApart,
      onChat({ font: "bungee", accent: PINK }),
      (s) => setTogether(s, "chat"),
    );
    expect(wornLook(own, "chat").font).toBe("bungee");
    expect(sharedFace(own)).toEqual({ color: PINK, letters: undefined });
  });
});
