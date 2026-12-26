import { expect, it } from "vitest";
import { defaultConfig } from "../../../lib/factory";
import type { AppSettings } from "../../../lib/types";
import { change, ownLook } from "../../../overlay/edit";
import { completeLook, readLook, SURFACES } from "../../../overlay/look";
import { LOOK_KEYS, OPTIONS, type Look } from "../../../overlay/options";
import { wornLook } from "../../../overlay/settings";
import { redraw } from "../../../overlay/surprise";
import { isUsed, isUseful } from "../../../overlay/useful";
import { DRAWN, ELSEWHERE, partsOf, SECTIONS, whereIs } from "./parts";

const listed = [...new Set(Object.values(SECTIONS).flat())].flatMap((section) =>
  partsOf(section).flatMap(({ keys }) => keys),
);

/** The same luck every time. */
const lottery = (seed: number) => () =>
  (seed = (seed * 16807) % 2147483647) / 2147483647;

it("has one place for each option", () => {
  expect(listed.length).toBe(new Set(listed).size);
  // The place on the screen sets this one.
  expect([...listed, "align"].sort()).toEqual([...LOOK_KEYS].sort());
});

it.each(SURFACES)("reaches everything the %s uses", (surface) => {
  for (const key of LOOK_KEYS)
    if (key !== "align" && isUsed(key, surface))
      expect(whereIs(key, surface), key).not.toBeNull();
});

it("draws only sections with options, and leads to movements it has", () => {
  for (const section of DRAWN)
    expect(partsOf(section), section).not.toEqual([]);
  for (const key of ELSEWHERE) expect(listed, key).toContain(key);
});

const PICTURE = `${"a".repeat(32)}.png`;

it.each(SURFACES)("has some use for everything the %s lists", (surface) => {
  const everything: Look = {
    ...{
      fill: "accent",
      border: 4,
      innerLine: 2,
      lift: "soft",
      decor: "bow",
      sticker: "👑",
    },
    ...{ texture: "dots", gradient: "accent2", gloss: "glass" },
    ...{ backImage: PICTURE, outline: 2, shadow: "soft", tilt: 4 },
    ...{ nameMotion: "wave", idle: "float", textIn: "type", timer: "bottom" },
    ...{ enter: "pop", leave: "fade", party: "confetti", iconFrame: "circle" },
    ...{ avatar: true, time: true, modColor: "accent", modSign: "🛡️" },
  };
  const useful = new Set(
    OPTIONS.shape.values.flatMap((shape) => {
      const look = completeLook({ ...everything, shape }, surface);
      return LOOK_KEYS.filter((key) => isUseful(key, look, surface));
    }),
  );
  // One that never is would never show in the editor.
  expect(
    LOOK_KEYS.filter((key) => isUsed(key, surface) && !useful.has(key)),
  ).toEqual([]);
});

it.each(SURFACES)("draws a section of the %s without the rest", (surface) => {
  const random = lottery(7);
  const start = defaultConfig().settings;
  const settings: AppSettings = {
    ...start,
    ...change(start, surface, {
      accent: "#ff4fa3",
      before: "»",
      sticker: "👑",
      backImage: PICTURE,
    }),
  };
  const before = ownLook(settings, surface);
  for (const section of SECTIONS[surface].filter((id) => DRAWN.includes(id))) {
    const keys = partsOf(section).flatMap((part) => part.keys);
    for (let i = 0; i < 12; i++) {
      const drawn = { ...settings, ...redraw(settings, surface, keys, random) };
      const own = ownLook(drawn, surface);
      const worn = wornLook(drawn, surface);
      expect(readLook(own)).toEqual(own);
      for (const key of LOOK_KEYS)
        if (
          !keys.includes(key) ||
          ["before", "sticker", "backImage"].includes(key)
        )
          expect(own[key], key).toEqual(before[key]);
        else if (key in own)
          expect(isUseful(key, worn, surface), key).toBe(true);
    }
  }
});
