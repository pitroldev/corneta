/** Alert sounds made on the spot: nothing to download, license or keep in sync. */
import { mediaKind } from "./media";

interface Part {
  /** Seconds. */
  at?: number;
  lasts: number;
  attack?: number;
  gain: number;
  /** Keeps the level until the last part instead of fading from the start. */
  held?: boolean;
}
interface Tone extends Part {
  wave: OscillatorType;
  /** Hertz, sliding to `to` when it is set. */
  from: number;
  to?: number;
  /** How many times a second its pitch trembles, and by how much of it. */
  tremble?: readonly [times: number, depth: number];
  /** Softens bright waves above this frequency. */
  mellow?: number;
}
interface Burst extends Part {
  /** A hiss up to this frequency, sliding to `to` when it is set. */
  hiss: number;
  to?: number;
  /** Keeps only what is near that frequency; the larger, the closer. */
  narrow?: number;
}

const melody = (
  notes: readonly number[],
  step: number,
  tone: Omit<Tone, "from" | "at">,
): Tone[] => notes.map((from, i) => ({ ...tone, from, at: i * step }));

const later = <T extends Part>(by: number, parts: readonly T[]): T[] =>
  parts.map((part) => ({ ...part, at: (part.at ?? 0) + by }));

const brass = (from: number, at: number, lasts: number, gain = 0.09): Tone[] =>
  [1, 1.004, 2].map((times) => ({
    wave: "sawtooth",
    from: from * times,
    at,
    lasts,
    attack: 0.03,
    gain: times === 2 ? gain * 0.4 : gain,
    held: true,
    mellow: 1900,
  }));

const airhorn = (at: number, lasts: number): Tone[] =>
  [466, 554, 587].map((from) => ({
    wave: "sawtooth",
    from: from * 1.02,
    to: from,
    at,
    lasts,
    gain: 0.075,
    held: true,
    mellow: 3200,
  }));

/** Something struck: a note and the overtones that die before it. */
const struck = (
  from: number,
  lasts: number,
  gain: number,
  overtones: readonly number[],
): Tone[] =>
  [1, ...overtones].map((times, i) => ({
    wave: "sine",
    from: from * times,
    lasts: lasts / (1 + i * 0.7),
    attack: 0.004,
    gain: gain / (1 + i * 1.1),
  }));

const clap = (at: number, gain: number, tone: number): Burst => ({
  hiss: 1100 + tone * 1700,
  narrow: 1.4,
  at,
  lasts: 0.05,
  attack: 0.002,
  gain,
});

const thump = (at: number, from: number, gain: number): Tone => ({
  wave: "sine",
  from,
  to: from * 0.42,
  at,
  lasts: 0.24,
  attack: 0.006,
  gain,
});

/** The two bells of an agogô. */
const agogo = (at: number, high: boolean): Tone[] =>
  later(at, struck(high ? 1180 : 790, 0.2, 0.13, [1.51, 2.76]));

/** Spread without a pattern the ear can follow, but always the same way. */
const scattered = (i: number) => (i * 0.618034) % 1;

