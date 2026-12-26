/** What an overlay and the frame that runs the streamer's code tell each other. */
import type { Locale } from "../../lib/i18n/locale";
import type { ChatDelete, ChatMessage, StreamAlert } from "../../lib/types";
import type { StreamCounter } from "../counter";
import type { Surface } from "../look";
import type { Coded, Motion, Place, Wear } from "./options";

export interface ChatRules {
  max: number;
  /** Zero keeps messages until newer ones push them out. */
  fadeSecs: number;
  badges: boolean;
}

/** What can change without starting over. */
export interface Dress {
  css: string;
  wear: Wear;
  place: Place;
}
/** A page with everything filled in that does not depend on who appears in it. */
export interface Scene extends Dress {
  use: Coded["use"];
  surface: Surface;
  lang: Locale;
  html: string;
  js: string;
  motion: Motion;
  chat?: ChatRules;
  /** Keeps the sounds of the code out of a preview. */
  quiet: boolean;
}

export interface Line {
  /** Names the line between the two sides; messages may come without an id. */
  key: number;
  message: ChatMessage;
  /** Milliseconds since it reached the chat, which fading counts from. */
  age: number;
  /** Seen before, so it must not come in again. */
  still: boolean;
}

/** An alert with everything that was chosen for its kind. */
export interface ShownAlert {
  alert: StreamAlert;
  /** With the words still between braces, in the names of `vars`. */
  phrase: string;
  vars: Record<"name" | "amount" | "item", string>;
  note: string;
  emoji: string;
  color: string;
  picture?: { data: Blob; kind: "image" | "video" };
  /** From 0 to 1, when the sound of the alert is the one of its video. */
  volume?: number;
  /** How long it stays. */
  seconds: number;
}

export type Order =
  | { do: "start"; scene: Scene }
  | { do: "dress"; dress: Dress }
  | { do: "lines"; lines: Line[] }
  /** `event` is what a moderator did; without one the lines are just gone. */
  | { do: "drop"; keys: number[]; event?: ChatDelete }
  /** `again` takes down what is up first, for them to come in on an empty screen. */
  | { do: "counters"; counters: readonly StreamCounter[]; again?: boolean }
  | { do: "alert"; shown: ShownAlert }
  | { do: "highlight"; message: ChatMessage }
  | { do: "leave" };

export interface Problem {
  kind: "script" | "missing" | "blocked";
  /** What the browser said, or the address that did not come. */
  text: string;
  /** A line of the JS tab. */
  line?: number;
}
export type Word =
  /** The code is running and the first thing to show can come. */
  | { did: "start" }
  | { did: "show" }
  | { did: "leave" }
  | { did: "fail"; problem: Problem };
