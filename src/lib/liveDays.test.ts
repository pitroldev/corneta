import { describe, expect, it } from "vitest";
import { makeFmt } from "./i18n/format";
import {
  daysAgo,
  daySearchWords,
  dayWords,
  lasted,
  longDay,
  shortDay,
} from "./liveDays";

const at = (year: number, month: number, day: number, hour = 22, minute = 2) =>
  new Date(year, month - 1, day, hour, minute).getTime();
const NOW = at(2026, 12, 27, 14, 0);

describe("days of the lives", () => {
  it("counts nights slept, not 24-hour blocks", () => {
    expect(daysAgo(at(2026, 12, 26, 23, 59), at(2026, 12, 27, 0, 1))).toBe(1);
    expect(daysAgo(at(2026, 12, 27, 0, 1), at(2026, 12, 27, 23, 59))).toBe(0);
    expect(daysAgo(at(2026, 1, 1), NOW)).toBe(360);
  });

  it("says today and yesterday, then the day", () => {
    expect(dayWords(at(2026, 12, 27, 9), NOW, "pt-BR")).toBe("hoje");
    expect(dayWords(at(2026, 12, 26), NOW, "pt-BR")).toBe("ontem");
    expect(dayWords(at(2026, 12, 26), NOW, "en")).toBe("yesterday");
    expect(dayWords(at(2026, 12, 26), NOW, "es")).toBe("ayer");
    expect(dayWords(at(2026, 12, 25), NOW, "pt-BR")).toBe("25 de dezembro");
    expect(dayWords(at(2026, 12, 25), NOW, "en")).toBe("December 25");
  });

  it("does not call a live from a wrong future clock today", () => {
    expect(dayWords(at(2026, 12, 30), NOW, "pt-BR")).toBe("30 de dezembro");
  });

  it("shows the year only when it is another one", () => {
    expect(shortDay(at(2026, 3, 5), NOW, "pt-BR")).toBe("05/03");
    expect(shortDay(at(2026, 3, 5), NOW, "en")).toBe("03/05");
    expect(shortDay(at(2025, 3, 5), NOW, "pt-BR")).toBe("05/03/25");
    expect(longDay(at(2025, 3, 5), NOW, "pt-BR")).toBe("5 de março de 2025");
  });

  it("counts the seconds of a live that fell at once", () => {
    const fmt = makeFmt("pt-BR");
    expect(lasted(0, fmt)).toBe("0s");
    expect(lasted(59.8, fmt)).toBe("59s");
    expect(lasted(60, fmt)).toBe("1min");
    expect(lasted(3_840, fmt)).toBe("1h04");
  });

  it("knows a day by its numbers and by its words in every language", () => {
    const words = daySearchWords(at(2026, 3, 5), NOW, "pt-BR").join(" ");
    for (const typed of [
      "05/03/26",
      "05/03/2026",
      "5/3/26",
      "5 de março",
      "March 5",
      "5 de marzo",
      "quinta-feira",
      "Thursday",
      "jueves",
    ])
      expect(words).toContain(typed);
    expect(daySearchWords(at(2026, 12, 26), NOW, "en").join(" ")).toContain(
      "ontem",
    );
  });
});
