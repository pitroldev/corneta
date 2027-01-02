import { afterEach, describe, expect, it, vi } from "vitest";
import { createViewer } from "../../../src/phoneCamera/viewer";
import { createViews } from "./view";

/** Either end of a call, which only keeps what it is told. */
class Connection {
  heard: unknown[] = [];
  sender = { track: null, replaceTrack: async () => {} };
  localDescription?: { sdp: string };
  onicecandidate?: (event: { candidate: unknown }) => void;
  connectionState = "new";
  addTransceiver = () => ({ sender: this.sender });
  getStats = async () => new Map();
  close = () => {};
  async setLocalDescription() {
    const kind = this.heard.length ? "answer" : "offer";
    this.localDescription = { sdp: `the ${kind}` };
    const candidate = { candidate: `beside the ${kind}` };
    this.onicecandidate?.({ candidate: { toJSON: () => candidate } });
  }
  async setRemoteDescription(description: unknown) {
    this.heard.push(description);
  }
  async addIceCandidate(candidate: unknown) {
    this.heard.push(candidate);
  }
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the phone page and the page in OBS", () => {
  it("understand each other", async () => {
    vi.useFakeTimers();
    const made: Connection[] = [];
    vi.stubGlobal("RTCRtpSender", {});
    vi.stubGlobal(
      "RTCPeerConnection",
      class extends Connection {
        constructor() {
          super();
          made.push(this);
        }
      },
    );
    const video = { dataset: {} as Record<string, string> };
    vi.stubGlobal("document", { createElement: () => video });

    /** What Corneta does between the two: says who it came from, and nothing else. */
    const carry = (data: unknown) => JSON.parse(JSON.stringify(data));
    const track = {} as MediaStreamTrack;
    const phone = createViews(
      { track, turn: 90 },
      (message) => {
        const { to, data } = carry(message);
        expect(to).toBe("page");
        page.hear("phone", data);
      },
      () => {},
    );
    const page = createViewer(
      { append() {} } as unknown as HTMLElement,
      (to, data) => {
        expect(to).toBe("phone");
        phone.hear({ t: "signal", from: "page", data: carry(data) });
      },
    );

    phone.hear({ t: "welcome", peers: [{ peerId: "page", role: "obs" }] });
    await vi.advanceTimersByTimeAsync(0);
    const [caller, called] = made;
    expect(called!.heard).toEqual(
      expect.arrayContaining([{ type: "offer", sdp: "the offer" }]),
    );
    expect(caller!.heard).toEqual(
      expect.arrayContaining([
        { type: "answer", sdp: "the answer" },
        { candidate: "beside the answer" },
      ]),
    );
    expect(video.dataset.turn).toBe("90");
    phone.show({ track, turn: 180 });
    expect(video.dataset.turn).toBe("180");
    phone.end();
  });
});
