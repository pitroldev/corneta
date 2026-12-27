import { describe, expect, it } from "vitest";
import { LOCALES, translator } from "../../lib/i18n";
import { chatScript } from "../../lib/live-copy";
import { CHAT_IDS, Crowd, MESSAGE_LIMIT } from "./crowd";
import { dice } from "./math";

describe.each(LOCALES)("pretend chat in %s", (locale) => {
  const script = chatScript(translator(locale));

  it("only has people from the chats the app can read", () => {
    for (const id of CHAT_IDS)
      expect(
        script.people.filter((person) => person.platform === id),
      ).not.toEqual([]);
    expect(
      script.people.every(({ platform }) => CHAT_IDS.includes(platform)),
    ).toBe(true);
  });

  it("alternates platforms and people", () => {
    const crowd = new Crowd(script, dice(3));
    const lines = Array.from({ length: 60 }, () => crowd.next());
    for (let i = 1; i < lines.length; i++) {
      expect(lines[i].platform).not.toBe(lines[i - 1].platform);
      expect(
        lines.slice(Math.max(0, i - 4), i).map(({ name }) => name),
      ).not.toContain(lines[i].name);
    }
    expect(new Set(lines.map(({ id }) => id)).size).toBe(lines.length);
  });

  it("goes through every message before repeating one", () => {
    const crowd = new Crowd(script, dice(8));
    const texts = script.idle.map(() => crowd.next().text);
    expect([...texts].sort()).toEqual([...script.idle].sort());
  });

  it("keeps what the visitor writes short and refuses blanks", () => {
    const crowd = new Crowd(script);
    expect(crowd.mine("   ")).toBeNull();
    expect(crowd.mine(` a${"b".repeat(90)}`)?.text).toHaveLength(MESSAGE_LIMIT);
    expect(crowd.mine("  oi   chat ")).toMatchObject({
      text: "oi chat",
      mine: true,
    });
  });
});
