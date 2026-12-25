import { makeBody, moveBody, touchesHazard } from './body';
import {
  applyChoice,
  computeStats,
  describeChoice,
  fuses,
  newBuild,
  rollChoices,
  swears,
  xpNeeded,
  type Build,
  type Choice,
  type ChoicePool,
} from './build';
import { openBag, stepBag, type BagView } from './bag';
import { ENEMY_TEAM, depthDamage, enrage, newEnemy } from './enemies';
import type { Enemy, EnemyKind, Fighter } from './entities';
import { newFighter, refreshStats, setState } from './fighter';
import { describeItem, rarityOf, sell, tidy } from './items';
import { STREAK, STREAK_NAMES, Streak } from './streak';
import { T, TILE, TileMap } from './tilemap';
import { imbue, pickTraits } from './traits';
import { World } from './world';
import { ENEMIES, bossName } from '../content/enemies';
import { otherFaction, type Faction } from '../content/factions';
import { FORMS } from '../content/forms';
import { AFFIXES, affixText } from '../content/weapons';
import { FORGED_ARMS } from '../content/forge';
import { TRAITS, type Trait } from '../content/traits';
import { RELICS, oathOf } from '../content/upgrades';
import { CHUNKS, CHUNK_H, CHUNK_W, GROUND_ROW } from '../content/rooms';
import { B } from '../core/buttons';
import { clamp } from '../core/math';
import { Rng } from '../core/rng';

export type RoomType = 'skill' | 'passive' | 'weapon' | 'elite' | 'rest' | 'shop' | 'boss';

export const ROOM_LABELS: Record<RoomType, string> = {
  skill: 'Skill',
  passive: 'Blessing',
  weapon: 'Weapon',
  elite: 'Elite: relic',
  rest: 'Rest',
  shop: 'Shop',
  boss: 'Boss',
};

/** Surprises that a normal room can hold. */
export type Twist = 'ambush' | 'cursed' | 'thief' | 'invader';

export const TWISTS: Record<Twist, { name: string; text: string }> = {
  ambush: { name: 'Ambush', text: 'More are waiting' },
  cursed: { name: 'Cursed gold', text: 'Double coins, harder hits' },
  thief: { name: 'Gold thief', text: 'Catch it before it gets away' },
  invader: { name: 'Invasion', text: 'Someone is coming for you' },
};
const TWIST_CHANCE = 0.4;
/** How often an elite leads a normal room, from the first room where one can. */
const championChance = (depth: number): number =>
  depth < 5 ? 0 : Math.min(0.6, 0.2 + 0.03 * (depth - 5));
/** First room in which the elites of an elite room have two traits each. */
const TWO_TRAITS_FROM = 13;
const THIEF_TIME = 15 * 60;
const THIEF_LOOT = 8;
/** First room an invader can enter, how long it takes to arrive, and the coins it is worth. */
const INVADER_FROM = 4;
const INVADER_DELAY = 200;
const INVADER_LOOT = 6;

export interface Portal {
  x: number;
  y: number;
  type: RoomType;
}

export interface Chest {
  x: number;
  y: number;
  open: boolean;
  pools: ChoicePool[];
}

export interface ShopItem {
  x: number;
  y: number;
  price: number;
  choice: Choice;
  sold: boolean;
}

/** The stall that fills the shelves with other goods, for a price that rises each time. */
export interface Refill {
  x: number;
  y: number;
  price: number;
}

/** What each shelf of a shop holds, from left to right. */
const SHELVES: readonly (ChoicePool | 'heal')[] = ['heal', 'passive', 'skill', 'weapon', 'relic'];

/** Prices in a shop. Things with a rarity cost more the better they are. */
const PRICE = {
  heal: 25,
  passive: 60,
  mastery: 60,
  skill: 85,
  form: 130,
  weapon: [55, 80, 115, 155],
  relic: [70, 95, 125, 165],
  refill: 25,
  refillMore: 20,
} as const;

export function priceOf(c: Choice): number {
  if (c.kind === 'weapon' || c.kind === 'relic') return PRICE[c.kind][rarityOf(c)];
  if (c.kind === 'skill' && c.form) return PRICE.form;
  return PRICE[c.kind];
}

export interface Pick {
  pool: ChoicePool;
  cards: Choice[];
  sel: number;
  /** Frames since it opened. Input is ignored at first, to stop accidents. */
  t: number;
}

export interface RoomLayout {
  map: TileMap;
  spawn: { x: number; y: number };
  ground: { x: number; y: number }[];
  air: { x: number; y: number }[];
  coins: { x: number; y: number }[];
  /** Floor height and the x range of the calm area at the end. */
  exitX: number;
  floor: number;
}

const CEILING = 3;
const START_W = 8;
const END_W = 18;
const PICK_LOCK = 24;

