import { BARS, BRASS, CREAM, INK, type Bar } from "./bars";
import {
  borrowed,
  clips,
  filmOf,
  type CueId,
  type FilmId,
  type Plate,
} from "./clips";
import { drawLetter } from "./letters";
import { clamp, lerp, settle, smooth } from "./math";
import { locate, plan, stagger, type Rest } from "./track";

// Seven bars live in the page itself and follow its docks. A section declares a dock with
// `data-dock`, one `data-bar` slot per platform and, for pictures, a `data-frame` where the whole
// image would sit; the rest are attributes, so React state is all a demo needs to move the bars:
//
//   data-face   "live" (a slice of data-pic), "flat" or "word" (the letter in data-text)
//   data-tone   colours of flat and word faces: "own", "brass", "ink" or "cream"
//   data-cap    platform name on top
//   data-way    "row" for bars that lie down and "mark" for bars that only fit the logo
//   data-pill   key of the status shown on the bar
//   data-dim    grey, for a platform that is out
//   data-carry  the picture moves with a slot that CSS translates, instead of staying in the frame
//   data-own-frame  the slot gets the whole picture under its cap, not a slice of the shared one
//   data-tilt   degrees, for a bar that is falling over
//   data-stay   how much longer the bars rest there, in screens
//   data-view   on an empty element: the part of a drawn picture that nothing covers (scene.ts)
//
// Attributes on a slot win over the ones on its dock. Slots are measured on every frame, so CSS
// transitions and animations on them move the bars too.

type Kind = "live" | "flat" | "word";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Look {
  kind: Kind;
  pic: string;
  text: string;
  ground: string;
  color: string;
  key: string;
}

interface Dock {
  node: HTMLElement;
  slots: HTMLElement[];
  frame: HTMLElement | null;
}

interface Berth {
  slots: Rect[];
  /** How far CSS pushed each slot down from its place, for docks that carry the picture along. */
  sunk: number[];
  frame: Rect | null;
}

interface Runner extends Bar {
  node: HTMLElement;
  canvas: HTMLCanvasElement;
  ink: CanvasRenderingContext2D;
  pill: HTMLElement;
  look: Look | null;
  old: Look | null;
  home: HTMLElement | null;
  roll: number;
  wait: number;
  dim: number;
  tilt: number;
  swing: number;
  drawn: string;
  worn: string;
}

const ROLL = 0.46;
const RIPPLE = 0.045;
const HOLD = 0.17;
const CHUNK = 64;
/** Longest wait for the first picture before showing the bars without it. */
const PATIENCE = 3000;

const TONES: Record<string, (bar: Bar) => readonly [string, string]> = {
  own: ({ color, mark }) => [color, mark],
  brass: () => [BRASS, INK],
  ink: () => [INK, BRASS],
  cream: () => [CREAM, INK],
};

const mix = (a: Rect, b: Rect, t: number): Rect => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  w: lerp(a.w, b.w, t),
  h: lerp(a.h, b.h, t),
});

export class Engine {
  private readonly runners: Runner[];
  private readonly page: HTMLElement;
  private readonly watcher = new ResizeObserver(() => this.survey());
  private docks: Dock[] = [];
  private rests: Rest[] = [];
  private line = 0;
  private raf = 0;
  private last = 0;
  private begun = 0;
  private shown = false;
  private docked: HTMLElement | null = null;
  private ahead: HTMLElement | null = null;
  private unfolding: ReturnType<typeof setTimeout> | undefined;
  private edges: number[] = [];
  /** Grows when the page's fonts arrive, so letters drawn before that are drawn again. */
  private type = 0;
  calm = false;

  constructor(
    private readonly layer: HTMLElement,
    private readonly pills: Readonly<Record<string, string>>,
  ) {
    this.page = layer.parentElement!;
    this.runners = BARS.map((bar, i) => {
      const node = layer.children[i] as HTMLElement;
      const canvas = node.querySelector("canvas")!;
      return {
        ...bar,
        node,
        canvas,
        ink: canvas.getContext("2d")!,
        pill: node.querySelector<HTMLElement>("[data-pill-text]")!,
        look: null,
        old: null,
        home: null,
        roll: 1,
        wait: 0,
        dim: 0,
        tilt: 0,
        swing: 0,
        drawn: "",
        worn: "",
      };
    });
  }

