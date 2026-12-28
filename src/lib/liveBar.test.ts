import { describe, expect, it } from "vitest";
import { barTopic, startStep, strayClicks, type BarFacts } from "./liveBar";

const calm: BarFacts = {
  state: "stopped",
  asked: false,
  rehearsing: false,
  rehearsed: false,
  failed: false,
  stillOpen: false,
  warned: false,
  updating: false,
  enabled: 4,
  pending: 0,
  obs: "ok",
  upload: "ok",
};
const topic = (facts: Partial<BarFacts>) => barTopic({ ...calm, ...facts });

describe("barTopic", () => {
  it("is ready when nothing is missing", () => {
    expect(topic({})).toBe("ready");
    expect(topic({ obs: "checking", upload: "unknown" })).toBe("ready");
    expect(topic({ upload: "warn" })).toBe("ready");
  });

  it("follows a start from the click until the engine answers", () => {
    expect(topic({ asked: true })).toBe("starting");
    expect(topic({ state: "starting", failed: true })).toBe("starting");
  });

  it("shows the rehearsal over an older failure", () => {
    expect(topic({ rehearsing: true, failed: true })).toBe("rehearsing");
    expect(topic({ rehearsed: true, failed: true })).toBe("rehearsed");
  });

  it("stays on a rehearsal that a start does not interrupt", () => {
    expect(topic({ rehearsing: true, asked: true })).toBe("rehearsing");
  });

  it("puts a failure before what was already missing", () => {
    expect(topic({ failed: true, pending: 1, obs: "opens" })).toBe("failed");
    expect(topic({ failed: true, stillOpen: true })).toBe("failed");
  });

  it("asks about OBS even over what the last try left behind", () => {
    expect(topic({ warned: true, failed: true })).toBe("askObs");
    expect(topic({ warned: true, rehearsed: true })).toBe("askObs");
    expect(topic({ warned: true, updating: true })).toBe("updating");
  });

  it("offers the way back to a live that is still open", () => {
    expect(topic({ stillOpen: true, pending: 1 })).toBe("stillOpen");
    expect(topic({ stillOpen: true, warned: true })).toBe("askObs");
  });

  it("only stops for keys when no platform can go", () => {
    expect(topic({ enabled: 0 })).toBe("noPlatform");
    expect(topic({ enabled: 2, pending: 2 })).toBe("noKey");
    expect(topic({ enabled: 2, pending: 1, obs: "opens" })).toBe("someNoKey");
  });

  it("mentions OBS and the internet once the platforms are fine", () => {
    expect(topic({ obs: "opens", upload: "bad" })).toBe("obs");
    expect(topic({ upload: "bad" })).toBe("slowInternet");
  });

  it("does not offer a live while Corneta updates", () => {
    expect(topic({ updating: true })).toBe("updating");
    expect(topic({ updating: true, stillOpen: true })).toBe("updating");
  });
});

describe("strayClicks", () => {
  it("drops the second half of a double click on a button that is gone", () => {
    for (const bar of ["ready", "starting"] as const) {
      expect(strayClicks(bar, 1000)(2, 1499)).toBe(true);
      expect(strayClicks(bar, 1000)(1, 1500)).toBe(false);
    }
  });

  it("never goes live for whoever keeps clicking where the stream was cut", () => {
    const stray = strayClicks("ready", 1000);
    for (let at = 1100; at <= 5000; at += 150) expect(stray(1, at)).toBe(true);
    expect(stray(1, 5600)).toBe(false);
  });

  it("cancels for whoever keeps clicking on Cancel", () => {
    for (const bar of ["starting", "rehearsing"] as const) {
      const stray = strayClicks(bar, 1000);
      expect([1150, 1300, 1450, 1600].map((at) => stray(1, at))).toEqual([
        true,
        true,
        true,
        false,
      ]);
    }
  });

  it("always answers the keyboard and screen readers", () => {
    expect(strayClicks("ready", 1000)(0, 1000)).toBe(false);
  });
});

describe("startStep", () => {
  const step = (facts: Partial<Parameters<typeof startStep>[0]>) =>
    startStep({
      ingestLive: false,
      obsStart: null,
      late: false,
      need: "ok",
      autoStart: true,
      ...facts,
    });

  it("moves on as soon as the picture arrives", () => {
    expect(step({ ingestLive: true, obsStart: "obs-failed" })).toBe("picture");
  });

  it("tells what became of OBS", () => {
    expect(step({})).toBe("entering");
    expect(step({ obsStart: "opening" })).toBe("openingObs");
    expect(step({ obsStart: "obs-ok" })).toBe("entering");
    expect(step({ obsStart: "obs-elsewhere" })).toBe("elsewhere");
    expect(step({ obsStart: "obs-failed" })).toBe("refused");
    expect(step({ obsStart: "manual" })).toBe("byHand");
  });

  it.each(["manual", "obs-failed", "obs-refused"] as const)(
    "never sends anyone to a button that could air the picture somewhere else (%s)",
    (obsStart) => {
      expect(step({ obsStart, need: "point" })).toBe("elsewhere");
      expect(step({ obsStart, need: "point", autoStart: false })).toBe("fix");
      for (const need of [
        "open",
        "opens",
        "install",
        "password",
        "remote",
        "retry",
        "paste",
      ] as const)
        expect(step({ obsStart, need, late: true })).toBe("fix");
      expect(step({ obsStart, need: "checking" })).toBe("entering");
    },
  );

  it("only calls the picture late when nothing else explains the wait", () => {
    expect(step({ late: true, obsStart: "obs-ok" })).toBe("late");
    expect(step({ late: true, obsStart: "manual" })).toBe("byHand");
  });
});
