import { cells, dither, fbm, noise } from './noise';
import { Pix, dim, makeCanvas, mix, type Ramp } from './pixels';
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
}

const TEX = 256;

/** Seamless ground textures, made once. */
const textures: Partial<Record<Side, Uint32Array>> = {};

function texture(side: Side): Uint32Array {
  const known = textures[side];
  if (known) return known;
  const p = new Pix(TEX, TEX);
  for (let y = 0; y < TEX; y++)
    for (let x = 0; x < TEX; x++) {
      const d = dither(x, y) - 0.5;
      if (side === 'hell') {
        const c = cells(x / 12.8, y / 12.8, 20, 3);
        const tones = [0x1a0d16, 0x26121d, 0x341926, 0x452331];
        const v =
          c.id * 1.8 + (1 - c.near) * 1.4 + fbm(x / 16, y / 16, 16, 5) * 1.2 + d * 0.5 - 0.7;
        let col = tones[Math.max(0, Math.min(3, Math.floor(v)))];
        if (c.gap < 0.09) {
          const hot = noise(x / 32, y / 32, 8, 23);
          col = hot > 0.76 ? (hot > 0.84 ? 0xff9a3a : 0xb8381c) : 0x10070e;
        }
        p.set(x, y, col);
      } else {
        const row = Math.floor(y / 16);
        const bx = (x + (row % 2) * 16) % 32;
        const by = y % 16;
        const vein = Math.abs(fbm(x / 32, y / 32, 8, 21) - 0.5);
        const tones = [0x8c9cca, 0xa9b8de, 0xc3d0ec, 0xdbe5f8];
        const v =
          1.35 + fbm(x / 16, y / 16, 16, 9) * 2 + d * 0.6 + (by < 3 ? 0.5 : by > 12 ? -0.5 : 0);
        let col = tones[Math.max(0, Math.min(3, Math.floor(v)))];
        if (vein < 0.018) col = 0x98a8d6;
        if (by === 0 || bx === 0) col = 0x7586b8;
        else if (by === 1 || bx === 1) col = 0xeaf1ff;
        p.set(x, y, col);
      }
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

/** Fades a stored pixel toward a colour, for rock far from the surface. */
const deep = (c: number, to: number, k: number): number =>
  rgb(mix(((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255), to, k));

export function drawTerrain(map: TileMap, theme: Theme, seed: number): Terrain {
  const p = new Pix(map.pxW, map.pxH);
  const lights: Light[] = [];
  const pools: Pool[] = [];
  const mid = map.pxW / 2;
  const rng = new Rng(seed + 77);

  decorate(p, map, theme, mid, rng, lights);

  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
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
      for (let dy = -REACH; dy <= REACH; dy++)
        for (let dx = -REACH; dx <= REACH; dx++)
          if (open(dx, dy)) near.push([dx * TILE, dy * TILE]);
      const shade = (i: number, j: number): number => {
        let best = REACH * TILE;
        for (const [ox, oy] of near) {
          const gx = Math.max(ox - i, 0, i - ox - 15);
          const gy = Math.max(oy - j, 0, j - oy - 15);
          best = Math.min(best, Math.hypot(gx, gy));
        }
        return clamp((best - 14) / 34, 0, 1);
      };
      for (let j = 0; j < TILE; j++)
        for (let i = 0; i < TILE; i++) {
          const x = tx * TILE + i;
          const y = ty * TILE + j;
          const side = sideAt(theme, x, y, mid);
          const tex = texture(side);
          const at = y * p.w + x;
          let c = tex[(y % TEX) * TEX + (x % TEX)];
          const l = lf ? i : 99;
          const r = rt ? 15 - i : 99;
          const u = up ? j : up2 ? j + 16 : 99;
          const d = dn ? 15 - j : 99;
          // Rounded outer corners.
          if (Math.min(l, r) + Math.min(u, d) < 2) continue;
          const edge = Math.min(l, r, d);
          if (side === 'hell') {
            const depth = 3 + Math.floor(noise(x / 5, 0, 4096, 8) * 5);
            if (u === 0) c = rgb(0xf0a070);
            else if (u < 2) c = rgb(0xa85a4c);
            else if (u < depth) c = rgb((x + y) % 3 ? 0x74383a : 0x5a2a32);
            else if (d === 0) c = rgb(0xd0481c);
            else if (d === 1) c = rgb(0x6a2018);
            else if (edge === 0) c = rgb(0x6c3440);
            else if (edge === 1) c = rgb(0x4a2230);
            else c = deep(c, 0x0a050a, 0.62 * shade(i, j));
          } else {
            const puff =
              4 + Math.round(Math.abs(Math.sin(x * 0.26 + noise(x / 20, 1, 4096, 4) * 5)) * 4);
            if (u === 0) c = rgb(0xffffff);
            else if (u < puff - 2) c = rgb(0xf4f8ff);
            else if (u < puff) c = rgb(0xc4d6f8);
            else if (u < puff + 2) c = rgb(u === puff ? 0xffe690 : 0xd89a30);
            else if (d === 0) c = rgb(0xd89a30);
            else if (d === 1) c = rgb(0xffe08a);
            else if (edge === 0) c = rgb(0xf0f5ff);
            else if (edge === 1) c = rgb(0xb4c2e4);
            else c = deep(c, 0x6474ac, 0.55 * shade(i, j));
          }
          p.d[at] = c;
        }
    }

  platforms(p, map, theme, mid);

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

  return { img: p.canvas(), lights, pools };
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
        // Riveted iron bridge with a hot rim.
        for (let i = 0; i < w; i++) {
          p.set(x + i, y, 0xe09468);
          p.set(x + i, y + 1, 0x8c4a48);
          p.set(x + i, y + 2, 0x5c2c3a);
          p.set(x + i, y + 3, 0x3c1c2a);
          if (i % 8 === 4) p.set(x + i, y + 2, 0xffc070);
          if (i % 16 < 2 || i === w - 1) for (let j = 4; j < 7; j++) p.set(x + i, y + j, 0x2c1420);
        }
        for (const cx of [x + 5, x + w - 6])
          for (let j = -1; j > -22; j--) {
            const s = ((j % 4) + 4) % 4;
            const c = j < -14 ? 0x2a1622 : 0x4a2836;
            if (s < 3) p.set(cx - (s === 1 ? 1 : 0), y + j, c);
            if (s === 1) p.set(cx + 1, y + j, c);
          }
      } else {
        // A strip of cloud with a golden seam.
        for (let i = 0; i < w; i++) {
          const end = Math.min(i, w - 1 - i);
          const belly = Math.round(
            (3 + Math.abs(Math.sin(i * 0.34)) * 4) * Math.min(1, 0.4 + end / 7),
          );
          for (let j = 0; j <= belly + 1; j++)
            p.set(
              x + i,
              y + j,
              j === 0 ? 0xffffff : j === 1 ? 0xffe08a : j < belly ? 0xe8f0ff : 0xa4b8e6,
            );
        }
      }
    }
}

