import { ArenaMatch, COUNTDOWN, STOCKS, SUDDEN_DEATH } from './arena';
import { newBuild, type Build, type SkillSlot } from './build';
import { SHIELD } from './combat';
import { CpuBrain } from './cpu';
import { Puppet, type Act } from './puppet';
import type { Difficulty } from './run';
import { DECREES, DECREE_IDS, type Decree } from '../content/decrees';
import { FACTIONS, otherFaction, type Faction } from '../content/factions';
import { RITES, RITE_IDS, riteText, seasoned, suits, type RiteId } from '../content/rites';
import { FUSED, SKILLS, WHEEL, isFused, skillsOf, topRank, type SkillId } from '../content/skills';
import { STAGES } from '../content/stages';
import { ARSENAL, ULTIMATE, weaponName, weaponText, type Weapon } from '../content/weapons';
import { Rng } from '../core/rng';

export type Foe = Exclude<Act, 'hop'> | Difficulty;
/** What becomes of the damage the foe takes. */
export type Wounds = 'pile' | 'none' | 'heavy';

/** Everything that can be tried out. */
export interface Setup {
  faction: Faction;
  /** The four weapons of a side, then the same four forged. */
  arm: number;
  skills: SkillSlot[];
  /** A rite that every spell bears if it can. */
  rite: RiteId | null;
  decree: Decree | null;
  /** Index into STAGES. */
  stage: number;
  foe: Foe;
  wounds: Wounds;
  /** Whether spells are always ready. */
  ready: boolean;
}

export const newSetup = (faction: Faction): Setup => {
  // Two neighbours of the wheel, and what they become together.
  const ids: SkillId[] = [WHEEL[faction][0], WHEEL[faction][1], FUSED[faction][0]];
  return {
    faction,
    arm: 0,
    skills: ids.map((id) => ({ id, rank: topRank(id) })),
    rite: null,
    decree: null,
    stage: 0,
    foe: 'stand',
    wounds: 'pile',
    ready: true,
  };
};

const FOES: Record<Foe, { name: string; text: string }> = {
  stand: { name: 'Stands still', text: 'A dummy that walks back to the middle.' },
  guard: { name: 'Blocks', text: 'A dummy behind its shield. Break it, or hook it out.' },
  swing: { name: 'Swings', text: 'A dummy that comes up and swings now and then.' },
  easy: {
    name: 'Computer, easy',
    text: 'A real opponent with three spells, for as long as you like.',
  },
  normal: {
    name: 'Computer, normal',
    text: 'A real opponent with three spells, for as long as you like.',
  },
  hard: {
    name: 'Computer, hard',
    text: 'A real opponent with three spells, for as long as you like.',
  },
};
const WOUNDS: Record<Wounds, { name: string; text: string }> = {
  pile: { name: 'Piles up', text: 'As in a duel: the more damage, the farther it flies.' },
  none: { name: 'Stays at 0%', text: 'It never flies far, so combos are easy to try.' },
  heavy: { name: 'Stays at 120%', text: 'Any strong blow sends it off the screen.' },
};
const FORGED_FROM = 4;

const weaponOf = (s: Setup): Weapon => ({
  cls: ARSENAL[s.faction][s.arm % FORGED_FROM],
  rarity: s.arm >= FORGED_FROM ? ULTIMATE : 0,
  affixes: [],
});

/** The next entry of a list in either direction, coming round at its ends. */
function turn<T>(list: readonly T[], now: T, dir: number): T {
  return list[(list.indexOf(now) + dir + list.length) % list.length];
}

export interface Row {
  label: string;
  value(s: Setup): string;
  /** What the value does. */
  text(s: Setup): string;
  /** Moves on to the next value, or back to the one before. */
  turn(s: Setup, dir: number): void;
}

const nameOf = (id: SkillId): string => SKILLS[id].name;

const spellRows = (i: number): Row[] => [
  {
    label: `Spell ${i + 1}`,
    value: (s) => nameOf(s.skills[i].id),
    text({ skills }) {
      const { text, of } = SKILLS[skills[i].id];
      return of ? `${of.map(nameOf).join(' + ')}: ${text}` : text;
    },
    turn(s, dir) {
      const others = s.skills.filter((_, k) => k !== i).map((o) => o.id);
      // Each spell of the wheel is followed by what it becomes with the next one.
      const all = WHEEL[s.faction].flatMap((id, k): SkillId[] => [id, FUSED[s.faction][k]]);
      const free = all.filter((id) => !others.includes(id));
      const id = turn(free, s.skills[i].id, dir);
      s.skills[i] = { id, rank: topRank(id) };
    },
  },
  {
    label: 'Rank',
    value: ({ skills }) => `${skills[i].rank} of ${topRank(skills[i].id)}`,
    text({ skills }) {
      const { id, rank } = skills[i];
      const learned = SKILLS[id].ranks.slice(0, rank - 1);
      return learned.length ? `${learned.join('. ')}.` : 'As it is when you first learn it.';
    },
    turn({ skills }, dir) {
      const slot = skills[i];
      slot.rank = ((slot.rank - 1 + dir + topRank(slot.id)) % topRank(slot.id)) + 1;
    },
  },
];

