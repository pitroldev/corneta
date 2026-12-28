import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";
import { createStillVideo } from "./stillVideo";

/** A video that says it got there at once, and only has the picture some time later. */
class Reel extends EventTarget {
  muted = false;
  preload = "";
  crossOrigin = "";
  playsInline = false;
  duration = 100;
  /** What a copy taken now would have in it. */
  picture = Number.NaN;
  /** How late each picture comes, the first one of the file included. */
  late: number[] = [];
  /** A window that nobody sees tells nothing. */
  seen = true;
  breaks = false;
  private at = 0;
  private asked = new Map<number, VideoFrameRequestCallback>();
  private requests = 0;

  set src(_: string) {
    this.arrive(0, "loadeddata");
  }
  get currentTime() {
    return this.at;
  }
  set currentTime(at: number) {
    this.at = at;
    this.arrive(at, this.breaks ? "error" : "seeked");
  }
  private arrive(at: number, event: string) {
    queueMicrotask(() => this.dispatchEvent(new Event(event)));
    setTimeout(() => {
      this.picture = at;
      if (!this.seen) return;
      const asked = [...this.asked.values()];
      this.asked.clear();
      for (const tell of asked)
        tell(0, { mediaTime: at } as VideoFrameCallbackMetadata);
    }, this.late.shift() ?? 40);
  }
  requestVideoFrameCallback(tell: VideoFrameRequestCallback) {
    this.asked.set(++this.requests, tell);
    return this.requests;
  }
  cancelVideoFrameCallback(request: number) {
    this.asked.delete(request);
  }
  get stillAsked() {
    return this.asked.size;
  }
  pause() {}
  load() {}
  removeAttribute() {}
}

describe("the picture of an instant", () => {
  let reel: Reel;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(api, "recordVideoUrl").mockResolvedValue("blob:one");
    vi.spyOn(api, "releaseRecordVideo").mockResolvedValue();
    reel = new Reel();
    vi.stubGlobal("document", { createElement: () => reel });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  const calm = () => new AbortController().signal;
  /** How long it took, and what a copy taken right then has in it. */
  async function shown(asked: Promise<unknown>) {
    const began = Date.now();
    let over = false;
    void asked.finally(() => (over = true)).catch(() => {});
    while (!over) await vi.advanceTimersByTimeAsync(1);
    await asked;
    return { picture: reel.picture, ms: Date.now() - began };
  }

  it("is there when it is told to be, also on a busy computer", async () => {
    const still = createStillVideo();
    for (const [seconds, late] of [
      [42, 40],
      [7, 400],
      [7.5, 0],
      [90, 450],
    ]) {
      reel.late = seconds === 42 ? [40, late] : [late];
      expect(await shown(still.show("a", seconds, calm()))).toMatchObject({
        picture: seconds,
      });
      expect(reel.stillAsked).toBe(0);
    }
  });

  it("is not the one the file opens with", async () => {
    reel.late = [30, 200];
    const { picture } = await shown(createStillVideo().show("a", 42, calm()));
    expect(picture).toBe(42);
  });

  it("is the one the file opens with when that is the one asked for", async () => {
    reel.late = [300];
    const { picture, ms } = await shown(
      createStillVideo().show("a", 0, calm()),
    );
    expect(picture).toBe(0);
    expect(ms).toBeLessThan(400);
  });

  it("is not waited for over and over in a window that nobody sees", async () => {
    reel.seen = false;
    const still = createStillVideo();
    let slow = 0;
    for (let seconds = 10; seconds < 90; seconds += 10) {
      const { picture, ms } = await shown(still.show("a", seconds, calm()));
      expect(picture).toBe(seconds);
      if (ms > 150) slow++;
      expect(ms).toBeLessThan(600);
    }
    expect(slow).toBe(2);
  });

  it("is waited for again once the window is seen", async () => {
    const still = createStillVideo();
    reel.seen = false;
    for (const seconds of [10, 20, 30])
      await shown(still.show("a", seconds, calm()));
    reel.seen = true;
    await shown(still.show("a", 40, calm()));
    reel.late = [400];
    const { picture } = await shown(still.show("a", 50, calm()));
    expect(picture).toBe(50);
  });

  it("is waited for as long as before when others were given up", async () => {
    const still = createStillVideo();
    await shown(still.show("a", 10, calm()));
    for (const seconds of [20, 30, 40]) {
      const gone = new AbortController();
      const left = expect(
        shown(still.show("a", seconds, gone.signal)),
      ).rejects.toThrow();
      await vi.advanceTimersByTimeAsync(5);
      gone.abort();
      await left;
    }
    reel.late = [400];
    const { picture } = await shown(still.show("a", 50, calm()));
    expect(picture).toBe(50);
  });

  it("is no longer expected once nobody wants it or the file breaks", async () => {
    reel.late = [40, 400];
    const leaving = new AbortController();
    const left = shown(createStillVideo().show("a", 42, leaving.signal));
    const refused = expect(left).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(100);
    const gone = Date.now();
    leaving.abort();
    await refused;
    expect(Date.now() - gone).toBeLessThan(5);
    expect(reel.stillAsked).toBe(0);

    reel = new Reel();
    reel.breaks = true;
    await expect(
      shown(createStillVideo().show("a", 42, calm())),
    ).rejects.toThrow("Cannot read the recording");
    expect(reel.stillAsked).toBe(0);
  });
});
