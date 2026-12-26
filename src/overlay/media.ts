/** Pictures and sounds the streamer brought, by the names Corneta gives to its copies. */
const TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  webm: "video/webm",
  mp4: "video/mp4",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  wav: "audio/wav",
} as const;

export type MediaKind = "image" | "video" | "audio";

export function mediaType(file: unknown): string | undefined {
  if (typeof file !== "string") return undefined;
  const ext = file.match(/^[\da-f]{32}\.(\w{3,4})$/)?.[1];
  return ext && ext in TYPES ? TYPES[ext as keyof typeof TYPES] : undefined;
}

export const mediaKind = (file: unknown): MediaKind | undefined =>
  mediaType(file)?.split("/")[0] as MediaKind | undefined;

/** Whether a WebM has transparency, which the element AlphaMode tells in its header. */
export async function isSeeThrough(video: Blob): Promise<boolean> {
  const header = new Uint8Array(await video.slice(0, 65536).arrayBuffer());
  const alphaMode = [0x53, 0xc0, 0x81, 1];
  return header.some((_, at) =>
    alphaMode.every((byte, next) => header[at + next] === byte),
  );
}

export interface OwnFile {
  /** The name of Corneta's copy, made from its content. */
  file: string;
  /** What the streamer called it. */
  name: string;
}

const variable = (file: string) => `--file-${file.replace(".", "-")}`;

/** Shows the streamer's picture on `node` once the page knows where it is. */
export function ownPicture<T extends HTMLElement>(node: T, file: string): T {
  node.style.setProperty("--own", `var(${variable(file)})`);
  return node;
}

const hung = new WeakMap<HTMLElement, Set<string>>();

/** Tells everything inside `root` where the pictures of a look are. */
export function hangPictures(
  root: HTMLElement,
  files: readonly string[],
  open: (file: string) => string | Promise<string | null>,
): void {
  const known = hung.get(root) ?? new Set();
  hung.set(root, known);
  for (const file of files) {
    if (!file || known.has(file)) continue;
    known.add(file);
    void Promise.resolve(open(file)).then((address) => {
      if (address) root.style.setProperty(variable(file), `url("${address}")`);
      else known.delete(file);
    });
  }
}

/** Reads a file: a page asks the server and the preview asks the app. */
export type MediaSource = (file: string) => Promise<Blob | null>;

export interface Shelf {
  read: MediaSource;
  /** Reads these ahead of time, so no alert waits for its picture, and forgets the others. */
  keep(files: string[]): void;
  /** An address for a single use, which makes a GIF start over. */
  open(file: string): Promise<string | null>;
  close(address: string): void;
}

const inline = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** `inlineImages` is for the app's own window, whose policy refuses pictures from a blob. */
export function createShelf(
  read: MediaSource,
  { inlineImages = false } = {},
): Shelf {
  const blobs = new Map<string, Promise<Blob | null>>();
  const load = (file: string) => {
    const known = blobs.get(file);
    if (known) return known;
    const blob = read(file)
      .catch(() => null)
      .then((found) => {
        // A file that failed once gets another chance on the next alert.
        if (!found) blobs.delete(file);
        return found;
      });
    blobs.set(file, blob);
    return blob;
  };
  return {
    read: load,
    keep(files) {
      for (const file of [...blobs.keys()])
        if (!files.includes(file)) blobs.delete(file);
      files.forEach((file) => void load(file));
    },
    async open(file) {
      const blob = await load(file);
      if (!blob) return null;
      return inlineImages && mediaKind(file) === "image"
        ? inline(blob)
        : URL.createObjectURL(blob);
    },
    close: (address) => URL.revokeObjectURL(address),
  };
}
