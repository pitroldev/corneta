import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultConfig } from "./factory";
import type { AppConfig, ChatSource, Counter, CounterState } from "./types";

const mocks = vi.hoisted(() => ({
  saveConfig: vi.fn(),
  forgetKey: vi.fn(),
  subscribeCounters: vi.fn(),
  setCounter: vi.fn(),
  deleted: vi.fn(),
  leaving: vi.fn(),
  placeTaken: vi.fn(),
  error: vi.fn(),
}));
vi.mock("./api", () => ({
  api: mocks,
  IS_TAURI: true,
  START_CANCELLED: "corneta:start-cancelled",
}));
vi.mock("./telemetry", () => ({ addStep: vi.fn(), capture: vi.fn() }));
vi.mock("./toast", () => ({ toast: mocks, UNDO_MS: 10_000 }));
import { MAX_COUNTERS } from "./counters";
import { releaseSecret } from "./leftSecrets";
import {
  forgetLeftSecrets,
  holdSecrets,
  makeRoom,
  removeCounter,
  removeListed,
  removePlatform,
  sayDeleted,
} from "./removal";
import { useStore } from "./store";

const channel = (id: string): ChatSource => ({
  id,
  platform: "twitch",
  name: id,
  value: id,
  enabled: true,
  hasSendToken: true,
});
const channels = () =>
  useStore.getState().config!.settings.chatSources!.map(({ id }) => id);
const t = ((key: string, vars?: { name: string }) =>
  vars ? `${key} ${vars.name}` : key) as Parameters<
  typeof removeListed
>[2]["t"];
/** The two ways the notice can end. */
const lastNotice = () => {
  const [deletion, label] = mocks.deleted.mock.lastCall!;
  return { ...deletion, label } as {
    message: string;
    label: string;
    bringBack: () => void;
    forGood: () => void;
  };
};
const left = () =>
  JSON.parse(localStorage.getItem("corneta.secrets-to-forget") ?? "[]");
const drop = (id: string) =>
  removeListed("chatSources", id, { name: id, t, secret: `chat_send_${id}` });

beforeEach(() => {
  vi.resetAllMocks();
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  });
  mocks.saveConfig.mockImplementation(async (config: AppConfig) => config);
  mocks.forgetKey.mockResolvedValue(undefined);
  const config = defaultConfig();
  config.settings.chatSources = ["one", "two", "three"].map(channel);
  useStore.setState({
    ...useStore.getInitialState(),
    config,
    loaded: true,
  });
});

it("puts a deleted item back in its place and leaves alone what changed meanwhile", () => {
  drop("two");
  expect(channels()).toEqual(["one", "three"]);
  const { message, label, bringBack } = lastNotice();
  expect([message, label]).toEqual(["core.deleted two", "core.undo"]);

  const store = useStore.getState();
  store.setSettings({ theme: "light" });
  store.setSettings({ chatSources: ["one", "three", "four"].map(channel) });
  bringBack();
  expect(channels()).toEqual(["one", "two", "three", "four"]);
  expect(useStore.getState().config!.settings.theme).toBe("light");
  bringBack();
  expect(channels()).toEqual(["one", "two", "three", "four"]);
});

it("keeps the credential while there is a way back and clears it after", async () => {
  drop("two");
  expect(mocks.forgetKey).not.toHaveBeenCalled();
  expect(left()).toEqual(["chat_send_two"]);
  lastNotice().bringBack();
  expect(left()).toEqual([]);

  drop("two");
  lastNotice().forGood();
  await vi.waitFor(() => expect(left()).toEqual([]));
  expect(mocks.forgetKey).toHaveBeenCalledExactlyOnceWith("chat_send_two");
});

it("clears at the next start what closing Corneta or a locked vault left behind", async () => {
  drop("three");
  drop("two");
  mocks.forgetKey.mockRejectedValueOnce(new Error("vault unavailable"));
  lastNotice().forGood();
  await vi.waitFor(() => expect(mocks.error).toHaveBeenCalledOnce());
  expect(left()).toEqual(["chat_send_three", "chat_send_two"]);

  mocks.forgetKey.mockClear();
  // Closing Corneta ended the way back of the other one.
  releaseSecret("chat_send_three");
  await forgetLeftSecrets();
  expect(mocks.forgetKey.mock.calls).toEqual([
    ["chat_send_three"],
    ["chat_send_two"],
  ]);
  expect(left()).toEqual([]);
});

