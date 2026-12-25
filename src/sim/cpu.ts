import { TIP, awake } from './arms';
import { BELL, bellReady } from './bell';
import type { Fighter } from './entities';
import { SPELL_BUTTONS, canRise, reachOf } from './fighter';
import { Habits, openingOf } from './habits';
import { PLANK, pitOf } from './planks';
import type { Difficulty } from './run';
import { panBelow, standsOn } from './scales';
import { castable, hasRite } from './rites';
import { keysOf, openings, reaches } from './routes';
import { soulReady } from './soul';
import { CLIMBS, CRAFT, fits, holdOf, isHeld, ownBait, pressOf, steerSpell } from './spellcraft';
import { STAGE_FLOOR } from '../content/stages';
import { T, TILE } from './tilemap';
import type { World } from './world';
import { MOVES, type MoveId } from '../content/weapons';
import { B } from '../core/buttons';
import type { Rng } from '../core/rng';

interface Skill {
  /** Frames between decisions. */
  react: number;
  /** Chance to dodge a swing it notices. */
  dodge: number;
  /** Share of those dodges made with the shield. */
  shield: number;
  /** Chance to attack when in range. */
  attack: number;
  /** Chance to chase a launched foe off the stage. */
  chase: number;
  heavy: number;
  /** Chance to go after a lost soul. */
  greed: number;
  /** How far it goes by what its foe usually does. */
  read: number;
  /** Chance to go on after a blow that landed, each time. */
  string: number;
}

const LEVELS: Record<Difficulty, Skill> = {
  easy: {
    react: 22,
    dodge: 0.12,
    shield: 0.5,
    attack: 0.4,
    chase: 0,
    heavy: 0.2,
    greed: 0.5,
    read: 0,
    string: 0.2,
  },
  normal: {
    react: 12,
    dodge: 0.32,
    shield: 0.55,
    attack: 0.65,
    chase: 0.25,
    heavy: 0.3,
    greed: 0.75,
    read: 0.8,
    string: 0.55,
  },
  hard: {
    react: 6,
    dodge: 0.58,
    shield: 0.6,
    attack: 0.85,
    chase: 0.6,
    heavy: 0.36,
    greed: 0.95,
    read: 1,
    string: 0.88,
  },
};

/** Chance to raise the shield before a quick blow that it sees coming. */
const EXPECT = 0.4;

/** Frames a jump is held for. Letting go early makes it a mere hop. */
const FULL_JUMP = 24;

interface Ground {
  x: number;
  y: number;
  w: number;
}

/** The island under someone who is out past the ends of the stage, if there is one. */
function islandBelow(w: World, f: Fighter, left: number, right: number): Ground | undefined {
  if (f.x > left && f.x < right) return undefined;
  // One foot on the edge is enough to stand there.
  const x = [f.x, f.x - f.w / 2, f.x + f.w / 2].find((o) => w.map.floorBelow(o, f.y - 2, 12));
  if (x === undefined) return undefined;
  const y = w.map.floorBelow(x, f.y - 2, 12)!;
  const ty = Math.round(y / TILE);
  const at = (tx: number): boolean => w.map.get(tx, ty) === T.Platform;
  let a = Math.floor(x / TILE);
  let b = a;
  if (!at(a)) return undefined;
  while (at(a - 1)) a--;
  while (at(b + 1)) b++;
  return { x: a * TILE, y, w: (b + 1 - a) * TILE };
}

/** Plays the arena by pressing the same buttons a person would. */
export class CpuBrain {
  private hold = 0;
  private tap = 0;
  private wait = 0;
  private charge = 0;
  /** Frames left to hold a jump for its full height. */
  private rise = 0;
  /** Frames left to keep a held spell going. */
  private pour = 0;
  /** Frames left to keep the shield up. */
  private guard = 0;
  private beat = 0;
  /** The blow it means to go over into, and which one it comes out of. */
  private next: MoveId | null = null;
  private after: Set<number> | null = null;
  /** Frames left to strike again at a foe it has jumped after. */
  private juggle = 0;
  private chasing = false;
  /** The last soul seen, and whether it is worth going for. */
  private soul = { id: 0, wanted: false };
  /** Whether it means to strike the bell this time, once it has made up its mind. */
  private bell: boolean | null = null;
  /** Decisions spent on getting to it. */
  private tries = 0;

