import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createViews, prepareAnswer, type Reach } from "./view";

class Connection {
  connectionState = "new";
  closed = false;
  frames = 0;
  localDescription?: { sdp: string };
  onicecandidate?: (event: { candidate: unknown }) => void;
  onconnectionstatechange?: () => void;
  sender = {
    transport: { state: "connected" } as {
      state: string;
      onstatechange?: () => void;
    },
    track: null as unknown,
    replaceTrack: vi.fn(async (track: unknown) => {
      this.sender.track = track;
    }),
  };
  addTransceiver = vi.fn((track: unknown) => {
    this.sender.track = track;
    return { sender: this.sender };
  });
  setLocalDescription = async () => {
    this.localDescription = { sdp: "an offer" };
  };
  setRemoteDescription = vi.fn(async () => {});
  addIceCandidate = vi.fn(async () => {});
  getStats = async () =>
    new Map([
      // What keeps the connection open goes on without a picture.
      ["pair", { type: "candidate-pair", packetsSent: performance.now() }],
      ["video", { type: "outbound-rtp", framesEncoded: this.frames }],
    ]);
  close = () => {
    this.closed = true;
  };
  turns(state: string) {
    this.connectionState = state;
    this.onconnectionstatechange?.();
  }
}

const track = { name: "back" } as unknown as MediaStreamTrack;
const page = (peerId: string) => ({ peerId, role: "obs" });
const phone = { peerId: "another", role: "camera" };

let made: Connection[];
let said: { to: string; data: Record<string, unknown> }[];
let reached: Reach[];
let views: ReturnType<typeof createViews>;
const open = () => made.filter(({ closed }) => !closed);
/** Lets the browser write its offers. */
const settle = () => vi.advanceTimersByTimeAsync(0);
/** Half a second in which these connections send frames. */
const pass = async (...moving: Connection[]) => {
  moving.forEach((call) => (call.frames += 15));
  await vi.advanceTimersByTimeAsync(500);
};

