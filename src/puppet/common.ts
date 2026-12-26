import type { Tones } from '../art/carve';
import { toned, type Brush, type Line } from './brush';
import type { Cloth, Part } from './doll';
import { P } from './palette';
import type { Ribbon } from './ribbon';

/** Rings of steel sewn over cloth: what shows wherever plate does not reach. */
export function mail(b: Brush, o: Line, t: Tones = P.mail): void {
  b.form(o, t, { shade: 0.5, glint: 0.18, lift: -0.2 });
  b.within(o, () => {
    for (let y = -4; y < 10; y += 0.5)
      for (let x = -2.4 + (Math.round(y * 2) % 2) * 0.22; x < 2.4; x += 0.44)
        b.flat(`${x - 0.14},${y} ${x},${y - 0.12} ${x + 0.14},${y} ${x},${y + 0.08}`, t[4], 0.34);
  });
}

/** The same piece, longer or shorter, wider or narrower about its joint. */
export const sized = (part: Part, sx: number, sy = sx): Part => {
  const [x0, y0, x1, y1] = part.box;
  return {
    ...part,
    box: [x0 * sx, y0 * sy, x1 * sx, y1 * sy],
    aura: part.aura && [
      part.aura[0] * sx,
      part.aura[1],
      part.aura[2],
      (part.aura[3] ?? 0) * sx,
      (part.aura[4] ?? 0) * sy,
    ],
    paint: (b) => b.at(0, 0, 0, () => part.paint(b), sx, sy),
  };
};

type Hem = readonly (readonly [number, number])[];

/** Where a hem ends at some place between its corners. */
function hemAt(hem: Hem, u: number): number {
  for (let i = 1; i < hem.length; i++) {
    const [[a, p], [b, q]] = [hem[i - 1], hem[i]];
    if (u <= b) return p + ((q - p) * (u - a)) / (b - a || 1);
  }
  return hem[hem.length - 1][1];
}

/** Torn cloth, painted in long soft folds that darken toward the root and fray at the hem. */
export const rag =
  (t: Tones, lining: Tones, hem: Hem, trim?: number) =>
  (r: Ribbon, flat?: number): void => {
    r.strip(-1, 1, hem);
    if (flat !== undefined) return r.fill(flat);
    r.fill(toned(t, 2));
    const part = (from: number, to: number): [number, number][] => [
      [from, hemAt(hem, from)],
      ...hem.filter(([u]) => u > from && u < to).map(([u, v]): [number, number] => [u, v]),
      [to, hemAt(hem, to)],
    ];
    // Folds: a valley of shadow, a slope, and light along the ridge.
    for (const [from, to, tone, alpha] of [
      [-0.8, -0.52, 1, 0.7],
      [-0.72, -0.6, 0.4, 0.6],
      [-1, -0.86, 3, 0.7],
      [-0.42, -0.1, 3, 0.55],
      [-0.34, -0.2, 3.8, 0.4],
      [0, 0.34, 1, 0.75],
      [0.1, 0.24, 0.4, 0.6],
      [0.42, 0.66, 3, 0.5],
      [0.74, 1, 1, 0.75],
      [0.86, 1, 0.4, 0.6],
    ]) {
      r.strip(from, to, part(from, to), 0.03);
      r.fill(toned(t, tone), alpha);
    }
    for (const u of [-0.5, -0.05, 0.38, 0.7])
      r.line(
        [
          [u, 0.06],
          [u + 0.03, 0.4],
          [u - 0.02, hemAt(hem, u) * 0.94],
        ],
        t[0],
        0.12,
        0.6,
      );
    if (trim !== undefined)
      r.line(
        hem.map(([u, v]): [number, number] => [u * 0.96, v - 0.03]),
        trim,
        0.16,
        0.8,
      );
    r.strip(-1, 1, hem);
    r.wash(lining[0], 0.8, 0.45, -0.05);
    r.strip(-1, 1, hem);
    r.wash(toned(t, 0.4), 0.5, 0.6, 1.02);
    r.strip(-1, 1, hem);
    r.ink(t[0], 0.1);
  };

/** Horsehair or long hair that streams from one point of the head. */
export const plume = (
  hair: Tones,
  x: number,
  y: number,
  length: number,
  half: number,
  deg: number,
  lift = 0,
): Cloth => ({
  spec: {
    beads: 9,
    length,
    weight: 280,
    air: 2.4,
    stiff: [0.8, 0.06],
    pace: [2.4, 1.1],
    breeze: 7,
  },
  layer: 'hair',
  root: (_j, p, on) => [on.head(x, y), deg - p.lean * 0.3],
  wide: (v) => half * (0.5 + 2.2 * v * (1 - v)) * (1 - v ** 4) + 0.04,
  ripple: 0.5,
  draw(r, flat) {
    const hem = [
      [-1, 0.9],
      [-0.5, 0.99],
      [-0.1, 0.92],
      [0.3, 1],
      [0.7, 0.88],
      [1, 0.94],
    ] as const;
    r.strip(-1, 1, hem);
    if (flat !== undefined) return r.fill(flat);
    const t = (i: number): number => toned(hair, i + lift);
    r.fill(t(2));
    r.strip(0.2, 1, [
      [0.3, 0.98],
      [1, 0.92],
    ]);
    r.fill(t(1), 0.8);
    for (const [u, c, a] of [
      [-0.7, 3.4, 0.7],
      [-0.35, 4, 0.7],
      [0, 0.6, 0.6],
      [0.4, 3, 0.5],
      [0.75, 0.6, 0.6],
    ])
      r.line(
        [
          [u * 0.5, 0.03],
          [u, 0.4],
          [u * 0.8, 0.93],
        ],
        t(c),
        0.12,
        a,
      );
  },
});
