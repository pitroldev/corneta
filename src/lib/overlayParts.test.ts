import { describe, expect, it } from "vitest";
import {
  isOn,
  obsStep,
  withSwitch,
  type ObsSight,
  type OverlaySwitches,
} from "./overlayParts";

const all: OverlaySwitches = { overlayEnabled: true, overlayOff: [] };
const none: OverlaySwitches = { overlayEnabled: false, overlayOff: [] };

describe("isOn", () => {
  it("needs the overlays running and the overlay itself on", () => {
    expect(isOn(all, "chat")).toBe(true);
    expect(isOn({ ...all, overlayOff: ["chat"] }, "chat")).toBe(false);
    expect(isOn(none, "chat")).toBe(false);
  });
});

describe("withSwitch", () => {
  it("starts with only the one that was asked for", () => {
    expect(withSwitch(none, "alerts", true)).toEqual({
      overlayEnabled: true,
      overlayOff: ["chat", "highlight", "counter"],
    });
  });

  it("forgets what was off before everything stopped", () => {
    const stopped = { overlayEnabled: false, overlayOff: ["alerts"] };
    expect(withSwitch(stopped, "alerts", true)).toEqual({
      overlayEnabled: true,
      overlayOff: ["chat", "highlight", "counter"],
    });
  });

  it("adds one more and leaves the others as they are", () => {
    const chat = {
      overlayEnabled: true,
      overlayOff: ["alerts", "highlight", "counter"],
    };
    expect(withSwitch(chat, "counter", true)).toEqual({
      overlayEnabled: true,
      overlayOff: ["alerts", "highlight"],
    });
  });

  it("takes one off without touching the others", () => {
    expect(withSwitch(all, "chat", false)).toEqual({
      overlayEnabled: true,
      overlayOff: ["chat"],
    });
    expect(withSwitch({ ...all, overlayOff: ["chat"] }, "chat", false)).toEqual(
      { overlayEnabled: true, overlayOff: ["chat"] },
    );
  });

  it("stops everything with the last one", () => {
    const chat = {
      overlayEnabled: true,
      overlayOff: ["alerts", "highlight", "counter"],
    };
    expect(withSwitch(chat, "chat", false).overlayEnabled).toBe(false);
  });

  it("ignores names from another version", () => {
    const odd = { overlayEnabled: true, overlayOff: ["banner", "alerts"] };
    expect(withSwitch(odd, "alerts", true)).toEqual({
      overlayEnabled: true,
      overlayOff: [],
    });
  });
});

describe("obsStep", () => {
  const step = (sight: Partial<ObsSight>) =>
    obsStep({
      app: "obs",
      need: "ok",
      reachable: true,
      there: false,
      settling: false,
      ...sight,
    });

  it("offers to add the overlay to an OBS that answers", () => {
    expect(step({})).toBe("put");
    expect(step({ need: "point" })).toBe("put");
  });

  it("has nothing left to do once OBS has it", () => {
    expect(step({ there: true })).toBe("there");
    expect(step({ there: true, app: "streamlabs" })).toBe("there");
    expect(step({ there: true, reachable: false, need: "opens" })).toBe(
      "there",
    );
  });

  it("does not say it is missing while OBS may still come back to it", () => {
    expect(step({ settling: true })).toBe("wait");
    expect(step({ need: "checking", reachable: false })).toBe("wait");
  });

  it("asks for a running OBS before anything else", () => {
    expect(step({ need: "opens", reachable: false })).toBe("fix");
    expect(step({ need: "opens", reachable: false, settling: true })).toBe(
      "fix",
    );
    expect(step({ need: "password", reachable: false })).toBe("fix");
  });

  it("explains how to add it by hand where Corneta cannot", () => {
    expect(step({ app: "streamlabs", need: "ok" })).toBe("byHand");
    expect(step({ app: "other", need: "paste", reachable: false })).toBe(
      "byHand",
    );
    expect(step({ need: "ok", reachable: false })).toBe("byHand");
  });
});
