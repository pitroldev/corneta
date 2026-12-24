import { expect, it, vi } from "vitest";
import { maximizeOnDoubleClick } from "./titleBar";

const bar = {
  hasAttribute: (name: string) => name === "data-tauri-drag-region",
};
const button = { hasAttribute: () => false };

function setup() {
  const listeners = new Map<string, (event: unknown) => void>();
  const toggleMaximize = vi.fn(async () => {});
  maximizeOnDoubleClick(
    {
      addEventListener: (name: string, listener: unknown) =>
        listeners.set(name, listener as (event: unknown) => void),
    } as Pick<Window, "addEventListener">,
    async () => ({ toggleMaximize }),
  );
  return {
    toggleMaximize,
    /** Tells whether Tauri still receives the end of each click. */
    async clickTwice(target: unknown, moved = 0) {
      const reachesTauri: boolean[] = [];
      for (const detail of [1, 2]) {
        const event = { detail, target, button: 0, clientX: 40, clientY: 9 };
        listeners.get("mousedown")!(event);
        const stopImmediatePropagation = vi.fn();
        listeners.get("mouseup")!({
          ...event,
          clientX: event.clientX + moved,
          stopImmediatePropagation,
        });
        reachesTauri.push(!stopImmediatePropagation.mock.calls.length);
      }
      await Promise.resolve();
      return reachesTauri;
    },
  };
}

it("answers a double click on the bar once, instead of Tauri", async () => {
  const { toggleMaximize, clickTwice } = setup();
  expect(await clickTwice(bar)).toEqual([true, false]);
  expect(toggleMaximize).toHaveBeenCalledOnce();
});

it("leaves the window as it is when the second click drags it", async () => {
  const { toggleMaximize, clickTwice } = setup();
  await clickTwice(bar, 12);
  expect(toggleMaximize).not.toHaveBeenCalled();
});

it("ignores a double click on a button of the bar", async () => {
  const { toggleMaximize, clickTwice } = setup();
  expect(await clickTwice(button)).toEqual([true, true]);
  expect(toggleMaximize).not.toHaveBeenCalled();
});
