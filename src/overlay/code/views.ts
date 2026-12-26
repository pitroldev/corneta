/** The overlays as the streamer's code draws them, in the shape the page already works with. */
import type { ChatMessage } from "../../lib/types";
import type { ChatOptions, ChatView } from "../chat";
import type { CounterOptions, CounterView, StreamCounter } from "../counter";
import { ageOf, MEMORY, passes, removes } from "../feed";
import type { HighlightOptions, HighlightView } from "../highlight";
import type { Surface } from "../look";
import {
  coreOf,
  dressOf,
  openFrame,
  placeFrame,
  sceneOf,
  type Frame,
  type Setting,
} from "./frame";
import type { Coded } from "./options";
import type { ChatRules, Line, Order } from "./protocol";
import { createStands, type Stand } from "./stands";

export interface Leaving {
  /** Shows how it leaves the screen, and brings it back. */
  exit(): void;
}
/** Between leaving and coming back, for the eyes to notice. */
const PAUSE = 350;

/** Keeps a page up, and only takes it down once the one with the new code is ready. */
function keepPage(surface: Surface, setting: Setting) {
  let up: Frame | null = null;
  let next: Frame | null = null;
  let core = "";
  const send = (order: Order) => {
    up?.send(order);
    next?.send(order);
  };
  return {
    send,
    /** `fill` is what is up already, which only comes in `again` after it left. */
    wear(
      coded: Coded,
      fill: (again: boolean) => Order,
      chat?: ChatRules,
      extra = "",
    ) {
      const scene = sceneOf(coded, surface, setting, chat);
      const wanted = coreOf(scene) + extra;
      const latest = next ?? up;
      if (latest) placeFrame(latest.box, coded.use, coded.place);
      if (latest && wanted === core) return latest.send(dressOf(scene));
      core = wanted;
      next?.close();
      const frame = openFrame(setting);
      placeFrame(frame.box, coded.use, coded.place);
      if (up) frame.box.style.visibility = "hidden";
      next = frame;
      frame.hear = ({ did }) => {
        if (did === "leave") {
          setTimeout(() => frame.send(fill(true)), PAUSE);
          return;
        }
        if (did !== "start" || next !== frame) return;
        up?.close();
        [up, next] = [frame, null];
        frame.box.style.visibility = "";
      };
      frame.send({ do: "start", scene });
      frame.send(fill(false));
    },
  };
}

export function createCodedChat(setting: Setting): ChatView & Leaving {
  const page = keepPage("chat", setting);
  let options: ChatOptions;
  let lines: { key: number; message: ChatMessage; since: number }[] = [];
  let count = 0;
  const draw = (some: typeof lines, still: boolean): Order => ({
    do: "lines",
    lines: some.map(({ key, message, since }): Line => ({
      key,
      message,
      age: Date.now() - since,
      still,
    })),
  });
  const shown = () =>
    lines.filter(({ message }) => passes(message, options)).slice(-options.max);

  function add(message: ChatMessage, since: number) {
    if (!message || message.deleted) return;
    if (message.id && lines.some(({ message: { id } }) => id === message.id))
      return;
    const line = { key: count++, message, since };
    lines.push(line);
    if (lines.length > MEMORY) lines.shift();
    return passes(message, options) ? line : undefined;
  }
  function reset() {
    if (lines.length)
      page.send({ do: "drop", keys: lines.map(({ key }) => key) });
    lines = [];
  }
  return {
    reset,
    style(next) {
      options = next;
      const { max, fadeSecs, badges, hideBots, hideCommands, hiddenNames } =
        next;
      page.wear(
        next.coded!,
        (again) => draw(shown(), !again),
        { max, fadeSecs, badges },
        // Another filter changes which lines are up, so they all come again.
        JSON.stringify([hideBots, hideCommands, hiddenNames]),
      );
    },
    push(message) {
      const line = add(message, Date.now());
      if (line) page.send(draw([line], false));
    },
    snapshot(messages) {
      reset();
      const now = Date.now();
      const fade = options.fadeSecs * 1000;
      for (const message of messages) {
        const age = ageOf(message, now);
        if (!fade || age < fade) add(message, now - age);
      }
      page.send(draw(shown(), true));
    },
    remove(event) {
      if (!event) return;
      const gone = lines.filter(({ message }) => removes(event, message));
      if (!gone.length) return;
      lines = lines.filter((line) => !gone.includes(line));
      page.send({ do: "drop", keys: gone.map(({ key }) => key), event });
    },
    exit: () => page.send({ do: "leave" }),
  };
}

export function createCodedCounter(setting: Setting): CounterView & Leaving {
  const page = keepPage("counter", setting);
  let shown: readonly StreamCounter[] = [];
  let again = false;
  const fill = (): Order => ({ do: "counters", counters: shown, again });
  return {
    style: ({ coded }: CounterOptions) => page.wear(coded!, fill),
    draw(counters) {
      shown = counters;
      page.send(fill());
      again = false;
    },
    reset: () => void (again = true),
    exit: () => page.send({ do: "leave" }),
  };
}

export function createCodedHighlight(
  setting: Setting,
): HighlightView & Leaving {
  const stands = createStands("highlight", setting);
  let options: HighlightOptions;
  let current: { message: ChatMessage; stand: Stand } | null = null;
  let hide: ReturnType<typeof setTimeout> | undefined;

  function draw(message: ChatMessage) {
    clearTimeout(hide);
    const last = current;
    const stand = stands.raise(options.coded!, { do: "highlight", message });
    current = { message, stand };
    void stand.up.then(() => last?.stand.close());
  }
  function clear() {
    clearTimeout(hide);
    const last = current;
    current = null;
    return last?.stand.leave();
  }
  return {
    clear: () => void clear(),
    hold: draw,
    show(message, ms) {
      draw(message);
      if (ms > 0) hide = setTimeout(() => void clear(), ms);
    },
    style(next) {
      options = next;
      stands.keepReady(!setting.quiet);
      if (current && !current.stand.dress(next.coded!)) draw(current.message);
    },
    exit() {
      const last = current?.message;
      if (last) void clear()?.then(() => setTimeout(() => draw(last), PAUSE));
    },
  };
}
