import { touchesHazard } from './body';
import { ENEMY_TEAM, newEnemy } from './enemies';
import type { Enemy, EnemyKind, Fighter, Hit } from './entities';
import type { World } from './world';
import { TRAITS, type Trait } from '../content/traits';
import type { Rng } from '../core/rng';

/** Share of its health that a plate can take, and how much harder heavy hits are on it. */
const PLATE = 0.3;
/** A boss has so much health that a smaller share of it goes just as far. */
const BOSS_SHARE = 0.4;
const PLATE_HEAVY = 2.5;
/** Frames without a scratch before a broken plate is whole again. */
const PLATE_BACK = 360;
/** How far a herald shelters its allies, and what still gets through. */
export const HERALD = { range: 120, taken: 0.5 };
/** Share of its health that a thirsting foe drinks with each blow. */
const DRINK = 0.15;
const BURST = { delay: 54, w: 84, h: 72 };
const STALK = { every: 280, near: 75, far: 300, behind: 44 };
/** Frames between two flames of a trail, and how long each one burns. */
const TRAIL = { every: 18, life: 100 };

/** Draws `n` different traits that suit a kind of foe, leaving out those already `taken`. */
export function pickTraits(
  rng: Rng,
  kind: EnemyKind,
  n: number,
  taken: readonly Trait[] = [],
): Trait[] {
  const pool = (Object.keys(TRAITS) as Trait[]).filter(
    (t) => !taken.includes(t) && !TRAITS[t].not?.includes(kind),
  );
  return rng.shuffle(pool).slice(0, n);
}

export function imbue(e: Enemy, traits: readonly Trait[]): void {
  e.traits = traits;
  if (traits.includes('plated')) e.plate = plateOf(e);
  e.prowl = STALK.every / 2;
}

const share = (e: Enemy, k: number): number => e.maxHp * k * (e.kind === 'boss' ? BOSS_SHARE : 1);
export const plateOf = (e: Enemy): number => share(e, PLATE);

/** A herald close by, if one shelters this foe. Heralds shelter no other herald. */
export const shelteredBy = (w: World, e: Enemy): Enemy | undefined =>
  e.traits.includes('herald')
    ? undefined
    : w.enemies.find(
        (h) =>
          h !== e &&
          !h.dead &&
          h.traits.includes('herald') &&
          Math.hypot(h.x - e.x, h.y - e.y) < HERALD.range,
      );

/** Takes what a plate can off a blow, and returns what gets through to the foe. */
export function soak(e: Enemy, hit: Hit, dmg: number): number {
  e.calm = 0;
  if (e.plate <= 0) return dmg;
  const k = hit.heavy ? PLATE_HEAVY : 1;
  const taken = Math.min(e.plate, dmg * k);
  e.plate -= taken;
  return dmg - taken / k;
}

/** Called when a foe has drawn blood. */
export function drink(w: World, e: Enemy): void {
  if (e.dead || !e.traits.includes('thirsting') || e.hp >= e.maxHp) return;
  const n = Math.min(e.maxHp - e.hp, share(e, DRINK));
  e.hp += n;
  w.emit('heal', e.x, e.y - e.h, { n, id: e.id });
}

const harm = (e: Enemy, k: number, base: number): Hit => ({
  dmg: e.dmg * k,
  angle: 65,
  base,
  growth: 0,
  dir: e.facing,
  heavy: false,
  source: 'zone',
  element: e.faction === 'hell' ? 'fire' : 'holy',
  attacker: null,
});

/** What a foe leaves behind when it falls. */
export function lastWords(w: World, e: Enemy): void {
  if (e.traits.includes('volatile')) {
    const y = w.map.floorBelow(e.x, e.y - 4, 12) ?? e.y;
    w.zone(
      e.faction === 'hell' ? 'pillar' : 'column',
      ENEMY_TEAM,
      e.x,
      y,
      BURST.w,
      BURST.h,
      harm(e, 1.1, 4),
      { delay: BURST.delay, life: 8 },
    );
  }
  if (e.traits.includes('legion'))
    for (const dir of [1, -1]) {
      const half = newEnemy(w, e.kind, e.faction, e.x + dir * 9, e.y, 1);
      half.hp = half.maxHp = e.maxHp * 0.2;
      half.dmg = e.dmg * 0.6;
      half.w *= SMALL;
      half.h *= SMALL;
      half.small = true;
      half.loot = 0;
      half.facing = dir;
      half.vx = dir * 2;
      w.enemies.push(half);
    }
}
/** Size of the two halves of a legion. */
export const SMALL = 0.75;

/** Runs every frame in which the foe is not stunned. */
export function stepTraits(w: World, e: Enemy, f: Fighter): void {
  const has = (t: Trait): boolean => e.traits.includes(t);
  if (has('plated') && ++e.calm === PLATE_BACK && e.plate < plateOf(e)) {
    e.plate = plateOf(e);
    w.emit('ward', e.x, e.y - e.h / 2, { id: e.id });
  }
  // Attacks keep their full warning. Only the pauses between them shrink.
  if (has('frenzied') && e.hp < e.maxHp / 2 && (e.state === 'roam' || e.state === 'recover')) {
    e.t++;
    if (e.rest > 0) e.rest--;
  }
  if (has('trailing') && e.grounded && Math.abs(e.vx) > 0.4 && w.frame % TRAIL.every === 0)
    w.zone('fire', ENEMY_TEAM, e.x, e.y, 18, 14, harm(e, 0.4, 2.2), {
      life: TRAIL.life,
      every: 60,
    });
  if (has('stalking') && --e.prowl <= 0) stepThrough(w, e, f);
}

/** Vanishes, and fades back in behind the player. */
function stepThrough(w: World, e: Enemy, f: Fighter): void {
  const far = Math.abs(f.x - e.x);
  if (e.state !== 'roam' || !f.grounded || far < STALK.near || far > STALK.far) return;
  const x = f.x - f.facing * STALK.behind;
  const floor = w.map.floorBelow(x, f.y - 6, 3);
  if (floor === null || w.map.solidAt(x, floor - 4) || w.map.solidAt(x, floor - e.h)) return;
  const from = { x: e.x, y: e.y };
  e.x = x;
  e.y = floor;
  if (touchesHazard(w.map, e)) {
    Object.assign(e, from);
    return;
  }
  w.emit('spawn', from.x, from.y - e.h / 2, { tag: e.faction });
  w.emit('spawn', e.x, e.y - e.h / 2, { tag: e.faction });
  e.vx = e.vy = 0;
  e.facing = f.x > e.x ? 1 : -1;
  e.state = 'spawn';
  e.t = 0;
  e.rest = 10;
  e.prowl = STALK.every;
}
