import { Rng } from '../../core/rng';
import { eq, filter, noise, steep } from '../synth/filter';
import { bar, blade, church, plate, ring, skin, thump } from '../synth/matter';
import { loudness } from '../synth/measure';
import { pluck } from '../synth/pluck';
import { RATE, fall, gain, lay, loop, peak, shape, stack, trim, type Wave } from '../synth/wave';

/**
 * The orchestra. Nobody in it is recorded. Every string, throat and pipe is worked out here, player
 * by player, once per pitch. A note that is held has a start of its own, and then goes round a few
 * seconds that end exactly where they began.
 */
export interface Instrument {
  /** Pitches that are made, as MIDI notes. The ones between are the nearest, played a bit faster. */
  pitches: readonly number[];
  /** Loudness of one note at full force, in decibels below full scale. */
  db: number;
  /** Seconds that go round, or 0 for whatever rings out by itself. */
  round: number;
  /** The pitches are not pitches, but takes of the same drum. */
  drum?: boolean;
  /** A crowd, spread from left to right. */
  wide?: boolean;
  /** Seconds that a note takes to come and to go. */
  rise: number;
  fade: number;
  /** Where highs end when it is played softly, and when it is played with full force. */
  soft: number;
  hard: number;
  make: (rng: Rng, f: number, midi: number) => Wave;
}

/** Seconds of its own that a held note has before it goes round. */
export const LEAD = 26496 / RATE;
const even = (sec: number): number => Math.round((sec * RATE) / 64) * 64;
/** Samples between two looks at pitch and strength. */
const STEP = 32;
const TABLE = 4096;

/** One swing of something with these partials. */
function swing(f: number, partial: (hz: number, k: number) => number): Wave {
  const x = new Float32Array(TABLE + 1);
  const most = Math.min(260, Math.floor(15000 / f));
  for (let k = 1; k <= most; k++) {
    const a = partial(f * k, k);
    if (a < 1e-5) continue;
    const w = (2 * Math.PI * k) / TABLE;
    const c = 2 * Math.cos(w);
    let [s0, s1] = [-Math.sin(w), 0];
    for (let i = 0; i <= TABLE; i++) {
      x[i] += a * s1;
      [s0, s1] = [s1, c * s1 - s0];
    }
  }
  return x;
}

interface Players {
  /** How many. */
  n: number;
  /** Seconds that go round. */
  round: number;
  /** How far apart they are, in cents. */
  apart?: number;
  /** Depth of the vibrato, in cents. */
  vibrato?: number;
  /** The vibrato only comes once the note stands, as a soloist does it. */
  late?: boolean;
  /** How uneven the strength is. */
  sway?: number;
}

/**
 * People on one note. Each has a pitch, a vibrato and a strength that wander, and all of it comes
 * back to where it was after `round` seconds.
 */
function players(rng: Rng, f: number, table: Wave, o: Players): Wave {
  const { n, round, apart = 8, vibrato = 0, late = false, sway = 0.16 } = o;
  const a = Math.round(LEAD * RATE);
  const b = even(round);
  const span = b / RATE;
  const out = new Float32Array(a + b);
  const steps = out.length / STEP;
  const speed = new Float64Array(steps);
  const turn = (): number => rng.range(0, Math.PI * 2);
  for (let v = 0; v < n; v++) {
    const off = n > 1 ? rng.range(-apart, apart) : 0;
    const beat = Math.round(rng.range(4.7, 5.9) * span) / span;
    const [p1, p2, p3, p4, p5] = [turn(), turn(), turn(), turn(), turn()];
    const deep = vibrato * rng.range(0.75, 1.2);
    const enter = rng.range(0, n > 1 ? 0.07 : 0.004);
    let total = 0;
    for (let i = 0; i < steps; i++) {
      const t = (i * STEP - a) / RATE;
      const w = (2 * Math.PI * t) / span;
      const grown = late ? Math.max(0, Math.min(1, 1 + t / LEAD - 0.25) / 0.75) : 1;
      const cents =
        off +
        deep * grown * (1 + 0.3 * Math.sin(w + p1)) * Math.sin(2 * Math.PI * beat * t + p2) +
        3.5 * Math.sin(w + p3) +
        2 * Math.sin(2 * w + p4);
      speed[i] = f * Math.pow(2, cents / 1200);
      if (t >= 0) total += (speed[i] * STEP) / RATE;
    }
    // A whole number of swings, so that the end meets the start.
    const mend = Math.round(total) / total;
    let phase = rng.next();
    for (let i = 0; i < steps; i++) {
      const t = (i * STEP - a) / RATE;
      const w = (2 * Math.PI * t) / span;
      const g =
        (1 + sway * Math.sin(w + p5) + sway * 0.6 * Math.sin(3 * w + p1)) *
        Math.max(0, Math.min(1, (t + LEAD - enter) / 0.05));
      const d = (speed[i] * mend * TABLE) / RATE;
      let at = phase * TABLE;
      for (let j = i * STEP; j < (i + 1) * STEP; j++) {
        const k = at | 0;
        out[j] += g * (table[k] + (table[k + 1] - table[k]) * (at - k));
        at += d;
        while (at >= TABLE) at -= TABLE;
      }
      phase = at / TABLE;
    }
  }
  return gain(out, 1 / Math.sqrt(n));
}