const ROCK: Ramp = [0x1c0e16, 0x33192a, 0x5a2c3a];
const MARBLE: Ramp = [0x90a0cc, 0xccd8f2, 0xffffff];
const GOLD: Ramp = [0xa8701c, 0xf0b83c, 0xfff0a0];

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
            p.limb(x, y, x, y - 13, 1.2, 1.2, ROCK);
            p.limb(x - 3, y - 14, x + 3, y - 14, 1.6, 1.6, [0x3a2030, 0x6a4048, 0xa87060]);
            p.limb(x - 3, y, x + 3, y, 1, 1, ROCK);
            lights.push({ x, y: y - 17, r: 44, color: 0xff7a28, flame: true });
          } else if (kind === 2) {
            // Dead tree
            const h = rng.int(22, 36);
            const s = rng.chance(0.5) ? 1 : -1;
            p.limb(x, y, x + s * 3, y - h * 0.6, 2.6, 1.6, ROCK);
            p.limb(x + s * 3, y - h * 0.6, x - s * 4, y - h, 1.5, 0.5, ROCK);
            p.limb(x + s * 3, y - h * 0.55, x + s * 13, y - h * 0.85, 1.2, 0.4, ROCK);
            p.limb(x + s, y - h * 0.35, x - s * 9, y - h * 0.6, 1.1, 0.4, ROCK);
          } else if (kind === 3) {
            for (const [dx, h] of [
              [-5, 9],
              [0, 15],
              [5, 7],
            ])
              p.limb(x + dx, y, x + dx * 1.3, y - h, 2.6, 0.4, ROCK);
          } else {
            // Skull on a stake
            const bone: Ramp = [0x6a4c44, 0xa48a74, 0xd8c4a4];
            p.limb(x, y, x + 1, y - 14, 0.9, 0.9, ROCK);
            p.ellipse(x + 1, y - 16, 4, 3.6, bone);
            p.rect(x + 1, y - 13, 3, 2, bone[1]);
            p.set(x + 1, y - 16, 0x1c0810);
            p.set(x + 3, y - 16, 0x1c0810);
          }
        } else if (kind <= 1) {
          // Column, whole or broken
          const h = rng.chance(0.4) ? rng.int(14, 22) : rng.int(34, 44);
          const m = dim(MARBLE, 0.86);
          for (let i = -4; i <= 4; i++)
            for (let j = 0; j < h; j++)
              p.set(x + i, y - 1 - j, i < -2 ? m[0] : i % 3 === 0 ? m[0] : i > 1 ? m[2] : m[1]);
          p.rect(x - 6, y - 3, 13, 3, m[1]);
          p.rect(x - 6, y - h - 3, 13, 3, m[2]);
          p.rect(x - 6, y - h, 13, 1, GOLD[1]);
        } else if (kind === 2) {
          // Lamp
          p.limb(x, y, x, y - 18, 1, 1, GOLD);
          p.ellipse(x, y - 21, 3, 3.6, [0xffe890, 0xfffbe0, 0xffffff]);
          p.line(x - 3, y - 25, x + 3, y - 25, GOLD[1]);
          lights.push({ x, y: y - 21, r: 40, color: 0xffe9a0, flame: false });
        } else {
          // Flowers
          for (let i = 0; i < 5; i++) {
            const fx = x - 7 + i * 3 + rng.int(0, 1);
            const h = rng.int(3, 7);
            p.line(fx, y - 1, fx, y - h, 0x5cb89c);
            const c = rng.pick([0xff9ab8, 0xffe07a, 0xb4a0ff, 0xffffff]);
            p.set(fx - 1, y - h, c);
            p.set(fx + 1, y - h, c);
            p.set(fx, y - h - 1, c);
            p.set(fx, y - h, 0xfff6c0);
          }
        }
      }
      if (roof && rng.chance(0.3)) {
        if (side === 'hell') {
          const h = rng.int(8, 26);
          p.limb(x, y - 1, x + rng.int(-1, 1), y + h, 4.2, 0.4, ROCK);
          if (rng.chance(0.4)) p.limb(x + 6, y - 1, x + 6, y + h * 0.5, 2.6, 0.4, ROCK);
        } else {
          // Hanging vines
          for (let i = 0; i < 3; i++) {
            const h = rng.int(8, 26);
            const vx = x - 5 + i * 5;
            for (let j = 0; j < h; j++) {
              const sx = vx + Math.round(Math.sin(j * 0.4 + i) * 1.2);
              p.set(sx, y + j, 0x4a9c88);
              if (j % 3 === 0) p.set(sx + (j % 2 ? 1 : -1), y + j, 0x86d4b4);
            }
            p.set(vx, y + h, 0xffd27a);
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
