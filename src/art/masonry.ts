import type { Slab, Tones } from './carve';
import { dice, drift, limb } from './paint';
import { mix } from './pixels';
import { T } from './tones';
import { T as TileKind, TILE, type TileMap } from '../sim/tilemap';

/**
 * Ground built stone by stone. Only what lies near the air has detail: deeper in, everything goes
 * quiet and dark, so that the eye stays on the fighters and on the edge they stand on.
 */
export interface Ground {
  /** Walls, and the paving on top of them. */
  stone: Tones;
  cap: Tones;
  /** What lies out of reach of any light. */
  deep: number;
  /** What has settled or grown on top. */
  cover: 'ash' | 'grass' | 'snow' | 'moss' | 'dust' | 'petals';
  /** Its colours, from shadow to tip. */
  over: readonly [number, number, number, number];
  /** Height of a course of stones, in units. */
  course: 8 | 16;
  /** What the thin platforms are made of. */
  ledge: 'iron' | 'cornice' | 'slab' | 'timber';
  /** What hangs from undersides. */
  under: 'roots' | 'drips' | 'chains' | 'vines';
  /** Tones that its walls gain, where the sky is bright. */
  lit?: number;
}

export const GROUNDS = {
  gate: {
    stone: T.dusk,
    cap: T.limestone,
    deep: 0x17131a,
    cover: 'dust',
    over: [0x5c544a, 0x857a68, 0xb4a88c, 0xe2d8b8],
    course: 8,
    ledge: 'slab',
    under: 'chains',
  },
  styx: {
    stone: T.basalt,
    cap: T.slate,
    deep: 0x0c0e10,
    cover: 'moss',
    over: [0x26301f, 0x424e2e, 0x6b7444, 0x9a9c64],
    course: 16,
    ledge: 'timber',
    under: 'drips',
  },
  throne: {
    stone: T.marble,
    cap: T.marble,
    deep: 0x302c34,
    cover: 'petals',
    over: [0x8a621c, 0xc4943a, 0xeccb70, 0xfff4c4],
    course: 16,
    ledge: 'cornice',
    under: 'vines',
    lit: 1,
  },
  causeway: {
    stone: T.slate,
    cap: T.slate,
    deep: 0x101319,
    cover: 'moss',
    over: [0x26302a, 0x40503e, 0x64765a, 0x94a482],
    course: 8,
    ledge: 'timber',
    under: 'drips',
  },
  minos: {
    stone: T.rust,
    cap: T.basalt,
    deep: 0x130a0b,
    cover: 'ash',
    over: [0x38343a, 0x575256, 0x827c7a, 0xc4b4a4],
    course: 16,
    ledge: 'iron',
    under: 'chains',
  },
  belfry: {
    stone: T.limestone,
    cap: T.limestone,
    deep: 0x241e22,
    cover: 'moss',
    over: [0x3c3a24, 0x625c34, 0x918650, 0xc8b878],
    course: 8,
    ledge: 'cornice',
    under: 'vines',
    lit: 1,
  },
  march: {
    stone: T.basalt,
    cap: T.ash,
    deep: 0x0e0b0f,
    cover: 'ash',
    over: [0x38343a, 0x575256, 0x827c7a, 0xc4b4a4],
    course: 16,
    ledge: 'iron',
    under: 'roots',
  },
  foundry: {
    stone: T.iron,
    cap: T.basalt,
    deep: 0x0c090c,
    cover: 'dust',
    over: [0x2c1814, 0x4c2a1e, 0x74432c, 0xb47a4c],
    course: 8,
    ledge: 'iron',
    under: 'chains',
  },
  terraces: {
    stone: T.limestone,
    cap: T.marble,
    deep: 0x2a2526,
    cover: 'grass',
    over: [0x5c4a22, 0x8c7434, 0xc4a450, 0xf0d888],
    course: 8,
    ledge: 'cornice',
    under: 'vines',
    lit: 1,
  },
  cloister: {
    stone: T.marble,
    cap: T.limestone,
    deep: 0x262430,
    cover: 'moss',
    over: [0x34402c, 0x566238, 0x828654, 0xbcbc7c],
    course: 16,
    ledge: 'cornice',
    under: 'vines',
    lit: 1,
  },
} satisfies Record<string, Ground>;
export type GroundId = keyof typeof GROUNDS;

/** One stone, waiting to be cut. */
export interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
  draw(s: Slab): void;
}

