import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi, afterEach } from "vitest";

afterEach(() => {
  vi.useRealTimers();
});
function overlay(name: string) {
  vi.useFakeTimers();
  type Row = { dataset: Record<string, string>; innerHTML: string };
  const rows: Row[] = [];
  let created = 0;
  const stage = {
    style: {},
    children: rows,
    get firstElementChild() {
      return rows[0];
    },
    get childElementCount() {
      return rows.length;
    },
    appendChild(node: Row) {
      rows.push(node);
    },
  };
  let socket: {
    onmessage: (ev: { data: string }) => void;
    onclose: () => void;
  };
  const source = readFileSync("src-tauri/assets/" + name + ".html", "utf8")
    .split("<script>")[1]
    .split("</script>")[0];
  runInNewContext(source, {
    document: {
      body: { dataset: {} },
      documentElement: { lang: "en" },
      getElementById: () => stage,
      createElement() {
        created++;
        return {
          style: { setProperty() {} },
          dataset: {},
          innerHTML: "",
          classList: { add() {}, remove() {} },
          remove(this: Row) {
            const i = rows.indexOf(this);
            if (i !== -1) rows.splice(i, 1);
          },
        };
      },
    },
    URLSearchParams,
    Date,
    location: { search: "?max=12&fade=60&sound=0" },
    setTimeout,
    clearTimeout,
    requestAnimationFrame: (fn: () => void) => setTimeout(fn, 16),
    cancelAnimationFrame: clearTimeout,
    window: { addEventListener() {} },
    WebSocket: class {
      onmessage = (_ev: { data: string }) => {};
      onclose = () => {};
      constructor() {
        socket = {
          onmessage: (event) => this.onmessage(event),
          onclose: () => this.onclose(),
        };
      }
    },
  });
  return {
    rows,
    created: () => created,
    send: (message: unknown) =>
      socket.onmessage({ data: JSON.stringify(message) }),
    disconnect: () => socket.onclose(),
  };
}

it("bounds scheduled expiry work and cancels it on moderation", () => {
  const chat = overlay("chat-overlay");
  const line = {
    author: "Test",
    platform: "twitch",
    source: "fixture",
    text: "hello",
  };
  for (let i = 0; i < 3000; i++) {
    chat.send({ ...line, id: String(i) });
    vi.advanceTimersByTime(20);
  }
  expect(chat.rows).toHaveLength(12);
  expect(vi.getTimerCount()).toBe(12);
  chat.send({
    event: "delete",
    data: { platform: "twitch", source: "fixture", scope: "all" },
  });
  expect(chat.rows).toHaveLength(0);
  expect(vi.getTimerCount()).toBe(0);
});
it("renders only the latest frame and clears stale rows on a gap", () => {
  const chat = overlay("chat-overlay");
  for (let i = 0; i < 200; i++)
    chat.send({ id: String(i), text: "hello", platform: "twitch" });
  vi.advanceTimersByTime(16);
  expect(chat.created()).toBe(12);
  expect(chat.rows[0].dataset.id).toBe("188");
  chat.disconnect();
  expect(chat.rows).toHaveLength(0);
});
it("serves contributions before the grouped follower backlog", () => {
  const alerts = overlay("overlay");
  for (let i = 0; i < 100; i++)
    alerts.send({ kind: "follow", platform: "twitch" });
  alerts.send({ kind: "tip", user: "Donor", amount: 1 });
  vi.advanceTimersByTime(6730);
  expect(alerts.rows[0].innerHTML).toContain("Donor");
  vi.advanceTimersByTime(6730);
  expect(alerts.rows[0].innerHTML).toContain("99 new followers");
  vi.advanceTimersByTime(6730);
  expect(alerts.rows).toHaveLength(0);
  expect(alerts.created()).toBe(3);
});
