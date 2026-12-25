import { airy } from './airy';
import { Slab, type Tones } from './carve';
import { dice, drift } from './paint';
import type { Sprite } from './pixels';
import { T } from './tones';

/**
 * Effects drawn frame by frame, the way an animator would: a white first moment, a shape that opens
 * fast and slows down, then pieces that break away and shrink. Nothing fades: things thin out.
 */

/** What the caller may set. Lengths are in units. */
export interface BurstSpec {
  size?: number;
  radius?: number;
  height?: number;
  reach?: number;
}

/** A moment of an effect: how far along it is from 0 to 1, its colours, and one of two takes. */
interface Moment extends Required<BurstSpec> {
  q: number;
  i: number;
  c: Tones;
  v: number;
}

export interface Effect {
  frames: number;
  /** Frames of the game that each picture stays. */
  hold: number;
  loop?: boolean;
  /** Its picture is turned to the angle asked for. */
  turns?: boolean;
  /** Lies behind the fighters. */
  back?: boolean;
  /** Is drawn around a point `height` above the one it is given. */
  above?: boolean;
  /** Settings when the caller gives none. */
  base?: BurstSpec;
  /** Room to the side, upward and downward. */
  room(o: Required<BurstSpec>): readonly [side: number, up: number, down: number];
  draw(s: Slab, m: Moment): void;
  /** The light it throws: height of its middle, radius, strength. */
  light?(m: Moment): readonly [y: number, r: number, a: number];
}

const TAU = Math.PI * 2;
/** Fast at first, then slower and slower. */
const out = (q: number, p = 3): number => 1 - (1 - q) ** p;
const span = (q: number, a: number, b: number): number =>
  Math.min(1, Math.max(0, (q - a) / (b - a)));

/* ---- Strokes that the effects share ---- */

/** A splinter of light between two distances from a point. */
export function spike(
  s: Slab,
  x: number,
  y: number,
  a: number,
  r0: number,
  r1: number,
  w: number,
  color: number,
): void {
  if (r1 - r0 < 0.5) return;
  const [u, v] = [Math.cos(a), Math.sin(a)];
  const m = r0 + (r1 - r0) * 0.32;
  s.fill(
    [
      x + u * r0,
      y + v * r0,
      x + u * m - v * w,
      y + v * m + u * w,
      x + u * r1,
      y + v * r1,
      x + u * m + v * w,
      y + v * m - u * w,
    ],
    color,
  );
}

/**
 * A stroke of the brush along an arc, thin at both ends. The hand is not steady, and as the stroke
 * gets thinner it breaks up.
 */
export function crescent(
  s: Slab,
  x: number,
  y: number,
  r: number,
  a0: number,
  a1: number,
  w: number,
  color: number,
  flat = 1,
): void {
  if (w < 0.45 || r <= 0) return;
  const long = Math.abs(a1 - a0) * r;
  const parts = w > 2.4 ? 1 : Math.max(1, Math.round(long / 24));
  const seed = Math.round(a0 * 7 + r * 3);
  for (let k = 0; k < parts; k++) {
    if (parts > 1 && dice(k, seed) > 0.34 + w * 0.3) continue;
    const [b0, b1] = [k / parts, (k + (parts > 1 ? 0.8 : 1)) / parts].map(
      (q) => a0 + (a1 - a0) * q,
    );
    const n = Math.max(4, Math.ceil((long / parts) * 0.3));
    const o: number[] = [];
    const back: number[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const a = b0 + (b1 - b0) * u;
      const at = r * (1 + 0.05 * drift(a * 2.2 + 9, seed + 1));
      // Heavier where the brush first touched.
      const t = Math.sin(u ** 0.8 * Math.PI) * w * (0.8 + 0.4 * dice(i, seed + 2));
      o.push(x + Math.cos(a) * at, y + Math.sin(a) * at * flat);
      back.unshift(x + Math.cos(a) * (at - t), y + Math.sin(a) * (at - t) * flat);
    }
    s.fill([...o, ...back], color);
  }
}

/** A tongue of flame. Its foot is `w` to either side of (x, y). */
export function lick(
  s: Slab,
  x: number,
  y: number,
  h: number,
  w: number,
  lean: number,
  color: number,
): void {
  if (h < 1) return;
  s.fill(
    [
      x - w * 0.7,
      y + w * 0.35,
      x - w,
      y - h * 0.18,
      x - w * 0.62 + lean * 0.16,
      y - h * 0.46,
      x - w * 0.12 + lean * 0.5,
      y - h * 0.72,
      x + lean,
      y - h,
      x + w * 0.42 + lean * 0.46,
      y - h * 0.62,
      x + w * 0.9 + lean * 0.1,
      y - h * 0.34,
      x + w,
      y - h * 0.1,
      x + w * 0.6,
      y + w * 0.35,
    ],
    color,
  );
}

/** A lump with an uneven edge. */
export function lump(s: Slab, x: number, y: number, r: number, color: number, seed: number): void {
  if (r < 0.6) return;
  const n = r > 5 ? 13 : 9;
  const o: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + dice(i, seed * 13) * 0.6) / n) * TAU + seed;
    const k = r * (0.76 + dice(i, seed * 31) * 0.42);
    o.push(x + Math.cos(a) * k, y + Math.sin(a) * k * 0.92);
  }
  s.fill(o, color);
}

/** Smoke that is lit from above, and eaten away from below as `gone` goes to 1. */
export function puff(
  s: Slab,
  x: number,
  y: number,
  r: number,
  t: readonly [number, number, number],
  seed: number,
  gone = 0,
): void {
  if (r < 0.8) return;
  lump(s, x, y, r, t[0], seed);
  lump(s, x - r * 0.1, y - r * 0.2, r * 0.76, t[1], seed + 1);
  lump(s, x - r * 0.24, y - r * 0.4, r * 0.4, t[2], seed + 2);
  if (gone <= 0) return;
  const k = r * gone * 1.25;
  const o: number[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const d = k * (0.7 + dice(i, seed * 17) * 0.6);
    o.push(x + r * 0.34 + Math.cos(a) * d, y + r * 0.5 + Math.sin(a) * d);
  }
  s.gouge(o);
}