/** Cuts a rough stone with its own chipped corners. */
function hew(
  s: Slab,
  x: number,
  y: number,
  w: number,
  h: number,
  t: Tones,
  seed: number,
  lift: number,
): void {
  const c = (n: number): number => (dice(seed, n) < 0.45 ? 0.5 : 1 + dice(seed, n + 4) * 1.6);
  const [a, b, d, e] = [c(0), c(1), c(2), c(3)];
  const g = 0.5;
  const pts = [
    x + a,
    y,
    x + w - g - b,
    y,
    x + w - g,
    y + b,
    x + w - g,
    y + h - g - d,
    x + w - g - d,
    y + h - g,
    x + e,
    y + h - g,
    x,
    y + h - g - e,
    x,
    y + a,
  ];
  s.carve(pts, t, { rim: 0.8, lift, cast: false });
  if (lift < -1) return;
  // A few have been struck, or carry a mark.
  const q = dice(seed, 9);
  if (q < 0.16)
    s.score([x + w * 0.3, y, x + w * 0.42, y + h * 0.45, x + w * 0.34, y + h - 1], t[1]);
  else if (q < 0.3) {
    const [px, py] = [x + 2 + dice(seed, 10) * (w - 6), y + 2 + dice(seed, 11) * (h - 4)];
    s.score([px, py, px + 2, py], t[1]);
    s.score([px + 0.5, py + 0.5, px + 2.5, py + 0.5], t[4]);
  } else if (q < 0.36 && w > 9 && h > 7) {
    s.score([x + w / 2 - 1.5, y + h * 0.3, x + w / 2 + 1.5, y + h * 0.3], t[1]);
    s.score([x + w / 2, y + h * 0.3, x + w / 2, y + h * 0.72], t[1]);
  }
}

/** Splits a length into stones. */
function split(x0: number, x1: number, least: number, most: number, seed: number): number[] {
  const out = [x0];
  let x = x0;
  for (let i = 0; x1 - x > most + least; i++) {
    x += Math.round(least + dice(seed, i) * (most - least));
    out.push(x);
  }
  if (x1 - x > most) out.push(Math.round((x + x1) / 2));
  out.push(x1);
  return out;
}

/** Works out every stone of a map. Nothing is drawn yet. */
export function layBlocks(map: TileMap, ground: Ground, seed: number): Block[] {
  const out: Block[] = [];
  const open = (tx: number, ty: number): boolean => {
    if (map.closed && (ty < 0 || ty >= map.h)) return false;
    return !map.solid(tx, ty);
  };
  /** How far a point is from the nearest air, in units, up to two tiles and a half. */
  const depth = (x: number, y: number): number => {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    let best = 1e9;
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        if (!open(tx + dx, ty + dy)) continue;
        const gx = dx > 0 ? (tx + dx) * TILE - x : dx < 0 ? x - (tx + dx + 1) * TILE : 0;
        const gy = dy > 0 ? (ty + dy) * TILE - y : dy < 0 ? y - (ty + dy + 1) * TILE : 0;
        best = Math.min(best, Math.hypot(gx, gy));
      }
    return best;
  };
  const { course, stone, cap, deep, lit = 0 } = ground;
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      if (!map.solid(tx, ty) || (tx > 0 && map.solid(tx - 1, ty))) continue;
      let end = tx;
      while (end < map.w && map.solid(end, ty)) end++;
      const x0 = tx * TILE;
      const x1 = end * TILE;
      const y0 = ty * TILE;
      out.push({
        x: x0,
        y: y0,
        w: x1 - x0,
        h: TILE,
        draw: (s) => s.fill([x0, y0, x1, y0, x1, y0 + TILE, x0, y0 + TILE], deep),
      });
      for (let y = y0; y < y0 + TILE; y += course) {
        const row = Math.round(y / course);
        const cuts = split(x0, x1, course * 1.1, course * 2.7, seed + row * 131 + tx);
        for (let i = 0; i + 1 < cuts.length; i++) {
          const [a, b] = [cuts[i], cuts[i + 1]];
          const d = depth((a + b) / 2, y + course / 2);
          const id = seed * 7 + row * 977 + a * 13;
          // Past this it is only a hint of a stone here and there.
          if (d > 30 || (d > 19 && dice(id, 20) < 0.55)) continue;
          const lift =
            d < 9 ? (dice(id, 21) < 0.3 ? -1 : 0) : d < 18 ? -1 - (dice(id, 21) < 0.4 ? 1 : 0) : -2;
          out.push({
            x: a,
            y,
            w: b - a,
            h: course,
            draw: (s) => hew(s, a, y, b - a, course, stone, id, lift - 1 + lit),
          });
        }
      }
    }
    // Paving, where people walk.
    for (let tx = 0; tx < map.w; tx++) {
      const top = (x: number): boolean => map.solid(x, ty) && open(x, ty - 1) && ty > 0;
      if (!top(tx) || (tx > 0 && top(tx - 1))) continue;
      let end = tx;
      while (end < map.w && top(end)) end++;
      const [x0, x1, y] = [tx * TILE, end * TILE, ty * TILE];
      const cuts = split(x0, x1, 13, 30, seed + ty * 31 + tx * 7);
      for (let i = 0; i + 1 < cuts.length; i++) {
        const [a, b] = [cuts[i], cuts[i + 1]];
        const id = seed + a * 17 + y;
        out.push({
          x: a,
          y: y - 6,
          w: b - a,
          h: 20,
          draw(s) {
            const h = 5 + Math.round(dice(id, 1) * 2);
            // Shadow under the lip, then the slab itself.
            s.fill([a, y + h, b, y + h, b, y + h + 1.5, a, y + h + 1.5], mix(deep, 0x000000, 0.35));
            hew(s, a, y, b - a, h, cap, id, 0);
            s.line([a + 0.5, y, b - 1, y], cap[5]);
            s.line([a + 0.5, y + 0.5, b - 1, y + 0.5], cap[4]);
          },
        });
      }
      out.push({
        x: x0 - 4,
        y: y - 8,
        w: x1 - x0 + 8,
        h: 22,
        draw: (s) => cover(s, ground, x0, x1, y, seed),
      });
    }
    // Undersides.
    for (let tx = 0; tx < map.w; tx++) {
      if (!map.solid(tx, ty) || !open(tx, ty + 1) || ty + 1 >= map.h) continue;
      const x = tx * TILE;
      const y = (ty + 1) * TILE;
      const id = seed + tx * 41 + ty * 7;
      const edge = !map.solid(tx - 1, ty) || !map.solid(tx + 1, ty);
      out.push({
        x: x - 12,
        y: y - 8,
        w: TILE + 24,
        h: 50,
        draw: (s) => belly(s, ground, map.closed, edge, x, y, id),
      });
    }
  }
  return out;
}

