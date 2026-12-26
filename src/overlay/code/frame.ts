/** Opens the page that runs the streamer's code, away from everything else of Corneta's. */
import type { Locale } from "../../lib/i18n/locale";
import type { Surface } from "../look";
import type { Coded, Place } from "./options";
import { prepare } from "./prepare";
import type { ChatRules, Order, Problem, Scene, Word } from "./protocol";

/** What the overlay around the code has to know. */
export interface Setting {
  host: HTMLElement;
  lang: Locale;
  /** For previews, which stay silent unless somebody asks to hear them. */
  quiet?: boolean;
  /** Code starts from nothing, and what was wrong with the last one is over. */
  onOpen?(): void;
  onProblem?(problem: Problem): void;
}

export interface Frame {
  box: HTMLIFrameElement;
  send(order: Order): void;
  hear: (word: Word) => void;
  close(): void;
}

const PAGE = "/overlay-frame.html";
/** A page of another colour scheme would get an opaque background. */
const BARE =
  "position:fixed;border:0;background:none;color-scheme:light;pointer-events:none;";

export function openFrame({ host, onOpen, onProblem }: Setting): Frame {
  onOpen?.();
  const box = document.createElement("iframe");
  // Scripts and nothing else: the code gets no origin, so it can touch nothing of Corneta's.
  box.setAttribute("sandbox", "allow-scripts");
  box.setAttribute("allow", "autoplay");
  box.setAttribute("style", BARE);
  const { port1, port2 } = new MessageChannel();
  const frame: Frame = {
    box,
    send: (order) => port1.postMessage(order),
    hear() {},
    close() {
      port1.close();
      box.remove();
    },
  };
  port1.onmessage = ({ data }: MessageEvent<Word>) => {
    if (data.did === "fail") onProblem?.(data.problem);
    frame.hear(data);
  };
  box.addEventListener(
    "load",
    () => {
      // Not `() => box…`: about a call that a function ends with, WebKit on macOS forgets who made it,
      // and the page only hears its parent.
      box.contentWindow?.postMessage("corneta", "*", [port2]);
    },
    { once: true },
  );
  box.src = PAGE;
  host.append(box);
  return frame;
}

/** The size of a page and where it is, along one direction of the screen. */
function edge(
  room: "width" | "height",
  size: number,
  at: string,
  margin: number,
): string {
  const sides = room === "width" ? ["left", "right"] : ["top", "bottom"];
  const fits = `min(${size}px,100%)`;
  const near = sides.find((side) => at.startsWith(side) || at.endsWith(side));
  const spot = near
    ? `${near}:${margin}px`
    : `${sides[0]}:calc(50% - ${fits} / 2)`;
  return `${room}:${fits};${spot}`;
}

/** A page of the streamer gets the whole screen; a theme gets the area it was drawn for. */
export function placeFrame(
  box: HTMLElement,
  use: Coded["use"],
  { at, margin, x, y, width, height }: Place,
): void {
  const { visibility } = box.style;
  box.setAttribute(
    "style",
    use === "html"
      ? `${BARE}inset:0;width:100%;height:100%`
      : `${BARE}${edge("width", width, at, margin)};${edge("height", height, at, margin)};transform:translate(${x}px,${y}px)`,
  );
  box.style.visibility = visibility;
}

export function sceneOf(
  coded: Coded,
  surface: Surface,
  { lang, quiet = false }: Pick<Setting, "lang" | "quiet">,
  chat?: ChatRules,
): Scene {
  const { use, wear, place, motion } = coded;
  return {
    ...prepare(coded, surface, chat),
    use,
    surface,
    lang,
    wear,
    place,
    motion,
    quiet,
    ...(chat && { chat }),
  };
}

/** Two scenes with the same core only differ in what a page can change while it is up. */
export const coreOf = ({ use, html, js, motion, chat }: Scene): string =>
  JSON.stringify([use, html, js, motion, chat]);

export const dressOf = ({ css, wear, place }: Scene): Order => ({
  do: "dress",
  dress: { css, wear, place },
});
