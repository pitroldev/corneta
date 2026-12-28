import { hydratePopout, useChatStore } from "./store/chat";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultConfig } from "./factory";
import type {
  Alert,
  AppConfig,
  ChatMessage,
  ChatStatus,
  EngineSnapshot,
  EngineState,
} from "./types";

const mocks = vi.hoisted(() => ({
  subscribe: vi.fn(),
  saveConfig: vi.fn(),
  clearKey: vi.fn(),
  forgetKey: vi.fn(),
  accountLogout: vi.fn(),
  subscribeChat: vi.fn(),
  subscribeAlerts: vi.fn(),
  chatHistory: vi.fn(),
  subscribeChatSide: vi.fn(),
  subscribeHighlight: vi.fn(),
  overlayActiveHighlight: vi.fn(),
  subscribeConfigChanged: vi.fn(),
  setOauthConfig: vi.fn(),
  authStatus: vi.fn(),
  accountLoginStart: vi.fn(),
  fetchStreamKey: vi.fn(),
  subscribeAuthFlow: vi.fn(),
}));
vi.mock("./api", () => ({
  api: mocks,
  IS_TAURI: true,
  START_CANCELLED: "corneta:start-cancelled",
}));
vi.mock("./telemetry", () => ({ addStep: vi.fn(), capture: vi.fn() }));
import { useStore } from "./store";