  constructor(
    difficulty: Difficulty,
    private readonly rng: Rng,
    /** Pass what it learned in earlier duels to have it remember. */
    private readonly habits = new Habits(),
  ) {
    this.skill = LEVELS[difficulty];
  }

  private readonly skill: Skill;

  think(w: World, me: Fighter): number {
    const foe = w.fighters.find((f) => f !== me)!;
    this.habits.watch(foe);
    if (me.state === 'dead') return 0;
    this.tap = 0;

    if (this.charge > 0) {
      this.charge--;
      return B.Heavy | (this.hold & (B.Left | B.Right | B.Up));
    }

    if (me.state === 'dizzy') return this.pulse(B.Attack);
    // Struggles against whatever holds it, as fast as it can press.
    if (me.bind) return this.rng.chance(this.skill.dodge) ? this.pulse(B.Attack) : 0;
    if (me.state === 'skill' && hasRite(me, me.casting, 'wayout') && this.menaced(w, me, foe))
      return this.pulse(B.Dash) | (me.x < foe.x ? B.Left : B.Right);
    const string = this.goOn(w, me, foe);
    if (string !== null) return string;
    if (isHeld(me) && this.pour-- > 0) return steerSpell(me, foe);
    if (this.guard > 0) {
      this.guard--;
      if (me.grounded && me.shield > 5) return B.Block;
      this.guard = 0;
    }

    const left = Math.min(...w.ledges.map((l) => l.x));
    const right = Math.max(...w.ledges.map((l) => l.x));
    const floor = STAGE_FLOOR * TILE;
    // Islands are ground as well, and so are the pans of a balance while someone is on them.
    const pan: Ground | undefined = panBelow(w, me) ?? islandBelow(w, me, left, right);
    const target: Ground | undefined =
      w.scales?.pans.find((p) => standsOn(foe, p)) ??
      (foe.grounded ? islandBelow(w, foe, left, right) : undefined);
    const climbing = target !== undefined && me.y < floor - 4 && me.jumpsLeft > 0;
    const off = me.y > floor + 6 || ((me.x < left - 4 || me.x > right + 4) && !pan && !climbing);
    const ends = [pan, target].flatMap((p) => (p ? [p.x, p.x + p.w] : []));
    const lo = Math.min(left, ...ends);
    const hi = Math.max(right, ...ends);
    if (me.state === 'ledge') {
      if (me.t > 14 + this.rng.int(0, 20)) this.tap = this.rng.chance(0.5) ? B.Jump : B.Up;
      return this.tap;
    }
    // A bridge that gave way leaves a hole to climb out of.
    const pit = pitOf(w.planks);
    const at = (x: number): (typeof w.planks)[number] | undefined =>
      w.planks.find((p) => x >= p.tx * TILE && x < (p.tx + p.n) * TILE);
    const over = !me.grounded && at(me.x) !== undefined;
    if (pit && !me.grounded) {
      const { left: a, right: b } = pit;
      const low = me.y > floor + 6;
      // Drifting under an island, the hole may be nearer than the way around it.
      const near = low && Math.min(Math.abs(me.x - a), Math.abs(me.x - b)) < 70;
      if (over ? low || (at(me.x)?.state === 'gone' && me.y > floor - 34) : near) {
        const side = me.x - a < b - me.x ? -1 : 1;
        this.chasing = false;
        return this.climb(
          w,
          me,
          over ? side : -side,
          over ? Math.min(me.x - a, b - me.x) : 0,
          floor,
        );
      }
    }
    // Getting back to the stage comes first, unless there is air left to chase with.
    const bold =
      me.jumpsLeft > 0 &&
      me.dashesLeft > 0 &&
      me.y < floor - 30 &&
      this.chasing &&
      foe.state !== 'dead';
    if (off && !bold) return this.recover(w, me, left, right, floor);

    if (this.wait-- <= 0) {
      this.wait = this.skill.react + this.rng.int(0, 5);
      this.decide(w, me, foe, lo, hi);
    }
    let out = this.hold | this.tap;
    this.tap = 0;
    if (this.rise > 0 && --this.rise > 0 && me.vy < 0) out |= B.Jump;
    // Keeps drift and lunges from carrying it over the edge.
    const room = 18 + me.vx * me.vx * 2.2;
    if (!this.chasing) {
      if (me.x > hi - room && out & B.Right) out = (out & ~B.Right) | (me.grounded ? 0 : B.Left);
      if (me.x < lo + room && out & B.Left) out = (out & ~B.Left) | (me.grounded ? 0 : B.Right);
    }
    // Walking on would lead under a pan that hangs higher than the ground.
    if (target && me.grounded && me.y > target.y + 4) {
      const edge = target.x < left ? me.x - left : right - me.x;
      if (edge < 34 && out & (target.x < left ? B.Left : B.Right)) {
        out |= this.pulse(B.Jump);
        this.rise = FULL_JUMP;
      }
    }
    // A diving blow over the bridge would end at the bottom of the hole.
    if (over) out &= ~B.Down;
    if (pit && me.grounded && Math.abs(me.y - floor) < 1) {
      const dir = out & B.Right ? 1 : out & B.Left ? -1 : 0;
      const under = at(me.x);
      const next = at(me.x + dir * (12 + Math.abs(me.vx) * 3));
      if (under?.state === 'cracking' && under.t > PLANK.hold - 20)
        out |=
          this.pulse(B.Jump) | (dir ? 0 : me.x < (pit.left + pit.right) / 2 ? B.Left : B.Right);
      else if (dir && next?.state === 'gone') {
        // Leaps over a hole, unless its foe is down there.
        const down = foe.x > pit.left && foe.x < pit.right && foe.y > floor + 10;
        if (down) out &= ~(B.Left | B.Right);
        else out |= this.pulse(B.Jump);
      }
    }
    return out;
  }

