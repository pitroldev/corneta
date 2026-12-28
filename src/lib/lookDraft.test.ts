import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultConfig } from "./factory";
import type { AppConfig, AppSettings, EngineSnapshot } from "./types";

const api = vi.hoisted(() => ({ saveConfig: vi.fn() }));
vi.mock("./api", () => ({ api, IS_TAURI: true, START_CANCELLED: "cancelled" }));
vi.mock("./telemetry", () => ({ addStep: vi.fn(), capture: vi.fn() }));
import {
  changeLook,
  dropDraft,
  openYourLook,
  putOnAir,
  stillWaiting,
  useLookDraft,
} from "./lookDraft";
import { useStore } from "./store";
import { createDraftBuffer } from "./useDraft";

const pink = { accent: "#ff4fa3" };
const purple = { accent: "#7c5cff" };
const onAir = () => useStore.getState().config!.settings;
const waiting = () => stillWaiting(onAir(), useLookDraft.getState().draft);

function open(state: EngineSnapshot["state"], settings?: Partial<AppSettings>) {
  const config = defaultConfig();
  useStore.setState((s) => ({
    loaded: true,
    snapshot: { ...s.snapshot, state },
    config: { ...config, settings: { ...config.settings, ...settings } },
  }));
}
const become = (state: EngineSnapshot["state"]) =>
  useStore.setState((s) => ({ snapshot: { ...s.snapshot, state } }));

beforeEach(() => {
  useStore.setState(useStore.getInitialState(), true);
  useLookDraft.setState(useLookDraft.getInitialState(), true);
  api.saveConfig.mockImplementation(async (config: AppConfig) => config);
});

describe("the look while nothing is on the air", () => {
  it("changes at once, like it always did", () => {
    open("stopped");
    changeLook({ overlayLook: pink, overlayPosition: "bottom" }, "editor");
    expect(onAir()).toMatchObject({
      overlayLook: pink,
      overlayPosition: "bottom",
    });
    expect(waiting()).toBeNull();
  });
});

