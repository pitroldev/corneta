import { describe, expect, it, vi } from "vitest";
import { createReportTaskRunner } from "./reportTasks";
import { analyze, parseSession, withReportMarkers } from "./report";
import { loadI18n } from "./i18n/core";
import type { Locale } from "./i18n/locale";
import { selectedReportExport } from "./export/selected";
import { cachedHistoryCells, historyCsv } from "./export/csv";
import type { SessionSummary } from "./types";

const exporters = vi.hoisted(() => ({
  html: vi.fn((_data: unknown, _analysis: unknown) => "html"),
  csv: vi.fn((_data: unknown, _analysis: unknown) => "csv"),
  json: vi.fn((_data: unknown, _analysis: unknown) => "json"),
}));
vi.mock("./export/html", () => ({ reportHtml: exporters.html }));
vi.mock("./export/csv", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./export/csv")>()),
  seriesCsv: exporters.csv,
}));
vi.mock("./export/json", () => ({ reportJson: exporters.json }));
const raw = [
  {
    kind: "meta",
    id: "1786151052661",
    startedAt: 1000,
    mode: "per-platform",
    platforms: [],
  },
  { kind: "sample", t: 1000, cpu: 10, targets: [] },
  { kind: "sample", t: 3000, cpu: 30, targets: [] },
  { kind: "end", endedAt: 5000 },
]
  .map((line) => JSON.stringify(line))
  .join("\n");

