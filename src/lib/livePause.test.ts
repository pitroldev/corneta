import { describe, expect, it } from "vitest";
import {
  coversLoss,
  ENTER_PATIENCE_MS,
  lostObs,
  NO_PAUSE,
  pausePhase,
  pauseReach,
  pauseTime,
  RETURN_PATIENCE_MS,
  watchPause,
  wayBack,
  type PausePhase,
  type PauseWatch,
} from "./livePause";
import type { EngineSnapshot, TargetState, TargetStatus } from "./types";

const targets = (
  ...states: (TargetState | [TargetState, "vertical"])[]
): EngineSnapshot["targets"] =>
  Object.fromEntries(
    states.map((given, i) => {
      const [state, vertical] = Array.isArray(given) ? given : [given];
      const targetId = `t${i}`;
      return [
        targetId,
        {
          targetId,
          name: targetId,
          state,
          ...(vertical && { verticalFeed: true }),
        } as TargetStatus,
      ];
    }),
  );
const live = (
  states: Parameters<typeof targets>,
  more: Partial<EngineSnapshot> = {},
): EngineSnapshot => ({
  state: "live",
  startedAt: 0,
  ingestLive: true,
  targets: targets(...states),
  ...more,
});
const paused = (
  states: Parameters<typeof targets>,
  brbSince: number,
  more: Partial<EngineSnapshot> = {},
) => live(states, { forcedBrb: true, brbSince, ...more });

/** Plays what the engine said, each word with the moment it came. */
const play = (...words: [number, EngineSnapshot][]) =>
  words.reduce<PauseWatch>(
    (watch, [at, word]) => watchPause(watch, word, at),
    NO_PAUSE,
  );

describe("the time of a pause", () => {
  it("is the engine's, whenever this window started to look", () => {
    const late = play([90_000, paused(["brb"], 5_000)]);
    expect(late.since).toBe(5_000);
    expect(pausePhase(late)).toBe("on");
  });

  it("does not move while the same pause goes on", () => {
    const watch = play(
      [1_000, paused(["live"], 1_000)],
      [2_000, paused(["brb"], 1_000)],
      [60_000, paused(["brb"], 1_000)],
    );
    expect(watch.since).toBe(1_000);
  });

  it("starts over in the next pause, even with the first still leaving", () => {
    const watch = play(
      [1_000, paused(["brb"], 1_000)],
      [9_000, live(["brb"])],
      [9_500, paused(["brb"], 9_500)],
    );
    expect(watch).toMatchObject({ since: 9_500, leavingSince: null });
  });

  it("reads as a clock", () => {
    expect(pauseTime(0)).toBe("00:00");
    expect(pauseTime(-3_000)).toBe("00:00");
    expect(pauseTime(252_900)).toBe("04:12");
    expect(pauseTime(3_599_000)).toBe("59:59");
    expect(pauseTime(3_852_000)).toBe("1:04:12");
  });
});

