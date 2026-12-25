import { ArenaMatch, COUNTDOWN, STOCKS } from './arena';
import { openBag, stepBag, type BagView } from './bag';
import { newBuild, unionsOf } from './build';
import { SHIELD } from './combat';
import { refreshStats } from './fighter';
import { UNION_PRICE, forgePrice, describeItem, fusionsOf } from './items';
import { Puppet, type Act } from './puppet';
import { sayStep } from './routes';
import { spawnSoul } from './soul';
import type { Fighter, GameEvent } from './entities';
import type { Faction } from '../content/factions';
import { FORGED_ARMS } from '../content/forge';
import { RIPE, SKILLS, WHEEL } from '../content/skills';
import { ROUTES } from '../content/movesets';
import { STAGES } from '../content/stages';
import { ARSENAL } from '../content/weapons';
import { B, type ButtonName } from '../core/buttons';

interface Moment {
  me: Fighter;
  dummy: Fighter;
  /** What happened this frame. */
  events: readonly GameEvent[];
  /** Frames the player has spent on the current try. */
  memory: Record<string, number>;
}

export interface Lesson {
  title: string;
  /** Names in braces turn into the player's own buttons. */
  text: string;
  /** Times it has to be done. */
  goal: number;
  /** What the dummy does meanwhile. */
  dummy: Act;
  only?: Faction;
  /** Whether a lost soul drifts by. */
  soul?: boolean;
  /** What there is to fuse: the relic that fits the player's weapon, or two spells. */
  gift?: 'relic' | 'spells';
  /** Damage the dummy already carries. */
  percent?: number;
  /** Whether it was done this frame. */
  done(m: Moment): boolean;
}

const by = (m: Moment, type: GameEvent['type'], f: Fighter): boolean =>
  m.events.some((e) => e.type === type && e.id === f.id);

/** True when the player's current swing just hit the dummy. */
const landed = (m: Moment, ...moves: string[]): boolean =>
  m.me.state === 'attack' && moves.includes(m.me.move) && by(m, 'hit', m.dummy);

/** True on the first frame that `now` holds, so one long action counts once. */
function once(m: Moment, now: boolean): boolean {
  const before = m.memory.on === 1;
  m.memory.on = now ? 1 : 0;
  return now && !before;
}

/** A string of the weapon that a side starts with, to be landed blow by blow. */
function stringLesson(only: Faction, n: number, text: string): Lesson {
  const { name, steps } = ROUTES[ARSENAL[only][0]][n];
  return {
    title: name,
    text: `${steps.map(sayStep).join(', ')}. ${text}`,
    goal: 1,
    dummy: 'stand',
    only,
    done(m) {
      const { me, memory } = m;
      if (!by(m, 'hit', m.dummy) || me.state !== 'attack') return false;
      const at = memory.step ?? 0;
      memory.step = me.move === steps[at] ? at + 1 : me.move === steps[0] ? 1 : 0;
      return memory.step === steps.length;
    },
  };
}