/** A small lozenge along a direction: a spark, a chip, a mote. */
export function chip(
  s: Slab,
  x: number,
  y: number,
  a: number,
  l: number,
  w: number,
  color: number,
): void {
  if (l < 0.4) return;
  const [u, v] = [Math.cos(a), Math.sin(a)];
  s.fill(
    [x - u * l, y - v * l, x - v * w, y + u * w, x + u * l, y + v * l, x + v * w, y - u * w],
    color,
  );
}

/** Sparks thrown from a point, that fall and burn out. */
function sparks(
  s: Slab,
  m: Moment,
  x: number,
  y: number,
  n: number,
  far: number,
  seed: number,
  dir = 0,
  wide = TAU,
  fall = 14,
): void {
  const { q, c } = m;
  for (let i = 0; i < n; i++) {
    const a = dir + (dice(i, seed + m.v) - 0.5) * wide;
    const l = far * (0.4 + dice(i, seed + 5) * 0.7);
    const life = 0.55 + dice(i, seed + 9) * 0.45;
    if (q > life) continue;
    const t = q / life;
    const d = l * out(t, 2.4);
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d + fall * t * t;
    const slope = Math.atan2(Math.sin(a) * l * (1 - t) + fall * t, Math.cos(a) * l * (1 - t));
    chip(s, px, py, slope, (1 - t) * 3.4 + 0.5, 0.7, c[t < 0.3 ? 5 : t < 0.65 ? 4 : 3]);
  }
}

const SMOKE = [0x231c20, 0x3a3033, 0x5c4e4c] as const;
const DUST = [0x4a4038, 0x7a6c5a, 0xac9c80] as const;

/** Fire and smoke that swell from one point. `R` is how far it reaches. */
function blast(s: Slab, m: Moment, x: number, y: number, R: number, lobes: number): void {
  const { q, i, c, v } = m;
  if (i === 0) {
    for (let k = 0; k < 9; k++)
      spike(s, x, y, (k / 9) * TAU + v, 0, R * (0.8 + dice(k, 610 + v) * 0.5), R * 0.1, c[4]);
    lump(s, x, y, R * 0.5, c[5], 3 + v);
    return;
  }
  const stage = q < 0.24 ? 0 : q < 0.42 ? 1 : q < 0.6 ? 2 : q < 0.78 ? 3 : 4;
  const layers: (number | null)[] = [
    [c[2], c[3], c[4], c[5]],
    [c[1], c[2], c[3], c[4]],
    [SMOKE[0], c[1], c[2], c[3]],
    [SMOKE[0], SMOKE[1], SMOKE[2], c[2]],
    [SMOKE[1], SMOKE[2], null, null],
  ][stage];
  const d = out(q);
  layers.forEach((color, l) => {
    if (color === null) return;
    for (let k = 0; k < lobes; k++) {
      const a = (k / lobes) * TAU + dice(k, 611 + v);
      const far = R * d * (0.34 + dice(k, 612 + v) * 0.38);
      const r = R * (0.48 - q * 0.2) * (0.5 + dice(k, 613 + v) * 0.8) * [1, 0.76, 0.5, 0.26][l];
      const up = q * q * R * 0.5;
      const [px, py] = [x + Math.cos(a) * far, y + Math.sin(a) * far * 0.86 - up - l * R * 0.05];
      lump(s, px, py, r, color, k + v * 9 + 1);
      // Fire reaches outward, and curls up as it cools.
      if (stage < 3)
        s.at(px, py, (a * 180) / Math.PI + 90 + dice(k, 617 + v) * 24 - 12, () =>
          lick(
            s,
            0,
            0,
            r * (2.1 - q) * (0.8 + dice(k, 618 + v) * 0.6),
            r * 0.62,
            r * (dice(k, 619) - 0.5) * 1.6,
            color,
          ),
        );
    }
    if (stage < 3)
      lump(s, x, y - q * R * 0.2, R * (0.62 - q * 0.3) * [1, 0.8, 0.6, 0.4][l], color, 40 + v);
  });
  if (stage > 2)
    // Holes open in the smoke until nothing holds it together.
    for (let k = 0; k < lobes * 2; k++) {
      const a = (k / lobes / 2) * TAU + 0.4;
      const far = R * (0.2 + dice(k, 614 + v) * 0.7);
      const g = R * span(q, 0.58, 1.02) * (0.24 + dice(k, 615) * 0.26);
      if (g < 0.6) continue;
      const o: number[] = [];
      for (let n = 0; n < 8; n++)
        o.push(
          x + Math.cos(a) * far + Math.cos((n / 8) * TAU) * g,
          y + Math.sin(a) * far * 0.86 - q * q * R * 0.5 + Math.sin((n / 8) * TAU) * g * 0.8,
        );
      s.gouge(o);
    }
  if (i < 4) crescent(s, x, y, R * (0.7 + d * 0.62), -2.9 + v, -0.5 + v, 2.6 * (1 - q * 2), c[5]);
  if (i < 4) crescent(s, x, y, R * (0.7 + d * 0.62), 0.5 + v, 2.4 + v, 2.2 * (1 - q * 2), c[4]);
  sparks(s, m, x, y, 14, R * 1.7, 616, -Math.PI / 2, 4.4, R * 0.7);
}

