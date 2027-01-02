/** The connection with Corneta on the computer. Keep the messages aligned with src-tauri/src/phone_camera/endpoint.rs. */
import { answerOf, keyOf, type ComputerLink } from "./link";

export interface Peer {
  peerId: string;
  role: string;
}
export type FromComputer =
  | { t: "welcome"; peers: Peer[] }
  | { t: "peer-join"; peer: Peer }
  | { t: "peer-leave"; peerId: string }
  | { t: "signal"; from: string; data: unknown };

/** `refused` needs another code, and `replaced` waits for the streamer to choose this phone again. */
export type ComputerState = "calling" | "connected" | "refused" | "replaced";

const ANSWER_MS = 6000;
const PING_MS = 2000;
const SILENCE_MS = 6000;
const AGAIN_MS = 1000;

interface Handlers {
  state(state: ComputerState): void;
  message(message: FromComputer): void;
}

/** Calls the computer and keeps calling, because Corneta opens and closes and phones sleep. */
export function callComputer(
  link: ComputerLink,
  who: { id: string; name: string },
  on: Handlers,
) {
  let hangUp = () => {};
  let say: (message: object) => void = () => {};
  let again: ReturnType<typeof setTimeout> | undefined;

  function call() {
    const pc = new RTCPeerConnection();
    const channel = pc.createDataChannel("corneta", {
      negotiated: true,
      id: 0,
    });
    let patience = setTimeout(lost, ANSWER_MS);
    let ping: ReturnType<typeof setInterval> | undefined;

    function close() {
      clearTimeout(patience);
      clearInterval(ping);
      channel.onopen = channel.onmessage = channel.onclose = null;
      pc.close();
      say = () => {};
    }
    function lost() {
      close();
      on.state("calling");
      again = setTimeout(call, AGAIN_MS);
    }
    hangUp = close;

    channel.onopen = () => {
      say = (message) => {
        if (channel.readyState === "open")
          channel.send(JSON.stringify(message));
      };
      say({ t: "hello", v: 1, key: keyOf(link), ...who });
      ping = setInterval(() => say({ t: "ping" }), PING_MS);
    };
    channel.onmessage = ({ data }) => {
      clearTimeout(patience);
      patience = setTimeout(lost, SILENCE_MS);
      const message = JSON.parse(data as string) as
        FromComputer | { t: "hello" | "pong" | "refused" | "replaced" };
      switch (message.t) {
        case "hello":
          return on.state("connected");
        case "refused":
        case "replaced":
          close();
          return on.state(message.t);
        case "pong":
          return;
        default:
          on.message(message);
      }
    };
    channel.onclose = lost;
    pc.setLocalDescription()
      .then(() =>
        pc.setRemoteDescription({ type: "answer", sdp: answerOf(link) }),
      )
      .catch(() => {
        // Closed meanwhile, or a browser that cannot do it: the wait ends the call either way.
      });
  }

  on.state("calling");
  call();
  return {
    say: (message: object) => say(message),
    hangUp() {
      clearTimeout(again);
      hangUp();
    },
  };
}