export const LESSONS: readonly Lesson[] = [
  {
    title: 'Jump twice',
    text: 'Press {Jump}, then {Jump} again in the air. Hold it to go higher.',
    goal: 2,
    dummy: 'stand',
    done: (m) => by(m, 'airjump', m.me),
  },
  {
    title: 'Combo',
    text: 'Walk up to the dummy and press {Attack} three times. The third hit sends it flying.',
    goal: 2,
    dummy: 'stand',
    done: (m) => landed(m, 'light3'),
  },
  {
    title: 'Aim upward',
    text: 'Hold {Up} and press {Attack} under the hopping dummy. Every direction has its own attack.',
    goal: 2,
    dummy: 'hop',
    done: (m) => landed(m, 'up', 'airUp'),
  },
  ...(['hell', 'heaven'] as const).flatMap((side) => [
    stringLesson(side, 0, 'Press each as the one before lands.'),
    stringLesson(side, 2, 'Three different blows open the last one.'),
  ]),
  {
    title: 'Heavy attack',
    text: 'Hold {Heavy} until you flash, and hit the dummy. Heavy hits win fights.',
    goal: 1,
    dummy: 'stand',
    done(m) {
      if (by(m, 'charge', m.me)) m.memory.full = 1;
      if (m.me.state !== 'attack') m.memory.full = 0;
      return m.memory.full === 1 && landed(m, 'heavy', 'heavyUp');
    },
  },
  {
    title: 'Dash',
    text: 'Press {Dash} with a direction. Nothing can hit you while you dash, even in the air.',
    goal: 3,
    dummy: 'stand',
    done: (m) => by(m, 'dash', m.me),
  },
  {
    title: 'Block',
    text: 'Hold {Block} on the ground when the dummy swings. The bubble shrinks as it is used.',
    goal: 2,
    dummy: 'swing',
    done: (m) => by(m, 'guard', m.me) || by(m, 'parry', m.me),
  },
  {
    title: 'Perfect block',
    text: 'Press {Block} just before the hit lands. It costs nothing and staggers the attacker.',
    goal: 1,
    dummy: 'swing',
    done: (m) => by(m, 'parry', m.me),
  },
  {
    title: 'Break a shield',
    text: 'The dummy is blocking. Hit it until the bubble breaks. {Heavy} hurts it most.',
    goal: 1,
    dummy: 'guard',
    done: (m) => by(m, 'shatter', m.dummy),
  },
  {
    title: 'Cast a spell',
    text: 'Press {Skill1}. Spells need time to recharge. You learn up to three of them in phase 1.',
    goal: 2,
    dummy: 'stand',
    done: (m) => by(m, 'cast', m.me),
  },
  {
    title: 'Eruption',
    text: 'Set the dummy on fire with {Skill1}, then hit it with {Heavy}.',
    goal: 2,
    dummy: 'stand',
    only: 'hell',
    done: (m) => by(m, 'rupture', m.dummy),
  },
  {
    title: 'Three marks',
    text: 'Hits of spells leave marks. Land {Skill1} until the third one smites.',
    goal: 2,
    dummy: 'stand',
    only: 'heaven',
    done: (m) => m.events.some((e) => e.type === 'explode' && e.tag === 'verdict'),
  },
  {
    title: 'Fuse two items',
    text: 'Open your bag with {Bag}, move {Down} and fuse with {Attack}.',
    goal: 1,
    dummy: 'stand',
    gift: 'relic',
    done: (m) => m.memory.fused === 1,
  },
  {
    title: 'Fuse two spells',
    text: 'You know two spells that belong together. Open your bag with {Bag} and fuse them.',
    goal: 1,
    dummy: 'stand',
    gift: 'spells',
    done: (m) => m.memory.fused === 1,
  },
  {
    title: 'Cast what you made',
    text: 'It took the place of both, so one slot is free again. Press {Skill1}.',
    goal: 2,
    dummy: 'stand',
    done: (m) => by(m, 'cast', m.me),
  },
  {
    title: 'Claim a soul',
    text: 'In a duel, lost souls drift by. The last hit claims one, and your spells recharge fast.',
    goal: 1,
    dummy: 'stand',
    soul: true,
    done: (m) => by(m, 'claim', m.me),
  },
  {
    title: 'Rising uppercut',
    text: 'Only Hell can do this: in the air, hold {Up} and press {Heavy} to climb. It saves lives.',
    goal: 2,
    dummy: 'stand',
    only: 'hell',
    done: (m) => once(m, m.me.rose),
  },
  {
    title: 'Glide',
    text: 'Only Heaven can do this: keep holding {Jump} while you fall, after your air jumps.',
    goal: 2,
    dummy: 'stand',
    only: 'heaven',
    done: (m) => once(m, m.me.glide > 20),
  },
  {
    title: 'Knock it out',
    text: 'The dummy is badly hurt, so it flies far. Send it off the screen with {Heavy}.',
    goal: 1,
    dummy: 'stand',
    percent: 130,
    done: (m) => by(m, 'ko', m.dummy),
  },
];

/** Puts the player's own button names into a lesson. */
export const fillButtons = (textOf: string, label: (b: ButtonName) => string): string =>
  textOf.replace(/\{(\w+)\}/g, (_, b: string) => label(b as ButtonName));

/** Frames between a lesson done and the next one. */
const PAUSE = 70;
/** Neither fighter carries more damage than this, so nobody flies off by accident. */
const MOST_PERCENT = 35;

/** A fight without an end against a dummy, one lesson at a time. */
export class Training {
  readonly match: ArenaMatch;
  readonly lessons: readonly Lesson[];
  index = 0;
  count = 0;
  /** Counts down after a finished lesson. */
  pause = 0;
  /** The open bag. The fight stands still behind it. */
  bag: BagView | null = null;
  /** Name of what was forged here. */
  made = '';
  private memory: Record<string, number> = {};
  private readonly puppet = new Puppet();
  private prev = 0;

