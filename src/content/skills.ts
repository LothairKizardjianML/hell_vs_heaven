import type { Faction } from './factions';

/** Spells that can be learned. Their order around the wheel is in `WHEEL`. */
export type HellSpell =
  | 'firebolt'
  | 'hound'
  | 'jaws'
  | 'chain'
  | 'rush'
  | 'pitch'
  | 'breath'
  | 'eruption'
  | 'bones'
  | 'bloodpact'
  | 'spite'
  | 'keg'
  | 'meteor';
export type HeavenSpell =
  | 'lance'
  | 'pane'
  | 'sanctuary'
  | 'angelus'
  | 'palm'
  | 'ascend'
  | 'judgment'
  | 'sunray'
  | 'stars'
  | 'halo'
  | 'aegis'
  | 'likeness'
  | 'cherub';

/** Spells that no one can learn. Each is made of two neighbours on the wheel. */
export type HellFusion =
  | 'howler'
  | 'kennel'
  | 'gibbet'
  | 'haul'
  | 'blackroad'
  | 'wildfire'
  | 'fumarole'
  | 'ossuary'
  | 'fleshwall'
  | 'blooddebt'
  | 'deadman'
  | 'powderstar'
  | 'golgotha';
export type HeavenFusion =
  | 'rosewindow'
  | 'chapel'
  | 'evensong'
  | 'heldnote'
  | 'rapture'
  | 'wrathday'
  | 'noon'
  | 'zodiac'
  | 'orrery'
  | 'mirrormoon'
  | 'emptyrobe'
  | 'secondself'
  | 'smallchoir';

export type SpellId = HellSpell | HeavenSpell;
export type FusionId = HellFusion | HeavenFusion;
export type SkillId = SpellId | FusionId;

export interface SkillSpec {
  id: SkillId;
  faction: Faction;
  name: string;
  /** Seconds before it can be cast again. */
  cooldown: number;
  /** Frames before the effect, and frames in total. */
  cast: number;
  total: number;
  text: string;
  /** What each rank after the first adds. Fused spells have one, the others two. */
  ranks: readonly string[];
  /** Frames for which it can be held, for spells that last as long as the button is down. */
  hold?: number;
  /** Frames after the cast in which a second press does something more. */
  again?: number;
  /** The two spells it is made of. */
  of?: readonly [SpellId, SpellId];
}

type Entry = Omit<SkillSpec, 'faction' | 'id'>;