  start() {
    this.watcher.observe(this.page);
    addEventListener("resize", this.survey);
    this.unfold();
    void document.fonts.ready.then(() => this.type++);
    this.begun = this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  stop() {
    clearTimeout(this.unfolding);
    cancelAnimationFrame(this.raf);
    this.watcher.disconnect();
    removeEventListener("resize", this.survey);
    delete document.documentElement.dataset.bars;
  }

  /** Lays out the sections below one at a time: all of them at once would freeze a slow phone. */
  private readonly unfold = () => {
    const folded = [
      ...this.page.querySelectorAll<HTMLElement>(
        ":scope > section:not([data-laid])",
      ),
    ];
    // Whoever is already halfway down needs everything above in its final place.
    const now = scrollY > 0 ? folded : folded.splice(0, this.raf ? 1 : 2);
    for (const section of now) section.dataset.laid = "";
    this.survey();
    if (now !== folded && folded.length)
      this.unfolding = setTimeout(this.unfold, 0);
    else this.page.dataset.settled = "";
  };

  /** Finds the docks and works out where along the page the bars rest in each one. */
  private readonly survey = () => {
    this.docks = [
      ...this.page.querySelectorAll<HTMLElement>("[data-laid] [data-dock]"),
    ]
      .filter((node) => node.offsetWidth > 0)
      .map((node) => ({
        node,
        slots: BARS.map(({ id }) =>
          node.querySelector<HTMLElement>(`[data-bar="${id}"]`)!,
        ),
        frame: node.querySelector<HTMLElement>("[data-frame]"),
      }));
    const head =
      parseFloat(getComputedStyle(this.page).getPropertyValue("--head")) || 0;
    const room = innerHeight - head;
    this.line = head + room / 2;
    const { top } = this.layer.getBoundingClientRect();
    const end =
      document.documentElement.scrollHeight -
      innerHeight -
      (scrollY + top) +
      this.line;
    // While one section fills the screen the bars stay in its dock; they travel while two share it.
    this.rests = plan(
      this.docks.map(({ node }) => {
        const box = node.getBoundingClientRect();
        const part = (node.closest("section") ?? node).getBoundingClientRect();
        const centre = box.top - top + box.height / 2;
        const hold = room * HOLD;
        return {
          from: Math.min(centre - hold, part.top - top + room / 2),
          to:
            Math.max(centre + hold, part.bottom - top - room / 2) +
            room * (Number(node.dataset.stay) || 0),
        };
      }),
      end,
    );
  };

  private measure({ node, slots, frame }: Dock, origin: DOMRect): Berth {
    const at = (node: HTMLElement): Rect => {
      const box = node.getBoundingClientRect();
      return {
        x: box.left - origin.left,
        y: box.top - origin.top,
        w: box.width,
        h: box.height,
      };
    };
    const rects = slots.map(at);
    const top = node.dataset.carry === undefined ? null : at(node).y;
    return {
      slots: rects,
      sunk: rects.map(({ y }, i) =>
        top === null ? 0 : y - top - slots[i].offsetTop,
      ),
      frame: frame && at(frame),
    };
  }

  private look({ node }: Dock, slot: HTMLElement, bar: Bar): Look {
    const kind = (slot.dataset.face ?? node.dataset.face ?? "flat") as Kind;
    const pic =
      kind === "live" ? (slot.dataset.pic ?? node.dataset.pic ?? "") : "";
    const text = kind === "word" ? (slot.dataset.text ?? "") : "";
    const tone = slot.dataset.tone ?? node.dataset.tone ?? "own";
    const [ground, color] = TONES[tone](bar);
    return {
      kind,
      pic,
      text,
      ground,
      color,
      key: `${kind}|${pic}|${text}|${ground}`,
    };
  }

  private show(pic: string) {
    const film = filmOf(pic);
    const picture = film ? clips()?.film(film[0]) : borrowed(pic);
    return picture?.get() ?? null;
  }

  private readonly frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.docks.length) return;
    if (!this.docks[0].node.isConnected) this.survey();

    const origin = this.layer.getBoundingClientRect();
    const place = locate(this.rests, this.line - origin.top);
    const t = this.calm ? Math.round(place.t) : place.t;
    const from = this.docks[place.at];
    const to = this.docks[place.next];
    const a = this.measure(from, origin);
    const b = t > 0 ? this.measure(to, origin) : a;
    const wanted = new Map<FilmId, CueId | null>();
    const plates = new Map<string, Plate | null>();