/** What has settled on a length of floor. */
function cover(s: Slab, g: Ground, x0: number, x1: number, y: number, seed: number): void {
  const [dark, mid, light, tip] = g.over;
  const px = 1 / s.k;
  const thick = (x: number): number => drift(x / 23, seed + 5) * 0.6 + drift(x / 7, seed + 6) * 0.4;
  if (g.cover === 'grass' || g.cover === 'moss') {
    const tall = g.cover === 'grass' ? 1 : 0.35;
    for (let x = x0; x < x1; x += px) {
      const q = thick(x);
      if (q < -0.18) continue;
      const i = Math.round(x * 2);
      const long = (q + 0.35) * (1 + dice(i, seed) * 5) * (g.cover === 'grass' ? 1.5 : 1.8);
      // It creeps over the edge of the slab, and stands a little above it.
      s.line([x, y, x, y + long], dice(i, 3) < 0.4 ? dark : mid);
      if (long > 2) s.line([x, y, x, y + long * 0.45], light);
      s.dots([x, y], tip);
      if (q > 0.05 && dice(i, 4) < 0.5 * tall + 0.12) {
        const up = 1 + dice(i, 7) * 6 * tall * (q + 0.5);
        const lean = (dice(i, 8) - 0.35) * up * 0.7;
        s.line(
          [x, y - 0.5, x + lean * 0.4, y - up * 0.6, x + lean, y - up],
          dice(i, 9) < 0.5 ? mid : light,
        );
        s.dots([x + lean, y - up], tip);
      }
    }
    return;
  }
  // Drifts of ash, dust, snow or petals: low heaps with a lit crest.
  const deepness = g.cover === 'snow' || g.cover === 'ash' ? 2.6 : 1.2;
  for (let x = x0; x < x1; x += px) {
    const q = thick(x);
    if (q < 0) continue;
    const h = Math.ceil(q * deepness * 2) / 2;
    const fall = q * deepness * (0.7 + dice(Math.round(x), seed) * 1.6);
    s.line([x, y - h, x, y + fall], mid);
    if (fall > 1) s.dots([x, y + fall], dark);
    s.dots([x, y - h], tip);
    if (h > 0.5) s.dots([x, y - h + 0.5], light);
  }
  if (g.cover === 'petals')
    for (let i = 0; i < (x1 - x0) / 9; i++) {
      const x = x0 + dice(seed, i + 60) * (x1 - x0);
      s.dots([x, y - 0.5, x + 0.5, y - 0.5], dice(i, seed) < 0.5 ? tip : light);
    }
  else
    for (let i = 0; i < (x1 - x0) / 16; i++) {
      // Pebbles.
      const x = x0 + 2 + dice(seed, i + 80) * (x1 - x0 - 5);
      s.line([x, y - 0.5, x + 1, y - 0.5], g.cap[2]);
      s.dots([x + 0.5, y - 1], g.cap[4]);
    }
}

