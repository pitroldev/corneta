/** The page OBS opens for each overlay; the app draws the same modules in its preview. */
import type { ChatDelete, ChatMessage, StreamAlert } from "../lib/types";
import { createAlerts, KINDS } from "./alerts";
import { createChat } from "./chat";
import { wearCss } from "./code/css";
import { codeDraws, extraCss } from "./code/options";
import {
  createCodedChat,
  createCodedCounter,
  createCodedHighlight,
} from "./code/views";
import { createCounter, type StreamCounter } from "./counter";
import { loadFonts, needsFontFiles } from "./fonts";
import { createHighlight } from "./highlight";
import { filesOf, SURFACES, type Surface } from "./look";
import { createShelf, hangPictures } from "./media";
import { answerApp } from "./remotePage";
import { sampleAlert, sampleChat } from "./samples";
import {
  alertOptions,
  chatOptions,
  counterOptions,
  highlightOptions,
  isOff,
  looksIn,
  pinnedOptions,
  type OverlaySettings,
} from "./settings";
import { localeOf, wordsIn } from "./words";

const query = new URLSearchParams(location.search);
/** A development build serves the page from Vite, away from the server that has the sockets. */
const host = import.meta.env.DEV
  ? (query.get("host") ?? location.host)
  : location.host;
/** Shown inside the app, which says what to draw instead of the server. */
const preview = query.get("preview") === "1";
const named = import.meta.env.DEV || preview ? query.get("surface") : null;
const surface: Surface =
  SURFACES.find((name) => name === (named ?? location.pathname.slice(1))) ??
  "chat";
const pinned = pinnedOptions(surface, query);
const lang = localeOf(
  (preview && query.get("lang")) || document.documentElement.lang,
);
const demo = query.get("demo") === "1";
const setting = { host: document.body, lang };

type Style = OverlaySettings & { lang?: string };

/** The source stays in OBS, so the app can take the overlay off the screen and bring it back. */
let off = false;

const mediaAddress = (file: string) => `http://${host}/media/${file}`;

/** Opens the socket and keeps opening it: OBS stays up while Corneta comes and goes. */
function listen(
  path: string,
  handle: (frame: Record<string, unknown>) => void,
  gone?: () => void,
) {
  let retry = 0;
  const address = `ws://${host}/${path}?style=1${Object.keys(pinned).length ? "&pinned=1" : ""}`;
  (function connect() {
    const socket = new WebSocket(address);
    socket.onopen = () => (retry = 0);
    socket.onmessage = ({ data }) => {
      try {
        const frame: unknown = JSON.parse(data as string);
        if (frame && typeof frame === "object")
          handle(frame as Record<string, unknown>);
      } catch {
        /* A broken frame must not stop the next ones. */
      }
    };
    socket.onclose = () => {
      gone?.();
      retry = Math.min(retry + 1, 6);
      setTimeout(connect, 400 * retry);
    };
    socket.onerror = () => socket.close();
  })();
}

/**
 * What draws the overlay, dressed in the settings now and every time the app changes them. They come
 * first and say who draws: Corneta, or code of the streamer.
 */
function dressed<T, V extends { style(options: T): void }>(
  read: (settings: OverlaySettings) => T,
  create: (coded: boolean) => V,
) {
  let view: V | undefined;
  let coded = false;
  let last = "";
  function update(next: Style): V {
    const settings = { ...next, ...pinned };
    const draws = codeDraws(settings.overlayCode, surface);
    // The server writes the language into the page, so another one needs the page again. So does
    // another way of drawing, for each starts from an empty page.
    if (
      (next.lang && localeOf(next.lang) !== lang) ||
      (view && draws !== coded)
    ) {
      location.reload();
      return (view ??= create(draws));
    }
    off = isOff(settings, surface);
    document.body.style.setProperty("display", off ? "none" : "", "important");
    coded = draws;
    view ??= create(coded);
    const looks = looksIn(settings, surface);
    if (looks.some(needsFontFiles)) loadFonts();
    hangPictures(document.body, looks.flatMap(filesOf), mediaAddress);
    wearCss(extraCss(settings.overlayCode, surface));
    // Frames also arrive for the other overlays' settings; redrawing for those would blink.
    const options = read(settings);
    const seen = JSON.stringify(options);
    if (seen !== last) view.style(options);
    last = seen;
    return view;
  }
  return {
    get view() {
      return view ?? update({});
    },
    style(raw: unknown) {
      if (raw && typeof raw === "object") update(raw);
    },
  };
}

function startChat() {
  const page = dressed(chatOptions, (coded) =>
    coded ? createCodedChat(setting) : createChat(document.body, lang),
  );
  listen(
    "chat-ws",
    (frame) => {
      switch (frame.event) {
        case undefined:
          return page.view.push(frame as unknown as ChatMessage);
        case "style":
          return page.style(frame.data);
        case "snapshot":
          return page.view.snapshot(frame.data as ChatMessage[]);
        case "delete":
          return page.view.remove(frame.data as ChatDelete);
        case "reset":
          return page.view.reset();
      }
    },
    () => page.view.reset(),
  );
  if (!demo) return;
  const lines = sampleChat(wordsIn(lang));
  let i = 0;
  setInterval(
    () =>
      page.view.push({
        ...lines[i % lines.length]!,
        id: `demo-${i++}`,
        ts: Date.now(),
      }),
    2200,
  );
}

function startAlerts() {
  const shelf = createShelf(async (file) => {
    const answer = await fetch(mediaAddress(file));
    return answer.ok ? answer.blob() : null;
  });
  const page = dressed(alertOptions, () =>
    createAlerts(document.body, lang, shelf),
  );
  listen("alerts-ws", (frame) => {
    if (frame.event === "style") page.style(frame.data);
    // One that nobody sees would still make its sound.
    else if (!off) page.view.push(frame as unknown as StreamAlert);
  });
  if (!demo) return;
  const say = wordsIn(lang);
  let i = 0;
  setInterval(
    () => page.view.push(sampleAlert(KINDS[i++ % KINDS.length]!, say)),
    3200,
  );
}

function startHighlight() {
  const page = dressed(highlightOptions, (coded) =>
    coded ? createCodedHighlight(setting) : createHighlight(document.body),
  );
  const longest =
    Math.min(300, Math.max(0, parseInt(query.get("dur") ?? "", 10) || 0)) *
    1000;
  listen(
    "highlight-ws",
    (frame) => {
      if (frame.type === "style") page.style(frame.data);
      else if (frame.type === "clear") page.view.clear();
      else if (frame.type === "show" && frame.message) {
        const asked = Number(frame.durationMs) || 0;
        page.view.show(
          frame.message as ChatMessage,
          longest ? Math.min(longest, asked || longest) : asked,
        );
      }
    },
    () => page.view.clear(),
  );
}

function startCounter() {
  const page = dressed(counterOptions, (coded) =>
    coded ? createCodedCounter(setting) : createCounter(document.body),
  );
  // Corneta sends an empty picture when the overlays are turned off. If it stopped by accident,
  // viewers keep seeing the last number.
  listen("counter-ws", (frame) =>
    frame.type === "style"
      ? page.style(frame.data)
      : page.view.draw(frame.counters as StreamCounter[]),
  );
}

const start = {
  chat: startChat,
  alerts: startAlerts,
  highlight: startHighlight,
  counter: startCounter,
}[surface];
if (preview) answerApp(surface, lang);
else start();
