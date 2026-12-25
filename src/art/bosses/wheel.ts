import { clipsOf, TAU, wave, type Beast } from './pose';
import type { Slab, Tones } from '../carve';
import { oval } from '../paint';
import { T } from '../tones';

interface Rims {
  /** Lids: 0 shut, 1 open, more is staring. */
  open: number;
  /** Where the great eye looks, in units from its middle. */
  lx: number;
  ly: number;
  /** Wings: angle of the highest pair above level, how far they are spread, how much they beat. */
  wing: number;
  span: number;
  beat: number;
  /** How flat the two crossing rims lie. */
  tilt: number;
  /** How hard it burns. */
  glow: number;
  /** Turns the outer rim by whole parts of itself in one clip. */
  roll: number;
}

const rest: Rims = {
  ...{ open: 0.8, lx: 2, ly: 0, wing: 34, span: 1, beat: 12, tilt: 0.42, glow: 0.3, roll: 1 },
};
const MID = -30;
/** Eyes and spokes of the outer rim. A turn by one of them looks like none. */
const PARTS = 10;
const IRIS: Tones = [0x101420, 0x1c3450, 0x2c5c88, 0x4c90c0, 0x9cd4f0, 0xf4fcff];

function eye(s: Slab, x: number, y: number, r: number, open: number, lx: number, ly: number): void {
  if (open < 0.15) {
    s.line([x - r, y, x, y + r * 0.4, x + r, y], T.gilt[1]);
    return;
  }
  const h = r * Math.min(1.15, 0.3 + open * 0.7);
  oval(s, x, y, r * 1.25, h * 1.15, T.gilt[1]);
  oval(s, x, y, r, h, T.marble[4]);
  oval(s, x - r * 0.1, y - h * 0.2, r * 0.8, h * 0.7, T.marble[5]);
  const q = r * 0.52;
  oval(s, x + lx * r * 0.3, y + ly * r * 0.3, q, Math.min(q, h), open > 1 ? 0xc82828 : IRIS[3]);
  oval(s, x + lx * r * 0.34, y + ly * r * 0.34, q * 0.5, Math.min(q * 0.6, h), IRIS[0]);
}

/** Half of a rim seen from the side: its far half goes behind all, its near half before. */
function rim(
  s: Slab,
  rx: number,
  ry: number,
  turn: number,
  w: number,
  t: Tones,
  near: boolean,
  open: number,
  eyes: number,
): void {
  const n = 40;
  const [from, to] = near ? [0, n / 2] : [n / 2, n];
  const at = (i: number, k: number): [number, number] => {
    const a = (i / n) * TAU;
    return [Math.cos(a) * (rx + k), Math.sin(a) * (ry + k * Math.max(0.35, ry / rx))];
  };
  for (let i = from; i < to; i++)
    s.carve([...at(i, w), ...at(i + 1.06, w), ...at(i + 1.06, -w), ...at(i, -w)], t, {
      rim: 0.9,
      top: 5,
      cast: false,
      lift: near ? 0 : -1,
    });
  for (let i = 0; i < eyes; i++) {
    const u = (((i + turn) / eyes) % 1) * n;
    if (u < from || u >= to) continue;
    const [x, y] = at(u, 0);
    eye(s, x, y, w * 0.95, open, 0, 0);
  }
}

function wing(
  s: Slab,
  side: number,
  y: number,
  deg: number,
  long: number,
  span: number,
  open: number,
): void {
  s.at(
    side * 10,
    y,
    0,
    () => {
      const q = (-deg * Math.PI) / 180;
      const n = 9;
      // Quills from the longest at the top down to the shoulder, each laid over the next.
      for (let i = n - 1; i >= 0; i--) {
        const a = q + (i / n) * (0.4 + span * 0.85);
        const l = long * (1 - (i / n) ** 1.6 * 0.62) * (0.72 + span * 0.28);
        s.at(3 + i * 0.4, i * 0.9, (a * 180) / Math.PI, () =>
          s.carve(
            [0, -1.7, l * 0.55, -2.8, l * 0.92, -1.5, l, 0.6, l * 0.86, 1.6, l * 0.4, 1.8, 0, 1.5],
            T.feather,
            { as: 'ridge', top: 5, lift: i % 3 === 1 ? -1 : 0 },
          ),
        );
      }
      for (let i = 5; i >= 0; i--) {
        const l = long * (0.5 - i * 0.045);
        s.at(1, i * 1.1, (q * 180) / Math.PI + i * 8, () =>
          s.carve([0, -2.2, l * 0.6, -2.6, l, 0, l * 0.6, 1.7, 0, 1.8], T.feather, {
            as: 'ridge',
            top: 5,
          }),
        );
      }
      // Eyes among the feathers.
      for (const [u, k] of [
        [0.36, 1],
        [0.62, 0.8],
      ])
        eye(
          s,
          Math.cos(q + 0.16) * long * u,
          Math.sin(q + 0.16) * long * u + 1,
          2.3 * k,
          open,
          0.6,
          0,
        );
    },
    side,
    1,
  );
}

