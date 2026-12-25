import { cells, dither, fbm, noise } from './noise';
import { DENSITY, Pix, dim, makeCanvas, mix, type Ramp } from './pixels';
import { clamp } from '../core/math';
import { Rng } from '../core/rng';
import { T, TILE, type TileMap } from '../sim/tilemap';
import type { StageSpec } from '../content/stages';

export type Theme = StageSpec['theme'];
type Side = 'hell' | 'heaven';

export interface Light {
  x: number;
  y: number;
  r: number;
  color: number;
  /** Draws an animated flame here as well. */
  flame: boolean;
}

export interface Pool {
  x: number;
  y: number;
  w: number;
  side: Side;
}

export interface Terrain {
  img: HTMLCanvasElement;
  lights: Light[];
  pools: Pool[];
  /**
   * Draws what lies between two places, given in units, if it is not there yet. Stops after `ms`
   * milliseconds. Returns whether all of it is there.
   */
  reach(x0: number, x1: number, ms?: number): boolean;
  /** Draws one more strip, next to those that were asked for. Returns false once all is done. */
  more(): boolean;
}

/** Rooms are drawn in strips this many tiles wide, so that entering one does not stop the game. */
const STRIP = 2;

/** Fine pixels to a tile, and to one repeat of the ground. */
const FINE = TILE * DENSITY;
const TEX = 256 * DENSITY;

/** Seamless ground textures, made once. */
const textures: Partial<Record<Side, Uint32Array>> = {};

function texture(side: Side): Uint32Array {
  const known = textures[side];
  if (known) return known;
  const p = new Pix(TEX, TEX);
  const pick = (tones: readonly number[], v: number): number =>
    tones[Math.max(0, Math.min(tones.length - 1, Math.floor(v)))];
  for (let py = 0; py < TEX; py++)
    for (let px = 0; px < TEX; px++) {
      const x = px / DENSITY;
      const y = py / DENSITY;
      const d = dither(px, py) - 0.5;
      let col: number;
      if (side === 'hell') {
        // Split basalt: each stone has facets, chips and hairline cracks. A few seams still glow.
        const c = cells(x / 12.8, y / 12.8, 20, 3);
        const chip = cells(x / 4, y / 4, 64, 41);
        const v =
          c.id * 1.9 +
          (1 - c.near) * 1.7 +
          (chip.id - 0.5) * 1.1 +
          fbm(x / 8, y / 8, 32, 5, 3) * 1.4 +
          d * 0.8 -
          0.5;
        col = pick([0x141014, 0x1e1a1e, 0x2a252a, 0x383236, 0x484042, 0x5c5250], v);
        if (chip.gap < 0.07 && chip.id > 0.45) col = mix(col, 0x0c090c, 0.55);
        const hot = noise(x / 32, y / 32, 8, 23);
        if (c.gap < 0.045) col = hot > 0.78 ? (hot > 0.86 ? 0xffb050 : 0xc84c1c) : 0x080608;
        else if (c.gap < 0.09) col = hot > 0.82 ? 0x7c2c18 : 0x0e0a0e;
        else if (c.gap < 0.13 && c.near < 0.8) col = mix(col, 0x7c6c68, 0.28);
      } else {
        // Dressed blocks of old limestone, each its own shade, pitted, cracked and stained.
        const row = Math.floor(y / 16);
        const shift = (x + (row % 2) * 16) % 32;
        const by = y % 16;
        const block = noise(Math.floor((x + (row % 2) * 16) / 32), row, 16, 31);
        const vein = Math.abs(fbm(x / 32, y / 32, 8, 21) - 0.5);
        const hair = Math.abs(fbm(x / 8, y / 8, 32, 33, 3) - 0.5);
        const pit = noise(x / 2, y / 2, 128, 37);
        const v =
          1.6 +
          block * 1.2 +
          fbm(x / 16, y / 16, 16, 9, 4) * 2.2 +
          d * 0.9 +
          (by < 2.5 ? 0.7 : by > 13 ? -0.7 : 0) +
          (shift < 2.5 ? 0.4 : shift > 29 ? -0.5 : 0) -
          (pit > 0.86 ? 1.3 : 0);
        col = pick([0x4a443e, 0x5e564e, 0x726a5e, 0x887e6e, 0x9e9280, 0xb4a890], v);
        if (vein < 0.012) col = 0x3e3832;
        else if (vein < 0.02) col = mix(col, 0xc8bc9c, 0.4);
        if (hair < 0.01 && block > 0.5) col = mix(col, 0x3a342e, 0.6);
        // Mortar has crumbled out of the joints.
        const worn = noise(x / 2, y / 2, 128, 39) * 0.9;
        if (by < 0.5 + worn || shift < 0.5 + worn)
          col = by < 0.6 || shift < 0.6 ? 0x2c2622 : 0x3c3630;
        // Blocks that fell out or were pushed in.
        else if (block > 0.8) col = mix(col, 0x2c2826, by < 4 ? 0.68 : 0.5);
        // Moss gathers along the lower joints.
        else if (by > 12.5 && noise(x / 8, row, 32, 43) > 0.62 && pit > 0.4) col = 0x6a6238;
      }
      p.set(px, py, col);
    }
  textures[side] = p.d;
  return p.d;
}