/** A thread of lightning down to (0, 0). */
function thread(
  s: Slab,
  h: number,
  seed: number,
  w: number,
  outer: number,
  inner: number,
  broken = false,
): void {
  const n = Math.ceil(h / 17);
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++)
    pts.push([
      i === n ? 0 : (dice(i, seed) - 0.5) * 30 * (0.5 + (0.5 * (n - i)) / n),
      -h + (h * i) / n + (i && i < n ? (dice(i, seed + 1) - 0.5) * 10 : 0),
    ]);
  for (const [k, color] of [
    [w, outer],
    [w * 0.42, inner],
  ])
    for (let i = 0; i < n; i++) {
      if (broken && dice(i, seed + 2) > 0.5) continue;
      const [[x0, y0], [x1, y1]] = [pts[i], pts[i + 1]];
      s.fill([x0 - k, y0, x1 - k, y1 + 0.5, x1 + k, y1 + 0.5, x0 + k, y0], color);
      if (!broken && dice(i, seed + 3) > 0.66) {
        const f = dice(i, seed + 4) > 0.5 ? 1 : -1;
        s.fill(
          [
            x1 - k * 0.6,
            y1,
            x1 + f * 13,
            y1 + 11,
            x1 + f * 21,
            y1 + 25,
            x1 + f * 11,
            y1 + 13,
            x1 + k * 0.6,
            y1 + 2,
          ],
          color,
        );
      }
    }
}

/** A ring on the ground, seen from the side: its far half, or the near one. Wide ones lie flatter. */
function hoop(
  s: Slab,
  y: number,
  rx: number,
  near: boolean,
  w: number,
  color: number,
  flat = Math.min(0.2, 6 / rx),
): void {
  crescent(
    s,
    0,
    y,
    rx,
    near ? 0.06 : Math.PI + 0.06,
    near ? Math.PI - 0.06 : TAU - 0.06,
    w,
    color,
    flat,
  );
}

/* ---- The effects ---- */

