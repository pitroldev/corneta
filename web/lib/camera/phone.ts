/** Everything this phone does as a camera. The page only draws it and passes the taps on. */
import { callComputer, type ComputerState } from "./computer";
import {
  adjust,
  lensOf,
  openLens,
  troubleOf,
  type Facing,
  type Lens,
  type Trouble,
} from "./lens";
import { readLink, type ComputerLink } from "./link";
import { createViews, type Picture, type Reach } from "./view";

export interface PhoneState {
  /** `opening` until the page knows what it has, and `unlinked` until it gets a link that works. */
  stage:
    "opening" | "unlinked" | "ready" | "asking" | Trouble | "replaced" | "on";
  computer: ComputerState;
  /** How far the picture goes. Once in OBS, it does not need Corneta. */
  reach: Reach;
  /** What has been silent for long enough to say what may be wrong. `network` is the browser in the way. */
  lost: "computer" | "network" | "obs" | null;
  picture: Picture | null;
  lens: Lens | null;
  /** Going from one camera to another. */
  switching: boolean;
}

export const AT_FIRST: PhoneState = {
  stage: "opening",
  computer: "calling",
  reach: "away",
  lost: null,
  picture: null,
  lens: null,
  switching: false,
};

const LINK = "corneta.camera.link";
const LENS = "corneta.camera.lens";
const TURN = "corneta.camera.turn";
const LOST_MS = 12_000;
/** How long a phone takes to give the camera back to a page that was out of sight. */
const BACK_MS = 1000;

const read = (key: string) => {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
};
const keep = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Without storage, the address of the page still has the link.
  }
};

const isAllowed = () =>
  navigator.permissions?.query({ name: "camera" }).then(
    ({ state }) => state === "granted",
    () => false,
  );

/** Some browsers ask before a site reaches the local network. The others do not know this name. */
const networkPermission = () =>
  navigator.permissions
    ?.query({ name: "local-network" as PermissionName })
    .catch(() => undefined);

/** Newer browsers do not say the model. */
const phoneName = () =>
  /iPhone|iPad|Android/.exec(navigator.userAgent)?.[0] ?? "";

