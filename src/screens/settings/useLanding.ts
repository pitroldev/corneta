import { useEffect } from "react";
import type { SettingLine } from "../../lib/settingsLines";

/** Parts of a topic wait for the native side to answer before they are on the screen. */
const WAIT_MS = 1000;
/** With no sign of the line after this, the one it depends on takes its place. */
const WAIT_BEFORE_BEHIND_MS = 200;

/** What a row is for, in this order: its field, its switch, its button. */
const CONTROLS = [
  "input:enabled",
  '[role="switch"]:enabled',
  'button:enabled:not([tabindex="-1"])',
];

function land(line: HTMLElement) {
  const row = line.closest<HTMLElement>("[data-setting-row]") ?? line;
  const control = line.matches("button")
    ? line
    : CONTROLS.map((one) => row.querySelector<HTMLElement>(one)).find(Boolean);
  row.scrollIntoView({ block: "center" });
  (control ?? line).focus({ preventScroll: true });
  const lit = "color-mix(in srgb, var(--color-brass) 22%, transparent)";
  row.animate(
    [
      { backgroundColor: lit, boxShadow: `0 0 0 8px ${lit}` },
      { backgroundColor: "transparent", boxShadow: "0 0 0 8px transparent" },
    ],
    { duration: 1600, easing: "ease-in" },
  );
}

/** Takes the user to a line of the topic on the screen: in view, lit for a moment, control in focus. */
export function useLanding(line: SettingLine | null, done: () => void) {
  useEffect(() => {
    if (!line) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function look(now) {
      const waited = now - start;
      const found =
        document.getElementById(line.id) ??
        (line.behind && waited > WAIT_BEFORE_BEHIND_MS
          ? document.getElementById(line.behind)
          : null);
      if (found) land(found);
      if (found || waited > WAIT_MS) done();
      else frame = requestAnimationFrame(look);
    });
    return () => cancelAnimationFrame(frame);
  }, [line, done]);
}
