import { oneWay, T, TILE, type Shelf, type TileMap } from './tilemap';
import type { Box } from '../core/math';

/** A moving box. `x` is its horizontal centre and `y` is its feet. */
export interface Body {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  grounded: boolean;
  /** Side of the wall touched this frame: -1 left, 1 right, 0 none. */
  wall: number;
  ceil: boolean;
  /** Frames left during which one-way platforms are ignored. */
  drop: number;
}

export const makeBody = (x: number, y: number, w: number, h: number): Body => ({
  x,
  y,
  w,
  h,
  vx: 0,
  vy: 0,
  grounded: false,
  wall: 0,
  ceil: false,
  drop: 0,
});

export const boxOf = (b: Body): Box => ({ x: b.x - b.w / 2, y: b.y - b.h, w: b.w, h: b.h });

const EPS = 1e-4;
/** Height that a walking body steps up onto a moving shelf. */
const STEP = 4;
const MAX_STEP = 6;
/** How far a jump may be nudged sideways to slip past a ceiling corner. */
const CORNER = 5;

function hitsSolid(map: TileMap, b: Body, x: number, y: number): boolean {
  const x0 = Math.floor((x - b.w / 2 + EPS) / TILE);
  const x1 = Math.floor((x + b.w / 2 - EPS) / TILE);
  const y0 = Math.floor((y - b.h + EPS) / TILE);
  const y1 = Math.floor((y - EPS) / TILE);
  for (let ty = y0; ty <= y1; ty++)
    for (let tx = x0; tx <= x1; tx++) if (map.solid(tx, ty)) return true;
  return false;
}

/** True when the body stands on a one-way platform and nothing solid. */
export function onPlatformOnly(map: TileMap, b: Body): boolean {
  const ty = Math.floor((b.y + 1) / TILE);
  let platform = false;
  const x1 = Math.floor((b.x + b.w / 2 - EPS) / TILE);
  for (let tx = Math.floor((b.x - b.w / 2 + EPS) / TILE); tx <= x1; tx++) {
    const t = map.get(tx, ty);
    if (t === T.Solid) return false;
    if (t === T.Platform) platform = true;
  }
  return platform || map.shelves.some((s) => Math.abs(s.y - b.y) < 1 && above(b, s));
}

export function touchesHazard(map: TileMap, b: Body): boolean {
  const x1 = Math.floor((b.x + b.w / 2 - 3) / TILE);
  const y1 = Math.floor((b.y - EPS) / TILE);
  for (let ty = Math.floor((b.y - b.h) / TILE); ty <= y1; ty++)
    for (let tx = Math.floor((b.x - b.w / 2 + 3) / TILE); tx <= x1; tx++) {
      // Hazards fill the lower three quarters of their tile.
      if (map.get(tx, ty) === T.Hazard && b.y > ty * TILE + 4) return true;
    }
  return false;
}

/** Whether solid ground or a platform lies just past the feet in direction `dir`. */
export function groundAhead(map: TileMap, b: Body, dir: number): boolean {
  const tx = Math.floor((b.x + dir * (b.w / 2 + 3)) / TILE);
  const ty = Math.floor((b.y + 2) / TILE);
  const t = map.get(tx, ty);
  if (t === T.Solid || oneWay(t)) return true;
  const x = b.x + dir * (b.w / 2 + 3);
  return map.shelves.some((s) => Math.abs(s.y - b.y) < 2 && x > s.x && x < s.x + s.w);
}

/**
 * Moves a body by its velocity, one axis at a time and in steps shorter than a
 * tile, so that fast bodies cannot pass through walls.
 */
export function moveBody(map: TileMap, b: Body): void {
  const lift = b.grounded ? STEP : EPS;
  b.grounded = false;
  b.wall = 0;
  b.ceil = false;
  if (b.drop > 0) b.drop--;

  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(b.vx), Math.abs(b.vy)) / MAX_STEP));
  let dx = b.vx / steps;
  let dy = b.vy / steps;

  for (let i = 0; i < steps; i++) {
    if (dx !== 0) {
      const nx = b.x + dx;
      if (hitsSolid(map, b, nx, b.y)) {
        const half = b.w / 2;
        b.x =
          dx > 0
            ? Math.floor((nx + half - EPS) / TILE) * TILE - half
            : (Math.floor((nx - half + EPS) / TILE) + 1) * TILE + half;
        b.wall = dx > 0 ? 1 : -1;
        b.vx = 0;
        dx = 0;
      } else b.x = nx;
    }

    if (dy > 0) {
      const ny = b.y + dy;
      const top = landingTop(map, b, ny, lift);
      if (top !== null) {
        b.y = top;
        b.vy = 0;
        b.grounded = true;
        dy = 0;
      } else b.y = ny;
    } else if (dy < 0) {
      const ny = b.y + dy;
      if (!hitsSolid(map, b, b.x, ny)) b.y = ny;
      else if (!slipCorner(map, b, ny)) {
        b.y = (Math.floor((ny - b.h + EPS) / TILE) + 1) * TILE + b.h;
        b.vy = 0;
        b.ceil = true;
        dy = 0;
      }
    }
  }
  // A body at rest on the floor stays grounded on frames without gravity.
  if (!b.grounded && b.vy >= 0 && landingTop(map, b, b.y + 0.5, EPS) !== null) b.grounded = true;
}

const above = (b: Body, s: Shelf): boolean => b.x + b.w / 2 > s.x && b.x - b.w / 2 < s.x + s.w;

/** Height of whatever stops the feet on their way down to `ny`, or null. */
function landingTop(map: TileMap, b: Body, ny: number, lift: number): number | null {
  const tile = tileTop(map, b, ny);
  let best = tile ?? Infinity;
  if (b.drop <= 0)
    for (const s of map.shelves)
      if (b.y <= s.y + lift && ny > s.y + EPS && above(b, s)) best = Math.min(best, s.y);
  return best === Infinity ? null : best;
}

function tileTop(map: TileMap, b: Body, ny: number): number | null {
  const ty = Math.floor((ny - EPS) / TILE);
  const top = ty * TILE;
  const x1 = Math.floor((b.x + b.w / 2 - EPS) / TILE);
  for (let tx = Math.floor((b.x - b.w / 2 + EPS) / TILE); tx <= x1; tx++) {
    const t = map.get(tx, ty);
    if (t === T.Solid) return top;
    if (oneWay(t) && b.drop <= 0 && b.y <= top + EPS) return top;
  }
  return null;
}

function slipCorner(map: TileMap, b: Body, ny: number): boolean {
  for (let n = 1; n <= CORNER; n++)
    for (const s of [n, -n])
      if (!hitsSolid(map, b, b.x + s, ny) && !hitsSolid(map, b, b.x + s, b.y)) {
        b.x += s;
        b.y = ny;
        return true;
      }
  return false;
}
