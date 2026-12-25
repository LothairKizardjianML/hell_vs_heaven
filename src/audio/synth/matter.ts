import type { Rng } from '../../core/rng';
import { filter, gust, noise } from './filter';
import {
  RATE,
  fall,
  glide,
  hump,
  lay,
  line,
  normal,
  respeed,
  secs,
  shape,
  wander,
  type Curve,
  type Wave,
} from './wave';

/** One way an object can ring: its pitch, its strength, and the seconds until it has died away. */
export type Mode = readonly [f: number, a: number, t60: number];

/** What a contact of `ms` milliseconds leaves of a pitch. Soft things touch for longer. */
function contact(f: number, ms: number): number {
  const x = 2 * f * ms * 0.001;
  return Math.abs(x - 1) < 0.02 ? Math.PI / 4 : Math.abs(Math.cos((Math.PI * x) / 2) / (1 - x * x));
}

/**
 * Rings an object: a bank of resonances, set off by one blow or driven by a longer input such as a
 * scrape. The pitches belong to the object and stay the same. Where it is struck changes with every
 * blow, and with it how strongly each one answers.
 */
export function ring(
  rng: Rng,
  modes: readonly Mode[],
  sec: number,
  o: {
    /** Milliseconds of contact: 0.1 for steel on steel, 2 for a fist. */
    ms?: number;
    /** How much strengths change from blow to blow, from 0 to 1. */
    vary?: number;
    /** Splits each resonance in two that beat against each other, by this share of its pitch. */
    beat?: number;
    /** Seconds that high resonances take to wake, as they do in a gong. */
    bloom?: number;
    /** Drives the object for as long as it lasts. Without it, one blow. */
    by?: Wave;
  } = {},
): Wave {
  const { ms = 0.1, vary = 0.6, beat = 0, bloom = 0, by } = o;
  const out = secs(sec);
  for (const [f0, a0, t60] of modes) {
    if (f0 > RATE * 0.45 || f0 < 15) continue;
    const a = a0 * contact(f0, ms) * (1 - vary * rng.next()) * (rng.chance(0.5) ? 1 : -1);
    if (Math.abs(a) < 1e-4) continue;
    const pair = beat > 0 ? [f0 * (1 - beat * rng.next()), f0 * (1 + beat * rng.next())] : [f0];
    for (const f of pair) {
      const w = (2 * Math.PI * f) / RATE;
      const r = Math.exp(-6.9 / (t60 * RATE));
      const c = 2 * r * Math.cos(w);
      const d = r * r;
      const g = (a / pair.length) * Math.sin(w);
      let y1 = 0;
      let y2 = 0;
      if (by) {
        // Kept level, so that a long ring does not drown a short one.
        const k = g * Math.min(1, 12 / (t60 * 1000)) * 3;
        const n = out.length;
        for (let i = 0; i < n; i++) {
          const y = (i < by.length ? by[i] * k : 0) + c * y1 - d * y2;
          y2 = y1;
          y1 = y;
          out[i] += y;
        }
        continue;
      }
      const n = Math.min(out.length, Math.ceil(t60 * 1.15 * RATE));
      const wake = bloom > 0 ? 1 - Math.exp(-1 / (bloom * RATE * Math.min(3, f / 800))) : 1;
      let up = bloom > 0 ? 0 : 1;
      y1 = g;
      for (let i = 0; i < n; i++) {
        out[i] += y1 * up;
        const y = c * y1 - d * y2;
        y2 = y1;
        y1 = y;
        up += (1 - up) * wake;
      }
    }
  }
  return out;
}

/** Bars bend: their resonances spread out ever further. Swords, rods, bones and beams. */
export function bar(f1: number, count: number, t60: number, damp = 1): Mode[] {
  return Array.from({ length: count }, (_, i) => {
    const r = Math.pow((i + 1.5) / 1.5, 2);
    return [f1 * r, 1 / Math.pow(i + 1, 0.35), t60 / Math.pow(r, 0.5 * damp)] as const;
  });
}

/**
 * A blade in a hand. It bends and it twists, and the two do not agree, which gives steel its bite.
 * The hand stops everything slow.
 */
