import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { DeckStatus } from "./types";

const deck = (running: boolean): DeckStatus => ({
  running,
  port: 7394,
  address: running ? "192.168.0.12:7394" : null,
  error: null,
  devices: [],
});

const desktop = vi.hoisted(() => ({
  running: false,
  announce: undefined as ((event: { payload: unknown }) => void) | undefined,
  register: undefined as (() => void) | undefined,
  answer: undefined as (() => void) | undefined,
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: (_name: string, handler: (event: { payload: unknown }) => void) =>
    new Promise((done) => {
      desktop.register = () => {
        desktop.announce = handler;
        done(() => (desktop.announce = undefined));
      };
    }),
}));
vi.mock("@tauri-apps/api/core", () => ({
  invoke: () => {
    const status = deck(desktop.running);
    return new Promise((done) => (desktop.answer = () => done(status)));
  },
}));

const turn = () => new Promise((done) => setTimeout(done));

async function subscribe() {
  const { api } = await import("./api");
  const told: boolean[] = [];
  const stop = api.subscribeDeck({ status: (s) => told.push(s.running) });
  await vi.waitFor(() => expect(desktop.register).toBeDefined());
  return { told, stop };
}

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
  Object.assign(desktop, {
    running: false,
    announce: undefined,
    register: undefined,
    answer: undefined,
  });
});
afterEach(() => vi.unstubAllGlobals());

it("finds a deck that started before the page could hear it", async () => {
  const { told } = await subscribe();
  desktop.running = true;
  desktop.register!();
  await turn();
  desktop.answer!();
  await turn();
  expect(told).toEqual([true]);
});

it("keeps a change that arrives before an older answer", async () => {
  const { told } = await subscribe();
  desktop.register!();
  await turn();
  desktop.announce!({ payload: deck(true) });
  desktop.answer!();
  await turn();
  expect(told).toEqual([true]);
});

it("says nothing after the page left", async () => {
  const { told, stop } = await subscribe();
  desktop.register!();
  await turn();
  stop();
  desktop.answer!();
  await turn();
  expect(told).toEqual([]);
  expect(desktop.announce).toBeUndefined();
});