/** Lets the computer take one of these cards, and put its things in order afterwards. */
export function takeCard(b: Build, cards: readonly Choice[], rng: Rng): Choice {
  // It would not throw an evolved skill away for a fresh one.
  const good = cards.filter((c) => c.kind !== 'skill' || !c.replaces || !b.skills[c.slot]?.form);
  const card = good.find((c) => swears(c, b) || fuses(c, b)) ?? rng.pick(good);
  applyChoice(b, card);
  tidy(b);
  return card;
}

/** Coins left where a player fell, until they come back for them, fall again or leave the room. */
export interface Grave {
  x: number;
  y: number;
  coins: number;
}
const GRAVE_SHARE = 0.5;

export const RESPAWN_FRAMES = 120;

/** Chains random chunks between a start and an exit area. */
export function buildRoom(rng: Rng, chunks: number): RoomLayout {
  const w = START_W + chunks * CHUNK_W + END_W;
  const h = CEILING + CHUNK_H + 3;
  const map = new TileMap(w, h, true);
  const layout: RoomLayout = {
    map,
    spawn: { x: 3 * TILE, y: (CEILING + GROUND_ROW) * TILE },
    ground: [],
    air: [],
    coins: [],
    exitX: (START_W + chunks * CHUNK_W) * TILE,
    floor: (CEILING + GROUND_ROW) * TILE,
  };
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < CEILING; y++) map.set(x, y, T.Solid);
    for (let y = CEILING + CHUNK_H; y < h; y++) map.set(x, y, T.Solid);
    const plain = x < START_W || x >= w - END_W;
    if (plain) for (let y = CEILING + GROUND_ROW; y < h; y++) map.set(x, y, T.Solid);
  }
  const kinds: Record<string, number> = { '#': T.Solid, '-': T.Platform, '^': T.Hazard };
  const order = rng.shuffle(CHUNKS).slice(0, chunks);
  order.forEach((chunk, i) => {
    const flip = rng.chance(0.5);
    for (let cy = 0; cy < CHUNK_H; cy++)
      for (let cx = 0; cx < CHUNK_W; cx++) {
        const c = chunk[cy][flip ? CHUNK_W - 1 - cx : cx];
        const tx = START_W + i * CHUNK_W + cx;
        const ty = CEILING + cy;
        if (kinds[c]) map.set(tx, ty, kinds[c]);
        const at = { x: (tx + 0.5) * TILE, y: (ty + 1) * TILE };
        if (c === 'g') layout.ground.push(at);
        else if (c === 'f') layout.air.push(at);
        else if (c === 'c') layout.coins.push(at);
      }
  });
  return layout;
}

/** The boss a player meets after `met` others: those of their own side, then the other side's. */
export const bossAfter = (side: Faction, met: number): [Faction, 0 | 1] => [
  met % 4 < 2 ? side : otherFaction(side),
  met % 2 ? 1 : 0,
];
/** Extra health of bosses in later hunts, so that their trophies have to be earned. */
const SEASONED = 1.75;
/** The room of a later hunt that holds two bosses at once, and the share of health each has. */
const PAIR = { room: 15, health: 0.8 } as const;

/** A single screen with a few platforms, for bosses. */
function buildBossRoom(): RoomLayout {
  const layout = buildRoom(new Rng(1), 0);
  const w = 40;
  const h = layout.map.h;
  const map = new TileMap(w, h, true);
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; y++)
      if (y < CEILING || y >= CEILING + GROUND_ROW) map.set(x, y, T.Solid);
  const platform = (x0: number, x1: number, y: number): void => {
    for (let x = x0; x <= x1; x++) map.set(x, CEILING + y, T.Platform);
  };
  platform(6, 11, 10);
  platform(28, 33, 10);
  platform(16, 23, 7);
  return { ...layout, map, exitX: 24 * TILE, ground: [{ x: 28 * TILE, y: layout.floor }] };
}

/** Every so many rooms holds a boss. */
export const BOSS_EVERY = 5;

/**
 * How deep a later round starts. It follows the character's level, so a strong one meets
 * worthy foes and one that fell behind gets an easier time.
 */
export const startDepth = (b: Build): number => Math.floor((b.level - 1) * 0.75);