it("keeps a credential while anything that used it can still come back", async () => {
  // Two profiles of the same channel, deleted one after the other.
  const profile = () => holdSecrets(["shared"]);
  const [one, two] = [profile(), profile()];
  one.keep();
  expect(left()).toEqual(["shared"]);
  two.keep();
  expect(left()).toEqual([]);

  const [three, four] = [profile(), profile()];
  three.forget();
  expect(mocks.forgetKey).not.toHaveBeenCalled();
  expect(left()).toEqual(["shared"]);
  four.forget();
  await vi.waitFor(() => expect(left()).toEqual([]));
  expect(mocks.forgetKey).toHaveBeenCalledExactlyOnceWith("shared");

  // A third one, deleted while the vault still answers about the last.
  const five = profile();
  let six = five;
  mocks.forgetKey.mockImplementation(async () => void (six = profile()));
  five.forget();
  await vi.waitFor(() => expect(six).not.toBe(five));
  await new Promise((resolve) => setTimeout(resolve));
  expect(left()).toEqual(["shared"]);
  six.keep();
});

it("only drops a credential once the file no longer has what used it", async () => {
  const order: string[] = [];
  mocks.saveConfig.mockImplementation(async (config: AppConfig) => {
    order.push("saved");
    return config;
  });
  mocks.forgetKey.mockImplementation(async () => void order.push("forgotten"));
  removeListed("chatSources", "one", { t, secret: "chat_send_one" });
  await vi.waitFor(() => expect(order).toEqual(["saved", "forgotten"]));
});

it("deletes an empty item without a notice", async () => {
  removeListed("chatSources", "one", { t, secret: "chat_send_one" });
  expect(channels()).toEqual(["two", "three"]);
  expect(mocks.deleted).not.toHaveBeenCalled();
  await vi.waitFor(() =>
    expect(mocks.forgetKey).toHaveBeenCalledExactlyOnceWith("chat_send_one"),
  );
});

it("does nothing for an item that is already gone", () => {
  const { config } = useStore.getState();
  drop("nobody");
  expect(useStore.getState().config).toBe(config);
  expect(mocks.deleted).not.toHaveBeenCalled();
});

it("leaves the removal to whoever keeps a history, and brings it back by itself", () => {
  const look = (id: string) => ({ id, name: id, look: {} });
  const saved = () =>
    useStore.getState().config!.settings.overlaySavedLooks.map(({ id }) => id);
  const { setSettings } = useStore.getState();
  setSettings({ overlaySavedLooks: ["xmas", "party"].map(look) });
  const takeOut = vi.fn(setSettings);
  removeListed("overlaySavedLooks", "xmas", { name: "Xmas", t, takeOut });
  expect(takeOut).toHaveBeenCalledExactlyOnceWith({
    overlaySavedLooks: [look("party")],
  });
  expect(saved()).toEqual(["party"]);

  // The history of the screen may be gone by then.
  lastNotice().bringBack();
  expect(saved()).toEqual(["xmas", "party"]);
  expect(takeOut).toHaveBeenCalledOnce();
});

it("says a long name in one line, without breaking an emoji", () => {
  const said = (name: string) => {
    sayDeleted(t, name, () => {});
    return lastNotice().message.replace("core.deleted ", "");
  };
  const title = "RUMO AO RADIANTE com a galera do sub 🔥🔥🔥 !sorteio !loja";
  expect(said("Só na 12 hoje")).toBe("Só na 12 hoje");
  expect(said(title)).toBe("RUMO AO RADIANTE com a galera do sub 🔥🔥…");
  expect([...said("🔥".repeat(80))]).toHaveLength(40);
});

