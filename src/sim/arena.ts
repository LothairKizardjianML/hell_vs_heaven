import { newBell } from './bell';
import type { Build } from './build';
import { SHIELD } from './combat';
import { DECREE, decreed, dropStar } from './decrees';
import type { Fighter } from './entities';
import { newFighter, setState } from './fighter';
import { newScales } from './scales';
import { TILE, TileMap } from './tilemap';
import { spawnSoul } from './soul';
import { World } from './world';
import type { Decree } from '../content/decrees';
import { STAGE_FLOOR, type StageSpec } from '../content/stages';
import type { Box } from '../core/math';
import { Rng } from '../core/rng';

export const STOCKS = 3;
/** Lives in a round that settles the whole match. */
export const LAST_STOCKS = 4;
export const COUNTDOWN = 200;
/** Frames of fighting before the arena starts to wear both fighters down. */
export const SUDDEN_DEATH = 4 * 60 * 60;
const RESPAWN = 80;
/** Frames of fighting before the first soul, and between one leaving and the next. */
const FIRST_SOUL = 25 * 60;
const NEXT_SOUL = 30 * 60;
/** Damage Hell's champion sheds for taking a life. */
export const BLOODLUST = 8;

export class ArenaMatch {
  readonly world: World;
  readonly blast: Box;
  t = 0;
  /** Set when a fighter runs out of lives. */
  winner: number | null = null;
  overT = 0;
  /** Frames until a lost soul drifts in. */
  soulIn = FIRST_SOUL;

  constructor(
    readonly stage: StageSpec,
    builds: readonly [Build, Build],
    seed: number,
    decree: Decree | null = null,
    lives = STOCKS,
  ) {
    const map = TileMap.parse(stage.rows, false);
    this.world = new World('arena', map, new Rng(seed));
    this.world.decree = decree;
    if (stage.scales) this.world.scales = newScales(map, stage.scales);
    if (stage.bell) this.world.bell = newBell(this.world, map.pxW / 2, stage.bell * TILE);
    this.soulIn = this.often(FIRST_SOUL);
    this.blast = { x: -150, y: -130, w: map.pxW + 300, h: map.pxH + 240 };
    builds.forEach((b, i) => {
      const f = newFighter(this.world, i, b, map.pxW / 2 + (i ? 110 : -110), STAGE_FLOOR * TILE);
      f.stats = decreed(f.stats, decree);
      f.stocks = lives;
      f.percent = this.dawn;
      f.grounded = true;
      this.world.fighters.push(f);
    });
  }

  /** Damage that a new life starts with. */
  private get dawn(): number {
    return this.world.decree === 'scars' ? DECREE.scars : 0;
  }

  private often(frames: number): number {
    return this.world.decree === 'souls' ? Math.round(frames / DECREE.souls) : frames;
  }

  get fighting(): boolean {
    return this.t >= COUNTDOWN && this.winner === null;
  }

  step(inputs: readonly number[]): void {
    this.t++;
    if (this.winner !== null) this.overT++;
    const { world } = this;
    world.step(this.t < COUNTDOWN || this.winner !== null ? [0, 0] : inputs);
    if (this.winner !== null) return;
    if (world.soul) this.soulIn = this.often(NEXT_SOUL);
    else if (this.t >= COUNTDOWN && --this.soulIn <= 0) spawnSoul(world);

    if (this.t > COUNTDOWN + SUDDEN_DEATH && this.t % 15 === 0)
      for (const f of world.fighters)
        if (f.state !== 'dead') f.percent = Math.min(999, f.percent + 1);

    if (world.decree === 'stars' && this.fighting && this.t % DECREE.stars.every === 0)
      dropStar(world);

    for (const f of world.fighters) {
      if (f.state === 'dead') {
        if (f.stocks > 0 && f.t > RESPAWN) this.respawn(f);
      } else if (this.isOut(f)) this.ko(f);
    }
  }

  private isOut(f: Fighter): boolean {
    const b = this.blast;
    if (f.x < b.x || f.x > b.x + b.w || f.y > b.y + b.h) return true;
    // The top only counts for a fighter who was launched there.
    return f.y < b.y && f.state === 'stun';
  }

  private ko(f: Fighter): void {
    const { world } = this;
    f.stocks--;
    f.percent = 0;
    f.burn = null;
    f.marks = null;
    f.ward = 0;
    f.aegis = 0;
    f.shield = SHIELD.max;
    f.bind = null;
    f.slow = 0;
    f.loose = 0;
    f.tow = null;
    f.dive = 0;
    f.pact = 0;
    f.debt = 0;
    f.hauled = [];
    f.grudge = 0;
    f.surge = 0;
    f.smoke = 0;
    f.skill = null;
    f.hitstop = 0;
    setState(f, 'dead');
    const foe = world.fighters.find((o) => o !== f)!;
    if (f.lastHitBy === foe.id) {
      foe.tally.kills++;
      if (foe.faction === 'hell' && foe.state !== 'dead') {
        foe.percent = Math.max(0, foe.percent - BLOODLUST);
        world.emit('heal', foe.x, foe.y - foe.h, { n: BLOODLUST, id: foe.id });
      }
    }
    f.lastHitBy = 0;
    world.emit('ko', f.x, f.y - 12, { id: f.id, tag: f.faction, n: f.stocks });
    if (f.stocks <= 0) this.winner = foe.slot;
  }

  private respawn(f: Fighter): void {
    f.x = this.world.map.pxW / 2 + (f.slot ? 70 : -70);
    f.y = 5 * TILE;
    f.vx = 0;
    f.vy = 0;
    f.percent = this.dawn;
    f.invuln = 130;
    f.stunHits = 0;
    f.fastFall = false;
    f.rose = false;
    f.jumpsLeft = f.stats.airJumps;
    f.dashesLeft = f.stats.airDashes;
    f.facing = f.slot ? -1 : 1;
    setState(f, 'free');
    this.world.emit('respawn', f.x, f.y - 12, { id: f.id, tag: f.faction });
  }
}
