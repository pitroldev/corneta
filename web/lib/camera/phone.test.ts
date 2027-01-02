import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";
import { callComputer, type ComputerState } from "./computer";
import { createPhone } from "./phone";
import { createViews, type Picture, type Reach } from "./view";

vi.mock("./computer");
vi.mock("./view");

const LINK =
  "AQLAqAAMCgAABRzlA9Zt0Ig1wco_EozOrNHzGslBYwlrIPRFroQoW8CDLXIAAQIDBAUGBwgJCgsMDQ4P";
/** The same computer after the streamer asked for another code. */
const NEWER = `${LINK.slice(0, -1)}A`;

class Track {
  readyState = "live";
  muted = false;
  onended?: () => void;
  can: object = {};
  applyConstraints = vi.fn(async () => {});
  constructor(readonly facing: string) {}
  getCapabilities = () => this.can;
  getSettings = () => ({ facingMode: this.facing });
  stop() {
    this.readyState = "ended";
  }
}

let events: Record<string, () => void>;
let page: { hidden: boolean };
let place: { hash: string };
let saved: Map<string, string>;
let permission: string;
/** What the browser says of the local network, or nothing when it does not know the name. */
let network: { state: string } | null;
let tracks: Track[];
let openCamera: ReturnType<typeof vi.fn>;
let call: { say: Mock<(message: object) => void>; hangUp: Mock<() => void> };
let views: { show: Mock<(picture: Picture) => void>; end: Mock<() => void> };
let phone: ReturnType<typeof createPhone>;
let leave: () => void;

const settle = () => vi.advanceTimersByTimeAsync(0);
const begin = async () => {
  leave = phone.begin();
  await settle();
};
const turnOn = async () => {
  place.hash = `#${LINK}`;
  await begin();
  phone.start();
  await settle();
};
const computer = (state: ComputerState) =>
  vi.mocked(callComputer).mock.lastCall![2].state(state);
const reach = (to: Reach) => vi.mocked(createViews).mock.lastCall![2](to);
const cameras = () =>
  openCamera.mock.calls.map(([{ video }]) => video.facingMode);

beforeEach(() => {
  vi.useFakeTimers();
  events = {};
  const on = (name: string, listener: () => void) => {
    events[name] = listener;
  };
  const off = (name: string) => delete events[name];
  page = { hidden: false };
  place = { hash: "" };
  saved = new Map();
  permission = "granted";
  network = null;
  tracks = [];
  openCamera = vi.fn(async ({ video }: { video: { facingMode: string } }) => {
    const track = new Track(video.facingMode);
    tracks.push(track);
    return { getVideoTracks: () => [track] };
  });
  vi.stubGlobal("addEventListener", on);
  vi.stubGlobal("removeEventListener", off);
  vi.stubGlobal(
    "document",
    Object.assign(page, { addEventListener: on, removeEventListener: off }),
  );
  vi.stubGlobal("location", place);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  });
  vi.stubGlobal("navigator", {
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X)",
    permissions: {
      async query({ name }: { name: string }) {
        if (name === "camera") return { state: permission };
        if (name === "local-network" && network) return network;
        throw new TypeError();
      },
    },
    mediaDevices: { getUserMedia: openCamera },
  });
  call = { say: vi.fn(), hangUp: vi.fn() };
  views = { show: vi.fn(), end: vi.fn() };
  vi.mocked(callComputer).mockReset().mockReturnValue(call);
  vi.mocked(createViews)
    .mockReset()
    .mockReturnValue({ hear: vi.fn(), ...views });
  phone = createPhone();
});
afterEach(() => {
  leave();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the link that the phone has", () => {
  it("is asked for when there is none that works", async () => {
    place.hash = "#menu";
    await begin();
    expect(phone.now().stage).toBe("unlinked");
    phone.start();
    await settle();
    expect(openCamera).not.toHaveBeenCalled();

    place.hash = `#${LINK}`;
    events.hashchange!();
    await settle();
    expect(phone.now().stage).toBe("ready");
  });

  it("does not turn the camera on by itself the first time", async () => {
    place.hash = `#${LINK}`;
    await begin();
    expect(phone.now().stage).toBe("ready");
    expect(openCamera).not.toHaveBeenCalled();
    expect(saved.size).toBe(0);

    phone.start();
    expect(phone.now().stage).toBe("asking");
    await settle();
    expect(phone.now().stage).toBe("on");
    expect(cameras()).toEqual(["environment"]);
    expect(saved.get("corneta.camera.link")).toBe(LINK);
    expect(vi.mocked(callComputer).mock.lastCall).toMatchObject([
      { addresses: ["192.168.0.12", "10.0.0.5"], port: 7397 },
      { name: "iPhone" },
      {},
    ]);
  });

  it("is enough to start the next time, if the browser still allows", async () => {
    saved.set("corneta.camera.link", LINK);
    await begin();
    expect(phone.now().stage).toBe("on");
    leave();
    expect(tracks[0]!.readyState).toBe("ended");

    permission = "prompt";
    await begin();
    expect(phone.now().stage).toBe("ready");
    expect(openCamera).toHaveBeenCalledOnce();
  });

  it("gives way to a newer one, which waits for a tap again", async () => {
    saved.set("corneta.camera.link", LINK);
    place.hash = `#${NEWER}`;
    await begin();
    expect(phone.now().stage).toBe("ready");
    phone.start();
    await settle();
    expect(saved.get("corneta.camera.link")).toBe(NEWER);
  });
});

