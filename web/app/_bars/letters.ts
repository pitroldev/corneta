let quiet = "";
let loud = "";

/** The name `next/font` gave the page's families, for text drawn on a canvas. Asking the page for it
 *  on every frame would make the browser work out the styles again. */
export const quietFamily = () =>
  (quiet ||= getComputedStyle(document.body).fontFamily);
export const loudFamily = () =>
  (loud ||= getComputedStyle(document.documentElement).getPropertyValue(
    "--font-baloo",
  ));

/** Widths in Baloo 2 ExtraBold, in ems, of the letters that the bars spell. */
const WIDTH: Readonly<Record<string, number>> = {
  " ": 0.2,
  A: 0.627,
  C: 0.571,
  D: 0.666,
  E: 0.548,
  F: 0.531,
  G: 0.664,
  N: 0.679,
  O: 0.703,
  P: 0.581,
  R: 0.609,
  S: 0.551,
  a: 0.544,
  e: 0.549,
  n: 0.583,
  o: 0.586,
  r: 0.411,
  t: 0.397,
  Ç: 0.571,
};

const CAPITAL = 0.625;
/** From the baseline to the foot of the bar; the cedilla hangs 0.2 below the line. */
const FOOT = 0.23;

/**
 * Shares a word out among the bars, one letter each. A bar is as wide as its letter, so side by side
 * they read as the word the font would write. "|" separates the letters and a space ends a word.
 */
export function spell(word: string) {
  let sum = 0;
  const letters = word.split("|").map((part) => {
    const text = part.trim();
    const wide = WIDTH[text];
    const letter = { text, from: sum, wide };
    sum += wide + (part.endsWith(" ") ? WIDTH[" "] : 0);
    return letter;
  });
  return { letters, sum };
}

/** One size for every letter, scaled: a new font size on each frame is a new font to the browser. */
const EM = 200;

/** Writes the letter of a bar as large as the bar allows. */
export function drawLetter(
  ink: CanvasRenderingContext2D,
  { text, color }: { text: string; color: string },
  { w, h, top }: { w: number; h: number; top: number },
) {
  const size = Math.min(w / WIDTH[text], (h - top) / (CAPITAL + FOOT));
  if (!(size > 1)) return;
  ink.translate(w / 2, h - size * FOOT);
  ink.scale(size / EM, size / EM);
  ink.font = `800 ${EM}px ${loudFamily()}`;
  ink.textAlign = "center";
  ink.textBaseline = "alphabetic";
  ink.fillStyle = color;
  ink.fillText(text, 0, 0);
}
