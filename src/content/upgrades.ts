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
  | 'spurs'
  | 'wing'
  | 'heart'
  | 'plate'
  | 'die'
  | 'purse'
  | 'smoke'
  | 'quill'
  | ForgedRelicId;

/** Made of two relics. Each does what both of them did, and a little more. */
export type ForgedRelicId =
  | 'cataclysm'
  | 'crown'
  | 'moth'
  | 'choir'
  | 'lasthour'
  | 'colossus'
  | 'palehorse'
  | 'keep'
  | 'raven'
  | 'gambler';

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
    id: 'spurs',
    name: "Rider's Spurs",
    rarity: 1,
    text: '+8% move speed. Blows struck at a run deal +25%.',
  },
  {
    id: 'wing',
    name: 'Torn Wing',
    rarity: 1,
    text: '+1 air jump. Air jumps strike foes below.',
  },
  { id: 'heart', name: 'Ox Heart', rarity: 1, text: '+45 health, harder to launch.' },
  {
    id: 'plate',
    name: 'Bone Plate',
    rarity: 1,
    text: '-12% damage taken. Your shield loses 40% less.',
  },
  {
    id: 'die',
    name: 'Loaded Die',
    rarity: 2,
    text: '+15% crit chance. Critical hits deal 25% more.',
  },
  {
    id: 'purse',
    name: "Miser's Purse",
    rarity: 0,
    text: '+40% coins. The slain leave things behind more often.',
  },
  {
    id: 'smoke',
    name: 'Smoke Vial',
    rarity: 2,
    text: 'Dashes come back sooner and cut foes. The first blow after one deals +40%.',
  },
  { id: 'quill', name: 'Black Quill', rarity: 2, text: '-15% spell cooldowns.' },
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
    text: 'Heavy hits cut cooldowns, and deal +50% after you are hit. -10% spell cooldowns.',
    of: ['horn', 'hourglass'],
  },
  {
    id: 'colossus',
    name: 'Glass Colossus',
    rarity: 4,
    text: '+45% damage dealt, harder to launch, a bit slower. +7% damage taken.',
    of: ['titan', 'glass'],
  },
  {
    id: 'palehorse',
    name: 'Pale Horse',
    rarity: 4,
    text: '+12% move speed. Dashes cut foes and come back sooner. Harder blows at a run and after a dash.',
    of: ['spurs', 'smoke'],
  },
  {
    id: 'keep',
    name: 'Walking Keep',
    rarity: 4,
    text: '+70 health, -18% damage taken, harder to launch. Your shield loses 40% less.',
    of: ['heart', 'plate'],
  },
  {
    id: 'raven',
    name: "Raven's Will",
    rarity: 4,
    text: '-22% spell cooldowns. +1 air jump, and air jumps strike foes below.',
    of: ['wing', 'quill'],
  },
  {
    id: 'gambler',
    name: "Gambler's Skull",
    rarity: 4,
    text: '+22% crit chance, critical hits deal 25% more. +40% coins, and more is left behind.',
    of: ['purse', 'die'],
  },
];

export const RELICS = Object.fromEntries(relics.map((r) => [r.id, r])) as Record<
  RelicId,
  RelicSpec
>;
/** Those that can be found. */
export const RELIC_IDS = relics.filter((r) => !r.of).map((r) => r.id);
export const FORGED_RELICS = relics.filter((r) => r.of);