const sideAt = (theme: Theme, x: number, y: number, mid: number): Side =>
  theme !== 'purgatory'
    ? theme
    : x + (noise(x / 14, y / 9, 4096, 3) - 0.5) * 46 < mid
      ? 'hell'
      : 'heaven';

const rgb = (c: number): number =>
  ((255 << 24) | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;

/** How far, in tiles, light gets into rock. */
const REACH = 3;

/** Every tile within that reach, closest first. */
const AROUND: [number, number][] = [];
for (let dy = -REACH; dy <= REACH; dy++)
  for (let dx = -REACH; dx <= REACH; dx++) if (dx || dy) AROUND.push([dx, dy]);
AROUND.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));

/** Whether an offset `a` lies between the centre and `b` along one axis. */
const hides = (a: number, b: number): boolean => (b < 0 ? a <= 0 && a >= b : a >= 0 && a <= b);

/** Mixes a stored pixel with a colour. */
const mixRaw = (c: number, to: number, k: number): number => {
  const q = Math.round(k * 256);
  const t = rgb(to);
  // Red and blue together, then green: each stays clear of the other.
  const rb = ((c & 0xff00ff) * (256 - q) + (t & 0xff00ff) * q) >>> 8;
  const g = ((c & 0xff00) * (256 - q) + (t & 0xff00) * q) >>> 8;
  return (0xff000000 | (rb & 0xff00ff) | (g & 0xff00)) >>> 0;
};

/** What rock fades to far from any light, and how much. */
const DEPTHS: Record<Side, number> = { hell: 0x080608, heaven: 0x24201f };
const FADE = 0.66;

/** Ground textures at full depth, for the rock that no light reaches. */
const buried: Partial<Record<Side, Uint32Array>> = {};
const buriedTexture = (side: Side): Uint32Array =>
  (buried[side] ??= texture(side).map((c) => mixRaw(c, DEPTHS[side], FADE)));

