import { Rng } from '../../core/rng';
import { steep } from './filter';
import { loudness } from './measure';
import { RATE, dock, gain, loop, peak, trim, type Wave } from './wave';

/** How one sound is made, and how it sits among the others. */
export interface Recipe {
  /** Loudness of its loudest moment, in decibels below full scale. This is the mix. */
  db: number;
  /** How many different takes are made. */
  takes: number;
  make: (rng: Rng, take: number) => Wave;
  /** How far the pitch strays from play to play. 0.04 if left out. */
  loose?: number;
  /** Seconds over which the end runs into the start, for sounds that go on and on. */
  loop?: number;
  /** Share that goes to the room around it. 0.25 if left out. */
  wet?: number;
  /** Who gives way when too much sounds at once: 0 steps, 1 most things, 2 blows, 3 warnings. */
  rank?: 0 | 1 | 2 | 3;
  /** Made last. Kept ready for things that the game does not have yet. */
  spare?: boolean;
}

export type Book = Record<string, Recipe>;

const seedOf = (id: string): number => {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Highest peak that a finished take may have. */
export const CEILING = 0.97;

/** Peaks above the knee are rounded off, never cut. */
function soften(x: Wave): Wave {
  if (peak(x) <= CEILING) return x;
  const knee = 0.6;
  const room = CEILING - knee;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    if (a > knee) x[i] = Math.sign(x[i]) * (knee + room * Math.tanh((a - knee) / room));
  }
  return x;
}

/** Makes one take of a sound, at the loudness it is meant to have. Always the same for one name. */
export function bake(id: string, r: Recipe, take: number): Wave {
  let x = r.make(new Rng(seedOf(id) + take * 7919), take);
  if (r.loop) x = loop(x, r.loop);
  gain(x, Math.pow(10, (r.db - loudness(x)) / 20));
  soften(x);
  if (!r.loop) x = trim(dock(x));
  return x;
}

/** A finished take, small enough to keep hundreds of them. */
export interface Take {
  rate: number;
  /** Samples as whole numbers, and what one step of them is worth. */
  data: Int16Array;
  step: number;
}

/** Turns a wave into whole numbers. What is lost lies 90 decibels below its peak. */
export function pack(x: Wave, round = false, halve = isDark(x)): Take {
  const y = halve ? half(x, round) : x;
  const step = Math.max(1e-6, peak(y)) / 32767;
  const data = new Int16Array(y.length);
  for (let i = 0; i < y.length; i++) data[i] = Math.round(y[i] / step);
  return { rate: halve ? RATE / 2 : RATE, data, step };
}

export function unpack({ data, step }: Take): Wave {
  const x = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) x[i] = data[i] * step;
  return x;
}

/** Whether a sound has next to nothing up high, as a cave or a distant bell. */
function isDark(x: Wave): boolean {
  const top = steep(x.slice(), 'high', 8200);
  let [high, all] = [0, 0];
  for (let i = 0; i < x.length; i++) {
    high += top[i] * top[i];
    all += x[i] * x[i];
  }
  return high < all * 1e-4;
}

/**
 * Leaves out every other sample, which such a sound does not miss. If it goes round, the filter
 * first runs over its end, so that there is no seam.
 */
function half(x: Wave, round: boolean): Wave {
  const lead = round ? Math.min(4096, x.length & ~1) : 0;
  const y = new Float32Array(x.length + lead);
  y.set(x.subarray(x.length - lead));
  y.set(x, lead);
  steep(y, 'low', 9200);
  const out = new Float32Array(Math.floor(x.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = y[lead + i * 2];
  return out;
}
