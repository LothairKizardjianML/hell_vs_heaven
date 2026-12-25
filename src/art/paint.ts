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
 * A bank of cloud, heaped up from puffs that each catch the light on their upper `side`. Tones run
 * from its shadow to its edge, with torn borders between them.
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
  const n = Math.max(5, Math.round(w / Math.max(5, h * 0.42)));
  const puffs: [x: number, y: number, rx: number, ry: number, lift: number][] = [];
  const heap = (px: number, py: number, r: number, deep: number, key: number): void => {
    puffs.push([px, py, r * (1.15 + dice(key, 1) * 0.5), r, deep]);
    if (deep > 1 || r < 5) return;
    // Smaller ones boil out of its top, more of them toward the light.
    const m = deep ? 2 : 4;
    for (let j = 0; j < m; j++) {
      const a = (-90 + side * 22 + (dice(key, j + 2) - 0.5) * 165) * (Math.PI / 180);
      const q = r * (0.4 + 0.26 * dice(key, j + 9));
      heap(px + Math.cos(a) * r * 1.1, py + Math.sin(a) * r * 0.8, q, deep + 1, key * 5 + j + 1);
    }
  };
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5 + (dice(seed, i) - 0.5) * 0.9) / n;
    const swell = Math.sin(u * Math.PI) ** 0.7 * (0.3 + 0.7 * dice(seed + 7, i));
    heap(x + (u - 0.5) * w, y - h * swell * 0.5, h * (0.14 + 0.36 * swell), 0, seed * 31 + i);
  }
  const { k, d } = s;
  const packed = tones.map((c) => blend(0xff000000, c, 1));
  const top = tones.length - 1;
  const base = y + h * 0.16;
  // Big ones behind, the small ones that boiled out of them in front.
  puffs.sort((p, q) => p[4] - q[4]);
  for (const [cx, cy, rx, ry, deep] of puffs) {
    const [x0, x1] = [
      Math.max(0, Math.floor((cx - rx + s.ox) * k)),
      Math.min(s.w - 1, Math.ceil((cx + rx + s.ox) * k)),
    ];
    const [y0, y1] = [
      Math.max(0, Math.floor((cy - ry + s.oy) * k)),
      Math.min(s.h - 1, Math.ceil((Math.min(base, cy + ry) + s.oy) * k)),
    ];
    for (let py = y0; py <= y1; py++) {
      const v = (py / k - s.oy - cy) / ry;
      const row = py >> 1;
      for (let px = x0; px <= x1; px++) {
        const u = (px / k - s.ox - cx) / rx;
        const q = u * u + v * v;
        // Its lower part melts into what is behind.
        if (q > 1 || (deep > 0 && v > 0.42 + 0.3 * drift(px / 9, row + seed))) continue;
        const tall = (base - (py / k - s.oy)) / h;
        const light =
          u * side * 0.42 -
          v * 0.62 +
          Math.sqrt(1 - q) * 0.2 +
          tall * 0.42 +
          drift(px / 13 + dice(row, 7) * 5, row) * 0.13;
        d[py * s.w + px] =
          packed[Math.max(0, Math.min(top, Math.floor((light + 0.12) * (top + 0.9))))];
      }
    }
  }
  // The base is flat and trails off in streaks.
  for (let i = 0; i < n; i++) {
    const u = dice(seed + 11, i) - 0.5;
    const l = w * (0.1 + 0.2 * dice(seed + 13, i));
    oval(
      s,
      x + u * w,
      y + h * (0.13 + 0.08 * dice(seed + 17, i)),
      l,
      Math.max(0.6, h * 0.035),
      tones[0],
    );
  }
}

/**
 * Light in the air around something bright, laid in flat strokes with torn ends. Colours run from the
 * middle outward, each with its strength.
 */
