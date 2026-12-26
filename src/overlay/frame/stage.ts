/** What both ways of running the streamer's code have in common. */
import type { ChatDelete, ChatMessage } from "../../lib/types";
import type { Dress, Line, ShownAlert } from "../code/protocol";
import type { StreamCounter } from "../counter";

/** A page that is up and takes what the overlay has to show. */
export interface Stage {
  dress(dress: Dress): void;
  lines(lines: Line[]): void;
  drop(keys: readonly number[], event?: ChatDelete): void;
  counters(counters: readonly StreamCounter[], again?: boolean): void;
  alert(shown: ShownAlert): Promise<void>;
  highlight(message: ChatMessage): Promise<void>;
  leave(): Promise<void>;
}

/** For what an overlay never asks of a page. */
export const IDLE: Stage = {
  dress() {},
  lines() {},
  drop() {},
  counters() {},
  alert: () => Promise.resolve(),
  highlight: () => Promise.resolve(),
  leave: () => Promise.resolve(),
};

export const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** Longer than this and it goes up with whatever has arrived. */
const PATIENCE = 1500;

const arrived = (node: HTMLImageElement | HTMLVideoElement) =>
  node instanceof HTMLImageElement
    ? node.complete || node.decode().catch(() => {})
    : node.readyState > 2 ||
      new Promise<void>((resolve) => {
        node.oncanplay = node.onerror = () => resolve();
      });

/**
 * Puts `node` in place once its letters and pictures are there. It goes in twice, for what is on the
 * page starts its animations even while nobody sees it.
 */
export async function putWhole(node: HTMLElement, put: () => void) {
  const page = document.documentElement;
  page.style.visibility = "hidden";
  put();
  // Letters are only asked for once something is laid out with them.
  void node.offsetWidth;
  const pictures = node.querySelectorAll<HTMLImageElement | HTMLVideoElement>(
    "img, video",
  );
  await Promise.race([
    Promise.all([document.fonts.ready, ...[...pictures].map(arrived)]),
    wait(PATIENCE),
  ]);
  node.remove();
  page.style.visibility = "";
  put();
}

/** Long enough for a way out, short enough for whoever comes next. */
const LONGEST = 1200;

const ends = (motion: Animation) =>
  Number.isFinite(motion.effect?.getComputedTiming().endTime);

/**
 * Lets `start` move the node out of the screen. What does not move fades, unless a script said it
 * would take care of that.
 */
export async function goOut(
  node: HTMLElement,
  start: () => void,
  taken: () => boolean = () => false,
) {
  const before = new Set(node.getAnimations({ subtree: true }));
  start();
  const going = node
    .getAnimations({ subtree: true })
    .filter((motion) => !before.has(motion) && ends(motion));
  if (!going.length) {
    if (taken()) return wait(LONGEST);
    going.push(
      node.animate({ opacity: 0 }, { duration: 250, fill: "forwards" }),
    );
  }
  await Promise.race([
    Promise.allSettled(going.map(({ finished }) => finished)),
    wait(LONGEST),
  ]);
}

/** Entrances are short; what lasts longer is how a theme makes a line leave by itself. */
const ENTRANCE = 3000;

/** Skips to where a line that has been here for `age` would be. */
export function skipAhead(node: Element, age: number): void {
  for (const motion of node.getAnimations({ subtree: true })) {
    const { endTime } = motion.effect?.getComputedTiming() ?? {};
    if (Number(endTime) <= ENTRANCE) motion.finish();
    else if (ends(motion)) motion.currentTime = age;
  }
}

/** The style of the page, written again whenever its CSS changes. */
export function sheet(css: string): (css: string) => void {
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);
  return (next) => {
    if (next !== style.textContent) style.textContent = next;
  };
}
