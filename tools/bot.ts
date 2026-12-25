import { B } from '../src/core/buttons';
import type { Rng } from '../src/core/rng';
import type { FusionId, SpellId } from '../src/content/skills';
import { costs, fuses, melds, placeFor, unionsOf, type Build, type Choice } from '../src/sim/build';
import { ROW, forgeRows } from '../src/sim/bag';
import type { Enemy } from '../src/sim/entities';
import { reachOf } from '../src/sim/fighter';
import { UNION_PRICE } from '../src/sim/items';
import type { RunSession } from '../src/sim/run';
import { fits, holdOf, isHeld, ownBait, pressOf, steerSpell } from '../src/sim/spellcraft';
import { T, TILE } from '../src/sim/tilemap';

/** Share of its blows that are heavy ones. */
const HEAVY = 0.25;
/** Frames after which it lets something on the ground go. */
const PATIENCE = 420;

/** What a new spell would fuse into at once. */
const fusesAt = (b: Build, id: SpellId): FusionId | null => melds(b, id, placeFor(b, id));

/** Plays phase 1 with the same buttons a person has: sensibly, but without finesse. */
export class Bot {
  private stuck = 0;
  private bestD = Infinity;
  private detour = 0;
  private detourDir = 1;
  private guard = 0;
  /** Frames left to fall for, after it has let itself drop through a floor. */
  private sink = 0;
  /** Frames spent on the way to each thing on the ground. */
  private readonly sought = new Map<number, number>();
  /** Frames left to hold a spell for. */
  private pour = 0;
  private judged = new Set<number>();
  private t = 0;
  /** Frames spent getting nowhere, to tell slow rooms from a bot that lost its way. */
  astray = 0;

  constructor(
    private readonly rng: Rng,
    private readonly dodge: number,
  ) {}

  think(s: RunSession): number {
    this.t++;
    const beat = this.t % 8 < 3;
    if (s.pick) {
      if (s.pick.t < 60 || !beat) return 0;
      if (s.pick.swap !== null) return B.Attack;
      // Takes what completes a fusion, or else the first card that costs it no spell.
      const { cards } = s.pick;
      const melds = (c: Choice): boolean => c.kind === 'learn' && fusesAt(s.build, c.id) !== null;
      const free = cards.findIndex((c) => !costs(s.build, c) || melds(c));
      const fusing = cards.findIndex((c) => fuses(c, s.build));
      const best = Math.max(0, fusing >= 0 ? fusing : free);
      return s.pick.sel === best ? B.Attack : B.Right;
    }
    const all = forgeRows(s.build);
    const wanted = all.findIndex(
      (f) => (f.kind === 'union' ? UNION_PRICE : f.fusion.price) <= s.build.coins,
    );
    const ready = wanted >= 0;
    if (s.bag) {
      if (!beat) return 0;
      if (ready) return s.bag.row === wanted + ROW.forge ? B.Attack : B.Down;
      return B.Bag;
    }
    const f = s.fighter;
    if (f.state === 'dead' || s.fade > 0) return 0;
    if (f.state === 'dizzy') return beat ? B.Attack : 0;

    if (ready && s.cleared) return beat ? B.Bag : 0;

    if (s.grave) return this.walk(s, s.grave.x, s.grave.y, beat);
    // The last foe can fall a frame before the room counts as cleared.
    if (!s.cleared) return s.world.enemies.length > 0 ? this.hunt(s, beat) : 0;
    // Anything on the ground is worth the walk, as long as there is room for it.
    const gear = s.world.gear.find((o) => !o.full && (this.sought.get(o.id) ?? 0) < PATIENCE);
    if (gear) {
      this.sought.set(gear.id, (this.sought.get(gear.id) ?? 0) + 1);
      if (s.reach === gear && f.grounded) return beat ? B.Up : 0;
      return this.walk(s, gear.body.x, gear.body.y, beat);
    }
    if (s.chest && !s.chest.open) return this.walk(s, s.chest.x, s.chest.y, beat);
    const item = s.shop.find(
      (i) =>
        !i.sold &&
        s.build.coins >= i.price &&
        (i.choice.kind !== 'heal' || f.hp < f.stats.maxHp * 0.5),
    );
    // Asks for other goods while it can still afford something good afterwards.
    const refill = !item && s.refill && s.build.coins >= s.refill.price + 110 ? s.refill : null;
    const door = (type: string): (typeof s.portals)[number] | undefined =>
      s.portals.find((p) => p.type === type);
    const goal =
      item ??
      refill ??
      (f.hp < f.stats.maxHp * 0.4 ? door('rest') : undefined) ??
      (s.build.coins >= 100 ? door('shop') : undefined) ??
      (unionsOf(s.build).length ? door('altar') : undefined) ??
      s.portals[0];
    if (Math.abs(goal.x - f.x) < 9 && f.grounded) return beat ? B.Up : 0;
    return this.walk(s, goal.x, goal.y, beat);
  }

