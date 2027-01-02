/** The phone's picture, which comes straight to this page. Keep the signals aligned with web/lib/camera/view.ts. */

export interface Signal {
  /** Each try of the phone to connect has its own name, so that what is late for an old one is left out. */
  c: string;
  offer?: string;
  ice?: RTCIceCandidateInit;
  /** How much to turn the picture clockwise: 0, 90, 180 or 270. */
  turn?: number;
}
export type Reply = { c: string } & (
  { answer: string } | { ice: RTCIceCandidateInit }
);

/** The last frame stays on screen through a stumble of the Wi-Fi, and then the scene goes on without it. */
const STILL_MS = 1500;
const LOOK_EVERY_MS = 500;

interface Call {
  c: string;
  pc: RTCPeerConnection;
  video: HTMLVideoElement;
  frames: number;
  movedAt: number;
}

/** A page in a scene that is off air draws nothing, but it goes on decoding. */
async function framesOf(pc: RTCPeerConnection): Promise<number> {
  let frames = 0;
  (await pc.getStats()).forEach((entry) => {
    if (entry.type === "inbound-rtp") frames += entry.framesDecoded ?? 0;
  });
  return frames;
}

export function createViewer(
  host: HTMLElement,
  send: (to: string, reply: Reply) => void,
) {
  /** From the oldest to the newest. The picture on screen stays until the one of a newer call arrives. */
  let calls: Call[] = [];

  function drop(call: Call) {
    calls = calls.filter((other) => other !== call);
    call.pc.close();
    call.video.remove();
  }

  function answer(from: string, { c, offer, turn }: Signal) {
    const pc = new RTCPeerConnection({ bundlePolicy: "max-bundle" });
    const video = document.createElement("video");
    const call: Call = { c, pc, video, frames: 0, movedAt: 0 };
    calls.push(call);
    video.muted = true;
    video.autoplay = true;
    video.playsInline = true;
    video.dataset.turn = String(turn);
    host.append(video);
    pc.ontrack = ({ track }) => {
      video.srcObject = new MediaStream([track]);
    };
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) send(from, { c, ice: candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") drop(call);
    };
    pc.setRemoteDescription({ type: "offer", sdp: offer! })
      .then(() => pc.setLocalDescription())
      .then(() => send(from, { c, answer: pc.localDescription!.sdp }))
      .catch(() => drop(call));
  }

  setInterval(() => {
    for (const call of calls)
      void framesOf(call.pc).then((frames) => {
        const now = performance.now();
        if (frames > call.frames) call.movedAt = now;
        call.frames = frames;
        const on = frames > 0 && now - call.movedAt < STILL_MS;
        call.video.classList.toggle("on", on);
        if (on) calls.slice(0, calls.indexOf(call)).forEach(drop);
      });
  }, LOOK_EVERY_MS);

  return {
    hear(from: string, signal: Signal) {
      if (signal.offer) return answer(from, signal);
      const call = calls.find((call) => call.c === signal.c);
      if (!call) return;
      // The browser keeps the order: a candidate waits for the offer that came before it.
      if (signal.ice) call.pc.addIceCandidate(signal.ice).catch(() => {});
      else call.video.dataset.turn = String(signal.turn);
    },
    end() {
      calls.forEach(drop);
    },
  };
}
