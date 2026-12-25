import type { Faction } from './factions';

export type SkillId =
  | 'firebolt'
  | 'rush'
  | 'meteor'
  | 'chain'
  | 'eruption'
  | 'bloodpact'
  | 'lance'
  | 'ascend'
  | 'judgment'
  | 'halo'
  | 'aegis'
  | 'sanctuary';

export interface SkillSpec {
  id: SkillId;
  faction: Faction;
  name: string;
  /** Seconds before it can be used again, at level 1. */
  cooldown: number;
  /** Frames before the effect, and frames in total. */
  cast: number;
  total: number;
  text: string;
  /** What changes on reaching each level from 2 to 5. */
  upgrades: readonly [string, string, string, string];
}

export const MAX_SKILL_LEVEL = 5;

const list: SkillSpec[] = [
  {
    id: 'firebolt',
    faction: 'hell',
    name: 'Molten Skull',
    cooldown: 3.8,
    cast: 9,
    total: 24,
    text: 'Lob a molten skull. It bursts and leaves the ground ablaze.',
    upgrades: ['+25% damage', 'Lobs two skulls', '+25% damage', 'Lobs three skulls'],
  },
  {
    id: 'rush',
    faction: 'hell',
    name: 'Brimstone Rush',
    cooldown: 6.2,
    cast: 5,
    total: 24,
    text: 'Tear forward through foes, untouchable. Aim up to climb.',
    upgrades: ['+25% damage', 'Leaves a trail of fire', '+25% damage', 'Longer rush, bigger blast'],
  },
  {
    id: 'meteor',
    faction: 'hell',
    name: 'Meteor Fall',
    cooldown: 6,
    cast: 12,
    total: 30,
    text: 'Call a meteor down on the nearest foe. Its crater burns.',
    upgrades: ['+25% damage', 'Two meteors', '+25% damage', 'Three meteors'],
  },
  {
    id: 'chain',
    faction: 'hell',
    name: 'Soul Chain',
    cooldown: 5,
    cast: 8,
    total: 26,
    text: 'Hook a foe from afar and drag them to you, even through a shield.',
    upgrades: [
      '+25% damage',
      'Hook burns',
      'Longer reach',
      'Faster and stronger, goes through foes',
    ],
  },
  {
    id: 'eruption',
    faction: 'hell',
    name: 'Eruption',
    cooldown: 5,
    cast: 12,
    total: 32,
    text: 'Pillars of flame burst from the ground ahead.',
    upgrades: ['+25% damage', 'Four pillars', '+25% damage', 'Erupts on both sides'],
  },
  {
    id: 'bloodpact',
    faction: 'hell',
    name: 'Blood Pact',
    cooldown: 10,
    cast: 6,
    total: 13,
    text: 'Pay with your blood. For 5s: +25% damage, +15% speed, 8% lifesteal. Weapon hits prolong it.',
    upgrades: ['Lasts 6s', '+35% damage', 'Lasts 7s', '+50% damage'],
  },
  {
    id: 'lance',
    faction: 'heaven',
    name: 'Lances of Dawn',
    cooldown: 3.4,
    cast: 9,
    total: 24,
    text: 'Two lances rise beside you, then fly at the nearest foe by themselves.',
    upgrades: ['+25% damage', 'Three lances', '+25% damage', 'Four lances'],
  },
  {
    id: 'ascend',
    faction: 'heaven',
    name: 'Ascension',
    cooldown: 4.2,
    cast: 4,
    total: 25,
    text: 'Soar upward, striking all in your path. Press again to dive, dragging foes down into a burst of light.',
    upgrades: ['+25% damage', 'Bursts into feathers', '+25% damage', 'Higher, bigger burst'],
  },
  {
    id: 'judgment',
    faction: 'heaven',
    name: 'Judgment',
    cooldown: 6,
    cast: 12,
    total: 30,
    text: 'A beam from above walks after the nearest foe, then bursts.',
    upgrades: ['+25% damage', 'The beam walks faster', '+25% damage', 'Lasts half as long again'],
  },
  {
    id: 'halo',
    faction: 'heaven',
    name: 'Halo Throw',
    cooldown: 4.6,
    cast: 8,
    total: 22,
    text: 'Throw a halo that cuts out and back again.',
    upgrades: ['+25% damage', 'Bigger halo', 'Flies farther', 'Two halos'],
  },
  {
    id: 'aegis',
    faction: 'heaven',
    name: 'Aegis',
    cooldown: 13,
    cast: 4,
    total: 16,
    text: 'For 2s, block hits and send shots back. Bursts when it ends.',
    upgrades: ['+40% burst damage', 'Lasts 2.6s', '+40% burst damage', 'Lasts 2.8s, bigger burst'],
  },
  {
    id: 'sanctuary',
    faction: 'heaven',
    name: 'Sanctuary',
    cooldown: 12,
    cast: 10,
    total: 26,
    text: 'Push foes away and bless the ground for 4s. It heals you, mends your shield and sears foes.',
    upgrades: ['+30% healing', 'Wider circle', 'Lasts 5s', '+60% healing and damage'],
  },
];

export const SKILLS = Object.fromEntries(list.map((s) => [s.id, s])) as Record<SkillId, SkillSpec>;

export const skillsOf = (f: Faction): SkillSpec[] => list.filter((s) => s.faction === f);

/** Damage gained from levels: +25% at level 2 and again at level 4. */
export const skillPower = (level: number): number =>
  1 + (level >= 2 ? 0.25 : 0) + (level >= 4 ? 0.25 : 0);
