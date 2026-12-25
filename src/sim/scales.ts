import type { Body } from './body';
import type { Fighter } from './entities';
import { TILE, type Shelf, type TileMap } from './tilemap';
import type { World } from './world';
import type { StageSpec } from '../content/stages';
import { clamp } from '../core/math';

/** A great balance. Its two pans hang beside the stage, and one rises as the other sinks. */
export interface Scales {
  /** Left and right. */
  pans: [Shelf, Shelf];
  /** Height of both pans when nothing weighs on them. */
  rest: number;
  /** How far the left pan hangs below that, and the right one above it. */
  tilt: number;
}

export const SCALES = {
  /** Farthest a pan gets from its rest. */
  swing: 64,
  /** How far one unit of weight pulls a pan down. */
  pull: 52,
  /** Fastest a pan moves, per frame. */
  speed: 1.15,
} as const;

export function newScales(map: TileMap, at: NonNullable<StageSpec['scales']>): Scales {
  const y = at.row * TILE;
  const pan = (tx: number): Shelf => ({ x: tx * TILE, y, w: at.w * TILE });
  const pans: Scales['pans'] = [pan(at.left), pan(at.right)];
  map.shelves.push(...pans);
  return { pans, rest: y, tilt: 0 };
}

/** The wounds a fighter carries weigh as much as the fighter. */
export const weightOf = (f: Fighter): number => 1 + Math.min(f.percent, 200) / 100;

const over = (b: Body, s: Shelf): boolean => b.x + b.w / 2 > s.x && b.x - b.w / 2 < s.x + s.w;

export const standsOn = (f: Fighter, s: Shelf): boolean =>
  f.state !== 'dead' && f.grounded && Math.abs(f.y - s.y) < 1 && over(f, s);

export function stepScales(w: World): void {
  const { scales } = w;
  if (!scales) return;
  const riders = scales.pans.map((p) => w.fighters.filter((f) => standsOn(f, p)));
  const [left, right] = riders.map((r) => r.reduce((n, f) => n + weightOf(f), 0));
  const goal = clamp((left - right) * SCALES.pull, -SCALES.swing, SCALES.swing);
  const rest = goal - scales.tilt;
  scales.tilt =
    Math.abs(rest) < 0.5 ? goal : scales.tilt + clamp(rest * 0.06, -SCALES.speed, SCALES.speed);
  scales.pans.forEach((p, i) => {
    const from = p.y;
    p.y = scales.rest + (i ? -scales.tilt : scales.tilt);
    for (const f of riders[i]) f.y = p.y;
    // Whoever falls onto a rising pan must not slip through it.
    for (const f of w.fighters)
      if (f.vy >= 0 && f.drop <= 0 && f.state !== 'dead' && f.y > p.y && f.y <= from && over(f, p))
        f.y = p.y;
    // What burns or blesses the pan goes with it.
    for (const z of w.zones)
      if (Math.abs(z.y - from) < 1 && z.x > p.x && z.x < p.x + p.w) z.y = p.y;
  });
}

/** The pan a fighter is on or above, close enough to come down on it. */
export const panBelow = (w: World, f: Fighter): Shelf | undefined =>
  w.scales?.pans.find((p) => over(f, p) && f.y < p.y + 1);