/** One player's journey through phase 1. */
export class RunSession {
  world!: World;
  fighter!: Fighter;
  readonly build: Build;
  room = 0;
  type: RoomType = 'skill';
  cleared = false;
  twist: Twist | null = null;
  /** How the twist of this room turned out, once it has. */
  outcome = '';
  private ambush = 0;
  /** Frames before an invader arrives. */
  private invasion = 0;
  invader: Enemy | null = null;
  /** The last great moment, an oath or a fusion, and the frames since. */
  news: { title: string; text: string; t: number } | null = null;
  /** The open bag. */
  bag: BagView | null = null;
  /** Frames since it arrived. */
  invaded = 0;
  chest: Chest | null = null;
  portals: Portal[] = [];
  shop: ShopItem[] = [];
  refill: Refill | null = null;
  grave: Grave | null = null;
  pick: Pick | null = null;
  /** Counts down through a door: the room changes halfway. */
  fade = 0;
  deaths = 0;
  kills = 0;
  dealt = 0;
  readonly streak: Streak;
  private taught = false;
  /** Health and blows landed a frame ago, to notice a wound or a hit. */
  private last = { hp: 0, hits: 0 };
  /** Traits of the bosses met in this phase, so that none comes twice. */
  private readonly ordeals: Trait[] = [];
  private queue: ChoicePool[] = [];
  private nextRoom: RoomType = 'skill';
  private prevInput = 0;
  private readonly rooms: Rng;
  private readonly loot: Rng;

  /** Whether this is the second round or a later one. Only those have trophies to win. */
  readonly later: boolean;
  /** Rooms skipped at the start of a later round. */
  private readonly start: number;

  /** Pass `carry` to go on with a character from an earlier round. */
  constructor(
    readonly faction: Faction,
    seed: number,
    readonly slot = 0,
    carry: Build | null = null,
  ) {
    this.build = carry ?? newBuild(faction);
    this.build.trophies = 0;
    this.streak = new Streak(faction);
    this.later = carry !== null;
    this.room = this.start = startDepth(this.build);
    // Rooms and loot use separate streams, so both players of a match meet the
    // same rooms whatever cards they pick.
    this.rooms = new Rng(seed);
    this.loot = new Rng(seed ^ 0x5bd1e995 ^ (slot * 7919));
    this.enter('skill');
    if (!carry) this.queue.push('skill');
  }

  /** Rooms gone through in this phase, counting the current one. */
  get visited(): number {
    return this.room - this.start;
  }

  /** The thing in reach that the player could use by pressing up. */
  get prompt(): { x: number; y: number; text: string } | null {
    const f = this.fighter;
    if (f.state === 'dead' || !f.grounded) return null;
    for (const p of this.portals)
      if (Math.abs(p.x - f.x) < 16) return { x: p.x, y: p.y - 58, text: 'Enter' };
    for (const s of this.shop)
      if (!s.sold && Math.abs(s.x - f.x) < 16) return { x: s.x, y: s.y - 58, text: 'Buy' };
    if (this.refill && Math.abs(this.refill.x - f.x) < 16)
      return { x: this.refill.x, y: this.refill.y - 58, text: 'New goods' };
    return null;
  }

  private enter(type: RoomType, forced?: Twist): void {
    this.room++;
    this.type = type;
    this.cleared = false;
    this.twist = null;
    this.outcome = '';
    this.ambush = 0;
    this.invasion = 0;
    this.invader = null;
    this.chest = null;
    this.portals = [];
    this.shop = [];
    this.refill = null;
    this.grave = null;
    const rng = this.rooms.fork();
    const depth = this.room;
    const quiet = type === 'rest' || type === 'shop';
    const layout =
      type === 'boss'
        ? buildBossRoom()
        : buildRoom(rng, quiet ? 1 : clamp(2 + Math.floor(depth / 3), 2, 4));
    const world = new World('run', layout.map, rng);
    const old = this.fighter as Fighter | undefined;
    const f = newFighter(world, 0, this.build, layout.spawn.x, layout.spawn.y);
    f.slot = this.slot;
    f.facing = 1;
    if (old) {
      f.hp = Math.max(old.hp, 1);
      f.cd = old.cd;
      f.cdMax = old.cdMax;
      f.tally = old.tally;
      f.hitCount = old.hitCount;
      f.input = old.input;
      f.rage = old.rage;
      f.rageLevel = old.rageLevel;
      f.rageForm = old.rageForm;
    }
    world.fighters.push(f);
    this.world = world;
    this.fighter = f;

    for (const c of layout.coins) {
      const body = makeBody(c.x, c.y - 4, 8, 8);
      world.pickups.push({ kind: 'coin', body, value: 5, age: 0, dead: false });
    }
    this.layoutExit = layout;
    if (type === 'boss') this.guard(layout, rng, depth);
    else if (!quiet) {
      // The first room of a phase and elite rooms are left as they are.
      const plain = type !== 'elite' && this.visited > 1;
      if (forced) this.twist = forced;
      else if (plain && rng.chance(TWIST_CHANCE))
        this.twist = rng.pick(
          (Object.keys(TWISTS) as Twist[]).filter((t) => t !== 'invader' || depth >= INVADER_FROM),
        );
      this.populate(layout, rng, depth, type === 'elite');
    } else {
      if (type === 'rest') {
        this.fighter.hp = this.fighter.stats.maxHp;
        this.build.coins += 25;
        world.emit('heal', f.x, f.y - 30, { n: 100, id: f.id });
      } else this.stockShop(layout);
      this.clear();
    }
  }

