import type { Tones } from '../../art/carve';
import { along, toned, type Brush, type Line } from '../brush';
import { P } from '../palette';
import type { Piece } from './stage';

/** How the hides of creatures are painted: hair by hair, scale by scale. */

/** A number from 0 to 1 that is always the same for the same two. */
export const dice = (i: number, seed: number): number => {
  const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Hair of a burnt hound, dark until light strikes it. */
export const FUR: Tones = [0x070506, 0x130d0d, 0x231716, 0x3b2824, 0x6a4f40, 0xb89878];
export const HORN: Tones = [0x0c090a, 0x2a2220, 0x4c4038, 0x786a5a, 0xb4a488, 0xf2e6c8];

/** Hair over an outline: short strokes that all run about the same way. */
export function fur(
  b: Brush,
  o: Line,
  t: Tones,
  { n = 90, deg = 90, long = 2.4, seed = 1, spread = 34, w = 0.22, lift = 0 } = {},
): void {
  const pts = along(o, 1);
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const [wide, high] = [Math.max(...xs) - x0, Math.max(...ys) - y0];
  b.within(o, () => {
    for (let i = 0; i < n; i++) {
      const [x, y] = [x0 + dice(i, seed) * wide, y0 + dice(i, seed + 9) * high];
      const a = ((deg + (dice(i, seed + 3) - 0.5) * spread) * Math.PI) / 180;
      const l = long * (0.6 + dice(i, seed + 5) * 0.8);
      const [dx, dy] = [Math.cos(a) * l, Math.sin(a) * l];
      const bow = (dice(i, seed + 6) - 0.5) * 0.4;
      // Light hair on the side of the light, dark hair everywhere.
      const lit = dice(i, seed + 7) < 0.55 - ((y - y0) / high) * 0.45;
      const tone = lit ? 3 + dice(i, seed + 2) * 1.4 : dice(i, seed + 4) * 1.4;
      b.stroke(
        `${x},${y} ${x + dx * 0.5 - dy * bow},${y + dy * 0.5 + dx * bow} ${x + dx},${y + dy}`,
        toned(t, tone + lift),
        w * (0.7 + dice(i, seed + 8) * 0.8),
        lit ? 0.45 : 0.6,
      );
    }
  });
}

/** Scales over an outline, row below row, each with a dark lip. */
export function scales(b: Brush, o: Line, t: Tones, size = 2.4, seed = 1, lift = 0): void {
  const pts = along(o, 1);
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  b.within(o, () => {
    let row = 0;
    for (let y = Math.min(...ys); y < Math.max(...ys) + size; y += size * 0.62, row++)
      for (
        let x = Math.min(...xs) - (row % 2) * size * 0.5;
        x < Math.max(...xs) + size;
        x += size
      ) {
        const v = dice(Math.round(x * 7), seed + row);
        const [l, r, m] = [x - size * 0.5, x + size * 0.5, y + size * 0.6];
        b.stroke(`${l},${y} ${x},${m} ${r},${y}`, t[0], size * 0.16, 0.55);
        b.stroke(
          `${l + size * 0.1},${y - size * 0.1} ${x},${m - size * 0.2} ${r - size * 0.1},${y - size * 0.1}`,
          toned(t, 2.6 + v * 1.8 + lift),
          size * 0.1,
          0.16 + v * 0.4,
        );
      }
  });
}

/** Cracks in a crust, and what burns below it. */
export function seams(b: Brush, lines: readonly Line[], t: Tones, w = 0.5): void {
  for (const o of lines) {
    b.stroke(o, 0x000000, w * 1.8, 0.7);
    b.stroke(o, t[2], w, 0.95);
    b.stroke(o, t[4], w * 0.4, 0.9);
  }
}

/** A lock of hair, a thorn or a claw that grows from (0, 0) and points down. */
export const lock = (t: Tones, l: number, w: number, bend = 0.3): Piece => ({
  box: [-w - l * Math.abs(bend), -w, w + l * Math.abs(bend), l + 0.4],
  clean: true,
  long: l,
  paint(b) {
    const x = l * bend;
    const o = `${-w * 0.8},${-w * 0.4} 0,${-w * 0.8} ${w * 0.8},${-w * 0.4} ${w * 0.7 + x * 0.2},${l * 0.45} !${x},${l} ${-w * 0.6 + x * 0.25},${l * 0.5}`;
    b.form(o, t, { shade: w * 0.6, glint: w * 0.2, ink: 0.08 });
    b.stroke(`0,0 ${x * 0.2},${l * 0.5} ${x * 0.9},${l * 0.92}`, t[0], w * 0.24, 0.6);
    b.stroke(
      `${w * 0.4},0 ${w * 0.36 + x * 0.2},${l * 0.4} ${x * 0.9},${l * 0.85}`,
      t[4],
      w * 0.14,
      0.6,
    );
  },
});

/** The leg of a beast between two joints: muscle at the root, sinew at the end. */
export const shank = (
  t: Tones,
  l: number,
  w0: number,
  w1: number,
  cover: (b: Brush, o: Line) => void = () => {},
  belly = 0.3,
): Piece => ({
  box: [-w0 * 1.4, -w0 * 1.2, w0 * 1.4, l + w1 * 1.4],
  long: l,
  paint(b) {
    const o = `${-w0 * 0.9},${-w0 * 0.3} ${-w0 * 0.2},${-w0 * 0.95} ${w0 * 0.8},${-w0 * 0.6} ${w0 * 0.96},${l * belly} ${w1 * 1.1},${l * 0.74} ${w1 * 1.05},${l + w1 * 0.4} 0,${l + w1} ${-w1 * 1.05},${l + w1 * 0.3} ${-w1 * 1.15},${l * 0.72} ${-w0 * 1.02},${l * (belly + 0.04)}`;
    // Its root melts into the body: no line there, and no light.
    b.form(o, t, { shade: w0 * 0.42, glint: w0 * 0.05, ink: 0.03 });
    cover(b, o);
    // Tendons.
    b.stroke(
      `${w0 * 0.3},${l * 0.1} ${w0 * 0.34},${l * 0.5} ${w1 * 0.3},${l * 0.96}`,
      t[0],
      w0 * 0.11,
      0.5,
    );
    b.stroke(
      `${w0 * 0.52},${l * 0.06} ${w0 * 0.52},${l * 0.44} ${w1 * 0.56},${l * 0.92}`,
      t[4],
      w0 * 0.07,
      0.55,
    );
  },
});

/** The arm and the fingers of a wing, or any other bone with a knuckle at its end. */
export const strut = (t: Tones, l: number, w0: number, w1: number): Piece => ({
  box: [-w0 * 1.4, -w0 * 1.2, w0 * 1.4, l + w1 * 1.6],
  long: l,
  paint(b) {
    const o = `${-w0},0 0,${-w0 * 0.9} ${w0},0 ${w0 * 0.62},${l * 0.3} ${w1 * 0.7},${l * 0.8} ${w1},${l} 0,${l + w1} ${-w1},${l} ${-w1 * 0.7},${l * 0.8} ${-w0 * 0.62},${l * 0.3}`;
    b.form(o, t, { shade: w0 * 0.6, glint: w0 * 0.2, ink: 0.1 });
    b.stroke(
      `${w0 * 0.3},${l * 0.05} ${w0 * 0.16},${l * 0.5} ${w1 * 0.2},${l * 0.95}`,
      t[4],
      w0 * 0.14,
      0.6,
    );
  },
});

/** Teeth along a line, from x0 to x1, pointing down, or up when `l` is negative. */
export function teeth(
  b: Brush,
  y: number,
  x0: number,
  x1: number,
  n: number,
  l: number,
  t: Tones = P.bone,
): void {
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : 0;
    const x = x0 + (x1 - x0) * u;
    const h = l * (0.7 + dice(i, x0) * 0.6);
    const w = (Math.abs(x1 - x0) / n) * 0.44;
    b.form(`!${x - w},${y} !${x + w * 0.2},${y + h} !${x + w},${y}`, t, {
      shade: 0.2,
      glint: 0.1,
      ink: 0.06,
      lift: 0.2,
    });
  }
}

