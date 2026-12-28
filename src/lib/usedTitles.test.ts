import { describe, expect, it } from "vitest";
import type { LiveSummary } from "./types";
import {
  listRoom,
  titlesToOffer,
  usedTitles,
  whenUsed,
  type UsedTitle,
} from "./usedTitles";

const HOUR = 3_600_000;
/** Lives are named after the hour they began. */
const live = (
  hour: number,
  title: string | undefined,
  {
    game,
    peak,
    airSec = 3_600,
  }: { game?: string; peak?: number; airSec?: number } = {},
): LiveSummary => ({
  id: String(hour),
  startedAt: hour * HOUR,
  endedAt: hour * HOUR + airSec * 1000,
  airSec,
  mode: "per-platform",
  platforms: [{ id: "a", name: "Twitch", platformId: "twitch" }],
  title,
  ...(game && { categories: [{ name: game, sec: airSec }] }),
  ...(peak !== undefined && {
    viewers: {
      peak,
      peakAt: hour * HOUR,
      avg: peak / 2,
      peakByPlatform: {},
      avgByPlatform: {},
      curve: [peak],
    },
  }),
  chat: 0,
  bits: 0,
  raidViewers: 0,
  recorded: false,
});
const titles = (used: readonly UsedTitle[]) => used.map(({ title }) => title);

describe("the titles that were live", () => {
  it("come once each, newest first, as their last use left them", () => {
    const used = usedTitles(
      [
        live(1, "Rumo ao Radiante", { game: "CS2", peak: 900 }),
        live(9, "Sexta de ranqueada", { game: "VALORANT", peak: 400 }),
        live(5, "RUMO  ao radiánte ", { game: "VALORANT", peak: 1332 }),
        live(3, "rumo ao Radiante", { game: "VALORANT", peak: 2000 }),
      ],
      {},
    );
    expect(used).toEqual([
      expect.objectContaining({
        title: "Sexta de ranqueada",
        game: "VALORANT",
        at: 9 * HOUR,
        peak: 400,
      }),
      expect.objectContaining({
        title: "RUMO  ao radiánte",
        game: "VALORANT",
        at: 5 * HOUR,
        peak: 1332,
      }),
    ]);
  });

  it("leave out the lives without one and the ones that were only a test", () => {
    const used = usedTitles(
      [
        live(4, undefined, { peak: 10 }),
        live(3, "   "),
        live(2, "Testando o microfone", { airSec: 20 }),
        live(1, "Café com chat"),
      ],
      {},
    );
    expect(titles(used)).toEqual(["Café com chat"]);
    expect(used[0]).toMatchObject({ game: undefined, peak: undefined });
  });

  it("stay away once removed, however they are written, until they are used again", () => {
    const [{ key }] = usedTitles([live(2, "Café com chat")], {});
    const lives = [live(1, "CAFE com chat"), live(2, "Café com chat")];
    const removed = { [key]: 2 * HOUR + 10 };
    expect(usedTitles(lives, removed)).toEqual([]);
    expect(
      titles(usedTitles([live(3, "cafe com chat"), ...lives], removed)),
    ).toEqual(["cafe com chat"]);
  });
});

describe("the titles offered", () => {
  const used = usedTitles(
    [
      live(4, "Rumo ao Radiante — só na 12 hoje", { game: "VALORANT" }),
      live(3, "Sobrevivência hardcore", { game: "Minecraft" }),
      live(2, "Só conversa", { game: "Just Chatting" }),
      live(1, "Sem jogo nenhum"),
    ],
    {},
  );
  const none = { title: "", game: "" };
  const offered = (typed: string, fields = none) =>
    titles(titlesToOffer(used, fields, typed));

  it("have every word typed, in the title or in the game, whatever the accents", () => {
    expect(offered("")).toHaveLength(4);
    expect(offered("SO")).toEqual([
      "Rumo ao Radiante — só na 12 hoje",
      "Sobrevivência hardcore",
      "Só conversa",
    ]);
    expect(offered("hardcore sobrevivencia")).toEqual([
      "Sobrevivência hardcore",
    ]);
    expect(offered("  minecraft ")).toEqual(["Sobrevivência hardcore"]);
    expect(offered("radiante minecraft")).toEqual([]);
  });

  it("leave out the one that the fields already have, and only that one", () => {
    expect(
      offered("", { title: " Só conversa ", game: "Just Chatting" }),
    ).not.toContain("Só conversa");
    expect(offered("", { title: "Só conversa", game: "Minecraft" })).toContain(
      "Só conversa",
    );
    // It has no game to bring, so choosing it would do nothing.
    expect(
      offered("", { title: "Sem jogo nenhum", game: "Minecraft" }),
    ).not.toContain("Sem jogo nenhum");
  });
});

describe("the titles of a whole year", () => {
  const used = usedTitles(
    Array.from({ length: 300 }, (_, i) => live(i, `Dia ${i}`)),
    {},
  );

  it("are not all listed at once, and typing finds the others", () => {
    const fields = { title: "", game: "" };
    const listed = titles(titlesToOffer(used, fields, ""));
    expect(listed).toHaveLength(50);
    expect(listed[0]).toBe("Dia 299");
    expect(titles(titlesToOffer(used, fields, "dia 17"))).toContain("Dia 17");
  });
});

describe("when a title was used", () => {
  const now = new Date(2026, 11, 27, 15).getTime();
  const at = (day: number, month = 11, year = 2026) =>
    new Date(year, month, day, 21).getTime();

  it("is as short as a person would say it", () => {
    expect(whenUsed(at(27), now, "pt-BR")).toBe("hoje");
    expect(whenUsed(at(26), now, "pt-BR")).toBe("ontem");
    expect(whenUsed(at(25), now, "pt-BR")).toBe("sexta");
    expect(whenUsed(at(26), now, "en")).toBe("yesterday");
    expect(whenUsed(at(21), now, "en")).toBe("Monday");
    expect(whenUsed(at(21), now, "es")).toBe("lunes");
  });

  it("is the day once its name could be the one of this week", () => {
    expect(whenUsed(at(20), now, "pt-BR")).toBe("20 de dezembro");
    expect(whenUsed(at(3, 0, 2025), now, "pt-BR")).toBe("3 de janeiro de 2025");
  });
});

describe("the room for the list", () => {
  it("is under the field while it fits there, up to what must stay in sight", () => {
    expect(
      listRoom({ top: 200, bottom: 244 }, { top: 40, bottom: 700 }),
    ).toEqual({ above: false, height: 440 });
  });

  it("is over it when there is more of it there", () => {
    expect(
      listRoom({ top: 400, bottom: 444 }, { top: 40, bottom: 520 }),
    ).toEqual({ above: true, height: 344 });
    expect(
      listRoom({ top: 90, bottom: 134 }, { top: 40, bottom: 260 }),
    ).toEqual({
      above: false,
      height: 110,
    });
  });

  it("is never less than nothing", () => {
    expect(
      listRoom({ top: 50, bottom: 94 }, { top: 40, bottom: 100 }).height,
    ).toBe(0);
  });
});
