import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AccountPlatform } from "../platforms";
import { defaultConfig, makeTarget } from "./factory";
import type * as OpenGame from "./openGame";
import type { useStore as Store } from "./store";
import type { PlatformId } from "./types";

const api = vi.hoisted(() => ({
  saveConfig: vi.fn(),
  setStreamInfo: vi.fn(),
  capturedGame: vi.fn(),
  searchStreamCategories: vi.fn(),
}));
vi.mock("./api", () => ({ api, IS_TAURI: true, START_CANCELLED: "cancelled" }));
vi.mock("./telemetry", () => ({ addStep: vi.fn(), capture: vi.fn() }));
vi.mock("./idle", () => ({
  runWhenIdle: (task: () => void) => {
    task();
    return () => {};
  },
}));

let store: typeof Store;
let game: typeof OpenGame;
let stop = () => {};

const HADES = { name: "Hades", platforms: ["twitch", "kick"] };
const watch = async (
  platforms: PlatformId[],
  accounts: AccountPlatform[],
  more: { youtubeAutoLive?: boolean } = {},
) => {
  const config = defaultConfig();
  store.setState(({ chatLogin }) => ({
    loaded: true,
    config: {
      ...config,
      targets: platforms.map(makeTarget),
      settings: { ...config.settings, encoderApp: "obs", ...more },
    },
    chatLogin: {
      ...chatLogin,
      ...Object.fromEntries(accounts.map((id) => [id, { state: "connected" }])),
    },
  }));
  stop = game.watchOpenGame();
  await vi.advanceTimersByTimeAsync(0);
};
const offer = () => game.useOpenGame.getState().offer;
const switchTo = (enabled: PlatformId[]) =>
  store.setState(({ config }) => ({
    config: {
      ...config!,
      targets: config!.targets.map((one) => ({
        ...one,
        enabled: enabled.includes(one.platformId),
      })),
    },
  }));

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  vi.resetModules();
  vi.stubGlobal(
    "document",
    Object.assign(new EventTarget(), { hidden: false }),
  );
  api.saveConfig.mockImplementation(async (config) => config);
  api.capturedGame.mockResolvedValue(["Hades"]);
  api.searchStreamCategories.mockResolvedValue([HADES]);
  api.setStreamInfo.mockImplementation(async ({ platforms }) =>
    Object.fromEntries(
      platforms.map((id: AccountPlatform) => [id, { ok: true }]),
    ),
  );
  ({ useStore: store } = await import("./store"));
  game = await import("./openGame");
});
afterEach(() => {
  stop();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("changes the game where the live goes, and not in every account signed in", async () => {
  await watch(["twitch", "kick"], ["twitch", "kick"]);
  expect(offer()).toEqual(HADES);
  // Kick left the list after the question came up.
  switchTo(["twitch"]);
  expect(await game.changeCategory()).toEqual({ took: 1, asked: 1 });
  expect(api.setStreamInfo.mock.calls).toEqual([
    [{ category: "Hades", platforms: ["twitch"] }],
  ]);
  expect(store.getState().config!.settings.streamCategory).toBe("Hades");
  expect(game.useOpenGame.getState().changed?.platforms).toEqual(["twitch"]);
});

it("does not ask about a game that no platform of the live would show", async () => {
  await watch(["youtube"], ["twitch", "kick", "youtube"]);
  expect(offer()).toBeNull();
  expect(api.capturedGame).not.toHaveBeenCalled();
});

it("does not ask about a game that only another account of the streamer has", async () => {
  api.searchStreamCategories.mockResolvedValue([
    { name: "Hades", platforms: ["twitch"] },
  ]);
  await watch(["kick"], ["twitch", "kick"]);
  expect(api.capturedGame).toHaveBeenCalled();
  expect(offer()).toBeNull();
});

it("takes the question back when nobody is left to change", async () => {
  await watch(["twitch", "kick"], ["twitch", "kick"]);
  switchTo([]);
  expect(await game.changeCategory()).toBeNull();
  expect(offer()).toBeNull();
  expect(api.setStreamInfo).not.toHaveBeenCalled();
});