export function blade(rng: Rng, f1: number, t60: number, count = 26): Mode[] {
  const out: Mode[] = [];
  for (let i = 1; out.length < count && i < 60; i++) {
    const bend = f1 * Math.pow((i + 1.5) / 1.5, 2);
    const twist = f1 * 5.3 * i * (1 + 0.002 * i * i) * rng.range(0.985, 1.015);
    for (const [f, k] of [
      [bend, 1],
      [twist, 0.75],
    ]) {
      if (f < 260 || f > 13000) continue;
      const hold = f / (f + 420);
      out.push([
        f,
        (k * hold) / Math.pow(f / 900, 0.25),
        (t60 * hold) / Math.pow(f / 900 + 1, 0.4),
      ]);
    }
  }
  return out;
}

/** Plates have as many resonances high up as low down. Shields, armour, doors and slabs. */
export function plate(
  rng: Rng,
  lo: number,
  hi: number,
  count: number,
  t60: number,
  damp = 1,
): Mode[] {
  return Array.from({ length: count }, (_, i) => {
    const f = lo + (hi - lo) * ((i + rng.next() * 0.9) / count);
    return [f, 1 / Math.sqrt(1 + i * 0.35), t60 / Math.pow(f / lo, 0.6 * damp)] as const;
  });
}

/** Church bells are tuned: a hum below, the note, a minor third, a fifth, and the octave. */
export function church(f: number, t60: number, dull = 1): Mode[] {
  const parts: [number, number, number][] = [
    [0.5, 0.55, 1.3],
    [1, 0.8, 1],
    [1.196, 0.75, 0.8],
    [1.5, 0.35, 0.55],
    [2, 1, 0.6],
    [2.51, 0.35, 0.36],
    [2.66, 0.3, 0.34],
    [3.01, 0.5, 0.3],
    [4.17, 0.4, 0.2],
    [5.43, 0.3, 0.14],
    [6.79, 0.22, 0.1],
    [8.21, 0.15, 0.07],
    [9.7, 0.1, 0.05],
  ];
  return parts.map(([r, a, t]) => [f * r, a / Math.pow(r, 0.4 * dull), t60 * t]);
}

/** A bowl or a glass, whose resonances climb with the square of their number. */
export const bowl = (f: number, t60: number, count = 6): Mode[] =>
  Array.from({ length: count }, (_, i) => {
    const r = Math.pow(i + 2, 2) / 4 - i * 0.12;
    return [f * r, 1 / (1 + i * 0.7), t60 / (1 + i * 0.8)] as const;
  });

/** Turns a mode list into one of the same object with other damping, as when a hand holds it. */
export const held = (modes: readonly Mode[], k: number): Mode[] =>
  modes.map(([f, a, t]) => [f, a, t * k]);

/** A dull blow that is felt more than heard. Its pitch sinks as the push dies. */
export function thump(from: number, to: number, t60: number, rise = 0.002): Wave {
  const x = secs(t60 * 1.1);
  const env = fall(t60, rise);
  let p = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / RATE;
    p += (to + (from - to) * Math.exp(-t / (t60 * 0.16))) / RATE;
    x[i] = Math.sin(p * 2 * Math.PI) * env(t);
  }
  return x;
}

/** A tone that follows a curve. For whistles and hums only: bare tones sound like a machine. */
export function tone(sec: number, f: Curve, level: Curve, shapeOf: 'sine' | 'reed' = 'sine'): Wave {
  const x = secs(sec);
  let p = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / RATE;
    p += f(t) / RATE;
    const s = Math.sin(p * 2 * Math.PI);
    x[i] = (shapeOf === 'sine' ? s : Math.tanh(s * 3 + 0.6) * 0.7) * level(t);
  }
  return x;
}

/** Very short contact noise: the click and the grit of an impact. */
export const snap = (rng: Rng, f: number, q: number, t60: number): Wave =>
  gust(rng, t60 * 1.2, f, q, fall(t60, 0.0004), 'white');

/**
 * Throws small sounds about at random: `density` says how many a second, `level` how loud. Each one
 * is played at a speed and a strength of its own.
 */
