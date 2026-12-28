import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AccountPlatform } from "../platforms";
import { defaultConfig, makeTarget } from "./factory";
import type * as LiveInfo from "./liveInfo";
import type { useStore as Store } from "./store";
import type { AppSettings, EngineState, PlatformId } from "./types";

const api = vi.hoisted(() => ({
  saveConfig: vi.fn(),
  setStreamInfo: vi.fn(),
  accountLoginStart: vi.fn(),
  accountLogout: vi.fn(),
  authStatus: vi.fn(),
  subscribeAuthFlow: vi.fn(),
}));
vi.mock("./api", () => ({ api, IS_TAURI: true, START_CANCELLED: "cancelled" }));
vi.mock("./telemetry", () => ({ addStep: vi.fn(), capture: vi.fn() }));

describe("the title that goes out with the live", () => {
  let store: typeof Store;
  let info: typeof LiveInfo;
  let unbind = () => {};
  /** The platform answers a login. */
  let answerLogin: (id: AccountPlatform) => void;
  const vault = new Set<AccountPlatform>();
  const disk = new Map<string, string>();

  const open = (
    platforms: PlatformId[],
    accounts: AccountPlatform[],
    settings: Partial<AppSettings> = {},
  ) => {
    const config = defaultConfig();
    store.setState(({ chatLogin }) => ({
      loaded: true,
      config: {
        ...config,
        targets: platforms.map(makeTarget),
        settings: { ...config.settings, youtubeAutoLive: false, ...settings },
      },
      chatLogin: {
        ...chatLogin,
        ...Object.fromEntries(
          accounts.map((id) => [id, { state: "connected" }]),
        ),
      },
    }));
    store.getState().bindAuthFlow((key) => key);
    unbind = info.bindLiveInfo();
  };
  /** An edit here changes the settings at once; the revision only advances after the save. */
  const edit = (change: Partial<AppSettings>, revisions = 0) => {
    const config = store.getState().config!;
    store.setState({
      config: {
        ...config,
        revision: config.revision + revisions,
        settings: { ...config.settings, ...change },
      },
    });
  };
  const signOut = async (id: AccountPlatform) => {
    vault.delete(id);
    await store.getState().accountLogout(id);
  };
  const signIn = async (id: AccountPlatform) => {
    await store.getState().accountLogin(id);
    answerLogin(id);
    await vi.advanceTimersByTimeAsync(0);
  };
  const press = () => store.setState({ entering: true });
  const engine = (state: EngineState) =>
    store.setState(({ config, snapshot, targetsSignature }) => ({
      entering: false,
      snapshot: { ...snapshot, state },
      targetsSignature:
        state === "starting" || snapshot.state === "stopped"
          ? JSON.stringify(
              config!.targets
                .filter(({ enabled }) => enabled)
                .map(({ id, name, platformId }) => [
                  id,
                  name,
                  platformId,
                  true,
                ]),
            )
          : targetsSignature,
    }));
  const turnOn = (id: string, enabled: boolean) =>
    store.setState(({ config }) => ({
      config: {
        ...config!,
        targets: config!.targets.map((target) =>
          target.id === id ? { ...target, enabled } : target,
        ),
      },
    }));
  const goLive = async () => {
    press();
    engine("starting");
    await vi.advanceTimersByTimeAsync(5_000);
    engine("live");
    await vi.advanceTimersByTimeAsync(20_000);
    engine("stopped");
  };
  const sentTo = () =>
    api.setStreamInfo.mock.calls.map(([request]) => request.platforms);
  const titles = () =>
    api.setStreamInfo.mock.calls.map(([request]) => request.title);
  const waiting = () =>
    info.waitingInfo(store.getState(), info.useLiveInfo.getState());
  const troubled = () =>
    info.troubledNow(store.getState(), info.useLiveInfo.getState().troubles);

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    vi.resetModules();
    disk.clear();
    vault.clear();
    api.authStatus.mockImplementation(async () => ({
      twitchLogin: vault.has("twitch") ? "synthetic" : null,
      youtube: vault.has("youtube"),
      kick: vault.has("kick"),
    }));
    api.subscribeAuthFlow.mockImplementation((hear) => {
      answerLogin = (id) => {
        vault.add(id);
        hear(id, { state: "connected" });
      };
      return () => {};
    });
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => disk.get(key) ?? null,
      setItem: (key: string, value: string) => void disk.set(key, value),
    });
    api.saveConfig.mockImplementation(async (config) => config);
    api.setStreamInfo.mockResolvedValue({});
    ({ useStore: store } = await import("./store"));
    info = await import("./liveInfo");
  });
  afterEach(() => {
    unbind();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("leaves alone what the platforms already have, then takes a change along once", async () => {
    open(["twitch", "kick"], ["twitch", "kick"], { streamTitle: "De ontem" });
    await goLive();
    expect(sentTo()).toEqual([]);

    edit({ streamTitle: "De hoje" });
    expect(waiting()).toEqual(["twitch", "kick"]);
    await goLive();
    await goLive();
    expect(sentTo()).toEqual([["twitch", "kick"]]);
    expect(api.setStreamInfo.mock.calls[0]![0].title).toBe("De hoje");
    expect(waiting()).toEqual([]);
  });

  it("remembers what was sent after the app is closed", async () => {
    open(["twitch"], ["twitch"], { streamTitle: "De ontem" });
    edit({ streamTitle: "De hoje" });
    await goLive();
    unbind();
    vi.resetModules();
    ({ useStore: store } = await import("./store"));
    info = await import("./liveInfo");
    open(["twitch"], ["twitch"], { streamTitle: "De hoje" });
    expect(waiting()).toEqual([]);
    edit({ streamTitle: "De amanhã" });
    expect(waiting()).toEqual(["twitch"]);
  });

  it("only reaches accounts with a destination in this live", async () => {
    open(["twitch"], ["twitch", "kick"]);
    edit({ streamTitle: "De hoje" });
    await goLive();
    expect(sentTo()).toEqual([["twitch"]]);
  });

  it("on air, follows who is in the live and not what is switched on", () => {
    open(["twitch", "kick"], ["twitch", "kick"]);
    const [twitch, kick] = store.getState().config!.targets;
    turnOn(kick.id, false);
    engine("live");
    edit({ streamTitle: "De hoje" });
    turnOn(twitch.id, false);
    turnOn(kick.id, true);
    expect(waiting()).toEqual(["twitch"]);
    store.getState().removeTarget(twitch.id);
    expect(waiting()).toEqual(["twitch"]);
    engine("stopped");
    expect(waiting()).toEqual(["kick"]);
  });

  it("sends a change made during another send, and tells who took each one", async () => {
    open(["twitch", "kick"], ["twitch", "kick"]);
    const answers: ((results: Record<string, { ok: boolean }>) => void)[] = [];
    api.setStreamInfo.mockImplementation(
      () => new Promise((resolve) => answers.push(resolve)),
    );
    edit({ streamTitle: "Primeiro" });
    const first = info.sendInfo(["twitch", "kick"]);
    await vi.advanceTimersByTimeAsync(0);
    edit({ streamTitle: "Segundo" });
    let took: readonly string[] | undefined;
    void info.sendInfo(["twitch", "kick"]).then((ids) => (took = ids));
    await vi.advanceTimersByTimeAsync(0);
    expect(api.setStreamInfo).toHaveBeenCalledOnce();
    expect(took).toBeUndefined();

    answers[0]!({});
    expect(await first).toEqual(["twitch", "kick"]);
    await vi.advanceTimersByTimeAsync(0);
    expect(api.setStreamInfo.mock.calls.map(([{ title }]) => title)).toEqual([
      "Primeiro",
      "Segundo",
    ]);
    expect(took).toBeUndefined();
    answers[1]!({ kick: { ok: false } });
    await vi.advanceTimersByTimeAsync(0);
    expect(took).toEqual(["twitch"]);
    expect(waiting()).toEqual(["kick"]);
  });

  /** The first send stays on its way until told, and whatever comes after it waits. */
  const slowSend = () => {
    let arrive = () => {};
    api.setStreamInfo.mockImplementationOnce(
      () => new Promise((resolve) => (arrive = () => resolve({}))),
    );
    return async () => {
      arrive();
      await vi.advanceTimersByTimeAsync(0);
    };
  };
  it("sends what was there when it was asked for, not what is being typed now", async () => {
    open(["twitch"], ["twitch"]);
    const arrive = slowSend();
    engine("live");
    edit({ streamTitle: "Primeiro" });
    void info.sendInfo(["twitch"]);
    edit({ streamTitle: "Segundo" });
    void info.sendInfo(["twitch"]);
    edit({ streamTitle: "Segundo e mei" });
    await vi.advanceTimersByTimeAsync(0);
    await arrive();
    expect(titles()).toEqual(["Primeiro", "Segundo"]);
    expect(waiting()).toEqual(["twitch"]);
  });

  it("forgets what was asked for on air once that live is over", async () => {
    open(["twitch"], ["twitch"]);
    const arrive = slowSend();
    engine("live");
    edit({ streamTitle: "Primeiro" });
    void info.sendInfo(["twitch"]);
    edit({ streamTitle: "Segundo" });
    const second = info.sendInfo(["twitch"]);
    await vi.advanceTimersByTimeAsync(0);
    engine("stopped");
    edit({ streamTitle: "Da próxima" });
    await arrive();
    expect(await second).toEqual([]);
    expect(titles()).toEqual(["Primeiro"]);
  });

  it("never takes the next draft along when a live ends during its own sends", async () => {
    open(["twitch", "kick"], ["twitch", "kick"]);
    const [, kick] = store.getState().config!.targets;
    turnOn(kick.id, false);
    const arrive = slowSend();
    edit({ streamTitle: "De hoje" });
    press();
    engine("starting");
    await vi.advanceTimersByTimeAsync(0);
    engine("live");
    await vi.advanceTimersByTimeAsync(20_000);
    engine("stopped");
    turnOn(kick.id, true);
    edit({ streamTitle: "De amanhã" });
    await arrive();
    expect(sentTo()).toEqual([["twitch"]]);
    expect(titles()).toEqual(["De hoje"]);
  });

  it("takes out tags that were removed during another send", async () => {
    open(["twitch"], ["twitch"]);
    const arrive = slowSend();
    engine("live");
    edit({ streamOverrides: { twitch: { tags: ["ABC"] } } });
    void info.sendInfo(["twitch"]);
    await vi.advanceTimersByTimeAsync(0);
    edit({ streamOverrides: { twitch: { tags: [] } } });
    void info.sendInfo(["twitch"]);
    await arrive();
    expect(
      api.setStreamInfo.mock.calls.map(([request]) => request.overrides),
    ).toEqual([{ twitch: { tags: ["ABC"] } }, { twitch: { tags: [] } }]);
    expect(store.getState().config!.settings.streamOverrides).toEqual({});
  });

  it("tries a refusal again when the live is on air, and only then tells it", async () => {
    open(["twitch"], ["twitch"]);
    edit({ streamTitle: "De hoje" });
    api.setStreamInfo.mockResolvedValue({
      twitch: { ok: false, error: "fora do ar" },
    });
    press();
    engine("starting");
    await vi.advanceTimersByTimeAsync(5_000);
    expect(info.useLiveInfo.getState().troubles).toEqual({});
    engine("live");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sentTo()).toEqual([["twitch"], ["twitch"]]);
    expect(info.useLiveInfo.getState().troubles).toMatchObject({
      twitch: { reason: "fora do ar", refused: true },
    });
    expect(waiting()).toEqual(["twitch"]);
  });

  it("only offers another try of what is still written here, to who is still in the live", async () => {
    open(["twitch", "kick"], ["twitch", "kick"]);
    api.setStreamInfo.mockResolvedValue({
      twitch: { ok: false, error: "fora do ar" },
      kick: { ok: false, error: "fora do ar" },
    });
    edit({ streamTitle: "Antes" });
    await info.sendInfo(["twitch", "kick"]);
    expect(troubled()).toEqual(["twitch", "kick"]);
    engine("live");
    expect(troubled()).toEqual([]);

    edit({ streamTitle: "De hoje" });
    await info.sendInfo(["twitch", "kick"]);
    expect(troubled()).toEqual(["twitch", "kick"]);
    edit({ streamOverrides: { kick: { title: "Só na Kick" } } });
    expect(troubled()).toEqual(["twitch"]);
    edit({ streamTitle: "Rascunho" });
    expect(troubled()).toEqual([]);
    edit({ streamTitle: "De hoje" });
    expect(troubled()).toEqual(["twitch"]);
    store.setState(({ chatLogin }) => ({
      chatLogin: { ...chatLogin, twitch: { state: "out" } },
    }));
    expect(troubled()).toEqual([]);
  });

  it("does not blame an account for what the one before it refused", async () => {
    open(["twitch"], ["twitch"]);
    api.setStreamInfo.mockResolvedValue({ twitch: { ok: false } });
    edit({ streamTitle: "De hoje" });
    await info.sendInfo(["twitch"]);
    expect(troubled()).toEqual(["twitch"]);
    await signIn("twitch");
    expect(troubled()).toEqual([]);
    expect(waiting()).toEqual(["twitch"]);
  });

  it("tells what did not fit without sending all of it again", async () => {
    open(["twitch"], ["twitch"]);
    edit({ streamTitle: "De hoje", streamCategory: "Jogo sem página" });
    api.setStreamInfo.mockResolvedValue({
      twitch: { ok: true, warn: "categoria não achada" },
    });
    press();
    engine("starting");
    await vi.advanceTimersByTimeAsync(5_000);
    expect(info.useLiveInfo.getState().troubles).toMatchObject({
      twitch: { reason: "categoria não achada", refused: false },
    });
    expect(troubled()).toEqual(["twitch"]);
    expect(waiting()).toEqual([]);
  });

  it("does not start another round after the live stopped", async () => {
    open(["twitch"], ["twitch"]);
    edit({ streamTitle: "De hoje" });
    api.setStreamInfo.mockRejectedValue(new Error("sem rede"));
    press();
    engine("starting");
    await vi.advanceTimersByTimeAsync(5_000);
    engine("live");
    engine("stopped");
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sentTo()).toHaveLength(1);
  });

  it("leaves an account that opens its own live for when the live is there", async () => {
    open(["twitch", "youtube"], ["twitch", "youtube"], {
      youtubeAutoLive: true,
    });
    edit({ streamTitle: "De hoje" });
    // It opens with this title, so there is nothing to send by hand.
    expect(waiting()).toEqual(["twitch"]);
    await goLive();
    expect(sentTo()).toEqual([["twitch"], ["youtube"]]);
  });

  it("asks for nothing while what waits is about to go by itself", async () => {
    open(["youtube"], ["youtube"], { youtubeAutoLive: true });
    edit({ streamTitle: "De hoje" });
    press();
    engine("starting");
    engine("live");
    expect(waiting()).toEqual([]);
    api.setStreamInfo.mockResolvedValue({ youtube: { ok: false } });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sentTo()).toEqual([["youtube"]]);
    expect(waiting()).toEqual(["youtube"]);
  });

  it("never sends by itself what was typed after GO LIVE", async () => {
    open(["twitch", "youtube"], ["twitch", "youtube"], {
      youtubeAutoLive: true,
    });
    edit({ streamTitle: "De hoje" });
    press();
    edit({ streamTitle: "De hoje, mais" });
    engine("starting");
    await vi.advanceTimersByTimeAsync(5_000);
    engine("live");
    edit({ streamTitle: "Rascun" });
    expect(waiting()).toEqual(["twitch", "youtube"]);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sentTo()).toEqual([["twitch"], ["youtube"]]);
    expect(titles()).toEqual(["De hoje", "De hoje"]);
    expect(waiting()).toEqual(["twitch", "youtube"]);
  });

  it.each([true, false])(
    "does not put the first title back over one that was sent by hand (it went: %s)",
    async (ok) => {
      open(["youtube"], ["youtube"], { youtubeAutoLive: true });
      edit({ streamTitle: "De hoje" });
      press();
      engine("starting");
      engine("live");
      edit({ streamTitle: "Corrigido" });
      api.setStreamInfo.mockResolvedValue({ youtube: { ok } });
      await info.sendInfo(waiting());
      await vi.advanceTimersByTimeAsync(60_000);
      expect(titles()).toEqual(["Corrigido"]);
      expect(waiting()).toEqual(ok ? [] : ["youtube"]);
      expect(troubled()).toEqual(ok ? [] : ["youtube"]);
    },
  );

  it("asks before going back to the title that GO LIVE took", async () => {
    open(["youtube"], ["youtube"], { youtubeAutoLive: true });
    edit({ streamTitle: "De hoje" });
    press();
    engine("starting");
    engine("live");
    edit({ streamTitle: "Corrigido" });
    await info.sendInfo(waiting());
    edit({ streamTitle: "De hoje" });
    // It no longer goes by itself, so it has to be seen as waiting.
    expect(waiting()).toEqual(["youtube"]);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(titles()).toEqual(["Corrigido"]);
  });

  it("does not put the first title back over one from the phone", async () => {
    open(["youtube"], ["youtube"], { youtubeAutoLive: true });
    edit({ streamTitle: "De hoje" });
    press();
    engine("starting");
    engine("live");
    edit({ streamTitle: "Do celular" }, 1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(titles()).toEqual([]);
  });

  it("takes along the game that was accepted on air", async () => {
    open(["twitch"], ["twitch"]);
    edit({ streamTitle: "De hoje", streamCategory: "Hades" });
    api.setStreamInfo.mockResolvedValueOnce({ twitch: { ok: false } });
    press();
    engine("starting");
    await vi.advanceTimersByTimeAsync(5_000);
    engine("live");
    const before = store.getState().config!.settings;
    edit({ streamCategory: "Celeste" });
    info.noteReached(["twitch"], before, store.getState().config!.settings);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(
      api.setStreamInfo.mock.calls.map(([{ title, category }]) => [
        title,
        category,
      ]),
    ).toEqual([
      ["De hoje", "Hades"],
      ["De hoje", "Celeste"],
    ]);
    expect(waiting()).toEqual([]);
  });

  it("sends nothing by itself in a live that began before this window opened", async () => {
    open(["twitch"], ["twitch"]);
    edit({ streamTitle: "Rascunho" });
    engine("live");
    expect(waiting()).toEqual(["twitch"]);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sentTo()).toEqual([]);
  });

  it("does not mistake the end of the last live for the end of the next one", async () => {
    open(["twitch"], ["twitch"]);
    engine("live");
    edit({ streamTitle: "Da próxima" });
    press();
    store.setState(({ snapshot }) => ({
      snapshot: { ...snapshot, state: "stopped" },
    }));
    engine("starting");
    await vi.advanceTimersByTimeAsync(0);
    expect(titles()).toEqual(["Da próxima"]);
  });

  it("forgets what a start that never began would have taken along", async () => {
    open(["twitch"], ["twitch"]);
    edit({ streamTitle: "De hoje" });
    press();
    expect(waiting()).toEqual([]);
    engine("stopped");
    expect(waiting()).toEqual(["twitch"]);
    // The engine tells a live that this window did not ask for.
    edit({ streamTitle: "Rascunho" });
    engine("starting");
    engine("live");
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sentTo()).toEqual([]);
  });

  it("never sends a title where the live keeps the one it opened with", async () => {
    open(["instagram"], ["instagram"]);
    edit({ streamTitle: "De hoje" });
    await goLive();
    engine("live");
    expect(waiting()).toEqual([]);
    expect(sentTo()).toEqual([]);
  });

  it("takes a save from the phone as sent, and one from this window as not", () => {
    open(["twitch"], ["twitch"], { streamTitle: "De ontem" });
    edit({ streamTitle: "Do celular" }, 1);
    expect(waiting()).toEqual([]);
    edit({ streamTitle: "Daqui" });
    edit({}, 1);
    expect(waiting()).toEqual(["twitch"]);
  });

  it("on air, takes a save from the phone as sent only where the live goes", () => {
    open(["twitch", "kick"], ["twitch", "kick"], { streamTitle: "De ontem" });
    const [, kick] = store.getState().config!.targets;
    turnOn(kick.id, false);
    engine("live");
    edit({ streamTitle: "Do celular" }, 1);
    engine("stopped");
    turnOn(kick.id, true);
    expect(waiting()).toEqual(["kick"]);
  });

  it("sends the title to an account that has just signed in", async () => {
    open(["twitch"], [], { streamTitle: "De ontem" });
    // A login from before the app opened.
    vault.add("twitch");
    await store.getState().loadAuthStatus();
    expect(store.getState().chatLogin.twitch.state).toBe("connected");
    expect(waiting()).toEqual([]);
    await signOut("twitch");
    await signIn("twitch");
    expect(waiting()).toEqual(["twitch"]);
  });

  describe("when another account signs in", () => {
    const another = async () => {
      await signOut("youtube");
      await signIn("youtube");
    };
    /** GO LIVE is pressed while the first account is signed in. */
    const goOn = async () => {
      open(["youtube"], [], { youtubeAutoLive: true });
      await signIn("youtube");
      await info.sendInfo(["youtube"]);
      api.setStreamInfo.mockClear();
      edit({ streamTitle: "De hoje" });
      press();
      engine("starting");
      engine("live");
    };

    it("leaves the title that GO LIVE took for the one that was there", async () => {
      await goOn();
      await vi.advanceTimersByTimeAsync(5_000);
      await another();
      expect(waiting()).toEqual(["youtube"]);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(sentTo()).toEqual([]);
      await info.sendInfo(waiting());
      expect(titles()).toEqual(["De hoje"]);
      expect(waiting()).toEqual([]);
    });

    it("also when somebody signs in to another platform meanwhile", async () => {
      await goOn();
      await vi.advanceTimersByTimeAsync(5_000);
      await signOut("youtube");
      await store.getState().accountLogin("youtube");
      await signIn("kick");
      // What was read for that one leaves this one waiting.
      expect(store.getState().chatLogin.youtube.state).toBe("code");
      answerLogin("youtube");
      await vi.advanceTimersByTimeAsync(60_000);
      expect(sentTo()).toEqual([]);
      expect(waiting()).toEqual(["youtube"]);
    });

    it("also what was asked for the one before and still waits its turn", async () => {
      await goOn();
      let answer = (_: object) => {};
      api.setStreamInfo.mockImplementationOnce(
        () => new Promise((done) => (answer = done)),
      );
      const first = info.sendInfo(["youtube"]);
      edit({ streamTitle: "Corrigido" });
      const second = info.sendInfo(["youtube"]);
      await vi.advanceTimersByTimeAsync(0);
      await another();
      answer({});
      expect(await Promise.all([first, second])).toEqual([[], []]);
      expect(titles()).toEqual(["De hoje"]);
      expect(waiting()).toEqual(["youtube"]);
    });

    it("also while that title waits for its turn", async () => {
      await goOn();
      let answer = (_: object) => {};
      api.setStreamInfo.mockImplementationOnce(
        () => new Promise((done) => (answer = done)),
      );
      const other = info.sendInfo(["twitch"]);
      await vi.advanceTimersByTimeAsync(20_000);
      await another();
      answer({});
      await other;
      await vi.advanceTimersByTimeAsync(60_000);
      expect(sentTo()).toEqual([["twitch"]]);
      expect(waiting()).toEqual(["youtube"]);
    });

    it.each([true, false])(
      "says nothing about it from the answer of the one before (it went: %s)",
      async (ok) => {
        await goOn();
        let answer = (_: object) => {};
        api.setStreamInfo.mockImplementationOnce(
          () => new Promise((done) => (answer = done)),
        );
        const sent = info.sendInfo(["youtube"]);
        await vi.advanceTimersByTimeAsync(0);
        await another();
        answer({ youtube: { ok, error: "synthetic refusal" } });
        expect(await sent).toEqual([]);
        expect(troubled()).toEqual([]);
        expect(waiting()).toEqual(["youtube"]);
      },
    );
  });

  it("does not keep the next update behind one that gets no answer", async () => {
    open(["twitch"], ["twitch"], { streamTitle: "De ontem" });
    edit({ streamTitle: "De hoje" });
    api.setStreamInfo.mockReturnValueOnce(new Promise(() => {}));
    const lost = info.sendInfo(waiting());
    await vi.advanceTimersByTimeAsync(89_000);
    expect(info.useLiveInfo.getState().busy).toBe(true);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await lost).toEqual([]);
    expect(info.useLiveInfo.getState()).toMatchObject({
      busy: false,
      troubles: { twitch: { reason: info.NO_ANSWER, refused: true } },
    });
    expect(await info.sendInfo(waiting())).toEqual(["twitch"]);
  });

  it("clears the tags of a platform once", async () => {
    open(["twitch"], ["twitch"], { streamTitle: "De ontem" });
    edit({ streamOverrides: { twitch: { tags: [] } } });
    expect(waiting()).toEqual(["twitch"]);
    await info.sendInfo(waiting());
    expect(api.setStreamInfo.mock.calls[0]![0].overrides).toEqual({
      twitch: { tags: [] },
    });
    expect(store.getState().config!.settings.streamOverrides).toEqual({});
    expect(waiting()).toEqual([]);
  });

  it("counts a category that went on its own, unless a title still waits", () => {
    open(["twitch", "kick"], ["twitch", "kick"], { streamTitle: "De ontem" });
    edit({ streamOverrides: { kick: { title: "Só na Kick" } } });
    const before = store.getState().config!.settings;
    edit({ streamCategory: "Hades" });
    info.noteReached(
      ["twitch", "kick"],
      before,
      store.getState().config!.settings,
    );
    expect(waiting()).toEqual(["kick"]);
  });
});