describe("the camera of the phone", () => {
  it("says what is in the way", async () => {
    vi.stubGlobal("navigator", { userAgent: "" });
    place.hash = `#${LINK}`;
    await begin();
    expect(phone.now().stage).toBe("unsupported");
  });

  it.each([
    ["NotAllowedError", "blocked"],
    ["NotFoundError", "missing"],
    ["NotReadableError", "busy"],
  ])("explains %s and may be tried again", async (name, stage) => {
    openCamera.mockRejectedValueOnce(Object.assign(new Error(), { name }));
    await turnOn();
    expect(phone.now().stage).toBe(stage);
    expect(callComputer).not.toHaveBeenCalled();
    expect(saved.size).toBe(0);
    phone.start();
    await settle();
    expect(phone.now().stage).toBe("on");
  });

  it("is let go when it opens after the streamer gave up", async () => {
    place.hash = `#${LINK}`;
    await begin();
    phone.start();
    phone.stop();
    await settle();
    expect(tracks[0]!.readyState).toBe("ended");
    expect(phone.now().stage).toBe("ready");
  });

  it("changes sides, and stays where it was if the other does not open", async () => {
    await turnOn();
    await phone.flip();
    expect(tracks.map(({ readyState }) => readyState)).toEqual([
      "ended",
      "live",
    ]);
    expect(views.show).toHaveBeenLastCalledWith({ track: tracks[1], turn: 0 });
    expect(saved.get("corneta.camera.lens")).toBe("user");

    openCamera.mockRejectedValueOnce(new Error());
    await phone.flip();
    expect(cameras()).toEqual(["environment", "user", "environment", "user"]);
    expect(phone.now().lens?.facing).toBe("user");
    expect(saved.get("corneta.camera.lens")).toBe("user");
  });

  it("turns the picture and remembers it", async () => {
    saved.set("corneta.camera.turn", "270");
    await turnOn();
    expect(phone.now().picture!.turn).toBe(270);
    phone.turn();
    phone.turn();
    expect(views.show).toHaveBeenLastCalledWith({ track: tracks[0], turn: 90 });
    expect(saved.get("corneta.camera.turn")).toBe("90");
  });

  it("takes away a control that does not work", async () => {
    await turnOn();
    const [track] = tracks;
    track!.can = { torch: true, zoom: { min: 1, max: 4 } };
    phone.stop();
    openCamera.mockResolvedValueOnce({ getVideoTracks: () => [track] });
    phone.start();
    await settle();
    phone.light();
    await settle();
    expect(track!.applyConstraints).toHaveBeenLastCalledWith({
      advanced: [{ torch: true }],
    });
    expect(phone.now().lens).toMatchObject({ light: true, zooms: [1, 2, 4] });
    phone.zoom();
    await settle();
    expect(phone.now().lens!.zoom).toBe(2);

    track!.applyConstraints.mockRejectedValue(new Error());
    phone.light();
    phone.zoom();
    await settle();
    expect(phone.now().lens).toMatchObject({ light: null, zooms: [] });
  });

  it("comes back when the phone shows the page again", async () => {
    await turnOn();
    const back = () => events.visibilitychange!();
    back();
    await settle();
    expect(tracks).toHaveLength(1);

    page.hidden = true;
    tracks[0]!.readyState = "ended";
    tracks[0]!.onended!();
    await settle();
    expect(tracks).toHaveLength(1);
    page.hidden = false;
    back();
    await settle();
    expect(tracks).toHaveLength(2);

    // An iPhone only holds the picture back, and most of the time returns it.
    tracks[1]!.muted = true;
    back();
    tracks[1]!.muted = false;
    await vi.advanceTimersByTimeAsync(1000);
    expect(tracks).toHaveLength(2);
    tracks[1]!.muted = true;
    back();
    await vi.advanceTimersByTimeAsync(1000);
    expect(tracks).toHaveLength(3);
    expect(views.show).toHaveBeenLastCalledWith({ track: tracks[2], turn: 0 });
  });
});