const hell: Record<HellSpell, Entry> = {
  firebolt: {
    name: 'Molten Skull',
    cooldown: 4.2,
    cast: 9,
    total: 24,
    text: 'Lob a molten skull. It bursts and leaves the ground on fire.',
    ranks: ['Bounces twice before it breaks', 'Two small skulls leap out of the last burst'],
  },
  hound: {
    name: 'Hellhound',
    cooldown: 11.8,
    cast: 8,
    total: 24,
    text: 'Let a hound loose. It runs down the nearest foe and bites until its fire is out.',
    ranks: ['It bursts when its fire goes out', 'A second hound comes with it'],
  },
  jaws: {
    name: 'Man-Trap',
    cooldown: 6,
    cast: 8,
    total: 22,
    text: 'Throw iron jaws on the floor. They hold the first foe who steps in.',
    ranks: [
      'Three can lie in wait, and what they hold burns',
      'Sprung jaws open again by themselves',
    ],
  },
  chain: {
    name: 'Soul Chain',
    cooldown: 5,
    cast: 8,
    total: 26,
    text: 'Hook a foe from afar and drag them to you, even from behind a shield.',
    ranks: [
      'Hook a wall or a floor, and it drags you there',
      'Goes through foes, and brings them all',
    ],
  },
  rush: {
    name: 'Brimstone Rush',
    cooldown: 6,
    cast: 5,
    total: 24,
    text: 'Charge through foes, untouchable. Aim it with the arrows.',
    ranks: ['Leaves a trail of fire', 'Strike a foe, and press again to charge once more'],
  },
  pitch: {
    name: 'Pitch',
    cooldown: 5.5,
    cast: 8,
    total: 24,
    text: 'Spill a pot of pitch. Foes can hardly wade through it. Press again, or use any fire, to light it.',
    ranks: ['Throws foes into the air as it catches', 'Runs twice as far along the floor'],
    again: 420,
  },
  breath: {
    name: 'Furnace Breath',
    cooldown: 6.5,
    cast: 8,
    total: 24,
    text: 'Hold to breathe fire. You can walk meanwhile, and aim it up or down.',
    ranks: ['The ground it licks stays on fire', 'Breathe to the end, and it closes with a blast'],
    hold: 100,
  },
  eruption: {
    name: 'Eruption',
    cooldown: 5,
    cast: 12,
    total: 32,
    text: 'Strike the ground. Pillars of fire walk away from you.',
    ranks: ['They turn round and walk back', 'They walk both ways'],
  },
  bones: {
    name: 'Bone Wall',
    cooldown: 7,
    cast: 9,
    total: 25,
    text: 'Raise a wall of bone that stops foes and shots. Strike it, and the bones fly.',
    ranks: ['Another wall rises behind you', 'The bones fly by themselves when a wall falls'],
  },
  bloodpact: {
    name: 'Blood Pact',
    cooldown: 9.4,
    cast: 6,
    total: 14,
    text: 'Cut yourself. For 5s, every swing throws a sickle of your blood.',
    ranks: [
      'Sickles bring blood back to you',
      'The cut bursts, and blows that land prolong the pact',
    ],
  },
  spite: {
    name: 'Spite',
    cooldown: 5.5,
    cast: 2,
    total: 40,
    text: 'Bare your chest. Whoever strikes it is repaid from behind, threefold.',
    ranks: ['Shots are repaid as well', 'If nobody dares, your spite bursts around you'],
  },
  keg: {
    name: 'Powder Keg',
    cooldown: 4.6,
    cast: 7,
    total: 20,
    text: 'Set down a keg. Strike it to send it flying: it goes off where it lands. So does fire.',
    ranks: [
      'Two kegs, and each can set off the other',
      'Burning powder rains down around the blast',
    ],
  },
  meteor: {
    name: 'Meteor Fall',
    cooldown: 6.6,
    cast: 12,
    total: 30,
    text: 'Call a rock down on the nearest foe. Its crater burns.',
    ranks: ['Two smaller rocks follow', 'It splits, and shards skim the floor both ways'],
  },
};