it("puts a counter back with its key on the phone, and its number once it is saved", () => {
  const listeners = new Set<(counters: CounterState[]) => void>();
  mocks.subscribeCounters.mockImplementation(
    (listener: (counters: CounterState[]) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  );
  const announce = (counters: CounterState[]) =>
    [...listeners].forEach((listener) => listener(counters));
  mocks.setCounter.mockResolvedValue(27);
  const deaths: Counter = {
    id: "deaths",
    name: "Deaths",
    icon: "skull",
    shown: true,
  };
  const kept = { counters: [deaths], deckLayout: ["mark", "counter:deaths"] };
  useStore.getState().setSettings(kept);

  removeCounter({ ...deaths, value: 27 }, t);
  const settings = () => useStore.getState().config!.settings;
  expect(settings()).toMatchObject({ counters: [], deckLayout: ["mark"] });
  expect(lastNotice().message).toBe("core.deleted Deaths");

  lastNotice().bringBack();
  expect(settings()).toMatchObject(kept);
  announce([]);
  expect(mocks.setCounter).not.toHaveBeenCalled();
  announce([{ ...deaths, value: 0 }]);
  expect(mocks.setCounter).toHaveBeenCalledExactlyOnceWith("deaths", 27);
  expect(listeners.size).toBe(0);
});

describe("a platform off the list", () => {
  const target = (id: string, hasKey = true) => ({
    ...defaultConfig().targets[0],
    id,
    name: id,
    hasKey,
  });
  const targets = () => useStore.getState().config!.targets.map(({ id }) => id);
  const put = (...all: ReturnType<typeof target>[]) => {
    const config = defaultConfig();
    const profiles = config.profiles.map((one) => ({ ...one, targets: all }));
    useStore.setState({ config: { ...config, targets: all, profiles } });
  };
  const take = (id: string) => removePlatform(id, t)!;
  let now = 0;
  beforeEach(() => {
    now = 50_000;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    put(target("one"), target("two"), target("bare", false));
  });

  it("comes back to its place with its key", () => {
    const { target: gone, order, name, bringBack } = take("two");
    expect([gone.id, name]).toEqual(["two", "two"]);
    expect(order).toEqual(["one", "two", "bare"]);
    expect([targets(), left()]).toEqual([["one", "bare"], ["two"]]);
    bringBack();
    expect([targets(), left()]).toEqual([["one", "two", "bare"], []]);
    expect(mocks.deleted).not.toHaveBeenCalled();
    expect(mocks.forgetKey).not.toHaveBeenCalled();
    expect(removePlatform("nobody", t)).toBeUndefined();
  });

  it("has its ten seconds even after its line leaves the screen", async () => {
    const one = take("one");
    now += 9_999;
    one.leaveList();
    expect(mocks.forgetKey).not.toHaveBeenCalled();
    const { message, label, at } = mocks.deleted.mock.lastCall![0];
    expect([message, label, at]).toEqual([
      "core.unlisted one",
      undefined,
      50_000,
    ]);
    lastNotice().bringBack();
    expect([targets(), left()]).toEqual([["one", "two", "bare"], []]);

    take("one").leaveList();
    lastNotice().forGood();
    await vi.waitFor(() => expect(left()).toEqual([]));
    expect(mocks.forgetKey).toHaveBeenCalledExactlyOnceWith("one");
  });

  it("is gone with its key when its line stayed that long", async () => {
    const two = take("two");
    now += 10_000;
    two.leaveList();
    expect(mocks.deleted).not.toHaveBeenCalled();
    await vi.waitFor(() =>
      expect(mocks.forgetKey).toHaveBeenCalledExactlyOnceWith("two"),
    );
    const bare = take("bare");
    now += 10_000;
    bare.leaveList();
    await new Promise((resolve) => setTimeout(resolve));
    expect(mocks.forgetKey).toHaveBeenCalledOnce();
  });

  it("leaves the key that another profile, or something on its way out, still has", async () => {
    put(target("shared"));
    const { addProfile, loadProfile, config } = useStore.getState();
    const first = config!.activeProfileId;
    addProfile((n) => `Profile ${n}`);
    const here = take("shared");
    loadProfile(first);
    const there = take("shared");
    now += 10_000;
    here.leaveList();
    await new Promise((resolve) => setTimeout(resolve));
    expect(mocks.forgetKey).not.toHaveBeenCalled();
    there.bringBack();
    expect([targets(), left()]).toEqual([["shared"], []]);
  });
});

describe("a list where only so many fit", () => {
  const counter = (id: string): Counter => ({
    id,
    name: id,
    icon: "star",
    shown: true,
  });
  const full = Array.from({ length: MAX_COUNTERS }, (_, i) => counter(`${i}`));
  const { setSettings } = useStore.getState();
  const ids = () =>
    useStore.getState().config!.settings.counters.map(({ id }) => id);

  it("ends the way back of what something new takes the place of", () => {
    setSettings({ counters: full.slice(1) });
    mocks.leaving.mockReturnValue(1);
    makeRoom("counters");
    expect(mocks.placeTaken).toHaveBeenCalledExactlyOnceWith("counters");

    mocks.placeTaken.mockClear();
    setSettings({ counters: full.slice(2) });
    makeRoom("counters");
    expect(mocks.placeTaken).not.toHaveBeenCalled();
  });

  it("never drops what is there to bring another one back", () => {
    setSettings({ counters: full });
    removeCounter({ ...full[0]!, value: 3 }, t);
    // The list was filled in some other way, such as by an imported file.
    const now = [...full.slice(1), counter("new")];
    setSettings({ counters: now });
    lastNotice().bringBack();
    expect(ids()).toEqual(now.map(({ id }) => id));
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith("core.undo.full");
  });
});
