/** Backgrounds and letters that have more than one colour. */
import type { FullLook } from "./options";
import type { Size } from "./shade";

/** From one colour to the other, the way the look asks for it. */
export function gradient(
  look: FullLook,
  from: string,
  to: string,
  em: Size,
): string {
  const { angle, gradientAt: at } = look;
  const middle = at === 50 ? "" : `${at}%, `;
  switch (look.gradientShape) {
    case "line":
      return `linear-gradient(${angle}deg, ${from}, ${middle}${to})`;
    case "round":
      return `radial-gradient(farthest-corner at 50% 50%, ${from}, ${middle}${to})`;
    case "turn":
      return `conic-gradient(from ${angle}deg at 50% 50%, ${from}, ${to} ${at}%, ${from})`;
    case "split":
      return `linear-gradient(${angle}deg, ${from} ${at}%, ${to} 0)`;
    case "bands": {
      const wide = 4 + at * 0.4;
      return `repeating-linear-gradient(${angle}deg, ${from} 0 ${em(wide)}, ${to} 0 ${em(wide * 2)})`;
    }
  }
}

export type Finish = FullLook["namePaint"];

/** What fills painted letters; nothing for the plain ones. */
export function coat(
  finish: Finish,
  color: string,
  second: string,
): string | null {
  switch (finish) {
    case "plain":
      return null;
    case "fade":
      return `linear-gradient(90deg, ${color}, ${second})`;
    case "gold":
      return "linear-gradient(180deg, #fff6c8 12%, #ffd45e 40%, #c07f12 54%, #ffe27a 62%, #d99a1c 90%)";
    case "silver":
      return "linear-gradient(180deg, #ffffff 12%, #d3dae2 40%, #8b96a2 54%, #f4f7fa 62%, #aab4bf 90%)";
    case "fire":
      return "linear-gradient(0deg, #ff3b00 14%, #ff8a00 48%, #ffe14d 84%)";
    case "ice":
      return "linear-gradient(180deg, #ffffff 14%, #a6ecff 48%, #3f9ff2 88%)";
    case "candy":
      return "repeating-linear-gradient(115deg, #ff5fa8 0 .28em, #fff0f7 0 .56em)";
    case "rainbow":
      return "linear-gradient(90deg, #ff5a5a, #ffb323, #f7f05b, #3ccf8e, #5aa7ff, #bd73ff)";
    case "chrome":
      return "linear-gradient(180deg, #e8f6ff 12%, #8cc4f2 44%, #27496f 52%, #c79a62 58%, #ffedd0 88%)";
  }
}
