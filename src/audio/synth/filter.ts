import type { Rng } from '../../core/rng';
import { RATE, secs, shape, type Curve, type Wave } from './wave';

type Kind = 'low' | 'high' | 'band';

/** A filter whose pitch and width may move. A band keeps its height whatever its width. */
export function filter(x: Wave, kind: Kind, f: number | Curve, q: number | Curve = 0.7): Wave {
  const F = typeof f === 'number' ? () => f : f;
  const Q = typeof q === 'number' ? () => q : q;
  const still = typeof f === 'number' && typeof q === 'number';
  let s1 = 0;
  let s2 = 0;
  let k = 0;
  let a1 = 0;
  let a2 = 0;
  let a3 = 0;
  // Shares of the input and of the two memories in what comes out.
  const m0 = kind === 'high' ? 1 : 0;
  const m2 = kind === 'low' ? 1 : kind === 'high' ? -1 : 0;
  let m1 = 0;
  for (let i = 0; i < x.length; i++) {
    if (i === 0 || (!still && i % 16 === 0)) {
      const t = i / RATE;
      const g = Math.tan((Math.PI * Math.min(20000, Math.max(12, F(t)))) / RATE);
      k = 1 / Math.max(0.3, Q(t));
      a1 = 1 / (1 + g * (g + k));
      a2 = g * a1;
      a3 = g * a2;
      m1 = kind === 'band' ? k : kind === 'high' ? -k : 0;
    }
    const v0 = x[i];
    const v3 = v0 - s2;
    const v1 = a1 * s1 + a2 * v3;
    const v2 = s2 + a2 * s1 + a3 * v3;
    s1 = 2 * v1 - s1;
    s2 = 2 * v2 - s2;
    x[i] = m0 * v0 + m1 * v1 + m2 * v2;
  }
  return x;
}

/** Two of them in a row, for a steeper edge. */
export const steep = (x: Wave, kind: 'low' | 'high', f: number | Curve): Wave =>
  filter(filter(x, kind, f, 0.54), kind, f, 1.31);

/** Lifts or lowers everything around a pitch, by some decibels. */
export function eq(x: Wave, f: number, db: number, q = 0.9): Wave {
  const a = Math.pow(10, db / 40);
  const w = (2 * Math.PI * Math.min(f, RATE * 0.45)) / RATE;
  const al = Math.sin(w) / (2 * q);
  const c = -2 * Math.cos(w);
  const n = 1 + al / a;
  return biquad(x, (1 + al * a) / n, c / n, (1 - al * a) / n, c / n, (1 - al / a) / n);
}

export function biquad(x: Wave, b0: number, b1: number, b2: number, a1: number, a2: number): Wave {
  let z1 = 0;
  let z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const y = b0 * v + z1;
    z1 = b1 * v - a1 * y + z2;
    z2 = b2 * v - a2 * y;
    x[i] = y;
  }
  return x;
}

/** `white` is even, `pink` falls like wind and water, `brown` is a rumble. */
export function noise(rng: Rng, sec: number, colour: 'white' | 'pink' | 'brown' = 'white'): Wave {
  const x = secs(sec);
  if (colour === 'white') {
    for (let i = 0; i < x.length; i++) x[i] = rng.next() * 2 - 1;
    return x;
  }
  if (colour === 'brown') {
    let v = 0;
    for (let i = 0; i < x.length; i++) {
      v = v * 0.997 + (rng.next() * 2 - 1) * 0.06;
      x[i] = v;
    }
    return x;
  }
  let [a, b, c] = [0, 0, 0];
  for (let i = 0; i < x.length; i++) {
    const w = rng.next() * 2 - 1;
    a = 0.99765 * a + w * 0.099046;
    b = 0.963 * b + w * 0.2965164;
    c = 0.57 * c + w * 1.0526913;
    x[i] = (a + b + c + w * 0.1848) * 0.22;
  }
  return x;
}

/** Air: noise through a moving band, under a level curve. */
export function gust(
  rng: Rng,
  sec: number,
  f: number | Curve,
  q: number | Curve,
  level: Curve,
  colour: 'white' | 'pink' | 'brown' = 'pink',
): Wave {
  return shape(filter(noise(rng, sec, colour), 'band', f, q), level);
}