export function drawTerrain(map: TileMap, theme: Theme, seed: number): Terrain {
  const p = new Pix(map.pxW, map.pxH, DENSITY);
  const lights: Light[] = [];
  const pools: Pool[] = [];
  const mid = map.pxW / 2;
  const rng = new Rng(seed + 77);

  decorate(p, map, theme, mid, rng, lights);
  platforms(p, map, theme, mid);

  const ground = (from: number, to: number): void => {
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = from; tx < to; tx++) {
        if (!map.solid(tx, ty)) continue;
        const open = (dx: number, dy: number): boolean => {
          const y = ty + dy;
          // The outside of a closed room is all rock.
          if (map.closed && (y < 0 || y >= map.h)) return false;
          return !map.solid(tx + dx, y);
        };
        const up = open(0, -1);
        const dn = open(0, 1);
        const lf = open(-1, 0);
        const rt = open(1, 0);
        const up2 = !up && open(0, -2);
        // Open tiles nearby. Rock darkens with its distance to the closest one.
        const near: [number, number][] = [];
        for (const [dx, dy] of AROUND)
          // One that lies behind another is never the closest.
          if (
            open(dx, dy) &&
            !near.some(([ox, oy]) => hides(ox / TILE, dx) && hides(oy / TILE, dy))
          )
            near.push([dx * TILE, dy * TILE]);
        const left = tx * FINE;
        const top = ty * FINE;
        if (near.length === 0) {
          for (let y = top; y < top + FINE; y++)
            for (let x = left; x < left + FINE; x++)
              p.d[y * p.w + x] = buriedTexture(sideAt(theme, x / DENSITY, y / DENSITY, mid))[
                (y % TEX) * TEX + (x % TEX)
              ];
          continue;
        }
        // Depth changes slowly, so it is worked out once for every unit.
        const depths = new Float32Array(TILE * TILE);
        for (let j = 0; j < TILE; j++)
          for (let i = 0; i < TILE; i++) {
            let best = (REACH * TILE) ** 2;
            for (const [ox, oy] of near) {
              const gx = ox > 0 ? ox - i : ox < 0 ? i - ox - 15 : 0;
              const gy = oy > 0 ? oy - j : oy < 0 ? j - oy - 15 : 0;
              const d = gx * gx + gy * gy;
              if (d < best) best = d;
            }
            depths[j * TILE + i] = clamp((Math.sqrt(best) - 14) / 34, 0, 1);
          }
        if (!up && !up2 && !dn && !lf && !rt) {
          // No edge here: only the ground, fading.
          for (let j = 0; j < FINE; j++)
            for (let i = 0; i < FINE; i++) {
              const px = left + i;
              const py = top + j;
              const side = sideAt(theme, px / DENSITY, py / DENSITY, mid);
              p.d[py * p.w + px] = mixRaw(
                texture(side)[(py % TEX) * TEX + (px % TEX)],
                DEPTHS[side],
                FADE * depths[(j >> 1) * TILE + (i >> 1)],
              );
            }
          continue;
        }
        const last = FINE - 1;
        for (let j = 0; j < FINE; j++)
          for (let i = 0; i < FINE; i++) {
            const px = left + i;
            const py = top + j;
            const x = px / DENSITY;
            const y = py / DENSITY;
            const side = sideAt(theme, x, y, mid);
            let c = texture(side)[(py % TEX) * TEX + (px % TEX)];
            // Distances to the open sides, in fine pixels.
            const l = lf ? i : 99;
            const r = rt ? last - i : 99;
            const u = up ? j : up2 ? j + FINE : 99;
            const d = dn ? last - j : 99;
            // Chipped outer corners and edges.
            const wear = (lf || rt || dn) && noise(px / 5, py / 5, 4096, 27) > 0.7 ? 1 : 0;
            if (Math.min(l, r) + Math.min(u, d) < 4 + wear) continue;
            const edge = Math.min(l, r, d) - wear;
            if (edge < 0) continue;
            const dark = DEPTHS[side];
            const fade = FADE * depths[(j >> 1) * TILE + (i >> 1)];
            if (side === 'hell') {
              // Trodden ash over rubble.
              const rough = u < 20 ? noise(px / 9, 0, 4096, 8) : 0;
              const ash = 6 + rough * 11;
              if (u === 0) c = rgb(noise(px / 3, 3, 4096, 9) > 0.3 ? 0xd8c0a8 : 0xa89080);
              else if (u < 3) c = rgb(dither(px, py) > 0.5 ? 0x9c8476 : 0x7c685e);
              else if (u < ash) {
                const pebble = cells(px / 6, py / 5, 4096, 29);
                c = rgb(
                  pebble.gap < 0.12
                    ? 0x241c20
                    : pebble.near < 0.25
                      ? 0x84726a
                      : pebble.id > 0.5
                        ? 0x584a48
                        : 0x463a3a,
                );
              } else if (u < ash + 2) c = rgb(0x120e12);
              else if (d < 1) c = rgb(0xa04c24);
              else if (d < 2) c = rgb(0x5c2c20);
              else if (d < 4) c = mixRaw(c, 0x4c2418, 0.45);
              else if (edge < 1) c = rgb(0x7c6860);
              else if (edge < 3) c = mixRaw(c, 0x6c5c58, 0.4);
              else if (fade > 0) c = mixRaw(c, dark, fade);
            } else {
              // Dry golden grass hangs over the edge of worn blocks, blade by blade.
              const tuft = u < 26 ? noise(px / 7, 1, 4096, 4) : 0;
              const blade = 3 + Math.pow(tuft, 1.5) * 17 * (0.45 + 0.55 * noise(px, 5, 4096, 6));
              if (u === 0) c = rgb(px % 3 ? 0xffeeb0 : 0xe8cc80);
              else if (u < blade)
                c = rgb(
                  u < 3
                    ? 0xe4c470
                    : noise(px, 7, 4096, 12) > 0.62
                      ? 0xd0a850
                      : noise(px, 9, 4096, 14) > 0.5
                        ? 0x9c7a38
                        : 0x74592a,
                );
              else if (u < blade + 2) c = rgb(0x342c22);
              else if (d < 1) c = rgb(0xc89c48);
              else if (d < 2) c = rgb(0x8c6c38);
              else if (d < 4) c = mixRaw(c, 0x4c3c28, 0.5);
              else if (edge < 1) c = rgb(0xdcd0b0);
              else if (edge < 3) c = mixRaw(c, 0xd0c4a4, 0.45);
              else if (fade > 0) c = mixRaw(c, dark, fade);
            }
            p.d[py * p.w + px] = c;
          }
      }
  };

  // Lava and light pools: remember each surface so it can be animated.
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      if (map.get(tx, ty) !== T.Hazard || map.get(tx - 1, ty) === T.Hazard) continue;
      let w = 1;
      while (map.get(tx + w, ty) === T.Hazard) w++;
      const side = sideAt(theme, tx * TILE, 0, mid);
      pools.push({ x: tx * TILE, y: ty * TILE + 3, w: w * TILE, side });
      lights.push({
        x: (tx + w / 2) * TILE,
        y: ty * TILE,
        r: 30 + w * 9,
        color: side === 'hell' ? 0xff5a1a : 0xffe890,
        flame: false,
      });
    }

  const img = makeCanvas(p.w, p.h);
  const g = img.getContext('2d')!;
  const wide = STRIP * TILE;
  const count = Math.ceil(map.w / STRIP);
  const done = new Array<boolean>(count).fill(false);
  let left = count;
  let near = 0;
  const strip = (i: number): void => {
    if (done[i]) return;
    done[i] = true;
    left--;
    ground(i * STRIP, Math.min(map.w, (i + 1) * STRIP));
    p.show(g, i * wide * DENSITY, wide * DENSITY);
  };
  return {
    img,
    lights,
    pools,
    reach(x0, x1, ms = Infinity) {
      if (left === 0) return true;
      const a = Math.max(0, Math.floor(x0 / wide));
      const b = Math.min(count - 1, Math.floor(x1 / wide));
      near = Math.round((a + b) / 2);
      const end = performance.now() + ms;
      for (let i = a; i <= b; i++) {
        if (!done[i] && performance.now() > end) return false;
        strip(i);
      }
      return true;
    },
    more() {
      let best = -1;
      for (let i = 0; i < count; i++)
        if (!done[i] && (best < 0 || Math.abs(i - near) < Math.abs(best - near))) best = i;
      if (best >= 0) strip(best);
      return left > 0;
    },
  };
}

