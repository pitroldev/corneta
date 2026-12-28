import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";
import { photoSpots, takePhoto } from "./momentPhoto";
import type { Highlight } from "./report";
import type { SessionData, SessionRecording } from "./types";

const START = 1_000_000;
const recording = (
  seg: number,
  fromSec: number,
  toSec: number,
  codec = "h264",
): SessionRecording => ({
  seg,
  t: START + fromSec * 1000,
  endT: START + toSec * 1000,
  path: `part-${seg}.mkv`,
  codec,
  estimated: false,
  syncs: [],
  finalized: true,
});
const moment = (
  sec: number,
  kind: Highlight["kind"] = "chat",
  score = 1,
): Highlight => ({ t: START + sec * 1000, kind, reason: "", score });
const live = (
  recordings: SessionRecording[],
  markers: number[] = [],
): SessionData =>
  ({
    recordings,
    clockJumps: [],
    offsetMs: 0,
    markers: markers.map((sec) => ({ t: START + sec * 1000, label: "" })),
  }) as unknown as SessionData;

describe("where the photo is taken", () => {
  const parts = [recording(1, 0, 600), recording(2, 900, 1800)];

  it("goes to the best moment first, a little before the chat reacted", () => {
    const spots = photoSpots(live(parts), [
      moment(300, "chat", 2),
      moment(1000, "chat", 9),
      moment(500, "raid", 99),
    ]);
    expect(spots).toEqual([
      { path: "part-2.mkv", seconds: 90 },
      { path: "part-1.mkv", seconds: 290 },
      { path: "part-1.mkv", seconds: 500 },
    ]);
  });

  it("never goes to before the file begins", () => {
    expect(photoSpots(live(parts), [moment(904)])).toEqual([
      { path: "part-2.mkv", seconds: 0 },
    ]);
  });

  it("skips what happened while nothing was being recorded", () => {
    expect(photoSpots(live(parts, [700, 60]), [moment(800)])).toEqual([
      { path: "part-1.mkv", seconds: 60 },
    ]);
  });

  it("without anything that stood out, takes the middle", () => {
    expect(photoSpots(live(parts), [])).toEqual([
      { path: "part-2.mkv", seconds: 150 },
    ]);
  });

  it("has no photo without a recording this computer can play", () => {
    expect(photoSpots(live([]), [moment(300)])).toEqual([]);
    expect(
      photoSpots(live([recording(1, 0, 600, "hevc")]), [moment(300)]),
    ).toEqual([]);
  });

  it("does not offer a photo for every one of a hundred moments", () => {
    const many = Array.from({ length: 100 }, (_, i) => moment(10 + i));
    expect(photoSpots(live(parts), many).length).toBeLessThan(20);
  });
});

/** A recording as an element that answers when it is told to. */
class Tape extends EventTarget {
  muted = false;
  preload = "";
  crossOrigin = "";
  playsInline = false;
  duration = 100;
  videoWidth = 2560;
  videoHeight = 1440;
  closed = false;
  time = 0;
  private tell?: VideoFrameRequestCallback;
  constructor(readonly answers: "loadeddata" | "error" | "nothing") {
    super();
  }
  set src(_: string) {
    if (this.answers !== "nothing")
      queueMicrotask(() => this.dispatchEvent(new Event(this.answers)));
  }
  get currentTime() {
    return this.time;
  }
  set currentTime(at: number) {
    this.time = at;
    queueMicrotask(() => {
      this.dispatchEvent(new Event("seeked"));
      this.tell?.(0, { mediaTime: at } as VideoFrameCallbackMetadata);
    });
  }
  requestVideoFrameCallback(tell: VideoFrameRequestCallback) {
    this.tell = tell;
    return 1;
  }
  cancelVideoFrameCallback() {}
  removeAttribute() {
    this.closed = true;
  }
  pause() {}
  load() {}
}

describe("taking the photo", () => {
  let tape: Tape;
  const drawn = vi.fn();
  const release = vi.fn(async () => {});
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage: drawn }),
  };
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    drawn.mockClear();
    release.mockClear();
    vi.spyOn(api, "recordVideoUrl").mockResolvedValue("blob:one");
    vi.spyOn(api, "releaseRecordVideo").mockImplementation(release);
    vi.stubGlobal("document", {
      createElement: (tag: string) => (tag === "video" ? tape : canvas),
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  const take = (seconds: number, signal = new AbortController().signal) =>
    takePhoto({ path: "one.mkv", seconds }, signal);
  const closed = () => {
    expect(tape.closed).toBe(true);
    expect(release).toHaveBeenCalledWith("blob:one");
  };

  it("draws the frame no larger than the picture needs and closes the file", async () => {
    tape = new Tape("loadeddata");
    await expect(take(42)).resolves.toBe(canvas);
    expect(tape.time).toBe(42);
    expect([canvas.width, canvas.height]).toEqual([1920, 1080]);
    expect(drawn).toHaveBeenCalledOnce();
    closed();
  });

  it("stays inside a file that is shorter than the report says", async () => {
    tape = new Tape("loadeddata");
    await take(500);
    expect(tape.time).toBeCloseTo(99.95);
  });

  it("closes the file when it cannot be played", async () => {
    tape = new Tape("error");
    await expect(take(42)).rejects.toThrow("Cannot read the recording");
    closed();
  });

  it("gives up on a file that never answers", async () => {
    tape = new Tape("nothing");
    const taken = expect(take(42)).rejects.toThrow("Cannot read the recording");
    await vi.advanceTimersByTimeAsync(12_000);
    await taken;
    closed();
  });

  it("closes the file as soon as the box closes", async () => {
    tape = new Tape("nothing");
    const leaving = new AbortController();
    const taken = expect(take(42, leaving.signal)).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(1);
    leaving.abort();
    await taken;
    closed();
  });
});
