import type { Faction } from './factions';

export type PassiveId =
  | 'might'
  | 'vigor'
  | 'swift'
  | 'precision'
  | 'leech'
  | 'haste'
  | 'wings'
  | 'guard'
  | 'brand'
  | 'force'
  | 'dashing'
  | 'fortune';

export interface PassiveSpec {
  id: PassiveId;
  name: Record<Faction, string>;
  max: number;
  /** One text, or one for each side where they differ. */
  text: string | Record<Faction, string>;
}

const passives: PassiveSpec[] = [
  { id: 'might', name: { hell: 'Wrath', heaven: 'Zeal' }, max: 5, text: '+12% damage' },
  {
    id: 'vigor',
    name: { hell: 'Thick Hide', heaven: 'Divine Vigor' },
    max: 5,
    text: '+20 health, harder to launch',
  },
  {
    id: 'swift',
    name: { hell: 'Hellhound Legs', heaven: 'Tailwind' },
    max: 4,
    text: '+7% move speed. Blows struck at a run deal +8%',
  },
  {
    id: 'precision',
    name: { hell: 'Cruelty', heaven: 'Insight' },
    max: 5,
    text: '+7% crit chance',
  },
  {
    id: 'leech',
    name: { hell: 'Blood Feast', heaven: 'Communion' },
    max: 4,
    text: '+3% lifesteal',
  },
  {
    id: 'haste',
    name: { hell: 'Impatience', heaven: 'Devotion' },
    max: 5,
    text: '-8% skill cooldowns',
  },
  {
    id: 'wings',
    name: { hell: 'Bat Wings', heaven: 'Third Wing' },
    max: 2,
    text: '+1 air jump. Air jumps strike foes below',
  },
  {
    id: 'guard',
    name: { hell: 'Bone Plate', heaven: 'Blessed Mail' },
    max: 5,
    text: '-7% damage taken',
  },
  {
    id: 'brand',
    name: { hell: 'Hellbrand', heaven: 'Holy Mark' },
    max: 3,
    text: {
      hell: 'Weapon hits burn. More ranks burn hotter',
      heaven: 'Weapon hits mark foes. More ranks, harsher verdicts',
    },
  },
  {
    id: 'force',
    name: { hell: 'Brutality', heaven: 'Smiting' },
    max: 5,
    text: '+8% launch power. Thrown monsters crash harder',
  },
  {
    id: 'dashing',
    name: { hell: 'Smokestep', heaven: 'Lightstep' },
    max: 3,
    text: '-18% dash cooldown, dash cuts foes',
  },
  {
    id: 'fortune',
    name: { hell: 'Greed', heaven: 'Providence' },
    max: 3,
    text: '+20% coins and experience',
  },
];

export const PASSIVES = Object.fromEntries(passives.map((p) => [p.id, p])) as Record<
  PassiveId,
  PassiveSpec
>;
export const PASSIVE_IDS = passives.map((p) => p.id);

export const passiveText = (id: PassiveId, f: Faction): string => {
  const { text } = PASSIVES[id];
  return typeof text === 'string' ? text : text[f];
};

export type OathId = 'execution' | 'contagion' | 'bulwark' | 'phantom' | 'skyfall' | 'hunger';

export interface OathSpec {
  id: OathId;
  name: string;
  text: string;
  /** The two passives it takes, and how many ranks of each. */
  needs: readonly [readonly [PassiveId, number], readonly [PassiveId, number]];
}

/** Powers sworn by themselves once two passives that belong together are owned. */
export const OATHS: readonly OathSpec[] = [
  {
    id: 'execution',
    name: 'Execution',
    text: 'Critical hits deal 25% more damage.',
    needs: [
      ['might', 2],
      ['precision', 2],
    ],
  },
  {
    id: 'contagion',
    name: 'Contagion',
    text: 'Your hits deal 10% more to burning or marked foes.',
    needs: [
      ['leech', 2],
      ['brand', 1],
    ],
  },
  {
    id: 'bulwark',
    name: 'Bulwark',
    text: 'Your shield loses 40% less. Blocked blows hurt back.',
    needs: [
      ['vigor', 2],
      ['guard', 2],
    ],
  },
  {
    id: 'phantom',
    name: 'Phantom',
    text: 'The first weapon hit within 1s of a dash deals +40%.',
    needs: [
      ['swift', 2],
      ['dashing', 1],
    ],
  },
  {
    id: 'skyfall',
    name: 'Skyfall',
    text: 'Weapon hits in the air deal +25%.',
    needs: [
      ['wings', 1],
      ['force', 2],
    ],
  },
  {
    id: 'hunger',
    name: 'Hunger',
    text: 'Skill hits take 0.4s off your cooldowns.',
    needs: [
      ['haste', 2],
      ['fortune', 1],
    ],
  },
];

/** The oath a passive belongs to. */
export const oathOf = (id: PassiveId): OathSpec =>
  OATHS.find((o) => o.needs.some(([p]) => p === id))!;

