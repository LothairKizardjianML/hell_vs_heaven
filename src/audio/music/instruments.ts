import { Rng } from '../../core/rng';
import { eq, filter, noise, steep } from '../synth/filter';
import {
  bar,
  blade,
  bowl,
  church,
  held,
  plate,
  ring,
  rubble,
  scrape,
  skin,
  snap,
  thump,
  type Mode,
} from '../synth/matter';
import { loudness } from '../synth/measure';
import { pluck } from '../synth/pluck';
import {
  RATE,
  fall,
  gain,
  hump,
  lay,
  line,
  loop,
  peak,
  shape,
  stack,
  trim,
  type Wave,
} from '../synth/wave';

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
  /** The same players at full force. The louder a note is, the more of these is heard. */
  loud?: string;
  /** Whose chance it shares, so that both are the same people breathing at the same time. */
  like?: string;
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
  /** Cents below the note at which lips find it. */
  scoop?: number;
  /** Share of the usual disorder with which they come in. */
  loose?: number;
}

/**
 * People on one note. Each has a pitch, a vibrato and a strength that wander, and all of it comes
 * back to where it was after `round` seconds.
 */
function players(rng: Rng, f: number, table: Wave, o: Players): Wave {
  const { n, round, apart = 8, vibrato = 0, late = false, sway = 0.16, scoop = 0, loose = 1 } = o;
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
    const enter = rng.range(0, n > 1 ? 0.07 : 0.004) * loose;
    let total = 0;
    for (let i = 0; i < steps; i++) {
      const t = (i * STEP - a) / RATE;
      const w = (2 * Math.PI * t) / span;
      const grown = late ? Math.max(0, Math.min(1, 1 + t / LEAD - 0.25) / 0.75) : 1;
      const cents =
        off +
        deep * grown * (1 + 0.3 * Math.sin(w + p1)) * Math.sin(2 * Math.PI * beat * t + p2) +
        3.5 * Math.sin(w + p3) +
        2 * Math.sin(2 * w + p4) -
        (scoop ? scoop * (1 + off / 20) * Math.exp(-Math.max(0, t + LEAD - enter) / 0.04) : 0);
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

interface Brass extends Players {
  /** Pairs of players. No two pairs have the same tone. */
  pairs: number;
  /** Where the tone begins to fall off, and how steeply. */
  edge: number;
  steep: number;
  /** Resonances of the bell, and of the hand in it. */
  bell: readonly (readonly [f: number, db: number, q: number])[];
  top: number;
  /** Seconds in which the highs arrive. */
  bloom: number;
  air: number;
}

/**
 * Lips and a tube. The tone is built from below: first the ground note, then, some hundredths of a
 * second later, everything above it, and a little too much of it at first. Lips look for the note
 * from beneath, and each player finds it at another moment.
 */
function blown(rng: Rng, f: number, o: Brass): Wave {
  const out = new Float32Array(Math.round(LEAD * RATE) + even(o.round));
  for (let i = 0; i < o.pairs; i++) {
    const edge = o.edge * (0.84 + (0.34 * (i + 0.5)) / o.pairs);
    const table = swing(f, (hz) => 1 / (1 + Math.pow(hz / edge, o.steep)));
    lay(out, players(rng, f, table, o), 0, 1 / Math.sqrt(o.pairs));
  }
  const breath = filter(hiss(rng, o.round, o.air), 'band', Math.min(2400, 420 + f * 1.6), 0.7);
  shape(breath, (t) => 1 + 3 * Math.exp(-t / 0.05));
  lay(out, breath);
  const dark = Math.max(260, f * 1.5);
  const rise = line(0, 0, o.bloom * 0.35, 0.12, o.bloom, 1.12, o.bloom * 2.2, 1);
  steep(body(out, o.bell), 'low', (t) => dark * Math.pow(o.top / dark, Math.min(1.05, rise(t))));
  return shape(out, line(0, 0.25, 0.03, 0.8, 0.07, 1.16, 0.19, 0.94, 0.36, 1));
}

/** Six French horns: the bell points backwards and a hand sits in it, so all is round and dark. */
const HORN: Omit<Brass, 'edge' | 'steep' | 'top' | 'bloom' | 'air'> = {
  pairs: 3,
  n: 2,
  round: 4,
  apart: 8,
  vibrato: 2,
  sway: 0.09,
  scoop: 34,
  loose: 0.65,
  bell: [
    [340, 5, 1.3],
    [760, 2.5, 1.6],
    [2900, -4, 1],
  ],
};
/** Three trombones and a tuba. */
const TROMBONE: typeof HORN = {
  pairs: 2,
  n: 2,
  round: 4,
  apart: 7,
  vibrato: 2,
  sway: 0.08,
  scoop: 26,
  loose: 0.5,
  bell: [
    [230, 3, 1.2],
    [520, 4, 1.4],
    [1500, 2, 1.2],
  ],
};
const TRUMPET: typeof HORN = {
  pairs: 2,
  n: 2,
  round: 3,
  apart: 6,
  vibrato: 5,
  sway: 0.07,
  scoop: 22,
  loose: 0.3,
  bell: [
    [1150, 5, 1.2],
    [2200, 3, 1.4],
    [420, -2, 0.9],
  ],
};

/** A choir that says one short syllable: lips open, and it is over. */
function shout(rng: Rng, f: number, size: number, mouth: 'a' | 'o', sec: number): Wave {
  const x = sung(rng, f, { n: 8, round: 1, apart: 14, vibrato: 0, sway: 0.1 }, mouth, size, 0.5);
  const out = shape(x.slice(0, Math.round((sec + 0.1) * RATE)), (t) =>
    t < 0.03 ? t / 0.03 : Math.exp((-3.2 * (t - 0.03)) / sec) * Math.min(1, (sec + 0.1 - t) / 0.06),
  );
  const lips = shape(noise(rng, 0.06), (t) => Math.min(1, t / 0.004) * Math.exp(-t / 0.013));
  return lay(out, filter(lips, 'band', mouth === 'a' ? 3400 : 1700, 0.8), 0.004, 0.22);
}

const ROCK = (rng: Rng, f: number): Mode[] => plate(rng, f, f * 7, 16, 0.16, 0.8);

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
    pitches: every(36, 68, 4),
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
  // From here on: whoever only plays for a boss.
  corni: {
    pitches: every(40, 76, 4),
    db: -23,
    round: 4,
    wide: true,
    rise: 0.035,
    fade: 0.32,
    soft: 1100,
    hard: 9000,
    loud: 'corni.ff',
    make: (rng, f) =>
      blown(rng, f, { ...HORN, edge: 430, steep: 2.7, top: 3000, bloom: 0.13, air: 0.1 }),
  },
  'corni.ff': {
    pitches: every(40, 76, 4),
    db: -22,
    round: 4,
    wide: true,
    rise: 0.02,
    fade: 0.32,
    soft: 1100,
    hard: 9000,
    like: 'corni',
    make: (rng, f) =>
      blown(rng, f, { ...HORN, edge: 880, steep: 1.75, top: 8200, bloom: 0.085, air: 0.1 }),
  },
  trombones: {
    pitches: every(29, 61, 4),
    db: -23,
    round: 4,
    wide: true,
    rise: 0.03,
    fade: 0.3,
    soft: 1000,
    hard: 8500,
    loud: 'trombones.ff',
    make: (rng, f) =>
      blown(rng, f, { ...TROMBONE, edge: 520, steep: 2.5, top: 3200, bloom: 0.11, air: 0.1 }),
  },
  'trombones.ff': {
    pitches: every(29, 61, 4),
    db: -21.5,
    round: 4,
    wide: true,
    rise: 0.02,
    fade: 0.3,
    soft: 1000,
    hard: 8500,
    like: 'trombones',
    make: (rng, f) =>
      blown(rng, f, { ...TROMBONE, edge: 1250, steep: 1.6, top: 9000, bloom: 0.07, air: 0.1 }),
  },
  trumpets: {
    pitches: every(56, 84, 4),
    db: -24,
    round: 3,
    wide: true,
    rise: 0.02,
    fade: 0.24,
    soft: 1800,
    hard: 11000,
    loud: 'trumpets.ff',
    make: (rng, f) =>
      blown(rng, f, { ...TRUMPET, edge: 1150, steep: 2.3, top: 5200, bloom: 0.06, air: 0.08 }),
  },
  'trumpets.ff': {
    pitches: every(56, 84, 4),
    db: -23,
    round: 3,
    wide: true,
    rise: 0.015,
    fade: 0.24,
    soft: 1800,
    hard: 11000,
    like: 'trumpets',
    make: (rng, f) =>
      blown(rng, f, { ...TRUMPET, edge: 2300, steep: 1.7, top: 11500, bloom: 0.045, air: 0.08 }),
  },
  /** A low reed, alone. A tube closed at one end has hardly any even overtones. */
  reed: {
    pitches: every(41, 77, 4),
    db: -23,
    round: 3,
    rise: 0.06,
    fade: 0.16,
    soft: 900,
    hard: 5200,
    make: (rng, f) => {
      const table = swing(
        f,
        (hz, k) => (k % 2 ? 1 / Math.pow(k, 1.05) : 0.1 / k) / (1 + Math.pow(hz / 1500, 2)),
      );
      const x = players(rng, f, table, {
        n: 1,
        round: 3,
        vibrato: 9,
        late: true,
        sway: 0.09,
        scoop: 28,
      });
      const air = filter(hiss(rng, 3, 0.16), 'band', 1900, 0.5);
      shape(air, (t) => 1 + 1.6 * Math.exp(-t / 0.06));
      lay(x, air);
      return steep(body(x, [[1500, 3, 1.2]]), 'low', 5200);
    },
  },
  /** One violin, close by. */
  fiddle: {
    pitches: every(55, 87, 4),
    db: -24,
    round: 3,
    rise: 0.09,
    fade: 0.2,
    soft: 1500,
    hard: 7000,
    make: (rng, f) =>
      bowed(rng, f, { n: 1, round: 3, vibrato: 24, late: true, sway: 0.12 }, VIOLIN, 8000, 0.26),
  },
  pizz: {
    pitches: every(30, 66, 4),
    db: -22,
    round: 0,
    rise: 0.002,
    fade: 0.3,
    soft: 900,
    hard: 4800,
    make: (rng, f, midi) => {
      const x = new Float32Array(Math.round(1.1 * RATE));
      // Four fingers, not one.
      for (let i = 0; i < 4; i++)
        lay(
          x,
          pluck(rng, f * (1 + rng.range(-0.0035, 0.0035)), 1.1, {
            t60: 1.15 - (midi - 30) * 0.013,
            soft: 0.46,
            at: 0.24,
            bright: 1500 + f * 3,
          }),
          rng.range(0, 0.016),
          0.5,
        );
      return body(lay(x, thump(130, 80, 0.06), 0, 0.2), CELLO);
    },
  },
  /** Low strings that strike with the bow. */
  chop: {
    pitches: every(28, 68, 4),
    db: -20,
    round: 0,
    rise: 0.001,
    fade: 0.1,
    soft: 700,
    hard: 6500,
    make: (rng, f) => {
      const x = bowed(rng, f, { n: 5, round: 1, apart: 9 }, CELLO, 6500, 0.7);
      const y = shape(x.slice(Math.round(0.05 * RATE), Math.round(0.5 * RATE)), (t) =>
        t < 0.006 ? t / 0.006 : Math.exp(-(t - 0.006) / 0.085),
      );
      return lay(y, shape(filter(noise(rng, 0.05), 'band', 1800, 0.6), fall(0.035)), 0, 0.35);
    },
  },
  /** Wet fingers on the rims of glasses. */
  glass: {
    pitches: every(60, 92, 4),
    db: -27,
    round: 4,
    wide: true,
    rise: 0.35,
    fade: 1.1,
    soft: 3000,
    hard: 9000,
    make: (rng, f) => {
      const o = { round: 4, vibrato: 0, sway: 0.24 };
      const x = players(
        rng,
        f,
        swing(f, (_, k) => [0, 1, 0.09, 0.05, 0.02][k] ?? 0),
        {
          ...o,
          n: 3,
          apart: 6,
        },
      );
      // The next way a bowl can swing is no whole multiple of the first.
      lay(
        x,
        players(
          rng,
          f * 2.32,
          swing(f * 2.32, (_, k) => (k === 1 ? 1 : 0)),
          { ...o, n: 2, apart: 5 },
        ),
        0,
        0.12,
      );
      lay(x, filter(hiss(rng, 4, 0.05), 'band', Math.min(9000, f * 4), 2), 0, 0.5);
      return x;
    },
  },
  /** The same glasses, struck. */
  chime: {
    pitches: every(60, 96, 4),
    db: -25,
    round: 0,
    rise: 0.001,
    fade: 0.9,
    soft: 2600,
    hard: 12000,
    make: (rng, f) =>
      stack(
        [ring(rng, bowl(f, 2.6, 6), 2.6, { ms: 0.25, vary: 0.25, beat: 0.0016 }), 0, 1],
        [snap(rng, 5200, 0.8, 0.012), 0, 0.05],
      ),
  },
  /** A shepherd's pipe: a double reed in a narrow tube of wood. */
  pipe: {
    pitches: every(57, 85, 4),
    db: -25,
    round: 3,
    rise: 0.045,
    fade: 0.13,
    soft: 2200,
    hard: 8000,
    make: (rng, f) => {
      const table = swing(f, (_, k) => 1 / Math.pow(k, 0.75));
      const x = players(rng, f, table, {
        n: 1,
        round: 3,
        vibrato: 15,
        late: true,
        sway: 0.08,
        scoop: 40,
      });
      lay(x, filter(hiss(rng, 3, 0.14), 'band', 3000, 0.6));
      return steep(
        body(x, [
          [980, 8, 1.8],
          [2700, 5, 1.6],
          [300, -7, 0.8],
        ]),
        'low',
        6200,
      );
    },
  },
  /** The horn of a ram: no valves, no mercy. It is found from far below, and never quite held. */
  shofar: {
    pitches: every(50, 74, 4),
    db: -22,
    round: 3,
    rise: 0.02,
    fade: 0.2,
    soft: 1500,
    hard: 9000,
    make: (rng, f) => {
      const x = blown(rng, f, {
        pairs: 1,
        n: 2,
        round: 3,
        apart: 13,
        vibrato: 11,
        sway: 0.2,
        scoop: 260,
        edge: 950,
        steep: 1.5,
        top: 6800,
        bloom: 0.09,
        air: 0.5,
        bell: [
          [620, 7, 1.6],
          [1350, 6, 2],
          [2400, 3, 2],
        ],
      });
      return x;
    },
  },
  /** Women and men who only say "ta" and "ho". */
  ta: {
    pitches: every(57, 81, 4),
    db: -22,
    round: 0,
    rise: 0.001,
    fade: 0.2,
    soft: 1800,
    hard: 8000,
    make: (rng, f) => shout(rng, f, 0.9, 'a', 0.2),
  },
  ho: {
    pitches: every(36, 64, 4),
    db: -21,
    round: 0,
    rise: 0.001,
    fade: 0.25,
    soft: 900,
    hard: 6000,
    make: (rng, f) => shout(rng, f, 1.08, 'o', 0.3),
  },
  /** A drum as wide as a cart. */
  gran: {
    pitches: [0, 1],
    drum: true,
    db: -17,
    round: 0,
    rise: 0.002,
    fade: 1.4,
    soft: 260,
    hard: 2600,
    make: (rng) =>
      stack(
        [skin(rng, 38 * rng.range(0.98, 1.02), 2.4, 0.45), 0, 1],
        [thump(74, 32, 0.6, 0.006), 0, 0.8],
        [shape(filter(noise(rng, 0.2, 'pink'), 'low', 500), fall(0.14)), 0, 0.8],
      ),
  },
  /** One hoof on hard ground. */
  hoof: {
    pitches: [0, 1, 2, 3],
    drum: true,
    db: -19,
    round: 0,
    rise: 0.001,
    fade: 0.3,
    soft: 700,
    hard: 6500,
    make: (rng) =>
      stack(
        [ring(rng, bar(rng.range(330, 420), 4, 0.07), 0.1, { ms: 0.7 }), 0, 0.55],
        [thump(rng.range(120, 140), 58, 0.17), 0, 1],
        [rubble(rng, 0.1, 0.7, 16), 0.012, 0.18],
      ),
  },
  /** Stone on stone, struck, and dragged. */
  stone: {
    pitches: [0, 1, 2],
    drum: true,
    db: -19,
    round: 0,
    rise: 0.001,
    fade: 0.5,
    soft: 900,
    hard: 9000,
    make: (rng) =>
      stack(
        [ring(rng, ROCK(rng, 190), 0.4, { ms: 0.5 }), 0, 1],
        [ring(rng, ROCK(rng, 620), 0.16, { ms: 0.2 }), rng.range(0.004, 0.02), 0.5],
        [thump(105, 44, 0.3), 0, 0.9],
        [rubble(rng, 0.5, 1.1, 40), 0.03, 0.3],
      ),
  },
  drag: {
    pitches: [0, 1, 2],
    drum: true,
    db: -26,
    round: 0,
    rise: 0.01,
    fade: 1,
    soft: 1600,
    hard: 7000,
    make: (rng) => {
      const sec = rng.range(1.9, 2.6);
      const level = hump(sec * rng.range(0.55, 0.75), sec, 1.4);
      return stack(
        [
          scrape(rng, held(ROCK(rng, 150), 1.3), sec, line(0, 22, sec * 0.7, 75, sec, 30), level),
          0,
          1,
        ],
        [filter(shape(noise(rng, sec, 'brown'), level), 'band', 260, 0.7), 0, 1.6],
        [rubble(rng, sec * 0.5, 1.4, 26), sec * 0.45, 0.22],
      );
    },
  },
} satisfies Record<string, Instrument>;

export type InstrumentId = keyof typeof INSTRUMENTS;
export const instrument = (id: InstrumentId): Instrument => INSTRUMENTS[id];

export const hertz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** One note at full force. Always the same for one name and pitch. */
export function bakeNote(id: InstrumentId, midi: number): Wave {
  const it = instrument(id);
  let seed = 77 + midi * 131;
  for (const c of it.like ?? id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const x = it.make(new Rng(seed), it.drum ? 0 : hertz(midi), midi);
  gain(x, Math.pow(10, (it.db - loudness(x, 0.2)) / 20));
  const top = peak(x);
  if (top > 0.95) gain(x, 0.95 / top);
  return it.round ? x : trim(x);
}

/** Length of what goes round, exactly. */
export const roundOf = (id: InstrumentId): number => even(instrument(id).round) / RATE;
