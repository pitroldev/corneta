import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  getCachedSummary,
  setCachedSummary,
  dropCachedSummary,
  reconcileSummaryCache,
  flushSummaryCache,
} from "./summaryCache";
import type { SessionMeta, SessionSummary } from "./types";

beforeEach(() => {
  const store = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    key: () => null,
    get length() {
      return store.size;
    },
  } as Storage;
});

const fake = { id: "s1" } as unknown as SessionSummary;

describe("summaryCache", () => {
  it("reads storage once, batches writes and retains at most 50 summaries", () => {
    const reads = vi.spyOn(localStorage, "getItem");
    const writes = vi.spyOn(localStorage, "setItem");
    for (let i = 0; i < 1000; i++) {
      setCachedSummary(`s${i}`, fake);
      getCachedSummary(`s${i}`);
    }
    expect(reads).toHaveBeenCalledTimes(1);
    expect(writes).not.toHaveBeenCalled();
    flushSummaryCache();
    expect(writes).toHaveBeenCalledTimes(1);
    const stored = JSON.parse(
      localStorage.getItem("corneta.session-summaries")!,
    );
    expect(Object.keys(stored.entries)).toHaveLength(50);
    expect(getCachedSummary("s0")).toBeNull();
    expect(getCachedSummary("s999")).toEqual(fake);
  });

  it("remembers every listed session, also when kept ones pass 50", () => {
    const sessions = Array.from(
      { length: 60 },
      (_, i) => ({ id: `s${i}` }) as SessionMeta,
    );
    reconcileSummaryCache(sessions);
    for (const { id } of sessions) setCachedSummary(id, fake);
    expect(getCachedSummary("s0")).toEqual(fake);
    reconcileSummaryCache(sessions.slice(20));
    expect(getCachedSummary("s0")).toBeNull();
    setCachedSummary("new", fake);
    expect(getCachedSummary("s20")).toEqual(fake);
  });

  it("invalidates replaced files and removes orphaned entries", () => {
    const session = { id: "s1", sourceRevision: "1024:123" } as SessionMeta;
    reconcileSummaryCache([session]);
    setCachedSummary("s1", fake);
    setCachedSummary("orphan", fake);
    reconcileSummaryCache([session]);
    expect(getCachedSummary("s1")).toEqual(fake);
    expect(getCachedSummary("orphan")).toBeNull();
    reconcileSummaryCache([{ ...session, sourceRevision: "2048:124" }]);
    expect(getCachedSummary("s1")).toBeNull();
  });

  it("round-trips cached values and returns null for missing entries", () => {
    expect(getCachedSummary("s1")).toBeNull();
    setCachedSummary("s1", fake);
    expect(getCachedSummary("s1")).toEqual(fake);
    expect(getCachedSummary("outro")).toBeNull();
  });

  it("drops entries and ignores missing keys", () => {
    setCachedSummary("s1", fake);
    dropCachedSummary("s1");
    expect(getCachedSummary("s1")).toBeNull();
    expect(() => dropCachedSummary("inexistente")).not.toThrow();
  });

  it("returns null without throwing for malformed stored JSON", () => {
    localStorage.setItem("corneta.session-summaries", "{lixo");
    expect(getCachedSummary("s1")).toBeNull();
  });

  it("discards summaries produced by an older heuristic", () => {
    localStorage.setItem(
      "corneta.session-summaries",
      JSON.stringify({ version: 2, summaries: { s1: fake } }),
    );
    expect(getCachedSummary("s1")).toBeNull();
  });

  it.each([5, 6])(
    "rebuilds version %i summaries missing history metrics even when the revision matches",
    (version) => {
      const session = { id: "s1", sourceRevision: "1024:123" } as SessionMeta;
      localStorage.setItem(
        "corneta.session-summaries",
        JSON.stringify({
          version,
          entries: { s1: { summary: fake, revision: session.sourceRevision } },
        }),
      );
      reconcileSummaryCache([session]);
      expect(getCachedSummary("s1")).toBeNull();
      setCachedSummary("s1", fake);
      flushSummaryCache();
      expect(
        JSON.parse(localStorage.getItem("corneta.session-summaries")!),
      ).toMatchObject({
        version: 7,
        entries: { s1: { summary: fake, revision: session.sourceRevision } },
      });
    },
  );
});
