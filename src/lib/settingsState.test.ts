import { describe, expect, it } from "vitest";
import { obsState, phoneState, recordingState } from "./settingsState";
import type { DeckStatus, ObsCheck, ObsEnvironment } from "./types";

describe("recordingState", () => {
  it("tells a recording of the video from one of the chat alone", () => {
    const state = (recordVideo: boolean, recordChat: boolean) =>
      recordingState({ recordVideo, recordChat }).text;
    expect(state(true, true)).toBe("settings.record.state.on");
    expect(state(true, false)).toBe("settings.record.state.on");
    expect(state(false, true)).toBe("settings.record.state.chat");
    expect(state(false, false)).toBe("settings.record.state.off");
  });
});

describe("phoneState", () => {
  const status = (patch: Partial<DeckStatus> = {}): DeckStatus => ({
    running: true,
    port: 7394,
    address: "192.168.0.12:7394",
    devices: [],
    ...patch,
  });

  it("is on only once a phone can reach it", () => {
    expect(phoneState(true, status())).toEqual({
      text: "settings.deck.state.on",
      tone: "ok",
    });
    expect(phoneState(true, null).text).toBe("settings.deck.state.starting");
    expect(phoneState(true, status({ running: false })).text).toBe(
      "settings.deck.state.starting",
    );
    expect(phoneState(true, status({ address: null })).text).toBe(
      "settings.deck.state.noNetwork",
    );
  });

  it("names a failure, and stays quiet about an old one while it is off", () => {
    const failed = status({ running: false, error: "port taken" });
    expect(phoneState(true, failed).tone).toBe("bad");
    expect(phoneState(false, failed)).toEqual({
      text: "settings.deck.state.off",
      tone: "off",
    });
  });
});

describe("obsState", () => {
  const env = (patch: Partial<ObsEnvironment> = {}): ObsEnvironment => ({
    installed: true,
    running: true,
    websocketEnabled: true,
    websocketPort: 4455,
    authRequired: true,
    streamlabs: false,
    ...patch,
  });
  const check = (patch: Partial<ObsCheck> = {}): ObsCheck => ({
    reachable: true,
    pointingAtCorneta: true,
    width: 1920,
    height: 1080,
    fps: 60,
    ...patch,
  });
  const state = (patch: Partial<Parameters<typeof obsState>[0]> = {}) =>
    obsState({
      app: "obs",
      byHand: false,
      env: env(),
      obs: check(),
      onAir: false,
      ingestLive: false,
      ...patch,
    });
  const silent = check({ reachable: false, pointingAtCorneta: false });

  it("is connected only when OBS answers and points at Corneta", () => {
    expect(state()).toBe("connected");
    expect(state({ obs: check({ pointingAtCorneta: false }) })).toBe("point");
  });

  it("names the cause when OBS does not answer", () => {
    expect(state({ obs: silent, env: env({ running: false }) })).toBe("open");
    expect(
      state({ obs: silent, env: env({ running: false, installed: false }) }),
    ).toBe("install");
    expect(state({ obs: silent, env: env({ websocketEnabled: false }) })).toBe(
      "enableRemote",
    );
    expect(state({ obs: { ...silent, authFailed: true } })).toBe("password");
    expect(state({ obs: silent })).toBe("retry");
    expect(state({ obs: "loading" })).toBe("checking");
    expect(state({ obs: null, env: null })).toBe("checking");
  });

  it("trusts an address pasted by hand, unless OBS answers that it goes elsewhere", () => {
    expect(state({ byHand: true, obs: silent })).toBe("byHand");
    expect(
      state({ byHand: true, obs: check({ pointingAtCorneta: false }) }),
    ).toBe("point");
  });

  it("never blames OBS for a program that cannot be asked", () => {
    const app = "streamlabs" as const;
    expect(state({ app, obs: silent, env: env({ running: false }) })).toBe(
      "toPaste",
    );
    expect(state({ app, obs: silent, byHand: true })).toBe("byHand");
  });

  it("goes by the picture during a live", () => {
    expect(state({ onAir: true, ingestLive: true, obs: null })).toBe(
      "connected",
    );
    expect(state({ onAir: true, ingestLive: false })).toBe("noSignal");
  });
});
