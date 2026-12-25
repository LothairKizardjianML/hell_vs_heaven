import type { Rng } from '../../core/rng';

/**
 * Sound as plain arrays of samples. Nothing in `src/audio/synth` needs a browser, so every sound can
 * be made in a worker, and looked at by tests and tools.
 */
export type Wave = Float32Array;

/** Samples per second. */
export const RATE = 44100;

/** A value that changes over time, in seconds. */
export type Curve = (t: number) => number;

export const secs = (s: number): Wave => new Float32Array(Math.max(1, Math.round(s * RATE)));

/** Straight lines through points: `line(0, 0, 0.01, 1, 0.3, 0)` goes up in 10 ms, then down. */
export function line(...points: number[]): Curve {
  const n = points.length;
  return (t) => {
    if (t <= points[0]) return points[1];
    for (let i = 2; i < n; i += 2)
      if (t < points[i]) {
        const k = (t - points[i - 2]) / (points[i] - points[i - 2]);
        return points[i - 1] + (points[i + 1] - points[i - 1]) * k;
      }
    return points[n - 1];
  };
}

/** The same with even ratios between points, which is how pitch and loudness are heard. */
export function glide(...points: number[]): Curve {
  const f = line(...points.map((v, i) => (i % 2 ? Math.log(Math.max(1e-5, v)) : v)));
  return (t) => Math.exp(f(t));
}

/** A blow: up within `rise` seconds, then dying away to a thousandth in `t60`. */
export const fall =
  (t60: number, rise = 0.001): Curve =>
  (t) =>
    t < 0 ? 0 : (t < rise ? t / rise : 1) * Math.exp((-6.9 * t) / t60);

/** A hump that peaks at `at` and ends at `end`. A higher `sharp` makes it narrower. */
export const hump =
  (at: number, end: number, sharp = 2): Curve =>
  (t) => {
    if (t <= 0 || t >= end) return 0;
    const k = t < at ? t / at : (end - t) / (end - at);
    return Math.pow(Math.sin((k * Math.PI) / 2), sharp);
  };

/** Slow random wandering between -1 and 1, about `hz` turns a second. */
export function wander(rng: Rng, hz: number): Curve {
  const points: number[] = [];
  const at = (i: number): number => {
    while (points.length <= i) points.push(rng.range(-1, 1));
    return points[i];
  };
  return (t) => {
    const x = Math.max(0, t * hz);
    const i = Math.floor(x);
    const k = x - i;
    return at(i) + (at(i + 1) - at(i)) * k * k * (3 - 2 * k);
  };
}

/** Lays `x` over `into`, from `at` seconds on. What sticks out is cut off. */
export function lay(into: Wave, x: Wave, at = 0, gain = 1): Wave {
  const from = Math.round(at * RATE);
  const n = Math.min(x.length, into.length - from);
  for (let i = Math.max(0, -from); i < n; i++) into[from + i] += x[i] * gain;
  return into;
}

/** Several layers in one, as long as the longest: `[wave, at, gain]`. */
export function stack(...layers: (readonly [Wave, number?, number?])[]): Wave {
  const n = Math.max(...layers.map(([x, at = 0]) => Math.round(at * RATE) + x.length));
  const out = new Float32Array(n);
  for (const [x, at = 0, gain = 1] of layers) lay(out, x, at, gain);
  return out;
}

/** Multiplies by a curve. The curve is only asked every few samples. */
export function shape(x: Wave, level: Curve): Wave {
  const step = 16;
  let a = level(0);
  for (let i = 0; i < x.length; i += step) {
    const b = level((i + step) / RATE);
    const end = Math.min(step, x.length - i);
    for (let j = 0; j < end; j++) x[i + j] *= a + ((b - a) * j) / step;
    a = b;
  }
  return x;
}

export function gain(x: Wave, k: number): Wave {
  for (let i = 0; i < x.length; i++) x[i] *= k;
  return x;
}

export function peak(x: Wave): number {
  let p = 0;
  for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]));
  return p;
}

/** Brings the highest peak to `to`. */
export function normal(x: Wave, to = 1): Wave {
  const p = peak(x);
  return p > 0 ? gain(x, to / p) : x;
}

/** Bends peaks over, which adds weight and grit. The input is brought to full height first. */
export function drive(x: Wave, k: number): Wave {
  normal(x);
  const out = 1 / Math.tanh(k);
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) * out;
  return x;
}

/** Plays at another speed, `rate` times as fast. */
export function respeed(x: Wave, rate: number): Wave {
  const out = new Float32Array(Math.max(1, Math.floor(x.length / rate)));
  for (let i = 0; i < out.length; i++) {
    const p = i * rate;
    const j = Math.floor(p);
    const a = x[j];
    out[i] = a + ((x[j + 1] ?? 0) - a) * (p - j);
  }
  return out;
}

export function reverse(x: Wave): Wave {
  return x.slice().reverse();
}

/** Holds loud parts down so that quiet ones come forward. */
export function squash(x: Wave, over: number, ratio: number, release = 0.08): Wave {
  normal(x);
  const up = Math.exp(-1 / (0.0015 * RATE));
  const down = Math.exp(-1 / (release * RATE));
  let e = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    e = a > e ? a + (e - a) * up : a + (e - a) * down;
    if (e > over) x[i] *= Math.pow(e / over, 1 / ratio - 1);
  }
  return normal(x);
}

/** Short ramps at both ends, so that nothing starts or stops with a click. */
export function trim(x: Wave, start = 0.0008, end = 0.012): Wave {
  const a = Math.min(x.length, Math.round(start * RATE));
  const b = Math.min(x.length, Math.round(end * RATE));
  for (let i = 0; i < a; i++) x[i] *= i / a;
  for (let i = 0; i < b; i++) x[x.length - 1 - i] *= i / b;
  return x;
}

/** Drops a silent tail, so that it takes no memory. */
export function dock(x: Wave, floor = 0.0006): Wave {
  let n = x.length;
  while (n > 64 && Math.abs(x[n - 1]) < floor) n--;
  return n < x.length ? x.slice(0, n) : x;
}

/** Makes the end run into the start, by laying the last `over` seconds under the first. */
export function loop(x: Wave, over: number): Wave {
  const n = Math.round(over * RATE);
  const out = x.slice(0, x.length - n);
  for (let i = 0; i < n; i++) {
    const k = i / n;
    out[i] = x[i] * Math.sqrt(k) + x[out.length + i] * Math.sqrt(1 - k);
  }
  return out;
}