  private layoutExit!: RoomLayout;

  /** Places the boss of a room. In later hunts it has a trait, and the third one is a pair. */
  private guard(layout: RoomLayout, rng: Rng, depth: number): void {
    const { world, build, faction } = this;
    const at = layout.ground[0];
    const add = (side: Faction, variant: 0 | 1, x: number): Enemy => {
      const e = newEnemy(world, 'boss', side, x, at.y, depth, false, variant);
      if (this.later) e.hp = e.maxHp *= SEASONED;
      world.enemies.push(e);
      return e;
    };
    const short = (e: Enemy): string[] => bossName(e.faction, e.variant).split(', ');
    if (this.later && this.visited === PAIR.room) {
      const v = build.met++ % 2 ? 1 : 0;
      const pair = [add(faction, v, at.x), add(otherFaction(faction), v, at.x - 7 * TILE)];
      for (const e of pair) e.hp = e.maxHp *= PAIR.health;
      this.news = {
        title: pair.map((e) => short(e)[0]).join(' and '),
        text: 'They strike in turn. When one falls, the other rages.',
        t: 0,
      };
      return;
    }
    const boss = add(...bossAfter(faction, build.met++), at.x);
    if (this.later) {
      imbue(boss, pickTraits(rng, 'boss', 1, this.ordeals));
      this.ordeals.push(...boss.traits);
    }
    const [title, rank] = short(boss);
    const traits = boss.traits.map((t) => ` ${TRAITS[t].name}: ${TRAITS[t].text}.`);
    this.news = {
      title,
      text: `${rank[0].toUpperCase()}${rank.slice(1)}.${traits.join('')}`,
      t: 0,
    };
  }

  private populate(layout: RoomLayout, rng: Rng, depth: number, elite: boolean): void {
    const { world } = this;
    const pool = (Object.keys(ENEMIES) as EnemyKind[]).filter(
      (k) => ENEMIES[k].from <= depth && (ENEMIES[k].side ?? this.faction) === this.faction,
    );
    const bag = pool.flatMap((k) => Array<EnemyKind>(ENEMIES[k].weight).fill(k));
    const ground = rng.shuffle(layout.ground);
    const air = rng.shuffle(layout.air);
    let count = Math.min(4 + Math.floor(depth * 0.7), 10);
    if (this.twist === 'ambush') {
      this.ambush = Math.ceil(count * 0.5);
      count = Math.ceil(count * 0.6);
    }
    if (this.twist === 'invader') {
      this.invasion = INVADER_DELAY;
      count = Math.ceil(count * 0.5);
    }
    // Elites keep to their own rooms at first. Deeper down, one may lead any pack.
    const champion = this.twist !== 'invader' && rng.chance(championChance(depth));
    let elites = elite ? 2 : champion ? 1 : 0;
    const taken: Trait[] = [];
    for (let i = 0; i < count; i++) {
      let kind = rng.pick(bag);
      if (kind === 'flyer' && air.length === 0) kind = 'grunt';
      const { most = Infinity } = ENEMIES[kind];
      if (world.enemies.filter((e) => e.kind === kind).length >= most) kind = 'grunt';
      const spots = kind === 'flyer' ? air : ground;
      const at = spots[i % spots.length];
      if (!at) continue;
      // Extra foes on the same spot stand a little apart.
      const x = at.x + (i >= spots.length ? rng.range(-10, 10) : 0);
      const e = newEnemy(world, kind, this.faction, x, at.y, depth, elites-- > 0);
      if (e.elite) {
        imbue(e, pickTraits(rng, kind, elite && depth >= TWO_TRAITS_FROM ? 2 : 1, taken));
        taken.push(...e.traits);
      }
      world.enemies.push(e);
    }
    if (this.twist === 'cursed')
      for (const e of world.enemies) {
        e.dmg *= 1.3;
        e.loot = 2;
      }
    if (this.twist === 'thief') {
      const at = ground[ground.length - 1];
      const thief = newEnemy(world, 'grunt', this.faction, at.x, at.y, depth);
      thief.thief = THIEF_TIME;
      thief.loot = THIEF_LOOT;
      world.enemies.push(thief);
    }
  }