  /** Strings blows together. Returns the buttons for it, or null if there is nothing to go on with. */
  private goOn(w: World, me: Fighter, foe: Fighter): number | null {
    const floor = w.map.floorBelow(foe.x, Math.min(foe.y, me.y) - 2, 12) ?? me.y;
    const dir = Math.sign(foe.x - me.x) || me.facing;
    const lands = (id: MoveId): boolean => reaches(me, foe, id, floor) !== null;
    if (me.state === 'attack' && me.connected) {
      if (me.hitstop > 0) return 0;
      if (this.after !== me.struck) {
        this.after = me.struck;
        this.next = null;
        if (foe.state !== 'stun' || !this.rng.chance(this.skill.string)) return null;
        const ways = openings(me).filter(lands);
        // Blows that lead on come before those that end it, and the last one before all others.
        const on = ways.filter((id) => MOVES[me.moveCls][id].links.length > 0);
        if (ways.includes('finish')) this.next = 'finish';
        else if (ways.length) this.next = this.rng.pick(on.length ? on : ways);
        else if (me.y - foe.y > 24 && me.jumpsLeft + (me.grounded ? 1 : 0) > 0) this.juggle = 26;
      }
      if (this.juggle > 0) return this.pulse(B.Jump) | (dir > 0 ? B.Right : B.Left);
      if (!this.next) return null;
      const keys = keysOf(this.next, dir);
      return (keys & ~(B.Attack | B.Heavy)) | this.pulse(keys & (B.Attack | B.Heavy));
    }
    if (this.juggle <= 0) return null;
    this.juggle--;
    if (foe.state !== 'stun' || me.state !== 'free' || me.grounded) return null;
    const ways = (['airUp', 'air', 'airSide', 'spike'] as const).filter(lands);
    if (ways.length) {
      this.juggle = 0;
      return keysOf(this.rng.pick(ways), dir);
    }
    return (dir > 0 ? B.Right : B.Left) | (me.vy < 0 ? B.Jump : 0);
  }

  /** A blow to start with that would land from here, if there is one. */
  private opener(w: World, me: Fighter, foe: Fighter): MoveId | null {
    const floor = w.map.floorBelow(foe.x, Math.min(foe.y, me.y) - 2, 12) ?? me.y;
    const all: readonly MoveId[] = me.grounded
      ? ['light1', 'light1', 'low', 'side', 'up']
      : ['air', 'airSide', 'airUp', 'spike'];
    const ways = all.filter((id) => reaches(me, foe, id, floor) !== null);
    return ways.length ? this.rng.pick(ways) : null;
  }

