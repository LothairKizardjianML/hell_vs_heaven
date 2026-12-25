import type { Tones } from '../art/carve';
import { fbm, noise } from '../art/noise';
import { dice, drift } from '../art/paint';
import { css, makeCanvas, mix } from '../art/pixels';
import { T } from '../art/tones';
import { T as Kind, TILE, type TileMap } from '../sim/tilemap';
import type { Ground } from './grounds';
import { lay, sheetOf, type G } from './rock';

/** Pixels to a unit of ground. */
export const FINE = 3;

/** Something to paint, and the box it stays in. */
export interface Piece {
  x: number;
  y: number;
  w: number;
  h: number;
  draw(g: G): void;
}

type Side = 'top' | 'side' | 'under';
interface Spot {
  x: number;
  y: number;
  nx: number;
  ny: number;
  side: Side;
}

const solidIn =
  (map: TileMap) =>
  (tx: number, ty: number): boolean =>
    tx < 0 || ty < 0 || tx >= map.w || ty >= map.h ? map.closed : map.solid(tx, ty);

/** The edges of all that is solid, as loops of points four units apart. */
function loops(map: TileMap): Spot[][] {
  const solid = solidIn(map);
  const m = map.closed ? 1 : 0;
  const next = new Map<string, [number, number, Side][]>();
  const add = (ax: number, ay: number, bx: number, by: number, side: Side): void => {
    const key = `${ax},${ay}`;
    const list = next.get(key);
    if (list) list.push([bx, by, side]);
    else next.set(key, [[bx, by, side]]);
  };
  const inside = (x: number, y: number): boolean =>
    x >= -m && y >= -m && x < map.w + m && y < map.h + m && solid(x, y);
  for (let y = -m; y < map.h + m; y++)
    for (let x = -m; x < map.w + m; x++) {
      if (!inside(x, y)) continue;
      if (!inside(x, y - 1)) add(x, y, x + 1, y, 'top');
      if (!inside(x + 1, y)) add(x + 1, y, x + 1, y + 1, 'side');
      if (!inside(x, y + 1)) add(x + 1, y + 1, x, y + 1, 'under');
      if (!inside(x - 1, y)) add(x, y + 1, x, y, 'side');
    }
  const out: Spot[][] = [];
  for (;;) {
    const first = next.keys().next();
    if (first.done) return out;
    const loop: Spot[] = [];
    let at = first.value;
    for (let list = next.get(at); list; list = next.get(at)) {
      const [bx, by, side] = list.pop()!;
      if (list.length === 0) next.delete(at);
      const [ax, ay] = at.split(',').map(Number);
      const [dx, dy] = [bx - ax, by - ay];
      for (let i = 0; i < 4; i++)
        loop.push({
          x: (ax + (dx * i) / 4) * TILE,
          y: (ay + (dy * i) / 4) * TILE,
          nx: dy,
          ny: -dx,
          side,
        });
      at = `${bx},${by}`;
    }
    out.push(loop);
  }
}

/** The outline of the rock: level where feet go, worn at the sides, torn off below. */
function rockPath(map: TileMap, seed: number): Path2D {
  const p = new Path2D();
  for (const loop of loops(map)) {
    const n = loop.length;
    const firm = loop.map(
      (s, i) =>
        s.side === 'top' ||
        loop[(i + 1) % n].side === 'top' ||
        loop[(i + n - 1) % n].side === 'top',
    );
    let pts = loop.map((s): [number, number] => {
      if (s.side === 'top') return [s.x, s.y];
      const rough = noise(s.x / 7, s.y / 7, 512, seed) - 0.5;
      const out =
        s.side === 'side'
          ? rough * 1.8
          : map.closed
            ? 0.6 + rough * 3 + 2.4 * noise(s.x / 19, s.y / 19, 512, seed + 5) ** 2
            : 1 + 15 * noise(s.x / 26, s.y / 26, 512, seed + 5) ** 2.2 + rough * 3;
      return [s.x + s.nx * out, s.y + s.ny * out];
    });
    // What hangs free is one mass and shows no steps.
    if (!map.closed)
      for (let k = 0; k < 5; k++)
        pts = pts.map((q, i) => {
          if (firm[i]) return q;
          const [a, b] = [pts[(i + n - 1) % n], pts[(i + 1) % n]];
          return [(a[0] + q[0] * 2 + b[0]) / 4, (a[1] + q[1] * 2 + b[1]) / 4];
        });
    pts.forEach(([x, y], i) => {
      const jag = firm[i] ? 0 : 1.5;
      const at = [
        x + (dice(seed + i, 11) - 0.5) * jag,
        y + (dice(seed + i, 12) - 0.5) * jag * (map.closed ? 1 : 1.6),
      ] as const;
      if (i) p.lineTo(...at);
      else p.moveTo(...at);
    });
    p.closePath();
  }
  return p;
}