  /** A knight of the other side steps in, close enough to be seen but not to strike. */
  private invade(): void {
    const { world, fighter: f, room } = this;
    this.invasion = 0;
    const far = (p: { x: number }): number => Math.abs(Math.abs(p.x - f.x) - 130);
    const at = [...this.layoutExit.ground].sort((a, b) => far(a) - far(b))[0];
    const side = this.faction === 'hell' ? 'heaven' : 'hell';
    const knight = newEnemy(world, 'invader', side, at.x, at.y, room);
    knight.loot = INVADER_LOOT;
    knight.facing = f.x > at.x ? 1 : -1;
    world.enemies.push(knight);
    this.invader = knight;
    this.invaded = 0;
    this.outcome = 'Heavy hits break its guard';
    world.emit('invade', at.x, at.y - 13, { tag: side });
  }

  /** The second wave of an ambush comes up around the player. */
  private springAmbush(): void {
    const { world, fighter: f } = this;
    const spots = this.layoutExit.ground
      .filter((p) => Math.abs(p.x - f.x) > 40)
      .sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))
      .slice(0, 4);
    const kinds = (['grunt', 'hopper', 'charger'] as const).filter(
      (k) => ENEMIES[k].from <= this.room,
    );
    for (let i = 0; i < this.ambush; i++) {
      const at = spots[i % spots.length];
      const x = at.x + (i >= spots.length ? world.rng.range(-10, 10) : 0);
      world.enemies.push(newEnemy(world, world.rng.pick(kinds), this.faction, x, at.y, this.room));
    }
    this.ambush = 0;
    this.outcome = 'Here they come!';
    world.emit('ambush', f.x, f.y - 40, {});
  }

  /** Later rounds pay more coins, so things cost more as well. */
  private scaled(price: number): number {
    return Math.round(price * (1 + 0.1 * this.start));
  }

  private stockShop(layout: RoomLayout): void {
    const stand = (i: number): number => layout.spawn.x + (5 + i * 4) * TILE;
    this.shop = SHELVES.map((_, i) => ({
      choice: { kind: 'heal' },
      price: 0,
      x: stand(i),
      y: layout.floor,
      sold: true,
    }));
    this.refill = {
      x: stand(SHELVES.length),
      y: layout.floor,
      price: this.scaled(PRICE.refill),
    };
    this.fillShelves();
    // The shop needs a level floor to stand on.
    for (let x = 0; x < layout.map.w; x++)
      for (let y = CEILING; y < layout.map.h; y++)
        layout.map.set(x, y, y >= CEILING + GROUND_ROW ? T.Solid : T.Empty);
    this.world.pickups = [];
  }

  /** Puts something new on every shelf. */
  private fillShelves(): void {
    this.shop.forEach((item, i) => {
      const pool = SHELVES[i];
      const shown = item.sold ? null : describeChoice(item.choice, this.build).title;
      const roll = (): Choice =>
        pool === 'heal' ? { kind: 'heal' } : rollChoices(this.build, pool, this.loot, this.room)[0];
      item.choice = roll();
      // Paying for the very same thing would be a letdown.
      for (let k = 0; k < 6 && pool !== 'heal'; k++) {
        if (describeChoice(item.choice, this.build).title !== shown) break;
        item.choice = roll();
      }
      item.price = this.scaled(priceOf(item.choice));
      item.sold = false;
    });
  }

  private clear(): void {
    this.cleared = true;
    const { exitX, floor } = this.layoutExit;
    this.world.vacuum = true;
    const pools: Partial<Record<RoomType, ChoicePool[]>> = {
      skill: ['skill'],
      passive: ['passive'],
      weapon: ['weapon'],
      elite: ['relic'],
      boss: ['relic', this.evolved ? 'passive' : 'skill'],
    };
    const pool = pools[this.type];
    if (pool) this.chest = { x: exitX + 3 * TILE, y: floor, open: false, pools: pool };
    const next = this.doors();
    this.portals = next.map((type, i) => ({ x: exitX + (8 + i * 5) * TILE, y: floor, type }));
    this.world.emit('clear', exitX, floor);
  }

  /** Nothing is left to learn once both skills have evolved. */
  private get evolved(): boolean {
    return this.build.skills.every((s) => s?.form);
  }

  private doors(): RoomType[] {
    const skill = this.evolved ? 'elite' : 'skill';
    // Counted from the start of this phase, so both players meet as many however deep they are.
    if ((this.visited + 1) % BOSS_EVERY === 0) return ['boss'];
    // Coins saved from the last round are worth nothing without somewhere to spend them.
    if (this.start > 0 && this.visited === 1 && this.build.coins >= 50) return ['shop', skill];
    const pool: RoomType[] = [skill, 'passive', 'weapon', skill, 'passive'];
    if (this.room >= 2) pool.push('elite', 'elite');
    if (this.room >= 2 && this.type !== 'shop' && this.build.coins >= 50) pool.push('shop', 'shop');
    if (this.fighter.hp < this.fighter.stats.maxHp * 0.6 && this.type !== 'rest')
      pool.push('rest', 'rest');
    const a = this.loot.pick(pool);
    return [a, this.loot.pick(pool.filter((t) => t !== a))];
  }

  update(input: number): void {
    const pressed = input & ~this.prevInput;
    this.prevInput = input;

    if (this.pick) {
      this.stepPick(this.pick, pressed);
      return;
    }
    if (this.bag) {
      this.stepBagView(this.bag, pressed);
      return;
    }
    if (this.fade > 0) {
      this.fade--;
      if (this.fade === 14) this.enter(this.nextRoom);
      return;
    }
    if (this.queue.length > 0) {
      const pool = this.queue.shift()!;
      this.pick = {
        pool,
        cards: rollChoices(this.build, pool, this.loot, this.room),
        sel: 1,
        t: 0,
      };
      return;
    }

    const { world, fighter } = this;
    if (pressed & B.Bag && fighter.state !== 'dead') {
      this.bag = openBag();
      return;
    }
    world.step([input]);
    this.readEvents();
    if (fighter.state === 'dead') {
      if (fighter.t > RESPAWN_FRAMES) this.respawn();
      return;
    }
    if (fighter.hp <= 0) {
      this.die();
      return;
    }
    if (touchesHazard(world.map, fighter) || fighter.y > world.map.pxH + 30) this.burnFeet();
    if (this.news) this.news.t++;
    if (this.invader) this.invaded++;
    if (this.invasion > 0 && --this.invasion === 0) this.invade();
    if (!this.cleared && world.enemies.length === 0) {
      if (this.ambush > 0) this.springAmbush();
      else if (this.invasion > 0) this.invade();
      else this.clear();
    }

    if (
      this.chest &&
      !this.chest.open &&
      Math.abs(this.chest.x - fighter.x) < 16 &&
      fighter.grounded
    ) {
      this.chest.open = true;
      this.queue.push(...this.chest.pools);
      world.emit('chest', this.chest.x, this.chest.y);
    }
    this.reclaim();
    if (pressed & B.Up && fighter.grounded && fighter.state === 'free') this.interact();
  }

  /** Walking over a lost purse picks it up. */
  private reclaim(): void {
    const { grave: p, fighter: f, world } = this;
    if (!p || Math.abs(p.x - f.x) > 14 || Math.abs(p.y - f.y) > 24) return;
    this.build.coins += p.coins;
    this.grave = null;
    world.emit('reclaim', p.x, p.y - 12, { id: f.id, n: p.coins, tag: f.faction });
  }

  private interact(): void {
    const { fighter: f, world } = this;
    const door = this.portals.find((p) => Math.abs(p.x - f.x) < 16);
    if (door) {
      this.nextRoom = door.type;
      this.fade = 28;
      world.emit('door', door.x, door.y - 20);
      return;
    }
    const { refill } = this;
    if (refill && Math.abs(refill.x - f.x) < 16) {
      if (this.build.coins < refill.price) {
        world.emit('deny', refill.x, refill.y - 30);
        return;
      }
      this.build.coins -= refill.price;
      refill.price += this.scaled(PRICE.refillMore);
      this.fillShelves();
      world.emit('buy', refill.x, refill.y - 30);
      return;
    }
    const item = this.shop.find((s) => !s.sold && Math.abs(s.x - f.x) < 16);
    if (!item) return;
    if (this.build.coins < item.price) {
      world.emit('deny', item.x, item.y - 30);
      return;
    }
    this.build.coins -= item.price;
    item.sold = true;
    this.take(item.choice);
    world.emit('buy', item.x, item.y - 30);
  }

  private take(c: Choice): void {
    const oath = swears(c, this.build) && c.kind === 'passive' ? oathOf(c.id) : null;
    applyChoice(this.build, c);
    if (oath) {
      this.boast(`Oath of ${oath.name}`, oath.text);
    } else if (c.kind === 'skill' && c.form) {
      const { name, text } = FORMS[c.id][c.form - 1];
      this.boast(name, text);
    }
    if (c.kind === 'weapon' && this.build.weapon !== c.weapon)
      this.news = { title: 'In the bag', text: 'The weapon in your hand is rarer', t: 0 };
    if (c.kind === 'heal') this.fighter.hp = this.fighter.stats.maxHp;
    refreshStats(this.fighter, 'run');
    // More than it can carry: something has to go.
    if (this.build.spill) this.bag = openBag();
  }

  private boast(title: string, text: string): void {
    this.news = { title, text, t: 0 };
    this.world.emit('oath', this.fighter.x, this.fighter.y - 13, { tag: this.faction });
  }

  /** Called when phase 1 runs out: settles any card still being chosen. */
  finish(): void {
    if (this.pick) this.take(this.pick.cards[this.pick.sel]);
    this.pick = null;
    this.closeBag();
  }

  private closeBag(): void {
    this.bag = null;
    if (this.build.spill) sell(this.build, this.build.spill);
    // The press that closed it must not also do something in the room.
    this.fighter.input = 0xffff;
  }

  private stepBagView(v: BagView, pressed: number): void {
    const done = stepBag(v, this.build, pressed);
    if (done === 'close') this.closeBag();
    else if (done) {
      const { x, y } = this.fighter;
      if (typeof done === 'object') {
        const { title } = describeItem(done.made);
        const { made, trait } = done;
        this.closeBag();
        if (made.kind === 'relic') this.boast(`Forged: ${title}`, RELICS[made.id].text);
        else if (trait)
          this.boast(`${AFFIXES[trait].name} ${title}`, affixText(made.weapon, trait));
        else this.boast(`Forged: ${title}`, `${FORGED_ARMS[made.weapon.cls].text}.`);
      } else this.world.emit(done === 'deny' ? 'deny' : 'buy', x, y - 30);
      refreshStats(this.fighter, 'run');
      this.fighter.hp = Math.min(this.fighter.hp, this.fighter.stats.maxHp);
    }
  }

  private stepPick(p: Pick, pressed: number): void {
    p.t++;
    if (p.t < PICK_LOCK) return;
    const move = (pressed & B.Right ? 1 : 0) - (pressed & B.Left ? 1 : 0);
    if (move !== 0) p.sel = (p.sel + move + p.cards.length) % p.cards.length;
    if (pressed & (B.Attack | B.Jump)) {
      this.take(p.cards[p.sel]);
      this.pick = null;
      // The press that chose the card must not also swing the weapon.
      this.fighter.input = 0xffff;
      this.world.emit('levelup', this.fighter.x, this.fighter.y - 12, { tag: 'pick' });
    }
  }

  private readEvents(): void {
    const { world, build, fighter } = this;
    const slain = this.kills;
    let trophy = false;
    for (const e of world.events) {
      if (e.type === 'kill' || e.type === 'bosskill') this.kills++;
      if (e.type === 'bosskill') {
        const other = world.enemies.find((o) => o.kind === 'boss' && !o.dead);
        if (other) enrage(world, other);
        else if (this.later) {
          build.trophies++;
          trophy = true;
        }
      }
      if (e.type === 'escape') this.outcome = 'It got away';
      if (e.type === 'kill' && e.id === this.invader?.id) this.outcome = 'Invader defeated';
      if (e.type !== 'pickup') continue;
      if (e.tag === 'coin') build.coins += Math.round(e.n * fighter.stats.greed);
      else if (e.tag === 'heart') fighter.hp = Math.min(fighter.stats.maxHp, fighter.hp + e.n);
      else this.gainXp(e.n * fighter.stats.greed);
    }
    this.dealt = fighter.tally.dealt;
    this.stepStreak(this.kills - slain);
    if (trophy) this.boast('Trophy', 'Tougher in the next duel');
  }

  private stepStreak(slain: number): void {
    const { streak, last, fighter: f, world } = this;
    if (slain > 0 && streak.add(slain)) {
      world.emit('streak', f.x, f.y - f.h, { n: streak.rank, id: f.id, tag: f.faction });
      // Told once, the first time it matters.
      if (!this.later && !this.taught) {
        const { name, rule } = STREAK_NAMES[f.faction];
        this.news = { title: name, text: rule, t: 0 };
        this.taught = true;
      }
    }
    // Doors, cards and cleared rooms are no time to lose it.
    if (world.enemies.length > 0) streak.step(f.tally.hits > last.hits, f.hp < last.hp);
    this.last = { hp: f.hp, hits: f.tally.hits };
    f.streak = streak.rank;
  }

  private gainXp(n: number): void {
    const { build, fighter, world } = this;
    build.xp += n * (1 + STREAK.xp * this.streak.rank);
    while (build.xp >= xpNeeded(build.level)) {
      build.xp -= xpNeeded(build.level);
      build.level++;
      this.queue.push('level');
      refreshStats(fighter, 'run');
      fighter.hp = Math.min(fighter.stats.maxHp, fighter.hp + fighter.stats.maxHp * 0.15);
      world.emit('levelup', fighter.x, fighter.y - 12, { n: build.level });
    }
  }

  private burnFeet(): void {
    const { fighter: f, world } = this;
    if (f.invuln < 20) {
      f.hp -= 9 * depthDamage(this.room);
      f.flash = 6;
      f.invuln = 50;
      world.emit('lava', f.x, f.y);
    }
    if (f.y > world.map.pxH + 30) {
      f.x = f.safeX;
      f.y = f.safeY;
    }
    f.vy = -8.2;
    f.jumpsLeft = f.stats.airJumps;
    f.dashesLeft = f.stats.airDashes;
    f.jumpHeld = false;
    f.fastFall = false;
    setState(f, 'free');
    if (f.hp <= 0) this.die();
  }

  private die(): void {
    const { fighter: f, world } = this;
    this.deaths++;
    this.streak.end();
    f.streak = 0;
    f.hp = 0;
    f.burn = null;
    f.marks = null;
    f.ward = 0;
    f.aegis = 0;
    f.skill = null;
    setState(f, 'dead');
    // Half the purse stays behind, somewhere it can be reached. An older one is gone for good.
    const lost = Math.ceil(this.build.coins * GRAVE_SHARE);
    this.build.coins -= lost;
    this.grave = lost > 0 ? { x: f.safeX, y: f.safeY, coins: lost } : null;
    world.shots = world.shots.filter((s) => s.team !== ENEMY_TEAM);
    world.emit('down', f.x, f.y - 12, { id: f.id, tag: f.faction });
  }

  private respawn(): void {
    const { fighter: f, world } = this;
    const { spawn } = this.layoutExit;
    f.x = spawn.x;
    f.y = spawn.y;
    f.vx = 0;
    f.vy = 0;
    f.hp = f.stats.maxHp;
    f.invuln = 90;
    f.hitstop = 0;
    f.drop = 0;
    setState(f, 'free');
    moveBody(world.map, f);
    world.emit('respawn', f.x, f.y - 12, { id: f.id, tag: f.faction });
  }
}