  private recover(w: World, me: Fighter, left: number, right: number, floor: number): number {
    this.chasing = false;
    const under = me.y > floor + 40 && me.x > left && me.x < right;
    let dir = me.x < (left + right) / 2 ? 1 : -1;
    // Beneath the stage, the way back up is around the outside.
    if (under) dir = -dir;
    const out = dir > 0 ? B.Right : B.Left;
    if (me.state !== 'free' || (me.vy < 0.4 && !under)) return out;
    if (under && me.dashesLeft > 0 && me.dashCd <= 0) return out | this.pulse(B.Dash);
    if (under) return out | (me.jumpsLeft > 1 ? this.pulse(B.Jump) : 0);
    return this.climb(w, me, dir, dir > 0 ? left - me.x : me.x - right, floor);
  }

  /** Whether a swing or a shot is about to land. */
  private menaced(w: World, me: Fighter, foe: Fighter): boolean {
    const swing =
      foe.state === 'attack' &&
      foe.moveT < MOVES[foe.moveCls][foe.move].startup + 2 &&
      Math.abs(foe.x - me.x) < reachOf(foe) + 34;
    const shot = w.shots.some(
      (s) =>
        s.team !== me.team &&
        Math.abs(s.x - me.x) < 60 &&
        Math.abs(s.y - me.y + 13) < 34 &&
        Math.sign(s.vx) === Math.sign(me.x - s.x),
    );
    return swing || shot;
  }

  /** Gets back up to an edge `gap` away, one move at a time. */
  private climb(w: World, me: Fighter, dir: number, gap: number, floor: number): number {
    const out = dir > 0 ? B.Right : B.Left;
    if (me.state !== 'free' || me.vy < 0.4) return out;
    // Too low to reach the edge by hand, a wall is still good for a leap.
    if (me.wall === dir && me.wallJumps < 2 && me.y > floor + 40) return out | this.pulse(B.Jump);
    // Falls first and spends moves late, but not so late that the ledge is gone.
    const line = floor - Math.min(70, gap * 0.45);
    if (me.y < line) return out | (me.faction === 'heaven' ? B.Jump : 0);
    if (me.jumpsLeft > 0) return out | this.pulse(B.Jump);
    const climb = me.build.skills.findIndex(
      (s, i) => s && CLIMBS.includes(s.id) && castable(w, me, i),
    );
    if (climb >= 0) return out | B.Up | this.pulse(SPELL_BUTTONS[climb]);
    if (canRise(me)) return out | B.Up | this.pulse(B.Heavy);
    if (me.dashesLeft > 0 && me.dashCd <= 0) return out | B.Up | this.pulse(B.Dash);
    return out | (me.faction === 'heaven' ? B.Jump : 0);
  }

  /** Presses a button on alternate frames, so each press counts as new. */
  private pulse(b: number): number {
    this.beat = (this.beat + 1) % 3;
    return this.beat === 0 ? b : 0;
  }

