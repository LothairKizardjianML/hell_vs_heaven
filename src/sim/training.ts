import { ArenaMatch, COUNTDOWN, STOCKS } from './arena';
import { openBag, stepBag, type BagView } from './bag';
import { newBuild } from './build';
import { SHIELD } from './combat';
import { refreshStats } from './fighter';
import { forgePrice, describeItem, fusionsOf } from './items';
import { spawnSoul } from './soul';
import type { Fighter, GameEvent } from './entities';
import type { Faction } from '../content/factions';
import { FORGED_ARMS } from '../content/forge';
import { STAGES } from '../content/stages';
import { B, type ButtonName } from '../core/buttons';

/** What the dummy does during a lesson. */
type Dummy = 'stand' | 'hop' | 'swing' | 'guard';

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
  dummy: Dummy;
  only?: Faction;
  /** Whether a lost soul drifts by. */
  soul?: boolean;
  /** Whether the relic that fits the player's weapon lies in the bag. */
  gift?: boolean;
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
    title: 'Skill',
    text: 'Press {Skill1}. Skills need time to recharge. You find more of them in phase 1.',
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
    text: 'Skill hits leave marks. Land {Skill1} until the third one smites.',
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
    gift: true,
    done: (m) => m.memory.fused === 1,
  },
  {
    title: 'Claim a soul',
    text: 'In a duel, lost souls drift by. The last hit claims one, and your skills recharge fast.',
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
/** Frames between the swings of the dummy, and of the warning before each. */
const SWING_EVERY = 110;
const SWING_WARN = 34;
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
  private beat = 0;
  private prev = 0;

  constructor(faction: Faction, seed: number) {
    const me = newBuild(faction);
    me.skills[0] = { id: faction === 'hell' ? 'firebolt' : 'lance', level: 1 };
    const foe = newBuild(faction === 'hell' ? 'heaven' : 'hell');
    this.match = new ArenaMatch(STAGES[0], [me, foe], seed);
    this.match.t = COUNTDOWN;
    this.lessons = LESSONS.filter((l) => !l.only || l.only === faction);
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
    return this.behaviour === 'swing' && this.beat > SWING_EVERY - SWING_WARN;
  }

  /** Once the lessons are over, the dummy fights back a little. */
  private get behaviour(): Dummy {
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
    match.step([input, this.dummyInput(me, dummy)]);

    if (this.pause > 0) {
      if (--this.pause === 0) this.next();
      return false;
    }
    const { lesson } = this;
    if (!lesson) return false;
    // The second skill slot is empty here, so its button is free to skip a lesson.
    if (pressed & B.Skill2) {
      this.next();
      return false;
    }
    const m = { me, dummy, events: match.world.events, memory: this.memory };
    if (!lesson.done(m) || ++this.count < lesson.goal) return false;
    this.pause = PAUSE;
    return true;
  }

  /** Hands out the relic to fuse and runs the bag. Returns true while the bag is open. */
  private stepGift(me: Fighter, pressed: number): boolean {
    const { build } = me;
    if (!this.lesson?.gift || this.pause > 0) return false;
    if (this.bag) {
      const done = stepBag(this.bag, build, pressed);
      if (done && typeof done === 'object') {
        this.memory.fused = 1;
        refreshStats(me, 'arena');
        this.match.world.emit('oath', me.x, me.y - 13, { tag: me.faction });
        this.made = describeItem(done.made).title;
      }
      if (done === 'close' || this.memory.fused) {
        this.bag = null;
        // The press that closed it must not also do something in the fight.
        me.input = 0xffff;
      }
      return true;
    }
    if (this.memory.fused) return false;
    // Also makes up for a relic that was sold.
    if (!fusionsOf(build).length) {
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
    this.beat = 0;
    this.memory = {};
    this.match.world.soul = null;
  }

  private dummyInput(me: Fighter, dummy: Fighter): number {
    const { map } = this.match.world;
    const mid = map.pxW / 2;
    const go = (x: number): number => (x > dummy.x ? B.Right : B.Left);
    if (dummy.state === 'ledge') return this.match.world.frame % 20 === 0 ? B.Up : 0;
    if (!dummy.grounded && Math.abs(dummy.x - mid) > 190)
      return go(mid) | (dummy.vy > 1 && this.match.world.frame % 12 === 0 ? B.Jump : 0);
    if (this.behaviour === 'guard') return B.Block;
    const dx = me.x - dummy.x;
    if (this.behaviour === 'hop' && dummy.grounded && Math.abs(dummy.x - mid) <= 70)
      return this.match.world.frame % 70 < 14 ? B.Jump : 0;
    if (this.behaviour === 'hop' && !dummy.grounded) return dummy.vy < 0 ? B.Jump : 0;
    if (this.behaviour !== 'swing' || me.state === 'dead') {
      if (Math.abs(dummy.x - mid) > 70) return go(mid);
      // A tap turns it to face the player.
      return Math.sign(dx) !== dummy.facing && Math.abs(dx) > 8 && dummy.grounded ? go(me.x) : 0;
    }
    if (Math.abs(dx) > 34 && !this.warning) return go(me.x);
    if (Math.abs(dx) > 60) return go(me.x);
    this.beat++;
    if (this.beat < SWING_EVERY) return 0;
    this.beat = 0;
    return B.Attack | go(me.x);
  }
}