const heaven: Record<HeavenSpell, Entry> = {
  lance: {
    name: 'Lances of Dawn',
    cooldown: 5,
    cast: 9,
    total: 24,
    text: 'Three lances rise over you, then fly at the nearest foe one by one.',
    ranks: ['With no foe near, they wait at your side', 'Each one turns round, and strikes again'],
  },
  pane: {
    name: 'Stained Glass',
    cooldown: 8,
    cast: 8,
    total: 22,
    text: 'Hang a pane of glass. Shots of foes break on it. Yours, and your blows, come out as three rays.',
    ranks: ['When it breaks, its shards fly at foes', 'It moves along with you'],
  },
  sanctuary: {
    name: 'Sanctuary',
    cooldown: 12,
    cast: 10,
    total: 26,
    text: 'Bless the ground for 5s. It heals you, mends your shield and sears foes.',
    ranks: ['Shots of foes hang still inside', 'The light walks with you'],
  },
  angelus: {
    name: 'Angelus',
    cooldown: 5.5,
    cast: 8,
    total: 22,
    text: 'Hang a small bell in the air. It tolls when a foe comes near, and stuns whoever hears.',
    ranks: ['It tolls three times before it falls silent', 'Your blows ring it, wherever it hangs'],
  },
  palm: {
    name: 'Open Palm',
    cooldown: 6.5,
    cast: 11,
    total: 28,
    text: 'An open hand lifts the foe before you, holds them aloft and lets them drop.',
    ranks: ['Lifts everyone within reach', 'Press again to dash them to the ground'],
    again: 90,
  },
  ascend: {
    name: 'Ascension',
    cooldown: 5.6,
    cast: 4,
    total: 25,
    text: 'Soar upward and strike whoever is above. Press again to dive in a burst of light.',
    ranks: ['Feathers fly out from the top', 'Land a dive on a foe, and you can soar at once'],
    again: 80,
  },
  judgment: {
    name: 'Judgment',
    cooldown: 6,
    cast: 12,
    total: 30,
    text: 'A beam from above walks after the nearest foe, then comes down on them.',
    ranks: ['Two beams close in from both sides', 'Press again to bring them down at once'],
    again: 110,
  },
  sunray: {
    name: 'Morning Ray',
    cooldown: 7,
    cast: 8,
    total: 24,
    text: 'Hold to shine a long ray. Turn it with up and down.',
    ranks: ['It is thrown back by walls and floors', 'Let go, and light bursts where it rested'],
    hold: 100,
  },
  stars: {
    name: 'Constellation',
    cooldown: 2.4,
    cast: 6,
    total: 16,
    text: 'Pin a star in the air, up to three. Lines of light join them, and cut whoever crosses.',
    ranks: ['Up to five stars, and the figure closes', 'The last star judges everyone inside'],
  },
  halo: {
    name: 'Halo Throw',
    cooldown: 4.6,
    cast: 8,
    total: 22,
    text: 'Throw your halo. It cuts on the way out, and on the way back.',
    ranks: [
      'Catch it, and it can be thrown again much sooner',
      'Press again to stop it in the air, spinning',
    ],
    again: 40,
  },
  aegis: {
    name: 'Aegis',
    cooldown: 8.6,
    cast: 3,
    total: 14,
    text: 'Raise a mirror for 1.2s. It throws shots back, and stuns whoever strikes it.',
    ranks: ['Each blow it turns veils you', 'All the light it caught bursts out at the end'],
  },
  likeness: {
    name: 'Likeness',
    cooldown: 5,
    cast: 3,
    total: 18,
    text: 'Step back out of yourself. Your likeness draws foes, and bursts when it is struck.',
    ranks: ['Press again to change places with it', 'Whoever strikes it is judged'],
    again: 300,
  },
  cherub: {
    name: 'Cherub',
    cooldown: 17.5,
    cast: 8,
    total: 22,
    text: 'A cherub hovers at your shoulder for 7s. It looses an arrow whenever you strike.',
    ranks: ['It takes one blow for you', 'It also shoots by itself'],
  },
};

