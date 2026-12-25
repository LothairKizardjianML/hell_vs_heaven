import type { Faction } from './factions';
import type { EnemyKind } from '../sim/entities';

export interface EnemySpec {
  w: number;
  h: number;
  hp: number;
  dmg: number;
  speed: number;
  /** Divides launch speed. */
  mass: number;
  /** First room it can show up in, and how often. */
  from: number;
  weight: number;
  names: Record<Faction, string>;
  /** Set for foes that only one side has. */
  side?: Faction;
  /** What the player has to know about it, in a few words. */
  hint?: string;
  /** Most of them in one room. */
  most?: number;
}

export const ENEMIES: Record<EnemyKind, EnemySpec> = {
  grunt: {
    w: 14,
    h: 20,
    hp: 34,
    dmg: 10,
    speed: 1.05,
    mass: 1,
    from: 1,
    weight: 5,
    names: { hell: 'Imp', heaven: 'Zealot' },
  },
  hopper: {
    w: 18,
    h: 14,
    hp: 26,
    dmg: 8,
    speed: 1.7,
    mass: 0.9,
    from: 1,
    weight: 4,
    names: { hell: 'Magma Slime', heaven: 'Cloudling' },
  },
  flyer: {
    w: 16,
    h: 16,
    hp: 22,
    dmg: 8,
    speed: 1.5,
    mass: 0.8,
    from: 2,
    weight: 3,
    names: { hell: 'Cinder Skull', heaven: 'Ophan' },
  },
  caster: {
    w: 14,
    h: 24,
    hp: 30,
    dmg: 11,
    speed: 0.6,
    mass: 1,
    from: 2,
    weight: 3,
    names: { hell: 'Pyre Cultist', heaven: 'Choir Archer' },
  },
  charger: {
    w: 26,
    h: 18,
    hp: 46,
    dmg: 14,
    speed: 0.9,
    mass: 1.3,
    from: 3,
    weight: 3,
    names: { hell: 'Hellhound', heaven: 'Sun Lion' },
  },
  brute: {
    w: 24,
    h: 36,
    hp: 95,
    dmg: 18,
    speed: 0.55,
    mass: 2.2,
    from: 4,
    weight: 2,
    names: { hell: 'Pit Ogre', heaven: 'Marble Golem' },
  },
  // The next two have the same weight, so that players of different sides still meet the same rooms.
  // Hell's own. It travels under the ground, comes up below its prey, and needs a while to go back.
  digger: {
    w: 18,
    h: 32,
    hp: 48,
    dmg: 14,
    speed: 2.3,
    mass: 1.4,
    from: 3,
    weight: 3,
    names: { hell: 'Grave Maw', heaven: 'Grave Maw' },
    side: 'hell',
    hint: 'comes up under your feet',
    most: 2,
  },
  // Heaven's own. It brings the fallen back for as long as it is left in peace.
  mourner: {
    w: 14,
    h: 28,
    hp: 40,
    dmg: 10,
    speed: 0.7,
    mass: 1,
    from: 3,
    weight: 3,
    names: { hell: 'Veiled Mourner', heaven: 'Veiled Mourner' },
    side: 'heaven',
    hint: 'brings back the fallen',
    most: 1,
  },
  // Never part of a normal room: it comes for the player on its own.
  invader: {
    w: 14,
    h: 26,
    hp: 125,
    dmg: 12,
    speed: 1.5,
    mass: 1.5,
    from: Infinity,
    weight: 0,
    names: { hell: 'Drowned Knight', heaven: 'Crimson Knight' },
  },
  boss: {
    w: 34,
    h: 54,
    hp: 350,
    dmg: 16,
    speed: 1.1,
    mass: 5,
    from: 99,
    weight: 0,
    names: { hell: 'Moloch, the Gatekeeper', heaven: 'Justicar, the First Blade' },
  },
};

/** The bosses that take turns with the ones above. */
const SECOND_BOSS: Record<Faction, string> = {
  hell: 'Vexa, the Ash Widow',
  heaven: 'Seraphine, the Last Choir',
};

export const bossName = (side: Faction, variant: 0 | 1): string =>
  variant ? SECOND_BOSS[side] : ENEMIES.boss.names[side];
