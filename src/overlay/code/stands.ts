/** Pages that show one thing each: an alert, or a message in the spotlight. */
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
import type { Order } from "./protocol";

/** A library that takes longer than this does not hold the alert, its sound and its time. */
const PATIENCE = 3000;
/** Longer than any way out the page waits for. */
const FAREWELL = 1600;

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export interface Stand {
  /** Resolves once it is on the screen, or when there is no more time to wait. */
  up: Promise<void>;
  /** True when the change fits in the page that is up. */
  dress(coded: Coded): boolean;
  leave(): Promise<void>;
  close(): void;
}

export interface Stands {
  raise(coded: Coded, order: Order, quiet?: boolean): Stand;
  /** Has a page waiting for the next one, or lets it go. */
  keepReady(on: boolean): void;
}

export function createStands(surface: Surface, setting: Setting): Stands {
  let spare: Frame | null = null;
  let ready = false;
  const prepare = () => {
    if (!ready || spare) return;
    spare = openFrame(setting);
    spare.box.style.visibility = "hidden";
  };
  return {
    keepReady(on) {
      ready = on;
      if (on) return prepare();
      spare?.close();
      spare = null;
    },
    raise(coded, order, quiet = setting.quiet) {
      const frame = spare ?? openFrame(setting);
      spare = null;
      const scene = sceneOf(coded, surface, { ...setting, quiet });
      const core = coreOf(scene);
      frame.box.style.visibility = "";
      placeFrame(frame.box, coded.use, coded.place);
      const heard = (did: "show" | "leave") =>
        new Promise<void>((resolve) => {
          const { hear } = frame;
          frame.hear = (word) => {
            hear(word);
            if (word.did === did) resolve();
          };
        });
      const [shown, gone] = [heard("show"), heard("leave")];
      frame.send({ do: "start", scene });
      frame.send(order);
      const close = () => {
        frame.close();
        prepare();
      };
      return {
        up: Promise.race([shown, wait(PATIENCE)]),
        close,
        dress(next) {
          const changed = sceneOf(next, surface, { ...setting, quiet });
          if (coreOf(changed) !== core) return false;
          placeFrame(frame.box, next.use, next.place);
          frame.send(dressOf(changed));
          return true;
        },
        async leave() {
          frame.send({ do: "leave" });
          await Promise.race([gone, wait(FAREWELL)]);
          close();
        },
      };
    },
  };
}