export function createPhone() {
  let state = AT_FIRST;
  const listeners = new Set<() => void>();
  const set = (patch: Partial<PhoneState>) => {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  };

  let text = "";
  let link: ComputerLink | null = null;
  let wanted: Facing = "environment";
  let session: ReturnType<typeof connect> | null = null;
  let awake: WakeLockSentinel | undefined;
  /** Its state changes with the answer of the streamer. */
  let network: PermissionStatus | undefined;
  /** Counts the times the camera was asked for, so that an answer that comes late is let go. */
  let asked = 0;

  function connect(to: ComputerLink, picture: Picture) {
    let patience: ReturnType<typeof setTimeout> | undefined;
    let missing: "computer" | "obs" | null = null;
    const explain = () =>
      set({
        lost:
          missing === "computer" && network?.state === "denied"
            ? "network"
            : missing,
      });
    function look() {
      const now =
        state.reach === "there"
          ? null
          : state.computer !== "connected"
            ? "computer"
            : state.reach === "going"
              ? "obs"
              : null;
      if (now === missing) {
        if (state.lost) explain();
        return;
      }
      missing = now;
      wait();
    }
    function wait() {
      clearTimeout(patience);
      if (missing) patience = setTimeout(explain, LOST_MS);
      if (state.lost) set({ lost: null });
    }
    const tellReach = () =>
      call.say({ t: "live", on: state.reach === "there" });
    const views = createViews(
      picture,
      (message) => call.say(message),
      (reach) => {
        set({ reach });
        tellReach();
        look();
      },
    );
    const call = callComputer(
      to,
      { id: crypto.randomUUID(), name: phoneName() },
      {
        message: views.hear,
        state(computer) {
          if (computer === "refused") return stop("unlinked");
          if (computer === "replaced") return stop("replaced");
          set({ computer });
          if (computer === "connected") tellReach();
          look();
        },
      },
    );
    return {
      show: views.show,
      wait,
      end() {
        clearTimeout(patience);
        views.end();
        call.hangUp();
      },
    };
  }

  function stop(stage: PhoneState["stage"] = "ready") {
    asked++;
    state.picture?.track.stop();
    session?.end();
    session = null;
    void awake?.release();
    set({ ...AT_FIRST, stage });
  }

  /** When the screen goes dark the camera stops. A phone that saves battery may refuse. */
  const stayAwake = () =>
    navigator.wakeLock?.request("screen").then(
      (lock) => {
        awake = lock;
        if (state.stage !== "on") void lock.release();
      },
      () => {},
    );

  function show(picture: Picture) {
    set({ picture });
    session?.show(picture);
  }

  /** Opens a camera in place of the current one. Most phones open only one at a time. */
  async function open(facing: Facing, otherwise?: Facing): Promise<boolean> {
    const mine = ++asked;
    state.picture?.track.stop();
    set({ switching: true });
    try {
      const track = await openLens(facing).catch((error: unknown) => {
        if (!otherwise) throw error;
        return openLens(otherwise);
      });
      if (mine !== asked) {
        track.stop();
        return false;
      }
      // Another app took the camera. Out of sight there is nothing to do about it.
      track.onended = () => {
        if (!document.hidden) void open(wanted);
      };
      set({ stage: "on", lens: lensOf(track), switching: false });
      show({ track, turn: Number(read(TURN)) });
      return true;
    } catch (error) {
      if (mine === asked) stop(troubleOf(error));
      return false;
    }
  }

  async function start() {
    if (!link || state.stage === "asking" || state.stage === "on") return;
    set({ stage: "asking" });
    if (!(await open(wanted))) return;
    keep(LINK, text);
    session = connect(link, state.picture!);
    void stayAwake();
  }

  async function look() {
    const given = location.hash.slice(1);
    const kept = read(LINK);
    text = readLink(given) ? given : kept;
    link = readLink(text);
    wanted = read(LENS) === "user" ? "user" : "environment";
    if (!link) return stop("unlinked");
    if (!navigator.mediaDevices) return stop("unsupported");
    // A link may come from anyone, and a new one must not turn the camera on by itself.
    if (text === kept && (await isAllowed())) return start();
    stop();
  }

  async function comeBack() {
    if (document.hidden || state.stage !== "on") return;
    void stayAwake();
    // Out of sight the phone holds everything back, and that is not a problem to explain.
    session?.wait();
    const { track } = state.picture!;
    const gone = () => track.readyState === "ended";
    if (!gone() && track.muted)
      await new Promise((done) => setTimeout(done, BACK_MS));
    if (state.picture?.track === track && (gone() || track.muted))
      void open(wanted);
  }

  /** A control that turns out not to work is taken away. */
  async function change(
    what: Parameters<typeof adjust>[1],
    done: Partial<Lens>,
    failed: Partial<Lens>,
  ) {
    const { track } = state.picture!;
    const next = await adjust(track, what).then(
      () => done,
      () => failed,
    );
    if (state.picture?.track === track)
      set({ lens: { ...state.lens!, ...next } });
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    now: () => state,
    /** Runs until the page goes away. */
    begin() {
      void look();
      void networkPermission()?.then((status) => {
        network = status;
      });
      addEventListener("hashchange", look);
      document.addEventListener("visibilitychange", comeBack);
      return () => {
        removeEventListener("hashchange", look);
        document.removeEventListener("visibilitychange", comeBack);
        stop();
      };
    },
    start: () => void start(),
    stop: () => stop(),
    async flip() {
      const before = wanted;
      wanted = before === "user" ? "environment" : "user";
      if (!(await open(wanted, before))) return;
      wanted = state.lens?.facing ?? wanted;
      keep(LENS, wanted);
    },
    turn() {
      const { track, turn } = state.picture!;
      const next = (turn + 90) % 360;
      keep(TURN, String(next));
      show({ track, turn: next });
    },
    light() {
      const light = !state.lens!.light;
      void change({ torch: light }, { light }, { light: null });
    },
    zoom() {
      const { zoom: now, zooms } = state.lens!;
      const zoom = zooms.find((z) => z > now) ?? zooms[0]!;
      void change({ zoom }, { zoom }, { zooms: [] });
    },
  };
}
