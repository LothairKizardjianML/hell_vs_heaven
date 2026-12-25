import type { Slab, Tones } from './carve';

type Pt = readonly [number, number];

/** One fold of a hanging cloth, as flat as if cut from paper. Neighbours share their edges. */
export interface Fold {
  /** Where it begins and ends across the cloth, 0 to 1, at the top and at the hem. */
  top: readonly [number, number];
  hem: readonly [number, number];
  /** Tone, 0 to 5. */
  tone: number;
  /** How far down it reaches: 1 is the usual hem. */
  len: number;
}

/** Writes folds in short: `edge0 edge1 tone len`, with the same edges at the top and at the hem. */
export const folds = (...rows: readonly (readonly [number, number, number, number])[]): Fold[] =>
  rows.map(([a, b, tone, len]) => ({ top: [a, b], hem: [a, b], tone, len }));

/** How a cloth hangs. Angles are in degrees: 0 straight down, 90 straight back. */
export interface Hang {
  x: number;
  y: number;
  len: number;
  /** Angle at the top, and how much it has turned at the hem. */
  angle: number;
  curl: number;
  /** Size of a wave that runs down it, in degrees, and where the wave is, 0 to 1. */
  wave?: number;
  phase?: number;
  /** Width at the top and at the hem. */
  wide: readonly [number, number];
}

const STEPS = 7;
const RAD = Math.PI / 180;

/** The two edges of a hanging cloth, from top to hem. */
export function edges(h: Hang): { left: Pt[]; right: Pt[] } {
  const { len, angle, curl, wave = 0, phase = 0, wide } = h;
  let { x, y } = h;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const v = i / STEPS;
    const a = (angle + curl * v + wave * Math.sin((phase - v * 0.8) * Math.PI * 2) * v) * RAD;
    const half = (wide[0] + (wide[1] - wide[0]) * v) / 2;
    // The back edge lies away from the body.
    left.push([x - Math.cos(a) * half, y - Math.sin(a) * half]);
    right.push([x + Math.cos(a) * half, y + Math.sin(a) * half]);
    x -= (Math.sin(a) * len) / STEPS;
    y += (Math.cos(a) * len) / STEPS;
  }
  return { left, right };
}

/** Draws a cloth fold by fold between two edges. Each fold ends in a torn point. */
export function drape(s: Slab, e: { left: Pt[]; right: Pt[] }, t: Tones, list: readonly Fold[]) {
  const n = e.left.length - 1;
  const at = (u: number, v: number): Pt => {
    const q = Math.min(n - 1e-6, v * n);
    const i = Math.max(0, Math.floor(q));
    const f = q - i;
    const [ax, ay] = e.left[i];
    const [bx, by] = e.left[i + 1];
    const [cx, cy] = e.right[i];
    const [dx, dy] = e.right[i + 1];
    const lx = ax + (bx - ax) * f;
    const ly = ay + (by - ay) * f;
    return [lx + (cx + (dx - cx) * f - lx) * u, ly + (cy + (dy - cy) * f - ly) * u];
  };
  const edge = (f: Fold, side: 0 | 1, v: number): Pt =>
    at(f.top[side] + (f.hem[side] - f.top[side]) * v, v);
  for (const f of list) {
    const pts: number[] = [];
    const m = Math.max(2, Math.ceil(n * f.len));
    const end = Math.min(1, f.len);
    for (let i = 0; i <= m; i++) pts.push(...edge(f, 0, (end * i * 0.93) / m));
    pts.push(...at((f.hem[0] + f.hem[1] * 2) / 3, end));
    for (let i = m; i >= 0; i--) pts.push(...edge(f, 1, (end * i * 0.9) / m));
    s.fill(pts, t[Math.max(0, Math.min(5, f.tone + s.lift))]);
  }
}

/** The joints a skirt has to know. */
interface Legs {
  hip: Pt;
  knee: readonly [Pt, Pt];
  foot: readonly [Pt, Pt];
}
const MAIL = folds(
  [0, 0.2, 1, 0.92],
  [0.2, 0.42, 2, 1],
  [0.42, 0.62, 3, 0.94],
  [0.62, 0.82, 2, 1],
  [0.82, 1, 3, 0.9],
);

/** Cloth or mail around the hips, down to somewhere above the knee, spread by the legs. */
export function skirt(
  s: Slab,
  j: Legs,
  t: Tones,
  long: number,
  list: readonly Fold[] = MAIL,
  wide = 2.7,
): void {
  const [hx, hy] = j.hip;
  const back = Math.min(j.knee[0][0], j.knee[1][0], hx - wide * 0.6) - wide * 0.34;
  const front = Math.max(j.knee[0][0], j.knee[1][0], hx + wide * 0.5) + wide * 0.3;
  const y = hy + long;
  drape(
    s,
    {
      left: [
        [hx - wide, hy - 1.6],
        [hx - wide * 1.18 + (back - hx + wide) * 0.3, hy + long * 0.4],
        [back * 0.75 + (hx - wide) * 0.25, y],
      ],
      right: [
        [hx + wide, hy - 1.6],
        [hx + wide * 1.18 + (front - hx - wide) * 0.3, hy + long * 0.4],
        [front * 0.75 + (hx + wide) * 0.25, y],
      ],
    },
    t,
    list,
  );
}

/** A robe from the chest down to the feet. It hides the legs, trails behind and sways. */
export function robe(
  s: Slab,
  j: Legs & { chest: Pt },
  t: Tones,
  wide: readonly [number, number],
  sway: number,
  list: readonly Fold[],
): void {
  const [cx, cy] = j.chest;
  const [hx, hy] = j.hip;
  const ground = Math.max(j.foot[0][1], j.foot[1][1]) + 1.4;
  const back = Math.min(j.foot[0][0], j.foot[1][0], hx - wide[1] * 0.4) - wide[1] * 0.3 - sway;
  const front =
    Math.max(j.foot[0][0], j.foot[1][0], hx + wide[1] * 0.3) + wide[1] * 0.22 - sway * 0.4;
  drape(
    s,
    {
      left: [
        [cx - wide[0], cy],
        [hx - wide[0] * 1.1, hy],
        [(hx - wide[0]) * 0.4 + back * 0.6, (hy + ground) / 2],
        [back, ground],
      ],
      right: [
        [cx + wide[0], cy],
        [hx + wide[0] * 1.05, hy],
        [(hx + wide[0]) * 0.4 + front * 0.6, (hy + ground) / 2],
        [front, ground],
      ],
    },
    t,
    list,
  );
}