beforeEach(() => {
  vi.useFakeTimers();
  made = [];
  said = [];
  reached = [];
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
  views = createViews(
    { track, turn: 90 },
    (message) => said.push(message as (typeof said)[number]),
    (reach) => reached.push(reach),
  );
});
afterEach(() => {
  views.end();
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the picture for OBS", () => {
  it("goes to every page that OBS opens, and to nobody else", async () => {
    views.hear({ t: "welcome", peers: [page("a"), phone] });
    views.hear({ t: "peer-join", peer: phone });
    views.hear({ t: "peer-join", peer: page("b") });
    await settle();
    expect(said).toEqual([
      { t: "signal", to: "a", data: { c: expect.any(String), offer: "an offer", turn: 90 } }, // prettier-ignore
      { t: "signal", to: "b", data: { c: expect.any(String), offer: "an offer", turn: 90 } }, // prettier-ignore
    ]);
    expect(made.map(({ sender }) => sender.track)).toEqual([track, track]);

    made[0]!.turns("connected");
    made[1]!.turns("connected");
    await pass(...made);
    views.hear({ t: "peer-leave", peerId: "a" });
    expect(reached).toEqual(["going", "there"]);
    expect(made[0]!.closed).toBe(true);
    views.hear({ t: "peer-leave", peerId: "b" });
    expect(reached).toEqual(["going", "there", "away"]);
  });

  it("is only there while frames leave the phone", async () => {
    views.hear({ t: "welcome", peers: [page("a")] });
    made[0]!.turns("connected");
    await pass();
    expect(reached).toEqual(["going"]);
    await pass(made[0]!);
    expect(reached.at(-1)).toBe("there");
    await pass();
    await pass();
    expect(reached.at(-1), "a stumble is not the end").toBe("there");
    await pass();
    expect(reached.at(-1)).toBe("going");
    await vi.advanceTimersByTimeAsync(60_000);
    expect(made, "the connection is still good").toHaveLength(1);
    await pass(made[0]!);
    expect(reached.at(-1)).toBe("there");
    made[0]!.turns("disconnected");
    expect(reached.at(-1)).toBe("going");
  });

  it("only hears the answers to the offer that is still up", async () => {
    views.hear({ t: "welcome", peers: [page("a")] });
    await settle();
    const { c } = said[0]!.data;
    const signal = (data: object) =>
      views.hear({ t: "signal", from: "a", data });
    signal({ c: "older", answer: "late" });
    signal({ c: "older", ice: { candidate: "late" } });
    expect(made[0]!.setRemoteDescription).not.toHaveBeenCalled();
    expect(made[0]!.addIceCandidate).not.toHaveBeenCalled();
    signal({ c, answer: "an answer" });
    signal({ c, ice: { candidate: "here" } });
    expect(made[0]!.setRemoteDescription).toHaveBeenCalledWith({
      type: "answer",
      sdp: "an answer",
    });
    expect(made[0]!.addIceCandidate).toHaveBeenCalledWith({
      candidate: "here",
    });
  });

  it("goes on by itself when Corneta closes and opens again", async () => {
    views.hear({ t: "welcome", peers: [page("a")] });
    made[0]!.turns("connected");
    await pass(made[0]!);
    // The phone got in before the page came back.
    views.hear({ t: "welcome", peers: [] });
    views.hear({ t: "peer-join", peer: page("a") });
    views.hear({ t: "welcome", peers: [page("a")] });
    expect(made).toHaveLength(1);
    expect(open()).toHaveLength(1);

    // The Wi-Fi fell meanwhile, and nobody heard the offers of the phone.
    made[0]!.turns("disconnected");
    views.hear({ t: "welcome", peers: [page("a")] });
    await settle();
    expect(made).toHaveLength(2);
    expect(open()).toHaveLength(1);
    expect(reached).toEqual(["going", "there", "going"]);
    made[1]!.turns("connected");
    vi.advanceTimersByTime(60_000);
    expect(made, "nobody waits for the old one").toHaveLength(2);
  });

  it("is offered again until it arrives, while the page is there", () => {
    views.hear({ t: "welcome", peers: [page("a")] });
    vi.advanceTimersByTime(19_000);
    expect(made).toHaveLength(1);
    vi.advanceTimersByTime(1000);
    expect(made).toHaveLength(2);
    expect(reached).toEqual(["going"]);
    made[1]!.turns("connected");
    vi.advanceTimersByTime(60_000);
    expect(made).toHaveLength(2);
    made[1]!.turns("failed");
    vi.advanceTimersByTime(1000);
    expect(made).toHaveLength(3);
    expect(open()).toHaveLength(1);

    made[2]!.turns("connected");
    views.hear({ t: "welcome", peers: [] });
    made[2]!.turns("failed");
    vi.advanceTimersByTime(60_000);
    expect(made).toHaveLength(3);
    expect(open()).toHaveLength(0);
    expect(reached.at(-1)).toBe("away");
  });

  it("is not in OBS anymore as soon as the page there hangs up", async () => {
    views.hear({ t: "welcome", peers: [page("a")] });
    made[0]!.turns("connected");
    await pass(made[0]!);
    const { transport } = made[0]!.sender;
    transport.state = "closed";
    transport.onstatechange!();
    expect(reached).toEqual(["going", "there", "away"]);
    vi.advanceTimersByTime(60_000);
    expect(made).toHaveLength(1);
    views.hear({ t: "welcome", peers: [page("a")] });
    expect(made).toHaveLength(2);
    // What is still to come from the old connection says nothing about the new one.
    transport.onstatechange!();
    expect(open()).toHaveLength(1);
  });

  it("changes camera and side without connecting again", async () => {
    views.hear({ t: "welcome", peers: [page("a")] });
    await settle();
    const { c } = said[0]!.data;
    said.length = 0;
    const front = { name: "front" } as unknown as MediaStreamTrack;
    views.show({ track: front, turn: 90 });
    expect(made[0]!.sender.replaceTrack).toHaveBeenCalledWith(front);
    expect(said).toEqual([]);
    views.show({ track: front, turn: 180 });
    expect(made[0]!.sender.replaceTrack).toHaveBeenCalledOnce();
    expect(said).toEqual([{ t: "signal", to: "a", data: { c, turn: 180 } }]);

    views.hear({ t: "peer-join", peer: page("b") });
    await settle();
    expect(made[1]!.sender.track).toBe(front);
    expect(said.at(-1)!.data).toMatchObject({ turn: 180 });
    expect(made).toHaveLength(2);
  });

  it("is sent in full HD from the start", () => {
    const answer = [
      "a=rtpmap:103 H264/90000",
      "a=fmtp:103 level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=42001f",
      "a=rtpmap:104 rtx/90000",
      "a=fmtp:104 apt=103",
      "a=rtpmap:96 VP8/90000",
      "a=rtcp-fb:96 nack",
      "",
    ].join("\r\n");
    expect(prepareAnswer(answer).split("\r\n")).toEqual([
      "a=rtpmap:103 H264/90000",
      "a=fmtp:103 x-google-start-bitrate=4000;level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=420034",
      "a=rtpmap:104 rtx/90000",
      "a=fmtp:104 apt=103",
      "a=rtpmap:96 VP8/90000",
      "a=fmtp:96 x-google-start-bitrate=4000",
      "a=rtcp-fb:96 nack",
      "",
    ]);
  });
});