export function halo(
  s: Slab,
  x: number,
  y: number,
  rx: number,
  ry: number,
  bands: readonly (readonly [color: number, alpha: number])[],
  seed: number,
  rough = 0.34,
): void {
  const { k, w, h, d } = s;
  const n = bands.length;
  for (
    let py = Math.max(0, Math.floor((y - ry * 1.3 + s.oy) * k));
    py < Math.min(h, (y + ry * 1.3 + s.oy) * k);
    py++
  ) {
    const v = (py / k - s.oy - y) / ry;
    const row = Math.floor(py / 3);
    for (
      let px = Math.max(0, Math.floor((x - rx * 1.4 + s.ox) * k));
      px < Math.min(w, (x + rx * 1.4 + s.ox) * k);
      px++
    ) {
      const u = (px / k - s.ox - x) / rx;
      const q =
        Math.hypot(u, v) +
        (drift(px / 84 + dice(row, seed) * 9, seed + row) * 0.5 +
          drift(px / 150, seed + (row >> 2)) * 0.6) *
          rough *
          Math.min(1, Math.abs(u) + 0.25);
      const i = Math.floor(q * n);
      if (i >= n || i < 0) continue;
      const at = py * w + px;
      d[at] = d[at] ? blend(d[at], bands[i][0], bands[i][1]) : blend(0, bands[i][0], bands[i][1]);
    }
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

/** A strip of torn fog that repeats. */
export function fog(s: Slab, color: number, seed: number): void {
  const w = s.w / s.k;
  const h = s.h / s.k;
  for (const [n, a, r] of [
    [9, 0.28, 1],
    [11, 0.26, 0.7],
    [13, 0.24, 0.45],
  ])
    for (let i = 0; i < n; i++) {
      const x = ((i + dice(seed, i)) / n) * w;
      const y = h * (0.5 + (dice(seed + 3, i) - 0.5) * 0.34) - s.oy;
      const rx = (w / n) * (0.7 + dice(seed + 5, i) * 0.7);
      for (const o of [-w, 0, w])
        oval(s, x + o - s.ox, y, rx, h * 0.17 * r * (0.6 + dice(seed + 7, i)), color, a);
    }
}

/**
 * What stands in water stands in it twice: everything above `y` is laid again below, darker, torn
 * into streaks that widen with the distance.
 */
export function mirror(
  s: Slab,
  y: number,
  deep: number,
  water: number,
  { seed = 1, keep = 0.62, squash = 1 } = {},
): void {
  const { k, w, h, d } = s;
  const at = Math.round((y + s.oy) * k);
  for (let i = 1; i < deep * k && at + i < h; i++) {
    const from = at - Math.round(i / squash);
    if (from < 0) break;
    const q = i / (deep * k);
    const row = Math.floor(i / (2 + q * 3));
    if (dice(row, seed) > keep + 0.3 * (1 - q)) continue;
    const slip = Math.round((dice(row, seed + 1) - 0.5) * (2 + q * 14));
    for (let x = 0; x < w; x++) {
      const v = d[from * w + x];
      const to = x + slip;
      if (v && to >= 0 && to < w && drift(x / 23, seed + row) > q * 1.7 - 1)
        d[(at + i) * w + to] = blend(v, water, 0.42 + q * 0.4);
    }
  }
}

/** Still water from `y0` down: flat streaks that carry the colours of the sky. */
export function water(
  s: Slab,
  y0: number,
  stops: readonly (readonly [y: number, color: number])[],
  seed: number,
): void {
  const { k, w, h } = s;
  for (let py = Math.round((y0 + s.oy) * k); py < h; py++) {
    const y = py / k - s.oy;
    const q = Math.max(0, y - y0);
    const row = Math.floor(Math.sqrt(q * k) * 1.7);
    for (let px = 0; px < w; px++) {
      const x = px / k;
      const v =
        y0 +
        q * (1 + drift(x / (16 + q * 0.9) + dice(row, seed) * 40, seed + row) * 0.42) +
        drift(x / 120, seed + 3) * q * 0.1;
      let i = 0;
      while (i + 1 < stops.length && v >= stops[i + 1][0]) i++;
      const next = stops[Math.min(stops.length - 1, i + 1)];
      const u = Math.max(0, Math.min(1, (v - stops[i][0]) / Math.max(1, next[0] - stops[i][0])));
      s.d[py * w + px] = blend(0xff000000, mix(stops[i][1], next[1], Math.floor(u * 4) / 4), 1);
    }
  }
}

/** A wall of arches that runs away toward a vanishing point. Lengths shrink with the distance. */
export interface Arcade {
  /** The vanishing point, and where the near end stands. */
  vx: number;
  vy: number;
  x0: number;
  /** How fast it shrinks from one bay to the next. */
  k: number;
  bays: number;
  /** Storeys, from the lowest: foot, springing and crown of the arches, top, share of the bay that is open. */
  tiers: readonly (readonly [
    foot: number,
    spring: number,
    crown: number,
    top: number,
    open: number,
  ])[];
  /** Bays of which nothing is left, or only the lowest storeys. */
  gone?: Readonly<Record<number, number>>;
  /** Thickness of the wall, seen inside its openings. */
  thick?: number;
}

export function arcade(
  s: Slab,
  a: Arcade,
  t: Tones,
  air: number,
  haze: readonly [number, number],
  seed: number,
): void {
  const f = (u: number): number => 1 / (1 + u * a.k);
  const at = (u: number, v: number): [number, number] => [
    a.vx + (a.x0 - a.vx) * f(u),
    a.vy - v * f(u),
  ];
  const away = Math.sign(a.x0 - a.vx);
  for (let i = a.bays - 1; i >= 0; i--) {
    const near = f(i + 0.5);
    const c = hazed(t, air, haze[0] + (haze[1] - haze[0]) * (1 - near));
    a.tiers.forEach(([foot, spring, crown, top, open], n) => {
      if (n >= (a.gone?.[i] ?? 9)) return;
      const [u0, u1] = [i + (1 - open) / 2, i + (1 + open) / 2];
      s.carve([...at(i, foot), ...at(i, top), ...at(i + 1, top), ...at(i + 1, foot)], c, {
        rim: 1.2,
        lift: -0.2,
        cast: false,
      });
      courses(
        s,
        Math.min(at(i, 0)[0], at(i + 1, 0)[0]),
        at(i, top)[1],
        Math.max(at(i, 0)[0], at(i + 1, 0)[0]),
        at(i, foot)[1],
        Math.max(3, 11 * near),
        c[2],
        seed + i * 7 + n,
        0.3 * near,
      );
      // The opening, then the thickness of the wall on its far side.
      const hole = (shift: number): number[] => {
        const p: number[] = [...at(u0, foot - 1)];
        for (let j = 0; j <= 10; j++) {
          const q = Math.PI * (1 - j / 10);
          p.push(
            ...at(
              (u0 + u1) / 2 + (Math.cos(q) * (u1 - u0)) / 2,
              spring + Math.sin(q) * (crown - spring),
            ),
          );
        }
        p.push(...at(u1, foot - 1));
        return shift ? p.map((v, j) => (j % 2 ? v : v + away * shift * near)) : p;
      };
      const wall = a.thick ?? 20;
      // Everything inside is wall first, then the far part of it is cut away.
      s.fill(hole(0), c[1]);
      const cut = hole(wall);
      s.gouge(cut, hole(0));
      // A lip where the vault begins, and a cornice over all.
      for (const [v, high, lift] of [
        [spring, 7, 1],
        [top, 11, 1],
      ] as const) {
        const [from, to] = v === top ? [i - 0.02, i + 1.02] : [i, u0];
        s.carve(
          [
            ...at(from, v - high / 2),
            ...at(from, v + high / 2),
            ...at(to, v + high / 2),
            ...at(to, v - high / 2),
          ],
          c,
          { rim: 0.8, lift: lift * 0.6 },
        );
        if (v === spring)
          s.carve(
            [
              ...at(u1, v - high / 2),
              ...at(u1, v + high / 2),
              ...at(i + 1, v + high / 2),
              ...at(i + 1, v - high / 2),
            ],
            c,
            { rim: 0.8, lift: 0.6 },
          );
      }
    });
  }
}