  private decide(w: World, me: Fighter, foe: Fighter, left: number, right: number): void {
    const { rng, skill } = this;
    this.hold = 0;
    const dx = foe.x - me.x;
    const dy = foe.y - me.y;
    const dist = Math.abs(dx);
    const toward = dx > 0 ? B.Right : B.Left;
    const away = dx > 0 ? B.Left : B.Right;
    const reach = reachOf(me) + 12;

    if (foe.state === 'dead') {
      if (this.seekSoul(w, me, left, right)) return;
      // Waits in the middle while the foe is gone.
      const mid = pitOf(w.planks) ? left + (right - left) * 0.2 : (left + right) / 2;
      if (Math.abs(me.x - mid) > 40) this.hold = me.x < mid ? B.Right : B.Left;
      return;
    }

    // Dodges a swing or a shot that is about to land.
    const menaced = this.menaced(w, me, foe);
    if (menaced) {
      // A counter is one button, so even a slow player gets it up in time now and then.
      const see = { struck: true, hurt: false, room: () => true };
      const counter = me.build.skills.findIndex(
        (s, i) => s && CRAFT[s.id].when === 'struck' && fits(w, me, foe, i, see),
      );
      if (counter >= 0 && rng.chance(0.2 + 0.5 * skill.dodge)) {
        this.tap = SPELL_BUTTONS[counter];
        return;
      }
    }
    const alert = 1 + (this.habits.alert(openingOf(foe)) - 1) * skill.read;
    if (menaced && rng.chance(skill.dodge * alert)) {
      if (me.grounded && me.shield > 12 && rng.chance(skill.shield)) {
        this.guard = 12 + rng.int(0, 10);
        this.hold = 0;
        this.wait = 0;
        this.tap = B.Block;
      } else if (me.dashCd <= 0) {
        const back = rng.chance(0.5) ? away : toward;
        const side = this.safe(me, back, left, right, 90) ? back : back === away ? toward : away;
        this.tap = B.Dash | side;
      } else this.tap = B.Jump;
      return;
    }

    // Quick blows are too fast to answer, but someone who always throws them can be waited for.
    const close = dist < reachOf(foe) + 22 && Math.abs(dy) < 30;
    if (
      this.habits.expected === 'light' &&
      close &&
      me.grounded &&
      me.shield > 30 &&
      (foe.state === 'free' || foe.state === 'dash') &&
      rng.chance(EXPECT * skill.read)
    ) {
      this.guard = 10 + rng.int(0, 8);
      this.wait = 0;
      this.tap = B.Block;
      return;
    }

    const foeOff = foe.x < left - 6 || foe.x > right + 6;
    const brawl = dist < 46 && Math.abs(dy) < 40 && foe.state !== 'stun';
    if (this.heedBell(w, me, foe, brawl, left, right)) return;
    if (!brawl && this.seekSoul(w, me, left, right)) {
      this.chasing = false;
      return;
    }
    this.chasing = foeOff && foe.y < STAGE_FLOOR * TILE + 20 && rng.chance(skill.chase);
    if (foeOff && !this.chasing) {
      // Guards the edge the foe has to come back to.
      const edge = foe.x < left ? left + 34 : right - 34;
      if (Math.abs(me.x - edge) > 10) this.hold = me.x < edge ? B.Right : B.Left;
      else if (dist < 60 && Math.abs(dy) < 60) this.tap = B.Heavy | toward;
      return;
    }

    if (this.useSkill(w, me, foe, toward, menaced, left, right)) return;

    // Never swings while flying toward the edge.
    const flight = me.vx > 0 ? B.Right : B.Left;
    if (
      !me.grounded &&
      !this.chasing &&
      !this.safe(me, flight, left, right, 30 + Math.abs(me.vx) * 22)
    ) {
      this.hold = flight === B.Right ? B.Left : B.Right;
      return;
    }

    if (this.useArm(me, foe, dist, dy, toward, away, left, right)) return;

    if (ownBait(w, me, foe, reachOf(me) + 6) && rng.chance(skill.attack)) {
      this.tap = B.Attack | toward;
      return;
    }

    if (foe.state === 'dizzy' && dist < reach && Math.abs(dy) < 34) {
      // A broken shield is the time for the biggest swing there is.
      this.tap = B.Heavy | toward;
      this.hold = toward;
      this.charge = foe.stun - foe.t > 60 ? 34 : 0;
      return;
    }
    if (!me.grounded && this.useFlight(me, dist, dy, toward, left, right)) return;
    if (dist < reach && Math.abs(dy) < 34) {
      if (!rng.chance(this.skill.attack)) {
        this.hold = rng.chance(0.5) ? away : 0;
        return;
      }
      // Heavy hits are what wears a shield down.
      const ripe = me.faction === 'hell' && (foe.burn?.stacks ?? 0) >= 2;
      const kill = foe.percent > 70 || foe.state === 'shield' || me.grudge > 0 || ripe;
      if (rng.chance(kill ? skill.heavy * 2 : skill.heavy * 0.6)) {
        // Low sweeps catch those who are close, on whatever side they get to.
        const low = me.grounded && dist < 30 && rng.chance(0.3);
        this.tap = B.Heavy | (low ? B.Down : toward);
        this.hold = low ? 0 : toward;
        this.charge = kill || low ? 0 : rng.int(0, 14);
      } else {
        const start = this.opener(w, me, foe);
        this.tap = start ? keysOf(start, dx > 0 ? 1 : -1) : B.Attack | toward;
        this.wait = Math.min(this.wait, 7);
      }
      return;
    }
    if (dist < 34 && dy < -30) {
      // Too high to strike from here, whether from the ground or at the top of a jump.
      const high = me.grounded ? dy < -70 : dy < -56 && me.vy > -1 && me.jumpsLeft > 0;
      if (high) this.leap();
      else this.tap = (rng.chance(0.4) ? B.Heavy : B.Attack) | B.Up;
      return;
    }
    if (dist < 26 && dy > 30 && !me.grounded) {
      this.tap = (rng.chance(0.3) ? B.Heavy : B.Attack) | B.Down;
      return;
    }

    // Closes in.
    this.hold = this.safe(me, toward, left, right) || foeOff ? toward : 0;
    if (dy < -44 && (me.grounded || me.vy > -1) && rng.chance(0.55)) this.leap();
    else if (dy > 40 && me.grounded) this.hold |= B.Down;
    else if (
      dist > 110 &&
      me.dashCd <= 0 &&
      rng.chance(0.22) &&
      this.safe(me, toward, left, right, 90)
    )
      this.tap = B.Dash;
    else if (dist < 120 && rng.chance(0.14)) this.tap = B.Jump;
  }

