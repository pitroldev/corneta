import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
let now = Date.now();
let timer: ReturnType<typeof setInterval> | undefined;

function tick() {
  now = Date.now();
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
export function useNow(active: boolean) {
  return useSyncExternalStore(
    active ? subscribe : idle,
    () => now,
    () => now,
  );
}