function platforms(p: Pix, map: TileMap, theme: Theme, mid: number): void {
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      if (map.get(tx, ty) !== T.Platform || map.get(tx - 1, ty) === T.Platform) continue;
      let n = 1;
      while (map.get(tx + n, ty) === T.Platform) n++;
      const x = tx * TILE;
      const y = ty * TILE;
      const w = n * TILE;
      if (sideAt(theme, x + w / 2, y, mid) === 'hell') {
        // Riveted iron, rusted through in places, hung on chains.
        for (const cx of [x + 5, x + w - 6])
          for (let n = 0; n < 8; n++) {
            const cy = y - 2 - n * 2.6;
            const c = n > 4 ? 0x241a1e : 0x4c3c3c;
            if (n % 2) p.line(cx, cy - 1.2, cx, cy + 1.2, c);
            else p.ring(cx, cy, 0.9, 1.4, c, mix(c, 0xa88c78, 0.4));
          }
        for (let i = 0; i < w * DENSITY; i++) {
          const u = i / DENSITY;
          const rust = noise((x + u) / 6, y, 4096, 45);
          const tall = i % 32 < 4 || i > w * DENSITY - 4 ? 6.5 : rust > 0.72 ? 3.2 : 4.2;
          for (let v = 0; v < tall; v += 0.5) {
            const c =
              v < 0.5
                ? 0xd8c0a4
                : v < 1
                  ? 0x9c8478
                  : v < 2.8
                    ? rust > 0.6
                      ? 0x744630
                      : 0x564a4c
                    : 0x2c2428;
            p.dot(x + u - 0.25, y + v - 0.25, c);
          }
        }
        for (let i = 4; i < w; i += 8) {
          p.dot(x + i, y + 1.6, 0xe0b080);
          p.dot(x + i, y + 2.1, 0x241c20);
        }
      } else {
        // A stone ledge with a gilded lip, broken underneath.
        for (let i = 0; i < w * DENSITY; i++) {
          const u = i / DENSITY;
          const end = Math.min(u, w - 0.5 - u);
          const belly =
            (4 + noise((x + u) / 3.5, y, 4096, 14) * 4 + noise((x + u) / 1.2, y, 4096, 15) * 1.6) *
            Math.min(1, 0.35 + end / 9);
          for (let v = 0; v <= belly + 0.5; v += 0.5) {
            const joint = i % 28 === 0 || (v === 4 && i % 5 > 0);
            const c =
              v < 0.5
                ? 0xfff0bc
                : v < 1.5
                  ? i % 8 < 1
                    ? 0x8c6c30
                    : 0xd0a044
                  : v < 2
                    ? 0x6c5428
                    : v > belly - 0.5
                      ? 0x342e2a
                      : joint
                        ? 0x443e38
                        : noise((x + u) / 1.6, (y + v) / 1.6, 4096, 16) > 0.62
                          ? 0x9c907a
                          : 0x7a7062;
            p.dot(x + u - 0.25, y + v - 0.25, c);
          }
        }
        // Roots hang from it.
        for (let i = 3; i < w - 3; i += 5) {
          const long = noise((x + i) / 2, y, 4096, 17) * 9;
          if (long > 4) p.line(x + i, y + 6, x + i + (i % 3) - 1, y + 6 + long, 0x6c5c30);
        }
      }
    }
}

