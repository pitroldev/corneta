import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";
import {
  callComputer,
  type ComputerState,
  type FromComputer,
} from "./computer";
import type { ComputerLink } from "./link";

const LINK: ComputerLink = {
  addresses: ["192.168.0.12"],
  port: 7397,
  fingerprint: new Uint8Array(32),
  secret: new Uint8Array(16),
};

class Channel {
  readyState = "connecting";
  sent: { t: string }[] = [];
  onopen?: () => void;
  onclose?: () => void;
  onmessage?: (event: { data: string }) => void;
  send = (text: string) => {
    if (this.readyState !== "open") throw new Error("the channel is not open");
    this.sent.push(JSON.parse(text));
  };
}
class Connection {
  channel = new Channel();
  closed = false;
  createDataChannel = vi.fn(() => this.channel);
  setLocalDescription = async () => {};
  setRemoteDescription = vi.fn(async () => {});
  close = () => {
    this.closed = true;
  };
}

let calls: Connection[];
let state: Mock<(state: ComputerState) => void>;
let message: Mock<(message: FromComputer) => void>;
let computer: ReturnType<typeof callComputer>;
const last = () => calls.at(-1)!;
const open = () => {
  last().channel.readyState = "open";
  last().channel.onopen?.();
};
const answer = (said: object) =>
  last().channel.onmessage?.({ data: JSON.stringify(said) });

beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
  vi.stubGlobal(
    "RTCPeerConnection",
    class extends Connection {
      constructor() {
        super();
        calls.push(this);
      }
    },
  );
  state = vi.fn();
  message = vi.fn();
  computer = callComputer(
    LINK,
    { id: "phone", name: "iPhone" },
    { state, message },
  );
});
afterEach(() => {
  computer.hangUp();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the call to the computer", () => {
  it("shows that the phone read the code and keeps saying that it is there", () => {
    expect(last().createDataChannel).toHaveBeenCalledWith("corneta", {
      negotiated: true,
      id: 0,
    });
    computer.say({ t: "early" });
    open();
    expect(last().channel.sent).toEqual([
      {
        t: "hello",
        v: 1,
        key: "AAAAAAAAAAAAAAAAAAAAAA",
        id: "phone",
        name: "iPhone",
      },
    ]);
    expect(state.mock.calls).toEqual([["calling"]]);
    answer({ t: "hello", v: 1 });
    expect(state).toHaveBeenLastCalledWith("connected");

    vi.advanceTimersByTime(4000);
    expect(last().channel.sent.slice(1)).toEqual([
      { t: "ping" },
      { t: "ping" },
    ]);
    answer({ t: "pong" });
    expect(message).not.toHaveBeenCalled();
    answer({ t: "peer-leave", peerId: "page" });
    expect(message).toHaveBeenCalledWith({ t: "peer-leave", peerId: "page" });
  });

  it("calls again when the computer does not answer, goes quiet or hangs up", () => {
    vi.advanceTimersByTime(6000);
    expect(calls[0]!.closed).toBe(true);
    expect(calls).toHaveLength(1);
    vi.advanceTimersByTime(1000);
    expect(calls).toHaveLength(2);

    open();
    answer({ t: "hello", v: 1 });
    vi.advanceTimersByTime(5000);
    answer({ t: "pong" });
    vi.advanceTimersByTime(5000);
    expect(state).toHaveBeenLastCalledWith("connected");
    vi.advanceTimersByTime(1000);
    expect(state).toHaveBeenLastCalledWith("calling");
    vi.advanceTimersByTime(1000);
    expect(calls).toHaveLength(3);

    open();
    answer({ t: "hello", v: 1 });
    last().channel.readyState = "closing";
    vi.advanceTimersByTime(2000);
    last().channel.onclose?.();
    expect(state).toHaveBeenLastCalledWith("calling");
    vi.advanceTimersByTime(1000);
    expect(calls).toHaveLength(4);
    expect(calls.map(({ closed }) => closed)).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });

  it.each(["refused", "replaced"])("does not insist once it is %s", (why) => {
    open();
    answer({ t: why });
    expect(state).toHaveBeenLastCalledWith(why);
    expect(last().closed).toBe(true);
    vi.advanceTimersByTime(60_000);
    expect(calls).toHaveLength(1);
  });

  it("ends for good when the phone hangs up", () => {
    vi.advanceTimersByTime(6500);
    computer.hangUp();
    vi.advanceTimersByTime(60_000);
    expect(calls).toHaveLength(1);
    expect(last().closed).toBe(true);
  });
});