/** Air or a bow: noise that goes round with the note. */
function hiss(rng: Rng, round: number, k: number): Wave {
  const a = Math.round(LEAD * RATE);
  const b = even(round);
  const x = loop(noise(rng, b / RATE + 0.2, 'pink'), 0.2);
  const out = new Float32Array(a + b);
  const n = Math.min(b, x.length);
  for (let i = 0; i < out.length; i++) out[i] = x[(i - a + n * 4) % n] * k;
  return out;
}

const saw = (_: number, k: number): number => 1 / k;

/** A wooden body: resonances that stay where they are while the string moves beneath them. */
function body(x: Wave, parts: readonly (readonly [f: number, db: number, q: number])[]): Wave {
  for (const [f, db, q] of parts) eq(x, f, db, q);
  return x;
}

const VIOLIN = [
  [280, 4, 2.4],
  [460, 5, 2.6],
  [1100, -3, 1],
  [2600, 5, 1.1],
] as const;
const CELLO = [
  [105, 3, 2],
  [195, 5, 2.6],
  [390, 4, 2.4],
  [800, -4, 1],
  [2000, 5, 1.2],
] as const;

function bowed(
  rng: Rng,
  f: number,
  o: Players,
  wood: typeof VIOLIN | typeof CELLO,
  top: number,
  bow: number,
): Wave {
  const x = players(rng, f, swing(f, saw), o);
  // The bow is heard most where it grips, at the start.
  const grip = filter(hiss(rng, o.round, bow), 'band', Math.min(4200, f * 9), 0.5);
  shape(grip, (t) => 1 + 2.2 * Math.exp(-t / 0.07));
  lay(x, grip);
  return steep(filter(body(x, wood), 'high', f * 0.7, 0.6), 'low', top);
}

/** Throat resonances of a choir: pitch, width and strength. */
const VOWEL = {
  o: [
    [430, 90, 1],
    [820, 110, 0.55],
    [2500, 190, 0.16],
    [2950, 220, 0.12],
  ],
  u: [
    [350, 80, 1],
    [820, 120, 0.3],
    [2600, 220, 0.07],
    [3200, 260, 0.05],
  ],
  a: [
    [760, 120, 1],
    [1180, 130, 0.7],
    [2850, 200, 0.3],
    [3700, 280, 0.16],
  ],
} as const;

/** Throats: pulses of air through a mouth, with some breath that is not voice. */
function sung(
  rng: Rng,
  f: number,
  o: Players,
  mouth: keyof typeof VOWEL,
  size: number,
  air: number,
): Wave {
  const x = players(
    rng,
    f,
    swing(f, (_, k) => 1 / Math.pow(k, 1.25)),
    o,
  );
  lay(x, hiss(rng, o.round, air));
  const out = new Float32Array(x.length);
  for (const [hz, wide, k] of VOWEL[mouth]) {
    // High notes sing on their own pitch, so the mouth opens to meet it.
    const at = Math.max(hz / size, k === 1 ? f * 1.02 : 0);
    lay(out, filter(x.slice(), 'band', at, at / wide), 0, k);
  }
  lay(out, filter(x, 'low', Math.max(300, f * 1.4), 0.6), 0, 0.12);
  return filter(out, 'high', f * 0.7, 0.6);
}

