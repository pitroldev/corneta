import { IS_MAC, IS_TAURI } from "./api/runtime";

interface MaximizableWindow {
  toggleMaximize(): Promise<void>;
}

/**
 * Tauri asks the title bar of the system whether a window can grow, and Corneta draws its own. On macOS a
 * double click would then only bring a maximized window back.
 */
export function maximizeOnDoubleClick(
  page: Pick<Window, "addEventListener">,
  getWindow: () => Promise<MaximizableWindow>,
) {
  let pressedAt: string | undefined;
  const at = (event: MouseEvent) => `${event.clientX},${event.clientY}`;
  page.addEventListener(
    "mousedown",
    (event) => {
      pressedAt = event.detail === 2 ? at(event) : undefined;
    },
    true,
  );
  page.addEventListener(
    "mouseup",
    (event) => {
      const target = event.target as Element | null;
      if (event.button !== 0 || event.detail !== 2) return;
      if (!target?.hasAttribute?.("data-tauri-drag-region")) return;
      // Tauri would answer too, and could take the window that just grew back to its size.
      event.stopImmediatePropagation();
      if (pressedAt === at(event))
        void getWindow().then((current) => current.toggleMaximize());
    },
    true,
  );
}

if (IS_TAURI && IS_MAC)
  maximizeOnDoubleClick(window, async () =>
    (await import("@tauri-apps/api/window")).getCurrentWindow(),
  );
