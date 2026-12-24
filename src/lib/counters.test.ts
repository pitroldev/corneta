import { describe, expect, it } from "vitest";
import {
  MAX_COUNTER_VALUE,
  counterValue,
  withCounter,
  withoutCounter,
} from "./counters";
import { defaultConfig } from "./factory";
import type { AppSettings } from "./types";

const settings = (patch: Partial<AppSettings> = {}): AppSettings => ({
  ...defaultConfig().settings,
  ...patch,
});

describe("counters", () => {
  it("starts on the stream and leaves the phone's built-in keys alone", () => {
    const patch = withCounter(settings(), "skull", "Deaths");
    expect(patch.counters).toEqual([
      expect.objectContaining({ name: "Deaths", icon: "skull", shown: true }),
    ]);
    expect(patch).not.toHaveProperty("deckLayout");
  });

  it("joins a customized phone only while there is a free key", () => {
    const patch = withCounter(
      settings({ deckLayout: ["mark", "brb"] }),
      "flag",
      "Losses",
    );
    expect(patch.deckLayout).toEqual([
      "mark",
      "brb",
      `counter:${patch.counters![0]!.id}`,
    ]);
    const full = Array.from({ length: 10 }, (_, i) => `combo:${i}`);
    expect(
      withCounter(settings({ deckLayout: full }), "flag", "Losses"),
    ).not.toHaveProperty("deckLayout");
  });

  it("leaves with its key on the phone", () => {
    const added = settings(
      withCounter(settings({ deckLayout: ["mark"] }), "star", "Goals"),
    );
    const patch = withoutCounter(added, added.counters[0]!.id);
    expect(patch).toEqual({ counters: [], deckLayout: ["mark"] });
  });

  it("reads a typed number", () => {
    expect(counterValue("27")).toBe(27);
    expect(counterValue(" 1.234 ")).toBe(1234);
    expect(counterValue("-3")).toBe(3);
    expect(counterValue("")).toBe(0);
    expect(counterValue("999999999")).toBe(MAX_COUNTER_VALUE);
  });
});
