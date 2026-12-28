import { describe, expect, it } from "vitest";
import { liveToggle, STOP_CONFIRM_MS, type StopArmed } from "./liveToggle";
import type { EngineState } from "./types";

const NOW = 1_000_000;
const press = (
  state: EngineState,
  armed: StopArmed | null = null,
  more: { entering?: boolean; stopping?: boolean } = {},
) =>
  liveToggle(
    {
      snapshot: { state, startedAt: null, targets: {} },
      entering: false,
      stopping: false,
      lastOperationId: "this",
      ...more,
    },
    armed,
    NOW,
  );
const pressed = (live: string, ago = 1_000): StopArmed => ({
  live,
  at: NOW - ago,
});

describe("liveToggle", () => {
  it("starts with one press and ends with two", () => {
    expect(press("stopped")).toBe("start");
    expect(press("error")).toBe("start");
    for (const state of ["starting", "live"] as const) {
      expect(press(state)).toBe("arm");
      expect(press(state, pressed("this"))).toBe("stop");
      expect(press(state, pressed("this", STOP_CONFIRM_MS + 1))).toBe("arm");
    }
  });

  it("treats a start the engine has not answered as a live", () => {
    expect(press("stopped", null, { entering: true })).toBe("arm");
    expect(press("stopped", pressed("this"), { entering: true })).toBe("stop");
  });

  it("does not end a live with a press that was about the last one", () => {
    expect(press("live", pressed("last"))).toBe("arm");
  });

  it("never starts a live with a press that wanted one to end", () => {
    expect(press("stopped", pressed("this"))).toBeNull();
    expect(press("live", pressed("this"), { stopping: true })).toBeNull();
    expect(press("stopped", null, { stopping: true })).toBeNull();
    expect(press("stopped", pressed("this", STOP_CONFIRM_MS + 1))).toBe(
      "start",
    );
  });
});
