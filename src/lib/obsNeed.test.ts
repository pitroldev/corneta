import { describe, expect, it } from "vitest";
import { asksAboutObs, keepNeed, obsNeed, type ObsFacts } from "./obsNeed";
import type { ObsCheck, ObsEnvironment } from "./types";

const answers: ObsCheck = {
  reachable: true,
  pointingAtCorneta: true,
  width: 1920,
  height: 1080,
  fps: 60,
};
const silent: ObsCheck = {
  ...answers,
  reachable: false,
  pointingAtCorneta: false,
};
const running: ObsEnvironment = {
  installed: true,
  running: true,
  websocketEnabled: true,
  websocketPort: 4455,
  authRequired: true,
  streamlabs: false,
};
const need = (facts: Partial<ObsFacts>) =>
  obsNeed({
    app: "obs",
    check: silent,
    env: running,
    manual: false,
    autoStart: true,
    ...facts,
  });

describe("obsNeed", () => {
  it("trusts an OBS that answers over what the streamer said", () => {
    expect(need({ check: answers })).toBe("ok");
    expect(
      need({ check: { ...answers, pointingAtCorneta: false }, manual: true }),
    ).toBe("point");
  });

  it("says nothing before the first answer", () => {
    expect(need({ check: null })).toBe("checking");
    expect(need({ check: "loading", env: null })).toBe("checking");
    // It answers before it finishes loading, and only then knows where it points.
    expect(
      need({ check: { ...answers, width: 0, pointingAtCorneta: false } }),
    ).toBe("checking");
  });

  it("tells a closed OBS from a missing one", () => {
    const closed = { ...running, running: false };
    expect(need({ env: closed })).toBe("opens");
    expect(need({ env: closed, manual: true })).toBe("opens");
    expect(need({ env: closed, autoStart: false })).toBe("open");
    expect(need({ env: { ...closed, installed: false } })).toBe("install");
  });

  it("believes in a portable OBS that nothing on this PC finds", () => {
    const missing = { ...running, installed: false, running: false };
    expect(need({ env: missing, manual: true })).toBe("ok");
  });

  it("names why an open OBS does not answer", () => {
    expect(need({ env: { ...running, websocketEnabled: false } })).toBe(
      "remote",
    );
    expect(need({ check: { ...silent, authFailed: true } })).toBe("password");
    expect(need({})).toBe("retry");
    expect(need({ manual: true })).toBe("ok");
  });

  it("still answers when this PC cannot be read", () => {
    expect(need({ env: null })).toBe("retry");
    expect(need({ env: null, manual: true })).toBe("ok");
    expect(need({ env: null, check: { ...silent, authFailed: true } })).toBe(
      "password",
    );
  });

  it("only knows another program by what the streamer said", () => {
    expect(need({ app: "streamlabs", check: answers })).toBe("paste");
    expect(need({ app: "other", manual: true })).toBe("ok");
  });
});

describe("keepNeed", () => {
  it("holds the last answer only while OBS is asked again", () => {
    expect(keepNeed("point", "checking", null)).toBe("point");
    expect(keepNeed("point", "checking", "loading")).toBe("point");
    expect(keepNeed("point", "ok", answers)).toBe("ok");
    // It was closed and opened again, and still loads.
    expect(keepNeed("ok", "checking", { ...answers, width: 0 })).toBe(
      "checking",
    );
  });
});

describe("asksAboutObs", () => {
  it("lets an OBS that Corneta opens go straight on air", () => {
    expect(asksAboutObs("opens")).toBe(false);
    expect(asksAboutObs("open")).toBe(false);
    expect(asksAboutObs("ok")).toBe(false);
    expect(asksAboutObs("checking")).toBe(false);
  });

  it("asks when the picture would go nowhere", () => {
    for (const blocked of ["point", "remote", "password", "retry"] as const)
      expect(asksAboutObs(blocked)).toBe(true);
  });
});
