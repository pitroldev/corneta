const REDUCED = "(prefers-reduced-motion: reduce)";

/** Whether things on the page may move by themselves. */
class Motion {
  private readonly listeners = new Set<() => void>();
  private readonly media =
    typeof matchMedia === "undefined" ? null : matchMedia(REDUCED);
  /** The visitor's own choice wins over the system setting. */
  private wish: boolean | null = null;

  constructor() {
    this.media?.addEventListener("change", () => this.tell());
  }

  private tell() {
    for (const listener of this.listeners) listener();
  }

  readonly calm = () => this.wish ?? this.media?.matches ?? false;

  setCalm(calm: boolean) {
    this.wish = calm;
    this.tell();
  }

  readonly watch = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
}

let shared: Motion | null = null;

export const motion = () => (shared ??= new Motion());
