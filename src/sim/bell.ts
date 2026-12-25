import { applyHit } from './combat';
import { counts, type Fighter, type Hit } from './entities';
import type { World } from './world';
import { clamp, overlaps, type Box } from '../core/math';

/** Hangs over the stage. Whoever strikes it turns its voice against everyone else. */
export interface Bell {
  id: number;
  x: number;
  y: number;
  /** Who struck it last. */
  by: Fighter | null;
  /** Frames until it tolls, once struck. */
  due: number;
  /** Frames until it can be struck again. */
  rest: number;
  /** Frames since the last blow, and the way it came from. */
  t: number;
  dir: number;
}

export const BELL = {
  r: 16,
  /** Frames between the blow and the toll, in which a foe can raise a shield or dash. */
  delay: 26,
  rest: 11 * 60,
  /** How far its voice throws people. */
  reach: 150,
  dmg: 6,
  base: 5.6,
  growth: 0.05,
} as const;

export const newBell = (w: World, x: number, y: number): Bell => ({
  id: w.id(),
  x,
  y,
  by: null,
  due: 0,
  rest: 0,
  t: 999,
  dir: 1,
});

export const bellReady = (b: Bell): boolean => b.rest === 0;

export const bellBox = (b: Bell): Box => ({
  x: b.x - BELL.r,
  y: b.y - BELL.r,
  w: BELL.r * 2,
  h: BELL.r * 2,
});

export function stepBell(w: World): void {
  const { bell } = w;
  if (!bell) return;
  bell.t++;
  if (bell.rest > 0 && --bell.rest === 0) w.emit('bellready', bell.x, bell.y);
  if (bell.due > 0 && --bell.due === 0) toll(w, bell);
}

/** Lets a blow land on the bell. Returns true if that set it swinging. */
export function strikeBell(w: World, box: Box, hit: Hit): boolean {
  const { bell } = w;
  const a = hit.attacker;
  if (!bell || !bellReady(bell) || a?.type !== 'fighter' || !counts(hit)) return false;
  if (!overlaps(box, bellBox(bell))) return false;
  Object.assign(bell, { by: a, due: BELL.delay, rest: BELL.rest, t: 0, dir: hit.dir || 1 });
  if (hit.source === 'melee') a.hitstop = Math.max(a.hitstop, 5);
  w.emit('bellhit', bell.x, bell.y, { tag: a.faction, id: a.id });
  return true;
}

function toll(w: World, b: Bell): void {
  const f = b.by!;
  const r = BELL.reach;
  const hit: Hit = {
    dmg: BELL.dmg,
    angle: 38,
    base: BELL.base,
    growth: BELL.growth,
    dir: 1,
    heavy: true,
    source: 'zone',
    element: 'none',
    attacker: f,
  };
  for (const e of [...w.foes(f.team)]) {
    // It is heard in a circle, up to the nearest part of whoever hears it.
    const dx = Math.max(0, Math.abs(e.x - b.x) - e.w / 2);
    const dy = b.y - clamp(b.y, e.y - e.h, e.y);
    if (Math.hypot(dx, dy) > r) continue;
    applyHit(w, e, { ...hit, dir: Math.sign(e.x - b.x) || 1 }, e.x, e.y - e.h / 2);
  }
  w.emit('toll', b.x, b.y, { n: r, tag: f.faction, id: f.id });
}
