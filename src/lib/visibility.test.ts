import { afterEach, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllGlobals());

it("marks the page while it is hidden or another program has the focus", async () => {
  const marks = new Set<string>();
  const page = Object.assign(new EventTarget(), {
    hidden: false,
    hasFocus: (): boolean => true,
    documentElement: {
      toggleAttribute: (name: string, on: boolean) =>
        on ? marks.add(name) : marks.delete(name),
    },
  });
  const view = new EventTarget();
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", view);
  await import("./visibility");
  expect([...marks]).toEqual([]);

  page.hasFocus = () => false;
  view.dispatchEvent(new Event("blur"));
  expect([...marks]).toEqual(["data-window-inactive"]);

  page.hidden = true;
  page.dispatchEvent(new Event("visibilitychange"));
  expect([...marks].sort()).toEqual([
    "data-window-hidden",
    "data-window-inactive",
  ]);

  Object.assign(page, { hidden: false, hasFocus: () => true });
  view.dispatchEvent(new Event("focus"));
  expect([...marks]).toEqual([]);
});