const hellFused: Record<HellFusion, Entry> = {
  howler: {
    name: 'Howler',
    cooldown: 9,
    cast: 9,
    total: 24,
    text: 'A burning skull hunts foes along the ground, tears through them, then bursts.',
    ranks: ['Two pups leap out of the burst'],
    of: ['firebolt', 'hound'],
  },
  kennel: {
    name: 'Kennel',
    cooldown: 7.4,
    cast: 9,
    total: 24,
    text: 'Set down an iron cage. Whoever comes near lets three hounds out.',
    ranks: ['The first bite of each hound holds on'],
    of: ['hound', 'jaws'],
  },
  gibbet: {
    name: 'Gibbet',
    cooldown: 6.2,
    cast: 8,
    total: 26,
    text: 'Hook a foe, drag them in and hang them up. They stay up for three blows.',
    ranks: ['If the hook misses, it lies in wait where it fell'],
    of: ['jaws', 'chain'],
  },
  haul: {
    name: 'Drag to Hell',
    cooldown: 7,
    cast: 5,
    total: 30,
    text: 'Charge, chain up everyone you meet, and hurl them into the ground.',
    ranks: ['Press again to haul them further'],
    again: 60,
    of: ['chain', 'rush'],
  },
  blackroad: {
    name: 'Black Road',
    cooldown: 7.4,
    cast: 5,
    total: 24,
    text: 'Charge, and spill a road of burning pitch behind you. Foes stick to it.',
    ranks: ['In the end the whole road goes up'],
    of: ['rush', 'pitch'],
  },
  wildfire: {
    name: 'Wildfire',
    cooldown: 6.5,
    cast: 8,
    total: 24,
    text: 'Hold to spew burning pitch. It goes on burning wherever it lands.',
    ranks: ['It clings to foes, slows them and burns to the bone'],
    hold: 110,
    of: ['pitch', 'breath'],
  },
  fumarole: {
    name: 'Fumarole',
    cooldown: 11.4,
    cast: 12,
    total: 30,
    text: 'Open a vent under the nearest foe. For 5s it breathes fire, and blows them off their feet.',
    ranks: ['It spits burning rocks between breaths'],
    of: ['breath', 'eruption'],
  },
  ossuary: {
    name: 'Ossuary',
    cooldown: 6.6,
    cast: 12,
    total: 32,
    text: 'Ribs burst from the ground one after another. The last ones stay up as a wall.',
    ranks: ['They run both ways, and shut you in'],
    of: ['eruption', 'bones'],
  },
  fleshwall: {
    name: 'Hungry Wall',
    cooldown: 10,
    cast: 9,
    total: 25,
    text: 'Raise a wall of flesh. It bites whoever comes near, and feeds you.',
    ranks: ['It crawls after its food'],
    of: ['bones', 'bloodpact'],
  },
  blooddebt: {
    name: 'Blood Debt',
    cooldown: 15.5,
    cast: 5,
    total: 13,
    text: 'For 1.7s nothing stops or hurts you. Then half of it comes due, and foes are paid the whole in sickles.',
    ranks: ['Slay a foe or launch a rival meanwhile, and your half is forgiven'],
    of: ['bloodpact', 'spite'],
  },
  deadman: {
    name: "Dead Man's Fuse",
    cooldown: 7.5,
    cast: 2,
    total: 42,
    text: 'Bare your chest. Whoever strikes you finds a lit keg there, and you behind them.',
    ranks: ['If nobody strikes, you leap back and leave the keg'],
    of: ['spite', 'keg'],
  },
  powderstar: {
    name: 'Powder Star',
    cooldown: 6.6,
    cast: 12,
    total: 30,
    text: 'A star of black powder falls, and throws out four kegs that go off in turn.',
    ranks: ['The kegs roll toward foes'],
    of: ['keg', 'meteor'],
  },
  golgotha: {
    name: 'Golgotha',
    cooldown: 8.5,
    cast: 13,
    total: 32,
    text: 'A skull as big as a house drops on the nearest foe, then rolls on.',
    ranks: ['Walls and ledges send it rolling back'],
    of: ['meteor', 'firebolt'],
  },
};

