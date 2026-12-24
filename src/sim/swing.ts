import type { Move } from '../content/weapons';
import { DEG, overlaps, type Box } from '../core/math';

/** Where a sweep turns around, from the fighter's feet, facing right. */
export const PIVOT = { x: 2, y: -15 } as const;

/** Anything this close to the pivot is hit whatever the angle. */
const CLOSE = 10;

/** Whether a direction in degrees lies inside a sweep. */
function inSweep(deg: number, from: number, to: number): boolean {
  const lo = Math.min(from, to);
  let a = deg;
  while (a < lo) a += 360;
  while (a >= lo + 360) a -= 360;
  return a <= Math.max(from, to);
}

/** The smallest box around a sweep, relative to the feet and facing right. */
export function sweepBounds(from: number, to: number, r: number): Box {
  let [x0, x1, y0, y1] = [-CLOSE, CLOSE, -CLOSE, CLOSE];
  for (let a = Math.min(from, to); a <= Math.max(from, to); a += 5) {
    const x = Math.cos(a * DEG) * r;
    const y = -Math.sin(a * DEG) * r;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  return { x: PIVOT.x + x0, y: PIVOT.y + y0, w: x1 - x0, h: y1 - y0 };
}

/** The box of a move in the world, for a fighter standing at a point. */
export function swingBox(m: Move, x: number, y: number, facing: number): Box {
  const { box } = m;
  return { x: facing > 0 ? x + box.x : x - box.x - box.w, y: y + box.y, w: box.w, h: box.h };
}

/**
 * Whether a move touches a target. Sweeps are tested against the very arc that is
 * drawn, so what looks like a hit is one.
 */
export function swingTouches(m: Move, x: number, y: number, facing: number, target: Box): boolean {
  if (!overlaps(swingBox(m, x, y, facing), target)) return false;
  if (m.trail.kind === 'stab' || m.untilLand) return true;
  const { from, to, r } = m.trail;
  const nx = Math.max(2, Math.ceil(target.w / 4));
  const ny = Math.max(2, Math.ceil(target.h / 4));
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= ny; j++) {
      const dx = (target.x + (target.w * i) / nx - x) * facing - PIVOT.x;
      const dy = y + PIVOT.y - (target.y + (target.h * j) / ny);
      const d = Math.hypot(dx, dy);
      if (d <= CLOSE || (d <= r && inSweep(Math.atan2(dy, dx) / DEG, from, to))) return true;
    }
  return false;
}
