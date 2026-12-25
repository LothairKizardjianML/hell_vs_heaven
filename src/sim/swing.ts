import type { HitWindow } from '../content/weapons';
import { DEG, overlaps, type Box } from '../core/math';

/** Where a sweep turns around, from the fighter's feet, facing right. */
export const PIVOT = { x: 2, y: -15 } as const;

/** Anything this close to the pivot is hit whatever the angle. */
const CLOSE = 10;

/** Half of how wide a stab is. */
export const STAB_HALF = 11;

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

/** The smallest box around a stab along a direction, `half` wide to either side. */
export function stabBounds(deg: number, r: number, half: number): Box {
  const x = Math.cos(deg * DEG) * r;
  const y = -Math.sin(deg * DEG) * r;
  const [px, py] = [Math.abs(Math.sin(deg * DEG)) * half, Math.abs(Math.cos(deg * DEG)) * half];
  const x0 = Math.min(0, x) - px;
  const y0 = Math.min(0, y) - py;
  return {
    x: PIVOT.x + x0,
    y: PIVOT.y + y0,
    w: Math.abs(x) + px * 2,
    h: Math.abs(y) + py * 2,
  };
}

/** The box of a stroke in the world, for a fighter standing at a point. */
export function swingBox(m: HitWindow, x: number, y: number, facing: number): Box {
  const { box } = m;
  return { x: facing > 0 ? x + box.x : x - box.x - box.w, y: y + box.y, w: box.w, h: box.h };
}

/**
 * Whether a stroke touches a target. It is tested against the very arc or line that is drawn, so
 * what looks like a hit is one.
 */
export function swingTouches(
  m: HitWindow,
  x: number,
  y: number,
  facing: number,
  target: Box,
): boolean {
  if (!overlaps(swingBox(m, x, y, facing), target)) return false;
  const { kind, from, to, r } = m.trail;
  // The dive has no arc: whatever is under the feet is hit.
  if (kind === 'arc' && from === to) return true;
  const [ux, uy] = [Math.cos(from * DEG), Math.sin(from * DEG)];
  const nx = Math.max(2, Math.ceil(target.w / 4));
  const ny = Math.max(2, Math.ceil(target.h / 4));
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= ny; j++) {
      const dx = (target.x + (target.w * i) / nx - x) * facing - PIVOT.x;
      const dy = y + PIVOT.y - (target.y + (target.h * j) / ny);
      const d = Math.hypot(dx, dy);
      if (kind === 'stab') {
        const along = dx * ux + dy * uy;
        if (along >= -CLOSE && along <= r && Math.abs(dy * ux - dx * uy) <= STAB_HALF) return true;
        continue;
      }
      if (d <= CLOSE || (d <= r && inSweep(Math.atan2(dy, dx) / DEG, from, to))) return true;
    }
  return false;
}