describe("the look during a live", () => {
  it.each(["live", "starting"] as const)(
    "waits for the streamer (%s)",
    (state) => {
      open(state);
      changeLook({ overlayLook: pink }, "editor");
      expect(onAir().overlayLook).toEqual({});
      expect(waiting()).toEqual({ overlayLook: pink });
    },
  );

  it("goes straight to viewers for whoever prefers it", () => {
    open("live", { lookStraightOnAir: true });
    changeLook({ overlayLook: pink }, "editor");
    expect(onAir().overlayLook).toEqual(pink);
    expect(waiting()).toBeNull();
  });

  it("does not hold what the streamer does on the live itself", () => {
    open("live");
    const commands: Partial<AppSettings> = {
      overlayEnabled: true,
      overlayOff: ["alerts"],
      overlayPosition: "bottom",
      overlayChatPosition: "top",
      overlayCounterPosition: "bottom-left",
      overlaySound: false,
      overlayChatHideCommands: true,
      counters: [{ id: "deaths", name: "Mortes", value: 3 }] as never,
    };
    changeLook({ ...commands, overlayLook: pink }, "screen");
    expect(onAir()).toMatchObject(commands);
    expect(waiting()).toEqual({ overlayLook: pink });
  });

  it("holds the place of an overlay that was tried in the editor, until the screen moves it", () => {
    open("live");
    changeLook({ overlayPosition: "bottom", overlayLook: pink }, "editor");
    expect(onAir().overlayPosition).toBe("top");
    changeLook({ overlayPosition: "bottom-left" }, "screen");
    expect(onAir().overlayPosition).toBe("bottom-left");
    expect(waiting()).toEqual({ overlayLook: pink });
  });

  it("keeps saved styles and new pictures right away: no viewer sees them", () => {
    open("live");
    const kept: Partial<AppSettings> = {
      overlaySavedLooks: [{ id: "a", name: "Natal", look: pink }],
      overlayMedia: [{ file: "a.png", name: "a" }] as never,
    };
    changeLook(kept, "editor");
    expect(onAir()).toMatchObject(kept);
    expect(waiting()).toBeNull();
  });

  it("has nothing waiting once everything is back to how it was", () => {
    open("live", { overlayLook: { accent: "#ff4fa3", font: "inter" } });
    changeLook({ overlayLook: purple }, "editor");
    expect(waiting()).not.toBeNull();
    // Written in another order, and with nothing where there was nothing.
    changeLook(
      {
        overlayLook: { font: "inter", accent: "#ff4fa3", fill: undefined },
      },
      "editor",
    );
    expect(waiting()).toBeNull();
    expect(useLookDraft.getState().draft).toBeNull();
  });

  it("tells a different look for each place only once it shows", () => {
    open("live", { channelLook: { color: "#ff4fa3" } });
    changeLook({ channelLook: { color: "#ff4fa3", apart: true } }, "screen");
    expect(onAir().channelLook.apart).toBe(true);
    expect(waiting()).toBeNull();
    const look = { color: "#ff4fa3", apart: true, pause: { color: "#7c5cff" } };
    changeLook({ channelLook: look }, "screen");
    expect(waiting()).toEqual({ channelLook: look });
  });

  it("keeps waiting when another window changes something else", () => {
    open("live");
    changeLook({ overlayLook: pink }, "editor");
    useStore.getState().setSettings({ overlayOff: ["chat"] });
    expect(waiting()).toEqual({ overlayLook: pink });
    putOnAir();
    expect(onAir()).toMatchObject({ overlayLook: pink, overlayOff: ["chat"] });
  });

  it("still waits after the live ends, together with what changes later", () => {
    open("live");
    changeLook({ overlayLook: pink }, "editor");
    become("stopped");
    changeLook({ overlayScale: "lg" }, "screen");
    expect(onAir()).toMatchObject({ overlayLook: {}, overlayScale: "md" });
    expect(waiting()).toEqual({ overlayLook: pink, overlayScale: "lg" });
    dropDraft();
    changeLook({ overlayScale: "lg" }, "screen");
    expect(onAir().overlayScale).toBe("lg");
  });

  describe("with a name that is only written when its field is left", () => {
    const field = () =>
      createDraftBuffer(() => ({
        value: "",
        commit: (name: string) =>
          changeLook({ channelLook: { name } }, "screen"),
      }));
    const typed = { channelLook: { name: "Ana Joga" } };

    it("waits with what was typed before the live ended", () => {
      open("live");
      const name = field();
      name.change("Ana");
      become("stopped");
      name.change("Ana Joga");
      name.flush();
      expect(onAir().channelLook).toEqual({});
      expect(waiting()).toEqual(typed);
    });

    it("still waits when it is left in the middle of the next live", () => {
      open("live");
      const name = field();
      name.change("Ana Joga");
      for (const state of ["stopped", "starting", "live", "stopped"] as const)
        become(state);
      name.flush();
      expect(onAir().channelLook).toEqual({});
      expect(waiting()).toEqual(typed);
    });

    it("changes at once what is typed after it", () => {
      open("live");
      become("stopped");
      const name = field();
      name.change("Ana Joga");
      name.flush();
      expect(onAir().channelLook).toEqual(typed.channelLook);
      expect(waiting()).toBeNull();
    });

    it("changes at once what is chosen after it, with the field still open", () => {
      open("live");
      field().change("Ana Joga");
      become("stopped");
      changeLook({ overlayLook: pink }, "screen");
      expect(onAir().overlayLook).toEqual(pink);
    });
  });

  it("starts to wait when a live starts with the editor open", () => {
    open("stopped");
    changeLook({ overlayLook: pink }, "editor");
    become("starting");
    changeLook({ overlayLook: purple }, "editor");
    expect(onAir().overlayLook).toEqual(pink);
  });
});

describe("what the streamer does with it", () => {
  it("puts everything on the air together, and can take it back", () => {
    open("live", { overlayLook: purple });
    changeLook({ overlayLook: pink, overlayScale: "lg" }, "editor");
    const undo = putOnAir();
    expect(onAir()).toMatchObject({ overlayLook: pink, overlayScale: "lg" });
    expect(waiting()).toBeNull();
    undo();
    expect(onAir()).toMatchObject({ overlayLook: purple, overlayScale: "md" });
    expect(waiting()).toEqual({ overlayLook: pink, overlayScale: "lg" });
  });

  it("takes back only what did not change again", () => {
    open("live");
    changeLook({ overlayLook: pink, overlayScale: "lg" }, "editor");
    const undo = putOnAir();
    changeLook({ overlayLook: purple }, "editor");
    putOnAir();
    undo();
    expect(onAir()).toMatchObject({ overlayLook: purple, overlayScale: "md" });
    expect(waiting()).toEqual({ overlayScale: "lg" });
  });

  it("leaves viewers with what they have, and can bring the change back", () => {
    open("live");
    changeLook({ overlayLook: pink }, "editor");
    const undo = dropDraft();
    expect(waiting()).toBeNull();
    expect(onAir().overlayLook).toEqual({});
    undo();
    expect(waiting()).toEqual({ overlayLook: pink });
  });

  it("opens the overlays screen on the look of the channel", () => {
    open("stopped");
    openYourLook();
    expect(useLookDraft.getState().asked).toBe(true);
    expect(useStore.getState().navRequest).toBe("overlays");
  });
});