/** Small upgrades without a limit, offered once a pool of cards runs dry. */
export type MasteryId = 'power' | 'body' | 'focus';

export const MASTERIES: Record<MasteryId, { name: string; text: string; icon: PassiveId }> = {
  power: { name: 'Mastery of Power', text: '+3% damage', icon: 'might' },
  body: { name: 'Mastery of Body', text: '+8 health, a bit harder to launch', icon: 'vigor' },
  focus: { name: 'Mastery of Focus', text: '-2% skill cooldowns', icon: 'haste' },
};
export const MASTERY_IDS = Object.keys(MASTERIES) as MasteryId[];

export type RelicId =
  | 'ember'
  | 'horn'
  | 'fang'
  | 'hourglass'
  | 'bell'
  | 'boots'
  | 'mirror'
  | 'echo'
  | 'thorns'
  | 'feather'
  | 'titan'
  | 'glass'
  | ForgedRelicId;

/** Made of two relics. Each does what both of them did, and a little more. */
export type ForgedRelicId = 'cataclysm' | 'crown' | 'moth' | 'choir' | 'lasthour' | 'colossus';

export interface RelicSpec {
  id: RelicId;
  name: string;
  rarity: number;
  text: string;
  /** The two relics that forge it, for those that never drop. */
  of?: readonly [RelicId, RelicId];
}

const relics: RelicSpec[] = [
  { id: 'ember', name: 'Bursting Heart', rarity: 2, text: 'Heavy hits set off an explosion.' },
  {
    id: 'horn',
    name: "Martyr's Horn",
    rarity: 1,
    text: 'After you take a hit, your next heavy hit within 4s deals +50%.',
  },
  { id: 'fang', name: 'Vampire Fang', rarity: 0, text: 'Every 8th hit restores health.' },
  {
    id: 'hourglass',
    name: 'Cracked Hourglass',
    rarity: 2,
    text: 'Heavy hits take 2.5s off your cooldowns.',
  },
  { id: 'bell', name: 'Storm Bell', rarity: 2, text: 'Every 7th hit calls down lightning.' },
  {
    id: 'boots',
    name: 'Meteor Boots',
    rarity: 0,
    text: 'Slams and fast falls land with a shockwave.',
  },
  { id: 'mirror', name: 'Mirror Shard', rarity: 1, text: 'Dashing through shots sends them back.' },
  {
    id: 'echo',
    name: 'Echo Blade',
    rarity: 3,
    text: 'Forward heavy swings and third combo hits throw a cutting wave.',
  },
  {
    id: 'thorns',
    name: 'Crown of Thorns',
    rarity: 0,
    text: 'Whoever hurts you takes a third of it.',
  },
  {
    id: 'feather',
    name: 'Weightless Feather',
    rarity: 0,
    text: '+1 air dash. Air dashes loose a feather at the nearest foe.',
  },
  {
    id: 'titan',
    name: 'Titan Marrow',
    rarity: 1,
    text: '+15% damage, harder to launch, a bit slower.',
  },
  { id: 'glass', name: 'Glass Idol', rarity: 3, text: '+30% damage dealt, +15% damage taken.' },
  {
    id: 'cataclysm',
    name: 'Cataclysm Core',
    rarity: 4,
    text: 'Heavy hits explode, slams and fast falls send out a shockwave. +8% launch power.',
    of: ['ember', 'boots'],
  },
  {
    id: 'crown',
    name: 'Crown of the Leech',
    rarity: 4,
    text: 'Every 8th hit heals, whoever hurts you takes a third of it. +3% lifesteal.',
    of: ['fang', 'thorns'],
  },
  {
    id: 'moth',
    name: 'Silver Moth',
    rarity: 4,
    text: 'Dashes send shots back, air dashes loose a feather. +1 air dash, +8% move speed.',
    of: ['mirror', 'feather'],
  },
  {
    id: 'choir',
    name: 'Thunder Choir',
    rarity: 4,
    text: 'Every 7th hit calls lightning, big swings throw a cutting wave. +8% crit chance.',
    of: ['bell', 'echo'],
  },
  {
    id: 'lasthour',
    name: 'The Last Hour',
    rarity: 4,
    text: 'Heavy hits cut cooldowns, and deal +50% after you are hit. -10% skill cooldowns.',
    of: ['horn', 'hourglass'],
  },
  {
    id: 'colossus',
    name: 'Glass Colossus',
    rarity: 4,
    text: '+45% damage dealt, harder to launch, a bit slower. +7% damage taken.',
    of: ['titan', 'glass'],
  },
];

export const RELICS = Object.fromEntries(relics.map((r) => [r.id, r])) as Record<
  RelicId,
  RelicSpec
>;
/** Those that can be found. */
export const RELIC_IDS = relics.filter((r) => !r.of).map((r) => r.id);
export const FORGED_RELICS = relics.filter((r) => r.of);