export const BURSTS = {
  /** Steel on armour. It points the way the blow went. */
  hitSpark: {
    frames: 7,
    hold: 2,
    above: true,
    base: { height: 20 },
    room: () => [52, 60, 40],
    draw(s, m) {
      const { q, i, c, v } = m;
      if (i < 3) {
        const k = [0.8, 1, 0.8][i];
        const from = [0, 3, 12][i];
        for (const [a, l, w] of [
          [-0.12, 30, 2.6],
          [3.34, 15, 2],
          [-1.1, 17, 1.8],
          [1.02, 14, 1.8],
          [-2.2, 11, 1.5],
          [2.3, 9, 1.4],
        ])
          spike(
            s,
            0,
            0,
            a + (v - 0.5) * 0.3,
            from,
            l * k + from,
            w * [1.2, 1, 0.6][i],
            i ? c[4] : c[5],
          );
        lump(s, 0, 0, [6.5, 5, 2][i], c[5], 5 + v);
      }
      // Long scratches in the direction of the blow, each on its own way out.
      for (let k = 0; k < 6; k++) {
        const t = span(q, 0.1 + dice(k, 618) * 0.1, 0.8 + dice(k, 619) * 0.2);
        if (t <= 0 || t >= 1) continue;
        const a = -0.7 + k * 0.24 + (dice(k, 617 + v) - 0.5) * 0.2;
        spike(
          s,
          0,
          0,
          a,
          8 + out(t) * 26,
          8 + out(t) * 26 + 13 * (1 - t),
          1.1 * (1 - t) + 0.3,
          c[t < 0.5 ? 5 : 4],
        );
      }
      sparks(s, m, 3, 0, 13, 42, 620, -0.2, 1.9, 20);
    },
    light: ({ q }) => [0, 30, 0.8 * (1 - q)],
  },
  /** Something blunt: a dent in the air, then dust. */
  bluntHit: {
    frames: 8,
    hold: 2,
    above: true,
    base: { height: 20 },
    room: () => [48, 60, 40],
    draw(s, m) {
      const { q, i, c, v } = m;
      if (i < 2) {
        const o: number[] = [];
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * TAU + v;
          const r = (k % 2 ? 9 : 21 + dice(k, 621 + v) * 9) * (i ? 1.1 : 0.9);
          o.push(Math.cos(a) * r, Math.sin(a) * r);
        }
        s.fill(o, i ? c[3] : c[5]);
        s.fill(
          o.map((n) => n * 0.66),
          i ? c[5] : c[4],
        );
        if (i)
          s.fill(
            o.map((n) => n * 0.4),
            c[4],
          );
      }
      const r = 12 + out(q) * 20;
      for (let k = 0; k < 4; k++)
        crescent(
          s,
          0,
          0,
          r,
          k * 1.57 + v * 0.7,
          k * 1.57 + 1.2 + v * 0.7,
          5 * (1 - q) ** 1.4,
          c[i < 4 ? 4 : 3],
        );
      if (i > 1)
        for (let k = 0; k < 7; k++) {
          const a = k * 0.9 + v * 2 + dice(k, 623) * 0.5;
          const far = r * (0.5 + dice(k, 624) * 0.5);
          puff(
            s,
            Math.cos(a) * far,
            Math.sin(a) * far * 0.8 - q * 7,
            (4 + dice(k, 625) * 5) * (1.25 - q),
            DUST,
            k + 1 + v * 7,
            span(q, 0.4, 1),
          );
        }
      sparks(s, m, 0, 0, 7, 34, 622, 0, TAU, 26);
    },
    light: ({ q }) => [0, 26, 0.5 * (1 - q)],
  },
  /** Two cuts that cross, with a flash where they meet. */
  critHit: {
    frames: 9,
    hold: 2,
    above: true,
    base: { height: 20 },
    room: () => [66, 70, 54],
    draw(s, m) {
      const { q, i, c, v } = m;
      const wide = [1, 1, 0.72, 0.44, 0.22, 0.1, 0, 0, 0][i];
      const long = [0.6, 1, 1.12, 1.18, 1.22, 1.24, 0, 0, 0][i];
      for (const [a, l] of [
        [-0.62 - v * 0.2, 52],
        [0.74 + v * 0.16, 40],
      ])
        for (const [k, color] of [
          [1, c[2]],
          [0.72, c[4]],
          [0.42, c[5]],
        ]) {
          if (!wide) continue;
          spike(s, 0, 0, a, -l * long * 0.3, l * long, 4.4 * wide * k, color);
          spike(s, 0, 0, a + Math.PI, -l * long * 0.3, l * long * 0.86, 4.4 * wide * k, color);
        }
      if (i < 3) {
        for (let k = 0; k < 8; k++)
          spike(s, 0, 0, (k / 8) * TAU + 0.2, 4, 19 + dice(k, 623 + v) * 10, 1.8, c[5]);
        lump(s, 0, 0, [10, 8, 4][i], c[5], 7);
      }
      for (let k = 0; k < 3; k++)
        crescent(
          s,
          0,
          0,
          14 + out(q) * 26,
          k * 2.1 + 0.3,
          k * 2.1 + 1.7,
          3.6 * (1 - q) ** 1.6,
          c[i < 5 ? 5 : 3],
        );
      sparks(s, m, 0, 0, 18, 54, 624, 0, TAU, 28);
    },
    light: ({ q }) => [0, 48, 1 - q],
  },
  /** A blow turned aside: one clean line of light and a shower of sparks. */
  parry: {
    frames: 9,
    hold: 2,
    above: true,
    base: { height: 20 },
    room: () => [64, 70, 50],
    draw(s, m) {
      const { q, i, c } = m;
      const w = [2.6, 2.2, 1.5, 0.9, 0.5, 0, 0, 0, 0][i];
      const l = [22, 46, 56, 60, 62, 0, 0, 0, 0][i];
      if (w)
        for (const [a, k] of [
          [-0.3, 1],
          [-0.3 + Math.PI, 0.8],
          [1.27, 0.5],
          [1.27 + Math.PI, 0.62],
        ]) {
          spike(s, 0, 0, a, 0, l * k, w * 1.5, c[4]);
          spike(s, 0, 0, a, 0, l * k * 0.8, w * 0.8, c[5]);
        }
      if (i < 4) lump(s, 0, 0, [9, 7, 4.5, 2.4][i], c[5], 11);
      const r = 8 + out(q, 4) * 24;
      crescent(s, 0, 0, r, -2.6, 0.5, 4 * (1 - q) ** 1.5, c[5]);
      crescent(s, 0, 0, r, 0.8, 3.4, 3 * (1 - q) ** 1.5, c[4]);
      sparks(s, m, 0, 0, 20, 48, 626, -0.6, 3.6, 40);
    },
    light: ({ q }) => [0, 46, 1 - q],
  },
  smallExplosion: {
    frames: 11,
    hold: 2,
    base: { size: 1 },
    room: ({ size }) => [54 * size, 88 * size, 30 * size],
    draw: (s, m) => blast(s, m, 0, -17 * m.size, 27 * m.size, 8),
    light: ({ q, size }) => [-17 * size, 56 * size, 1 - q],
  },
  /** The end of something great. Its middle lies 40 above the point. */
  darkExplosion: {
    frames: 15,
    hold: 4,
    room: () => [132, 172, 100],
    draw(s, m) {
      const { q, i, c } = m;
      if (i > 0 && q < 0.7)
        for (let k = 0; k < 11; k++) {
          const a = (k / 11) * TAU + dice(k, 627);
          spike(s, 0, -40, a, 20 + out(q) * 60, 44 + out(q) * 86, 4 * (1 - q), c[k % 2 ? 4 : 5]);
        }
      blast(s, m, 0, -40, 62, 12);
    },
    light: ({ q }) => [-40, 130, 1 - q],
  },
  /** Light let loose all at once, 28 above the point. */
  manaBurst: {
    frames: 10,
    hold: 3,
    room: () => [70, 100, 44],
    draw(s, m) {
      const { q, i, c, v } = m;
      const y = -28;
      const r = 6 + out(q, 4) * 32;
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU + v * 0.3;
        const l = k % 3 ? 0.7 : 1.15;
        spike(
          s,
          0,
          y,
          a,
          r * 0.5,
          r * 0.5 + (10 + 26 * l) * (1 - q),
          2 * (1 - q),
          c[k % 3 ? 4 : 5],
        );
      }
      if (i < 3) lump(s, 0, y, [13, 10, 5][i], c[5], 13);
      for (let k = 0; k < 3; k++) {
        crescent(s, 0, y, r, k * 2.09 + v, k * 2.09 + 1.9 + v, 6 * (1 - q) ** 1.3, c[3]);
        crescent(s, 0, y, r, k * 2.09 + 0.2 + v, k * 2.09 + 1.7 + v, 3.4 * (1 - q) ** 1.3, c[5]);
      }
      for (let k = 0; k < 14; k++) {
        const a = dice(k, 628 + v) * TAU;
        const d = 12 + dice(k, 629) * 34;
        const t = span(q, dice(k, 630) * 0.3, 1);
        if (t <= 0 || t >= 1) continue;
        chip(
          s,
          Math.cos(a) * d,
          y + Math.sin(a) * d * 0.8 - t * 22,
          Math.PI / 2,
          2.6 * (1 - t),
          0.8,
          c[t < 0.5 ? 5 : 3],
        );
      }
    },
    light: ({ q }) => [-28, 62, 0.9 * (1 - q)],
  },
  /** Dust from under heavy feet. */
  heavyLanding: {
    frames: 9,
    hold: 3,
    room: () => [64, 34, 6],
    draw(s, { q, i, v }) {
      const d = out(q);
      for (const f of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
          const x = f * (5 + d * (14 + k * 9));
          puff(
            s,
            x,
            -3 - q * (9 - k) * (k % 2 ? 1 : 0.4),
            (6.4 - k * 0.7) * (1.1 - q * 0.6),
            DUST,
            k + v * 5 + (f > 0 ? 1 : 20),
            span(q, 0.36, 1),
          );
        }
        for (let k = 0; k < 4; k++) {
          const t = q * (1 + dice(k, 631) * 0.4);
          if (t < 0.9)
            chip(
              s,
              f * (6 + t * (18 + k * 9)),
              -t * (34 + k * 9) + t * t * 48,
              t * 9 + k,
              1.3,
              0.9,
              DUST[k % 3],
            );
        }
      }
      if (i < 2) s.fill([-16 - i * 10, 0, 0, -3 + i, 16 + i * 10, 0], DUST[2]);
    },
  },
  /** Something enters the world, or is given: rings close in from the ground up. */
  collectBurst: {
    frames: 12,
    hold: 3,
    room: () => [34, 74, 10],
    draw(s, { q, c, v }) {
      const r = 26 * (1 - q * 0.62);
      const up = -out(q, 1.8) * 42;
      hoop(s, up, r, false, 5 * (1 - q), c[3]);
      hoop(s, up, r, true, 7 * (1 - q), c[5]);
      hoop(s, up * 0.5, r * 0.94, true, 4 * (1 - q * 1.3), c[3]);
      for (let k = 0; k < 14; k++) {
        const t = span(q, dice(k, 632 + v) * 0.42, 0.7 + dice(k, 633) * 0.3);
        if (t <= 0 || t >= 1) continue;
        const a = (k / 14) * TAU + t * 2.4;
        const y = 2 - out(t, 1.6) * (34 + dice(k, 634) * 30);
        chip(
          s,
          Math.cos(a) * 21 * (1 - t * 0.6),
          y,
          Math.PI / 2,
          4 * (1 - t) + 0.6,
          0.9,
          c[t < 0.5 ? 5 : 4],
        );
      }
    },
    light: ({ q }) => [-20, 40, 0.7 * Math.sin(Math.PI * Math.min(1, q * 1.3))],
  },
  /** What is left of the small ones. */
  poof: {
    frames: 10,
    hold: 3,
    room: () => [40, 66, 16],
    draw(s, { q, i, c, v }) {
      const t = [c[1], c[2], c[4]] as const;
      const d = out(q);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + dice(k, 635 + v);
        const far = d * (9 + dice(k, 636 + v) * 12);
        puff(
          s,
          Math.cos(a) * far,
          -17 + Math.sin(a) * far * 0.8 - q * q * 16,
          (8.6 - (k % 3)) * (1.05 - q * 0.6),
          t,
          k + v * 8,
          span(q, 0.3, 1),
        );
      }
      if (i < 2) lump(s, 0, -17, i ? 7 : 11, c[4], 15);
      for (let k = 0; k < 9; k++) {
        const a = dice(k, 637 + v) * TAU;
        chip(
          s,
          Math.cos(a) * d * 32,
          -17 + Math.sin(a) * d * 28 + q * q * 16,
          a,
          2.4 * (1 - q),
          0.8,
          c[4],
        );
      }
    },
  },
  lightningStrike: {
    frames: 8,
    hold: 2,
    room: () => [50, 330, 12],
    draw(s, m) {
      const { q, i, c, v } = m;
      const seed = 640 + v * 7 + (i > 2 ? 3 : 0);
      if (i < 6)
        thread(
          s,
          326,
          seed,
          [3.4, 2.6, 1, 3, 1.4, 0.8][i],
          c[i === 2 ? 2 : 3],
          i === 2 ? c[4] : c[5],
          i === 5 || i === 2,
        );
      const k = 1 - q;
      for (let n = 0; n < 9; n++)
        spike(
          s,
          0,
          -1,
          -Math.PI + (n / 8) * Math.PI,
          2,
          (12 + dice(n, 641 + v + i) * 26) * k,
          2.4 * k,
          c[n % 2 ? 5 : 4],
        );
      hoop(s, 0, 14 + out(q) * 28, true, 6 * k, c[4]);
      sparks(s, m, 0, -2, 16, 50, 642, -Math.PI / 2, 3, 34);
    },
    light: ({ q }) => [-20, 90, 1 - q],
  },
  featherBurst: {
    frames: 18,
    hold: 5,
    room: () => [80, 70, 80],
    draw(s, { q, v }) {
      for (let k = 0; k < 13; k++) {
        const a = (k / 13) * TAU + dice(k, 643 + v) * 0.6;
        const far = (22 + dice(k, 644) * 34) * out(q, 4);
        const x = Math.cos(a) * far + Math.sin(q * 9 + k) * 7 * q;
        const y = Math.sin(a) * far * 0.8 + q * q * 44 - q * 8;
        const g = 1 - span(q, 0.7 + dice(k, 645) * 0.2, 1);
        if (g <= 0.1) continue;
        s.at(
          x,
          y,
          (a * 180) / Math.PI + Math.sin(q * 11 + k * 2) * 50 * Math.min(1, q * 3),
          () => {
            s.carve('-6,0.4 ~-2,-3 4,-2 7,0 3,1.6 ~-1,2.4 -6,0.4', T.feather, {
              rim: 1.2,
              lift: 0.5,
              top: 5,
            });
            s.line([-8, 0.6, 5, 0], T.feather[1]);
          },
          g * (0.7 + dice(k, 646) * 0.5),
        );
      }
    },
  },
  /** Light that stands over something given. */
  lootBeam: {
    frames: 14,
    hold: 4,
    back: true,
    room: () => [26, 230, 6],
    draw(s, { q, c, v }) {
      const w = 13 * Math.sin(Math.PI * Math.min(1, 0.16 + q)) * (1 - q * 0.5);
      for (let n = 0; n < 9; n++) {
        const [y0, y1] = [-n * 25, -(n + 1) * 25];
        const a = 1 - n / 9;
        s.fill([-w, y0, w, y0, w, y1, -w, y1], c[2], 0.34 * a);
        s.fill([-w * 0.55, y0, w * 0.55, y0, w * 0.55, y1, -w * 0.55, y1], c[3], 0.5 * a);
        s.fill([-w * 0.2, y0, w * 0.2, y0, w * 0.2, y1, -w * 0.2, y1], c[5], 0.8 * a);
      }
      hoop(s, 0, w * 1.7, false, 3, c[4]);
      hoop(s, 0, w * 1.7, true, 4, c[5]);
      for (let k = 0; k < 14; k++) {
        const t = (dice(k, 647 + v) + q * (1 + dice(k, 648))) % 1;
        chip(
          s,
          (dice(k, 649) - 0.5) * w * 2.6,
          -t * 150,
          Math.PI / 2,
          4 * (1 - t),
          0.6,
          c[t < 0.5 ? 5 : 4],
        );
      }
    },
    light: ({ q }) => [-24, 48, 0.8 * (1 - q)],
  },
  flamePillar: {
    frames: 12,
    hold: 3,
    base: { height: 80 },
    room: ({ height }) => [44, height + 34, 10],
    draw(s, m) {
      const { q, i, c, v, height } = m;
      if (i === 0) {
        s.fill([-18, 1, 0, -7, 18, 1], c[5]);
        for (const a of [-2.3, -1.9, -1.57, -1.2, -0.85]) spike(s, 0, 0, a, 0, 30, 2.4, c[4]);
        return;
      }
      const top = height * [0, 0.62, 1.04, 1.12, 1.06, 1, 0.98, 0.94, 0.9, 0.84, 0.8, 0.76][i];
      const foot = height * span(q, 0.5, 1.04) ** 2 * 0.6;
      const thin = 1 - span(q, 0.4, 1) ** 0.8 * 0.9;
      [c[1], c[2], c[3], c[4], c[5]].forEach((color, l) => {
        const w = 17 * thin * [1, 0.82, 0.62, 0.42, 0.2][l];
        const left: number[] = [];
        const right: number[] = [];
        const n = 9;
        const y1 = foot + (top - foot) * [1, 0.93, 0.82, 0.66, 0.46][l];
        for (let k = 0; k <= n; k++) {
          const u = k / n;
          const y = -(foot + (y1 - foot) * u);
          const belly = Math.sin(Math.min(1, u * 0.72 + 0.28) * Math.PI) ** 0.7;
          // It ends in a point, and in another below once it has left the ground.
          const end = (1 - u ** 3) * (foot > 2 ? Math.min(1, u * 3.4 + 0.12) : 1);
          const wave = Math.sin(u * 7 - i * 1.5 + v * 2) * 3.6 * u;
          left.push(wave - w * end * (0.24 + belly) * (0.84 + dice(k + i, 650 + l) * 0.32), y);
          right.unshift(wave + w * end * (0.24 + belly) * (0.84 + dice(k + i, 651 + l) * 0.32), y);
        }
        s.fill([...left, ...right], color);
        for (let k = 0; k < 5; k++) {
          const u = 0.12 + k * 0.17;
          const f = (k + i) % 2 ? 1 : -1;
          lick(
            s,
            f * w * 0.86,
            -(foot + (y1 - foot) * u),
            19 * thin * (1 - l * 0.16),
            4.4 * thin,
            f * 7,
            color,
          );
        }
      });
      sparks(s, m, 0, -height * 0.4, 16, height * 0.7, 652, -Math.PI / 2, 2.4, 6);
    },
    light: ({ q, height }) => [-height * 0.4, height * 0.9, 1 - q],
  },
  /** The ground breaks outward from a blow. */
  groundSlam: {
    frames: 13,
    hold: 3,
    base: { reach: 60 },
    room: ({ reach }) => [reach + 24, 56, 8],
    draw(s, m) {
      const { q, i, c, v, reach } = m;
      const n = Math.max(3, Math.round(reach / 11));
      for (const f of [-1, 1])
        for (let k = n - 1; k >= 0; k--) {
          const t = span(q, (k / n) * 0.3, (k / n) * 0.3 + 0.7);
          if (t <= 0) continue;
          const x = f * (7 + (k * reach) / n);
          const h =
            (30 - (k / n) * 17) *
            (0.8 + dice(k, 653 + v + f) * 0.4) *
            (t < 0.16 ? t / 0.16 : 1 - span(t, 0.4, 1) ** 2);
          if (h > 1.5) {
            const lean = f * (3 + dice(k, 654) * 6);
            s.fill([x - 7, 1, x + lean, -h - 4, x + 7, 1], c[3]);
            s.carve(
              [
                x - 5.4,
                2,
                x - 3 + lean * 0.4,
                -h * 0.6,
                x + lean,
                -h,
                x + 3.4 + lean * 0.4,
                -h * 0.5,
                x + 5.4,
                2,
              ],
              T.basalt,
              { as: 'ridge', lift: 0.5 },
            );
          }
          if (t > 0.2)
            puff(
              s,
              x + f * t * 8,
              -4 - t * 12,
              6 * (1.1 - t),
              DUST,
              k + (f > 0 ? 3 : 30),
              span(t, 0.4, 1),
            );
        }
      if (i < 3) {
        s.fill(
          [-reach * 0.5 * (i + 1) * 0.6, 1, 0, -10 + i * 3, reach * 0.5 * (i + 1) * 0.6, 1],
          c[5],
        );
        for (let k = 0; k < 7; k++)
          spike(s, 0, 0, -Math.PI + ((k + 0.5) / 7) * Math.PI, 4, 34 - i * 6, 2.6, c[4]);
      }
      s.fill(
        [-reach * out(q), 0.8, 0, -1.2 * (1 - q), reach * out(q), 0.8, 0, 1.6],
        c[i < 6 ? 4 : 2],
      );
      sparks(s, m, 0, -4, 16, 56, 655, -Math.PI / 2, 2.6, 60);
    },
    light: ({ q, reach }) => [-6, reach, 0.8 * (1 - q)],
  },
  /** Judgement from above. */
  smite: {
    frames: 13,
    hold: 3,
    room: () => [54, 330, 12],
    draw(s, m) {
      const { q, i, c, v } = m;
      const w = [1, 7, 17, 15, 12, 9, 7, 5, 3.4, 2.4, 1.6, 1, 0.6][i];
      const foot = i > 6 ? (i - 6) * 9 : 0;
      for (const [k, color] of [
        [1, c[2]],
        [0.78, c[3]],
        [0.54, c[4]],
        [0.3, c[5]],
      ])
        s.fill(
          [-w * k, -foot, -w * k * 0.8, -326, w * k * 0.8, -326, w * k, -foot, 0, -foot + 3],
          color,
        );
      // As it ends the light falls into threads.
      if (i > 3)
        for (let k = 0; k < 7; k++) {
          const x = (k - 3) * 5.6 + (dice(k, 656 + v) - 0.5) * 3;
          const y = -20 - dice(k, 657) * 130 - q * 60;
          s.fill(
            [x - 0.5, y, x + 0.5, y, x + 0.5, y - 70 * (1 - q), x - 0.5, y - 70 * (1 - q)],
            c[k % 2 ? 5 : 3],
          );
        }
      if (i > 0) {
        const k = 1 - q;
        for (let n = 0; n < 11; n++)
          spike(
            s,
            0,
            0,
            -Math.PI + (n / 10) * Math.PI,
            6,
            (18 + dice(n, 658 + v) * 28) * k + 6,
            2.6 * k,
            c[n % 2 ? 5 : 4],
          );
        hoop(s, 0, 16 + out(q) * 34, true, 8 * k, c[5]);
        hoop(s, 0, 12 + out(q) * 22, true, 5 * k, c[3]);
      }
      sparks(s, m, 0, -6, 18, 60, 659, -Math.PI / 2, 2.4, -14);
    },
    light: ({ q }) => [-24, 100, 1 - q],
  },
  /** Holy ground: a ring of small flames that rise and go out one after the other. */
  healAoe: {
    frames: 14,
    hold: 4,
    base: { reach: 60 },
    back: true,
    room: ({ reach }) => [reach + 10, 60, 16],
    draw(s, { q, i, c, reach }) {
      const r = reach * out(q, 4);
      const k = 1 - q;
      hoop(s, 0, r, false, 5 * k + 1, c[2]);
      for (let n = 0; n < 16; n++) {
        const a = (n / 16) * TAU + 0.2;
        const [x, y] = [Math.cos(a) * r, Math.sin(a) * r * Math.min(0.2, 6 / r)];
        const h =
          (13 + dice(n, 660) * 13) * Math.sin(Math.PI * span(q, 0.05 + dice(n, 661) * 0.2, 1));
        const lean = Math.sin(i * 0.9 + n) * 2;
        lick(s, x, y, h, 2.6, lean, c[2]);
        lick(s, x, y, h * 0.76, 1.8, lean, c[4]);
        lick(s, x, y, h * 0.4, 1, lean * 0.6, c[5]);
      }
      hoop(s, 0, r, true, 6 * k + 1, c[4]);
      for (let n = 0; n < 12; n++) {
        const t = span(q, dice(n, 662) * 0.5, 1);
        if (t > 0 && t < 1)
          chip(
            s,
            (dice(n, 663) - 0.5) * reach * 1.6,
            -t * 46,
            Math.PI / 2,
            2.6 * (1 - t),
            0.8,
            c[5],
          );
      }
    },
    light: ({ q, reach }) => [-6, reach * 1.1, 0.6 * (1 - q)],
  },

  /* ---- Loops, for as long as something lasts ---- */

  fireball: {
    frames: 6,
    hold: 4,
    loop: true,
    turns: true,
    base: { radius: 5 },
    room: ({ radius }) => [radius * 5 + 4, radius * 5 + 4, radius * 5 + 4],
    draw(s, { i, c, radius: r }) {
      [c[1], c[2], c[3], c[4], c[5]].forEach((color, l) => {
        const k = [1.12, 1, 0.8, 0.58, 0.32][l];
        for (let n = 0; n < 5; n++) {
          const u = (n - 2) / 2;
          const p = (i / 6 + dice(n, 664)) % 1;
          const long =
            r * (2.6 + Math.sin(p * TAU) * 0.8 - Math.abs(u) * 1.1) * [1.5, 1.24, 0.9, 0.5, 0.1][l];
          // A tongue that lies on its side.
          s.at(-r * 0.2, u * r * 0.62 * k, -90, () =>
            lick(s, 0, 0, long, r * 0.42 * k, Math.sin(p * TAU + n) * r * 0.5, color),
          );
        }
        lump(s, l * r * 0.06, 0, r * k, color, 2 + (i % 3));
      });
      const p = i / 6;
      for (let n = 0; n < 3; n++) {
        const t = (p + n / 3) % 1;
        chip(
          s,
          -r * (1.6 + t * 3),
          (dice(n, 665) - 0.5) * r * 2.4,
          Math.PI,
          1.8 * (1 - t),
          0.6,
          c[4],
        );
      }
    },
    light: ({ radius }) => [0, radius * 5, 0.8],
  },
  /** A dart of light. */
  plasmaShot: {
    frames: 6,
    hold: 4,
    loop: true,
    turns: true,
    base: { size: 5 },
    room: ({ size }) => [size * 6 + 4, size * 6 + 4, size * 6 + 4],
    draw(s, { i, c, size: r }) {
      const w = [1, 1.1, 1.04, 0.94, 1, 1.08][i];
      for (const [k, l, color] of [
        [1, 4.6, c[2]],
        [0.76, 3.8, c[3]],
        [0.5, 3, c[4]],
        [0.26, 2.2, c[5]],
      ] as const)
        s.fill(
          [
            r * (0.9 + k * 0.7),
            0,
            r * 0.5,
            -r * k * 0.7 * w,
            -r * 0.5,
            -r * k * 0.56,
            -r * l,
            0,
            -r * 0.5,
            r * k * 0.56,
            r * 0.5,
            r * k * 0.7 * w,
          ],
          color,
        );
      for (const f of [-1, 1]) {
        const t = (i / 6 + (f > 0 ? 0.5 : 0)) % 1;
        const x = r * (0.6 - t * 4);
        s.fill(
          [
            x,
            f * r * (0.9 - t * 0.5),
            x - r * 1.5,
            f * r * (0.7 - t * 0.4),
            x - r * 0.4,
            f * r * (1.04 - t * 0.5),
          ],
          c[t < 0.5 ? 5 : 3],
        );
      }
    },
    light: ({ size }) => [0, size * 5, 0.8],
  },
  /** A round of light around whoever it guards, standing on the point. */
  divineShield: {
    frames: 12,
    hold: 5,
    loop: true,
    base: { radius: 24 },
    room: ({ radius }) => [radius + 6, radius * 2 + 6, 6],
    draw(s, { i, c, radius: r }) {
      const y = -r;
      const o: number[] = [];
      for (let k = 0; k < 40; k++)
        o.push(Math.cos((k / 40) * TAU) * r, y + Math.sin((k / 40) * TAU) * r);
      s.fill(o, c[3], 0.16);
      const a0 = (i / 12) * (TAU / 6);
      for (let k = 0; k < 6; k++) {
        const a = a0 + (k / 6) * TAU;
        crescent(s, 0, y, r + 1, a, a + 0.86, 2.6, c[3]);
        crescent(s, 0, y, r + 1, a + 0.1, a + 0.76, 1.3, c[5]);
        spike(s, 0, y, a + 0.96, r - 3, r + 4, 1.4, c[5]);
      }
      crescent(s, 0, y, r - 4, -2.7, -1.7, 2.6, c[5]);
      crescent(s, 0, y, r - 4, 0.5, 1, 1.4, c[4]);
    },
    light: ({ radius }) => [-radius, radius * 1.5, 0.4],
  },
  /** Sparks that circle a head that has been struck too hard, 46 above the point. */
  stunned: {
    frames: 12,
    hold: 4,
    loop: true,
    room: () => [22, 60, 0],
    draw(s, { i, c }) {
      for (let k = 0; k < 3; k++)
        for (let back = 3; back >= 0; back--) {
          const a = (((i / 12 + k / 3) * TAU) % TAU) - back * 0.24;
          const near = Math.sin(a) > 0;
          const [x, y] = [Math.cos(a) * 13, -46 + Math.sin(a) * 4];
          if (back) chip(s, x, y, 0, 1.5 - back * 0.3, 0.8 - back * 0.14, c[near ? 3 : 2]);
          else {
            chip(s, x, y, 0, near ? 3.4 : 2.4, 0.9, c[near ? 5 : 4]);
            chip(s, x, y, Math.PI / 2, near ? 3.4 : 2.4, 0.9, c[near ? 5 : 4]);
          }
        }
    },
  },
  /** Power drawn in to a point. */
  spellCharge: {
    frames: 8,
    hold: 3,
    loop: true,
    room: () => [34, 34, 34],
    draw(s, { i, c }) {
      for (let k = 0; k < 12; k++) {
        const t = (i / 8 + dice(k, 666)) % 1;
        const a = (k / 12) * TAU + t * 0.9;
        const r = 30 * (1 - t) ** 1.4 + 3;
        spike(s, 0, 0, a, r, r + 9 * (1 - t) + 1, 0.9, c[t < 0.35 ? 2 : t < 0.7 ? 3 : 5]);
      }
      const r = [3.4, 4, 4.6, 4, 3.4, 4.2, 4.8, 4.2][i];
      lump(s, 0, 0, r, c[3], 3 + (i % 4));
      lump(s, 0, 0, r * 0.62, c[5], 5 + (i % 4));
    },
    light: ({ i }) => [0, 30, 0.6 + 0.1 * (i % 2)],
  },
} satisfies Record<string, Effect>;

