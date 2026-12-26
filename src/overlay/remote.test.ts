import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mountPage, type AppWord, type PageWord } from "./remote";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function preview() {
  const told: AppWord[] = [];
  const contentWindow = {
    postMessage: ({ corneta }: { corneta: AppWord }) => told.push(corneta),
  };
  const listeners = new Set<(event: unknown) => void>();
  vi.stubGlobal("addEventListener", (_: string, hear: () => void) =>
    listeners.add(hear),
  );
  vi.stubGlobal("removeEventListener", (_: string, hear: () => void) =>
    listeners.delete(hear),
  );
  const options = {
    media: vi.fn(() => Promise.resolve(null)),
    onReady: vi.fn(),
    onStart: vi.fn(),
    onProblem: vi.fn(),
  };
  const frame = { contentWindow, src: "" };
  const page = mountPage(
    frame as unknown as HTMLIFrameElement,
    "http://127.0.0.1:7393/alerts?preview=1",
    options,
  );
  return {
    ...page,
    ...options,
    frame,
    told,
    does: () => told.map((word) => word.do),
    listeners,
    says: (corneta: PageWord, source: unknown = contentWindow) =>
      listeners.forEach((hear) => hear({ source, data: { corneta } })),
  };
}
const code = (css: string) => ({
  overlayCode: { chat: { use: "css", css } } as const,
});

it("tells the page nothing before it is there, and then only the latest", () => {
  const page = preview();
  page.update({ overlayLook: { accent: "#111111" } });
  page.replay({ kind: "raid", quiet: true });
  page.update({ overlayLook: { accent: "#222222" } });
  expect(page.told).toEqual([]);
  page.says({ did: "ready" });
  expect(page.onReady).toHaveBeenCalled();
  expect(page.told).toMatchObject([
    { do: "update", settings: { overlayLook: { accent: "#222222" } } },
    // Whatever was asked for first would otherwise show another alert.
    { do: "replay", options: { kind: "raid" } },
  ]);
  page.says({ did: "ready" });
  expect(page.does()).toEqual(["update", "replay", "update"]);
});

it("waits for whoever is typing, but not for the other changes", () => {
  const page = preview();
  page.says({ did: "ready" });
  page.update(code("a"));
  expect(page.told).toHaveLength(1);
  page.update(code("ab"));
  vi.advanceTimersByTime(200);
  page.update(code("abc"));
  vi.advanceTimersByTime(200);
  expect(page.told).toHaveLength(1);
  vi.advanceTimersByTime(200);
  expect(page.told).toHaveLength(2);
  expect(page.told[1]).toMatchObject({ settings: code("abc") });
  // Playing it again shows what was just typed.
  page.update(code("abcd"));
  page.replay();
  expect(page.does().slice(2)).toEqual(["update", "replay"]);
});

it("only hears its own page, and sends it nothing but the overlays", () => {
  const page = preview();
  const settings = { overlayPos: "top-left", language: "en", keys: "private" };
  page.update(settings as object);
  page.says({ did: "ready" }, {});
  expect(page.onReady).not.toHaveBeenCalled();
  page.says({ did: "ready" });
  expect(page.told).toEqual([
    { do: "update", settings: { overlayPos: "top-left" }, counters: undefined },
  ]);
  page.says({ did: "fail", problem: { kind: "script", text: "x" } });
  expect(page.onProblem).toHaveBeenCalledWith({ kind: "script", text: "x" });
  page.remove();
  expect(page.listeners.size).toBe(0);
});
