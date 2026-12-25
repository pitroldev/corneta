import { describe, expect, it } from "vitest";
import {
  addTag,
  afterSending,
  changeOwn,
  normalizeTag,
  ownFor,
  suggestTags,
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
