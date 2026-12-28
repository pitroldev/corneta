import { describe, expect, it } from "vitest";
import { defaultConfig, makeTarget } from "./factory";
import {
  rehearsalTested,
  rehearsalVerdict,
  rehearsalWait,
  sameRehearsal,
} from "./rehearsal";
import type { ObsNeed } from "./obsNeed";
import type {
  AppConfig,
  RehearsalObs,
  RehearsalReport,
  RehearsalTarget,
} from "./types";

const target = (patch: Partial<RehearsalTarget> = {}): RehearsalTarget => ({
  targetId: "tgt_a1",
  platformId: "twitch",
  name: "Twitch",
  route: "bandwidthTest",
  outcome: "received",
  ...patch,
});
const report = (patch: Partial<RehearsalReport> = {}): RehearsalReport => ({
  id: "rehearsal",
  phase: "done",
  obs: "started",
  signalArrived: true,
  hasAudio: true,
  secondsLeft: 0,
  targets: [target()],
  cancelled: false,
  ...patch,
});

describe("rehearsalWait", () => {
  const wait = (
    obs: RehearsalObs,
    need: ObsNeed,
    { pasted = false, signalArrived = false } = {},
  ) =>
    rehearsalWait(
      report({ phase: "waitingObs", obs, signalArrived }),
      need,
      pasted,
    );

  it("asks nothing of the streamer while Corneta or OBS works on it", () => {
    expect(rehearsalWait(null, "ok", false)).toBe("picture");
    for (const obs of ["notAsked", "started", "streaming"] as const)
      expect(wait(obs, "point", { pasted: true })).toBe("picture");
    // Solved a moment ago: the engine asks it again by itself.
    for (const obs of ["elsewhere", "unknown"] as const)
      expect(wait(obs, "ok")).toBe("picture");
    expect(wait("refused", "ok", { signalArrived: true })).toBeNull();
  });

  it("sends the streamer to the button only when it brings the picture here", () => {
    expect(wait("refused", "ok")).toBe("byHand");
    expect(wait("unknown", "ok", { pasted: true })).toBe("byHand");
    for (const need of [
      "point",
      "remote",
      "password",
      "retry",
      "paste",
    ] as const)
      for (const obs of ["elsewhere", "refused", "unknown"] as const)
        for (const pasted of [true, false])
          expect(wait(obs, need, { pasted })).toBe("fix");
  });
});

describe("sameRehearsal", () => {
  const before = {
    config: { ...defaultConfig(), targets: [makeTarget("youtube")] },
    chatLogin: {
      twitch: { state: "out" },
      youtube: { state: "connected" },
      kick: { state: "out" },
      instagram: { state: "out" },
    },
    obsEnv: null,
    signIns: { twitch: 0, youtube: 1, kick: 0, instagram: 0 },
    keyChanges: 0,
  } as const satisfies Parameters<typeof sameRehearsal>[0];
  const still = (patch: Partial<Parameters<typeof sameRehearsal>[0]>) =>
    sameRehearsal(before, { ...before, ...patch });
  const edited = (patch: Partial<AppConfig>) =>
    still({ config: { ...before.config, ...patch } });
  const { settings, targets, ingest } = before.config;

  it("stands while nothing it tried changed", () => {
    expect(edited({ targets: structuredClone(targets) })).toBe(true);
    expect(
      edited({ settings: { ...settings, streamTitle: "Another title" } }),
    ).toBe(true);
    // No platform of this live takes the account.
    expect(still({ signIns: { ...before.signIns, kick: 1 } })).toBe(true);
  });

  it("falls with anything that changes how the live goes", () => {
    expect(edited({ targets: [] })).toBe(false);
    expect(edited({ mode: "passthrough" })).toBe(false);
    expect(edited({ ingest: { ...ingest, port: 1940 } })).toBe(false);
    expect(edited({ settings: { ...settings, encoderApp: "other" } })).toBe(
      false,
    );
    expect(edited({ settings: { ...settings, youtubeAutoLive: false } })).toBe(
      false,
    );
    expect(still({ keyChanges: 1 })).toBe(false);
    expect(still({ signIns: { ...before.signIns, youtube: 2 } })).toBe(false);
    expect(
      still({ chatLogin: { ...before.chatLogin, youtube: { state: "out" } } }),
    ).toBe(false);
  });
});

describe("rehearsalVerdict", () => {
  it("passes when the signal arrived and every tested platform received it", () => {
    expect(rehearsalVerdict(report())).toBe("passed");
  });

  it("does not let a skipped platform decide the verdict", () => {
    const skipped = target({ route: null, outcome: "skipped" });
    expect(rehearsalTested(skipped)).toBe(false);
    expect(rehearsalVerdict(report({ targets: [target(), skipped] }))).toBe(
      "passed",
    );
    expect(rehearsalVerdict(report({ targets: [skipped] }))).toBe("passed");
  });

  it("passes with notes on a platform warning or a signal without sound", () => {
    expect(
      rehearsalVerdict(report({ targets: [target({ outcome: "warned" })] })),
    ).toBe("passedWithNotes");
    expect(rehearsalVerdict(report({ hasAudio: false }))).toBe(
      "passedWithNotes",
    );
  });

  it("fails when a tested platform refused or dropped the stream", () => {
    for (const outcome of ["refused", "failed"] as const)
      expect(rehearsalVerdict(report({ targets: [target({ outcome })] }))).toBe(
        "failed",
      );
  });

  it("names a missing OBS signal and a cancelled run before anything else", () => {
    expect(
      rehearsalVerdict(
        report({
          signalArrived: false,
          targets: [target({ outcome: "failed" })],
        }),
      ),
    ).toBe("noSignal");
    expect(rehearsalVerdict(report({ cancelled: true }))).toBe("cancelled");
  });
});
