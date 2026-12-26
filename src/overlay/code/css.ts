/** The streamer's CSS over what Corneta draws. */
import { yieldStyles } from "../dom";
import { loadFonts, namesFont } from "../fonts";

let style: HTMLStyleElement | undefined;

/** Goes after Corneta's own styles. */
export function wearCss(css: string): void {
  if (!style) {
    if (!css.trim()) return;
    style = document.createElement("style");
    document.head.append(style);
    yieldStyles();
  }
  if (style.textContent === css) return;
  if (namesFont(css)) loadFonts();
  style.textContent = css;
}
