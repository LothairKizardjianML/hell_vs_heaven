import { makeBody } from './body';
import type { Enemy, EnemyKind, EnemyState, Fighter, Hit } from './entities';
import type { World } from './world';
import { bossOf } from '../content/bosses';
import { ENEMIES } from '../content/enemies';
import type { Faction } from '../content/factions';

/** What every foe is made of and what all of them can do. How each kind fights is in `enemies.ts`. */

export const ENEMY_TEAM = 9;

/** Grows faster in deep rooms, except for bosses, whose fights are long enough. */
export const depthHealth = (depth: number, boss = false): number =>
  1 +
  0.115 * (depth - 1) +
  0.006 * (depth - 1) ** 2 +
  (boss ? 0 : 0.008 * Math.max(0, depth - 12) ** 2);
/** Grows a little faster in deep rooms. Players have no more health there than their relics give. */
export const depthDamage = (depth: number): number =>
  0.88 + 0.038 * (depth - 1) + 0.002 * Math.max(0, depth - 10) ** 2;

export function newEnemy(
  w: World,
  kind: EnemyKind,
  faction: Faction,
  x: number,
  y: number,
  depth: number,
  elite = false,
  variant = 0,
): Enemy {
  const s = kind === 'boss' ? { ...ENEMIES.boss, ...bossOf({ faction, variant }) } : ENEMIES[kind];
  const hp = s.hp * depthHealth(depth, kind === 'boss') * (elite ? 2.2 : 1);
  return {
    ...makeBody(x, y, s.w, s.h),
    type: 'enemy',
    id: w.id(),
    team: ENEMY_TEAM,
    faction,
    kind,
    facing: w.rng.chance(0.5) ? 1 : -1,
    hitstop: 0,
    invuln: 0,
    flash: 0,
    burn: null,
    marks: null,
    bind: null,
    slow: 0,
    loose: 0,
    hp,
    maxHp: hp,
    dmg: s.dmg * depthDamage(depth) * (elite ? 1.25 : 1),
    mass: s.mass * (elite ? 1.4 : 1),
    elite,
    traits: [],
    plate: 0,
    calm: 0,
    prowl: 0,
    small: false,
    state: 'spawn',
    t: 0,
    rest: 40 + w.rng.int(0, 40),
    stun: 0,
    struck: new Set(),
    poise: 0,
    variant,
    loot: 1,
    thief: 0,
    pattern: '',
    aimX: 0,
    aimY: 0,
    phase: 1,
    hurler: null,
    carries: [],
    raised: false,
    signs: [],
    dead: false,
  };
}

export function go(e: Enemy, s: EnemyState): void {
  e.state = s;
  e.t = 0;
}

export function hitOf(e: Enemy, k: number, angle: number, extra: Partial<Hit> = {}): Hit {
  return {
    dmg: e.dmg * k,
    angle,
    base: 3.4,
    growth: 0,
    dir: e.facing,
    heavy: false,
    source: 'body',
    element: e.faction === 'hell' ? 'fire' : 'holy',
    attacker: e,
    ...extra,
  };
}

/** Swings at a box in front of the enemy. */
export function swipe(
  w: World,
  e: Enemy,
  reach: number,
  h: number,
  k: number,
  angle: number,
  up = 0,
): void {
  const x = e.facing > 0 ? e.x : e.x - reach;
  w.strike({ x, y: e.y - h - up, w: reach, h }, e.team, hitOf(e, k, angle), e.struck);
}

export const bodyHit = (w: World, e: Enemy, k: number): number =>
  w.strike(
    { x: e.x - e.w / 2 + 2, y: e.y - e.h + 2, w: e.w - 4, h: e.h - 4 },
    e.team,
    hitOf(e, k, 40),
    e.struck,
  );

export function warn(w: World, e: Enemy): void {
  e.struck.clear();
  go(e, 'windup');
  w.emit('warn', e.x, e.y - e.h - 6, { id: e.id, tag: e.kind });
}


export function face(e: Enemy, f: Fighter): void {
  if (Math.abs(f.x - e.x) > 3) e.facing = f.x > e.x ? 1 : -1;
}

/** Ground shockwaves rolling out, both ways unless told otherwise. */
export function quake(
  w: World,
  e: Enemy,
  k: number,
  speed: number,
  dirs: readonly number[] = [1, -1],
): void {
  w.emit('land', e.x + e.facing * 18, e.y, { n: 9 });
  for (const dir of dirs)
    w.shoot(
      'shock',
      e.team,
      e.x + dir * 20,
      e.y - 7,
      dir * speed,
      0,
      hitOf(e, k, 70, { source: 'shot' }),
      {
        r: 8,
        life: 60,
        pierce: true,
      },
    );
}