const SOUNDS = {
  chime: melody([660, 880], 0.12, { wave: "triangle", lasts: 0.3, gain: 0.22 }),
  soft: melody([523, 659], 0.16, {
    wave: "sine",
    lasts: 0.7,
    attack: 0.06,
    gain: 0.2,
  }),
  bell: [
    { wave: "sine", from: 880, lasts: 1.4, gain: 0.2 },
    { wave: "sine", from: 2093, lasts: 0.9, gain: 0.08 },
    { wave: "sine", from: 3520, lasts: 0.4, gain: 0.04 },
  ],
  doorbell: [
    ...struck(659, 1, 0.2, [2, 3]),
    ...later(0.36, struck(523, 1.3, 0.2, [2, 3])),
  ],
  harp: melody([523, 587, 659, 784, 880, 1047, 1175, 1319], 0.055, {
    wave: "triangle",
    lasts: 0.55,
    gain: 0.13,
  }),
  marimba: [523, 784, 659, 1047].flatMap((note, i) =>
    later(i * 0.13, struck(note, 0.42, 0.24, [3.9])),
  ),
  magic: melody([1319, 1568, 1976, 2349, 2637, 3136, 3951], 0.06, {
    wave: "sine",
    lasts: 0.7,
    attack: 0.01,
    gain: 0.11,
    tremble: [9, 0.006],
  }),
  drop: [
    {
      wave: "sine",
      from: 1250,
      to: 560,
      lasts: 0.06,
      attack: 0.004,
      gain: 0.3,
    },
    {
      wave: "sine",
      from: 520,
      to: 1900,
      at: 0.05,
      lasts: 0.13,
      attack: 0.01,
      gain: 0.3,
    },
  ],
  pop: [{ wave: "sine", from: 240, to: 980, lasts: 0.11, gain: 0.35 }],
  bubbles: Array.from({ length: 9 }, (_, i): Tone => {
    const from = 260 + scattered(i) * 420;
    return {
      wave: "sine",
      from,
      to: from * 2.6,
      at: i * 0.085 + scattered(i + 3) * 0.04,
      lasts: 0.09,
      attack: 0.008,
      gain: 0.27,
    };
  }),
  whoosh: [
    {
      hiss: 260,
      to: 4200,
      narrow: 0.9,
      lasts: 0.55,
      attack: 0.34,
      gain: 0.55,
    },
  ],

  coin: [
    { wave: "square", from: 1175, lasts: 0.09, gain: 0.1, held: true },
    { wave: "square", from: 1760, at: 0.08, lasts: 0.45, gain: 0.1 },
  ],
  cash: [
    clap(0, 0.5, 1),
    clap(0.07, 0.35, 0.4),
    { hiss: 6500, at: 0.13, lasts: 0.16, attack: 0.003, gain: 0.1 },
    ...later(0.16, struck(2093, 0.9, 0.13, [1.26, 1.5])),
    ...later(0.24, struck(2637, 1, 0.1, [1.5])),
  ],
  level: melody([523, 659, 784, 1047, 1319], 0.08, {
    wave: "square",
    lasts: 0.16,
    gain: 0.06,
    held: true,
  }),
  jump: [
    {
      wave: "square",
      from: 190,
      to: 860,
      lasts: 0.2,
      attack: 0.01,
      gain: 0.19,
    },
  ],
  powerup: [
    {
      wave: "square",
      from: 210,
      to: 1500,
      lasts: 0.75,
      gain: 0.07,
      held: true,
      tremble: [17, 0.12],
      mellow: 4200,
    },
  ],
  laser: [
    { wave: "sawtooth", from: 1900, to: 180, lasts: 0.32, gain: 0.15 },
    { wave: "square", from: 2400, to: 240, lasts: 0.22, gain: 0.05 },
  ],
  robot: melody([740, 440, 988, 587, 1318, 880], 0.085, {
    wave: "square",
    lasts: 0.07,
    attack: 0.004,
    gain: 0.07,
    held: true,
    mellow: 3400,
  }),
  alarm: melody([880, 622, 880, 622, 880, 622], 0.15, {
    wave: "square",
    lasts: 0.15,
    gain: 0.07,
    held: true,
    mellow: 2600,
  }),

  tada: [
    ...brass(392, 0, 0.12, 0.08),
    ...[523, 659, 784].flatMap((note) => brass(note, 0.15, 0.85, 0.055)),
    { hiss: 7000, at: 0.15, lasts: 0.9, attack: 0.005, gain: 0.07 },
  ],
  horn: [
    ...brass(392, 0, 0.11),
    ...brass(392, 0.15, 0.11),
    ...brass(523, 0.3, 0.55),
  ],
  airhorn: [...airhorn(0, 0.12), ...airhorn(0.17, 0.12), ...airhorn(0.34, 0.7)],
  whistle: [
    { wave: "sine", from: 1300, to: 2300, lasts: 0.26, gain: 0.13, held: true },
    { wave: "sine", from: 2300, to: 1500, at: 0.34, lasts: 0.4, gain: 0.13 },
  ],
  drum: [
    ...[0, 0.09, 0.17, 0.24, 0.3, 0.35, 0.39].map((at): Burst => ({
      hiss: 5200,
      at,
      lasts: 0.09,
      gain: 0.1 + at / 3,
    })),
    { wave: "sine", from: 150, to: 45, at: 0.47, lasts: 0.4, gain: 0.42 },
    { hiss: 5200, at: 0.47, lasts: 0.5, gain: 0.13 },
  ],
  applause: Array.from({ length: 120 }, (_, i) => {
    const at = scattered(i) * 1.9;
    return clap(
      at,
      // It swells and dies away.
      0.8 * Math.min(1, at * 4 + 0.2, (2 - at) * 1.1),
      scattered(i * 7 + 2),
    );
  }),
  gong: [1, 1.47, 1.99, 2.44, 2.92, 3.71].map((times, i): Tone => ({
    wave: "sine",
    from: 104 * times,
    lasts: 2.6 / (1 + i * 0.28),
    attack: 0.012,
    gain: 0.15 / (1 + i * 0.45),
    tremble: [3 + i, 0.004],
  })),
  boom: [
    thump(0, 170, 0.25),
    { wave: "sine", from: 90, to: 30, lasts: 1, attack: 0.01, gain: 0.28 },
    { hiss: 2600, to: 160, lasts: 0.9, attack: 0.006, gain: 0.28 },
  ],

  batucada: [
    ...[0, 0.44, 0.88, 1.32].map((at, i) => thump(at, i % 2 ? 128 : 92, 0.42)),
    ...Array.from({ length: 16 }, (_, i): Burst => ({
      hiss: 7600,
      narrow: 0.7,
      at: i * 0.11,
      lasts: 0.055,
      attack: 0.003,
      gain: i % 4 === 0 ? 0.34 : i % 2 ? 0.12 : 0.2,
    })),
    ...[0, 1, 3, 4, 6, 8, 9, 11, 13, 14].flatMap((step, i) =>
      agogo(step * 0.11, i % 5 < 2),
    ),
  ],
  cuica: (
    [
      [420, 940, 0, 0.12],
      [930, 520, 0.14, 0.13],
      [430, 1020, 0.32, 0.12],
      [1010, 480, 0.46, 0.13],
      [400, 1180, 0.66, 0.34],
    ] as const
  ).map(([from, to, at, lasts]): Tone => ({
    wave: "sawtooth",
    from,
    to,
    at,
    lasts,
    attack: 0.012,
    gain: 0.16,
    held: true,
    tremble: [31, 0.03],
    mellow: 1500,
  })),
  berimbau: (
    [
      [196, 0, 0.16],
      [196, 0.17, 0.16],
      [220, 0.34, 0.34],
      [196, 0.68, 0.34],
      [220, 1.02, 0.6],
    ] as const
  ).flatMap(([note, at, lasts]) => [
    clap(at, 0.16, 0.9),
    ...later(at, struck(note, lasts, 0.26, [2.02, 3.04, 4.1])),
  ]),

  boing: [
    {
      wave: "triangle",
      from: 340,
      to: 95,
      lasts: 0.8,
      attack: 0.005,
      gain: 0.32,
      tremble: [15, 0.42],
    },
  ],
  trombone: (
    [
      [311, 0, 0.3],
      [294, 0.34, 0.3],
      [277, 0.68, 0.3],
      [262, 1.02, 0.95],
    ] as const
  ).map(([from, at, lasts], i): Tone => ({
    wave: "sawtooth",
    from,
    to: from * 0.965,
    at,
    lasts,
    attack: 0.05,
    gain: 0.2,
    held: true,
    mellow: 900,
    ...(i === 3 && { tremble: [5.5, 0.035] as const }),
  })),
  scratch: (
    [
      [500, 2900, 0, 0.13],
      [2700, 420, 0.14, 0.13],
      [500, 3200, 0.29, 0.09],
      [3000, 350, 0.39, 0.2],
    ] as const
  ).map(([hiss, to, at, lasts]): Burst => ({
    hiss,
    to,
    narrow: 3.2,
    at,
    lasts,
    attack: 0.015,
    gain: 0.8,
    held: true,
  })),
  heartbeat: [0, 0.24, 0.86, 1.1].map((at, i) =>
    thump(at, i % 2 ? 88 : 108, i % 2 ? 0.38 : 0.5),
  ),
  crickets: [0, 0.62, 1.24].flatMap((group) =>
    Array.from({ length: 5 }, (_, i): Tone => ({
      wave: "sine",
      from: 4350,
      at: group + i * 0.055,
      lasts: 0.045,
      attack: 0.01,
      gain: 0.13,
      held: true,
    })),
  ),
} satisfies Record<string, readonly (Tone | Burst)[]>;

