import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeckClient } from "./client";
import type { DeckCipher } from "./crypto";

class Socket {
  static OPEN = 1;
  static opened: Socket[] = [];
  readyState = 1;
  close = vi.fn();
  send = vi.fn();
  onopen?: () => void;
  onmessage?: (e: { data: string }) => void;
  constructor() {
    Socket.opened.push(this);
  }
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", Socket);
  Socket.opened = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function connected() {
  const client = new DeckClient("ws://device.test/deck/ws", vi.fn(), vi.fn());
  client.connect();
  const socket = Socket.opened[0];
  socket.onopen?.();
  const cipher = {
    seal: (s: string) => "sealed-" + s,
    open: (s: string) => s.slice(7),
  };
  client.setCipher(cipher as unknown as DeckCipher);
  return { client, socket };
}

describe("Deck connection liveness", () => {
  it("replaces an open socket after an unanswered encrypted ping", () => {
    const { client, socket } = connected();
    client.reconnectNow();
    expect(socket.send).toHaveBeenCalledWith('sealed-{"type":"ping"}');
    vi.advanceTimersByTime(1999);
    expect(Socket.opened).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(socket.close).toHaveBeenCalledOnce();
    expect(Socket.opened).toHaveLength(2);
    client.stop();
  });
  it("accepts a pong as proof of life and cancels outstanding timers at shutdown", () => {
    const { client, socket } = connected();
    client.reconnectNow();
    socket.onmessage?.({ data: 'sealed-{"type":"pong"}' });
    vi.advanceTimersByTime(2500);
    expect(socket.close).not.toHaveBeenCalled();
    client.stop();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("expires quick actions independently of stream startup", async () => {
    const { client } = connected();
    const quick = expect(client.command("mark")).rejects.toThrow();
    const failed = vi.fn();
    const start = client.command("start").catch(failed);
    vi.advanceTimersByTime(9000);
    await quick;
    expect(failed).not.toHaveBeenCalled();
    client.stop();
    await start;
    expect(failed).toHaveBeenCalledOnce();
  });
});