export type Difficulty = 'easy' | 'normal' | 'hard';

/** Upgrades a computer player gathers over a full five-minute phase 1. */
const RIVAL_PICKS: Record<Difficulty, number> = { easy: 9, normal: 15, hard: 21 };

/** Later rounds give people fewer level-ups, so the computer slows down as well. */
const LATER_ROUNDS = 0.8;
const RIVAL_XP = 38;
/** Price of one upgrade for the computer. */
const RIVAL_SHOP = 75;
/** Coins it puts aside for the forge with every upgrade, and what each room of depth adds. */
const RIVAL_SAVES = { base: 5, room: 2.4 } as const;

/** Stands in for the computer's phase 1: grows a build at a steady pace. */
export class RivalRun {
  readonly build: Build;
  room = 1;
  private readonly rng: Rng;
  private taken = 0;
  /** Picks and depth at the start of this round, and picks to come. */
  private before = 0;
  private start = 0;
  private later = false;
  /** Coins put aside for the forge. Anything above that was a gift. */
  private saved = 0;
  private due: number;

  constructor(
    faction: Faction,
    seed: number,
    private readonly difficulty: Difficulty,
  ) {
    this.build = newBuild(faction);
    this.rng = new Rng(seed ^ 0x9e3779b9);
    this.due = RIVAL_PICKS[difficulty];
    this.gain('skill');
  }

