import { describe, expect, it } from "vitest";
import { buildI18n } from "./i18n/core";
import { pt } from "./i18n/pt";
import type { Highlight } from "./report";
import { reportMoments, topMoments } from "./reportMoments";

const i18n = buildI18n("pt-BR", pt);
const MIN = 60_000;

const highlight = (
  minute: number,
  kind: Highlight["kind"],
  score: number,
  reason = `${kind} ${minute}`,
): Highlight => ({ t: minute * MIN, kind, score, reason });

const all = (
  highlights: Highlight[],
  markers: { t: number; label: string }[] = [],
  peak: { t: number; viewers: number } | null = null,
) => reportMoments({ highlights, markers, peak }, i18n);

const texts = (moments: { text: string }[]) => moments.map(({ text }) => text);

describe("moments of a live", () => {
  it("joins the highlights, what the streamer marked and the peak, in order", () => {
    const moments = all(
      [highlight(26, "raid", 1066, "Raid de tai_games (+66)")],
      [{ t: 38 * MIN, label: "clutch com a espada" }],
      { t: 32 * MIN, viewers: 1623 },
    );
    expect(texts(moments)).toEqual([
      "Raid de tai_games (+66)",
      "O pico: 1.623",
      "clutch com a espada",
    ]);
    expect(moments.map(({ kind }) => kind)).toEqual(["raid", "peak", "marker"]);
  });

  it("has no peak to tell when nobody was counted", () => {
    expect(all([], [], { t: MIN, viewers: 0 })).toEqual([]);
    expect(all([], [], null)).toEqual([]);
  });

  it("keeps two marks made at the same instant apart", () => {
    const twice = all(
      [],
      [
        { t: MIN, label: "a" },
        { t: MIN, label: "b" },
      ],
    );
    expect(new Set(twice.map(({ id }) => id)).size).toBe(2);
  });
});

describe("the moments shown first", () => {
  it("takes the strongest of each kind before a second one of any", () => {
    const top = topMoments(
      all(
        [
          highlight(4, "viewers", 216),
          highlight(10, "viewers", 188),
          highlight(18, "chat", 14),
          highlight(22, "chat", 9),
          highlight(26, "raid", 1066),
          highlight(29, "raid", 1012),
          highlight(42, "chat", 12),
        ],
        [],
        { t: 32 * MIN, viewers: 623 },
      ),
    );
    expect(texts(top)).toEqual([
      "viewers 4",
      "chat 18",
      "raid 26",
      "O pico: 623",
    ]);
  });

  it("puts what the streamer marked ahead of what was only detected", () => {
    const top = topMoments(
      all(
        [
          highlight(4, "viewers", 216),
          highlight(10, "alert", 505),
          highlight(18, "chat", 14),
          highlight(26, "raid", 1066),
        ],
        [{ t: 38 * MIN, label: "clutch" }],
        { t: 32 * MIN, viewers: 623 },
      ),
    );
    expect(texts(top)).toEqual(["chat 18", "raid 26", "O pico: 623", "clutch"]);
  });

  it("does not spend two places on the same point of the chart", () => {
    const jump = highlight(32, "viewers", 216, "+66 assistindo de uma vez");
    const top = topMoments(
      all(
        [
          jump,
          highlight(4, "viewers", 180),
          highlight(12, "chat", 9),
          highlight(20, "chat", 8),
          highlight(40, "chat", 7),
        ],
        [],
        { t: 32 * MIN + 5_000, viewers: 623 },
      ),
    );
    expect(texts(top)).not.toContain(jump.reason);
    expect(top).toHaveLength(4);
  });

  it("fills the list with neighbours when there is nothing farther away", () => {
    const top = topMoments(
      all([0, 0.2, 0.4, 0.6, 0.8, 1].map((at) => highlight(at, "chat", at))),
    );
    expect(top).toHaveLength(4);
    expect([...top].sort((a, b) => a.t - b.t)).toEqual(top);
  });

  it("shows a fifth one instead of a button for it", () => {
    const five = all([1, 9, 17, 25, 33].map((at) => highlight(at, "chat", at)));
    expect(topMoments(five)).toEqual(five);
  });
});