describe("report tasks", () => {
  it.each(["constructor", "toString", "__proto__", "es"])(
    "rejects unsupported report locale %s before loading messages",
    async (locale) => {
      const run = createReportTaskRunner();
      await expect(
        run({ kind: "summary", raw, locale: locale as Locale }),
      ).rejects.toThrow("Unsupported report locale");
    },
  );

  it("exports the retained session with the latest edits and rebuilds anonymous analysis", async () => {
    const run = createReportTaskRunner();
    const task = {
      kind: "export",
      format: "json",
      locale: "en",
      anonymous: false,
      changes: {
        markers: [{ t: 2200, label: "updated" }],
        offsetMs: 220,
        recordingsDeleted: true,
      },
    } as const;
    const changes = { ...task.changes, markers: [...task.changes.markers] };
    await expect(run({ ...task, changes })).rejects.toThrow(
      "report_not_loaded",
    );
    const detail = await run({ kind: "analyze", locale: "en", raw });
    if (!detail) throw new Error("Missing session");
    const result = await run({ ...task, changes });
    expect(new TextDecoder().decode(result.content)).toBe("json");
    expect(exporters.json.mock.lastCall?.[0]).toMatchObject({
      offsetMs: 220,
      markers: changes.markers,
      recordings: [],
    });
    expect(detail.data.markers).toHaveLength(0);
    const previous = exporters.json.mock.lastCall?.[1];
    await run({ ...task, changes, anonymous: true });
    expect(exporters.json.mock.lastCall?.[1]).not.toBe(previous);
  });
  it("returns only the history spreadsheet row, preferring the session's own metadata", async () => {
    const cells = await createReportTaskRunner()({
      kind: "historyRow",
      raw: new TextEncoder().encode(raw).buffer,
      locale: "pt-BR",
      meta: {
        id: "1786151052661",
        startedAt: 1000,
        durationSec: 3600,
        mode: "hybrid",
        platforms: [],
      },
    });
    expect(cells).toHaveLength(15);
    // The recorded session lasted 4 s and was per-platform, unlike the stale listing entry.
    expect(cells?.[2]).toBe(0);
    expect(cells?.[4]).toBe("per-platform");
  });

  it("reports an unreadable session as a missing history row", async () => {
    await expect(
      createReportTaskRunner()({
        kind: "historyRow",
        raw: "not a session",
        locale: "pt-BR",
        meta: {
          id: "x",
          startedAt: 0,
          durationSec: 0,
          mode: "per-platform",
          platforms: [],
        },
      }),
    ).resolves.toBeNull();
  });

  it.each(["en", "pt-BR"] as const)(
    "reuses completed numeric totals without freezing the export locale in %s",
    async (locale) => {
      const run = createReportTaskRunner();
      const meta = {
        id: "1000",
        startedAt: 1000,
        durationSec: 29,
        sourceRevision: "222:333",
        mode: "hybrid" as const,
        platforms: [{ id: "t1", platformId: "twitch", name: '=test, "a";' }],
      };
      const channel = { platform: "twitch", source: "fixture" };
      const input = [
        { kind: "meta", ...meta },
        { kind: "sample", t: 2000, chat: 2, targets: [] },
        { kind: "sample", t: 3000, chat: 3, targets: [] },
        {
          kind: "viewers",
          t: 2000,
          total: 8,
          items: [{ ...channel, viewers: 8 }],
        },
        {
          kind: "viewers",
          t: 3000,
          total: 12,
          items: [{ ...channel, viewers: 12 }],
        },
        { kind: "followers", t: 2000, items: [{ ...channel, total: 5 }] },
        { kind: "followers", t: 3000, items: [{ ...channel, total: 4 }] },
        ...["sub", "bits", "raid"].map((alertKind, i) => ({
          kind: "alert",
          ...channel,
          alertKind,
          t: 4000 + i,
          user: "private-user",
          amount: [1, 20.75, 7][i],
        })),
        { kind: "end", endedAt: 30_600 },
      ]
        .map((v) => JSON.stringify(v))
        .join("\n");
      const result = await run({
        kind: "summary",
        raw: input,
        locale: locale === "en" ? "pt-BR" : "en",
      });
      const persisted = JSON.stringify(result!.summary);
      expect(persisted).not.toContain("private-user");
      expect(persisted).not.toContain("fixture");
      const summary = JSON.parse(persisted) as SessionSummary;
      const i18n = await loadI18n(locale);
      const cached = cachedHistoryCells(meta, summary, i18n.t);
      const original = await run({
        kind: "historyRow",
        raw: input,
        meta,
        locale,
      });
      expect(cached?.slice(2, 14)).toEqual([
        1,
        meta.platforms[0].name,
        "hybrid",
        12,
        10,
        -1,
        5,
        1,
        21,
        1,
        7,
        0,
      ]);
      expect(historyCsv([cached!], i18n)).toEqual(
        historyCsv([original!], i18n),
      );
      expect(
        cachedHistoryCells(
          { ...meta, sourceRevision: undefined },
          summary,
          i18n.t,
        ),
      ).toBeNull();
      expect(
        cachedHistoryCells(meta, { ...summary, history: undefined }, i18n.t),
      ).toBeNull();
      expect(
        cachedHistoryCells(meta, { ...summary, chatTotal: NaN }, i18n.t),
      ).toBeNull();
      expect(
        cachedHistoryCells(
          meta,
          {
            ...summary,
            history: {
              ...summary.history!,
              verdict: "constructor",
            } as unknown as SessionSummary["history"],
          },
          i18n.t,
        ),
      ).toBeNull();
    },
  );

  it("uses the same analysis for the detail and its summary, including binary input", async () => {
    const run = createReportTaskRunner();
    const detail = await run({
      kind: "analyze",
      raw: new TextEncoder().encode(raw).buffer,
      locale: "pt-BR",
    });
    expect(detail).not.toBeNull();
    if (!detail || !("data" in detail)) throw new Error("Missing detail");
    const summary = await run({ kind: "summary", raw, locale: "pt-BR" });
    expect(summary).toEqual({ summary: detail.summary, complete: true });
  });

  it("does not persist summaries for sessions without a real end record", async () => {
    const result = await createReportTaskRunner()({
      kind: "summary",
      raw: raw.split("\n").slice(0, -1).join("\n"),
      locale: "pt-BR",
    });
    expect(result).toMatchObject({ complete: false });
    expect(result?.summary.history).toBeUndefined();
  });

  it("updates markers without recomputing resource diagnosis", async () => {
    const { t } = await loadI18n("pt-BR");
    const data = parseSession(raw, t)!;
    const analysis = analyze(data, t);
    const markers = [{ t: 2000, label: "Momento" }];
    const updated = withReportMarkers(analysis, markers, t);
    expect(updated.events).toEqual(analyze({ ...data, markers }, t).events);
    expect(updated.windows).toBe(analysis.windows);
    expect(updated.byChannel).toBe(analysis.byChannel);
  });

  it.each(["html", "csv", "json"] as const)(
    "executes only the requested %s exporter",
    async (format) => {
      Object.values(exporters).forEach((mock) => mock.mockClear());
      const i18n = await loadI18n("en");
      const data = parseSession(raw, i18n.t)!;
      const analysis = analyze(data, i18n.t);
      await selectedReportExport(data, analysis, i18n, format, false);
      for (const [key, mock] of Object.entries(exporters))
        expect(mock).toHaveBeenCalledTimes(key === format ? 1 : 0);
      expect(exporters[format].mock.calls[0]?.[1]).toBe(analysis);
    },
  );

  it("ranks the entire moderated chat and retains only aggregate reactions in anonymous exports", async () => {
    const run = createReportTaskRunner();
    const session = [
      { kind: "meta", id: "1", startedAt: 1000, platforms: [] },
      ...Array.from({ length: 100 }, (_, i) => ({
        kind: "sample",
        t: 1000 + i * 2000,
        chat: i >= 30 && i < 35 ? 5 : 0,
        targets: [],
      })),
      { kind: "end", endedAt: 201000 },
    ]
      .map((x) => JSON.stringify(x))
      .join("\n");
    const detail = await run({ kind: "analyze", raw: session, locale: "en" });
    expect(detail?.analysis.highlights).toMatchObject([
      { t: 69000, kind: "chat" },
    ]);
    const page = await run({
      kind: "chat",
      epoch: 1000,
      raw: [
        ...Array.from({ length: 1200 }, (_, i) => ({
          t: 1000 + i * 100,
          a: "viewer" + i,
          m: "67",
        })),
        ...Array.from({ length: 5 }, (_, i) => ({
          t: 150000 + i * 100,
          a: "private" + i,
          m: "wow private",
          i: String(i),
        })),
        { t: 180000, del: "4" },
      ]
        .map((x) => JSON.stringify(x))
        .join("\n"),
    });
    expect(page.messages.length).toBeLessThanOrEqual(700);
    expect(page.messages.some((message) => message.t >= 150000)).toBe(false);
    expect(page.highlights).toMatchObject([
      { t: 150300, kind: "chat", reason: "4 people reacted in 10 s" },
    ]);
    await run({
      kind: "export",
      format: "json",
      locale: "en",
      anonymous: true,
      changes: {
        markers: [],
        offsetMs: 0,
        recordingsDeleted: false,
      },
    });
    expect(exporters.json.mock.lastCall?.[1]).toMatchObject({
      highlights: page.highlights,
    });
    expect(JSON.stringify(exporters.json.mock.lastCall)).not.toContain(
      "private",
    );
    await run({ kind: "analyze", raw: session, locale: "en" });
    const quiet = await run({
      kind: "chat",
      epoch: 1000,
      raw: JSON.stringify({ t: 60000, a: "viewer", m: "hello" }),
    });
    expect(quiet.highlights).toEqual([]);
  });

  it("keeps chat pages bounded and applies deletions from outside the visible interval", async () => {
    const run = createReportTaskRunner();
    const lines = Array.from({ length: 10000 }, (_, t) =>
      JSON.stringify({ t, m: `message-${t}`, i: String(t), p: "twitch" }),
    );
    lines.push(JSON.stringify({ t: 20000, del: "5000" }));
    const page = await run({
      kind: "chat",
      raw: lines.join("\n"),
      epoch: 5100,
    });
    if (!page || !("messages" in page)) throw new Error("Missing chat page");
    expect(page.messages.length).toBeLessThanOrEqual(700);
    expect(page.messages.find((message) => message.i === "5000")?.deleted).toBe(
      true,
    );
    const previous = await run({ kind: "chatPage", epoch: 0 });
    expect(previous).toMatchObject({ start: 0, total: 10000 });
    await run({ kind: "clearChat" });
    expect(await run({ kind: "chatPage", epoch: 5100 })).toMatchObject({
      total: 0,
      messages: [],
    });
  });
});
