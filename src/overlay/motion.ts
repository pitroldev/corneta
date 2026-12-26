import { prefersStillness } from "./dom";
import { ENTER, IDLE, LEAVE, type Move, type Pose } from "./moves";
import type { FullLook } from "./options";

/** Where a box is, when it is not where the look puts them all. */
export interface Stance {
  tilt?: number;
  lean?: FullLook["align"];
}

const SIDE = { left: -1, center: 0, right: 1 } as const;

const poseOf = (
  look: FullLook,
  { tilt = look.tilt, lean = look.align }: Stance,
): Pose => ({
  rest: `rotate(${tilt}deg)`,
  k: look.strength / 100,
  side: SIDE[lean],
});
const paced = (ms: number, speed: number) => (ms * 100) / speed;

function entrance(look: FullLook, stance: Stance): Move | null {
  return look.enter === "none" ? null : ENTER[look.enter](poseOf(look, stance));
}

export function enter(
  box: HTMLElement,
  look: FullLook,
  stance: Stance = {},
): Animation | null {
  const move = entrance(look, stance);
  if (!move || prefersStillness()) return null;
  return box.animate(move.frames, {
    duration: paced(move.ms, look.speed),
    easing: move.easing,
    // Ending on the box's own style keeps later changes to it visible.
    fill: "backwards",
  });
}

export function leave(
  box: HTMLElement,
  look: FullLook,
  { delay = 0, ...stance }: Stance & { delay?: number } = {},
): Animation {
  const back = look.leave === "back" && entrance(look, stance);
  const move =
    prefersStillness() || (look.leave === "back" && !back)
      ? LEAVE.fade(poseOf(look, stance))
      : back || LEAVE[look.leave as keyof typeof LEAVE](poseOf(look, stance));
  return box.animate(move.frames, {
    delay,
    duration: paced(move.ms, look.leaveSpeed),
    easing: move.easing,
    direction: back ? "reverse" : "normal",
    fill: "forwards",
  });
}

/** They have no end, and the browser keeps a box in memory for as long as something in it plays. */
const loops = new Set<Animation>();

function endLostLoops(): void {
  for (const loop of loops) {
    if ((loop.effect as KeyframeEffect).target?.isConnected) continue;
    loop.cancel();
    loops.delete(loop);
  }
}

/** Keeps a box moving for as long as it is up. */
export function idle(box: HTMLElement, look: FullLook): void {
  endLostLoops();
  if (look.idle === "none" || prefersStillness()) return;
  const move = IDLE[look.idle](look.strength / 100);
  const duration = paced(move.ms, look.loopSpeed);
  const loop = box.animate(move.frames, {
    duration,
    easing: move.easing,
    iterations: Infinity,
    // Adds to the entrance, the tilt and the slide instead of replacing them. Adding to an opacity
    // could only make it stronger.
    composite: look.idle === "blink" ? "replace" : "add",
  });
  // Lines that arrived together would move as one block.
  loop.currentTime = Math.random() * duration;
  loops.add(loop);
}

/** Slides boxes from where they were to where a change in the list put them. */
export function settle(
  boxes: readonly HTMLElement[],
  change: () => void,
  look: FullLook,
): void {
  if (!look.smooth || prefersStillness()) return change();
  const before = boxes.map((box) => [box.offsetLeft, box.offsetTop] as const);
  change();
  boxes.forEach((box, i) => {
    if (!box.isConnected) return;
    const x = before[i]![0] - box.offsetLeft;
    const y = before[i]![1] - box.offsetTop;
    if (!x && !y) return;
    box.animate(
      [{ transform: `translate(${x}px,${y}px)` }, { transform: "none" }],
      {
        duration: paced(260, look.speed),
        easing: "cubic-bezier(.2,.8,.2,1)",
        composite: "add",
      },
    );
  });
}
