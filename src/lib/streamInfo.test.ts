import { describe, expect, it } from "vitest";
import { ACCOUNT_PROVIDERS, accountProvider } from "../platforms";
import {
  addTag,
  afterSending,
  changeOwn,
  infoSignature,
  normalizeTag,
  ownFor,
  pendingInfo,
  suggestTags,
  type InfoSettings,
  type SentInfo,
} from "./streamInfo";
import type { StreamOverrides } from "./types";

const limits = { max: 10, maxLength: 25 };

describe("tags", () => {
  it("joins words the way platforms expect", () => {
    expect(normalizeTag("sem spoiler", 25)).toBe("SemSpoiler");
    expect(normalizeTag("#Sem-Spoiler!", 25)).toBe("SemSpoiler");
    expect(normalizeTag("  português  ", 25)).toBe("português");
    expect(normalizeTag("PTBR", 25)).toBe("PTBR");
    expect(normalizeTag("日本語", 25)).toBe("日本語");
    expect(normalizeTag("... !", 25)).toBe("");
    expect(normalizeTag("á".repeat(40), 25)).toBe("á".repeat(25));
  });

  it("refuses a repeated, empty or eleventh tag without touching the list", () => {
    const tags = ["Português"];
    expect(addTag(tags, "sem spoiler", limits)).toEqual([
      "Português",
      "SemSpoiler",
    ]);
    expect(addTag(tags, "PORTUGUÊS", limits)).toBe(tags);
    expect(addTag(tags, " # ", limits)).toBe(tags);
    const full = Array.from({ length: 10 }, (_, n) => `tag${n}`);
    expect(addTag(full, "mais", limits)).toBe(full);
  });

  it("suggests only what is missing, once", () => {
    expect(
      suggestTags(["ptbr"], ["PTBR", "Difícil", "difícil", "SemSpoiler"]),
    ).toEqual(["Difícil", "SemSpoiler"]);
  });
});

describe("what each platform has of its own", () => {
  it("drops the platform when nothing of its own is left", () => {
    let overrides: StreamOverrides = changeOwn({}, "youtube", {
      title: "  Zerei  ",
    });
    overrides = changeOwn(overrides, "youtube", { cover: "abc" });
    overrides = changeOwn(overrides, "twitch", { tags: ["PT"] });
    expect(overrides).toEqual({
      youtube: { title: "Zerei", cover: "abc" },
      twitch: { tags: ["PT"] },
    });
    overrides = changeOwn(overrides, "youtube", { title: "   " });
    expect(overrides.youtube).toEqual({ cover: "abc" });
    overrides = changeOwn(overrides, "youtube", { cover: undefined });
    expect(overrides).toEqual({ twitch: { tags: ["PT"] } });
  });

  it("sends nothing about an account that is signed out", () => {
    expect(
      ownFor({ youtube: { title: "a" }, kick: { title: "b" } }, [
        "twitch",
        "kick",
      ]),
    ).toEqual({ kick: { title: "b" } });
  });

  it("clears the platform's tags once, not on every update", () => {
    const overrides: StreamOverrides = {
      twitch: { tags: [], title: "a" },
      kick: { tags: [] },
      youtube: { title: "b" },
    };
    expect(afterSending(overrides, ["twitch", "youtube"])).toEqual({
      twitch: { title: "a" },
      kick: { tags: [] },
      youtube: { title: "b" },
    });
    expect(afterSending({ kick: { tags: [] } }, ["kick"])).toEqual({});
  });
});

describe("what a platform still has to receive", () => {
  const settings = (change: Partial<InfoSettings> = {}): InfoSettings => ({
    streamTitle: "Zerando Elden Ring",
    streamCategory: "ELDEN RING",
    streamOverrides: {},
    ...change,
  });
  const sent = (from: InfoSettings): SentInfo =>
    Object.fromEntries(
      ACCOUNT_PROVIDERS.map((provider) => [
        provider.id,
        infoSignature(from, provider),
      ]),
    );
  const waiting = (now: InfoSettings, before: SentInfo) =>
    pendingInfo(now, ACCOUNT_PROVIDERS, before);

  it("has nothing to send before a title, a category, tags or a cover exist", () => {
    const empty = settings({ streamTitle: "  ", streamCategory: "" });
    expect(waiting(empty, {})).toEqual([]);
    expect(
      waiting({ ...empty, streamOverrides: { twitch: { tags: ["PT"] } } }, {}),
    ).toEqual(["twitch"]);
  });

  it("waits only where something changed since the last update", () => {
    const before = sent(settings());
    expect(waiting(settings(), before)).toEqual([]);
    expect(waiting(settings({ streamTitle: "Outra coisa" }), before)).toEqual(
      ACCOUNT_PROVIDERS.map(({ id }) => id),
    );
    expect(
      waiting(
        settings({ streamOverrides: { youtube: { title: "Só aqui" } } }),
        before,
      ),
    ).toEqual(["youtube"]);
  });

  it("does not bother a platform with a category it has no place for", () => {
    const changed = waiting(
      settings({ streamCategory: "Hades" }),
      sent(settings()),
    );
    for (const { id, streamInfo } of ACCOUNT_PROVIDERS)
      expect(changed.includes(id), id).toBe(
        !!(streamInfo.games || streamInfo.broadCategories),
      );
  });

  it("keeps the title of the platform when the general one changes", () => {
    const own = { streamOverrides: { twitch: { title: "Só na Twitch" } } };
    const provider = accountProvider("twitch")!;
    expect(infoSignature(settings(own), provider)).toBe(
      infoSignature(settings({ ...own, streamTitle: "Outra" }), provider),
    );
  });
});
