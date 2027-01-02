import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createViewer, type Reply } from "./viewer";

class Connection {
  connectionState = "new";
  closed = false;
  frames = 0;
  localDescription = { sdp: "an answer" };
  ontrack?: (event: { track: unknown }) => void;
  onicecandidate?: (event: { candidate: unknown }) => void;
  onconnectionstatechange?: () => void;
  setRemoteDescription = vi.fn(async () => {});
  setLocalDescription = async () => {};
  addIceCandidate = vi.fn(async () => {});
  getStats = async () =>
    new Map([
      ["sound", { type: "media-source" }],
      [
        "video",
        // They arrive before the decoder is ready for them.
        { type: "inbound-rtp", framesReceived: performance.now(), framesDecoded: this.frames }, // prettier-ignore
      ],
    ]);
  close = () => {
    this.closed = true;
  };
}

/** As much of a video element as the page uses. */
class Video {
  dataset: Record<string, string> = {};
  on = false;
  classList = {
    toggle: (_: string, on: boolean) => {
      this.on = on;
    },
  };
  remove = () => {
    shown = shown.filter((video) => video !== this);
  };
}

let calls: Connection[];
let shown: Video[];
let sent: { to: string; reply: Reply }[];
let viewer: ReturnType<typeof createViewer>;
const offer = (c: string, turn = 0) =>
  viewer.hear("phone", { c, offer: "an offer", turn });
/** Half a second in which these calls bring frames. */
const pass = async (...moving: Connection[]) => {
  moving.forEach((call) => (call.frames += 15));
  await vi.advanceTimersByTimeAsync(500);
};
const visible = () => shown.map(({ on }) => on);

beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
  shown = [];
  sent = [];
  vi.stubGlobal("document", { createElement: () => new Video() });
  vi.stubGlobal(
    "RTCPeerConnection",
    class extends Connection {
      constructor() {
        super();
        calls.push(this);
      }
    },
  );
  const host = { append: (video: Video) => shown.push(video) };
  viewer = createViewer(host as unknown as HTMLElement, (to, reply) =>
    sent.push({ to, reply }),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the phone in OBS", () => {
  it("answers the phone and shows the picture once it moves", async () => {
    offer("first", 90);
    await pass();
    expect(calls[0]!.setRemoteDescription).toHaveBeenCalledWith({
      type: "offer",
      sdp: "an offer",
    });
    expect(sent).toEqual([
      { to: "phone", reply: { c: "first", answer: "an answer" } },
    ]);
    expect(visible()).toEqual([false]);
    expect(shown[0]!.dataset.turn).toBe("90");
    await pass(calls[0]!);
    expect(visible()).toEqual([true]);

    viewer.hear("phone", { c: "first", turn: 180 });
    expect(shown[0]!.dataset.turn).toBe("180");
    viewer.hear("phone", { c: "first", ice: { candidate: "here" } });
    expect(calls[0]!.addIceCandidate).toHaveBeenCalledWith({
      candidate: "here",
    });
  });

  it("keeps a picture that stumbles and takes away one that stopped", async () => {
    offer("first");
    await pass(calls[0]!);
    await pass();
    await pass();
    expect(visible()).toEqual([true]);
    await pass();
    expect(visible()).toEqual([false]);
    await pass(calls[0]!);
    expect(visible()).toEqual([true]);
  });

  it("only changes to a new call when its picture is there", async () => {
    offer("first");
    await pass(calls[0]!);
    offer("second");
    await pass(calls[0]!);
    expect(visible()).toEqual([true, false]);
    await pass(calls[0]!, calls[1]!);
    expect(visible()).toEqual([true]);
    expect(calls.map(({ closed }) => closed)).toEqual([true, false]);
    // What was on its way for the old call finds nobody.
    viewer.hear("phone", { c: "first", turn: 90 });
    expect(shown[0]!.dataset.turn).toBe("0");
  });

  it("forgets a call that fails", async () => {
    offer("first");
    calls[0]!.connectionState = "failed";
    calls[0]!.onconnectionstatechange!();
    expect(calls[0]!.closed).toBe(true);
    expect(shown).toEqual([]);
  });

  it("leaves nothing on screen when the camera is turned off", async () => {
    offer("first");
    await pass(calls[0]!);
    offer("second");
    viewer.end();
    expect(shown).toEqual([]);
    expect(calls.every(({ closed }) => closed)).toBe(true);
    offer("third");
    await pass(calls[2]!);
    expect(visible()).toEqual([true]);
  });
});
