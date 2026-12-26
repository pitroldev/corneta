import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { familyOf, FONTS } from "../src/overlay/fonts";

/** Each rule of the style sheet that brings the overlays their letters. */
const FACES = readFileSync("src/overlay/fonts.css", "utf8")
  .split("@font-face")
  .slice(1)
  .map((rule) => ({
    family: rule.match(/font-family: "(.+?)"/)![1]!,
    weights: rule
      .match(/font-weight: ([\d ]+)/)![1]!
      .split(" ")
      .map(Number),
    file: rule.match(/url\("(.+?)"\)/)![1]!,
  }));

it("has a drawing for every weight of every font on the list", () => {
  for (const font of FONTS) {
    const weights = FACES.filter(
      ({ family }) => family === familyOf(font),
    ).flatMap((face) => face.weights);
    // Without one, the browser would thicken the letters by itself.
    expect(Math.min(...weights), font.id).toBeLessThanOrEqual(font.weights[0]);
    expect(Math.max(...weights), font.id).toBeGreaterThanOrEqual(
      font.weights[1],
    );
  }
});

it("lists each font once and ships no other", () => {
  expect(new Set(FONTS.map(({ id }) => id)).size).toBe(FONTS.length);
  expect(new Set(FACES.map(({ family }) => family)).size).toBe(FONTS.length);
});

it("finds every file in a package the app depends on", () => {
  const { dependencies } = JSON.parse(readFileSync("package.json", "utf8"));
  for (const { file } of FACES) {
    const [scope, name] = file.split("/");
    expect(Object.keys(dependencies)).toContain(`${scope}/${name}`);
    expect(existsSync(`node_modules/${file}`), file).toBe(true);
  }
});
