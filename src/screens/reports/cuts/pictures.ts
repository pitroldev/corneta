import { createStillVideo } from "../../../lib/stillVideo";

/** Enough for the widest one on a screen with twice the pixels. */
const WIDTH = 240;
/** A long list seen twice, at some ten kilobytes each. */
const KEPT = 240;

export interface PictureSource {
  take: (path: string, seconds: number, signal: AbortSignal) => Promise<string>;
  /** Lets go of the open file. */
  release: () => Promise<void>;
}

interface Order {
  key: string;
  path: string;
  seconds: number;
  resolve: (picture: string) => void;
  reject: (reason: unknown) => void;
  signal: AbortSignal;
}

/**
 * Takes small pictures out of the recordings, one at a time. Nothing is taken while it is on hold,
 * because a drag or a playback needs the disk and the decoder more.
 */
export function createPictureTaker({ take, release }: PictureSource) {
  const kept = new Map<string, string>();
  let orders: Order[] = [];
  const holds = new Set<symbol>();
  const gone = new AbortController();
  let open: string | undefined;
  let working = false;

  const keyOf = (path: string, seconds: number) =>
    `${Math.round(seconds * 10)}@${path}`;
  const letGo = async () => {
    open = undefined;
    await release();
  };

  async function work() {
    if (working) return;
    working = true;
    while (orders.length && !holds.size && !gone.signal.aborted) {
      // Finishing with the open file first saves opening it again.
      const next = orders.findIndex(({ path }) => path === open);
      const [order] = orders.splice(Math.max(0, next), 1);
      const { key, path, seconds, signal, resolve, reject } = order;
      if (signal.aborted) {
        reject(signal.reason);
        continue;
      }
      const known = kept.get(key);
      if (known) {
        resolve(known);
        continue;
      }
      try {
        open = path;
        const picture = await take(path, seconds, gone.signal);
        if (kept.size >= KEPT) kept.delete(kept.keys().next().value!);
        kept.set(key, picture);
        resolve(picture);
      } catch (reason) {
        await letGo();
        reject(reason);
      }
    }
    // An idle file would keep the replay server from serving another one.
    if (open !== undefined && !orders.length) await letGo();
    working = false;
    // Something may have been asked for while the file was being let go.
    if (orders.length && !holds.size && !gone.signal.aborted) void work();
  }

  return {
    peek: (path: string, seconds: number) => kept.get(keyOf(path, seconds)),
    read(path: string, seconds: number, signal: AbortSignal) {
      const key = keyOf(path, seconds);
      return new Promise<string>((resolve, reject) => {
        if (gone.signal.aborted) return reject(gone.signal.reason);
        orders.push({ key, path, seconds, resolve, reject, signal });
        void work();
      });
    },
    /** Returns what ends the hold. */
    hold() {
      const mark = Symbol("hold");
      holds.add(mark);
      return () => {
        if (holds.delete(mark)) void work();
      };
    },
    dispose() {
      gone.abort();
      for (const { reject } of orders) reject(gone.signal.reason);
      orders = [];
      if (!working && open !== undefined) void letGo();
    },
  };
}

export type PictureTaker = ReturnType<typeof createPictureTaker>;

export function recordingPictures(): PictureSource {
  const still = createStillVideo();
  const canvas = document.createElement("canvas");
  return {
    release: still.release,
    async take(path, seconds, signal) {
      await still.show(path, seconds, signal);
      const { videoWidth, videoHeight } = still.video;
      canvas.width = WIDTH;
      canvas.height = Math.max(
        1,
        Math.round((WIDTH * videoHeight) / videoWidth),
      );
      const pen = canvas.getContext("2d");
      if (!pen) throw new Error("Canvas unavailable");
      pen.imageSmoothingQuality = "high";
      pen.drawImage(still.video, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/jpeg", 0.75);
    },
  };
}