export type BurstId = keyof typeof BURSTS;
export const isBurst = (id: string): id is BurstId => id in BURSTS;

/** Turned pictures are made for this many directions. */
const TURNS = 32;
const pictures = new Map<string, Sprite>();
/** Pixels to a unit: light and smoke have no hard edges, so they need fewer. */
const SOFT = 2;

export interface Asked extends BurstSpec {
  c: Tones;
  /** Names the colours in the store of finished pictures. */
  ramp: string;
  v: number;
  angle: number;
}

const moment = (id: BurstId, i: number, o: Asked): Moment => {
  const e: Effect = BURSTS[id];
  const { size = 1, radius = 10, height = 60, reach = 60 } = e.base ?? {};
  return {
    q: e.loop ? i / e.frames : i / (e.frames - 1),
    i,
    c: o.c,
    v: e.loop ? 0 : o.v,
    size: Math.round((o.size ?? size) * 4) / 4 || 0.25,
    radius: Math.round(o.radius ?? radius) || 1,
    height: Math.round((o.height ?? height) / 4) * 4,
    reach: Math.round((o.reach ?? reach) / 4) * 4,
  };
};

/** One picture of an effect, made on first use. */
export function burst(id: BurstId, i: number, o: Asked): Sprite {
  const e: Effect = BURSTS[id];
  const m = moment(id, i, o);
  const turn = e.turns ? ((Math.round((o.angle / TAU) * TURNS) % TURNS) + TURNS) % TURNS : 0;
  const key = `${id}|${o.ramp}|${m.v}|${turn}|${m.size}|${m.radius}|${m.height}|${m.reach}|${i}`;
  let s = pictures.get(key);
  if (!s) {
    const [side, up, down] = e.room(m).map(Math.ceil);
    const slab = new Slab(side * 2, up + down, side, up, SOFT);
    slab.at(0, 0, (turn / TURNS) * 360, () => e.draw(slab, m));
    pictures.set(key, (s = airy(slab.sprite(), 1, m.i + m.v * 7)));
  }
  return s;
}

/** The light an effect throws at a moment, if any. */
export const burstLight = (
  id: BurstId,
  i: number,
  o: Asked,
): readonly [number, number, number] | null =>
  (BURSTS[id] as Effect).light?.(moment(id, i, o)) ?? null;
