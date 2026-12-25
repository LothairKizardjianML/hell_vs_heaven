import { Slab, blend, type Tones } from './carve';
import { mix } from './pixels';

/**
 * Brushes for far things: skies laid in flat streaks like gouache, clouds, veils of haze, and small
 * masonry. Depth comes from haze alone, so every far material is mixed toward the air before use.
 */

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

/** The brush's own unevenness: long, flat streaks. */
const streak = (x: number, y: number, seed: number): number =>
  drift(x / 71 + dice(Math.floor(y / 3), seed) * 9, seed + Math.floor(y / 3) * 0.37) * 0.5 +
  drift(x / 190, seed + 5) * 0.8;

/** Fills everything with bands of colour between stops, each a flat stroke with a broken edge. */
export function sky(
  s: Slab,
  stops: readonly (readonly [y: number, color: number])[],
  steps = 5,
  seed = 1,
  rough = 9,
  bend: (x: number) => number = () => 0,
): void {
  const list: [number, number][] = [];
  for (let i = 0; i + 1 < stops.length; i++) {
    const [y0, c0] = stops[i];
    const [y1, c1] = stops[i + 1];
    for (let n = 0; n < steps; n++)
      list.push([y0 + ((y1 - y0) * n) / steps, mix(c0, c1, n / steps)]);
  }
  const { k, w, h } = s;
  const colors = list.map(([, c]) => blend(0xff000000, c, 1));
  for (let py = 0; py < h; py++) {
    const y = py / k - s.oy;
    for (let px = 0; px < w; px += 2) {
      const x = px / k - s.ox;
      const v = y + streak(x, y, seed) * rough + bend(x);
      let i = 0;
      while (i + 1 < list.length && v >= list[i + 1][0]) i++;
      s.d[py * w + px] = colors[i];
      if (px + 1 < w) s.d[py * w + px + 1] = colors[i];
    }
  }
}

/** Lays haze over all that is drawn, or over nothing, thicker from `y0` to `y1`, in a few steps. */
export function veil(
  s: Slab,
  y0: number,
  y1: number,
  color: number,
  most: number,
  { steps = 6, seed = 3, rough = 7, only = false } = {},
): void {
  const { k, w, h } = s;
  for (let py = 0; py < h; py++) {
    const y = py / k - s.oy;
    for (let px = 0; px < w; px += 2) {
      const x = px / k - s.ox;
      const q = (y + streak(x, y, seed) * rough - y0) / (y1 - y0);
      const a = (Math.ceil(Math.min(1, Math.max(0, q)) * steps) / steps) * most;
      if (a <= 0) continue;
      for (let at = py * w + px, n = Math.min(2, w - px); n > 0; n--, at++)
        if (!only || s.d[at]) s.d[at] = s.d[at] ? blend(s.d[at], color, a) : blend(0, color, a);
    }
  }
}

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
 * A bank of cloud. Puffs stand on a flat base, and the light comes from the upper `side`. Tones run
 * from its shadow to its edge.
 */
export function cloud(
  s: Slab,
  x: number,
  y: number,
  w: number,
  h: number,
  tones: readonly number[],
  seed: number,
  side = 1,
): void {
  const n = Math.max(5, Math.round(w / Math.max(5, h * 0.5)));
  const puffs: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5 + (dice(seed, i) - 0.5) * 0.9) / n;
    const swell = Math.sin(u * Math.PI) ** 0.7 * (0.35 + 0.65 * dice(seed + 7, i));
    const r = h * (0.16 + 0.42 * swell);
    const [px, py] = [x + (u - 0.5) * w, y - h * swell * 0.55];
    puffs.push([px, py, r * (1.2 + dice(seed + 3, i)), r]);
    // Smaller ones boil out of its top, more of them toward the light.
    for (let j = 0; j < 4; j++) {
      const a = (-90 + side * 24 + (dice(seed + i, j) - 0.5) * 150) * (Math.PI / 180);
      const q = r * (0.2 + 0.26 * dice(seed + i + 3, j));
      puffs.push([px + Math.cos(a) * r * 1.25, py + Math.sin(a) * r * 0.86, q * 1.35, q]);
    }
  }
  tones.forEach((c, k) => {
    const q = 1 - k * 0.2;
    for (const [px, py, rx, ry] of puffs)
      oval(s, px + side * k * ry * 0.22, py - k * ry * 0.26, rx * q, ry * q, c);
  });
  // The base is flat and trails off in streaks.
  for (let i = 0; i < n; i++) {
    const u = dice(seed + 11, i) - 0.5;
    const l = w * (0.12 + 0.2 * dice(seed + 13, i));
    oval(s, x + u * w, y + h * (0.12 + 0.1 * dice(seed + 17, i)), l, h * 0.09, tones[0]);
  }
}

/** Rays that fall from a point, as flat wedges. Angles in degrees, 0 straight down. */
export function shafts(
  s: Slab,
  x: number,
  y: number,
  len: number,
  list: readonly (readonly [from: number, to: number, alpha: number])[],
  color: number,
): void {
  const at = (deg: number): [number, number] => [
    x + Math.sin((deg * Math.PI) / 180) * len,
    y + Math.cos((deg * Math.PI) / 180) * len,
  ];
  for (const [a, b, alpha] of list) s.fill([x, y, ...at(a), ...at(b)], color, alpha);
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

/** A window or niche with a pointed top, standing on (x, y). */
export function lancet(s: Slab, x: number, y: number, w: number, h: number, color: number): void {
  s.fill(
    [x - w / 2, y, x - w / 2, y - h + w * 0.8, x, y - h, x + w / 2, y - h + w * 0.8, x + w / 2, y],
    color,
  );
}

/** Courses of stone across a face: broken lines of joints, never a full grid. */
export function courses(
  s: Slab,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  step: number,
  color: number,
  seed: number,
  most = 0.6,
): void {
  for (let y = y0, r = 0; y < y1; y += step, r++) {
    for (let x = x0 + dice(seed, r) * step * 2; x < x1;) {
      const l = step * (1 + dice(seed + r, Math.round(x)) * 3);
      if (dice(seed + 31, Math.round(x * 3) + r) < most)
        s.score([x, y, Math.min(x1, x + l), y], color);
      if (dice(seed + 47, Math.round(x * 7) + r) < most * 0.5)
        s.score([x, y, x, Math.min(y1, y + step)], color);
      x += l + step * dice(seed + 9, Math.round(x)) * 2;
    }
  }
}

/** A flock, or one far bird: two strokes that beat slowly. */
export function birds(
  g: CanvasRenderingContext2D,
  list: readonly (readonly [x: number, y: number, size: number, phase: number])[],
  time: number,
  color: string,
): void {
  g.fillStyle = color;
  for (const [x, y, size, phase] of list) {
    const beat = Math.sin(time * 5 + phase * 7);
    // They glide more than they beat.
    const up = Math.sin(time * 0.7 + phase * 3) > 0.2 ? beat : 0.35;
    for (let i = 1; i <= size * 2; i++) {
      const u = i / (size * 2);
      const lift = Math.round((Math.sin(u * 2.4) * up * size * 0.5 + u * size * 0.1) * 2) / 2;
      g.fillRect(x + i / 2, y - lift, 0.5, 0.5);
      g.fillRect(x - i / 2, y - lift, 0.5, 0.5);
    }
    g.fillRect(x - 0.5, y, 1.5, 0.5);
  }
}
