import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { defaultConfig } from "./factory";
import { useStore } from "./store";
import type { AppConfig, RehearsalReport } from "./types";
import { dropOldRehearsal } from "./useFreshRehearsal";

vi.mock("./api", () => ({ api: {}, IS_TAURI: true, START_CANCELLED: "" }));
vi.mock("./telemetry", () => ({ addStep: vi.fn(), capture: vi.fn() }));

const report: RehearsalReport = {
  id: "rehearsal",
  phase: "done",
  obs: "started",
  signalArrived: true,
  hasAudio: true,
  secondsLeft: 0,
  targets: [],
  cancelled: false,
};
const edit = (patch: Partial<AppConfig>) =>
  useStore.setState(({ config }) => ({ config: { ...config!, ...patch } }));
const result = () => useStore.getState().rehearsal;

let stop = () => {};
beforeEach(() => {
  useStore.setState({ config: defaultConfig(), loaded: true });
  stop = dropOldRehearsal();
});
afterEach(() => stop());

it("drops a result as soon as something it tried changes, and only then", () => {
  useStore.setState({ rehearsal: report });
  const { settings, ingest } = useStore.getState().config!;
  edit({ settings: { ...settings, streamTitle: "Another title" } });
  expect(result()).toBe(report);
  edit({ ingest: { ...ingest, port: 1940 } });
  expect(result()).toBeNull();
});

it("leaves a rehearsal that is still running for its end to judge", () => {
  useStore.setState({ rehearsing: true, rehearsal: report });
  edit({ mode: "passthrough" });
  expect(result()).toBe(report);
  useStore.setState({ rehearsing: false });
});