describe("going on a pause", () => {
  const began: [number, EngineSnapshot] = [0, paused(["live", "live"], 0)];

  it("lasts until no platform has the picture anymore", () => {
    const entering = play(began);
    expect(pausePhase(entering)).toBe("entering");
    const half = watchPause(entering, paused(["brb", "live"], 0), 400);
    expect(pausePhase(half)).toBe("entering");
    const whole = watchPause(half, paused(["brb", "brb"], 0), 500);
    expect(pausePhase(whole)).toBe("on");
    // One that joins the live later gets the pause screen from the start.
    const joined = paused(["brb", "brb", "live"], 0);
    expect(pausePhase(watchPause(whole, joined, 30_000))).toBe("on");
  });

  it("waits for a platform that reconnects, however long that takes", () => {
    const away = paused(["reconnecting"], 0);
    const later = play([0, away], [60_000, away]);
    expect(pausePhase(later)).toBe("entering");
    const back = watchPause(later, paused(["brb"], 0), 61_000);
    expect(pausePhase(back)).toBe("on");
    // It fell again, and gets the pause screen again.
    expect(pausePhase(watchPause(back, away, 90_000))).toBe("on");
  });

  it("does not wait for the second canvas of OBS, which never gets it", () => {
    const only = paused([["live", "vertical"]], 0);
    const late = play([0, only], [ENTER_PATIENCE_MS, only]);
    expect(pausePhase(late)).toBe("on");
    expect(pauseReach(only.targets, "on").mic).toBe("none");
  });

  it("stops waiting for a platform that keeps the picture", () => {
    const half = paused(["brb", "live"], 0);
    expect(pausePhase(play(began, [ENTER_PATIENCE_MS - 1, half]))).toBe(
      "entering",
    );
    const late = play(began, [ENTER_PATIENCE_MS, half]);
    expect(pausePhase(late)).toBe("on");
    expect(pauseReach(half.targets, "on")).toMatchObject({
      mic: "some",
      open: [{ name: "t1" }],
    });
  });

  it("can be called off before it gets there", () => {
    const leaving = play(began, [200, live(["live", "live"])]);
    expect(pausePhase(leaving)).toBe("returning");
  });

  it("starts over in a second pause", () => {
    const again = play(
      [0, paused(["brb"], 0)],
      [9_000, live(["brb"])],
      [12_000, live(["live"])],
      [20_000, paused(["live"], 20_000)],
    );
    expect(pausePhase(again)).toBe("entering");
  });
});

describe("coming back", () => {
  const began: [number, EngineSnapshot] = [0, paused(["brb", "brb"], 0)];

  it("lasts until a platform gets the picture again", () => {
    const leaving = play(began, [5_000, live(["brb", "brb"])]);
    expect(pausePhase(leaving)).toBe("returning");
    expect(leaving.since).toBe(0);
    expect(wayBack(leaving, live(["brb", "brb"]))).toBeNull();

    const back = watchPause(leaving, live(["live", "brb"]), 9_000);
    expect(pausePhase(back)).toBe("off");
    expect(wayBack(back, live(["live", "brb"]))).toBe("back");
  });

  it("waits for the platforms to notice a pause that lasted an instant", () => {
    const leaving = play(
      [0, paused(["live"], 0)],
      [300, live(["live"])],
      [900, live(["live"])],
    );
    expect(pausePhase(leaving)).toBe("returning");
    const seen = watchPause(leaving, live(["brb"]), 1_000);
    expect(pausePhase(seen)).toBe("returning");
    expect(watchPause(seen, live(["live"]), 6_000)).toBe(NO_PAUSE);
    // The screen never got there.
    expect(watchPause(leaving, live(["live"]), 2_000)).toBe(NO_PAUSE);
  });

  it("gives up on a picture that does not come", () => {
    const late = 1_000 + RETURN_PATIENCE_MS;
    const words: Parameters<typeof play> = [
      began,
      [1_000, live(["brb", "brb"])],
    ];
    expect(play(...words, [late - 1, live(["brb", "brb"])]).stuck).toBe(false);
    const stuck = play(...words, [late, live(["brb", "brb"])]);
    expect(stuck.stuck).toBe(true);
    expect(pausePhase(stuck)).toBe("off");
    expect(wayBack(stuck, live(["brb", "brb"]))).toBe("stuck");
    expect(watchPause(stuck, live(["live", "brb"]), late + 9_000)).toBe(
      NO_PAUSE,
    );
  });

  it("says that OBS is gone instead of waiting for it", () => {
    const gone = live(["brb", "brb"], { ingestLive: false });
    const watch = play(began, [1_000, gone]);
    expect(watch).toBe(NO_PAUSE);
    expect(wayBack(watch, gone)).toBe("noPicture");
  });

  it("never calls a platform that reconnects the picture back", () => {
    const leaving = play(
      [0, paused(["brb"], 0)],
      [1_000, live(["reconnecting"])],
    );
    expect(pausePhase(leaving)).toBe("returning");
    const later = watchPause(leaving, live(["reconnecting"]), 60_000);
    expect(later).toBe(NO_PAUSE);
    expect(wayBack(later, live(["reconnecting"]))).toBe("over");
  });

  it("ends with the live, or with another pause", () => {
    const off = { ...live([]), state: "stopped" } as const;
    expect(play(began, [1_000, off])).toBe(NO_PAUSE);
    expect(wayBack(NO_PAUSE, off)).toBe("over");
    const again = paused(["brb"], 2_000);
    expect(wayBack(play(began, [2_000, again]), again)).toBe("over");
  });

  it("ignores a second canvas that never left the air", () => {
    const leaving = play(
      [0, paused(["brb", ["live", "vertical"]], 0)],
      [1_000, live(["brb", ["live", "vertical"]])],
    );
    expect(pausePhase(leaving)).toBe("returning");
  });
});