export function strew(
  rng: Rng,
  sec: number,
  grains: readonly Wave[],
  density: Curve,
  level: Curve,
  speed: readonly [number, number] = [0.8, 1.3],
): Wave {
  const out = secs(sec);
  let t = 0;
  while (t < sec) {
    const d = Math.max(0.5, density(t));
    t += -Math.log(1 - rng.next()) / d;
    if (t >= sec) break;
    const g = respeed(rng.pick(grains), rng.range(speed[0], speed[1]));
    // Most are faint and a few stand out.
    lay(out, g, t, level(t) * Math.pow(rng.next(), 1.8));
  }
  return out;
}

/** Bits of stone breaking off and bouncing. */
export function rubble(rng: Rng, sec: number, size = 1, most = 60): Wave {
  const bits = Array.from({ length: 6 }, () => {
    const f = rng.range(500, 1900) / size;
    return ring(rng, plate(rng, f, f * 4, 7, 0.035 * size), 0.07 * size, { ms: 0.4 * size });
  });
  return strew(rng, sec, bits, glide(0, most * 1.6, sec, 8), glide(0, 1, sec, 0.1), [0.5, 1.5]);
}

/** Links of a chain knocking against each other. */
export function links(rng: Rng, sec: number, density: Curve, level: Curve, size = 1): Wave {
  const bits = Array.from({ length: 5 }, () => {
    const f = rng.range(1500, 2600) / size;
    return ring(rng, bar(f, 5, 0.12 * size), 0.13 * size, { ms: 0.12, beat: 0.004 });
  });
  return strew(rng, sec, bits, density, level, [0.75, 1.35]);
}

/** Wood that splits: a run of sharp cracks in a short hollow body. */
export function splinter(rng: Rng, sec: number, density: Curve, level: Curve, f = 420): Wave {
  const bits = Array.from({ length: 5 }, () =>
    normal(
      ring(rng, bar(f * rng.range(0.8, 1.6), 6, 0.05), 0.07, {
        ms: 0.3,
        by: snap(rng, rng.range(1400, 3800), 0.8, 0.008),
      }),
    ),
  );
  return strew(rng, sec, bits, density, level, [0.7, 1.5]);
}

/** Air trapped in something wet. Its pitch rises as it escapes. */
function bubble(rng: Rng, f: number, thick: number): Wave {
  const d = thick * (0.13 * (f / 3.26) + 0.0072 * Math.pow(f / 3.26, 1.5));
  const sec = Math.min(0.2, 6 / d);
  const x = secs(sec);
  let p = rng.next();
  for (let i = 0; i < x.length; i++) {
    const t = i / RATE;
    p += (f * (1 + 0.1 * d * t)) / RATE;
    x[i] = Math.sin(p * 2 * Math.PI) * Math.exp(-d * t);
  }
  return x;
}

/** Water, slime and blood. `f` is how small its bubbles are, `thick` how soon they die. */
export function wet(rng: Rng, sec: number, density: Curve, level: Curve, f = 700, thick = 1): Wave {
  const bits = Array.from({ length: 8 }, () =>
    bubble(rng, f * Math.pow(2, rng.range(-1.2, 1.2)), thick),
  );
  return strew(rng, sec, bits, density, level, [0.7, 1.6]);
}

/** Cloth and leather: soft noise torn by many small folds. */
export function cloth(rng: Rng, sec: number, level: Curve, rough = 1, f = 1700): Wave {
  const x = gust(rng, sec, (t) => f * (0.7 + 0.6 * level(t)), 0.6, level, 'pink');
  const folds = wander(rng, 46);
  return shape(x, (t) => Math.max(0.05, 1 + folds(t) * rough));
}

/**
 * Fire: a flutter low down, a hiss that swells with it, and sparks. `size` sets how low it roars.
 */
