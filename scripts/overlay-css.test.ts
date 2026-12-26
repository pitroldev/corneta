import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

const sheets = readdirSync("src/overlay")
  .filter((file) => file.endsWith(".css"))
  .map((file) => [file, readFileSync(`src/overlay/${file}`, "utf8")] as const);

it("leaves out the effect that OBS 30 draws as a black box", () => {
  expect(sheets.map(([file]) => file)).toContain("alerts.css");
  for (const [file, css] of sheets)
    expect(css, file).not.toContain("backdrop-filter");
});

it("lets the CSS of a streamer turn and move a box after it comes in", () => {
  // An animation that stays at its end wins over any rule.
  for (const [file, css] of sheets)
    for (const [entrance] of css.matchAll(/animation: (?:pop|enter) [^;]+;/g))
      expect(entrance, file).not.toMatch(/both|forwards/);
});