describe("a pause screen nobody asked for", () => {
  it("is no pause: OBS stopped and Corneta covers", () => {
    const covered = live(["brb", "brb"], { ingestLive: false });
    expect(coversLoss(covered)).toBe(true);
    expect(pausePhase(play([0, covered]))).toBe("off");
    expect(coversLoss(live(["brb"]))).toBe(false);
    expect(coversLoss(live(["signal-lost"], { ingestLive: false }))).toBe(
      false,
    );
  });
});

describe("OBS gone in the middle of a live", () => {
  const gone = { ingestLive: false };

  it("is one trouble, with a pause screen in its place or not", () => {
    expect(lostObs(live(["brb", "brb"], gone))).toBe(true);
    expect(lostObs(live(["signal-lost", "error"], gone))).toBe(true);
  });

  it("is not a platform that fell, nor a second canvas without its picture", () => {
    expect(lostObs(live(["error", "live"]))).toBe(false);
    expect(lostObs(live(["live", ["signal-lost", "vertical"]]))).toBe(false);
  });
});

describe("the microphone during a pause", () => {
  const reachIn = (
    phase: PausePhase,
    ...states: Parameters<typeof targets>
  ) => {
    const { mic, open, waiting } = pauseReach(targets(...states), phase);
    return [mic, [...open, ...waiting].map(({ name }) => name).join(" ")];
  };
  const reach = (...states: Parameters<typeof targets>) =>
    reachIn("on", ...states);

  it("is never called muted before the pause screen gets there", () => {
    expect(reachIn("entering", "live", "live")).toEqual(["none", "t0 t1"]);
    expect(reachIn("entering", "brb", "live")).toEqual(["none", "t1"]);
    expect(reachIn("entering", "reconnecting", "connecting")).toEqual([
      "wait",
      "t0 t1",
    ]);
    // Called off before it got anywhere.
    expect(reachIn("returning", "live", "live")).toEqual(["none", "t0 t1"]);
  });

  it("stays on wherever the pause screen did not get to", () => {
    expect(reach("brb", "live", "brb")).toEqual(["some", "t1"]);
    expect(reach("live", "live")).toEqual(["none", "t0 t1"]);
    expect(reachIn("returning", "brb", "live")).toEqual(["some", "t1"]);
  });

  it("is muted wherever the pause screen goes", () => {
    expect(reach("brb", "brb")).toEqual(["all", ""]);
    expect(reach("brb")).toEqual(["one", ""]);
    expect(reach("brb", "error", "paused")).toEqual(["one", ""]);
  });

  it("is never called muted for a platform that is still connecting", () => {
    expect(reach("brb", "connecting")).toEqual(["but", "t1"]);
    expect(reach("brb", "live", "reconnecting")).toEqual(["some", "t1 t2"]);
    expect(reach("reconnecting", "reconnecting")).toEqual(["wait", "t0 t1"]);
    expect(reach("error", "paused")).toEqual([null, ""]);
  });

  it("stays on in the second canvas of OBS", () => {
    expect(reach("brb", ["live", "vertical"])).toEqual(["some", "t1"]);
    expect(reach(["live", "vertical"])).toEqual(["none", "t0"]);
    expect(reach("brb", "brb", ["error", "vertical"])).toEqual(["all", ""]);
  });
});
