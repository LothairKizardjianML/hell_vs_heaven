import { arenaStats, type Build, type Stats, worthOfSpell } from './build';
import { ENEMY_TEAM } from './enemies';
import type { Fighter } from './entities';
import type { World } from './world';
import { STAGE_FLOOR } from '../content/stages';
import type { Decree } from '../content/decrees';
import type { Rng } from '../core/rng';
import { TILE } from './tilemap';

/** How strong each decree is. */
export const DECREE = {
  /** Frames taken off a cooldown, on top of the usual one, every frame. */
  haste: 1,
  /** Share of the damage dealt that heals. */
  leech: 0.45,
  launch: 1.18,
  /** How many times sooner a lost soul drifts in. */
  souls: 3,
  /** How many times more a blow takes out of a shield. */
  ruin: 2,
  vengeance: { dmg: 1.2, kb: 1.08 },
  /** Damage that every life starts with. */
  scars: 50,
  stars: { every: 130, delay: 52, spread: 90, w: 44, dmg: 10 },
} as const;

/** What a decree changes in a fighter from the start. */
export function decreed(s: Stats, d: Decree | null): Stats {
  switch (d) {
    case 'blood':
      return { ...s, leech: s.leech + DECREE.leech };
    case 'glass':
      return { ...s, kb: s.kb * DECREE.launch };
    case 'wings':
      return { ...s, airJumps: s.airJumps + 1, airDashes: s.airDashes + 1 };
    default:
      return s;
  }
}

/** Whether the decree of vengeance is with this fighter. */
export function avenging(w: World, f: Fighter): boolean {
  if (w.decree !== 'vengeance') return false;
  const foe = w.fighters.find((o) => o !== f);
  return foe !== undefined && f.stocks < foe.stocks;
}

/** Marks a spot near one of the fighters, where something is about to come down. */
export function dropStar(w: World): void {
  const alive = w.fighters.filter((f) => f.state !== 'dead');
  if (!alive.length) return;
  const near = w.rng.pick(alive);
  const x = near.x + w.rng.range(-DECREE.stars.spread, DECREE.stars.spread);
  const y = w.map.floorBelow(x, (STAGE_FLOOR - 1) * TILE, 4);
  if (y === null) return;
  const holy = w.rng.chance(0.5);
  w.zone(
    holy ? 'column' : 'meteor',
    ENEMY_TEAM,
    x,
    y,
    DECREE.stars.w,
    70,
    {
      dmg: DECREE.stars.dmg,
      angle: 70,
      base: 3,
      growth: 0.03,
      dir: 1,
      heavy: false,
      source: 'zone',
      element: holy ? 'holy' : 'fire',
      attacker: null,
    },
    { delay: DECREE.stars.delay, life: 8 },
  );
}

const skillRanks = (b: Build): number =>
  b.skills.reduce((n, s) => n + (s ? worthOfSpell(s) : 0), 0);

/** Picks the decree that suits a character best against another. Ties go either way. */
export function wisest(options: readonly Decree[], mine: Build, theirs: Build, rng: Rng): Decree {
  const [a, b] = [arenaStats(mine), arenaStats(theirs)];
  // Short lives and second winds help whoever would lose a fair fight.
  const behind = (theirs.level - mine.level) / 4;
  const worth: Partial<Record<Decree, number>> = {
    scars: behind,
    vengeance: behind,
    haste: (skillRanks(mine) - skillRanks(theirs)) / 4,
    glass: (a.kb * a.weight - b.kb * b.weight) * 8,
    blood: (a.dmg / a.taken - b.dmg / b.taken) * 4,
    wings: (b.airJumps - a.airJumps) / 2,
  };
  const score = (d: Decree): number => (worth[d] ?? 0) + rng.next() * 0.5;
  return options.map((d) => ({ d, n: score(d) })).sort((x, y) => y.n - x.n)[0].d;
}
