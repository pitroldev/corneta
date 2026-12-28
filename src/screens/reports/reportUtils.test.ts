import { describe, expect, it } from "vitest";
import { sampleAt, unrecordedCause } from "./reportUtils";

describe("sampleAt", () => {
  const samples = [{ t: 100 }, { t: 200 }, { t: 300 }];

  it.each([
    [50, 0],
    [100, 0],
    [101, 1],
    [200, 1],
    [299, 2],
    [900, 2],
  ])("puts the instant %i on reading %i", (epoch, index) => {
    expect(sampleAt(samples, epoch)).toBe(index);
  });

  it("stays at the start without any reading", () => {
    expect(sampleAt([], 100)).toBe(0);
  });
});

describe("unrecordedCause", () => {
  it.each([
    ["disk", "disk"],
    ["noDir", "folder"],
    ["giveup", "failed"],
    ["died", "failed"],
  ])("explains %s whatever the setting says now", (reason, cause) => {
    expect(unrecordedCause(reason, true)).toBe(cause);
    expect(unrecordedCause(reason, false)).toBe(cause);
  });

  it("suggests turning recording on only while it is off", () => {
    for (const reason of [undefined, "stopped"]) {
      expect(unrecordedCause(reason, false)).toBe("off");
      expect(unrecordedCause(reason, true)).toBe("on");
    }
  });
});
