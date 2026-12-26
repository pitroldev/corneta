import { describe, expect, it } from "vitest";
import { defaultConfig } from "../lib/factory";
import type { AppSettings } from "../lib/types";
import {
  change,
  follows,
  isPlain,
  isWearing,
  ownLook,
  presetStyle,
  readStyleCode,
  reset,
  setFollowing,
  styleCode,
  styleOf,
  undress,
  wear,
  type LookPatch,
} from "./edit";
import { PRESETS } from "./presets";
import {
  forgetFile,
  isShown,
  keepFile,
  show,
  withBig,
  withRule,
} from "./rules";
import { lookOf, OTHER_SURFACES } from "./settings";

const base = defaultConfig().settings;
/** The settings after each of the changes. */
const after = (...steps: ((s: AppSettings) => LookPatch)[]): AppSettings =>
  steps.reduce((s, step) => ({ ...s, ...step(s) }), base);
const preset = (id: string) =>
  presetStyle(PRESETS.find((one) => one.id === id)!);

describe("changing an option", () => {
  it("forgets it again when it goes back to what it was", () => {
    const pink = after((s) => change(s, "chat", { accent: "#ff4fa3" }));
    expect(ownLook(pink, "chat")).toEqual({ accent: "#ff4fa3" });
    expect(change(pink, "chat", { accent: "#ffb323" })).toEqual({
      overlayLook: {},
    });
  });

  it("keeps a value that would be another one if it were not chosen", () => {
    const chosen = after((s) =>
      change(s, "chat", { fill: "light", opacity: 72 }),
    );
    expect(ownLook(chosen, "chat")).toEqual({ fill: "light", opacity: 72 });
  });

  it("on an overlay that follows the chat is only what differs from it", () => {
    const s = after(
      (s) => change(s, "chat", { tilt: 2 }),
      (s) => change(s, "alerts", { tilt: 2, border: 9 }),
    );
    expect(ownLook(s, "alerts")).toEqual({ border: 9 });
    expect(reset(s, "alerts", ["border"])).toEqual({ overlaySurfaceLooks: {} });
  });
});

describe("following the chat", () => {
  const s = after(
    (s) => change(s, "chat", { shape: "balloon" }),
    (s) => change(s, "alerts", { tilt: 4 }),
    (s) => setFollowing(s, ["alerts"], false),
  );

  it("can be turned off and on without losing what was chosen there", () => {
    expect(follows(s, "alerts")).toBe(false);
    expect(lookOf(s, "alerts")).toEqual({ tilt: 4 });
    expect(follows(s, "counter")).toBe(true);
    const back = { ...s, ...setFollowing(s, OTHER_SURFACES, true) };
    expect(lookOf(back, "alerts")).toEqual({ shape: "balloon", tilt: 4 });
    expect(back.overlaySurfaceLooks).toEqual({
      alerts: { apart: false, look: { tilt: 4 } },
    });
  });

  it("starts over on its own or with the chat", () => {
    expect(lookOf({ ...s, ...undress(s, "alerts") }, "alerts")).toEqual({
      shape: "balloon",
    });
    const bare = { ...s, ...undress(s, "chat") };
    expect(lookOf(bare, "chat")).toEqual({});
    expect(lookOf(bare, "alerts")).toEqual({ tilt: 4 });
  });
});

describe("putting a style on", () => {
  it("dresses every overlay from the chat, but not the ones set apart", () => {
    const s = after(
      (s) => setFollowing(s, ["counter"], false),
      (s) => change(s, "counter", { tilt: 1 }),
      (s) => wear(s, "chat", preset("neon"), { keepApart: true }),
    );
    expect(lookOf(s, "alerts").party).toBe("sparks");
    expect(lookOf(s, "counter")).toEqual({ tilt: 1 });
    expect(isWearing(s, "chat", preset("neon"))).toBe(true);
    expect(isWearing(s, "counter", preset("neon"))).toBe(false);
  });

  it("on another overlay changes that one alone", () => {
    const s = after((s) => wear(s, "alerts", preset("neon")));
    expect(isWearing(s, "alerts", preset("neon"))).toBe(true);
    expect(lookOf(s, "chat")).toEqual({});
  });

  it("can keep the channel's colours", () => {
    const { look } = presetStyle(PRESETS[1]!, ["#111111", "#222222"]);
    expect(look).toMatchObject({ accent: "#111111", accent2: "#222222" });
  });
});

describe("a style as a code", () => {
  it("comes back the same, whatever surrounds it", () => {
    for (const { id } of PRESETS.slice(1)) {
      const style = preset(id);
      expect(readStyleCode(`look: ${styleCode(style)} 💜`), id).toEqual(style);
    }
    const odd = { look: { before: "🏴‍☠️", font: "local:Comic Sans MS" } };
    expect(readStyleCode(styleCode(odd))).toEqual({ ...odd, surfaces: {} });
  });

  it("carries what the overlay is wearing", () => {
    const mine = after(
      (s) => wear(s, "chat", preset("comic")),
      (s) => change(s, "alerts", { tilt: 5 }),
    );
    const sent = readStyleCode(styleCode(styleOf(mine, "chat")))!;
    const theirs = after((s) => wear(s, "chat", sent));
    expect(lookOf(theirs, "alerts")).toEqual(lookOf(mine, "alerts"));
    const alone = readStyleCode(styleCode(styleOf(mine, "alerts")))!;
    expect(alone.look).toEqual(lookOf(mine, "alerts"));
  });

  it("leaves out the pictures, which stay on their own computer", () => {
    const picture = `${"a".repeat(32)}.png`;
    const sent = readStyleCode(
      styleCode({
        look: { accent: "#ff4fa3", backImage: picture },
        surfaces: { alerts: { apart: true, look: { stickerImage: picture } } },
      }),
    );
    expect(sent).toEqual({
      look: { accent: "#ff4fa3" },
      surfaces: { alerts: { apart: true, look: {} } },
    });
  });

  it("is refused when it is broken, empty or something else", () => {
    const code = (raw: string) => `CORNETA-${btoa(raw)}`;
    const refused = [
      "",
      "hello",
      "CORNETA-",
      "CORNETA-$$$$",
      code("not json"),
      code("null"),
      code(JSON.stringify({ look: { shape: "elsewhere" } })),
      styleCode({ look: {} }),
    ];
    for (const text of refused) expect(readStyleCode(text), text).toBeNull();
    expect(isPlain(styleOf(base, "chat"))).toBe(true);
  });
});