const heavenFused: Record<HeavenFusion, Entry> = {
  rosewindow: {
    name: 'Rose Window',
    cooldown: 11.8,
    cast: 10,
    total: 26,
    text: 'A round window opens above you. Shots break on it, and lances pour out for 3s.',
    ranks: ['The last lance judges whoever it strikes'],
    of: ['lance', 'pane'],
  },
  chapel: {
    name: 'Glass Chapel',
    cooldown: 12,
    cast: 10,
    total: 26,
    text: 'Holy ground between two panes of glass. It heals you, and whatever you send out comes out threefold.',
    ranks: ['At the end both panes burst outward'],
    of: ['pane', 'sanctuary'],
  },
  evensong: {
    name: 'Evensong',
    cooldown: 13.5,
    cast: 10,
    total: 26,
    text: 'A bell swings over holy ground. Every toll heals you and throws foes back.',
    ranks: ['Bell and ground go where you go'],
    of: ['sanctuary', 'angelus'],
  },
  heldnote: {
    name: 'Held Note',
    cooldown: 5.4,
    cast: 8,
    total: 24,
    text: 'Hang a bell. When it tolls, everyone in earshot floats up and stays there.',
    ranks: ['As the note ends, they are dashed to the ground'],
    of: ['angelus', 'palm'],
  },
  rapture: {
    name: 'Rapture',
    cooldown: 7,
    cast: 5,
    total: 27,
    text: 'Rise, and take everyone around you along. Press again to cast them down.',
    ranks: ['Where they come down, the ground bursts with light'],
    again: 80,
    of: ['palm', 'ascend'],
  },
  wrathday: {
    name: 'Day of Wrath',
    cooldown: 9.4,
    cast: 4,
    total: 27,
    text: 'Rise on a beam of light. From the top, three more come down on foes. Press again to dive.',
    ranks: ['A great beam follows your dive'],
    again: 80,
    of: ['ascend', 'judgment'],
  },
  noon: {
    name: 'High Noon',
    cooldown: 6.6,
    cast: 10,
    total: 28,
    text: 'Hold to call the sun down. Its beam goes where you steer it.',
    ranks: ['Let go, and it bursts. The longer you held, the harder'],
    hold: 130,
    of: ['judgment', 'sunray'],
  },
  zodiac: {
    name: 'Zodiac',
    cooldown: 9,
    cast: 11,
    total: 28,
    text: 'Five stars surround the nearest foe. A ray leaps from one to the next, then all of it bursts.',
    ranks: ['The stars follow their prey'],
    of: ['sunray', 'stars'],
  },
  orrery: {
    name: 'Orrery',
    cooldown: 5,
    cast: 7,
    total: 20,
    text: 'Pin a star, and a halo circles it. A line of light joins two of them.',
    ranks: ['The halos swing wider and wider'],
    of: ['stars', 'halo'],
  },
  mirrormoon: {
    name: 'Mirror Moon',
    cooldown: 13,
    cast: 6,
    total: 18,
    text: 'A mirror circles you for 6s. It cuts foes and sends shots back. Press again to throw it.',
    ranks: ['Two moons'],
    again: 360,
    of: ['halo', 'aegis'],
  },
  emptyrobe: {
    name: 'Empty Robe',
    cooldown: 4,
    cast: 2,
    total: 40,
    text: 'Leave only your robe standing. Whoever strikes it is bound in light, with you behind them.',
    ranks: ['The robe bursts, and judges them'],
    of: ['aegis', 'likeness'],
  },
  secondself: {
    name: 'Second Self',
    cooldown: 10.5,
    cast: 8,
    total: 22,
    text: 'For 9s your likeness stands on the other side of your foe, and strikes when you strike.',
    ranks: ['Press again to change places with it'],
    again: 540,
    of: ['likeness', 'cherub'],
  },
  smallchoir: {
    name: 'Small Choir',
    cooldown: 11,
    cast: 9,
    total: 24,
    text: 'Three cherubs circle you for 8s. When you strike, one of them throws a lance.',
    ranks: ['Before they leave, each throws itself at a foe'],
    of: ['cherub', 'lance'],
  },
};

const entries = (side: Faction, table: Record<string, Entry>): [string, SkillSpec][] =>
  Object.entries(table).map(([id, s]) => [id, { ...s, id: id as SkillId, faction: side }]);

export const SKILLS = Object.fromEntries([
  ...entries('hell', hell),
  ...entries('heaven', heaven),
  ...entries('hell', hellFused),
  ...entries('heaven', heavenFused),
]) as Record<SkillId, SkillSpec>;

/** The spells of each side in a ring. Every one of them fuses with the two beside it. */
export const WHEEL: Record<Faction, readonly SpellId[]> = {
  hell: Object.keys(hell) as HellSpell[],
  heaven: Object.keys(heaven) as HeavenSpell[],
};
/** The fusion between each spell of the wheel and the next. */
export const FUSED: Record<Faction, readonly FusionId[]> = {
  hell: Object.keys(hellFused) as HellFusion[],
  heaven: Object.keys(heavenFused) as HeavenFusion[],
};

export const SKILL_IDS = Object.keys(SKILLS) as SkillId[];
/** What a side can learn. */
export const skillsOf = (f: Faction): SkillSpec[] => WHEEL[f].map((id) => SKILLS[id]);

export const isFused = (id: SkillId): id is FusionId => SKILLS[id].of !== undefined;
/** The last rank of a spell. */
export const topRank = (id: SkillId): number => SKILLS[id].ranks.length + 1;
/** Rank that two spells need before they can be fused, which is the last one of either. */
export const RIPE = 3;

/** What a spell can be fused with, and into what. Fused ones go no further. */
export function matesOf(id: SkillId): { with: SpellId; makes: FusionId }[] {
  return FUSED[SKILLS[id].faction].flatMap((f) => {
    const [a, b] = SKILLS[f].of!;
    return a === id ? [{ with: b, makes: f }] : b === id ? [{ with: a, makes: f }] : [];
  });
}

/** What two spells become together, if anything. */
export const fusionOf = (a: SkillId, b: SkillId): FusionId | null =>
  matesOf(a).find((m) => m.with === b)?.makes ?? null;