/** Pipes of several lengths on one key, and the spit of air as they start. */
function pipes(rng: Rng, f: number): Wave {
  const round = 3;
  const x = new Float32Array(Math.round(LEAD * RATE) + even(round));
  for (const [ratio, k, dark] of [
    [0.5, 0.55, 2.2],
    [1, 1, 1.5],
    [2, 0.5, 1.6],
    [3, 0.18, 2],
    [4, 0.22, 1.8],
  ]) {
    const hz = f * ratio;
    if (hz > 6000) continue;
    const table = swing(hz, (_, n) => (n > 14 ? 0 : (n % 2 ? 1 : 0.6) / Math.pow(n, dark)));
    lay(x, players(rng, hz, table, { n: 1, round, sway: 0.02 }), 0, k);
    const spit = filter(noise(rng, 0.09), 'band', Math.min(7000, hz * 3), 3);
    lay(x, shape(spit, fall(0.07, 0.006)), rng.range(0, 0.012), k * 0.35);
  }
  lay(x, filter(hiss(rng, round, 0.05), 'band', 1800, 0.4));
  return steep(x, 'low', 5200);
}

const every = (from: number, to: number, step: number): number[] => {
  const out: number[] = [];
  for (let p = from; p <= to; p += step) out.push(p);
  return out;
};