  get visited(): number {
    return this.room - this.start;
  }

  /** Starts another phase 1 with the build as it is. `share` is its length next to a full one. */
  nextRound(share = 1): void {
    this.due = Math.round(RIVAL_PICKS[this.difficulty] * LATER_ROUNDS * share);
    this.before = this.taken;
    this.start = startDepth(this.build);
    this.room = this.start + 1;
    this.build.trophies = 0;
    this.later = true;
    // It never walks into a shop, so coins won as a consolation are spent here.
    while (this.build.coins >= this.saved + RIVAL_SHOP) {
      this.build.coins -= RIVAL_SHOP;
      this.gain('level');
    }
  }

  /** `progress` runs from 0 to 1 over the phase. */
  update(progress: number): void {
    const goal = this.before + Math.floor(progress * this.due);
    const cycle: ChoicePool[] = ['level', 'skill', 'level', 'weapon', 'relic'];
    while (this.taken < goal) {
      const { greed } = computeStats(this.build);
      this.build.coins += Math.round((RIVAL_SAVES.base + RIVAL_SAVES.room * this.room) * greed);
      this.gain(cycle[this.taken % cycle.length]);
      this.saved = this.build.coins;
      this.taken++;
      this.room = this.start + 1 + Math.floor((this.taken - this.before) * 0.55);
      // Every boss it has gone past.
      if (this.later) this.build.trophies = Math.floor((this.visited - 1) / BOSS_EVERY);
      // Levels come from experience, as they do for a person, so they slow down over time.
      this.build.xp += RIVAL_XP * greed;
      while (this.build.xp >= xpNeeded(this.build.level))
        this.build.xp -= xpNeeded(this.build.level++);
    }
  }

  private gain(pool: ChoicePool): void {
    takeCard(this.build, rollChoices(this.build, pool, this.rng, this.room), this.rng);
  }
}
