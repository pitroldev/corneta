/** The picture for each page that OBS has open. Keep the signals aligned with src/phoneCamera/viewer.ts. */
import type { FromComputer, Peer } from "./computer";

/** What the camera looks like from OBS. */
export interface Picture {
  track: MediaStreamTrack;
  /** Clockwise, in degrees. */
  turn: number;
}
/** `away` while OBS has no page for it, and `going` while it is on the way to one. */
export type Reach = "away" | "going" | "there";
type FromPage =
  { c: string; answer: string } | { c: string; ice: RTCIceCandidateInit };

const MAX_KBPS = 8000;
/** Chrome takes seconds to trust a network, and this one is the house's. */
const QUICK_START = `x-google-start-bitrate=${MAX_KBPS / 2}`;
/** On a computer busy with a game, the browser of OBS may take this long to answer. */
const ARRIVAL_MS = 20_000;
const AGAIN_MS = 1000;
/** The page in OBS waits this long for the next frame before it takes the picture away. */
const STILL_MS = 1500;
const LOOK_EVERY_MS = 500;

export function prepareAnswer(sdp: string): string {
  const codecs = sdp.matchAll(/^a=rtpmap:(\d+) (?:H264|VP8|VP9|AV1)\/\d+/gm);
  for (const [line, codec] of codecs) {
    const options = `a=fmtp:${codec} `;
    sdp = sdp.includes(options)
      ? sdp.replace(options, `${options}${QUICK_START};`)
      : sdp.replace(line, `${line}\r\n${options}${QUICK_START}`);
  }
  // The browser of OBS says that it goes up to level 3.1, which is 720p, although it shows more.
  // An iPhone skips frames to respect that, so it hears 5.2.
  return sdp.replace(
    /(profile-level-id=[\da-f]{4})[\da-f]{2}/gi,
    (_, profile) => `${profile}34`,
  );
}

/** Phones encode H.264 in hardware, which spares the battery. */
function preferHardware(transceiver: RTCRtpTransceiver) {
  const codecs = RTCRtpSender.getCapabilities?.("video")?.codecs;
  if (!codecs || !transceiver.setCodecPreferences) return;
  const isH264 = ({ mimeType }: { mimeType: string }) =>
    mimeType.toLowerCase() === "video/h264";
  transceiver.setCodecPreferences([
    ...codecs.filter(isH264),
    ...codecs.filter((codec) => !isH264(codec)),
  ]);
}

/** A connection may have no picture in it: an encoder that is slow to start, or a page out of sight. */
async function framesOf(pc: RTCPeerConnection): Promise<number> {
  let frames = 0;
  (await pc.getStats()).forEach((entry) => {
    if (entry.type === "outbound-rtp")
      frames += entry.framesEncoded ?? entry.packetsSent ?? 0;
  });
  return frames;
}

interface View {
  c: string;
  pc: RTCPeerConnection;
  sender: RTCRtpSender;
  patience: ReturnType<typeof setTimeout>;
  frames: number;
  movedAt: number;
}

export function createViews(
  picture: Picture,
  say: (message: object) => void,
  onReach: (reach: Reach) => void,
) {
  const views = new Map<string, View>();
  const pages = new Set<string>();
  let reach: Reach = "away";
  const tell = (to: string, data: object) => say({ t: "signal", to, data });

  function look() {
    const isThere = [...views.values()].some(
      ({ pc, movedAt }) =>
        pc.connectionState === "connected" &&
        performance.now() - movedAt < STILL_MS,
    );
    const now = isThere ? "there" : views.size ? "going" : "away";
    if (now === reach) return;
    reach = now;
    onReach(reach);
  }

  async function count(view: View) {
    const frames = await framesOf(view.pc).catch(() => view.frames);
    if (frames > view.frames) view.movedAt = performance.now();
    view.frames = frames;
  }
  const watch = setInterval(
    () => void Promise.all([...views.values()].map(count)).then(look),
    LOOK_EVERY_MS,
  );

  function close(page: string) {
    const view = views.get(page);
    if (!view) return;
    clearTimeout(view.patience);
    view.pc.onconnectionstatechange = view.pc.onicecandidate = null;
    view.pc.close();
    views.delete(page);
  }

  function leave(page: string) {
    close(page);
    look();
  }

  function offer(page: string) {
    close(page);
    const c = crypto.randomUUID();
    const pc = new RTCPeerConnection({ bundlePolicy: "max-bundle" });
    const transceiver = pc.addTransceiver(picture.track, {
      direction: "sendonly",
      sendEncodings: [{ maxBitrate: MAX_KBPS * 1000 }],
    });
    preferHardware(transceiver);
    const retry = (after: number) =>
      setTimeout(() => (pages.has(page) ? offer(page) : leave(page)), after);
    const view: View = {
      c,
      pc,
      sender: transceiver.sender,
      patience: retry(ARRIVAL_MS),
      frames: 0,
      movedAt: -Infinity,
    };
    views.set(page, view);
    look();
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) tell(page, { c, ice: candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      clearTimeout(view.patience);
      if (pc.connectionState === "failed") view.patience = retry(AGAIN_MS);
      else if (pc.connectionState !== "connected")
        view.patience = retry(ARRIVAL_MS);
      look();
      // The state of the connection takes seconds to say that the page in OBS hung up.
      const { transport } = view.sender;
      if (transport)
        transport.onstatechange = () => {
          if (transport.state === "closed" && views.get(page) === view)
            leave(page);
        };
    };
    void pc.setLocalDescription().then(() => {
      const offer = pc.localDescription?.sdp;
      if (offer) tell(page, { c, offer, turn: picture.turn });
    });
  }

  /** Corneta may have closed and opened again. A picture that survived it goes on as it is. */
  function arrive({ peerId, role }: Peer) {
    if (role !== "obs") return;
    pages.add(peerId);
    if (views.get(peerId)?.pc.connectionState !== "connected") offer(peerId);
  }

  return {
    hear(message: FromComputer) {
      switch (message.t) {
        case "welcome":
          pages.clear();
          return message.peers.forEach(arrive);
        case "peer-join":
          return arrive(message.peer);
        case "peer-leave":
          pages.delete(message.peerId);
          return leave(message.peerId);
        case "signal": {
          const data = message.data as FromPage;
          const view = views.get(message.from);
          if (view?.c !== data.c) return;
          const heard =
            "answer" in data
              ? view.pc.setRemoteDescription({
                  type: "answer",
                  sdp: prepareAnswer(data.answer),
                })
              : view.pc.addIceCandidate(data.ice);
          heard.catch(() => {});
        }
      }
    },
    show(next: Picture) {
      const turned = next.turn !== picture.turn;
      picture = next;
      for (const [page, { c, sender }] of views) {
        if (sender.track !== next.track) void sender.replaceTrack(next.track);
        if (turned) tell(page, { c, turn: next.turn });
      }
    },
    end() {
      clearInterval(watch);
      for (const page of [...views.keys()]) leave(page);
    },
  };
}
