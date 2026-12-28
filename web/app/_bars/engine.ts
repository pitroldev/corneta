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
import {
  arrived,
  locate,
  plan,
  stagger,
  within,
  type Rest,
  type Span,
} from "./track";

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
//
// Where the page sets `--stacked`, nothing travels: a flight would cross the copy that sits between
// two demonstrations, so every dock gets seven bars of its own. They are painted a screen ahead,
// because a flick of the finger scrolls faster than a phone draws.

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

interface Dock extends Span {
  node: HTMLElement;
  /** The part of the page that its section takes. */
  section: Span;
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

/** Seven bars in a layer of their own. */
interface Crew {
  layer: HTMLElement;
  /** How far down the page the layer begins. */
  base: number;
  runners: Runner[];
  /** The dock they stay in, where nothing travels. */
  dock: HTMLElement | null;
  /** Whether the visitor has seen enough of that dock to call it theirs. */
  met: boolean;
  /** Painted for a dock that is out of sight: nothing else to do until it shows up. */
  posed: boolean;
}

/** Bars resting in `from` when `t` is 0, or on their way to `to`. */
interface Trip {
  crew: Crew;
  from: Dock;
  to: Dock;
  t: number;
  /** The dock that has its bars in place. */
  here: HTMLElement | null;
  /** Out of sight, where one picture is enough and no clip has to run. */
  far: boolean;
}

const ROLL = 0.46;
const RIPPLE = 0.045;
const HOLD = 0.17;
const CHUNK = 64;
/** Painted past the edges of a bar, which cuts it off: a scaled canvas fades where its paint ends. */
const BLEED = 1;
/** Longest wait for the first picture before showing the bars without it. */
const PATIENCE = 3000;
/** Bars this close to the screen are painted already. */
const NEAR = 80;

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
  private readonly crews: Crew[];
  private readonly page: HTMLElement;
  private readonly watcher = new ResizeObserver(() => this.survey());
  private docks: Dock[] = [];
  private rests: Rest[] = [];
  private line = 0;
  private raf = 0;
  private last = 0;
  private begun = 0;
  private shown = false;
  private stacked = false;
  private docked: ReadonlySet<HTMLElement> = new Set();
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
    this.crews = [this.enlist(layer)];
  }

  private enlist(layer: HTMLElement): Crew {
    const runners = BARS.map((bar, i): Runner => {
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
    return { layer, base: 0, runners, dock: null, met: false, posed: false };
  }

  /** One more crew, for a screen that shows more docks than it ever did. */
  private hire(): Crew {
    const layer = this.layer.cloneNode(true) as HTMLElement;
    this.crews.at(-1)!.layer.after(layer);
    const crew = this.enlist(layer);
    this.crews.push(crew);
    return crew;
  }

  /** Sends a crew to a dock as if it had always been there, or home without one. */
  private send(crew: Crew, dock: HTMLElement | null) {
    crew.dock = dock;
    crew.met = false;
    crew.layer.toggleAttribute("data-idle", !dock);
    crew.layer.dataset.at = dock?.dataset.dock ?? "";
    for (const bar of crew.runners) {
      bar.dim = bar.tilt = bar.swing = 0;
      bar.drawn = "";
    }
    this.wake(crew);
  }

  /** Bars that stay in a dock never leave its section: one that falls would cover the next one. */
  private seat(crew: Crew, { section }: Dock) {
    crew.base = Math.floor(section.top);
    crew.layer.style.top = `${crew.base}px`;
    crew.layer.style.height = `${Math.ceil(section.bottom) - crew.base}px`;
  }

  /** What the bars show next is simply there, instead of rolling over what they showed last. */
  private wake(crew: Crew) {
    crew.posed = false;
    for (const bar of crew.runners) {
      bar.look = bar.old = null;
      bar.roll = 1;
    }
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
    for (const { layer } of this.crews.splice(1)) layer.remove();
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
    const { top } = this.page.getBoundingClientRect();
    const span = (node: Element): Span => {
      const box = node.getBoundingClientRect();
      return { top: box.top - top, bottom: box.bottom - top };
    };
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
        section: span(node.closest("section") ?? node),
        ...span(node),
      }));
    const style = getComputedStyle(this.page);
    const stacked = style.getPropertyValue("--stacked").trim() === "1";
    if (stacked !== this.stacked) {
      this.stacked = stacked;
      for (const crew of this.crews) {
        this.send(crew, null);
        crew.base = 0;
        crew.layer.style.top = crew.layer.style.height = "";
      }
    }
    // Whoever got ready out of sight may be in the wrong place by now.
    for (const crew of this.crews) {
      crew.posed = false;
      const dock = this.docks.find(({ node }) => node === crew.dock);
      if (dock) this.seat(crew, dock);
    }
    if (stacked) return;
    const head = parseFloat(style.getPropertyValue("--head")) || 0;
    const room = innerHeight - head;
    this.line = head + room / 2;
    const end =
      document.documentElement.scrollHeight -
      innerHeight -
      (scrollY + top) +
      this.line;
    // While one section fills the screen the bars stay in its dock; they travel while two share it.
    const rest = ({ node, section, ...dock }: Dock): Rest => {
      const centre = (dock.top + dock.bottom) / 2;
      const hold = room * HOLD;
      return {
        from: Math.min(centre - hold, section.top + room / 2),
        to:
          Math.max(centre + hold, section.bottom - room / 2) +
          room * (Number(node.dataset.stay) || 0),
      };
    };
    this.rests = plan(this.docks.map(rest), end);
  };

  /** The one crew that goes from dock to dock with the scroll. */
  private travel(scroll: number): Trip {
    const [crew] = this.crews;
    crew.layer.removeAttribute("data-idle");
    const place = locate(this.rests, scroll);
    const t = this.calm ? Math.round(place.t) : place.t;
    const from = this.docks[place.at];
    const to = this.docks[place.next];
    const here = t < 0.02 ? from.node : t > 0.98 ? to.node : null;
    return { crew, from, to, t, here, far: false };
  }

  /** A crew for each dock up to a screen away; whoever is in one already stays there. */
  private stay(screen: Span): Trip[] {
    const soon = this.docks.filter((dock) =>
      within(dock, screen, screen.bottom - screen.top),
    );
    for (const crew of this.crews)
      if (crew.dock && !soon.some(({ node }) => node === crew.dock))
        this.send(crew, null);
    let sent = false;
    return soon.flatMap((dock) => {
      const { node } = dock;
      const far = !within(dock, screen, NEAR);
      let crew = this.crews.find((crew) => crew.dock === node);
      if (!crew) {
        // Getting two of them ready in the same frame would hold the page back.
        if (far && sent) return [];
        sent = true;
        crew = this.crews.find((crew) => !crew.dock) ?? this.hire();
        this.send(crew, node);
        this.seat(crew, dock);
      }
      if (crew.posed && !far) this.wake(crew);
      crew.met = !far && (crew.met || arrived(dock, screen));
      const to = this.docks[this.docks.indexOf(dock) + 1] ?? dock;
      return { crew, from: dock, to, t: 0, here: crew.met ? node : null, far };
    });
  }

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
    // Two parts of a clip are the same picture: the bars have nothing to roll from one to the other.
    const [picture] = filmOf(pic) ?? [pic];
    return {
      kind,
      pic,
      text,
      ground,
      color,
      key: `${kind}|${picture}|${text}|${ground}`,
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

    const origin = this.page.getBoundingClientRect();
    const screen = { top: -origin.top, bottom: -origin.top + innerHeight };
    const window = { top: screen.top - NEAR, bottom: screen.bottom + NEAR };
    const trips = this.stacked
      ? this.stay(screen)
      : [this.travel(this.line - origin.top)];
    const busy = trips.filter(({ crew }) => !crew.posed);
    const plates = new Map<string, Plate | null>();
    const onAir = new Set<string>();

    // Every size is read before anything is written: reading in between, the browser would lay the
    // page out again for each bar.
    const berths = busy.map(({ from, to, t }) => {
      const a = this.measure(from, origin);
      return [a, t > 0 ? this.measure(to, origin) : a] as const;
    });
    const moves = busy.flatMap(({ crew, from, to, t, far }, n) => {
      const [a, b] = berths[n];
      return crew.runners.map((bar, i) => {
        const k = smooth(stagger(t, i / (BARS.length - 1)));
        const dock = k < 0.5 ? from : to;
        const slot = dock.slots[i];
        this.dress(bar, dock, slot, i, dt, this.calm || far);
        for (const look of [bar.look, bar.roll < 1 ? bar.old : null]) {
          if (!look?.pic) continue;
          plates.set(look.pic, null);
          if (!far) onAir.add(look.pic);
        }
        return { crew, bar, dock, slot, a, b, i, k, far };
      });
    });
    const jobs = moves.map(({ crew, bar, dock, slot, a, b, i, k, far }) => {
      const rect = mix(a.slots[i], b.slots[i], k);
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
      return { base: crew.base, bar, slot, rect, frame, cap, far };
    });

    // The next dock's picture starts loading while the bars are still on their way, unless this
    // frame already has bars to get ready.
    const ahead = trips.at(-1)?.to.node ?? null;
    if (ahead && ahead !== this.ahead && !busy.some(({ far }) => far)) {
      this.ahead = ahead;
      this.show(ahead.dataset.pic ?? "");
    }

    const wanted = new Map<FilmId, CueId | null>();
    for (const pic of onAir)
      for (const clip of borrowed(pic)?.needs ?? [pic]) {
        const film = filmOf(clip);
        if (film) wanted.set(film[0], film[1]);
      }
    clips()?.run(wanted, this.calm);
    for (const pic of plates.keys()) plates.set(pic, this.show(pic));

    this.edges = [];
    for (const job of jobs) this.place(job, plates, job.far ? null : window);
    const waits = ({ look }: Runner) => !!look?.pic && !plates.get(look.pic);
    for (const { crew, far } of busy)
      crew.posed = far && !crew.runners.some(waits);

    const docked = new Set(trips.flatMap(({ here }) => here ?? []));
    for (const node of this.docked)
      if (!docked.has(node)) node.removeAttribute("data-docked");
    for (const node of docked)
      if (!this.docked.has(node)) node.setAttribute("data-docked", "");
    this.docked = docked;
    if (!this.shown) {
      const waiting = jobs.some(({ bar, far }) => !far && waits(bar));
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
    still: boolean,
  ) {
    const look = this.look(dock, slot, bar);
    if (look.key !== bar.look?.key) {
      bar.old = bar.look;
      bar.look = look;
      bar.roll = bar.old && !still ? 0 : 1;
      // A change inside a dock ripples along the bars; on a trip the scroll staggers them already.
      bar.wait = bar.home === dock.node ? order * RIPPLE : 0;
    } else bar.look = look;
    bar.home = dock.node;
    if (bar.wait > 0) bar.wait -= dt;
    else if (bar.roll < 1) bar.roll = Math.min(1, bar.roll + dt / ROLL);

    const dim = slot.dataset.dim === undefined ? 0 : 1;
    bar.dim = still ? dim : clamp(bar.dim + Math.sign(dim - bar.dim) * dt * 5);

    const tilt = Number(slot.dataset.tilt) || 0;
    if (still) bar.tilt = tilt;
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
      base,
      bar,
      slot,
      rect,
      frame,
      cap,
    }: {
      base: number;
      bar: Runner;
      slot: HTMLElement;
      rect: Rect;
      frame: Rect | null;
      cap: number;
    },
    plates: ReadonlyMap<string, Plate | null>,
    window: Span | null,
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
    node.style.transform = `translate3d(${x}px,${y - base}px,0)${turn}`;
    node.style.transformOrigin = bar.tilt > 0 ? "100% 100%" : "0 100%";
    node.style.width = `${w}px`;
    node.style.height = `${h}px`;
    if (slot.dataset.tilt !== undefined)
      slot.style.setProperty("--tilt", `${bar.tilt.toFixed(2)}deg`);
    if (w < 1 || h < 1) return;
    if (window && !within({ top: y, bottom: y + h }, window)) return;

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
    const need = (size: number) =>
      Math.ceil(((size + BLEED) * ratio) / CHUNK) * CHUNK;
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
      ink.fillRect(0, 0, w + BLEED, h + BLEED);
      ink.globalCompositeOperation = "source-over";
      ink.fillStyle = `rgb(23 17 10 / ${bar.dim * 0.42})`;
      ink.fillRect(0, 0, w + BLEED, h + BLEED);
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
    ink.fillRect(0, 0, w + BLEED, h + BLEED);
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