  /** Jumps as high as it can. */
  private leap(): void {
    this.tap = B.Jump;
    this.rise = FULL_JUMP;
  }

  /** Strikes with what boots, wings and feathers do in the air. Returns false if none is of use. */
  private useFlight(
    me: Fighter,
    dist: number,
    dy: number,
    toward: number,
    left: number,
    right: number,
  ): boolean {
    const { relics } = me.stats;
    if (!this.rng.chance(this.skill.attack * 0.5)) return false;
    if (relics.includes('boots') && !me.fastFall && me.vy > -2.5 && dy > 20 && dist < 40)
      this.tap = B.Down;
    else if (relics.includes('wing') && me.jumpsLeft > 1 && dy > 6 && dy < 40 && dist < 26)
      this.tap = B.Jump;
    else if (
      relics.includes('feather') &&
      me.dashesLeft > 1 &&
      me.dashCd <= 0 &&
      dist > 50 &&
      dist < 200 &&
      this.safe(me, toward, left, right, 90)
    ) {
      this.tap = B.Dash;
      this.hold = toward;
    } else return false;
    return true;
  }

  /** Goes for a drifting soul and swings at it. Returns false if there is none it wants. */
  private seekSoul(w: World, me: Fighter, left: number, right: number): boolean {
    const s = w.soul;
    if (!s) return false;
    if (this.soul.id !== s.id) this.soul = { id: s.id, wanted: this.rng.chance(this.skill.greed) };
    if (!this.soul.wanted) return false;
    this.reachFor(me, s, soulReady(s), left, right);
    return true;
  }

  /** Strikes a bell that would throw its foe, and braces for one that is about to toll. */
  private heedBell(
    w: World,
    me: Fighter,
    foe: Fighter,
    brawl: boolean,
    left: number,
    right: number,
  ): boolean {
    const { rng, skill } = this;
    const b = w.bell;
    if (!b) return false;
    const near = (f: Fighter, r: number): boolean =>
      Math.abs(f.x - b.x) < r && Math.abs(f.y - 13 - b.y) < r;
    if (b.due > 0 && b.by !== me && near(me, BELL.reach + 8)) {
      if (!me.grounded || me.shield < 20 || !rng.chance(skill.dodge * 1.5)) return false;
      this.guard = b.due + 6;
      this.hold = 0;
      this.tap = B.Block;
      return true;
    }
    if (!bellReady(b)) {
      this.bell = null;
      this.tries = 0;
      return false;
    }
    this.bell ??= rng.chance(skill.greed);
    if (!this.bell || brawl || !near(foe, BELL.reach - 10)) return false;
    // Not worth a long walk.
    if (Math.abs(me.x - b.x) > 130) return false;
    // Gives up on one it cannot get to.
    if (++this.tries > 12) this.bell = false;
    this.chasing = false;
    this.reachFor(me, b, true, left, right);
    return true;
  }

  /** Moves to something in the air and swings at it once that is any use. */
  private reachFor(
    me: Fighter,
    at: { x: number; y: number },
    ready: boolean,
    left: number,
    right: number,
  ): void {
    const dx = at.x - me.x;
    const dy = at.y - (me.y - 13);
    const dist = Math.abs(dx);
    const toward = dx > 0 ? B.Right : B.Left;
    if (dist > 14 && this.safe(me, toward, left, right)) this.hold = toward;
    if (!ready) return;
    const reach = reachOf(me);
    if (dist < reach + 8 && Math.abs(dy) < 20) this.tap = B.Attack | toward;
    else if (dist < 24 && dy < 0 && dy > -reach - 22) this.tap = B.Attack | B.Up;
    else if (dist < 80 && dy < -20 && me.vy > -1) this.leap();
    else if (dist < 20 && dy > 20 && !me.grounded) this.tap = B.Attack | B.Down;
  }

