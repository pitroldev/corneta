import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
let now = Date.now();
let pageNow = performance.now();
let timer: ReturnType<typeof setInterval> | undefined;

function tick() {
  now = Date.now();
  pageNow = performance.now();
  for (const notify of listeners) notify();
}
function resume() {
  clearInterval(timer);
  if (document.hidden) return;
  tick();
  timer = setInterval(tick, 1000);
}
function subscribe(notify: () => void) {
  listeners.add(notify);
  if (listeners.size === 1) {
    document.addEventListener("visibilitychange", resume);
    resume();
  }
  return () => {
    listeners.delete(notify);
    if (!listeners.size) {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
    }
  };
}
const idle = () => () => {};
const useClock = (active: boolean, read: () => number) =>
  useSyncExternalStore(active ? subscribe : idle, read, read);

export const useNow = (active: boolean) => useClock(active, () => now);

/** The time since the page opened, which goes with what `onPageClock` answers. */
export const usePageClock = (active: boolean) =>
  useClock(active, () => pageNow);
