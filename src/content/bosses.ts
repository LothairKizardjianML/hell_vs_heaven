import { otherFaction, type Faction } from './factions';

export type BossId =
  | 'moloch'
  | 'vexa'
  | 'cerberus'
  | 'gargoyle'
  | 'dragon'
  | 'justicar'
  | 'seraphine'
  | 'wheel'
  | 'ram'
  | 'archangel';

export interface BossSpec {
  id: BossId;
  name: string;
  rank: string;
  w: number;
  h: number;
  hp: number;
  dmg: number;
  speed: number;
  /** Divides launch speed. */
  mass: number;
  /** Stays in the air by itself. */
  flies?: boolean;
  /** Falls out of the air when it is stunned. */
  heavy?: boolean;
}

/** The five lords of each side. An enemy's `variant` is its place in this list. */
export const BOSSES: Record<Faction, readonly BossSpec[]> = {
  hell: [
    {
      id: 'moloch',
      name: 'Moloch',
      rank: 'the Gatekeeper',
      w: 34,
      h: 54,
      hp: 350,
      dmg: 19,
      speed: 1.1,
      mass: 5,
    },
    {
      id: 'vexa',
      name: 'Vexa',
      rank: 'the Ash Widow',
      w: 30,
      h: 50,
      hp: 350,
      dmg: 18,
      speed: 1.1,
      mass: 5,
    },
    {
      id: 'cerberus',
      name: 'Cerberus',
      rank: 'the Threefold Hunger',
      w: 68,
      h: 44,
      hp: 350,
      dmg: 16,
      speed: 1.5,
      mass: 6,
    },
    {
      id: 'gargoyle',
      name: 'Malgrith',
      rank: 'the Perched Stone',
      w: 40,
      h: 40,
      hp: 235,
      dmg: 16,
      speed: 1.8,
      mass: 5,
      flies: true,
      heavy: true,
    },
    {
      id: 'dragon',
      name: 'Vharok',
      rank: 'the Buried Flame',
      w: 104,
      h: 66,
      hp: 365,
      dmg: 15,
      speed: 0.5,
      mass: 9,
    },
  ],
  heaven: [
    // He cuts across the room so much that he is hard to hit for long.
    {
      id: 'justicar',
      name: 'Justicar',
      rank: 'the First Blade',
      w: 34,
      h: 54,
      hp: 280,
      dmg: 16,
      speed: 1.1,
      mass: 5,
    },
    {
      id: 'seraphine',
      name: 'Seraphine',
      rank: 'the Last Choir',
      w: 28,
      h: 52,
      hp: 350,
      dmg: 15,
      speed: 1.1,
      mass: 5,
    },
    {
      id: 'wheel',
      name: 'Galgaliel',
      rank: 'the Thousand Eyes',
      w: 60,
      h: 60,
      hp: 265,
      dmg: 14,
      speed: 1.1,
      mass: 6,
      flies: true,
    },
    {
      id: 'ram',
      name: 'Agnath',
      rank: 'the Seven-Horned',
      w: 64,
      h: 50,
      hp: 350,
      dmg: 16,
      speed: 1.2,
      mass: 7,
    },
    {
      id: 'archangel',
      name: 'Raguel',
      rank: 'the Sealed Helm',
      w: 36,
      h: 60,
      hp: 320,
      dmg: 15,
      speed: 1.3,
      mass: 5,
    },
  ],
};

export const LORDS = BOSSES.hell.length;

export const bossOf = (e: { faction: Faction; variant: number }): BossSpec =>
  BOSSES[e.faction][e.variant] ?? BOSSES[e.faction][0];

export const bossName = (side: Faction, variant: number): string => {
  const { name, rank } = bossOf({ faction: side, variant });
  return `${name}, ${rank}`;
};

/**
 * The order in which one player meets the lords of each side, drawn anew for every match. The last of
 * the list is the hardest and never opens a match.
 */
export function drawLords(shuffle: (of: readonly number[]) => number[]): number[] {
  const order = shuffle([0, 1, 2, 3, 4]);
  if (order[0] === LORDS - 1) order.push(...order.splice(0, 1));
  return order;
}

/** The boss met after `met` others: the five of the realm that is hunted in, then those of the other. */
export const bossAfter = (
  realm: Faction,
  met: number,
  order: readonly number[],
): [Faction, number] => [
  met % (2 * LORDS) < LORDS ? realm : otherFaction(realm),
  order[met % LORDS] ?? 0,
];
