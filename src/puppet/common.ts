import type { Tones } from '../art/carve';
import { toned, type Brush } from './brush';
import type { Cloth, Mood } from './doll';

/** One eye, looking to the right. `w` narrows the far one. */
export function eye(
  b: Brush,
  x: number,
  y: number,
  w: number,
  mood: Mood,
  iris: Tones,
  ink: number,
): void {
  b.at(
    x,
    y,
    0,
    () => {
      if (mood === 'shut' || mood === 'hurt') {
        const up = mood === 'hurt' ? -0.25 : 0.25;
        b.stroke(`-1.1,${-up * 0.4} 0,${up} 1.1,${-up * 0.6}`, ink, 0.32);
        return;
      }
      const low = mood === 'fierce' ? 0.3 : 0.14;
      const white = `!-1.1,${-0.1 + low} -.4,${-0.72 + low} .5,${-0.68 + low} !1.2,-.06 .6,.5 -.4,.54`;
      b.flat(white, 0xfff6f0);
      b.within(white, () => {
        b.flat('.1,-1 .75,-.6 .8,.2 .3,.86 -.3,.6 -.45,-.2 -.3,-.8', iris[1]);
        b.flat('.12,-.5 .62,-.2 .58,.4 .2,.72 -.2,.4 -.24,-.2', iris[3]);
        b.flat('.2,.1 .5,.3 .2,.66 -.1,.4', iris[4]);
        b.flat('.16,-.5 .34,-.2 .18,.2 0,-.16', iris[0]);
        b.flat('-1.3,-1 1.3,-1 1.2,-.5 0,-.56 -1.2,-.3', iris[0], 0.35);
        b.flat('-.24,-.5 .02,-.56 .02,-.26 -.24,-.24', 0xffffff);
      });
      b.stroke(
        `!-1.3,${0.1 + low} -.5,${-0.84 + low} .5,${-0.84 + low} !1.35,-.2`,
        ink,
        0.36,
        1,
        0.4,
      );
      b.stroke('-.6,.7 .1,.8 .7,.62', ink, 0.14, 0.7);
    },
    w,
    1,
  );
}

/** A lock of long hair, held at a point of the head. `lift` makes it lighter or darker. */
export const lock = (
  hair: Tones,
  x: number,
  y: number,
  length: number,
  half: number,
  deg: number,
  lift: number,
): Cloth => ({
  spec: { beads: 8, length, weight: 300, air: 2.4, stiff: [0.9, 0.1], pace: [2.6, 1.3], breeze: 6 },
  layer: 'hair',
  root: (_j, p, on) => [on.head(x, y), deg - p.lean * 0.3],
  wide: (v) => half * (0.55 + 1.5 * v * (1 - v)) * (1 - v ** 3) + 0.05,
  ripple: 0.5,
  draw(r, flat) {
    const hem = [
      [-0.6, 0.97],
      [0, 1],
      [0.6, 0.97],
    ] as const;
    r.strip(-1, 1, hem);
    if (flat !== undefined) return r.fill(flat);
    const t = (i: number): number => toned(hair, i + lift);
    r.fill(t(3));
    r.strip(0.15, 1, [
      [0.4, 0.96],
      [1, 0.92],
    ]);
    r.fill(t(2));
    r.strip(-0.62, -0.3, [[-0.4, 0.8]], 0.12);
    r.fill(t(4));
    r.line(
      [
        [0.1, 0.1],
        [0.2, 0.5],
        [0.1, 0.92],
      ],
      t(1),
      0.2,
      0.8,
    );
    r.strip(-1, 1, hem);
    r.ink(hair[0], 0.18);
  },
});

/** A length of cloth that hangs from the belt in front, edged in gold. */
export const tabard = (t: Tones, trim: Tones): Cloth => ({
  spec: {
    beads: 6,
    length: 10,
    weight: 420,
    air: 1.3,
    stiff: [1.6, 0.4],
    pace: [3.4, 2],
    breeze: 4,
  },
  layer: 'front',
  root: (j, p) => [
    [j.hip[0] + 0.9, j.hip[1] + 0.4],
    Math.max(0, Math.max(p.lf, p.lb) - 16) * 0.5 - 2,
  ],
  wide: (v) => 1.7 + 0.8 * v,
  ripple: 0.35,
  draw(r, flat) {
    const hem = [
      [-1, 0.86],
      [-0.5, 0.95],
      [0, 1],
      [0.5, 0.95],
      [1, 0.86],
    ] as const;
    r.strip(-1, 1, hem);
    if (flat !== undefined) return r.fill(flat);
    r.fill(t[3]);
    r.strip(-1, -0.45, [
      [-1, 0.86],
      [-0.5, 0.95],
    ]);
    r.fill(t[2]);
    r.strip(0.2, 0.55, [
      [0.2, 0.96],
      [0.5, 0.95],
    ]);
    r.fill(t[4], 0.7);
    r.line(
      [
        [-0.8, 0.02],
        [-0.8, 0.4],
        [-0.78, 0.8],
        [0, 0.92],
        [0.78, 0.8],
        [0.8, 0.4],
        [0.8, 0.02],
      ],
      trim[3],
      0.32,
    );
    r.line(
      [
        [0, 0.3],
        [0, 0.62],
      ],
      trim[3],
      0.26,
    );
    r.line(
      [
        [-0.35, 0.42],
        [0.35, 0.42],
      ],
      trim[3],
      0.26,
    );
    r.strip(-1, 1, hem);
    r.ink(t[0], 0.2);
  },
});
