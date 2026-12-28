import { describe, expect, it, vi } from "vitest";
import { startObs, type ObsControls } from "./startObs";
import type { ObsAnswer, ObsCheck, ObsEnvironment } from "./types";

const CLOSED: ObsEnvironment = {
  installed: true,
  running: false,
  websocketEnabled: true,
  websocketPort: 4455,
  authRequired: true,
  streamlabs: false,
};
const check = (patch: Partial<ObsCheck> = {}): ObsCheck => ({
  reachable: true,
  pointingAtCorneta: true,
  width: 1920,
  height: 1080,
  fps: 60,
  ...patch,
});
const NO_ANSWER = check({ reachable: false, width: 0, height: 0, fps: 0 });

function controls(patch: Partial<ObsControls> = {}): ObsControls {
  return {
    check: vi.fn(async () => check()),
    environment: vi.fn(async () => CLOSED),
    open: vi.fn(async () => {}),
    stream: vi.fn(async (): Promise<ObsAnswer> => "done"),
    waiting: () => true,
    onOpening: vi.fn(),
    sleep: vi.fn(async () => {}),
    ...patch,
  };
}

const answers = (answer: ObsAnswer) =>
  vi.fn<ObsControls["stream"]>().mockResolvedValue(answer);
/** Silent until OBS is open. */
const answersOnceOpen = (answer: ObsAnswer = "done") =>
  answers(answer).mockRejectedValueOnce(new Error("closed"));

describe("startObs", () => {
  it("only asks an open OBS to stream", async () => {
    const obs = controls();
    await expect(startObs(obs, false)).resolves.toBe("obs-ok");
    expect(obs.check).not.toHaveBeenCalled();
    expect(obs.open).not.toHaveBeenCalled();
  });

  it("opens a closed OBS, waits until it finishes loading and starts it", async () => {
    const checks = [
      NO_ANSWER,
      check({ width: 0, height: 0, fps: 0, pointingAtCorneta: false }),
      check(),
    ];
    const obs = controls({
      stream: answersOnceOpen(),
      check: vi.fn(async () => checks.shift() ?? check()),
    });
    await expect(startObs(obs, false)).resolves.toBe("obs-ok");
    expect(obs.onOpening).toHaveBeenCalledOnce();
    expect(obs.open).toHaveBeenCalledOnce();
    expect(obs.check).toHaveBeenCalledTimes(3);
    expect(obs.stream).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["elsewhere", "obs-elsewhere", false],
    ["elsewhere", "obs-elsewhere", true],
    ["refused", "obs-refused", false],
    ["refused", "obs-refused", true],
  ] as const)(
    "takes %s as the last word of an open OBS",
    async (answer, outcome, byHand) => {
      const obs = controls({ stream: answers(answer) });
      await expect(startObs(obs, byHand)).resolves.toBe(outcome);
      expect(obs.stream).toHaveBeenCalledOnce();
      expect(obs.open).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["elsewhere", "obs-elsewhere"],
    ["refused", "obs-refused"],
  ] as const)(
    "takes %s as the last word of an OBS it opened",
    async (answer, outcome) => {
      const obs = controls({ stream: answersOnceOpen(answer) });
      await expect(startObs(obs, false)).resolves.toBe(outcome);
      expect(obs.stream).toHaveBeenCalledTimes(2);
      expect(obs.sleep).toHaveBeenCalledOnce();
    },
  );

  it.each([
    ["OBS is already open", { ...CLOSED, running: true }],
    ["OBS is not installed", { ...CLOSED, installed: false }],
    ["nothing tells about OBS", null],
  ])("opens nothing when %s", async (_, env) => {
    const obs = controls({
      stream: vi.fn(async () => Promise.reject(new Error("silent"))),
      environment: async () => env,
    });
    await expect(startObs(obs, false)).resolves.toBe("obs-failed");
    expect(obs.open).not.toHaveBeenCalled();
  });

  it("opens an OBS set up by hand and leaves the click to the user", async () => {
    const obs = controls({
      check: vi.fn(async () => NO_ANSWER),
      environment: async () => ({ ...CLOSED, websocketEnabled: false }),
    });
    await expect(startObs(obs, true)).resolves.toBe("manual");
    expect(obs.open).toHaveBeenCalledOnce();
    expect(obs.sleep).not.toHaveBeenCalled();
    expect(obs.stream).not.toHaveBeenCalled();
  });

  it("stops waiting when the start is cancelled", async () => {
    let waiting = true;
    const obs = controls({
      stream: answersOnceOpen(),
      check: vi.fn(async () => NO_ANSWER),
      waiting: () => waiting,
      sleep: async () => {
        waiting = false;
      },
    });
    await expect(startObs(obs, false)).resolves.toBe("manual");
    expect(obs.check).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    "does not start an OBS that only answers after the cancel (set up by hand: %s)",
    async (byHand) => {
      let waiting = true;
      const obs = controls({
        stream: byHand ? answers("done") : answersOnceOpen(),
        waiting: () => waiting,
        check: vi.fn(async () => {
          waiting = false;
          return check();
        }),
      });
      await expect(startObs(obs, byHand)).resolves.toBe("manual");
      expect(obs.stream).toHaveBeenCalledTimes(byHand ? 0 : 1);
    },
  );

  it("gives up on an OBS that never answers", async () => {
    const obs = controls({
      stream: vi.fn(async () => Promise.reject(new Error("closed"))),
      check: vi.fn(async () => NO_ANSWER),
    });
    await expect(startObs(obs, false)).resolves.toBe("manual");
    expect(obs.sleep).toHaveBeenCalledTimes(30);
  });

  it("reports a wrong password instead of waiting for it", async () => {
    const obs = controls({
      stream: vi.fn(async () => Promise.reject(new Error("closed"))),
      check: vi.fn(async () => check({ reachable: false, authFailed: true })),
    });
    await expect(startObs(obs, false)).resolves.toBe("obs-failed");
    expect(obs.sleep).toHaveBeenCalledOnce();
  });

  it("falls back to the first answer when OBS cannot be opened", async () => {
    const obs = controls({
      stream: vi.fn(async () => Promise.reject(new Error("closed"))),
      open: async () => Promise.reject(new Error("no shortcut")),
    });
    await expect(startObs(obs, false)).resolves.toBe("obs-failed");
  });
});