/** Bedrock that hangs under an island, or what grows from a ceiling. */
function belly(
  s: Slab,
  g: Ground,
  closed: boolean,
  edge: boolean,
  x: number,
  y: number,
  id: number,
): void {
  const t = g.stone;
  if (!closed) {
    for (let i = 0; i < 3; i++) {
      const cx = x + 3 + i * 5 + dice(id, i) * 3;
      const w = 5 + dice(id, i + 3) * 5;
      const l = (edge ? 5 : 9) + dice(id, i + 6) ** 2 * (edge ? 12 : 26);
      const lean = (dice(id, i + 9) - 0.5) * 6;
      s.carve(
        [
          cx - w,
          y - 4,
          cx + w,
          y - 4,
          cx + w * 0.7,
          y + l * 0.35,
          cx + w * 0.25 + lean * 0.5,
          y + l * 0.7,
          cx + lean,
          y + l,
          cx - w * 0.35 + lean * 0.4,
          y + l * 0.6,
          cx - w * 0.75,
          y + l * 0.3,
        ],
        t,
        { as: 'ridge', lift: -2, top: 3, cast: false },
      );
    }
  } else {
    s.line([x, y - 0.5, x + TILE, y - 0.5], t[1]);
    if (dice(id, 12) < 0.16)
      s.carve(
        [x + 3, y - 1, x + 13, y - 1, x + 9, y + 5, x + 8, y + 9 + dice(id, 13) * 9, x + 6, y + 5],
        t,
        { as: 'ridge', lift: -1, cast: false },
      );
  }
  if (dice(id, 14) > (closed ? 0.22 : 0.3)) return;
  const hx = x + 4 + dice(id, 15) * 8;
  const long = 8 + dice(id, 16) * (closed ? 20 : 30);
  if (g.under === 'chains') {
    for (let j = 0; j < long; j += 3) {
      s.line([hx, y + j, hx, y + j + 1], T.iron[4]);
      s.line([hx - 0.5, y + j + 1.5, hx - 0.5, y + j + 2.5], T.iron[3]);
      s.line([hx + 0.5, y + j + 1.5, hx + 0.5, y + j + 2.5], T.iron[1]);
    }
    if (dice(id, 17) < 0.5) {
      s.line(
        [hx, y + long, hx, y + long + 2, hx + 1.5, y + long + 3, hx + 2.5, y + long + 1.5],
        T.iron[4],
      );
    }
  } else if (g.under === 'vines' || g.under === 'roots') {
    const [c0, c1] = g.under === 'vines' ? [T.moss[2], T.moss[4]] : [T.wood[1], T.wood[3]];
    for (let k = 0; k < 3; k++) {
      const l = long * (1 - k * 0.28);
      const vx = hx + (k - 1) * 3;
      for (let j = 0; j < l; j += 0.5) {
        const sx = vx + Math.sin(j * 0.22 + k * 2 + id) * 1.4;
        s.dots([sx, y + j], k === 1 ? c1 : c0);
        if (g.under === 'vines' && Math.round(j * 2) % 5 === 0)
          s.line(
            [sx, y + j, sx + (Math.round(j) % 2 ? 1.5 : -1.5), y + j + 0.8],
            j > l * 0.7 ? T.moss[5] : T.moss[3],
          );
      }
    }
  } else {
    // Wet stone, with a shine where it runs.
    s.line([hx, y - 6, hx, y + 1], mix(t[4], 0xb8d0c8, 0.4));
    s.line([hx + 3, y - 3, hx + 3, y + 0.5], t[4]);
  }
}

