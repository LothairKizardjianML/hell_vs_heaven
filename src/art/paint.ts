import { Slab, blend, type Tones } from './carve';
import { mix } from './pixels';

/** Small tools that everything carved shares: steady chance, haze, limbs, and weather on stone. */

/** A small steady random number for a pair of whole numbers, 0 to 1. */
export function dice(a: number, b = 0): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x9e37, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A smooth curve through random heights, -1 to 1. */
export function drift(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const k = f * f * (3 - 2 * f);
  return (dice(i, seed) * (1 - k) + dice(i + 1, seed) * k) * 2 - 1;
}

/** A material seen through `k` of air. */
export const hazed = (t: Tones, air: number, k: number): Tones =>
  t.map((c) => mix(c, air, k)) as unknown as Tones;

/** Fills an oval. */
export function oval(
  s: Slab,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: number,
  a = 1,
): void {
  const n = Math.max(10, Math.min(48, Math.ceil(Math.max(rx, ry) * 1.6)));
  const p: number[] = [];
  for (let i = 0; i < n; i++) {
    const q = (i / n) * Math.PI * 2;
    p.push(x + Math.cos(q) * rx, y + Math.sin(q) * ry);
  }
  s.fill(p, color, a);
}

/**
 * What time does to stone: pits with a lit lower lip, runs of dirt, and dark dashes, gathered in
 * places and absent from others. It only touches what is drawn in the box, in units.
 */
export function weather(
  s: Slab,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  seed: number,
  { much = 1, dark = 0x2c2630, light = 0xe8d8b8, runs = 0.3 } = {},
): void {
  const { k, w, h } = s;
  const [ax, ay] = [Math.round((x0 + s.ox) * k), Math.round((y0 + s.oy) * k)];
  const [bx, by] = [Math.round((x1 + s.ox) * k), Math.round((y1 + s.oy) * k)];
  const n = Math.round(((bx - ax) * (by - ay) * much) / 190);
  const tint = (x: number, y: number, c: number, a: number): void => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const at = y * w + x;
    if (s.d[at]) s.d[at] = blend(s.d[at], c, a);
  };
  for (let i = 0; i < n; i++) {
    const x = ax + Math.floor(dice(seed, i * 2) * (bx - ax));
    const y = ay + Math.floor(dice(seed, i * 2 + 1) * (by - ay));
    if (!s.has(x, y)) continue;
    const near = drift(x / 46, seed + Math.floor(y / 40)) + drift(y / 34, seed + 3);
    if (near < -0.1) continue;
    const kind = dice(seed + 1, i);
    const wide = 1 + Math.floor(dice(seed + 2, i) * 4);
    if (kind < runs) {
      const long = 5 + Math.floor(dice(seed + 4, i) ** 2 * 34);
      for (let j = 0; j < long; j++) {
        tint(x, y + j, dark, 0.2 * (1 - j / long) + 0.06);
        if (wide > 2 && j < long * 0.6) tint(x + 1, y + j, dark, 0.13);
      }
    } else if (kind < runs + 0.4) {
      for (let j = 0; j < wide + 1; j++) tint(x + j, y, dark, 0.3);
      for (let j = 0; j < wide; j++) tint(x + j + 1, y + 1, light, 0.24);
      if (wide > 2) for (let j = 1; j < wide; j++) tint(x + j, y - 1, dark, 0.16);
    } else {
      for (let j = 0; j < wide * 2 + 1; j++) tint(x + j, y, kind > 0.86 ? light : dark, 0.16);
      if (wide > 1)
        for (let j = 1; j < wide * 2; j++) tint(x + j, y + 1, kind > 0.86 ? light : dark, 0.1);
    }
  }
}

/** Bites small pieces out of the outer edges of what is drawn, so that no line stays ruled. */
export function nibble(s: Slab, seed: number, most = 0.3, deep = 2): void {
  const { w, h, d } = s;
  const src = d.slice();
  for (let y = deep; y < h - deep; y++)
    for (let x = deep; x < w - deep; x++) {
      const at = y * w + x;
      if (!src[at] || dice(Math.floor(x / 4) + seed * 71, Math.floor(y / 3)) > most) continue;
      const bite = 1 + Math.floor(dice(x >> 2, (y >> 1) + seed) * deep);
      if (!src[at - bite] || !src[at + bite] || !src[at - w * bite]) d[at] = 0;
    }
}

/** A tapering limb between two points: arms, branches, bones, falling bodies. */
export function limb(
  s: Slab,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w0: number,
  w1: number,
  t: Tones,
  rim = 1,
): void {
  const l = Math.hypot(x1 - x0, y1 - y0) || 1;
  const [nx, ny] = [-(y1 - y0) / l, (x1 - x0) / l];
  s.carve(
    [
      x0 + nx * w0,
      y0 + ny * w0,
      x1 + nx * w1,
      y1 + ny * w1,
      x1 - nx * w1,
      y1 - ny * w1,
      x0 - nx * w0,
      y0 - ny * w0,
    ],
    t,
    { rim },
  );
}