describe("the choices for each kind of alert", () => {
  it("disappear when they say what Corneta already does", () => {
    const rules = withRule({}, "tip", { emoji: "🍕", secs: 9 });
    expect(rules).toEqual({ tip: { emoji: "🍕", secs: 9 } });
    const bare = withRule(rules, "tip", { emoji: undefined, secs: undefined });
    expect(bare).toEqual({});
  });

  it("have changes for large amounts only once it says how large", () => {
    expect(withBig({}, "tip", { party: "coins" })).toEqual({});
    const rules = withBig({ tip: { secs: 9 } }, "tip", { from: 50 });
    const rich = withBig(rules, "tip", { party: "coins" });
    expect(rich).toEqual({
      tip: { secs: 9, big: { from: 50, party: "coins" } },
    });
    expect(withBig(rich, "tip", { from: undefined })).toEqual({
      tip: { secs: 9 },
    });
  });

  it("turn a kind off, with the older switch for followers", () => {
    const off = { ...base, ...show(base, "raid", false) };
    expect(isShown(off, "raid")).toBe(false);
    expect(isShown(off, "follow")).toBe(true);
    const quiet = { ...off, ...show(off, "follow", false) };
    expect(quiet.overlayShowFollows).toBe(false);
    expect(quiet.overlayAlertRules).toEqual({ raid: { off: true } });
    expect(show(off, "raid", true).overlayAlertRules).toEqual({});
  });
});

describe("the files the streamer brought", () => {
  const name = (i: number, type = "png") =>
    `${String(i).padStart(32, "0")}.${type}`;
  const file = (i: number, type?: string) => ({
    file: name(i, type),
    name: `file ${i}`,
  });

  it("push out the oldest one that nothing uses", () => {
    const full: AppSettings = {
      ...base,
      overlayMedia: Array.from({ length: 60 }, (_, i) => file(i)),
      overlayAlertRules: { tip: { image: name(59) } },
    };
    const kept = keepFile(full, file(60)).map(({ file }) => file);
    expect(kept).toHaveLength(60);
    expect([kept[0], kept[59]]).toEqual([name(60), name(59)]);
    expect(kept).not.toContain(name(58));
    expect(keepFile(full, file(30))[0]).toEqual(file(30));
    expect(keepFile(full, file(30))).toHaveLength(60);
    const coded: AppSettings = {
      ...full,
      overlayCode: {
        chat: { css: `a { background: url("/media/${name(58)}") }` },
      },
    };
    expect(keepFile(coded, file(60)).map(({ file }) => file)).toContain(
      name(58),
    );
  });

  it("leave everything that was using them", () => {
    const song = `file:${name(1, "mp3")}` as const;
    const s: AppSettings = {
      ...base,
      overlayMedia: [file(1, "mp3"), file(2, "webm")],
      overlayAlertSound: song,
      overlayAlertRules: {
        tip: { sound: song, emoji: "🍕" },
        raid: { image: name(2, "webm"), sound: "video" },
      },
    };
    const silent = { ...s, ...forgetFile(s, name(1, "mp3")) };
    expect(silent.overlayAlertSound).toBe("chime");
    expect(silent.overlayAlertRules.tip).toEqual({ emoji: "🍕" });
    const none = forgetFile(silent, name(2, "webm"));
    expect(none.overlayAlertRules).toEqual({ tip: { emoji: "🍕" } });
    expect(none.overlayMedia).toEqual([]);
  });

  it("leave the looks that show them too", () => {
    const [back, clip] = [name(1), name(2, "webm")];
    const look = { accent: "#ff4fa3", backImage: back };
    const bare = { accent: "#ff4fa3" };
    const s: AppSettings = {
      ...base,
      overlayMedia: [file(1), file(2, "webm")],
      overlayLook: look,
      overlaySurfaceLooks: { counter: { apart: true, look } },
      overlaySavedLooks: [
        {
          id: "a",
          name: "A",
          look,
          surfaces: { alerts: { apart: false, look } },
        },
      ],
      overlayAlertRules: {
        tip: {
          look,
          image: clip,
          big: { from: 50, look, sound: "video" },
        },
      },
    };
    const kept = forgetFile(s, back);
    expect(JSON.stringify(kept)).not.toContain(back);
    expect(kept.overlayLook).toEqual(bare);
    expect(kept.overlayAlertRules.tip).toEqual({
      look: bare,
      image: clip,
      big: { from: 50, look: bare, sound: "video" },
    });
    // The large amounts were playing the sound of the usual video.
    expect(forgetFile(s, clip).overlayAlertRules.tip).toEqual({
      look,
      big: { from: 50, look },
    });
  });
});
