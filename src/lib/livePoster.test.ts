import { beforeAll, describe, expect, it } from "vitest";
import type { I18n } from "./i18n";
import { loadI18n } from "./i18n/core";
import {
  bestFirst,
  factsIn,
  isExtra,
  liveFacts,
  posterOf,
  titleOf,
  usualFacts,
} from "./livePoster";
import type { Highlight, ReportAnalysis } from "./report";
import type { LiveSummary, SessionData } from "./types";

const at = (year: number, month: number, day: number) =>
  new Date(year, month - 1, day, 21, 30).getTime();
const NOW = at(2026, 12, 27);
const FRIDAY = at(2026, 12, 25);

const said = {} as Record<"pt" | "en" | "es", I18n>;
beforeAll(async () => {
  said.pt = await loadI18n("pt-BR");
  said.en = await loadI18n("en");
  said.es = await loadI18n("es");
});

const live = (overrides: Partial<LiveSummary> = {}) =>
  ({
    title: "Rumo ao Radiante",
    categories: [{ name: "VALORANT", sec: 7200 }],
    ...overrides,
  }) as LiveSummary;

describe("numbers of a live", () => {
  const facts = (overrides: object = {}, durationSec = 8040) =>
    liveFacts(
      { meta: { durationSec } } as SessionData,
      {
        viewers: { hasData: true, peak: 1332, avg: 800 },
        chat: { hasData: true, total: 5400 },
        byChannel: { followersGained: 81 },
        alerts: { subs: 12, bits: 0, raids: 1 },
        ...overrides,
      } as unknown as ReportAnalysis,
    );

  it("only offers what the live has", () => {
    expect(facts().map(({ id }) => id)).toEqual([
      "peak",
      "chat",
      "air",
      "followers",
      "avg",
      "subs",
      "raids",
    ]);
    expect(
      facts({
        viewers: { hasData: false, peak: 0, avg: 0 },
        chat: { hasData: false, total: 0 },
        byChannel: { followersGained: null },
        alerts: { subs: 0, bits: 0, raids: 0 },
      }).map(({ id }) => id),
    ).toEqual(["air"]);
  });

  it("does not post followers that left", () => {
    expect(factsIn({ followers: -4, air: 60 }).map(({ id }) => id)).toEqual([
      "air",
    ]);
  });

  it("starts with the audience or, when nobody counted it, with the chat", () => {
    expect(usualFacts(facts())).toEqual(["peak", "air", "followers"]);
    const uncounted = facts({ viewers: { hasData: false, peak: 0, avg: 0 } });
    expect(usualFacts(uncounted)).toEqual(["chat", "air", "followers"]);
  });

  it("keeps the ones people rarely post out of the way", () => {
    expect(facts().filter(({ id }) => isExtra(id))).toEqual([
      { id: "avg", count: 800 },
      { id: "subs", count: 12 },
      { id: "raids", count: 1 },
    ]);
  });
});

describe("title of the picture", () => {
  it("falls back to the game and then to the day of the week", () => {
    expect(titleOf(live(), FRIDAY, said.pt)).toBe("Rumo ao Radiante");
    expect(titleOf(live({ title: "  " }), FRIDAY, said.pt)).toBe("VALORANT");
    const plain = live({ title: undefined, categories: [] });
    expect(titleOf(plain, FRIDAY, said.pt)).toBe("Live de sexta-feira");
    expect(titleOf(null, FRIDAY, said.pt)).toBe("Live de sexta-feira");
    for (const lang of ["en", "es"] as const)
      expect(titleOf(null, FRIDAY, said[lang])).toMatch(/friday|viernes/i);
  });
});

describe("the picture", () => {
  const poster = (overrides: object = {}, lang: I18n = said.pt) =>
    posterOf(
      {
        startedAt: FRIDAY,
        platforms: [
          { id: "a", name: "Twitch", platformId: "twitch" },
          { id: "b", name: "Twitch 2", platformId: "twitch" },
          { id: "c", name: "Kick", platformId: "kick" },
        ],
        summary: live(),
        title: "Rumo ao Radiante",
        facts: factsIn({ peak: 1332, air: 8040, followers: 81 }),
        ...overrides,
      },
      lang,
      NOW,
    );

  it("says the day and the game, and the game only once", () => {
    expect(poster().when).toBe("25 de dezembro · VALORANT");
    expect(poster({ title: "VALORANT" }).when).toBe("25 de dezembro");
    expect(poster({ summary: null }).when).toBe("25 de dezembro");
  });

  it("shows each platform once", () => {
    expect(poster().platforms.map(({ name }) => name)).toEqual([
      "Twitch",
      "Kick",
    ]);
  });

  it("tells two servers of the streamer apart by their names", () => {
    const own = (name: string) => ({ id: name, name, platformId: "custom" });
    const platforms = [own("Church"), own("School"), own("Church")];
    expect(poster({ platforms }).platforms.map(({ name }) => name)).toEqual([
      "Church",
      "School",
    ]);
  });

  it("writes the numbers the way each language does", () => {
    const [peak, air, followers] = poster().facts;
    expect(peak).toEqual({ value: "1.332", label: "no pico" });
    expect(air!.value).toBe("2h14");
    expect(followers).toEqual({ value: "+81", label: "seguidores" });
    expect(poster({}, said.en).facts[0]!.value).toBe("1,332");
    const one = factsIn({ followers: 1 });
    expect(poster({ facts: one }).facts[0]!.label).toBe("seguidor");
  });

  it("only talks about a moment when it is asked for", () => {
    expect(poster().moment).toBeUndefined();
    expect(poster({ moment: "Clutch" }).moment?.text).toBe("Clutch");
  });
});

it("orders the moments the way the report picks them", () => {
  const moment = (kind: Highlight["kind"], score: number): Highlight => ({
    t: 0,
    reason: "",
    kind,
    score,
  });
  const [raid, small, large] = [
    moment("raid", 900),
    moment("chat", 2),
    moment("chat", 9),
  ];
  expect(bestFirst([raid, small, large])).toEqual([large, small, raid]);
});
