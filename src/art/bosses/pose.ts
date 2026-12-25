import { Slab, type Tones } from '../carve';
import { limb } from '../paint';

export type P2 = readonly [number, number];
export const TAU = Math.PI * 2;
export const wave = (t: number): number => Math.sin(t * TAU);

/** Moments of a movement, from 0 to 1. What a moment leaves out is as it is at rest. */
export type Keys<P> = readonly (readonly [number, Partial<P>])[];

export interface Clip<P> {
  /** Pictures it is made of. */
  n: number;
  /** Frames of the game it lasts, or those of one turn when it goes round. */
  span: number;
  loops?: boolean;
  keys: Keys<P>;
}

/** The two halves of a move. It gets up again by itself. */
export interface Act<P> {
  warn: Keys<P>;
  hit: Keys<P>;
  span: number;
  n?: number;
  loops?: boolean;
}

/** A creature that does not stand on two legs. */
export interface Beast<P extends object = Record<string, number>> {
  /** Size of the picture, and where the middle of its feet goes. */
  frame: readonly [number, number, number, number];
  ink: number;
  /** Colour and strength of the light from behind. */
  back: readonly [number, number];
  rest: P;
  clips: Record<string, Clip<P>>;
  /** `t` is how far through its clip it is, for whatever goes round. */
  draw(s: Slab, p: P, t: number): void;
}

const WARN = 6;
const RISE = 4;

/** Writes out the three clips of every move: `slam.warn`, `slam.hit` and `slam.rise`. */
export function clipsOf<P>(
  basic: Record<string, Clip<P>>,
  acts: Record<string, Act<P>>,
): Record<string, Clip<P>> {
  const out = { ...basic };
  for (const [id, a] of Object.entries(acts)) {
    const raised = a.warn[a.warn.length - 1][1];
    const last = a.hit[a.hit.length - 1][1];
    out[`${id}.warn`] = { n: WARN, span: 1, keys: [[0, {}], ...a.warn] };
    out[`${id}.hit`] = {
      n: a.n ?? 8,
      span: a.span,
      loops: a.loops,
      keys: a.hit[0][0] > 0 ? [[0, raised], ...a.hit] : a.hit,
    };
    out[`${id}.rise`] = {
      n: RISE,
      span: 1,
      keys: [
        [0, last],
        [1, {}],
      ],
    };
  }
  return out;
}

/** The body at one moment of a clip. */
export function poseAt<P extends object>(rest: P, { keys }: Clip<P>, t: number): P {
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1][0] <= t) i++;
  const [t0, a] = keys[i];
  const [t1, b] = keys[Math.min(i + 1, keys.length - 1)];
  const k = t1 > t0 ? Math.max(0, Math.min(1, (t - t0) / (t1 - t0))) : 0;
  const q = k * k * (3 - 2 * k);
  const out = { ...rest } as Record<string, number>;
  const from = { ...rest, ...a } as Record<string, number>;
  const to = { ...rest, ...b } as Record<string, number>;
  for (const key of Object.keys(out)) out[key] = from[key] + (to[key] - from[key]) * q;
  return out as P;
}

/** Picture `i` of a clip, `size` times as large as life. */
export function carveBeast<P extends object>(
  b: Beast<P>,
  clip: string,
  i: number,
  k: number,
): Slab {
  const c = b.clips[clip];
  const t = c.loops ? i / c.n : c.n > 1 ? i / (c.n - 1) : 0;
  const s = new Slab(...b.frame, k);
  b.draw(s, poseAt(b.rest, c, t), t);
  s.rim(...b.back);
  s.ink(b.ink);
  return s;
}

/** The joint between two bones that reach from `a` to `b`, on the side given by `way`. */
export function joint(a: P2, b: P2, l0: number, l1: number, way: number): P2 {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const d = Math.max(0.1, Math.min(l0 + l1 - 0.05, Math.hypot(dx, dy)));
  const q = (l0 * l0 - l1 * l1 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l0 * l0 - q * q)) * way;
  const [ux, uy] = [dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy)];
  return [a[0] + ux * q - uy * h, a[1] + uy * q + ux * h];
}

/** How a foot travels: swept back on the ground, brought forward through the air. */
export function tread(t: number, long: number, high: number): P2 {
  const q = ((t % 1) + 1) % 1;
  if (q < 0.5) return [long * (1 - q * 4), 0];
  const k = (q - 0.5) / 0.5;
  return [long * (-1 + 2 * (k * k * (3 - 2 * k))), -Math.sin(k * Math.PI) * high];
}

/** A swelling limb: thick at the root, thin at the joint, drawn as one mass with its muscle. */
export function haunch(s: Slab, a: P2, b: P2, w0: number, w1: number, t: Tones, rim = 2): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const deg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  s.at(a[0], a[1], deg, () =>
    s.carve(
      [
        ...[-w0 * 0.8, -w0 * 0.5, 0, -w0, l * 0.35, -w0 * 0.96, l * 0.75, -w1 * 1.15],
        ...[l + w1 * 0.3, -w1, l + w1 * 0.5, w1 * 0.9, l * 0.7, w1 * 1.2, l * 0.3, w0 * 0.95],
        ...[-w0 * 0.2, w0 * 0.9, -w0 * 0.9, w0 * 0.3],
      ],
      t,
      { as: 'round', rim },
    ),
  );
}

/** A chain of points swept along a curve: tails, necks. Widths go from `w0` to `w1`. */
export function sweep(
  s: Slab,
  at: (u: number) => P2,
  n: number,
  w0: number,
  w1: number,
  t: Tones,
  each?: (u: number, p: P2, w: number, deg: number) => void,
): void {
  for (let i = 0; i < n; i++) {
    const [u, v] = [i / n, (i + 1) / n];
    const [a, b] = [at(u), at(v)];
    const [wa, wb] = [w0 + (w1 - w0) * u, w0 + (w1 - w0) * v];
    // Each piece begins a little inside the one before, so that no gap opens in a bend.
    const back: P2 = [a[0] - (b[0] - a[0]) * 0.35, a[1] - (b[1] - a[1]) * 0.35];
    limb(s, ...back, ...b, wa, wb, t, Math.max(0.6, wa * 0.55));
    each?.(v, b, wb, (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
  }
}
