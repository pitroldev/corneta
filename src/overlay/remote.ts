/** The preview of an overlay drawn by the streamer's code: the very page of OBS, inside the app. */
import type { Problem } from "./code/protocol";
import type { StreamCounter } from "./counter";
import type { MediaSource } from "./media";
import type { Preview, Replay } from "./preview";
import type { OverlaySettings } from "./settings";

export type AppWord =
  | {
      do: "update";
      settings: OverlaySettings;
      counters?: readonly StreamCounter[];
    }
  | { do: "replay"; options?: Replay }
  | { do: "exit" }
  | { do: "file"; file: string; blob: Blob | null };
export type PageWord =
  | { did: "ready" }
  /** Code starts from nothing. */
  | { did: "start" }
  | { did: "ask"; file: string }
  | { did: "fail"; problem: Problem };

/** Told apart from whatever else a window may hear. */
export interface Letter<T> {
  corneta: T;
}
export const letterIn = <T>(data: unknown): T | undefined =>
  data && typeof data === "object" && "corneta" in data
    ? (data as Letter<T>).corneta
    : undefined;

/** The page only draws the overlays, so that is all it hears about. */
const overlaysOnly = (settings: OverlaySettings): OverlaySettings =>
  Object.fromEntries(
    Object.entries(settings).filter(([key]) => key.startsWith("overlay")),
  );

/** Half of a word is no code, so the page waits for whoever is typing it. */
const TYPING_MS = 350;

export interface PageOptions {
  /** Where the streamer's own pictures come from. */
  media: MediaSource;
  onReady(): void;
  /** The code starts over, and with it whatever was wrong. */
  onStart(): void;
  onProblem(problem: Problem): void;
}

/** Shows the page at `address` in `frame`, following what the app tells it. */
export function mountPage(
  frame: HTMLIFrameElement,
  address: string,
  { media, onReady, onStart, onProblem }: PageOptions,
): Preview {
  let latest: Extract<AppWord, { do: "update" }> | null = null;
  /** Asked for before the page was there to hear it. */
  let early: AppWord | null = null;
  let ready = false;
  let typing: ReturnType<typeof setTimeout> | undefined;
  const tell = (word: AppWord) => {
    const letter: Letter<AppWord> = { corneta: word };
    if (ready) frame.contentWindow?.postMessage(letter, "*");
  };
  const tellLatest = () => {
    clearTimeout(typing);
    typing = undefined;
    if (latest) tell(latest);
  };
  const hear = ({ source, data }: MessageEvent) => {
    if (source !== frame.contentWindow) return;
    const word = letterIn<PageWord>(data);
    switch (word?.did) {
      case "ready":
        ready = true;
        onReady();
        tellLatest();
        if (early) tell(early);
        early = null;
        return;
      case "start":
        return onStart();
      case "fail":
        return onProblem(word.problem);
      case "ask": {
        const { file } = word;
        return void media(file)
          .catch(() => null)
          .then((blob) => tell({ do: "file", file, blob }));
      }
    }
  };
  addEventListener("message", hear);
  frame.src = address;
  return {
    update(given, counters) {
      const settings = overlaysOnly(given);
      const typed =
        latest && latest.settings.overlayCode !== settings.overlayCode;
      latest = { do: "update", settings, counters };
      if (typed || typing) {
        clearTimeout(typing);
        typing = setTimeout(tellLatest, TYPING_MS);
      } else tellLatest();
    },
    replay(options) {
      if (typing) tellLatest();
      if (ready) tell({ do: "replay", options });
      else early = { do: "replay", options };
    },
    exit() {
      if (typing) tellLatest();
      tell({ do: "exit" });
    },
    remove() {
      clearTimeout(typing);
      removeEventListener("message", hear);
    },
  };
}