/** Units to a pixel of the map of shadows. */
const COARSE = 2;
/** How dark the ground is: it loses the light within an arm's length of the air. */
function gloom(map: TileMap, deep: number, seed: number): HTMLCanvasElement {
  const solid = solidIn(map);
  const per = TILE / COARSE;
  const [w, h] = [map.w * per, map.h * per];
  const far = new Float32Array(w * h).fill(1e6);
  const air = (x: number, y: number): boolean => !solid(Math.floor(x / per), Math.floor(y / per));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (air(x, y)) far[y * w + x] = 0;
  const near = (i: number, j: number, d: number): void => {
    if (far[j] + d < far[i]) far[i] = far[j] + d;
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (x) near(i, i - 1, 1);
      if (y) near(i, i - w, 1);
      if (x && y) near(i, i - w - 1, 1.4);
      if (y && x < w - 1) near(i, i - w + 1, 1.4);
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (x < w - 1) near(i, i + 1, 1);
      if (y < h - 1) near(i, i + w, 1);
      if (x < w - 1 && y < h - 1) near(i, i + w + 1, 1.4);
      if (x && y < h - 1) near(i, i + w - 1, 1.4);
    }
  const c = makeCanvas(w, h);
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h);
  for (let x = 0; x < w; x++) {
    let below = 0;
    for (let y = 0; y < h; y++) {
      const i = y * w + x;
      below = far[i] === 0 ? 0 : below + COARSE;
      const wander = (noise(x / 9, y / 9, 512, seed) - 0.5) * 12;
      const a = Math.min(1, Math.max(0, (far[i] * COARSE + wander - 5) / 30)) ** 0.8;
      const b = Math.min(1, Math.max(0, (below - 8) / (map.closed ? 60 : 54))) ** 0.7;
      const dark =
        far[i] === 0 ? (map.closed ? 0 : b) : Math.max(a * 0.94, b * (map.closed ? 0.5 : 0.8));
      img.data[i * 4] = (deep >> 16) & 255;
      img.data[i * 4 + 1] = (deep >> 8) & 255;
      img.data[i * 4 + 2] = deep & 255;
      img.data[i * 4 + 3] = Math.round(dark * 255);
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

interface Stone {
  x: number;
  y: number;
  w: number;
  h: number;
  seed: number;
  /** Tones lighter or darker than its neighbours. */
  lift: number;
  /** How far its corners are knocked off. */
  worn?: number;
}

/** One hewn stone with worn corners, lit from above. */
export function hew(g: G, t: Tones, s: Stone, long = 1): void {
  const { x, y, w, h, seed, lift, worn = 1 } = s;
  const r = (n: number): number => dice(seed, n);
  const c = [0, 1, 2, 3].map((n) => (0.3 + r(n) ** 3 * 2.4) * worn);
  const e = (n: number): number => (r(n + 20) - 0.5) * 0.7 * worn;
  const p = new Path2D();
  p.moveTo(x + c[0], y);
  p.lineTo(x + w * 0.5, y + Math.max(0, e(1)));
  p.lineTo(x + w - c[1], y);
  p.lineTo(x + w, y + c[1] * 0.8);
  p.lineTo(x + w + e(2), y + h * 0.55);
  p.lineTo(x + w, y + h - c[2] * 0.7);
  p.lineTo(x + w - c[2], y + h);
  p.lineTo(x + w * 0.45, y + h + e(3));
  p.lineTo(x + c[3], y + h);
  p.lineTo(x, y + h - c[3] * 0.8);
  p.lineTo(x + e(4), y + h * 0.4);
  p.lineTo(x, y + c[0] * 0.7);
  p.closePath();
  g.fillStyle = lay(g, sheetOf(t, 1.1, 4.2), r(8) * 300, r(9) * 300, 150, long);
  g.fill(p);
  g.save();
  g.clip(p);
  g.globalAlpha = Math.min(0.6, Math.abs(lift) * 0.16);
  g.fillStyle = css(lift > 0 ? t[4] : t[0]);
  g.fillRect(x - 1, y - 1, w + 2, h + 2);
  const fall = g.createLinearGradient(0, y, 0, y + h);
  fall.addColorStop(0, css(t[0], 0));
  fall.addColorStop(0.45, css(t[0], 0.19));
  fall.addColorStop(1, css(t[0], 0.82));
  g.globalAlpha = 1;
  g.fillStyle = fall;
  g.fillRect(x - 1, y - 1, w + 2, h + 2);
  // The upper edge catches the sky, wide and soft, then thin and bright.
  g.lineJoin = 'round';
  for (const [d, a, q] of [
    [1.6, 0.16, 4],
    [0.7, 0.3, 5],
  ]) {
    g.globalAlpha = a;
    g.strokeStyle = css(t[q]);
    g.lineWidth = d;
    g.beginPath();
    g.moveTo(x, y + h * 0.6);
    g.lineTo(x + 0.1, y + c[0] * 0.7);
    g.lineTo(x + c[0], y + 0.1);
    g.lineTo(x + w * 0.5, y + Math.max(0, e(1)) + 0.1);
    g.lineTo(x + w - c[1], y + 0.1);
    g.stroke();
  }
  if (r(10) < 0.3 * worn) {
    const cx = x + w * (0.25 + r(11) * 0.5);
    const crack = new Path2D();
    crack.moveTo(cx, y);
    crack.lineTo(cx + (r(12) - 0.5) * 4, y + h * 0.35);
    crack.lineTo(cx + (r(13) - 0.5) * 5, y + h * 0.7);
    crack.lineTo(cx + (r(14) - 0.5) * 8, y + h);
    g.globalAlpha = 0.85;
    g.lineWidth = 0.35;
    g.strokeStyle = css(t[0]);
    g.stroke(crack);
    g.translate(0.35, 0.2);
    g.globalAlpha = 0.3;
    g.lineWidth = 0.25;
    g.strokeStyle = css(t[4]);
    g.stroke(crack);
  }
  g.restore();
  g.globalAlpha = 0.9;
  g.lineWidth = 0.4;
  g.strokeStyle = css(t[0]);
  g.stroke(p);
  g.globalAlpha = 1;
}

/** Runs of tiles that satisfy a test, row by row. */
function* runs(
  map: TileMap,
  is: (tx: number, ty: number) => boolean,
): Generator<[number, number, number]> {
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      if (!is(tx, ty)) continue;
      let n = 1;
      while (tx + n < map.w && is(tx + n, ty)) n++;
      yield [tx, ty, n];
      tx += n;
    }
}

/** Old masonry: paving where feet go, and courses under it that crumble into the rock. */
function masonry(map: TileMap, ground: Ground, seed: number): Piece[] {
  const out: Piece[] = [];
  const solid = solidIn(map);
  const within = (x: number, y: number, w: number, h: number): boolean =>
    [x + 0.5, x + w / 2, x + w - 0.5].every((px) =>
      [y + 0.5, y + h - 0.5].every((py) => solid(Math.floor(px / TILE), Math.floor(py / TILE))),
    );
  const open = (tx: number, ty: number): boolean => map.solid(tx, ty) && !map.solid(tx, ty - 1);
  for (const [tx, ty, n] of runs(map, open)) {
    const [x0, x1, top] = [tx * TILE, (tx + n) * TILE, ty * TILE];
    let y = top;
    [5.6, 8.4, 9, 9.4, 8].forEach((h, row) => {
      let x = x0;
      for (let i = 0; x < x1 - 0.1; i++) {
        const s = seed + tx * 71 + ty * 131 + row * 17 + i * 7;
        const usual = row ? 11 + dice(s, 1) * 13 : 13 + dice(s, 1) * 17;
        const w = x1 - x - usual < 6 ? x1 - x : usual;
        const whole = noise(x / 34, y / 22, 512, seed + 3) - row * 0.11;
        if (row === 0 || (whole > 0.22 && within(x, y, w, h))) {
          const stone: Stone = {
            x: x + 0.2,
            y: row ? y : top,
            w: w - 0.4,
            h: h - 0.3 + (row === 0 && dice(s, 2) < 0.3 ? 1.2 : 0),
            seed: s,
            lift: (dice(s, 3) - 0.6) * 3 - row * 0.3 + (ground.lit ?? 0) * 0.6,
          };
          const t = row === 0 ? ground.cap : ground.stone;
          out.push({ x: x - 1, y: y - 1, w: w + 2, h: h + 3, draw: (g) => hew(g, t, stone) });
        }
        x += w;
      }
      y += h;
    });
  }
  return out;
}

/** What has settled or grown over the edge of a floor. */
function cover(
  g: G,
  ground: Ground,
  x0: number,
  y: number,
  w: number,
  seed: number,
  thin = 1,
): void {
  const { over, cover: kind } = ground;
  const grows = kind === 'grass' || kind === 'moss' || kind === 'petals';
  const thick = (x: number): number =>
    Math.max(0, fbm(x / 30, y / 30, 512, seed + 9, 3) - 0.42) *
    3 *
    Math.min(1, (x - x0) / 3 + 0.3, (x0 + w - x) / 3 + 0.3);
  // A skin that hangs over the edge.
  g.beginPath();
  g.moveTo(x0, y - 0.3);
  for (let x = x0; x <= x0 + w; x += 1.5) g.lineTo(x, y - 0.25 - Math.min(1, thick(x)) * 0.9);
  for (let x = x0 + w; x >= x0; x -= 0.9) {
    const k = Math.min(1, thick(x));
    g.lineTo(x, y + 0.2 + k * (1.1 + 3.6 * thin * noise(x / 2.2, y, 512, seed + 4) ** 2));
  }
  g.closePath();
  const wash = g.createLinearGradient(0, y - 1, 0, y + 4);
  wash.addColorStop(0, css(over[2]));
  wash.addColorStop(0.35, css(over[1]));
  wash.addColorStop(1, css(over[0]));
  g.fillStyle = wash;
  g.globalAlpha = 0.95;
  g.fill();
  g.globalAlpha = 1;
  g.lineCap = 'round';
  const blades = grows ? 2.6 : 0.5;
  for (let i = 0; i < w * blades; i++) {
    const x = x0 + dice(seed + i, 31) * w;
    const k = thick(x);
    if (k < 0.12) continue;
    const q = dice(seed + i, 32);
    const long = grows
      ? (kind === 'grass' ? 2 + q * 5.4 : 1 + q * 2.6) * Math.min(1.2, 0.35 + k)
      : 0.3;
    const lean = drift(x / 14, seed) * 1.4 + (dice(seed + i, 33) - 0.5) * 2;
    g.strokeStyle = css(mix(over[0], over[3], 0.1 + 0.8 * dice(seed + i, 34) ** 1.5));
    g.globalAlpha = 0.85;
    g.lineWidth = grows ? 0.3 : 0.5;
    g.beginPath();
    g.moveTo(x, y + 0.6);
    g.quadraticCurveTo(x + lean * 0.2, y - long * 0.6, x + lean, y - long);
    g.stroke();
  }
  g.globalAlpha = 1;
}

/** Roots, vines and chains below an edge. */
function hanging(g: G, ground: Ground, x: number, y: number, long: number, seed: number): void {
  const { under, over, deep } = ground;
  const end = x + (dice(seed, 1) - 0.5) * long * 0.4;
  const at = (v: number): [number, number] => [
    x + (end - x) * v + Math.sin(v * 5 + seed) * long * 0.05,
    y + long * v,
  ];
  if (under === 'chains') {
    for (let d = 0, i = 0; d < long; d += 1.7, i++) {
      const [px, py] = at((d / long) * 0.999);
      g.strokeStyle = css(mix(T.iron[i % 2 ? 2 : 3], deep, d / long / 2));
      g.lineWidth = 0.45;
      g.beginPath();
      g.ellipse(x + (px - x) * 0.2, py, i % 2 ? 0.25 : 0.7, 1.05, 0, 0, Math.PI * 2);
      g.stroke();
    }
    return;
  }
  g.lineCap = 'round';
  g.strokeStyle = css(mix(deep, over[0], under === 'vines' ? 0.8 : 0.4));
  for (let i = 0; i < 12; i++) {
    g.lineWidth = 0.75 * (1 - i / 13);
    g.beginPath();
    g.moveTo(...at(i / 12));
    g.lineTo(...at((i + 1) / 12));
    g.stroke();
  }
  if (under !== 'vines') return;
  for (let i = 0; i < long; i++) {
    const [px, py] = at(i / long);
    const s = i % 2 ? 1 : -1;
    g.fillStyle = css(mix(over[0], over[2], dice(seed + i, 5) * 0.8));
    g.beginPath();
    g.ellipse(px + s * 0.8, py, 1, 0.45, s * 0.7, 0, Math.PI * 2);
    g.fill();
  }
}

/** A thin platform: a slab torn from some floor, planks, or a grating. */
function shelf(g: G, ground: Ground, x0: number, y: number, w: number, seed: number): void {
  const kind = ground.ledge;
  const timber = kind === 'timber';
  if (timber) {
    const beam = T.wood;
    for (const u of [0.12, 0.88]) {
      const bx = x0 + w * u - 1.4;
      hew(
        g,
        beam,
        { x: bx, y: y + 2, w: 2.8, h: 9, seed: seed + u * 100, lift: -2, worn: 0.6 },
        0.3,
      );
    }
    hew(
      g,
      beam,
      { x: x0 + 1, y: y + 2.4, w: w - 2, h: 2.6, seed: seed + 3, lift: -2.4, worn: 0.6 },
      5,
    );
    for (let x = x0, i = 0; x < x0 + w - 0.1; i++) {
      const usual = 13 + dice(seed, i) * 12;
      const l = x0 + w - x - usual < 6 ? x0 + w - x : usual;
      hew(
        g,
        beam,
        {
          x: x + 0.15,
          y,
          w: l - 0.3,
          h: 2.7 + dice(seed, i + 9) * 0.7,
          seed: seed + i * 5,
          lift: dice(seed, i + 40) * 2 - 1,
          worn: 0.5,
        },
        5,
      );
      x += l;
    }
    return;
  }
  const t = kind === 'iron' ? T.basalt : ground.cap;
  // What broke off below still clings to it.
  for (let x = x0 + 5, i = 0; x < x0 + w - 8; i++) {
    const l = 6 + dice(seed, i + 60) * 9;
    const mid = 1 - Math.abs((x + l / 2 - x0) / w - 0.5) * 1.5;
    if (dice(seed, i + 70) < 0.5 + mid * 0.4)
      hew(g, ground.stone, {
        x,
        y: y + 4.6,
        w: Math.min(l, x0 + w - 3 - x),
        h: 2.6 + mid * 5 * dice(seed, i + 80),
        seed: seed + i * 9,
        lift: -2.4,
        worn: 1.5,
      });
    x += l + 0.4;
  }
  for (let x = x0, i = 0; x < x0 + w - 0.1; i++) {
    const usual = 12 + dice(seed, i) * 14;
    const l = x0 + w - x - usual < 7 ? x0 + w - x : usual;
    hew(g, t, {
      x: x + 0.15,
      y,
      w: l - 0.3,
      h: 4.8 + dice(seed, i + 9) * 0.9,
      seed: seed + i * 5,
      lift: dice(seed, i + 40) * 2 - 0.8,
      worn: 0.9,
    });
    x += l;
  }
}

export interface Bed {
  /** Draws all that lies in a strip of the map. */
  strip(g: G, x: number, w: number): void;
}

/** Works out the ground of a map. Nothing is painted before `strip` asks for it. */
export function layGround(map: TileMap, ground: Ground, haze: number, seed: number): Bed {
  const rock = rockPath(map, seed);
  const dark = gloom(map, ground.deep, seed + 2);
  const stones = masonry(map, ground, seed);
  const late: Piece[] = [];
  const floor = (tx: number, ty: number): boolean => map.solid(tx, ty) && !map.solid(tx, ty - 1);
  const tops: number[] = [];
  for (const [tx, ty, n] of runs(map, floor)) {
    const [x, y, w] = [tx * TILE, ty * TILE, n * TILE];
    if (ty > 0) tops.push(y);
    late.push({
      x,
      y: y - 9,
      w,
      h: 18,
      draw: (g) => cover(g, ground, x, y, w, seed + tx * 3 + ty),
    });
  }
  for (const [tx, ty, n] of runs(map, (a, b) => map.get(a, b) === Kind.Platform)) {
    const [x, y, w] = [tx * TILE, ty * TILE, n * TILE];
    late.push({
      x: x - 2,
      y: y - 9,
      w: w + 4,
      h: 40,
      draw: (g) => {
        shelf(g, ground, x, y, w, seed + tx * 5 + ty);
        cover(g, ground, x, y, w, seed + tx * 5 + ty, 0.6);
        for (let i = 0; i < w / 40; i++) {
          const s = seed + tx * 5 + ty * 3 + i;
          if (dice(s, 3) < 0.6 && ground.ledge !== 'timber')
            hanging(g, ground, x + 6 + dice(s, 2) * (w - 12), y + 5, 6 + dice(s, 4) * 12, s);
        }
      },
    });
  }
  const eave = (tx: number, ty: number): boolean =>
    map.solid(tx, ty) && !map.solid(tx, ty + 1) && ty + 1 < map.h;
  for (const [tx, ty, n] of runs(map, eave))
    for (let i = 0; i < n; i++) {
      const s = seed + (tx + i) * 13 + ty * 7;
      if (dice(s, 1) > 0.3) continue;
      const [x, y] = [(tx + i + dice(s, 2)) * TILE, (ty + 1) * TILE];
      const long = 6 + dice(s, 3) ** 2 * 26;
      late.push({ x: x - 8, y, w: 16, h: long, draw: (g) => hanging(g, ground, x, y, long, s) });
    }
  const base = tops.length ? Math.max(...tops) : map.pxH;
  const meets = (p: Piece, x: number, w: number): boolean => p.x < x + w && p.x + p.w > x;
  return {
    strip(g, x, w) {
      g.fillStyle = lay(g, sheetOf(ground.stone, 0.5, 3.4), seed * 37, seed * 53, 190);
      g.fill(rock);
      g.globalCompositeOperation = 'source-atop';
      for (const p of stones) if (meets(p, x, w)) p.draw(g);
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(dark, 0, 0, map.pxW, map.pxH);
      if (!map.closed) {
        // The far end of an island goes down into the mist.
        const mist = g.createLinearGradient(0, base + 24, 0, base + 150);
        mist.addColorStop(0, css(haze, 0));
        mist.addColorStop(1, css(haze, 0.69));
        g.fillStyle = mist;
        g.fillRect(x - 40, base, w + 80, map.pxH);
      }
      g.globalCompositeOperation = 'source-over';
      for (const p of late) if (meets(p, x, w)) p.draw(g);
    },
  };
}