    const jobs = this.runners.map((bar, i) => {
      const k = smooth(stagger(t, i / (BARS.length - 1)));
      const dock = k < 0.5 ? from : to;
      const slot = dock.slots[i];
      const rect = mix(a.slots[i], b.slots[i], k);
      this.dress(bar, dock, slot, i, dt);
      for (const look of [bar.look, bar.roll < 1 ? bar.old : null]) {
        if (!look?.pic || plates.has(look.pic)) continue;
        plates.set(look.pic, null);
        for (const clip of borrowed(look.pic)?.needs ?? [look.pic]) {
          const film = filmOf(clip);
          if (film) wanted.set(film[0], film[1]);
        }
      }
      const cap =
        dock.node.dataset.cap === undefined
          ? 0
          : (bar.node.firstElementChild as HTMLElement).offsetHeight;
      const own = slot.dataset.ownFrame !== undefined;
      const shared =
        a.frame && b.frame ? mix(a.frame, b.frame, k) : (b.frame ?? a.frame);
      const sunk = lerp(a.sunk[i], b.sunk[i], k);
      const frame = own
        ? { ...rect, y: rect.y + cap, h: rect.h - cap }
        : shared && { ...shared, y: shared.y + sunk };
      return { bar, slot, rect, frame, cap };
    });

    // The next dock's picture starts loading while the bars are still on their way.
    const ahead = this.docks[Math.min(place.at + 1, this.docks.length - 1)];
    if (ahead.node !== this.ahead) {
      this.ahead = ahead.node;
      this.show(ahead.node.dataset.pic ?? "");
    }

    clips()?.run(wanted, this.calm);
    for (const pic of plates.keys()) plates.set(pic, this.show(pic));

    const window = {
      top: -origin.top - 80,
      bottom: -origin.top + innerHeight + 80,
    };
    this.edges = [];
    for (const job of jobs) this.place(job, plates, window);

