/**
 * The page inside the frame, where the streamer's code runs. It has no origin, so nothing in it can
 * reach Corneta; only the overlay that opened it holds the other end of its port.
 */
import type { Order, Problem, Scene, Word } from "../code/protocol";
import { fontById, loadFonts, namesFont } from "../fonts";
import { CODE } from "./scripts";
import { IDLE, type Stage } from "./stage";

/** A page without an origin has no storage, and asking for it would stop the script that did. */
function lendStorage() {
  for (const name of ["localStorage", "sessionStorage"]) {
    const kept = new Map<string, string>();
    const storage = {
      getItem: (key: string) => kept.get(String(key)) ?? null,
      setItem: (key: string, value: unknown) =>
        void kept.set(String(key), String(value)),
      removeItem: (key: string) => void kept.delete(String(key)),
      clear: () => kept.clear(),
      key: (at: number) => [...kept.keys()][at] ?? null,
      get length() {
        return kept.size;
      },
    };
    Object.defineProperty(window, name, { value: storage });
  }
  Object.defineProperty(document, "cookie", { get: () => "", set() {} });
}

/** Lets a preview run the code without playing its sounds. */
function hush() {
  const { play } = HTMLMediaElement.prototype;
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
    this.muted = true;
    // A browser may refuse even a silent sound until somebody presses something.
    return play.call(this).catch(() => {});
  };
  document.addEventListener(
    "play",
    ({ target }) => ((target as HTMLMediaElement).muted = true),
    true,
  );
}

/** Tells what went wrong in the code, for the editor to show. */
function watch(tell: (problem: Problem) => void) {
  addEventListener(
    "error",
    (event: Event) => {
      if (event instanceof ErrorEvent) {
        const inCode = event.filename.endsWith(CODE);
        return tell({
          kind: "script",
          text: event.message,
          ...(inCode && { line: event.lineno }),
        });
      }
      const place = event.target as Partial<HTMLImageElement & HTMLLinkElement>;
      const asked = (name: string) =>
        (event.target as Element).getAttribute?.(name);
      // An address left empty stands for this very page.
      if (asked("src")) tell({ kind: "missing", text: place.src! });
      else if (asked("href")) tell({ kind: "missing", text: place.href! });
    },
    true,
  );
  addEventListener("unhandledrejection", ({ reason }) =>
    tell({ kind: "script", text: String(reason) }),
  );
  document.addEventListener("securitypolicyviolation", ({ blockedURI }) =>
    tell({ kind: "blocked", text: blockedURI }),
  );
}

async function open(scene: Scene): Promise<Stage> {
  document.documentElement.lang = scene.lang;
  if (scene.quiet) hush();
  if (fontById(scene.wear.font) || namesFont(scene.html + scene.css + scene.js))
    loadFonts();
  if (scene.use === "html") return (await import("./own")).openOwn(scene);
  return (await import("./streamlabs")).openStreamlabs(scene);
}

function connect(port: MessagePort) {
  const tell = (word: Word) => port.postMessage(word);
  let stage: Stage = IDLE;
  let last: Promise<unknown> = Promise.resolve();
  async function obey(order: Order) {
    switch (order.do) {
      case "start":
        stage = await open(order.scene);
        return tell({ did: "start" });
      case "dress":
        return stage.dress(order.dress);
      case "lines":
        return stage.lines(order.lines);
      case "drop":
        return stage.drop(order.keys, order.event);
      case "counters":
        return stage.counters(order.counters, order.again);
      case "alert":
        await stage.alert(order.shown);
        return tell({ did: "show" });
      case "highlight":
        await stage.highlight(order.message);
        return tell({ did: "show" });
      case "leave":
        await stage.leave();
        return tell({ did: "leave" });
    }
  }
  watch((problem) => tell({ did: "fail", problem }));
  // One at a time: what comes while a library loads waits for the page to be ready.
  port.onmessage = ({ data }: MessageEvent<Order>) => {
    last = last
      .then(() => obey(data))
      .catch((error: unknown) =>
        tell({ did: "fail", problem: { kind: "script", text: String(error) } }),
      );
  };
}

lendStorage();
addEventListener("message", function hear(event) {
  const [port] = event.ports;
  if (event.source !== parent || !port) return;
  event.stopImmediatePropagation();
  removeEventListener("message", hear);
  connect(port);
});
