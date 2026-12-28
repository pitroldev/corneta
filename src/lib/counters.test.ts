import { describe, expect, it } from "vitest";
import {
  byShortcut,
  MAX_COUNTER_VALUE,
  counterValue,
  withCounter,
  withCounterBack,
  withoutCounter,
} from "./counters";
import { defaultConfig } from "./factory";
import type { AppSettings, Counter } from "./types";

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

  it("changes with the shortcuts the first one that viewers see", () => {
    const [hidden, wins, losses] = [false, true, true].map((shown) => ({
      shown,
    }));
    expect(byShortcut([hidden!, wins!, losses!])).toBe(wins);
    expect(byShortcut([hidden!])).toBe(hidden);
    expect(byShortcut([])).toBeUndefined();
  });

  it("leaves with its key on the phone", () => {
    const added = settings(
      withCounter(settings({ deckLayout: ["mark"] }), "star", "Goals"),
    );
    const patch = withoutCounter(added, added.counters[0]!.id);
    expect(patch).toEqual({ counters: [], deckLayout: ["mark"] });
  });

  it("comes back to its place with its key on the phone, next to what changed since", () => {
    const [deaths, wins, losses] = ["deaths", "wins", "losses"].map(
      (id): Counter => ({ id, name: id, icon: "star", shown: true }),
    );
    const before = settings({
      counters: [deaths!, wins!],
      deckLayout: ["mark", "counter:deaths", "counter:wins"],
    });
    const back = (patch: Partial<AppSettings> = {}) =>
      withCounterBack(
        { ...before, ...withoutCounter(before, "deaths"), ...patch },
        before,
        "deaths",
      );
    expect(back()).toEqual({
      counters: before.counters,
      deckLayout: before.deckLayout,
    });
    expect(
      back({
        counters: [{ ...wins!, name: "GGs" }, losses!],
        deckLayout: ["brb", "mark", "counter:wins"],
      }),
    ).toEqual({
      counters: [deaths, { ...wins, name: "GGs" }, losses],
      deckLayout: ["brb", "counter:deaths", "mark", "counter:wins"],
    });
    expect(withCounterBack(before, before, "deaths")).toEqual({});
  });

  it("takes no key back on a phone that was reset or has no free one", () => {
    const only: Counter = { id: "deaths", name: "", icon: "star", shown: true };
    const before = settings({
      counters: [only],
      deckLayout: ["mark", "counter:deaths"],
    });
    const back = (deckLayout: string[], was = before) =>
      withCounterBack({ ...was, counters: [], deckLayout }, was, "deaths");
    expect(back([])).toEqual({ counters: [only] });
    expect(back(Array.from({ length: 10 }, (_, i) => `combo:${i}`))).toEqual({
      counters: [only],
    });
    const alone = settings({
      counters: [only],
      deckLayout: ["counter:deaths"],
    });
    expect(back([], alone)).toEqual({
      counters: [only],
      deckLayout: ["counter:deaths"],
    });
    const builtIn = settings({ counters: [only] });
    expect(back(["mark"], builtIn)).toEqual({ counters: [only] });
  });

  it("reads a typed number", () => {
    expect(counterValue("27")).toBe(27);
    expect(counterValue(" 1.234 ")).toBe(1234);
    expect(counterValue("-3")).toBe(3);
    expect(counterValue("")).toBe(0);
    expect(counterValue("999999999")).toBe(MAX_COUNTER_VALUE);
  });
});
