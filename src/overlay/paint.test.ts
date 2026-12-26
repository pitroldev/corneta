import { describe, expect, it } from "vitest";
import { contrast, luminance, readable, toHex, toRgb } from "./color";
import { completeLook, readLook, SURFACES } from "./look";
import { OPTIONS, type Look, type LookKey, type Spec } from "./options";
import { createPainter } from "./paint";
import { PRESETS, type Preset } from "./presets";
import { drawingOf, isDrawn } from "./shapes";
import { texture } from "./textures";

/** Always the same numbers, so a failure can be repeated. */
function lots(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
const BROKEN = /NaN|undefined|null|Infinity|\[object/;

function any(spec: Spec, random: () => number): unknown {
  const hex = () => toHex([random() * 255, random() * 255, random() * 255]);
  switch (spec.kind) {
    case "color":
      return hex();
    case "paint":
      if (random() < 0.3) return hex();
      return spec.values[Math.floor(random() * spec.values.length)];
    case "choice":
      return spec.values[Math.floor(random() * spec.values.length)];
    case "range":
      return spec.min + random() * (spec.max - spec.min);
    case "flag":
      return random() < 0.5;
    case "text":
      return random() < 0.5 ? "" : '»"';
    case "font":
      return random() < 0.5 ? "" : "local:Some Font";
    case "media":
      return random() < 0.5 ? "" : `${"0f".repeat(16)}.png`;
  }
}

function anyLook(random: () => number): Look {
  const keys = Object.keys(OPTIONS) as LookKey[];
  return readLook(
    Object.fromEntries(
      keys
        .filter(() => random() < 0.5)
        .map((key) => [key, any(OPTIONS[key], random)]),
    ),
  );
}

it("turns any mix of options into complete CSS", () => {
  const random = lots(11);
  const broken: string[] = [];
  for (let i = 0; i < 1500; i++) {
    const surface = SURFACES[i % SURFACES.length]!;
    const look = anyLook(random);
    const painter = createPainter(completeLook(look, surface), surface);
    const box = painter.box({
      platform: "#9146ff",
      person: "#ff7f50",
      ...(i % 3 === 0 && { role: "accent2", lean: "right" as const }),
    });
    for (const { vars, marks, decor = "#ffffff" } of [painter.root, box])
      for (const [name, value] of Object.entries({ ...vars, ...marks, decor }))
        if (
          typeof value !== "string" ||
          BROKEN.test(value) ||
          // One of these would end the rule it is written into.
          /[;{}]/.test(value.replace(/"[^"]*"/g, ""))
        )
          broken.push(`${surface} ${name} "${value}" ${JSON.stringify(look)}`);
  }
  expect(broken.slice(0, 3)).toEqual([]);
});

it("draws every shape around boxes of any size", () => {
  const sizes = [
    [1, 1],
    [24, 40],
    [330, 38],
    [1880, 34],
    [420, 700],
  ] as const;
  for (const shape of OPTIONS.shape.values) {
    if (!isDrawn(shape)) continue;
    for (const [w, h] of sizes)
      for (const corner of [4, 14, 60]) {
        const size = Math.min(corner, w / 2, h / 2);
        const path = drawingOf(shape).path(w, h, size);
        expect(path, `${shape} ${w}x${h}`).toMatch(/^M[-\d.]/);
        expect(path, `${shape} ${w}x${h}`).not.toMatch(BROKEN);
      }
  }
});

it("has a drawing for every pattern", () => {
  for (const name of OPTIONS.texture.values)
    expect(texture(name, "#ffffff", 20).layers.length > 0, name).toBe(
      name !== "none",
    );
});

describe("letters", () => {
  it("read on any background, whatever colour somebody chose", () => {
    const random = lots(5);
    const hex = () => toHex([random() * 255, random() * 255, random() * 255]);
    for (let i = 0; i < 3000; i++) {
      const [color, behind] = [hex(), hex()];
      const seen = readable(color, behind);
      expect(contrast(seen, behind), `${color} on ${behind}`).toBeGreaterThan(
        3.99,
      );
    }
  });

  it("keep the colour of a name that already reads", () => {
    expect(readable("#ff7f50", "#0e0b06")).toBe("#ff7f50");
  });

  const letters = (look: Look, surface = "chat" as (typeof SURFACES)[number]) =>
    createPainter(completeLook(look, surface), surface).box().vars;

  it("hold by themselves over the game when nothing is behind them", () => {
    for (const surface of SURFACES)
      for (const look of [
        { shape: "none" },
        { shape: "line" },
        { shape: "none", outline: 2, shadow: "none" },
        { shape: "none", shadow: "hard" },
        { shape: "none", shadow: "glow" },
        { opacity: 20, shadow: "soft" },
      ] satisfies Look[]) {
        const at = `${surface} ${JSON.stringify(look)}`;
        const vars = letters(look, surface);
        expect(vars["--text-shadow"], at).not.toBe("none");
        expect(vars["--icon-shadow"], at).toMatch(/^drop-shadow/);
        expect(vars["--quiet"], at).toBe("1");
      }
  });

  it("let small parts fade only where that leaves them readable", () => {
    expect(letters({})).not.toHaveProperty("--quiet");
    expect(letters({})).not.toHaveProperty("--icon-shadow");
    // A faded outline shows through the letter it goes around.
    expect(letters({ outline: 2 })["--quiet"]).toBe("1");
    expect(letters({ outline: 2 })).not.toHaveProperty("--icon-shadow");
  });

  it("read in every style over a bright game", () => {
    const weak: string[] = [];
    for (const preset of PRESETS as readonly Preset[])
      for (const surface of ["chat", "alerts"] as const) {
        const own = surface === "alerts" ? preset.alerts : {};
        const look = completeLook({ ...preset.look, ...own }, surface);
        const { vars, marks } = createPainter(look, surface).box();
        if (marks.bare === "true" || look.outline >= 1) continue;
        // OBS adds up light, so white shows through a dark box more than in a browser.
        const colors = vars["--fill"]!.match(/#\w{6}\b|rgba\([^)]+\)/g)!;
        for (const color of colors.slice(look.gradient === "none" ? -1 : -2)) {
          const [r, g, b, a] = color.startsWith("#")
            ? [...toRgb(color), 1]
            : color.match(/[\d.]+/g)!.map(Number);
          const behind = luminance(toHex([r!, g!, b!])) * a! + 1 - a!;
          const ink = luminance(vars["--ink"]!);
          const seen =
            (Math.max(ink, behind) + 0.05) / (Math.min(ink, behind) + 0.05);
          if (seen < 2.9)
            weak.push(`${preset.id} ${surface} ${seen.toFixed(2)}`);
        }
      }
    expect(weak).toEqual([]);
  });

  it("take the colour of each person or platform only when asked to", () => {
    const names = (name: Look["name"], who: string, person?: string) =>
      createPainter(completeLook({ name }, "chat"), "chat").box({ who, person })
        .vars["--name"];
    expect(names("person", "ana", "#ff7f50")).toBe("#ff7f50");
    expect(names("accent", "ana", "#ff7f50")).toBe("#ffb323");
    expect(names("palette", "ana")).toBe(names("palette", "Ana"));
    const people = ["ana", "gui", "mari", "leo", "bia", "duda"];
    expect(
      new Set(people.map((who) => names("palette", who))).size,
    ).toBeGreaterThan(2);
  });
});
