export type P2 = readonly [number, number];
export const TAU = Math.PI * 2;
export const wave = (t: number): number => Math.sin(t * TAU);

/** Moments of a movement, from 0 to 1. What a moment leaves out is as it is at rest. */
export type Keys<P> = readonly (readonly [number, Partial<P>])[];

export interface Clip<P> {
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
  loops?: boolean;
}

/** Writes out the three clips of every move: `slam.warn`, `slam.hit` and `slam.rise`. */
export function clipsOf<P>(
  basic: Record<string, Clip<P>>,
  acts: Record<string, Act<P>>,
): Record<string, Clip<P>> {
  const out = { ...basic };
  for (const [id, a] of Object.entries(acts)) {
    const raised = a.warn[a.warn.length - 1][1];
    const last = a.hit[a.hit.length - 1][1];
    out[`${id}.warn`] = { span: 1, keys: [[0, {}], ...a.warn] };
    out[`${id}.hit`] = {
      span: a.span,
      loops: a.loops,
      keys: a.hit[0][0] > 0 ? [[0, raised], ...a.hit] : a.hit,
    };
    out[`${id}.rise`] = {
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