  private hunt(s: RunSession, beat: boolean): number {
    const f = s.fighter;
    const dist = (e: Enemy): number => Math.abs(e.x - f.x) + Math.abs(e.y - f.y) * 1.6;
    const e = s.world.enemies.reduce((a, b) => (dist(b) < dist(a) ? b : a));
    const dx = e.x - f.x;
    const dy = e.y - e.h / 2 - (f.y - 13);
    const near = Math.abs(dx) < e.w / 2 + 60 && Math.abs(dy) < 50;

    // Blocks or dodges some of the attacks it sees coming.
    if (this.guard > 0) {
      this.guard--;
      return B.Block;
    }
    if (e.state !== 'windup') this.judged.delete(e.id);
    else if (near && e.t > 10 && !this.judged.has(e.id)) {
      this.judged.add(e.id);
      if (this.rng.chance(this.dodge)) {
        if (f.grounded && f.shield > 14) this.guard = 24;
        else return B.Dash | (dx > 0 ? B.Left : B.Right);
      }
    }

    const toward = dx > 0 ? B.Right : B.Left;
    if (f.dive > 0) return toward;
    if (f.bind) return beat ? B.Attack : 0;
    if (isHeld(f) && this.pour-- > 0) return steerSpell(f, e);
    // What it sees of the fight: a blow about to land, wounds, and any ground ahead.
    const see = {
      struck: e.state === 'windup' && near && e.t > 12,
      hurt: f.hp < f.stats.maxHp * 0.7,
      room: () => true,
    };
    if (beat && f.state === 'free')
      for (let i = 0; i < f.build.skills.length; i++)
        if (fits(s.world, f, e, i, see)) {
          this.pour = holdOf(f, i);
          return pressOf(f, e, i);
        }
    if (ownBait(s.world, f, e, reachOf(f))) return beat ? B.Attack | toward : toward;
    const reach = reachOf(f) + e.w / 2 + 4;
    if (Math.abs(dx) < reach && Math.abs(dy) < 26) {
      if (Math.abs(dx) > 5 && Math.sign(dx) !== f.facing) return toward;
      return beat ? (this.rng.chance(HEAVY) ? B.Heavy : B.Attack) : 0;
    }
    if (Math.abs(dx) < 24 && dy < -20 && dy > -48) return beat ? B.Attack | B.Up : 0;
    // Meteor Boots turn a fast fall beside a foe into a blow.
    const stomps = f.stats.relics.includes('boots') || f.stats.relics.includes('cataclysm');
    if (stomps && !f.grounded && f.vy > -2 && dy > 14 && Math.abs(dx) < 40)
      return beat ? B.Down | toward : toward;
    // So do extra wings, and the feather, which needs only to see a foe.
    if (f.stats.relics.includes('wing') && !f.grounded && f.jumpsLeft > 0 && f.vy > 0)
      if (dy > 0 && dy < 36 && Math.abs(dx) < 24) return beat ? B.Jump | toward : toward;
    if (f.stats.relics.includes('feather') && !f.grounded && f.dashesLeft > 0 && f.dashCd <= 0)
      if (Math.abs(dx) < 170 && Math.abs(dx) > 40 && Math.abs(dy) < 60) return B.Dash | toward;
    return this.walk(s, e.x, e.y, beat);
  }

  private walk(s: RunSession, x: number, y: number, beat: boolean): number {
    const f = s.fighter;
    const { map } = s.world;
    const d = Math.abs(x - f.x) + Math.abs(y - f.y);
    if (d < this.bestD - 6) {
      this.bestD = d;
      this.stuck = 0;
    } else if (++this.stuck > 100) {
      // Tries another way round for a moment.
      this.detour = 30 + this.rng.int(0, 60);
      this.detourDir = this.rng.chance(0.5) ? 1 : -1;
      this.stuck = 0;
      this.bestD = Infinity;
    }
    if (this.stuck > 60 || this.detour > 0) this.astray++;
    let dir = Math.abs(x - f.x) < 6 ? 0 : x > f.x ? 1 : -1;
    if (this.detour > 0) {
      this.detour--;
      dir = this.detourDir;
    }
    const move = dir > 0 ? B.Right : dir < 0 ? B.Left : 0;
    const tx = Math.floor((f.x + dir * 20) / TILE);
    const foot = Math.floor((f.y - 1) / TILE);
    const wall = map.solid(tx, foot) || map.solid(tx, foot - 1) || (dir !== 0 && f.wall === dir);
    let gap = f.grounded;
    for (let ty = foot + 1; ty < map.h && gap; ty++) {
      const t = map.get(tx, ty);
      if (t === T.Hazard) break;
      if (t !== T.Empty) gap = false;
    }
    const climb = y < f.y - 24 && Math.abs(x - f.x) < 90;
    if (f.grounded && y > f.y + 24 && Math.abs(x - f.x) < 60 && this.t % 60 < 20)
      return B.Down | move;
    // A closed alcove can only be left through its thin floor.
    if (this.sink > 0 && !f.grounded) {
      this.sink--;
      return move;
    }
    const thin = map.get(Math.floor(f.x / TILE), foot + 1) === T.Platform;
    if (f.grounded && this.detour > 0 && (thin || this.t % 40 < 8)) {
      this.sink = 16;
      return B.Down;
    }
    // Holds jump to rise, lets go near the top, then uses the air jump.
    const jump = f.grounded
      ? wall || gap || climb
      : f.vy < 0 || (f.vy > 1 && (wall || climb || gap));
    if (jump) return move | (f.grounded || f.vy > 0 ? (beat ? B.Jump : 0) : B.Jump);
    if (f.grounded && d > 170 && f.dashCd === 0 && !gap && this.rng.chance(0.02))
      return move | B.Dash;
    return move;
  }
}
