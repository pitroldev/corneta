import { expect, it } from "vitest";
import { pt } from "../lib/i18n/pt";
import { KINDS } from "./alerts";
import { FONT_GROUPS } from "./fonts";
import { namesOf, OPTIONS, type LookKey } from "./options";
import { PRESETS } from "./presets";
import { SOUND_IDS } from "./sounds";
import { colorName, PALETTES } from "./surprise";

const keys = Object.keys(OPTIONS) as LookKey[];
/** The grid of places on the screen sets it, so it has no control of its own. */
const listed = keys.filter((key) => key !== "align");

it("has a text for everything the style editor lists", () => {
  const needed = [
    ...listed.map((key) => `look.opt.${key}`),
    ...listed.flatMap((key) => {
      const spec = OPTIONS[key];
      if (spec.kind === "choice")
        return spec.values.map((value) => `look.val.${namesOf(key)}.${value}`);
      if (spec.kind === "paint")
        return spec.values.map((value) => `look.paint.${value}`);
      return [];
    }),
    ...FONT_GROUPS.map((group) => `look.font.group.${group}`),
    ...PRESETS.map(({ id }) => `look.preset.${id}`),
    ...SOUND_IDS.map((id) => `look.sound.id.${id}`),
    ...KINDS.map((kind) => `look.kind.${kind}`),
    ...PALETTES.flat().map((hex) => `chat.color.${colorName(hex)}`),
  ];
  expect(needed.filter((key) => !(key in pt))).toEqual([]);

  const named = Object.keys(pt).filter((key) =>
    /^look\.(opt|val|paint|preset)\./.test(key),
  );
  expect(named.filter((key) => !needed.includes(key))).toEqual([]);
});