  constructor(faction: Faction, seed: number) {
    const me = newBuild(faction);
    me.skills[0] = { id: WHEEL[faction][0], rank: 1 };
    const foe = newBuild(faction === 'hell' ? 'heaven' : 'hell');
    this.match = new ArenaMatch(STAGES[0], [me, foe], seed);
    this.match.t = COUNTDOWN;
    this.lessons = LESSONS.filter((l) => !l.only || l.only === faction);
  }

  /** How many blows of the string that is being taught have landed. */
  get stringed(): number {
    return this.memory.step ?? 0;
  }

  /** The current lesson, or null once all are done. */
  get lesson(): Lesson | null {
    return this.lessons[this.index] ?? null;
  }

  get done(): boolean {
    return this.lesson === null;
  }

  /** True while the dummy is about to swing. */
  get warning(): boolean {
    return this.behaviour === 'swing' && this.puppet.warning;
  }

  /** Once the lessons are over, the dummy fights back a little. */
  private get behaviour(): Act {
    return this.lesson?.dummy ?? 'swing';
  }

  /** Runs one frame. Returns true when a lesson was finished in it. */
  step(input: number): boolean {
    const { match } = this;
    const [me, dummy] = match.world.fighters;
    // Keeps the clock still, so that nothing here ever ends or speeds up.
    match.t = COUNTDOWN;
    me.stocks = dummy.stocks = STOCKS;
    me.percent = Math.min(me.percent, MOST_PERCENT);
    dummy.percent = this.lesson?.percent ?? Math.min(dummy.percent, MOST_PERCENT);

    // Souls come when a lesson is about them, not by the clock.
    match.soulIn = Infinity;
    if (this.lesson?.soul && !match.world.soul && this.pause === 0) spawnSoul(match.world);

    const pressed = input & ~this.prev;
    this.prev = input;
    if (this.stepGift(me, pressed)) return false;
    if (this.behaviour === 'guard' && dummy.state === 'shield') dummy.shield += SHIELD.drain;
    match.step([input, this.puppet.think(match.world, me, dummy, this.behaviour)]);

    if (this.pause > 0) {
      if (--this.pause === 0) this.next();
      return false;
    }
    const { lesson } = this;
    if (!lesson) return false;
    // The second spell slot is empty here, so its button is free to skip a lesson.
    if (pressed & B.Skill2) {
      this.next();
      return false;
    }
    const m = { me, dummy, events: match.world.events, memory: this.memory };
    if (!lesson.done(m) || ++this.count < lesson.goal) return false;
    this.pause = PAUSE;
    return true;
  }

  /** Hands out what there is to fuse and runs the bag. Returns true while the bag is open. */
  private stepGift(me: Fighter, pressed: number): boolean {
    const { build } = me;
    if (!this.lesson?.gift || this.pause > 0) return false;
    if (this.bag) {
      const done = stepBag(this.bag, build, pressed);
      if (done && typeof done === 'object') {
        this.memory.fused = 1;
        refreshStats(me, 'arena');
        this.match.world.emit('oath', me.x, me.y - 13, { tag: me.faction });
        this.made = 'union' in done ? SKILLS[done.union].name : describeItem(done.made).title;
      }
      if (done === 'close' || this.memory.fused) {
        this.bag = null;
        // The press that closed it must not also do something in the fight.
        me.input = 0xffff;
      }
      return true;
    }
    if (this.memory.fused) return false;
    if (this.lesson.gift === 'spells') {
      const { faction } = build;
      if (!unionsOf(build).length) {
        const [a, b] = WHEEL[faction];
        build.skills = [{ id: a, rank: RIPE }, null, { id: b, rank: RIPE }];
      }
      build.coins = Math.max(build.coins, UNION_PRICE);
    } else if (!fusionsOf(build).length) {
      // Also makes up for a relic that was sold.
      build.bag = [{ kind: 'relic', id: FORGED_ARMS[build.weapon.cls].relic }];
      build.coins = forgePrice(build);
    }
    if (!(pressed & B.Bag)) return false;
    this.bag = openBag();
    return true;
  }

  private next(): void {
    this.index++;
    this.count = 0;
    this.pause = 0;
    this.puppet.reset();
    this.memory = {};
    this.match.world.soul = null;
  }
}
