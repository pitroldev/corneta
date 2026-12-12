let pointer = { x: 0, y: 0 };
let pointerSeen = false;

if (typeof window !== "undefined") {
  window.addEventListener(
    "pointerdown",
    (e) => {
      pointer = { x: e.clientX, y: e.clientY };
      pointerSeen = true;
    },
    true,
  );
}

function reducedMotion(): boolean {
  return (
    typeof matchMedia !== "undefined" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

let transition: ViewTransition | undefined;
export function applyTheme(theme: "dark" | "light", animate: boolean): void {
  const root = document.documentElement;
  const set = () => {
    root.setAttribute("data-theme", theme);
    root.style.colorScheme = theme;
  };

  transition?.skipTransition();
  if (!animate || !pointerSeen || reducedMotion()) {
    set();
    return;
  }

  if (!document.startViewTransition) {
    set();
    return;
  }
  const { x, y } = pointer;
  const radius = Math.hypot(
    Math.max(x, innerWidth - x),
    Math.max(y, innerHeight - y),
  );
  root.style.setProperty("--theme-circle", x + "px " + y + "px");
  root.style.setProperty("--theme-radius", radius + "px");
  const active = document.startViewTransition(set);
  transition = active;
  void active.finished.finally(() => {
    if (transition === active) transition = undefined;
  });
}
