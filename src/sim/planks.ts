import { T, TILE, type TileMap } from './tilemap';
import type { World } from './world';

/** A stretch of bridge that gives way under weight and comes back later. */
export interface Plank {
  /** First tile, and how many it spans. */
  tx: number;
  ty: number;
  n: number;
  state: 'whole' | 'cracking' | 'gone';
  /** Frames in the current state. */
  t: number;
}

export const PLANK = {
  /** Tiles in one plank. */
  tiles: 2,
  /** Frames between the first step on it and its fall. */
  hold: 70,
  gone: 330,
  /** Last frames of its absence, in which it shows where it will return. */
  hint: 60,
} as const;

/** Cuts every run of plank tiles into planks. */
export function findPlanks(map: TileMap): Plank[] {
  const out: Plank[] = [];
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      if (map.get(tx, ty) !== T.Plank) continue;
      let n = 1;
      while (n < PLANK.tiles && map.get(tx + n, ty) === T.Plank) n++;
      out.push({ tx, ty, n, state: 'whole', t: 0 });
      tx += n - 1;
    }
  return out;
}

/** The stretch the planks span, or null on a stage without any. */
export function pitOf(planks: readonly Plank[]): { left: number; right: number } | null {
  if (planks.length === 0) return null;
  return {
    left: Math.min(...planks.map((p) => p.tx)) * TILE,
    right: Math.max(...planks.map((p) => p.tx + p.n)) * TILE,
  };
}

function turn(w: World, p: Plank, state: Plank['state']): void {
  p.state = state;
  p.t = 0;
  for (let i = 0; i < p.n; i++) w.map.set(p.tx + i, p.ty, state === 'gone' ? T.Empty : T.Plank);
}

export function stepPlanks(w: World): void {
  for (const p of w.planks) {
    p.t++;
    const x = p.tx * TILE;
    const y = p.ty * TILE;
    const mid = x + (p.n * TILE) / 2;
    if (p.state === 'whole') {
      const stepped = w.fighters.some(
        (f) =>
          f.state !== 'dead' &&
          f.grounded &&
          Math.abs(f.y - y) < 1 &&
          f.x + f.w / 2 > x &&
          f.x - f.w / 2 < x + p.n * TILE,
      );
      if (!stepped) continue;
      turn(w, p, 'cracking');
      w.emit('crack', mid, y);
    } else if (p.state === 'cracking' && p.t >= PLANK.hold) {
      turn(w, p, 'gone');
      w.emit('collapse', mid, y);
    } else if (p.state === 'gone' && p.t >= PLANK.gone) turn(w, p, 'whole');
  }
}
