import { describe, expect, it } from "vitest";
import { ROW_TONE, rowState } from "./liveRow";
import type { TargetState } from "./types";

const nothing = { losing: false, check: null, fixed: false };
const row = (
  state: TargetState,
  seen: Partial<Parameters<typeof rowState>[1]> = {},
) => rowState({ state }, { ...nothing, ...seen });
const issue = { kind: "confirmedWithIssue", topic: "keyframes" } as const;

describe("rowState", () => {
  it("is quiet until the platform receives something", () => {
    expect(rowState(undefined, nothing)).toBe("idle");
    for (const state of ["waiting", "connecting"] as const)
      expect(ROW_TONE[row(state)]).toBe("quiet");
  });

  it("turns yellow only while frames are lost", () => {
    expect(row("live", { losing: true })).toBe("losing");
    expect(row("live")).toBe("live");
    expect(row("brb", { losing: true })).toBe("losing");
  });

  it("repeats what the platform says about the live", () => {
    expect(row("live", { check: { kind: "confirmed" } })).toBe("live");
    expect(row("live", { check: { kind: "notLive" } })).toBe("hidden");
    expect(row("live", { check: issue })).toBe("warned");
  });

  it("drops the platform's warning once Corneta re-encodes", () => {
    expect(row("live", { check: issue, fixed: true })).toBe("live");
  });

  it("keeps the pause over a warning nobody would see", () => {
    expect(row("brb", { check: issue })).toBe("brb");
    expect(row("brb", { check: { kind: "notLive" } })).toBe("hidden");
  });

  it("ignores old losses once the platform stopped receiving", () => {
    expect(row("paused", { losing: true })).toBe("paused");
    expect(row("reconnecting", { losing: true })).toBe("reconnecting");
  });

  it("tells a live the platform closed from one that failed", () => {
    expect(rowState({ state: "error" }, nothing)).toBe("failed");
    expect(
      rowState({ state: "error", broadcast: { ended: false } }, nothing),
    ).toBe("failed");
    expect(
      rowState({ state: "error", broadcast: { ended: true } }, nothing),
    ).toBe("ended");
    expect(row("signal-lost")).toBe("noPicture");
  });
});