  /**
   * Fights the way its weapon wants to be fought with. Returns false if nothing special is
   * called for, and any weapon would do the same.
   */
  private useArm(
    me: Fighter,
    foe: Fighter,
    dist: number,
    dy: number,
    toward: number,
    away: number,
    left: number,
    right: number,
  ): boolean {
    const { rng, skill } = this;
    if (foe.state === 'dizzy' || this.chasing || me.state !== 'free') return false;
    const level = Math.abs(dy) < 26;
    const far = dist > reachOf(me) + 12;
    const keen = (k: number): boolean => rng.chance(k * skill.attack);
    const heavy = (charge = 0): true => {
      this.tap = B.Heavy | toward;
      this.hold = toward;
      this.charge = charge;
      return true;
    };
    const retreat = (): boolean => {
      if (!this.safe(me, away, left, right, 60)) return false;
      this.hold = away;
      return true;
    };
    switch (me.build.weapon.cls) {
      case 'bow':
        // Keeps its distance and shoots, and gives ground when crowded.
        if (dist < 44 && me.grounded && keen(0.5) && retreat()) {
          if (me.dashCd <= 0 && keen(0.3)) this.tap = B.Dash;
          return true;
        }
        if (!level || !far) return false;
        if (dist < 250 && keen(dist > 130 ? 0.55 : 0.3)) return heavy(dist > 130 ? 14 : 0);
        if (dist < 140 && keen(0.9)) {
          this.tap = B.Attack | toward;
          return true;
        }
        // Close enough to shoot. No need to walk into the foe's arms.
        return dist < 120;
      case 'maul': {
        const wave = awake(me) ? 170 : 120;
        return far && dist < wave && level && me.grounded && keen(0.5) && heavy();
      }
      case 'censer': {
        // Smoke in the way of a foe that comes closer.
        const smoke = awake(me) ? 130 : 80;
        return far && dist < smoke && level && me.grounded && keen(0.35) && heavy();
      }
      case 'hellfang':
        return awake(me) && far && dist < 85 && level && me.grounded && keen(0.4) && heavy();
      case 'scythe':
        return awake(me) && far && dist < 150 && level && keen(0.4) && heavy();
      case 'claws':
        // Never lets a streak go cold.
        if (me.frenzy > 1 && !far && level) {
          this.tap = B.Attack | toward;
          this.wait = Math.min(this.wait, 5);
          return keen(0.95);
        }
        if (far && dist < 130 && level && me.dashCd <= 0 && keen(0.35)) {
          if (!this.safe(me, toward, left, right, 90)) return false;
          this.tap = B.Dash | toward;
          this.hold = toward;
          return true;
        }
        return false;
      case 'lance': {
        // Only the tip is worth it, so it pokes from there and steps back from anyone nearer.
        if (!level || !me.grounded) return false;
        const gap = dist - foe.w / 2;
        if (gap < TIP + 14) return keen(0.3) && retreat();
        if (gap > TIP + 36 || !keen(0.8)) return false;
        this.tap = B.Attack | toward;
        return true;
      }
      case 'blade':
        return false;
    }
  }

  private useSkill(
    w: World,
    me: Fighter,
    foe: Fighter,
    toward: number,
    struck: boolean,
    left: number,
    right: number,
  ): boolean {
    const see = {
      struck,
      hurt: me.percent > 40,
      room: (n: number): boolean => this.safe(me, toward, left, right, n),
    };
    // Starts with another slot each time, so that no spell is forgotten.
    const first = this.rng.int(0, SPELL_BUTTONS.length - 1);
    for (let k = 0; k < SPELL_BUTTONS.length; k++) {
      const slot = (first + k) % SPELL_BUTTONS.length;
      if (!fits(w, me, foe, slot, see)) continue;
      if (!this.rng.chance(0.5 * this.skill.attack + 0.1)) continue;
      this.tap = pressOf(me, foe, slot);
      // Less patient players let go too soon.
      this.pour = Math.round(holdOf(me, slot) * (0.4 + 0.6 * this.skill.attack));
      return true;
    }
    return false;
  }

  /** Whether walking on in a direction stays over the stage. */
  private safe(me: Fighter, side: number, left: number, right: number, room = 26): boolean {
    return side === B.Right ? me.x < right - room : me.x > left + room;
  }
}