/** The board, from top to bottom. */
export const ROWS: readonly Row[] = [
  {
    label: 'Side',
    value: (s) => FACTIONS[s.faction].name,
    text: (s) => FACTIONS[s.faction].traitText,
    turn(s) {
      const { decree, stage, foe, wounds, ready } = s;
      const kept = { decree, stage, foe, wounds, ready };
      Object.assign(s, newSetup(otherFaction(s.faction)), kept);
    },
  },
  {
    label: 'Weapon',
    value: (s) => weaponName(weaponOf(s)),
    text: (s) => weaponText(weaponOf(s)),
    turn: (s, dir) => void (s.arm = (s.arm + dir + 2 * FORGED_FROM) % (2 * FORGED_FROM)),
  },
  ...[0, 1, 2].flatMap(spellRows),
  {
    label: 'Rite',
    value: (s) => (s.rite ? RITES[s.rite].name : 'None'),
    text: (s) =>
      s.rite
        ? `${riteText(s.rite, s.faction)} Only for fused spells it suits, at their last rank.`
        : 'Fused spells at their last rank can bear rites, which change how they are cast.',
    turn: (s, dir) => void (s.rite = turn([null, ...RITE_IDS], s.rite, dir)),
  },
  {
    label: 'Recharge',
    value: (s) => (s.ready ? 'At once' : 'As in a duel'),
    text: (s) =>
      s.ready ? 'Your spells are always ready.' : 'Your spells take their usual time to return.',
    turn: (s) => void (s.ready = !s.ready),
  },
  {
    label: 'Decree',
    value: (s) => (s.decree ? DECREES[s.decree].name : 'None'),
    text: (s) => (s.decree ? DECREES[s.decree].text : 'The usual rules, as in a first round.'),
    turn: (s, dir) => void (s.decree = turn([null, ...DECREE_IDS], s.decree, dir)),
  },
  {
    label: 'Stage',
    value: (s) => STAGES[s.stage].name,
    text: (s) => `${STAGES[s.stage].note ?? 'Nothing here but you two'}.`,
    turn: (s, dir) => void (s.stage = (s.stage + dir + STAGES.length) % STAGES.length),
  },
  {
    label: 'Opponent',
    value: (s) => FOES[s.foe].name,
    text: (s) => FOES[s.foe].text,
    turn: (s, dir) => void (s.foe = turn(Object.keys(FOES) as Foe[], s.foe, dir)),
  },
  {
    label: 'Its damage',
    value: (s) => WOUNDS[s.wounds].name,
    text: (s) => WOUNDS[s.wounds].text,
    turn: (s, dir) => void (s.wounds = turn(Object.keys(WOUNDS) as Wounds[], s.wounds, dir)),
  },
];

/** Whether a row holds a fused spell, which is shown in a colour of its own. */
export const isFusedRow = (r: Row, s: Setup): boolean =>
  r.label.startsWith('Spell') && s.skills.some((o) => isFused(o.id) && nameOf(o.id) === r.value(s));

const LEVEL = 10;

function champion(s: Setup): Build {
  return {
    ...newBuild(s.faction),
    level: LEVEL,
    weapon: weaponOf(s),
    skills: s.skills.map((o) => ({
      ...o,
      ...(s.rite && seasoned(o) && suits(s.rite, o.id) && { rites: [s.rite] }),
    })),
  };
}

function opponent(s: Setup, rng: Rng): Build {
  const side = otherFaction(s.faction);
  const ids = rng.shuffle([...skillsOf(side)]).slice(0, 3);
  return {
    ...newBuild(side),
    level: LEVEL,
    weapon: { cls: rng.pick(ARSENAL[side]), rarity: 0, affixes: [] },
    skills: ids.map(({ id }) => ({ id, rank: 2 })),
  };
}

/** A duel that never ends, to try out whatever the board says. */
export class Sandbox {
  readonly match: ArenaMatch;
  private readonly puppet = new Puppet();
  private readonly brain: CpuBrain | null;

  constructor(
    readonly setup: Setup,
    seed: number,
  ) {
    const rng = new Rng(seed);
    this.match = new ArenaMatch(
      STAGES[setup.stage],
      [champion(setup), opponent(setup, rng)],
      seed,
      setup.decree,
    );
    this.match.t = COUNTDOWN;
    const { foe } = setup;
    this.brain =
      foe === 'easy' || foe === 'normal' || foe === 'hard' ? new CpuBrain(foe, rng.fork()) : null;
  }

  /** True while the dummy is about to swing. */
  get warning(): boolean {
    return this.setup.foe === 'swing' && this.puppet.warning;
  }

  step(input: number): void {
    const { match, setup } = this;
    const { world } = match;
    const [me, foe] = world.fighters;
    // Lives come back in time, so nobody ever wins, and the arena never grows impatient.
    if (me.stocks <= 1 || foe.stocks <= 1) me.stocks = foe.stocks = STOCKS;
    if (match.t >= COUNTDOWN + SUDDEN_DEATH) match.t = COUNTDOWN;
    if (setup.ready) me.cd = me.cd.map(() => 0);
    if (setup.wounds !== 'pile') foe.percent = setup.wounds === 'none' ? 0 : 120;
    if (setup.foe === 'guard' && foe.state === 'shield') foe.shield += SHIELD.drain;
    const theirs = this.brain
      ? this.brain.think(world, foe)
      : this.puppet.think(world, me, foe, setup.foe as Act);
    match.step([input, theirs]);
  }
}
