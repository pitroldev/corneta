import { afterEach, expect, it, vi } from "vitest";
import type { EngineSnapshot } from "./types";
import { matchesSetting } from "./settingsSearch";

const start: EngineSnapshot = {
  state: "live",
  startedAt: 10,
  targets: {},
  silentAudio: true,
};
vi.mock("./store", () => ({
  useStore: {
    getState: () => ({ snapshot: start }),
    subscribe: () => () => {},
  },
}));
const cleanup = new Set<() => void>();
afterEach(() => {
  for (const f of cleanup) f();
  cleanup.clear();
});
async function session(popout: boolean) {
  vi.resetModules();
  const m = await import("./liveAttention");
  cleanup.add(m.bindAttention(popout));
  return m;
}

it("retains a dismissed incident only while the same condition and operation persist", async () => {
  const { collectIssues } = await import("./liveAttention");
  const incident = collectIssues(start, [], 123)[0];
  const dismissed = { ...incident, dismissed: true };
  expect(collectIssues(start, [dismissed], 456)).toEqual([dismissed]);
  const ended = collectIssues(
    { ...start, silentAudio: false },
    [dismissed],
    500,
  );
  expect(ended).toEqual([]);
  expect(collectIssues(start, ended, 600)[0].key).not.toBe(incident.key);
  expect(collectIssues(start, ended, 600)[0]).toMatchObject({
    since: 600,
    dismissed: false,
  });
  expect(
    collectIssues({ ...start, startedAt: 700 }, [dismissed], 701)[0].dismissed,
  ).toBe(false);
  expect(
    collectIssues({ ...start, state: "stopped" }, [incident], 900),
  ).toEqual([]);
});
it("shares seen and thanked separately, restores pending status and synchronizes incident dismissal", async () => {
  const main = await session(false);
  const chat = await session(true);
  const remote = chat.useAttention.getState;
  await vi.waitFor(() => expect(remote().issues.length).toBe(1));
  chat.attention({ type: "dismiss", key: remote().issues[0].key });
  chat.attention({ type: "seen", ids: ["first"] });
  chat.attention({ type: "thanks", id: "second", value: true });
  await vi.waitFor(() => expect(remote().thanked.has("second")).toBe(true));
  expect(main.useAttention.getState().issues[0].dismissed).toBe(true);
  expect(remote().seen).toEqual(new Set(["first", "second"]));
  expect(remote().thanked.has("first")).toBe(false);
  main.attention({ type: "thanks", id: "second", value: false });
  await vi.waitFor(() => expect(remote().thanked.size).toBe(0));
  expect(remote().seen.has("second")).toBe(true);
});
it("matches localized settings by words, actions, aliases and accents", () => {
  expect(matchesSetting("gravacao", "Gravar a live", "gravação pasta")).toBe(
    true,
  );
  expect(matchesSetting("MOMENTO marcar", "Marcar momento")).toBe(true);
  expect(matchesSetting("logs", "Logs")).toBe(true);
  expect(matchesSetting("light", "Light theme")).toBe(true);
  expect(matchesSetting("alerts", "Logs")).toBe(false);
});