/** Thin platforms: whatever they are made of, their top is the brightest line around. */
export function ledge(s: Slab, g: Ground, x: number, y: number, w: number, seed: number): void {
  if (g.ledge === 'iron') {
    const t = T.iron;
    for (const cx of [x + 5, x + w - 5])
      for (let j = 0; j < 26; j += 3) {
        const c = j > 16 ? 1 : 0;
        s.line([cx, y - 3 - j, cx, y - 2 - j], t[4 - c]);
        s.line([cx - 0.5, y - 4.5 - j, cx - 0.5, y - 3.5 - j], t[3 - c]);
      }
    s.carve([x, y, x + w, y, x + w - 1, y + 4, x + 1, y + 4], T.rust, { rim: 0.8, cast: false });
    for (let i = 3; i < w - 2; i += 8) {
      s.dots([x + i, y + 2], T.rust[5]);
      s.dots([x + i + 0.5, y + 2.5], T.rust[0]);
    }
    for (let i = 10; i < w - 6; i += 16) {
      // Ribs below, some of them gone.
      if (dice(seed, i) < 0.25) continue;
      s.carve([x + i, y + 4, x + i + 5, y + 4, x + i + 3.5, y + 7.5, x + i + 1.5, y + 7.5], t, {
        as: 'ridge',
      });
    }
    s.line([x, y, x + w - 0.5, y], 0xecc49c);
    s.line([x, y + 0.5, x + w - 0.5, y + 0.5], T.rust[4]);
    return;
  }
  if (g.ledge === 'timber') {
    const t = T.wood;
    for (const cx of [x + 7, x + w - 9]) {
      s.carve(
        [
          cx,
          y + 4,
          cx + 3,
          y + 4,
          cx + 3,
          y + 13 + dice(seed, cx) * 6,
          cx + 0.5,
          y + 16 + dice(seed, cx) * 5,
        ],
        t,
        { rim: 0.6, lift: -1, cast: false },
      );
      s.line([cx - 5, y + 5, cx, y + 11], t[2]);
      s.line([cx + 8, y + 5, cx + 3, y + 11], t[1]);
    }
    s.carve([x - 1, y + 3, x + w + 1, y + 3, x + w, y + 6, x, y + 6], t, { rim: 0.6, lift: -1 });
    const cuts = split(x, x + w, 7, 12, seed);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [a, b] = [cuts[i], cuts[i + 1]];
      s.carve(
        [a, y, b - 0.5, y, b - 0.5, y + 3.5 + dice(seed, i + 9), a + 0.5, y + 4 + dice(seed, i)],
        t,
        { rim: 0.6, cast: false },
      );
      s.dots([a + 1.5, y + 1.5], t[0]);
    }
    s.line([x, y, x + w - 0.5, y], 0xe4c898);
    s.line([x, y + 0.5, x + w - 0.5, y + 0.5], t[4]);
    return;
  }
  const t = g.ledge === 'cornice' ? T.marble : g.cap;
  // Rough stones under a plain or moulded lip, deepest where the slab was thickest.
  const cuts = split(x + 1, x + w - 1, 6, 15, seed);
  const n = cuts.length - 1;
  for (let i = 0; i < n; i++) {
    const [a, b] = [cuts[i], cuts[i + 1]];
    const thick = Math.sin(((i + 0.5) / n) * Math.PI) ** 0.6;
    const l = 4 + thick * (2.5 + dice(seed, i) * 4.5);
    hew(s, a, y + 3, b - a, l, t, seed + i * 5, -1);
    if (dice(seed, i + 30) < 0.4)
      hew(
        s,
        a + 1.5,
        y + 2.5 + l,
        (b - a) * 0.6,
        2.5 + dice(seed, i + 40) * 2,
        t,
        seed + i * 9,
        -2,
      );
  }
  s.carve([x, y, x + w, y, x + w, y + 2.5, x + w - 1.5, y + 4, x + 1.5, y + 4, x, y + 2.5], t, {
    rim: 0.8,
  });
  if (g.ledge === 'cornice') {
    for (let i = 2; i < w - 2; i += 4)
      s.dots([x + i, y + 3, x + i + 0.5, y + 3], T.gilt[dice(seed, i) < 0.7 ? 3 : 1]);
    limb(s, x + w * 0.5, y + 4, x + w * 0.5, y + 8, 3, 1, T.gilt);
  }
  s.line([x, y, x + w - 0.5, y], 0xfff4d4);
  s.line([x, y + 0.5, x + w - 0.5, y + 0.5], t[4]);
}

export const isSolid = (map: TileMap, tx: number, ty: number): boolean =>
  map.get(tx, ty) === TileKind.Solid;