/** In the order in which they are needed: the title comes first, and drums before the choirs. */
export const INSTRUMENTS = {
  cello: {
    pitches: every(38, 70, 4),
    db: -23,
    round: 3,
    rise: 0.1,
    fade: 0.22,
    soft: 1100,
    hard: 5200,
    make: (rng, f) =>
      bowed(rng, f, { n: 1, round: 3, vibrato: 17, late: true, sway: 0.1 }, CELLO, 6500, 0.2),
  },
  harp: {
    pitches: every(38, 82, 4),
    db: -24,
    round: 0,
    rise: 0.002,
    fade: 0.5,
    soft: 1500,
    hard: 7000,
    make: (rng, f, midi) => {
      const x = pluck(rng, f, 3.6 - (midi - 38) * 0.035, {
        t60: 4.6 - (midi - 38) * 0.06,
        soft: 0.34,
        at: 0.32,
        bright: 2600 + f * 2,
      });
      lay(x, thump(190, 120, 0.09), 0, 0.12);
      return body(x, [
        [220, 3, 1.4],
        [2400, -3, 0.8],
      ]);
    },
  },
  basses: {
    pitches: every(26, 54, 4),
    db: -24,
    round: 4,
    wide: true,
    rise: 0.16,
    fade: 0.45,
    soft: 500,
    hard: 3200,
    make: (rng, f) => bowed(rng, f, { n: 7, round: 4, apart: 9, vibrato: 9 }, CELLO, 4200, 0.3),
  },
  strings: {
    pitches: every(50, 86, 4),
    db: -27,
    round: 3,
    wide: true,
    rise: 0.22,
    fade: 0.6,
    soft: 1000,
    hard: 6000,
    make: (rng, f) => bowed(rng, f, { n: 9, round: 3, apart: 11, vibrato: 14 }, VIOLIN, 7500, 0.32),
  },
  women: {
    pitches: every(55, 83, 4),
    db: -26,
    round: 3,
    wide: true,
    rise: 0.45,
    fade: 0.9,
    soft: 1500,
    hard: 6500,
    make: (rng, f) =>
      sung(
        rng,
        f,
        { n: 9, round: 3, apart: 12, vibrato: 16, sway: 0.2 },
        f > 420 ? 'a' : 'o',
        0.9,
        0.34,
      ),
  },
  bell: {
    pitches: [46, 53, 60, 67],
    db: -22,
    round: 0,
    rise: 0.001,
    fade: 1.5,
    soft: 1600,
    hard: 9000,
    make: (rng, f) => ring(rng, church(f, 7.5), 6.5, { ms: 0.9, vary: 0.2, beat: 0.0012 }),
  },
  men: {
    pitches: every(36, 64, 4),
    db: -24,
    round: 4,
    wide: true,
    rise: 0.4,
    fade: 0.8,
    soft: 700,
    hard: 4500,
    make: (rng, f) =>
      sung(rng, f, { n: 9, round: 4, apart: 13, vibrato: 11, sway: 0.2 }, 'o', 1.05, 0.3),
  },
  frame: {
    pitches: [0, 1, 2],
    drum: true,
    db: -21,
    round: 0,
    rise: 0.001,
    fade: 0.3,
    soft: 700,
    hard: 6000,
    make: (rng) => skin(rng, 96 * rng.range(0.98, 1.02), 0.55, rng.range(0.8, 1.1)),
  },
  taiko: {
    pitches: [0, 1, 2, 3],
    drum: true,
    db: -16,
    round: 0,
    rise: 0.001,
    fade: 0.5,
    soft: 420,
    hard: 5000,
    make: (rng) =>
      stack(
        [skin(rng, 54 * rng.range(0.98, 1.02), 1.3, 0.75), 0, 1],
        [ring(rng, plate(rng, 260, 1900, 14, 0.12), 0.3, { ms: 0.9 }), 0, 0.25],
      ),
  },
  timpani: {
    pitches: [38, 41, 44, 47, 50],
    db: -19,
    round: 0,
    rise: 0.001,
    fade: 0.8,
    soft: 380,
    hard: 3200,
    make: (rng, f) => {
      const parts = [
        [1, 1, 2.6],
        [1.5, 0.6, 1.9],
        [1.98, 0.42, 1.5],
        [2.44, 0.28, 1.1],
        [2.9, 0.16, 0.9],
        [0.85, 0.35, 0.4],
      ].map(([r, a, t]) => [f * r, a, t] as const);
      return stack(
        [ring(rng, parts, 2.6, { ms: 1.6, vary: 0.2 }), 0, 1],
        [thump(f * 1.3, f * 0.9, 0.16), 0, 0.5],
        [shape(filter(noise(rng, 0.1), 'low', 900), fall(0.05)), 0, 0.3],
      );
    },
  },
  horns: {
    pitches: every(41, 69, 4),
    db: -23,
    round: 3,
    wide: true,
    rise: 0.09,
    fade: 0.3,
    soft: 520,
    hard: 3600,
    make: (rng, f) => {
      const table = swing(f, (hz) => 1 / (1 + Math.pow(hz / 620, 2.1)));
      const x = players(rng, f, table, { n: 4, round: 3, apart: 7, vibrato: 4, sway: 0.08 });
      lay(x, filter(hiss(rng, 3, 0.12), 'band', 700, 0.6));
      return steep(body(x, [[430, 4, 1.4]]), 'low', 4800);
    },
  },
  soprano: {
    pitches: every(60, 81, 3),
    db: -24,
    round: 3,
    rise: 0.16,
    fade: 0.4,
    soft: 1800,
    hard: 7000,
    make: (rng, f) =>
      sung(rng, f, { n: 1, round: 3, vibrato: 26, late: true, sway: 0.1 }, 'a', 0.86, 0.22),
  },
  organ: {
    pitches: every(28, 80, 4),
    db: -26,
    round: 3,
    rise: 0.03,
    fade: 0.16,
    soft: 1800,
    hard: 6000,
    make: pipes,
  },
  tam: {
    pitches: [0, 1],
    drum: true,
    db: -20,
    round: 0,
    rise: 0.002,
    fade: 2,
    soft: 1100,
    hard: 8000,
    make: (rng) =>
      stack(
        [ring(rng, plate(rng, 55, 700, 34, 6, 0.6), 6, { ms: 4, beat: 0.002 }), 0, 1],
        // The highs take a moment to wake up.
        [
          ring(rng, plate(rng, 700, 6500, 70, 4, 0.5), 5, { ms: 0.4, beat: 0.002, bloom: 0.35 }),
          0,
          0.8,
        ],
      ),
  },
  anvil: {
    pitches: [0, 1, 2],
    drum: true,
    db: -24,
    round: 0,
    rise: 0.001,
    fade: 0.6,
    soft: 2600,
    hard: 11000,
    make: (rng) =>
      stack(
        [ring(rng, blade(rng, 118, 1.7), 1.9, { ms: 0.3, vary: 0.4, beat: 0.001 }), 0, 1],
        [ring(rng, bar(410, 7, 0.9), 1, { ms: 0.5 }), 0, 0.5],
        [thump(150, 90, 0.1), 0, 0.4],
      ),
  },
} satisfies Record<string, Instrument>;

export type InstrumentId = keyof typeof INSTRUMENTS;
export const instrument = (id: InstrumentId): Instrument => INSTRUMENTS[id];

export const hertz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** One note at full force. Always the same for one name and pitch. */
export function bakeNote(id: InstrumentId, midi: number): Wave {
  const it = instrument(id);
  let seed = 77 + midi * 131;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const x = it.make(new Rng(seed), it.drum ? 0 : hertz(midi), midi);
  gain(x, Math.pow(10, (it.db - loudness(x, 0.2)) / 20));
  const top = peak(x);
  if (top > 0.95) gain(x, 0.95 / top);
  return it.round ? x : trim(x);
}

/** Length of what goes round, exactly. */
export const roundOf = (id: InstrumentId): number => even(instrument(id).round) / RATE;