const planks = new Map<string, HTMLCanvasElement>();
/** Worn boards on a rope, three pixels of rope above the walking line. `seed` varies the grain. */
export function plankArt(w: number, seed: number): HTMLCanvasElement {
  const key = `${w}|${seed}`;
  let el = planks.get(key);
  if (!el) {
    const p = new Pix(w, 14, DENSITY);
    const board = 8;
    for (let n = 0; n * board < w; n++) {
      const x = n * board;
      const worn = noise(n * 3.7 + seed, 5, 4096, 6);
      const deep = 4.5 + worn * 3.5;
      const wide = board - 1;
      for (let u = 0; u < wide; u += 0.5)
        for (let v = 0; v < deep - (u % 2) * worn * 0.8; v += 0.5) {
          const grain = noise((n * 9 + u) / 3, (v + seed) / 0.6, 4096, 12);
          const c =
            v < 0.5
              ? 0xe4c494
              : v < 1
                ? 0xb08458
                : u < 0.5
                  ? 0xa88050
                  : v > deep - 1 || u > wide - 1
                    ? 0x2c2018
                    : grain > 0.66
                      ? 0x4c3624
                      : grain > 0.4
                        ? 0x745436
                        : 0x8c6844;
          p.dot(x + u - 0.25, 3 + v - 0.25, c);
        }
      for (const u of [1.5, 5]) p.dot(x + u, 5, 0x1c1412);
    }
    for (let i = 0; i < w * DENSITY; i++) {
      const u = i / DENSITY - 0.25;
      p.dot(u, 7, i % 4 < 2 ? 0xd0b080 : 0x94744c);
      p.dot(u, 7.5, i % 4 < 2 ? 0x94744c : 0x6c5234);
      p.dot(u, 8, 0x32261c);
    }
    el = p.canvas();
    planks.set(key, el);
  }
  return el;
}