function draw(s: Slab, p: Rims, t: number): void {
  const flap = wave(t) * p.beat;
  const spin = t * p.roll;
  s.at(0, MID, 0, () => {
    const pairs = [
      [-6, p.wing + flap, 44],
      [0, p.wing - 30 + flap * 0.7, 36],
      [7, p.wing - 62 + flap * 0.5, 30],
    ] as const;
    for (const [y, a, l] of pairs) s.shaded(-1, () => wing(s, 1, y, a, l, p.span, p.open));
    for (const [y, a, l] of pairs) wing(s, -1, y, a, l, p.span, p.open);
    // Tongues of cold fire around the hub.
    const burn = 0.6 + p.glow * 0.8;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + spin * (TAU / 14);
      const l = (17 + (i % 2) * 4 + Math.sin((t + i * 0.3) * TAU) * 1.4) * burn;
      s.at(0, 0, (a * 180) / Math.PI, () => {
        s.fill([8, -3, l, 0, 8, 3], T.gilt[3]);
        s.fill([8, -1.8, l * 0.86, 0, 8, 1.8], p.glow > 0.6 ? 0xffffff : T.gilt[5]);
      });
    }
    rim(s, 22, 22 * p.tilt, spin * 0.8, 2.3, T.brass, false, p.open, 8);
    s.at(0, 0, 64, () => rim(s, 20, 20 * p.tilt, -spin * 0.8, 2.1, T.silver, false, p.open, 8));
    // The outer rim, whole and round, thick with eyes.
    const n = 60;
    const ring = (i: number, r: number): number[] => {
      const a = (i / n) * TAU;
      return [Math.cos(a) * r, Math.sin(a) * r];
    };
    for (let i = 0; i < n; i++)
      s.carve(
        [...ring(i, 29.6), ...ring(i + 1.05, 29.6), ...ring(i + 1.05, 24), ...ring(i, 24)],
        T.gilt,
        { rim: 1.4, top: 5, cast: false },
      );
    for (let i = 0; i < PARTS; i++) {
      const a = ((i + spin) / PARTS) * TAU;
      const deg = (a * 180) / Math.PI;
      s.at(Math.cos(a) * 29, Math.sin(a) * 29, deg, () =>
        s.carve('0,-2 5.4,0 0,2', T.gilt, { as: 'ridge', top: 5 }),
      );
      const b = a + TAU / PARTS / 2;
      s.score(
        [Math.cos(b) * 24.6, Math.sin(b) * 24.6, Math.cos(b) * 29, Math.sin(b) * 29],
        T.gilt[1],
      );
      // Each looks where the great one looks.
      eye(s, Math.cos(a) * 26.8, Math.sin(a) * 26.8, 2.7, p.open, p.lx / 3, p.ly / 3);
    }
    // The great eye.
    oval(s, 0, 0, 13.4, 13, T.gilt[1]);
    oval(s, 0, 0, 12.6, 12.2, T.gilt[4]);
    oval(s, 0, 0.3, 11.6, 11.2, T.marble[2]);
    const o = Math.min(1.1, p.open);
    oval(s, 0, 0, 11, 10.6 * Math.min(1, 0.12 + o * 0.88), T.marble[4]);
    oval(s, -1.4, -1.2, 8.6, 8.4 * Math.min(1, o), T.marble[5]);
    const wide = p.open > 1 ? 4.2 : 6;
    const red = p.glow > 0.6;
    if (p.open > 0.3) {
      const [x, y] = [p.lx, p.ly];
      oval(s, x, y, wide + 0.8, wide + 0.8, red ? 0x5c1414 : IRIS[1]);
      oval(s, x, y, wide, wide, red ? 0xc82828 : IRIS[3]);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        s.line(
          [
            x + Math.cos(a) * 2.4,
            y + Math.sin(a) * 2.4,
            x + Math.cos(a) * (wide - 0.6),
            y + Math.sin(a) * (wide - 0.6),
          ],
          red ? 0xf07850 : IRIS[4],
        );
      }
      oval(s, x, y, wide * 0.44, wide * 0.5, 0x08080e);
      s.fill([x - 2.6, y - 3, x - 1, y - 3, x - 1, y - 1.6, x - 2.6, y - 1.6], 0xffffff);
      // It has wept gold for a long time.
      s.score([-4, 6.6, -4.4, 10], T.gilt[3]);
      s.score([3.6, 7, 3.4, 11], T.gilt[3]);
      for (const l of [
        [-10, 1, -7, 0.4, -5.6, 1.4],
        [-8.6, 4, -6.4, 3],
        [9.4, 3, 7, 2.4],
      ])
        s.score(l, 0xc86a58);
    }
    // Lids of cut metal.
    const lid = 11.4 * (1 - Math.min(1, p.open)) + 1.4;
    for (const side of [-1, 1]) {
      const o2: number[] = [];
      for (let i = 0; i <= 12; i++) {
        const a = Math.PI * (i / 12);
        o2.push(Math.cos(a) * 12.4, side * Math.sin(a) * 12);
      }
      for (let i = 12; i >= 0; i--) {
        const a = Math.PI * (i / 12);
        o2.push(Math.cos(a) * 12.4, side * Math.max(0, Math.sin(a) * 12 - lid));
      }
      s.carve(o2, T.gilt, { rim: 1, top: 5, cast: false });
    }
    s.at(0, 0, 64, () => rim(s, 20, 20 * p.tilt, -spin * 0.8, 2.1, T.silver, true, p.open, 8));
    rim(s, 22, 22 * p.tilt, spin * 0.8, 2.3, T.brass, true, p.open, 8);
  });
}