export type SoundId = keyof typeof SOUNDS;
export const SOUND_IDS = Object.keys(SOUNDS) as SoundId[];

/** One of these sounds, or `file:` and the name of one the streamer brought. */
export type SoundChoice = SoundId | `file:${string}`;

export const soundFile = (choice: unknown): string | undefined =>
  typeof choice === "string" && choice.startsWith("file:")
    ? choice.slice(5)
    : undefined;

export const isMade = (choice: unknown): choice is SoundId =>
  SOUND_IDS.includes(choice as SoundId);
export const isSound = (choice: unknown): choice is SoundChoice =>
  isMade(choice) || mediaKind(soundFile(choice)) === "audio";

let context: AudioContext | null = null;
let hiss: AudioBuffer | null = null;

function noise(ctx: AudioContext): AudioBuffer {
  if (hiss) return hiss;
  hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return hiss;
}

function play(ctx: AudioContext, part: Tone | Burst, volume: number) {
  const { at = 0, lasts, attack = 0.02, gain, held } = part;
  const start = ctx.currentTime + at;
  const end = start + lasts;
  const level = ctx.createGain();
  const peak = Math.max(0.0001, gain * volume);
  level.gain.setValueAtTime(0.0001, start);
  level.gain.exponentialRampToValueAtTime(peak, start + attack);
  if (held) level.gain.setValueAtTime(peak, end - lasts * 0.3);
  level.gain.exponentialRampToValueAtTime(0.0001, end);
  level.connect(ctx.destination);

  const slide = (pitch: AudioParam, from: number, to?: number) => {
    pitch.setValueAtTime(from, start);
    if (to) pitch.exponentialRampToValueAtTime(to, end);
  };
  const run = (source: AudioScheduledSourceNode) => {
    source.start(start);
    source.stop(end + 0.02);
  };
  const filter = ctx.createBiquadFilter();
  if ("hiss" in part) {
    const source = ctx.createBufferSource();
    source.buffer = noise(ctx);
    source.loop = true;
    filter.type = part.narrow ? "bandpass" : "lowpass";
    if (part.narrow) filter.Q.value = part.narrow;
    slide(filter.frequency, part.hiss, part.to);
    source.connect(filter).connect(level);
    return run(source);
  }
  const source = ctx.createOscillator();
  source.type = part.wave;
  slide(source.frequency, part.from, part.to);
  if (part.tremble) {
    const [times, depth] = part.tremble;
    const hand = ctx.createOscillator();
    const reach = ctx.createGain();
    hand.frequency.value = times;
    reach.gain.value = part.from * depth;
    hand.connect(reach).connect(source.frequency);
    run(hand);
  }
  if (part.mellow) {
    filter.type = "lowpass";
    filter.frequency.value = part.mellow;
    source.connect(filter).connect(level);
  } else source.connect(level);
  run(source);
}

/** Plays a file and returns how to stop it; the end of an alert should not cut it abruptly. */
export function playAddress(
  address: string,
  volume: number,
  done: (address: string) => void,
): () => void {
  const audio = new Audio(address);
  audio.volume = volume / 100;
  audio.onended = audio.onerror = () => done(address);
  audio.play().catch(() => done(address));
  return () => {
    const fading = setInterval(() => {
      audio.volume = Math.max(0, audio.volume - volume / 1000);
      if (audio.volume) return;
      clearInterval(fading);
      audio.pause();
      done(address);
    }, 40);
  };
}

/** `volume` goes from 0 to 100. */
export function playSound(id: SoundId, volume = 100): void {
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    for (const part of SOUNDS[id]) play(context, part, volume / 100);
  } catch {
    /* Audio is optional. */
  }
}