describe("the computer, as the phone sees it", () => {
  it("is missing only after a while", async () => {
    await turnOn();
    computer("calling");
    vi.advanceTimersByTime(7000);
    computer("calling");
    expect(phone.now().lost).toBeNull();
    vi.advanceTimersByTime(5000);
    expect(phone.now().lost).toBe("computer");
    computer("connected");
    expect(phone.now()).toMatchObject({ computer: "connected", lost: null });
    expect(call.say).toHaveBeenLastCalledWith({ t: "live", on: false });
    vi.advanceTimersByTime(60_000);
    expect(phone.now().lost).toBeNull();
    computer("calling");
    vi.advanceTimersByTime(11_000);
    computer("connected");
    vi.advanceTimersByTime(60_000);
    expect(phone.now().lost).toBeNull();
  });

  it("is out of reach while the browser blocks the local network", async () => {
    network = { state: "prompt" };
    await turnOn();
    computer("calling");
    vi.advanceTimersByTime(12_000);
    expect(phone.now().lost).toBe("computer");
    network.state = "denied";
    computer("calling");
    expect(phone.now().lost).toBe("network");
    network.state = "granted";
    computer("connected");
    expect(phone.now().lost).toBeNull();

    network.state = "denied";
    computer("calling");
    vi.advanceTimersByTime(12_000);
    expect(phone.now().lost).toBe("network");
    computer("connected");
    reach("going");
    vi.advanceTimersByTime(12_000);
    expect(phone.now().lost).toBe("obs");
  });

  it("is not blamed for the time that the page was out of sight", async () => {
    await turnOn();
    computer("connected");
    reach("going");
    page.hidden = true;
    vi.advanceTimersByTime(60_000);
    page.hidden = false;
    events.visibilitychange!();
    expect(phone.now().lost).toBeNull();
    vi.advanceTimersByTime(7000);
    events.visibilitychange!();
    vi.advanceTimersByTime(11_000);
    expect(phone.now().lost).toBeNull();
    vi.advanceTimersByTime(1000);
    expect(phone.now().lost).toBe("obs");
  });

  it("hears whether the picture is in OBS", async () => {
    await turnOn();
    reach("there");
    expect(call.say).toHaveBeenLastCalledWith({ t: "live", on: true });
    call.say.mockClear();
    computer("connected");
    expect(call.say).toHaveBeenLastCalledWith({ t: "live", on: true });
    reach("going");
    expect(call.say).toHaveBeenLastCalledWith({ t: "live", on: false });
  });

  it("is not missed while the picture is in OBS", async () => {
    await turnOn();
    computer("connected");
    reach("there");
    computer("calling");
    vi.advanceTimersByTime(60_000);
    expect(phone.now()).toMatchObject({ reach: "there", lost: null });
    reach("going");
    vi.advanceTimersByTime(12_000);
    expect(phone.now().lost).toBe("computer");
  });

  it("may be there when the picture does not reach OBS", async () => {
    await turnOn();
    computer("connected");
    reach("going");
    vi.advanceTimersByTime(12_000);
    expect(phone.now().lost).toBe("obs");
    reach("there");
    expect(phone.now().lost).toBeNull();
  });

  it.each([
    ["replaced", "replaced"],
    ["refused", "unlinked"],
  ] as const)("turns the camera off when it is %s", async (state, stage) => {
    await turnOn();
    computer(state);
    expect(phone.now()).toMatchObject({ stage, picture: null });
    expect(tracks[0]!.readyState).toBe("ended");
    expect(views.end).toHaveBeenCalled();
    expect(call.hangUp).toHaveBeenCalled();
  });
});
