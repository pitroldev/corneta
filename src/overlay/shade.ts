/** Outlines, shadows and glows, for letters and for boxes. */
import { alpha } from "./color";
import type { FullLook } from "./options";

/** Turns pixels next to a 22 px letter into a CSS length. */
export type Size = (px: number) => string;
type Offset = readonly [x: number, y: number];

/** Clockwise from the top. */
export function towards(angle: number, distance: number): Offset {
  const turn = (angle * Math.PI) / 180;
  return [Math.sin(turn) * distance, -Math.cos(turn) * distance];
}

export interface LetterColors {
  outline: string;
  shadow: string;
  /** For the shadow that has two colours. */
  second: string;
  /** Whatever separates the letters from the game when nothing is behind them. */
  against: string;
}

/** The outline is made of copies of the text: `-webkit-text-stroke` would eat into thin letters. */
function ring(radius: number, [dx, dy]: Offset, color: string, em: Size) {
  if (!radius) return [`${em(dx)} ${em(dy)} 0 ${color}`];
  const points = radius <= 1.5 ? 8 : radius <= 3 ? 12 : 16;
  return Array.from({ length: points }, (_, i) => {
    const angle = (i / points) * 2 * Math.PI;
    const [x, y] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    return `${em(x + dx)} ${em(y + dy)} 0 ${color}`;
  });
}

const HERE: Offset = [0, 0];
/** Half of the size to each side when it points to a corner. */
const HARD = Math.SQRT1_2;
/** How thick the second line of a double outline is. */
const second = (size: number) => Math.max(1, size * 0.4);

export function textShadow(
  look: FullLook,
  bare: boolean,
  { outline, shadow, second: other, against }: LetterColors,
  em: Size,
): string {
  const { outline: line, shadowSize: size, shadowAngle: angle } = look;
  const layers = line ? ring(line, HERE, outline, em) : [];
  const hold = () => {
    // The shadow alone has to hold the letters over a bright game.
    if (bare && !line)
      layers.push(...Array(3).fill(`0 0 ${em(size * 0.5)} ${against}`));
  };
  switch (look.shadow) {
    case "hard":
      layers.push(...ring(line, towards(angle, size * HARD), shadow, em));
      break;
    case "deep": {
      const steps = Math.min(12, Math.max(2, Math.ceil(size)));
      for (let i = 1; i <= steps; i++) {
        const [x, y] = towards(angle, ((size * i) / steps) * 1.2);
        layers.push(
          ...(line && i === steps
            ? ring(line, [x, y], shadow, em)
            : [`${em(x)} ${em(y)} 0 ${shadow}`]),
        );
      }
      break;
    }
    case "split": {
      const [x, y] = towards(angle === 180 ? 90 : angle, size * 0.5);
      layers.push(
        `${em(x)} ${em(y)} 0 ${shadow}`,
        `${em(-x)} ${em(-y)} 0 ${other}`,
      );
      hold();
      break;
    }
    case "double":
      layers.push(...ring(line + second(size), HERE, shadow, em));
      break;
    case "glow":
      layers.push(
        `0 0 ${em(size * 0.4)} ${alpha(shadow, 55)}`,
        `0 0 ${em(size * 1.4)} ${alpha(shadow, 85)}`,
        `0 0 ${em(size * 2.6)} ${alpha(shadow, 60)}`,
      );
      break;
    case "soft": {
      const [x, y] = towards(angle, size / 3);
      layers.push(`${em(x)} ${em(y)} ${em(size)} ${alpha(shadow, 70)}`);
      if (bare && !line)
        layers.push(...Array(3).fill(`0 0 ${em(size * 0.5)} ${shadow}`));
    }
  }
  return layers.join(", ") || "none";
}

/** A drawing, or a letter that is painted, takes the same things as a filter. */
export function drawingShadow(
  look: FullLook,
  { outline, shadow, second: other }: LetterColors,
  em: Size,
): string {
  const { outline: line, shadowSize: size, shadowAngle: angle } = look;
  const drop = ([x, y]: Offset, blur: number, color: string) =>
    `drop-shadow(${em(x)} ${em(y)} ${em(blur)} ${color})`;
  // Each one also goes around the ones before it.
  const around = (width: number, color: string) =>
    [0, 90, 180, 270].map((turn) => drop(towards(turn, width), 0, color));
  const layers = line ? around(line * 0.8, outline) : [];
  switch (look.shadow) {
    case "hard":
      layers.push(drop(towards(angle, size * HARD), 0, shadow));
      break;
    case "deep":
      for (const part of [0.17, 0.34, 0.68])
        layers.push(drop(towards(angle, size * part), 0, shadow));
      break;
    case "split": {
      const [x, y] = towards(angle === 180 ? 90 : angle, size * 0.5);
      layers.push(drop([x, y], 0, shadow), drop([-x, -y], 0, other));
      break;
    }
    case "double":
      layers.push(...around(second(size) * 0.8, shadow));
      break;
    case "glow":
      layers.push(drop(HERE, size * 0.7, alpha(shadow, 85)));
      break;
    case "soft":
      if (!line) layers.push(...Array(2).fill(drop(HERE, size * 0.25, shadow)));
  }
  return layers.join(" ") || "none";
}

/** The same shadow for plain boxes and, as a filter, for shapes that are cut out. */
export function lift(
  look: FullLook,
  color: string,
  em: Size,
): { box: string; drop: string } {
  const { liftSize: size, liftAngle: angle } = look;
  switch (look.lift) {
    case "none":
      return { box: "none", drop: "none" };
    case "hard": {
      const [x, y] = towards(angle, size * 0.6 * Math.SQRT2).map(em);
      return {
        box: `${x} ${y} 0 ${color}`,
        drop: `drop-shadow(${x} ${y} 0 ${color})`,
      };
    }
    case "deep": {
      const steps = Math.min(16, Math.max(3, Math.ceil(size)));
      const step = (part: number) => {
        const [x, y] = towards(angle, size * part * Math.SQRT2).map(em);
        return `${x} ${y} 0 ${color}`;
      };
      return {
        box: Array.from({ length: steps }, (_, i) =>
          step((i + 1) / steps),
        ).join(", "),
        // Every shadow falls from the ones before it too, so few of them go a long way.
        drop: [1 / 15, 2 / 15, 4 / 15, 8 / 15]
          .map((part) => `drop-shadow(${step(part)})`)
          .join(" "),
      };
    }
    case "glow":
      return {
        box: `0 0 ${em(size)} ${color}, 0 0 ${em(size * 2)} ${alpha(color, 45)}`,
        drop: `drop-shadow(0 0 ${em(size * 0.5)} ${color}) drop-shadow(0 0 ${em(size)} ${alpha(color, 60)})`,
      };
    case "soft": {
      const [x, y] = towards(angle, size / 3).map(em);
      return {
        box: `${x} ${y} ${em(size)} ${alpha(color, 50)}`,
        drop: `drop-shadow(${x} ${y} ${em(size * 0.6)} ${alpha(color, 50)})`,
      };
    }
  }
}