const spin = (more: Partial<Rims>): [number, Partial<Rims>][] => [
  [0, more],
  [1, more],
];

export const wheel: Beast<Rims> = {
  frame: [136, 116, 68, 88],
  ink: 0x15121a,
  back: [0xffe6a8, 0.45],
  rest,
  clips: clipsOf<Rims>(
    {
      idle: { n: 10, span: 1, loops: true, keys: spin({}) },
      walk: { n: 10, span: 1, loops: true, keys: spin({ lx: 3.4 }) },
      hurt: {
        n: 2,
        span: 1,
        loops: true,
        keys: [
          [0, { open: 0.2, wing: -10, beat: 0, tilt: 0.7, span: 0.6 }],
          [1, { open: 0.3, wing: -14, beat: 0, tilt: 0.8, span: 0.6 }],
        ],
      },
    },
    {
      gaze: {
        span: 20,
        n: 6,
        loops: true,
        warn: [
          [0.4, { open: 0, wing: 10, beat: 0 }],
          [1, { open: 1.05, lx: 0, glow: 1, wing: 56, beat: 0, tilt: 0.2 }],
        ],
        hit: spin({ open: 1.05, lx: 0, glow: 1, wing: 50, beat: 4, tilt: 0.25 }),
      },
      roll: {
        span: 12,
        n: 6,
        loops: true,
        // It wraps itself in its wings.
        warn: [[1, { open: 0.4, wing: -58, span: 0.1, beat: 0, tilt: 0.9, lx: 0 }]],
        hit: spin({ open: 0.4, wing: -58, span: 0.1, beat: 0, tilt: 0.95, lx: 4, roll: 3 }),
      },
      watch: {
        span: 26,
        n: 6,
        loops: true,
        warn: [[1, { open: 0, wing: 20, beat: 0, span: 0.7, glow: 0.6 }]],
        hit: spin({ open: 0, wing: 24, beat: 5, span: 0.7, glow: 0.6 }),
      },
      plumes: {
        span: 15,
        n: 5,
        loops: true,
        warn: [[1, { wing: 84, span: 0.45, beat: 0, open: 0.6 }]],
        hit: [
          [0, { wing: 74, span: 0.6, beat: 0 }],
          [0.3, { wing: 6, span: 1.15, beat: 0 }],
          [1, { wing: 74, span: 0.6, beat: 0 }],
        ],
      },
      behold: {
        span: 20,
        n: 5,
        warn: [
          [0.3, { open: 0, wing: -30, span: 0.3, beat: 0, lx: 0 }],
          [0.75, { open: 0, wing: 10, span: 0.7, beat: 0, lx: 0, glow: 0.7 }],
          [1, { open: 0.5, wing: 40, span: 1, beat: 0, lx: 0, glow: 1 }],
        ],
        hit: [
          [0, { open: 1.15, wing: 62, span: 1.2, beat: 0, lx: 0, glow: 1.3, tilt: 0.1 }],
          [1, { open: 1, wing: 50, span: 1, beat: 0, lx: 0, glow: 0.7 }],
        ],
      },
    },
  ),
  draw,
};
