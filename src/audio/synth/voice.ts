import type { Rng } from '../../core/rng';
import { filter, noise } from './filter';
import { RATE, lay, secs, shape, wander, type Curve, type Wave } from './wave';

/** Where the throat resonates for each vowel: three pitches in Hz, for a grown man. */
const VOWELS: Record<string, readonly [number, number, number]> = {
  a: [730, 1090, 2440],
  e: [530, 1840, 2480],
  i: [300, 2200, 2950],
  o: [500, 860, 2410],
  u: [310, 870, 2240],
  r: [430, 1200, 1650],
  m: [240, 980, 2150],
};
const WIDTH = [90, 120, 180, 260];
const LEVEL = [1, 0.95, 0.7, 0.45];

export interface Utterance {
  sec: number;
  /** Pitch in Hz. */
  pitch: Curve;
  level: Curve;
  /** Vowels passed through on the way: `uoa` opens the mouth. */
  mouth: string;
  /** Size of the throat. 1 is a man, 2 a troll, 0.6 a child. */
  size?: number;
  /** From a clean note at 0 to a torn growl at 1. */
  rough?: number;
  /** Share of breath in it. */
  breath?: number;
}

/**
 * A throat: pulses of the vocal folds, or of whatever a monster has instead, through a mouth that
 * moves. A growl is every other pulse failing, and folds that flap on their own.
 */
export function utter(rng: Rng, u: Utterance): Wave {
  const { sec, pitch, level, mouth, size = 1, rough = 0.3, breath = 0.2 } = u;
  const source = secs(sec);
  const sway = wander(rng, 5);
  const shake = wander(rng, 28 + rough * 30);
  const flap = rng.range(26, 38);
  let phase = 0;
  let skew = 1;
  let odd = false;
  let pulse = 1;
  const open = 0.58;
  const rises = open * 0.68;
  let step = 0;
  let torn = 1;
  let slope = 0;
  for (let i = 0; i < source.length; i++) {
    // Pitch and tearing move slowly, so a look at them now and then is enough.
    if (i % 16 === 0) {
      const t = i / RATE;
      const rattle = shake(t);
      skew = 1 + 0.018 * sway(t) + rough * 0.07 * rattle;
      step = (pitch(t) * skew) / RATE;
      const next = 1 - rough * 0.45 * (0.5 + 0.5 * Math.sin(t * flap * 2 * Math.PI + rattle * 2));
      if (i === 0) torn = next;
      slope = (next - torn) / 16;
    }
    torn += slope;
    phase += step;
    if (phase >= 1) {
      phase -= Math.floor(phase);
      odd = !odd;
      pulse = (odd ? 1 - rough * 0.65 : 1) * (1 - rough * 0.4 * rng.next());
    }
    // The flow of air opens slowly and shuts at once. Its slope is what carries.
    const v =
      phase < rises
        ? Math.sin((phase / rises) * Math.PI) * 0.5
        : phase < open
          ? -Math.sin(((phase - rises) / (open - rises)) * (Math.PI / 2)) * 1.25
          : -Math.exp((open - phase) * 34) * 1.25;
    source[i] = v * pulse * torn;
  }
  if (breath > 0) {
    const air = noise(rng, sec, 'pink');
    for (let i = 0; i < source.length; i++) source[i] += air[i] * breath * 1.5;
  }
  const out = secs(sec);
  const path = [...mouth].map((c) => VOWELS[c]);
  const at = (n: number): Curve => {
    if (n === 3) return () => 3500 / size;
    return (t) => {
      const x = Math.min(0.9999, t / sec) * (path.length - 1);
      const i = Math.floor(x);
      const a = path[i][n];
      return (a + ((path[i + 1] ?? path[i])[n] - a) * (x - i)) / size;
    };
  };
  for (let n = 0; n < 4; n++) {
    const f = at(n);
    lay(
      out,
      filter(source.slice(), 'band', f, (t) => (f(t) * size) / WIDTH[n]),
      0,
      LEVEL[n],
    );
  }
  // The chest hums along below the mouth.
  lay(out, filter(source, 'low', 260 / size, 0.8), 0, 0.16);
  return shape(filter(out, 'high', 85 / size, 0.7), level);
}

/** Several throats at once, at other pitches: `[ratio, gain]`. What demons sound like. */
export function throng(rng: Rng, u: Utterance, voices: readonly (readonly number[])[]): Wave {
  const out = secs(u.sec);
  for (const [ratio, gain] of voices)
    lay(
      out,
      utter(rng, {
        ...u,
        pitch: (t) => u.pitch(t) * ratio,
        size: (u.size ?? 1) * Math.pow(ratio, -0.3),
      }),
      0,
      gain,
    );
  return out;
}

/** Breath alone: in through the teeth, or out in a hiss. */
export function pant(
  rng: Rng,
  sec: number,
  level: Curve,
  mouth: string,
  size = 1,
  sharp = 0.5,
): Wave {
  const x = noise(rng, sec, 'pink');
  const out = secs(sec);
  const path = [...mouth].map((c) => VOWELS[c]);
  for (let n = 0; n < 3; n++)
    lay(
      out,
      filter(
        x.slice(),
        'band',
        (t) => {
          const p = Math.min(0.9999, t / sec) * (path.length - 1);
          const i = Math.floor(p);
          return (path[i][n] + ((path[i + 1] ?? path[i])[n] - path[i][n]) * (p - i)) / size;
        },
        4 + sharp * 5,
      ),
      0,
      1.3 / (n + 1),
    );
  lay(out, filter(x, 'high', 3500, 0.7), 0, sharp * 0.4);
  return shape(out, level);
}
