import { describe, it, expect } from "vitest";
import * as ops from "./configOps";
import { defaultConfig } from "./factory";

const base = () => defaultConfig();

describe("configOps", () => {
  it("suffixName adds a suffix only on collision", () => {
    expect(ops.suffixName("Twitch", new Set())).toBe("Twitch");
    expect(ops.suffixName("Twitch", new Set(["Twitch"]))).toBe("Twitch 2");
    expect(ops.suffixName("Twitch", new Set(["Twitch", "Twitch 2"]))).toBe(
      "Twitch 3",
    );
  });

  it("addTarget uses unique names for repeated platforms", () => {
    const { config } = ops.addTarget(base(), "twitch");
    const names = config.targets.map((t) => t.name);
    expect(names).toContain("Twitch 2");
    expect(config.targets.length).toBe(3);
  });

  it("puts back each one that left a list, in any order, where it was", () => {
    const orders = (ids: string[]): string[][] =>
      ids.length < 2
        ? [ids]
        : ids.flatMap((id) =>
            orders(ids.filter((one) => one !== id)).map((rest) => [
              id,
              ...rest,
            ]),
          );
    const all = ["a", "b", "c", "d", "e"];
    for (const gone of orders(["a", "b", "c", "d"]))
      for (const back of orders(gone.slice(0, 3))) {
        let now = all;
        let order: string[] = [];
        const orderOf = new Map<string, string[]>();
        for (const id of gone.slice(0, 3)) {
          order = ops.withMissing(order, now);
          orderOf.set(id, order);
          now = now.filter((one) => one !== id);
        }
        for (const id of back) {
          const place = ops.placeOf(id, orderOf.get(id)!, now);
          now = ops.insertAt(now, id, place);
        }
        expect(now).toEqual(all);
      }
    // What came first may have left for good, or changed places meanwhile.
    expect(ops.placeOf("c", ["a", "b", "c"], ["d"])).toBe(0);
    expect(ops.placeOf("c", ["a", "b", "c", "d"], ["d", "b", "a"])).toBe(2);
  });

  it("insertTarget goes to the profile it left, once", () => {
    const first = base();
    const target = first.targets[1];
    const order = ops.idsOf(first.targets);
    const home = first.activeProfileId;
    const left = ops.removeTarget(first, target.id);
    const other = ops.addProfile(
      { ...left, profiles: [{ ...left.profiles[0], targets: left.targets }] },
      "other",
      (n) => `Profile ${n}`,
    );
    const back = ops.insertTarget(other, target, order, home);
    expect(back.targets).toEqual(other.targets);
    expect(back.profiles[0].targets).toEqual(first.targets);
    expect(back.profiles[1]).toEqual(other.profiles[1]);
    expect(ops.insertTarget(back, target, order, home)).toBe(back);
    expect(ops.insertTarget(back, target, order, "gone")).toBe(back);
    expect(ops.insertTarget(first, target, order)).toBe(first);
  });

  it("toggleTarget reverses enabled", () => {
    const c = base();
    const id = c.targets[0].id;
    expect(ops.toggleTarget(c, id).targets[0].enabled).toBe(
      !c.targets[0].enabled,
    );
  });

  it("updateTarget follows the custom URL protocol", () => {
    const { config, id } = ops.addTarget(base(), "custom");
    const secure = ops.updateTarget(config, id, {
      ingestUrl: "rtmps://ingest.example.test/app",
    });
    expect(secure.targets.find((target) => target.id === id)).toMatchObject({
      protocol: "rtmps",
      ingestUrl: "rtmps://ingest.example.test/app",
    });

    const plain = ops.updateTarget(secure, id, {
      ingestUrl: "RTMP://ingest.example.test/app",
    });
    expect(plain.targets.find((target) => target.id === id)?.protocol).toBe(
      "rtmp",
    );
  });

  it("updateTarget preserves protocol while the URL is incomplete", () => {
    const c = base();
    const id = c.targets[0].id;
    const next = ops.updateTarget(c, id, { ingestUrl: "rtmps" });
    expect(next.targets[0].protocol).toBe(c.targets[0].protocol);
  });

  it("duplicateTarget inserts a keyless copy after the original", () => {
    const c = base();
    const dup = ops.duplicateTarget(c, c.targets[0].id, "tgt_novo");
    expect(dup.targets.length).toBe(c.targets.length + 1);
    expect(dup.targets[1].id).toBe("tgt_novo");
    expect(dup.targets[1].hasKey).toBe(false);
    expect(dup.targets[1].name).toBe(`${c.targets[0].name} 2`);
  });

  it("duplicateTarget and moveTarget preserve identity for unknown IDs", () => {
    const c = base();
    expect(ops.duplicateTarget(c, "nope", "x")).toBe(c);
    expect(ops.moveTarget(c, c.targets[0].id, -1)).toBe(c);
  });

  it("moveTarget swaps neighbors", () => {
    const c = base();
    const first = c.targets[0].id;
    expect(ops.moveTarget(c, first, 1).targets[1].id).toBe(first);
  });

  it("profile operations never leave the list empty", () => {
    let c = ops.addProfile(base(), "prof_2", (n) => `Perfil ${n}`);
    expect(c.profiles.length).toBe(2);
    expect(c.activeProfileId).toBe("prof_2");
    expect(c.profiles[1].name).toBe("Perfil 2");
    c = ops.renameProfile(c, "prof_2", "Evento");
    expect(c.profiles[1].name).toBe("Evento");
    const firstId = c.profiles[0].id;
    c = ops.loadProfile(c, firstId);
    expect(c.activeProfileId).toBe(firstId);
    c = ops.removeProfile(c, "prof_2");
    expect(c.profiles.length).toBe(1);
    expect(ops.removeProfile(c, c.profiles[0].id)).toBe(c);
  });

  it("a profile brings back its title, category and YouTube privacy", () => {
    const live = (c: ReturnType<typeof base>, title: string, game: string) => ({
      ...c,
      settings: { ...c.settings, streamTitle: title, streamCategory: game },
    });
    let c = live(base(), "Conversa de domingo", "Just Chatting");
    c = ops.withActiveProfile(c);
    const chatting = c.activeProfileId;
    c = ops.addProfile(c, "prof_fps", (n) => `Perfil ${n}`);
    expect(c.profiles[1].streamCategory).toBe("Just Chatting");
    c = ops.withActiveProfile(live(c, "Ranqueada até o Radiante", "VALORANT"));
    c = {
      ...c,
      settings: {
        ...c.settings,
        youtubePrivacy: "unlisted",
        streamOverrides: { twitch: { tags: ["FPS"] } },
      },
    };

    c = ops.loadProfile(c, chatting);
    expect(c.settings.streamOverrides).toEqual({});
    expect(c.settings.streamTitle).toBe("Conversa de domingo");
    expect(c.settings.streamCategory).toBe("Just Chatting");
    expect(c.settings.youtubePrivacy).toBe("public");
    const fps = c.profiles.find((p) => p.id === "prof_fps")!;
    expect(fps.streamCategory).toBe("VALORANT");
    expect(fps.youtubePrivacy, "kept on leaving the profile").toBe("unlisted");

    c = ops.loadProfile(c, "prof_fps");
    expect(c.settings.streamTitle).toBe("Ranqueada até o Radiante");
    expect(c.settings.youtubePrivacy).toBe("unlisted");
    expect(c.settings.streamOverrides.twitch?.tags).toEqual(["FPS"]);

    c = ops.removeProfile(c, "prof_fps");
    expect(c.settings.streamCategory).toBe("Just Chatting");
  });

  it("a profile saved before it carried a live context keeps the current one", () => {
    const c = ops.addProfile(base(), "prof_2", (n) => `Perfil ${n}`);
    const first = c.profiles[0];
    const older = {
      id: first.id,
      name: first.name,
      mode: first.mode,
      targets: first.targets,
    };
    const withOld = {
      ...c,
      profiles: [older, c.profiles[1]],
      settings: {
        ...c.settings,
        streamTitle: "Agora",
        streamCategory: "Music",
      },
    };
    const next = ops.loadProfile(withOld, older.id);
    expect(next.settings.streamTitle).toBe("Agora");
    expect(next.settings.streamCategory).toBe("Music");
    expect(next.activeProfileId).toBe(older.id);
  });

  it("loadProfile preserves identity for an unknown ID", () => {
    const c = base();
    expect(ops.loadProfile(c, "nope")).toBe(c);
  });

  it("loadProfile returns a new config even for the active profile", () => {
    const c = base();
    expect(ops.loadProfile(c, c.activeProfileId)).not.toBe(c);
  });

  it("removeProfile returns a new config for an unknown ID when multiple profiles exist", () => {
    const c = ops.addProfile(base(), "prof_2", (n) => `Perfil ${n}`);
    const next = ops.removeProfile(c, "nao-existe");
    expect(next).not.toBe(c);
    expect(next.profiles.length).toBe(2);
  });

  it("moveTarget preserves identity at the lower boundary", () => {
    const c = base();
    const last = c.targets[c.targets.length - 1].id;
    expect(ops.moveTarget(c, last, 1)).toBe(c);
  });

  it("addProfile skips occupied default profile names", () => {
    let c = base();
    c = ops.addProfile(c, "p2", (n) => `Perfil ${n}`);
    c = ops.renameProfile(c, "p2", "Perfil 3");
    c = ops.addProfile(c, "p3", (n) => `Perfil ${n}`);
    expect(c.profiles.find((p) => p.id === "p3")!.name).toBe("Perfil 4");
  });

  it("rebaseConfig keeps local edits and adopts remote edits to untouched fields", () => {
    const saved = { ...base(), revision: 4 };
    const local = {
      ...saved,
      settings: { ...saved.settings, streamTitle: "Local title" },
    };
    const remote = ops.toggleTarget(
      {
        ...saved,
        revision: 5,
        settings: { ...saved.settings, chatPopoutTab: "alerts" as const },
      },
      saved.targets[0].id,
    );
    const rebased = ops.rebaseConfig(saved, local, remote);
    expect(rebased.revision).toBe(5);
    expect(rebased.settings).toMatchObject({
      streamTitle: "Local title",
      chatPopoutTab: "alerts",
    });
    expect(rebased.targets).toEqual(remote.targets);
  });

  it("rebaseConfig lets the local edit win a same-field conflict and replaces arrays whole", () => {
    const saved = { ...base(), revision: 1 };
    const local = ops.toggleTarget(
      { ...saved, settings: { ...saved.settings, chatFontSize: 16 } },
      saved.targets[0].id,
    );
    const remote = {
      ...ops.toggleTarget(saved, saved.targets[1].id),
      revision: 2,
      settings: { ...saved.settings, chatFontSize: 20 },
    };
    const rebased = ops.rebaseConfig(saved, local, remote);
    expect(rebased.settings.chatFontSize).toBe(16);
    expect(rebased.targets).toEqual(local.targets);
  });

  it("rebaseConfig does not mistake key order or null for an absent field as a local edit", () => {
    const c = base();
    const saved = {
      ...c,
      revision: 1,
      settings: {
        ...c.settings,
        brbSlateFileName: null as unknown as string,
      },
    };
    const { brbSlateFileName: _absent, ...settings } = saved.settings;
    const local = {
      ...saved,
      targets: saved.targets.map(
        (target) =>
          Object.fromEntries(Object.entries(target).reverse()) as typeof target,
      ),
      settings: { ...settings, recordChat: true },
    };
    const remote = {
      ...ops.toggleTarget(saved, saved.targets[0].id),
      revision: 2,
      settings: { ...saved.settings, brbSlateFileName: "slate.png" },
    };
    const rebased = ops.rebaseConfig(saved, local, remote);
    expect(rebased.targets).toEqual(remote.targets);
    expect(rebased.settings).toMatchObject({
      recordChat: true,
      brbSlateFileName: "slate.png",
    });
  });
});