export function blaze(rng: Rng, sec: number, level: Curve, size = 1, sparks = 26): Wave {
  const slow = wander(rng, 7);
  const fast = wander(rng, 23);
  const lick: Curve = (t) => Math.max(0.08, 0.62 + 0.3 * slow(t) + 0.22 * fast(t));
  const roar = gust(rng, sec, 150 / size, 0.5, (t) => level(t) * lick(t) * 2.6, 'brown');
  const body = gust(
    rng,
    sec,
    (t) => (420 + 420 * lick(t)) / size,
    0.6,
    (t) => level(t) * lick(t) * 0.9,
    'pink',
  );
  const hiss = gust(rng, sec, 3600, 0.5, (t) => level(t) * Math.pow(lick(t), 3) * 0.28, 'white');
  const pops = Array.from({ length: 6 }, () => snap(rng, rng.range(1300, 6000), 2.4, 0.012));
  const out = lay(lay(roar, body), hiss);
  return lay(
    out,
    strew(
      rng,
      sec,
      pops,
      (t) => sparks * level(t),
      (t) => 0.9 * Math.sqrt(level(t)),
      [0.5, 1.6],
    ),
  );
}

/** A burst: the crack of the air, a roar that darkens as it grows, a push below, and what falls. */
export function burst(rng: Rng, size: number, bright = 1): Wave {
  const sec = 0.5 + size * 0.7;
  const churn = wander(rng, 18);
  const x = filter(
    noise(rng, sec, 'pink'),
    'low',
    glide(0, 9000 * bright, 0.04, 2600 * bright, sec, 90),
    0.8,
  );
  shape(x, (t) => fall(sec * 0.95, 0.0015)(t) * (1 + 0.35 * churn(t)) * 3);
  lay(x, thump(150 / size, 34, 0.34 + size * 0.3), 0, 1.1);
  lay(x, snap(rng, 2600 * bright, 0.5, 0.02), 0, 0.8);
  return x;
}

/** Metal dragged over metal or stone: it catches and slips, faster and slower. */
export function scrape(
  rng: Rng,
  modes: readonly Mode[],
  sec: number,
  speed: Curve,
  level: Curve,
): Wave {
  const by = secs(sec);
  let next = 0;
  for (let i = 0; i < by.length; i++) {
    const t = i / RATE;
    if (t < next) {
      by[i] = (rng.next() - 0.5) * 0.24 * level(t);
      continue;
    }
    by[i] = rng.range(0.4, 1) * level(t);
    next = t + rng.range(0.4, 1.6) / Math.max(20, speed(t));
  }
  return ring(rng, modes, sec, { by, vary: 0.4 });
}

/** Wings: one beat of heavy feathers, or of leather. */
export function wingbeat(rng: Rng, sec: number, leather = false): Wave {
  const push = hump(sec * 0.3, sec, 2.2);
  const x = gust(
    rng,
    sec,
    leather ? line(0, 420, sec * 0.3, 240, sec, 120) : line(0, 900, sec * 0.3, 520, sec, 240),
    0.8,
    (t) => push(t) * 2,
    'pink',
  );
  lay(
    x,
    gust(rng, sec, leather ? 90 : 120, 0.8, (t) => push(t) * 3, 'brown'),
  );
  if (leather) lay(x, snap(rng, 500, 1, 0.05), sec * 0.24, 0.7);
  else
    lay(
      x,
      cloth(rng, sec, (t) => push(t) * 0.5, 1.3, 4200),
      0.02,
    );
  return x;
}

/** A stretched skin: a low note that sinks, resonances that do not agree, and the stick. */
export function skin(rng: Rng, f: number, t60: number, hard = 1): Wave {
  const x = secs(t60 * 1.2);
  const parts: Mode[] = [
    [f * 1.59, 0.5, t60 * 0.5],
    [f * 2.14, 0.34, t60 * 0.38],
    [f * 2.3, 0.24, t60 * 0.32],
    [f * 2.65, 0.22, t60 * 0.26],
    [f * 2.92, 0.16, t60 * 0.22],
    [f * 3.5, 0.12, t60 * 0.18],
    [f * 4.06, 0.09, t60 * 0.14],
  ];
  lay(x, thump(f * 1.5, f, t60, 0.003));
  lay(x, ring(rng, parts, t60 * 0.7, { ms: 2.2 / hard, vary: 0.5 }), 0, 0.7);
  lay(x, snap(rng, 900 * hard, 0.6, 0.03), 0, 0.35 * hard);
  lay(x, gust(rng, 0.2, 260, 0.6, fall(0.16), 'pink'), 0, 0.5);
  return x;
}