describe("store slices preserve shared contracts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useChatStore.setState(useChatStore.getInitialState(), true);
    mocks.subscribeChatSide.mockReturnValue(() => {});
    mocks.subscribeHighlight.mockReturnValue(() => {});
    mocks.overlayActiveHighlight.mockResolvedValue(null);
    useStore.setState(
      { ...useStore.getInitialState(), config: defaultConfig(), loaded: true },
      true,
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each(["twitch", "youtube", "kick"] as const)(
    "keeps %s connected when local credential deletion fails",
    async (platform) => {
      mocks.accountLogout.mockRejectedValue(new Error("vault unavailable"));
      useStore.setState({
        chatLogin: {
          ...useStore.getState().chatLogin,
          [platform]: { state: "connected" },
        },
      });
      await expect(useStore.getState().accountLogout(platform)).rejects.toThrow(
        "vault unavailable",
      );
      expect(useStore.getState().chatLogin[platform].state).toBe("connected");
      mocks.accountLogout.mockResolvedValue({ remoteRevoke: "unconfirmed" });
      const outcome = await useStore.getState().accountLogout(platform);
      expect(mocks.accountLogout).toHaveBeenLastCalledWith(platform);
      expect(outcome).toEqual({ remoteRevoke: "unconfirmed" });
      expect(useStore.getState().chatLogin[platform].state).toBe("out");
    },
  );

  it("does not claim a destination key was cleared after an IPC failure", async () => {
    const config = defaultConfig();
    config.targets[0].hasKey = true;
    useStore.setState({ config });
    mocks.clearKey.mockRejectedValue(new Error("vault unavailable"));
    await expect(
      useStore.getState().clearKey(config.targets[0].id),
    ).rejects.toThrow();
    expect(useStore.getState().config?.targets[0].hasKey).toBe(true);
    expect(mocks.saveConfig).not.toHaveBeenCalled();
  });

  it("brings a deleted profile back in its place and in use, unless a live started meanwhile", () => {
    mocks.saveConfig.mockImplementation(async (config: AppConfig) => config);
    const store = () => useStore.getState();
    const profiles = () => store().config!.profiles.map(({ id }) => id);
    store().addProfile((n) => `Profile ${n}`);
    store().addProfile((n) => `Profile ${n}`);
    const [first, second, third] = profiles();
    store().loadProfile(second);
    store().removeTarget(store().config!.targets[0].id);
    const targets = store().config!.targets;

    const back = store().removeProfile(second)!;
    expect(profiles()).toEqual([first, third]);
    expect(store().config!.activeProfileId).toBe(first);
    back();
    back();
    expect(profiles()).toEqual([first, second, third]);
    expect(store().config!.activeProfileId).toBe(second);
    expect(store().config!.targets).toEqual(targets);

    const again = store().removeProfile(second)!;
    useStore.setState({ snapshot: { ...store().snapshot, state: "live" } });
    again();
    expect(profiles()).toEqual([first, second, third]);
    expect(store().config!.activeProfileId).toBe(first);
  });

  it("has no way back from what it did not delete", () => {
    const store = useStore.getState();
    expect(store.removeProfile(store.config!.activeProfileId)).toBeUndefined();
  });

  it("takes a removed platform back in its own profile, wherever the streamer is by then", () => {
    mocks.saveConfig.mockImplementation(async (config: AppConfig) => config);
    const store = () => useStore.getState();
    const ids = () => store().config!.targets.map(({ id }) => id);
    const [first] = store().config!.profiles;
    store().addProfile((n) => `Profile ${n}`);
    const second = store().config!.activeProfileId;
    const before = ids();
    const { bringBack } = store().removeTarget(before[0])!;
    expect(ids()).toEqual(before.slice(1));

    store().loadProfile(first.id);
    const others = ids();
    bringBack();
    expect(ids()).toEqual(others);
    store().loadProfile(second);
    expect(ids()).toEqual(before);
    bringBack();
    expect(ids()).toEqual(before);
    expect(store().removeTarget("nobody")).toBeUndefined();
  });

  it("takes two removed platforms back to their places, whichever comes first", () => {
    mocks.saveConfig.mockImplementation(async (config: AppConfig) => config);
    const store = () => useStore.getState();
    const ids = () => store().config!.targets.map(({ id }) => id);
    for (const platform of ["kick", "tiktok"] as const)
      store().addTarget(platform);
    const before = ids();
    const [one, two] = before
      .slice(1, 3)
      .map((id) => store().removeTarget(id)!);
    one.bringBack();
    two.bringBack();
    expect(ids()).toEqual(before);
  });

  it("starts a live without what the last one went through", () => {
    let receive!: (snapshot: EngineSnapshot) => void;
    mocks.subscribe.mockImplementation((callback) => {
      receive = callback;
      return () => {};
    });
    useStore.getState().bindEngine((key) => key);
    const { snapshot } = useStore.getState();
    const tell = (
      state: EngineState,
      droppedFrames: number,
      bitrateKbps: number,
    ) =>
      receive({
        ...snapshot,
        state,
        targets: {
          a: {
            targetId: "a",
            name: "Twitch",
            platformId: "twitch",
            action: "copy",
            ownChannel: true,
            state: "live",
            bitrateKbps,
            fps: 60,
            droppedFrames,
            uptimeSec: 1,
          },
        },
      });
    tell("starting", 0, 0);
    tell("live", 0, 6000);
    tell("live", 30, 2000);
    tell("stopped", 30, 2000);
    expect(useStore.getState().losses.a).toHaveLength(1);
    expect(useStore.getState().bitrates.a).toEqual([6000, 2000]);

    tell("starting", 0, 0);
    expect(useStore.getState().losses).toEqual({});
    expect(useStore.getState().bitrates).toEqual({});
    tell("live", 0, 5900);
    expect(useStore.getState().losses).toEqual({});
    expect(useStore.getState().bitrates.a).toEqual([5900]);
  });

  it("applies another window's config without saving it back", () => {
    let receive!: (config: AppConfig) => void;
    const unsubscribe = vi.fn();
    mocks.subscribeConfigChanged.mockImplementation((callback) => {
      receive = callback;
      return unsubscribe;
    });
    const stop = useStore.getState().bindConfigSync();
    const next = { ...defaultConfig(), revision: 40 };
    receive(next);
    expect(useStore.getState().config).toBe(next);
    expect(mocks.saveConfig).not.toHaveBeenCalled();
    stop();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it("preserves pending moderation and deduplicates the popout history", async () => {
    vi.useFakeTimers();
    const message = {
      id: "one",
      platform: "twitch",
      source: "channel",
      nativeId: "1",
    } as ChatMessage;
    const alert = { id: "first" } as Alert;
    let remove!: (deletion: unknown) => void;
    let receive!: (alert: Alert) => void;
    mocks.subscribeChat.mockImplementation((_message, _status, onDelete) => {
      remove = onDelete;
      return () => {};
    });
    mocks.subscribeAlerts.mockImplementation((callback) => {
      receive = callback;
      return () => {};
    });
    mocks.chatHistory.mockResolvedValue([[message], [alert]]);
    const unbind = useStore.getState().bindChat();
    const stop = useStore.getState().bindAlerts();
    const cancel = hydratePopout();
    remove({
      scope: "message",
      platform: "twitch",
      source: "channel",
      nativeId: "1",
    });
    const second = { id: "second" } as Alert;
    receive(alert);
    receive(second);
    receive(second);
    await vi.runAllTimersAsync();
    expect(useChatStore.getState().chatMessages).toEqual([
      { ...message, deleted: true },
    ]);
    expect(useChatStore.getState().alerts).toEqual([alert, second]);
    expect(useChatStore.getState().alertsReceived).toBe(2);
    cancel();
    stop();
    unbind();
  });

  it("lists the same channel name on two platforms as two chats", () => {
    let status!: (status: ChatStatus) => void;
    mocks.subscribeChat.mockImplementation((_message, onStatus) => {
      status = onStatus;
      return () => {};
    });
    const stop = useStore.getState().bindChat();
    status({ platform: "twitch", source: "seucanal", status: "connected" });
    status({ platform: "kick", source: "seucanal", status: "error" });
    expect(Object.values(useStore.getState().chatStatuses)).toEqual([
      { platform: "twitch", source: "seucanal", status: "connected" },
      { platform: "kick", source: "seucanal", status: "error" },
    ]);
    stop();
  });

  it("delivers chat when the window hides before its next frame", () => {
    vi.useFakeTimers();
    const cancelFrame = vi.fn();
    vi.stubGlobal("document", { hidden: false });
    vi.stubGlobal("requestAnimationFrame", () => 7);
    vi.stubGlobal("cancelAnimationFrame", cancelFrame);
    let receive!: (message: ChatMessage) => void;
    mocks.subscribeChat.mockImplementation((callback) => {
      receive = callback;
      return () => {};
    });
    const stop = useStore.getState().bindChat();
    receive({ id: "1", platform: "twitch" } as ChatMessage);
    receive({ id: "2", platform: "twitch" } as ChatMessage);
    expect(useChatStore.getState().chatMessages).toEqual([]);
    vi.runAllTimers();
    expect(useChatStore.getState().chatMessages.map((m) => m.id)).toEqual([
      "1",
      "2",
    ]);
    expect(cancelFrame).toHaveBeenCalledExactlyOnceWith(7);
    stop();
  });

  it("clearing chat cancels pending batches in the extracted slice", () => {
    vi.useFakeTimers();
    let receive!: (message: ChatMessage) => void;
    const unsubscribe = vi.fn();
    mocks.subscribeChat.mockImplementation((callback) => {
      receive = callback;
      return unsubscribe;
    });
    const stop = useStore.getState().bindChat();
    receive({
      id: "1",
      nativeId: "1",
      source: "channel",
      platform: "twitch",
      author: "demo",
    } as ChatMessage);
    useStore.getState().clearChat();
    vi.runAllTimers();
    expect(useChatStore.getState().chatMessages).toEqual([]);
    receive({
      id: "2",
      nativeId: "2",
      source: "channel",
      platform: "twitch",
      author: "demo",
    } as ChatMessage);
    vi.runAllTimers();
    expect(
      useChatStore.getState().chatMessages.map((message) => message.id),
    ).toEqual(["2"]);
    stop();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it("asks Kick for the ban and stream key scopes only on demand", async () => {
    const status = (kickCanBan: boolean, kickCanReadKey = kickCanBan) => ({
      twitchLogin: null,
      twitchMissingScopes: [],
      youtube: false,
      youtubeConfigured: false,
      youtubeOfficialReady: false,
      youtubeOwnCreds: false,
      youtubeUsingOwnCreds: false,
      kick: true,
      kickConfigured: true,
      kickOfficialReady: true,
      kickOwnCreds: false,
      kickUsingOwnCreds: false,
      kickCanBan,
      kickCanReadKey,
      brokerError: null,
    });
    mocks.authStatus.mockResolvedValue(status(false));
    await useStore.getState().setupOauth();
    expect(useStore.getState().chatLogin.kick).toEqual({
      state: "connected",
      missingScopes: ["moderation:ban", "streamkey:read"],
    });
    mocks.authStatus.mockResolvedValue(status(true, false));
    await useStore.getState().setupOauth();
    expect(useStore.getState().chatLogin.kick.missingScopes).toEqual([
      "streamkey:read",
    ]);
    mocks.authStatus.mockResolvedValue(status(true));
    await useStore.getState().setupOauth();
    expect(useStore.getState().chatLogin.kick.missingScopes).toEqual([]);

    await useStore.getState().accountLogin("kick");
    expect(mocks.accountLoginStart).toHaveBeenLastCalledWith("kick", {
      moderation: false,
      streamKey: false,
    });
    await useStore.getState().accountLogin("kick", { moderation: true });
    expect(mocks.accountLoginStart).toHaveBeenLastCalledWith("kick", {
      moderation: true,
      streamKey: false,
    });
    await useStore.getState().accountLogin("kick", { streamKey: true });
    expect(mocks.accountLoginStart).toHaveBeenLastCalledWith("kick", {
      moderation: false,
      streamKey: true,
    });

    // A login event does not carry scopes, so every window reloads them.
    let emit: (
      who: string,
      event: { state: string; login?: string },
    ) => void = () => undefined;
    mocks.subscribeAuthFlow.mockImplementation((callback) => {
      emit = callback;
      return () => undefined;
    });
    mocks.authStatus.mockResolvedValue(status(false));
    useStore.getState().bindAuthFlow(((key: string) => key) as never);
    emit("kick", { state: "connected", login: "ana" });
    await vi.waitFor(() =>
      expect(useStore.getState().chatLogin.kick.missingScopes).toEqual([
        "moderation:ban",
        "streamkey:read",
      ]),
    );
  });

  const hearing = () => {
    let hear: (who: string, event: { state: string }) => void = () => undefined;
    mocks.subscribeAuthFlow.mockImplementation((callback) => {
      hear = callback;
      return () => undefined;
    });
    useStore.getState().bindAuthFlow(((key: string) => key) as never);
    return (who: string, state: string) => hear(who, { state });
  };

  it("counts each login after the first read", async () => {
    const hear = hearing();
    const read = async (youtube: boolean, kick: boolean) => {
      mocks.authStatus.mockResolvedValue({ youtube, kick });
      await useStore.getState().loadAuthStatus();
    };
    const counted = () => {
      const { youtube, kick } = useStore.getState().signIns;
      return [youtube, kick];
    };
    await read(true, false);
    await read(true, false);
    expect(counted()).toEqual([0, 0]);

    mocks.accountLogout.mockResolvedValue({});
    await useStore.getState().accountLogout("youtube");
    await useStore.getState().accountLogin("youtube");
    await useStore.getState().accountLogin("kick");
    mocks.authStatus.mockResolvedValue({ youtube: false, kick: true });
    hear("kick", "connected");
    expect(counted()).toEqual([0, 1]);
    mocks.authStatus.mockResolvedValue({ youtube: true, kick: true });
    hear("youtube", "connected");
    await read(true, true);
    expect(counted()).toEqual([1, 1]);
  });

  it("keeps waiting for a sign-in while the accounts are read for something else", async () => {
    const hear = hearing();
    const states = () => {
      const { youtube, kick } = useStore.getState().chatLogin;
      return [youtube.state, kick.state];
    };
    await useStore.getState().accountLogin("youtube");
    await useStore.getState().accountLogin("kick");
    mocks.authStatus.mockResolvedValue({ youtube: false, kick: true });
    hear("kick", "connected");
    await useStore.getState().loadAuthStatus();
    expect(states()).toEqual(["code", "connected"]);
    // Signing in again for one more permission: the account of before is still there.
    mocks.authStatus.mockResolvedValue({ youtube: true, kick: true });
    await useStore.getState().loadAuthStatus();
    expect(states()).toEqual(["code", "connected"]);

    hear("youtube", "connected");
    expect(states()).toEqual(["connected", "connected"]);
  });

  it("does not sign out whoever signed in while the accounts were being read", async () => {
    const hear = hearing();
    let answer: (status: object) => void = () => undefined;
    mocks.authStatus.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const slow = useStore.getState().loadAuthStatus();
    await useStore.getState().accountLogin("kick");
    mocks.authStatus.mockResolvedValue({ youtube: false, kick: true });
    hear("kick", "connected");
    answer({ youtube: false, kick: false });
    await slow;
    expect(useStore.getState().chatLogin.kick.state).toBe("connected");
    expect(useStore.getState().signIns.kick).toBe(1);
  });

  it("does not bring back an account that left while the accounts were being read", async () => {
    const hear = hearing();
    const states = () => useStore.getState().chatLogin.kick.state;
    mocks.authStatus.mockResolvedValue({ youtube: false, kick: true });
    await useStore.getState().loadAuthStatus();
    expect(states()).toBe("connected");
    let answer: (status: object) => void = () => undefined;
    mocks.authStatus.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const slow = useStore.getState().loadAuthStatus();
    mocks.authStatus.mockResolvedValue({ youtube: false, kick: false });
    hear("kick", "loggedout");
    expect(states()).toBe("out");
    answer({ youtube: false, kick: true });
    await slow;
    expect(states()).toBe("out");
  });

  it("counts a login even when the first read failed", async () => {
    const hear = hearing();
    mocks.authStatus.mockRejectedValue(new Error("synthetic vault failure"));
    await useStore.getState().loadAuthStatus();
    await useStore.getState().accountLogin("kick");
    mocks.authStatus.mockResolvedValue({ youtube: true, kick: true });
    hear("kick", "connected");
    await useStore.getState().loadAuthStatus();
    expect(useStore.getState().signIns).toMatchObject({ youtube: 0, kick: 1 });
  });

  it("fills the Kick server only for a destination without one", async () => {
    const config = defaultConfig();
    const empty = {
      ...config.targets[0],
      id: "kick-1",
      platformId: "kick" as const,
      ingestUrl: "",
      hasKey: false,
    };
    const custom = {
      ...empty,
      id: "kick-2",
      ingestUrl: "rtmps://custom.example/app",
    };
    config.targets = [empty, custom];
    useStore.setState({ config });
    mocks.saveConfig.mockImplementation(async (saved: AppConfig) => saved);
    mocks.fetchStreamKey.mockResolvedValue({
      login: "ana",
      url: "rtmps://account.example/app",
    });
    expect(await useStore.getState().fetchStreamKey("kick", "kick-1")).toBe(
      "ana",
    );
    expect(await useStore.getState().fetchStreamKey("kick", "kick-2")).toBe(
      "ana",
    );
    expect(mocks.fetchStreamKey).toHaveBeenLastCalledWith("kick", "kick-2");
    expect(
      useStore
        .getState()
        .config!.targets.map((target) => [target.ingestUrl, target.hasKey]),
    ).toEqual([
      ["rtmps://account.example/app", true],
      ["rtmps://custom.example/app", true],
    ]);
  });
});