    const here = t < 0.02 ? from.node : t > 0.98 ? to.node : null;
    if (here !== this.docked) {
      this.docked?.removeAttribute("data-docked");
      here?.setAttribute("data-docked", "");
      this.docked = here;
    }
    if (!this.shown) {
      const waiting = [...plates.values()].some((entry) => !entry);
      if (!waiting || now - this.begun > PATIENCE) {
        this.shown = true;
        document.documentElement.dataset.bars = "on";
      }
    }
  };

  /** Advances everything about a bar that takes time: the rolling face, the grey, the fall. */
  private dress(
    bar: Runner,
    dock: Dock,
    slot: HTMLElement,
    order: number,
    dt: number,
  ) {
    const look = this.look(dock, slot, bar);
    if (look.key !== bar.look?.key) {
      bar.old = bar.look;
      bar.look = look;
      bar.roll = bar.old && !this.calm ? 0 : 1;
      // A change inside a dock ripples along the bars; on a trip the scroll staggers them already.
      bar.wait = bar.home === dock.node ? order * RIPPLE : 0;
    } else bar.look = look;
    bar.home = dock.node;
    if (bar.wait > 0) bar.wait -= dt;
    else if (bar.roll < 1) bar.roll = Math.min(1, bar.roll + dt / ROLL);

    const dim = slot.dataset.dim === undefined ? 0 : 1;
    bar.dim = this.calm
      ? dim
      : clamp(bar.dim + Math.sign(dim - bar.dim) * dt * 5);

    const tilt = Number(slot.dataset.tilt) || 0;
    if (this.calm) bar.tilt = tilt;
    else {
      bar.swing += ((tilt - bar.tilt) * 120 - bar.swing * 13) * dt;
      bar.tilt += bar.swing * dt;
      if (Math.abs(tilt - bar.tilt) + Math.abs(bar.swing) < 0.02) {
        bar.tilt = tilt;
        bar.swing = 0;
      }
    }

    const pill = slot.dataset.pill ?? dock.node.dataset.pill ?? "";
    const cap = dock.node.dataset.cap !== undefined;
    const way = dock.node.dataset.way ?? "";
    const worn = `${pill}|${cap}|${way}`;
    if (worn === bar.worn) return;
    bar.worn = worn;
    bar.node.dataset.pill = pill;
    bar.node.dataset.way = way;
    bar.node.toggleAttribute("data-cap", cap);
    if (pill) bar.pill.textContent = this.pills[pill] ?? "";
  }

  /** Bars that touch are measured a hair apart; rounding each edge alone would open a seam. */
  private readonly meet = (edge: number) => {
    const near = this.edges.find((other) => Math.abs(other - edge) < 0.1);
    if (near === undefined) this.edges.push(edge);
    return near ?? edge;
  };

  private place(
    {
      bar,
      slot,
      rect,
      frame,
      cap,
    }: {
      bar: Runner;
      slot: HTMLElement;
      rect: Rect;
      frame: Rect | null;
      cap: number;
    },
    plates: ReadonlyMap<string, Plate | null>,
    window: { top: number; bottom: number },
  ) {
    const { node, look, old } = bar;
    if (!look) return;
    const grid = devicePixelRatio || 1;
    const snap = (value: number) => Math.round(value * grid) / grid;
    const x = snap(this.meet(rect.x));
    const y = snap(rect.y);
    const w = Math.max(0, snap(this.meet(rect.x + rect.w)) - x);
    const h = Math.max(0, snap(rect.y + rect.h) - y);
    const turn =
      Math.abs(bar.tilt) > 0.01 ? ` rotate(${bar.tilt.toFixed(2)}deg)` : "";
    node.style.transform = `translate3d(${x}px,${y}px,0)${turn}`;
    node.style.transformOrigin = bar.tilt > 0 ? "100% 100%" : "0 100%";
    node.style.width = `${w}px`;
    node.style.height = `${h}px`;
    if (slot.dataset.tilt !== undefined)
      slot.style.setProperty("--tilt", `${bar.tilt.toFixed(2)}deg`);
    if (w < 1 || h < 1 || y > window.bottom || y + h < window.top) return;

    const stamp = look.pic ? (plates.get(look.pic)?.stamp ?? 0) : 0;
    const before =
      old?.pic && bar.roll < 1 ? (plates.get(old.pic)?.stamp ?? 0) : 0;
    const picture =
      (look.kind === "live" || (bar.roll < 1 && old?.kind === "live")) && frame
        ? [frame.x - x, frame.y - y, frame.w, frame.h]
            .map((n) => n.toFixed(1))
            .join()
        : "";
    const drawn = [
      w,
      h,
      cap,
      look.key,
      bar.roll,
      bar.dim,
      stamp,
      before,
      picture,
      look.text && this.type,
    ].join("|");
    if (drawn === bar.drawn) return;
    bar.drawn = drawn;

    const { canvas, ink } = bar;
    const ratio = Math.min(grid, look.kind === "live" ? 1.5 : 2);
    const need = (size: number) => Math.ceil((size * ratio) / CHUNK) * CHUNK;
    const [cw, ch] = [need(w), need(h)];
    if (
      canvas.width < cw ||
      canvas.height < ch ||
      canvas.width > cw * 2 ||
      canvas.height > ch * 2 ||
      canvas.dataset.ratio !== String(ratio)
    ) {
      canvas.width = cw;
      canvas.height = ch;
      canvas.dataset.ratio = String(ratio);
      canvas.style.width = `${cw / ratio}px`;
      canvas.style.height = `${ch / ratio}px`;
    }
    ink.setTransform(ratio, 0, 0, ratio, 0, 0);
    const box = { x, y, w, h, top: cap };
    const k = settle(clamp(bar.roll));
    if (k < 1 && old) this.paint(ink, bar, old, box, frame, plates, -k * h);
    this.paint(ink, bar, look, box, frame, plates, old ? (1 - k) * h : 0);
    if (bar.dim > 0) {
      ink.globalCompositeOperation = "saturation";
      ink.fillStyle = `rgb(0 0 0 / ${bar.dim})`;
      ink.fillRect(0, 0, w, h);
      ink.globalCompositeOperation = "source-over";
      ink.fillStyle = `rgb(23 17 10 / ${bar.dim * 0.42})`;
      ink.fillRect(0, 0, w, h);
    }
  }

  private paint(
    ink: CanvasRenderingContext2D,
    bar: Bar,
    look: Look,
    { x, y, w, h, top }: Rect & { top: number },
    frame: Rect | null,
    plates: ReadonlyMap<string, Plate | null>,
    shift: number,
  ) {
    ink.save();
    ink.translate(0, shift);
    ink.fillStyle = look.kind === "live" ? bar.color : look.ground;
    ink.fillRect(0, 0, w, h);
    const picture = look.kind === "live" && plates.get(look.pic);
    // Bars sit on whole pixels and frames do not, so half a pixel more hides the ground color.
    if (picture && frame)
      ink.drawImage(
        picture.source,
        frame.x - x - 0.5,
        frame.y - y - 0.5,
        frame.w + 1,
        frame.h + 1,
      );
    if (look.text) drawLetter(ink, look, { w, h, top });
    ink.restore();
  }
}
