import { boxOf } from './body';
import { isRipe } from './combat';
import type { Body } from './body';
import type { Fighter } from './entities';
import { MOVE } from './fighter';
import { swingTouches } from './swing';
import { MOVES, type MoveId } from '../content/weapons';
import { B } from '../core/buttons';
import { approach } from '../core/math';

const AIRBORNE: readonly MoveId[] = ['air', 'airSide', 'airUp', 'spike', 'slam'];
const ANYWHERE: readonly MoveId[] = ['heavy', 'heavyUp', 'finish'];

/** Whether a blow can be struck from where someone stands, or flies. */
export const canStrike = (grounded: boolean, id: MoveId): boolean =>
  ANYWHERE.includes(id) || AIRBORNE.includes(id) !== grounded;

/** The buttons that ask for a blow, for someone who faces `dir`. */
export function keysOf(id: MoveId, dir: number): number {
  const ahead = dir > 0 ? B.Right : B.Left;
  switch (id) {
    case 'light1':
    case 'light2':
    case 'light3':
    case 'air':
      return B.Attack;
    case 'side':
    case 'airSide':
      return B.Attack | ahead;
    case 'up':
    case 'airUp':
      return B.Attack | B.Up | ahead;
    case 'low':
    case 'spike':
      return B.Attack | B.Down | ahead;
    case 'heavy':
    case 'finish':
      return B.Heavy | ahead;
    case 'heavyUp':
      return B.Heavy | B.Up | ahead;
    case 'heavyLow':
    case 'slam':
      return B.Heavy | B.Down | ahead;
  }
}

type Mover = Pick<Body, 'x' | 'y' | 'vx' | 'vy' | 'grounded'>;

/** Moves someone by one frame, as if nothing else were there but the floor they are above. */
function drift(o: Mover, floor: number, pull: number): void {
  if (!o.grounded) o.vy = Math.min(MOVE.maxFall, o.vy + MOVE.gravity * pull);
  else o.vx = approach(o.vx, 0, 0.24);
  o.x += o.vx;
  o.y += o.grounded ? 0 : o.vy;
  if (o.y >= floor && o.vy >= 0) {
    o.y = floor;
    o.vy = 0;
    o.grounded = true;
  }
}

/**
 * How many frames it takes a blow to reach a foe who goes on as they do now, or null if it would
 * miss. `floor` is the ground below both.
 */
export function reaches(me: Fighter, foe: Fighter, id: MoveId, floor: number): number | null {
  const m = MOVES[me.build.weapon.cls][id];
  const dir = Math.sign(foe.x - me.x) || me.facing;
  const a: Mover = { x: me.x, y: me.y, vx: me.vx, vy: me.vy, grounded: me.grounded };
  const b: Mover = { x: foe.x, y: foe.y, vx: foe.vx, vy: foe.vy, grounded: foe.grounded };
  const end = m.untilLand ? m.startup + 24 : m.windows[0].to;
  for (let t = 1; t < end; t++) {
    if (m.lunge?.at === t) {
      a.vx = m.lunge.vx * dir;
      if (m.lunge.vy !== undefined) {
        a.vy = m.lunge.vy;
        if (a.vy < 0) a.grounded = false;
      }
    }
    drift(a, floor, m.heavy ? 0.5 : 0.85);
    drift(b, floor, 1);
    if (t < m.windows[0].from) continue;
    const box = { ...boxOf(foe), x: b.x - foe.w / 2, y: b.y - foe.h };
    if (swingTouches(m.windows[0], a.x, a.y, dir, box)) return t;
    if (m.arrows.length && flies(m.arrows, a, dir, box, m.heavy)) return t + 4;
  }
  return null;
}

/** Whether one of a bow's arrows would cross a box. */
function flies(
  arrows: readonly number[],
  from: Mover,
  dir: number,
  box: { x: number; y: number; w: number; h: number },
  heavy: boolean,
): boolean {
  const deg = (arrows[0] * Math.PI) / 180;
  const far = heavy ? 230 : 130;
  for (let d = 10; d < far; d += 6) {
    const x = from.x + Math.cos(deg) * d * dir;
    const y = from.y - 16 - Math.sin(deg) * d;
    if (x > box.x - 4 && x < box.x + box.w + 4 && y > box.y - 4 && y < box.y + box.h + 4)
      return true;
  }
  return false;
}

/** What a blow that landed can go over into right now. */
export function openings(f: Fighter): MoveId[] {
  if (f.state !== 'attack' || !f.connected) return [];
  const { id, links } = MOVES[f.moveCls][f.move];
  const next: MoveId[] = links.filter((l) => !f.route.includes(l) && canStrike(f.grounded, l));
  if (f.grounded && (id === 'light1' || id === 'light2'))
    next.push(id === 'light1' ? 'light2' : 'light3');
  if (isRipe(f)) next.push('finish');
  return next;
}

/** How to ask for a blow, with the names of buttons in braces. */
export function sayStep(id: MoveId | 'jump'): string {
  switch (id) {
    case 'jump':
      return '{Jump}';
    case 'light1':
    case 'light2':
    case 'light3':
    case 'air':
      return '{Attack}';
    case 'side':
    case 'airSide':
      return 'forward + {Attack}';
    case 'up':
    case 'airUp':
      return '{Up} + {Attack}';
    case 'low':
    case 'spike':
      return '{Down} + {Attack}';
    case 'heavy':
    case 'finish':
      return '{Heavy}';
    case 'heavyUp':
      return '{Up} + {Heavy}';
    case 'heavyLow':
    case 'slam':
      return '{Down} + {Heavy}';
  }
}
