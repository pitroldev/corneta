import { describe, expect, it } from "vitest";
import { unrecordedCause } from "./reportUtils";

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