/** An eye that belongs to no face, one unit wide on each side, in its setting. */
export const eyeball = (setting: Tones): Piece => ({
  box: [-1.6, -1.6, 1.6, 1.6],
  clean: true,
  paint(b) {
    b.gem(0, 0, 1, P.bone, setting);
    b.flat('-1,0 0,-1 1,0 0,1', P.bone[4]);
    b.glow(0.2, -0.3, 0.9, 0xffffff, 0.7);
    for (const o of ['-.96,.1 -.6,.16 -.4,.36', '.9,.3 .62,.3 .4,.5', '-.7,-.6 -.5,-.4 -.5,-.2'])
      b.stroke(o, 0xa8483a, 0.06, 0.7);
    b.veil('-1,0 0,-1 1,0 0,1', 0x3a1a10, 0.7, [0, -0.2], [0, -1.05]);
  },
});

/** The coloured part of an eye, one unit wide on each side. */
export const iris = (t: Tones): Piece => ({
  box: [-1.1, -1.1, 1.1, 1.1],
  clean: true,
  paint(b) {
    b.gem(0, 0, 1, t);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const [x, y] = [Math.cos(a), Math.sin(a)];
      b.stroke(`${x * 0.45},${y * 0.45} ${x * 0.9},${y * 0.9}`, t[i % 2 ? 4 : 1], 0.07, 0.7);
    }
    b.flat('-.42,0 0,-.5 .42,0 0,.5', 0x050508);
    b.flat('-.5,-.42 -.32,-.6 -.14,-.42 -.32,-.24', 0xffffff, 0.95);
  },
});

/** A feather that points to the front: a pale shaft, and barbs that have come apart here and there. */
export const feather = (t: Tones, l: number, w: number, seed = 1): Piece => ({
  box: [-1, -w * 1.5, l + 1, w * 1.5],
  clean: true,
  long: l,
  paint(b) {
    const o = `0,-.3 ${l * 0.2},${-w * 0.72} ${l * 0.6},${-w} ${l * 0.9},${-w * 0.62} !${l},${w * 0.2} ${l * 0.86},${w * 0.62} ${l * 0.5},${w * 0.76} ${l * 0.16},${w * 0.5} 0,.4`;
    b.form(o, t, { shade: w * 0.5, glint: w * 0.14, ink: 0.08 });
    b.within(o, () => {
      const n = Math.round(l * 1.3);
      for (let i = 0; i < n; i++) {
        const x = (i / n) * l;
        for (const side of [-1, 1]) {
          const lit = dice(i, seed + side) < 0.4;
          b.stroke(
            `${x},0 ${x + w * 0.7},${side * w * 0.5} ${x + w * 1.1},${side * w}`,
            t[lit ? 4 : 1],
            lit ? 0.14 : 0.2,
            0.4,
          );
        }
      }
    });
    // Where the wind has parted it.
    for (const u of [0.42, 0.7]) {
      const x = l * (u + dice(seed, 3) * 0.1);
      b.stroke(
        `${x},${-w * 0.2} ${x + w * 0.5},${-w * 0.6} ${x + w * 0.7},${-w * 1.05}`,
        t[0],
        0.3,
        0.7,
      );
    }
    b.stroke(`0,0 ${l * 0.5},${-w * 0.08} ${l * 0.97},${w * 0.16}`, t[5], 0.26, 0.8, 0.3);
  },
});
