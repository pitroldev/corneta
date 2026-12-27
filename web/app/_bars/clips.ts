// The pictures the bars are cut from. Every source is copied to a plate first: seven bars read the
// same frame, and a seeking video still has something to show.

const FILM_IDS = ["caio", "nina", "game"] as const;

export type FilmId = (typeof FILM_IDS)[number];

export type FilmMedia = Record<FilmId, { video: string; still: string }>;

export interface Plate {
  source: HTMLCanvasElement;
  /** Grows with every new frame. */
  stamp: number;
}

/** A picture that a demo makes out of footage and drawings. */
export interface Lent {
  /** Footage that plays while the picture is on a bar, like "game.win". */
  readonly needs: readonly string[];
  /** The picture as it is now. Bars ask for it on every frame in which they show it. */
  get(): Plate | null;
}

const lent = new Map<string, Lent>();

/** Puts a picture within reach of the bars under a name, until the demo takes it back. */
export function lend(name: string, picture: Lent) {
  lent.set(name, picture);
  return () => {
    if (lent.get(name) === picture) lent.delete(name);
  };
}

export const borrowed = (name: string) => lent.get(name) ?? null;

export interface Cue {
  /** Part of the clip to show, in seconds. */
  from: number;
  to: number;
  /** The moment that stands for the part when nothing may move; without one, the still does. */
  peak?: number;
  /** Plays once and holds the last frame instead of looping. */
  once?: boolean;
}

export const CUES = {
  /** Nina on air, there and back. */
  sitting: { from: 0, to: 3.7 },
  /** Nina puts the headphones away and leaves the chair empty. */
  leaving: { from: 3.8, to: 7.6, once: true },
  /** The game: sword against a mosquito the size of a bed. */
  fight: { from: 0, to: 4.9, peak: 2 },
  /** The flip-flop settles it. */
  win: { from: 5.05, to: 11.05 },
  /** The mosquito settles it. */
  fall: { from: 11.2, to: 15.2, peak: 13.2 },
} satisfies Record<string, Cue>;

export type CueId = keyof typeof CUES;

/** "nina.leaving" is a clip and the part of it to play. */
export function filmOf(pic: string): readonly [FilmId, CueId | null] | null {
  const [name, cue] = pic.split(".");
  const id = FILM_IDS.find((film) => film === name);
  if (!id) return null;
  return [id, cue && cue in CUES ? (cue as CueId) : null];
}

const WIDTH = 1280;
const HEIGHT = 720;

class Film {
  private readonly plate: Plate;
  private readonly ink: CanvasRenderingContext2D;
  private readonly video: HTMLVideoElement;
  private cue: CueId | null = null;
  private last = -1;
  private blocked = false;
  ready = false;

  constructor(
    private readonly media: FilmMedia[FilmId],
    private readonly moving: boolean,
  ) {
    const source = document.createElement("canvas");
    source.width = WIDTH;
    source.height = HEIGHT;
    this.plate = { source, stamp: 0 };
    this.ink = source.getContext("2d", { alpha: false })!;
    const still = new Image();
    still.src = media.still;
    void still
      .decode()
      .then(() => {
        if (!this.ready) this.copy(still);
      })
      .catch(() => {});
    const video = (this.video = document.createElement("video"));
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "auto";
    video.disableRemotePlayback = true;
  }

  private copy(from: CanvasImageSource) {
    this.ink.drawImage(from, 0, 0, WIDTH, HEIGHT);
    this.plate.stamp++;
    this.ready = true;
  }

  private open() {
    if (!this.video.src) this.video.src = this.media.video;
  }

  play(cue: CueId | null) {
    const { video } = this;
    if (!this.moving || this.blocked) return;
    this.open();
    if (cue !== this.cue) {
      this.cue = cue;
      video.currentTime = cue ? CUES[cue].from : 0;
    }
    const part: Cue | null = cue && CUES[cue];
    if (part && video.currentTime >= part.to) {
      if (part.once) {
        if (!video.paused) video.pause();
        return;
      }
      video.currentTime = part.from;
    }
    if (video.paused && !video.ended)
      void video.play().catch((error: unknown) => {
        // Low-power modes refuse to play by themselves; the still stays up.
        if (error instanceof DOMException && error.name === "NotAllowedError")
          this.blocked = true;
      });
  }

  /** Shows one frame of the part, for visitors who asked for no motion. */
  hold(cue: CueId | null) {
    this.stop();
    if (!this.moving || !cue || cue === this.cue) return;
    const { from, to, peak }: Cue = CUES[cue];
    if (peak === undefined && !this.video.src) return;
    this.open();
    this.cue = cue;
    this.video.currentTime = peak ?? (from + to) / 2;
  }

  /** Plays the part from its first frame, even when it was already on. */
  async rewind(cue: CueId) {
    const { video } = this;
    // It follows a press, and after one even a low-power mode lets the clip play.
    this.blocked = false;
    this.play(cue);
    if (!video.src || !video.readyState) return;
    video.currentTime = CUES[cue].from;
    await new Promise((done) =>
      video.addEventListener("seeked", done, { once: true }),
    );
  }

  stop() {
    if (!this.video.paused) this.video.pause();
  }

  get(): Plate | null {
    const { video } = this;
    if (
      video.readyState >= 2 &&
      !video.seeking &&
      video.currentTime !== this.last
    ) {
      this.last = video.currentTime;
      this.copy(video);
    }
    return this.ready ? this.plate : null;
  }

  drop() {
    this.stop();
    this.video.removeAttribute("src");
    this.video.load();
  }
}

interface Wish {
  films: ReadonlyMap<FilmId, CueId | null>;
  /** Plays even for visitors who asked for no motion: they pressed something that needs it. */
  evenCalm: boolean;
}

/** Opens each clip the first time a bar asks for it. */
export class Clips {
  private readonly films = new Map<FilmId, Film>();
  private readonly wishes = new Set<Wish>();
  private readonly moving: boolean;

  constructor(private readonly media: FilmMedia) {
    const link = navigator as Navigator & {
      connection?: { saveData?: boolean };
    };
    this.moving = !link.connection?.saveData;
  }

  film(id: FilmId) {
    let film = this.films.get(id);
    if (!film) {
      film = new Film(this.media[id], this.moving);
      this.films.set(id, film);
    }
    return film;
  }

  /** Keeps footage going for something besides the bars, until it is let go. */
  want(pics: readonly string[], evenCalm = false) {
    const wish: Wish = {
      films: new Map(pics.map((pic) => filmOf(pic)!)),
      evenCalm,
    };
    this.wishes.add(wish);
    return () => {
      this.wishes.delete(wish);
    };
  }

  /** Plays what is on screen and pauses everything else. */
  run(wanted: Map<FilmId, CueId | null>, calm: boolean) {
    const moving = new Set<FilmId>();
    for (const { films, evenCalm } of this.wishes)
      for (const [id, cue] of films) {
        if (evenCalm) moving.add(id);
        if (evenCalm || !wanted.has(id)) wanted.set(id, cue);
      }
    for (const [id, cue] of wanted) {
      const film = this.film(id);
      if (calm && !moving.has(id)) film.hold(cue);
      else film.play(cue);
    }
    for (const [id, film] of this.films) if (!wanted.has(id)) film.stop();
  }

  close() {
    for (const film of this.films.values()) film.drop();
    this.films.clear();
  }
}

let shared: Clips | null = null;

/** The clips of the page, once the bars are running. */
export const clips = () => shared;

export function openClips(media: FilmMedia) {
  const opened = (shared = new Clips(media));
  return () => {
    opened.close();
    if (shared === opened) shared = null;
  };
}