const ROCK: Ramp = [0x1a1418, 0x342a2e, 0x62504e];
const MARBLE: Ramp = [0x605a54, 0x988e7e, 0xd4c8ac];
const GOLD: Ramp = [0x6c4c20, 0xb88c3c, 0xf4d888];
const STEEL: Ramp = [0x3c383e, 0x747078, 0xc4c0bc];

/** Scenery that stands on the ground or hangs from the roof. Nothing collides with it. */
function decorate(
  p: Pix,
  map: TileMap,
  theme: Theme,
  mid: number,
  rng: Rng,
  lights: Light[],
): void {
  const arena = !map.closed;
  for (let ty = 1; ty < map.h; ty++)
    for (let tx = 1; tx < map.w - 1; tx++) {
      const x = tx * TILE + 8;
      const y = ty * TILE;
      const side = sideAt(theme, x, y, mid);
      const floor = map.solid(tx, ty) && [1, 2, 3].every((k) => map.get(tx, ty - k) === T.Empty);
      const roof =
        !arena &&
        ty < map.h - 6 &&
        map.solid(tx, ty - 1) &&
        [0, 1, 2, 3].every((k) => map.get(tx, ty + k) === T.Empty);
      if (floor && rng.chance(arena ? 0.24 : 0.2)) {
        const kind = rng.int(0, 5);
        if (side === 'hell') {
          if (kind <= 1) {
            // Brazier
            lights.push({ x, y: y - 30, r: 52, color: 0xff7a28, flame: true });
          } else if (kind === 2) {
            // Dead tree
            const h = rng.int(22, 36);
            const s = rng.chance(0.5) ? 1 : -1;
            p.grain = 'wood';
            for (const dx of [-5, -2, 3, 6]) p.limb(x, y - 3, x + dx, y + 0.4, 1.4, 0.4, ROCK);
            p.limb(x, y, x + s * 3, y - h * 0.6, 2.6, 1.6, ROCK);
            const twig = (x0: number, y0: number, a: number, len: number, r: number): void => {
              const x1 = x0 + Math.cos(a) * len * s;
              const y1 = y0 - Math.sin(a) * len;
              p.limb(x0, y0, x1, y1, r, r * 0.55, ROCK);
              if (len < 4) return;
              twig(x1, y1, a + 0.5 + rng.next() * 0.3, len * 0.62, r * 0.55);
              twig(x1, y1, a - 0.4 - rng.next() * 0.3, len * 0.55, r * 0.5);
            };
            twig(x + s * 3, y - h * 0.6, 2.1, h * 0.36, 1.5);
            twig(x + s * 3, y - h * 0.55, 0.6, h * 0.3, 1.2);
            twig(x + s, y - h * 0.35, 2.6, h * 0.26, 1.1);
          } else if (kind === 3) {
            // Swords left where their owners fell
            for (const [dx, h, lean] of [
              [-6, 15, -3],
              [1, 21, 2],
              [7, 13, 4],
            ]) {
              const tx = x + dx + lean;
              p.grain = 'steel';
              p.limb(x + dx, y, tx, y - h, 0.9, 1, STEEL);
              p.line(x + dx, y, tx, y - h, 0x2c282c);
              p.limb(tx - 3, y - h + 1, tx + 3, y - h - 1, 0.5, 0.5, GOLD);
              p.grain = 'wood';
              p.limb(tx, y - h, tx + lean * 0.25, y - h - 4, 0.6, 0.6, ROCK);
              p.ellipse(tx + lean * 0.25, y - h - 4.6, 0.8, 0.8, GOLD);
            }
          } else {
            // Skull on a stake
            const bone: Ramp = [0x6a4c44, 0xa48a74, 0xd8c4a4];
            p.grain = 'wood';
            p.limb(x, y, x + 1, y - 21, 0.8, 0.5, ROCK);
            p.grain = 'skin';
            p.ellipse(x + 1, y - 16, 4, 3.6, bone);
            p.limb(x + 2, y - 13.4, x + 3.6, y - 13, 1.6, 1.2, bone);
            p.ellipse(x + 1.8, y - 15.6, 1.2, 1.1, 0x140608);
            p.ellipse(x + 4.4, y - 15.4, 0.7, 1, 0x140608);
            for (const i of [0, 1, 2, 3])
              p.line(x + 2 + i, y - 13.4, x + 2 + i, y - 12.2, 0x2c1c18);
            p.line(x - 1, y - 19, x, y - 17, 0x4c342c);
            p.grain = 'cloth';
            p.limb(x, y - 10, x - 4, y - 5, 1, 0.2, [0x2c0c10, 0x64201c, 0x9c4030]);
          }
        } else if (kind <= 1) {
          // Column, whole or broken
          const h = rng.chance(0.4) ? rng.int(14, 22) : rng.int(34, 44);
          const m = dim(MARBLE, 0.86);
          const whole = h > 30;
          for (let u = -4.5; u <= 4.5; u += 0.5) {
            // Fluted, and rounded by the light.
            const flute = Math.abs(((u + 9) % 1.5) - 0.75) < 0.3;
            const lit = u > 0.5 && u < 3.5;
            const cut = whole ? 0 : noise((x + u) / 2, y, 4096, 47) * 7;
            for (let v = 0.5; v < h - cut; v += 0.5) {
              const crack = Math.abs(noise((x + u) / 5, (y - v) / 7, 4096, 48) - 0.5) < 0.025;
              const drum = v % 11 < 0.5;
              const c = crack || drum ? 0x3c3632 : flute ? m[0] : lit ? m[2] : m[1];
              p.dot(x + u, y - v, u < -3 ? mix(c, 0x2c2826, 0.4) : c);
            }
          }
          p.grain = 'stone';
          p.limb(x - 5.6, y - 1.4, x + 5.6, y - 1.4, 1.2, 1.2, m);
          p.limb(x - 4.6, y - 3.6, x + 4.6, y - 3.6, 0.6, 0.6, m);
          if (whole) {
            p.limb(x - 5, y - h, x + 5, y - h, 0.8, 0.8, GOLD);
            p.limb(x - 6, y - h - 2.4, x + 6, y - h - 2.4, 1.3, 1.3, m);
            for (const e of [-6, 6]) p.ring(x + e, y - h - 1, 1.4, 1.4, m[0], m[2]);
          } else
            for (const [dx, r] of [
              [-8, 1.6],
              [8, 2.2],
              [11, 1.2],
            ])
              p.ellipse(x + dx, y - r, r * 1.3, r, m);
        } else if (kind === 2) {
          // Lamp
          p.grain = 'steel';
          p.limb(x, y, x, y - 17, 0.7, 0.6, GOLD);
          p.limb(x - 2.6, y - 0.4, x + 2.6, y - 0.4, 0.6, 0.6, GOLD);
          for (const j of [5, 11]) p.ellipse(x, y - j, 1.2, 0.8, GOLD);
          p.ellipse(x, y - 21, 2.6, 3.4, [0xd8a040, 0xffe890, 0xfffbe0]);
          for (const dx of [-2.8, 0, 2.8]) p.line(x + dx, y - 24, x + dx * 0.8, y - 17.6, GOLD[0]);
          p.limb(x - 2.8, y - 24.6, x + 2.8, y - 24.6, 0.5, 0.5, GOLD);
          p.limb(x, y - 25, x, y - 27.4, 1, 0.1, GOLD);
          lights.push({ x, y: y - 21, r: 40, color: 0xffe9a0, flame: false });
        } else {
          // Flowers
          for (let i = 0; i < 9; i++) {
            const fx = x - 8 + i * 2 + rng.next();
            const h = 3 + rng.next() * 7;
            const lean = (rng.next() - 0.5) * 4;
            p.line(fx, y - 0.5, fx + lean * 0.4, y - h * 0.6, 0x74602c);
            p.line(fx + lean * 0.4, y - h * 0.6, fx + lean, y - h, 0x9c8440);
            if (i % 2) continue;
            const c = rng.pick([0xf0d070, 0xe8c050, 0xfff0b8, 0xd8a840]);
            for (const [dx, dy] of [
              [-0.6, 0],
              [0.6, 0],
              [0, -0.6],
              [0, 0.6],
            ])
              p.dot(fx + lean + dx, y - h + dy, c);
            p.dot(fx + lean, y - h, 0xfffbe0);
          }
        }
      }
      if (roof && rng.chance(0.3)) {
        if (side === 'hell') {
          const h = rng.int(8, 26);
          p.grain = 'stone';
          p.limb(x, y - 1, x + rng.int(-1, 1), y + h, 4.2, 0.1, ROCK);
          if (rng.chance(0.4)) p.limb(x + 6, y - 1, x + 6, y + h * 0.5, 2.6, 0.4, ROCK);
        } else {
          // Hanging vines
          for (let i = 0; i < 3; i++) {
            const h = rng.int(8, 26);
            const vx = x - 5 + i * 5;
            for (let j = 0; j < h; j += 0.5) {
              const sx = vx + Math.sin(j * 0.4 + i) * 1.2;
              p.dot(sx, y + j, 0x5c5434);
              if (j % 1.5 === 0) {
                const s = j % 3 ? 1 : -1;
                p.dot(sx + s * 0.5, y + j, 0xb89848);
                p.dot(sx + s, y + j + 0.5, 0x8c7438);
              }
            }
            p.dot(vx + Math.sin(h * 0.4 + i) * 1.2, y + h, 0xffd27a);
          }
        }
      }
    }
}

/** A mostly round glow used for lights, drawn additively and tinted. */
const glows = new Map<number, HTMLCanvasElement>();
export function glow(color: number): HTMLCanvasElement {
  let el = glows.get(color);
  if (!el) {
    el = makeCanvas(64, 64);
    const g = el.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    const c = `${(color >> 16) & 255},${(color >> 8) & 255},${color & 255}`;
    grad.addColorStop(0, `rgba(${c},0.6)`);
    grad.addColorStop(0.35, `rgba(${c},0.22)`);
    grad.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    glows.set(color, el);
  }
  return el;
}
