import { makeBody, moveBody, touchesHazard } from './body';
import {
  applyChoice,
  computeStats,
  costs,
  describeChoice,
  fuses,
  melds,
  needsSlot,
  placeFor,
  newBuild,
  rollChoices,
  rollRelics,
  unionsOf,
  weakestSlot,
  xpNeeded,
  type Build,
  type Choice,
  type ChoicePool,
  type SkillSlot,
} from './build';
import { openBag, stepBag, type BagView } from './bag';
import { ENEMY_TEAM, depthDamage, enrage, newEnemy } from './enemies';
import type { Enemy, EnemyKind, Fighter, Gear } from './entities';
import { newFighter, refreshStats, setState } from './fighter';
import { gearInReach } from './gear';
import { describeItem, gainItem, hasRoom, rarityOf, sell, tidy, worthOf, type Item } from './items';
import { STREAK, STREAK_NAMES, Streak } from './streak';
import { T, TILE, TileMap } from './tilemap';
import { imbue, pickTraits } from './traits';
import { World } from './world';
import { bossAfter, bossName, drawLords } from '../content/bosses';
import { ENEMIES } from '../content/enemies';
import { RITES_MOST, seasoned } from '../content/rites';
import { otherFaction, realmOf, type Faction } from '../content/factions';
import { SKILLS, isFused, topRank, type SkillId } from '../content/skills';
import { AFFIXES, affixText, rollWeapon } from '../content/weapons';
import { FORGED_ARMS } from '../content/forge';
import { TRAITS, type Trait } from '../content/traits';
import { RELICS } from '../content/upgrades';
import { CHUNKS, CHUNK_H, CHUNK_W, GROUND_ROW } from '../content/rooms';
import { B } from '../core/buttons';
import { clamp } from '../core/math';
import { Rng } from '../core/rng';

/**
 * What a door leads to. `spell` and `altar` end with a chest of cards. Behind `arms` and `relic`
 * waits an elite who carries one, and behind `horde` a crowd with full pockets.
 */
export type RoomType = 'spell' | 'altar' | 'arms' | 'relic' | 'horde' | 'rest' | 'shop' | 'boss';

export const ROOM_LABELS: Record<RoomType, string> = {
  spell: 'New spell',
  altar: 'Altar',
  arms: 'Armed elite',
  relic: 'Relic bearer',
  horde: 'Horde',
  rest: 'Rest',
  shop: 'Shop',
  boss: 'Boss',
};

/** Written over a door: what one gets behind it, in a word or two. */
export const DOOR_LABELS: Record<RoomType, string> = {
  spell: 'New spell',
  altar: 'Empower',
  arms: 'Weapon',
  relic: 'Relic',
  horde: 'Gold',
  rest: 'Heal',
  shop: 'Shop',
  boss: 'Boss',
};

/** Said on the way in, the first time a door of that kind is taken. */
export const ROOM_HINTS: Partial<Record<RoomType, string>> = {
  altar: 'Its chest deepens or fuses the spells you know',
  arms: 'The elite drops the weapon it carries',
  relic: 'The elite drops the relic it wears',
  horde: 'Many foes, much gold, and one of them carries something',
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

/** Chances that somebody in a room carries something to wear, and what a Miser's Purse adds. */
const CARRIES = { common: 0.2, champion: 0.55, purse: 0.18 } as const;
/** How many more foes come in a horde, and what each is worth in coins. */
const HORDE = { more: 1.7, loot: 1.6, health: 0.7 } as const;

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
const SHELVES: readonly (ChoicePool | 'heal')[] = ['heal', 'spell', 'altar', 'weapon', 'relic'];

/** Prices in a shop. Things with a rarity cost more the better they are. */
const PRICE = {
  heal: 25,
  learn: 60,
  rank: 75,
  rite: 80,
  turn: 60,
  union: 90,
  coins: 30,
  weapon: [55, 80, 115, 155],
  relic: [70, 95, 125, 165],
  refill: 25,
  refillMore: 20,
} as const;

export function priceOf(c: Choice): number {
  if (c.kind === 'weapon' || c.kind === 'relic') return PRICE[c.kind][rarityOf(c)];
  return PRICE[c.kind];
}

export interface Pick {
  pool: ChoicePool;
  cards: Choice[];
  sel: number;
  /** The slot pointed at while a new spell is told whose place to take, or null before that. */
  swap: number | null;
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
  // It would not throw a fused spell away for a fresh one.
  const lost = (c: Choice): boolean =>
    // What it has works, so it seldom trades it for something as good.
    (c.kind !== 'learn' && costs(b, c) && rng.chance(0.75)) ||
    (c.kind === 'learn' &&
      needsSlot(b, c) &&
      !melds(b, c.id, placeFor(b, c.id)) &&
      (isFused(b.skills[weakestSlot(b)]!.id) || rng.chance(0.6)));
  const good = cards.filter((c) => !lost(c));
  const pool = good.length ? good : cards;
  const card =
    pool.find((c) => c.kind === 'union') ?? pool.find((c) => fuses(c, b)) ?? rng.pick(pool);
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

/** Extra health of bosses in later hunts, so that their trophies have to be earned. */
const SEASONED = 1.5;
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
  type: RoomType = 'spell';
  cleared = false;
  twist: Twist | null = null;
  /** How the twist of this room turned out, once it has. */
  outcome = '';
  /** The side whose land this is, and whose creatures live here. */
  readonly realm: Faction;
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
  /** Doors whose hint has been given. */
  private readonly told = new Set<RoomType>();
  /** Health and blows landed a frame ago, to notice a wound or a hit. */
  private last = { hp: 0, hits: 0 };
  /** Traits of the bosses met in this phase, so that none comes twice. */
  private readonly ordeals: Trait[] = [];
  private queue: ChoicePool[] = [];
  private nextRoom: RoomType = 'spell';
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
    this.realm = realmOf(faction);
    this.build = carry ?? newBuild(faction);
    this.build.trophies = 0;
    this.streak = new Streak(faction);
    this.later = carry !== null;
    this.room = this.start = startDepth(this.build);
    // Rooms and loot use separate streams, so both players of a match meet the
    // same rooms whatever cards they pick.
    this.rooms = new Rng(seed);
    this.loot = new Rng(seed ^ 0x5bd1e995 ^ (slot * 7919));
    if (!this.build.lords.length) {
      const fate = new Rng(seed ^ 0x3c6ef372);
      this.build.lords = drawLords((of) => fate.shuffle(of));
    }
    this.enter('spell');
    if (!carry) this.queue.push('spell');
  }

  /** Rooms gone through in this phase, counting the current one. */
  get visited(): number {
    return this.room - this.start;
  }

  /** Side and place in the list of the boss that waits behind the next great door. */
  get nextLord(): [Faction, number] {
    return bossAfter(this.realm, this.build.met, this.build.lords);
  }

  /** The thing in reach that the player could use by pressing up. */
  get prompt(): { x: number; y: number; text: string } | null {
    const f = this.fighter;
    if (f.state === 'dead' || !f.grounded) return null;
    const gear = this.reach;
    if (gear)
      return { x: gear.body.x, y: gear.body.y - 40, text: gear.full ? 'Bag is full' : 'Take' };
    for (const p of this.portals)
      if (Math.abs(p.x - f.x) < 16) return { x: p.x, y: p.y - 58, text: 'Enter' };
    for (const s of this.shop)
      if (!s.sold && Math.abs(s.x - f.x) < 16) return { x: s.x, y: s.y - 58, text: 'Buy' };
    if (this.refill && Math.abs(this.refill.x - f.x) < 16)
      return { x: this.refill.x, y: this.refill.y - 58, text: 'New goods' };
    return null;
  }

  /** Something on the ground that the player stands over. */
  get reach(): Gear | null {
    return gearInReach(this.world);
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
    const led = type === 'arms' || type === 'relic';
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
      f.pact = old.pact;
      f.pactRank = old.pactRank;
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
      // The first room of a phase and those of a bearer or a horde are left as they are.
      const plain = !led && type !== 'horde' && this.visited > 1;
      if (forced) this.twist = forced;
      else if (plain && rng.chance(TWIST_CHANCE))
        this.twist = rng.pick(
          (Object.keys(TWISTS) as Twist[]).filter((t) => t !== 'invader' || depth >= INVADER_FROM),
        );
      this.populate(layout, rng, depth, led);
      this.equipFoes(type);
      this.hint(type);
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

  private hint(type: RoomType): void {
    const text = ROOM_HINTS[type];
    if (!text || this.later || this.told.has(type)) return;
    this.told.add(type);
    this.news = { title: ROOM_LABELS[type], text, t: 0 };
  }

  /** Something to wear, no less rare than `least`. */
  private find(kind: Item['kind'], least = 0): Item | null {
    const { build, loot, room } = this;
    if (kind === 'weapon')
      return { kind, weapon: rollWeapon(loot, room, this.faction, undefined, least) };
    const around = this.world.enemies.flatMap((e) => e.carries);
    const avoid = around.flatMap((i) => (i.kind === 'relic' ? [i.id] : []));
    const [id] = rollRelics(build, loot, room, 1, least, avoid);
    // Whoever has them all gets another weapon instead.
    return id ? { kind, id } : this.find('weapon', least);
  }

  private give(e: Enemy | undefined, kind: Item['kind'], least = 0): void {
    const item = e && this.find(kind, least);
    if (item) e.carries.push(item);
  }

  /** Decides who in the room carries something. It drops when they fall. */
  private equipFoes(type: RoomType): void {
    const { world, loot, build } = this;
    const any = (): Item['kind'] => (loot.chance(0.5) ? 'weapon' : 'relic');
    const purse = this.fighter.stats.relics.includes('purse') ? CARRIES.purse : 0;
    const elites = world.enemies.filter((e) => e.elite);
    if (type === 'arms' || type === 'relic') {
      // An early one is never a let-down, and later on they carry better things.
      const least = this.room >= 8 ? 2 : 1;
      this.give(elites[0], type === 'arms' ? 'weapon' : 'relic', least);
      if (loot.chance(purse)) this.give(elites[1], any());
      return;
    }
    for (const e of elites) if (loot.chance(CARRIES.champion + purse)) this.give(e, any());
    for (const e of world.enemies) if (e.thief > 0) this.give(e, 'relic', 1);
    const common = world.enemies.filter((e) => !e.elite && e.thief === 0 && !e.small);
    if (common.length && (type === 'horde' || loot.chance(CARRIES.common + purse)))
      this.give(loot.pick(common), any());
    // The very first hunt shows early on that foes drop things.
    if (!this.later && this.visited === 2 && !build.relics.length && !build.bag.length)
      if (!world.enemies.some((e) => e.carries.length)) this.give(loot.pick(common), 'relic');
  }

  /** Places the boss of a room. In later hunts it has a trait, and the third one is a pair. */
  private guard(layout: RoomLayout, rng: Rng, depth: number): void {
    const { world, build, realm } = this;
    const at = layout.ground[0];
    const add = (side: Faction, variant: number, x: number): Enemy => {
      const e = newEnemy(world, 'boss', side, x, at.y, depth, false, variant);
      if (this.later) e.hp = e.maxHp *= SEASONED;
      world.enemies.push(e);
      return e;
    };
    const spoils = (e: Enemy): void => {
      this.give(e, 'relic', 2);
      this.give(e, 'weapon', this.later ? 2 : 1);
    };
    const short = (e: Enemy): string[] => bossName(e.faction, e.variant).split(', ');
    if (this.later && this.visited === PAIR.room) {
      const [, v] = bossAfter(realm, build.met++, build.lords);
      const pair = [add(realm, v, at.x), add(otherFaction(realm), v, at.x - 7 * TILE)];
      for (const e of pair) {
        e.hp = e.maxHp *= PAIR.health;
        spoils(e);
      }
      this.news = {
        title: pair.map((e) => short(e)[0]).join(' and '),
        text: 'They strike in turn. When one falls, the other rages.',
        t: 0,
      };
      return;
    }
    const boss = add(...bossAfter(realm, build.met++, build.lords), at.x);
    if (this.later) {
      imbue(boss, pickTraits(rng, 'boss', 1, this.ordeals));
      this.ordeals.push(...boss.traits);
    }
    spoils(boss);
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
    const horde = this.type === 'horde';
    const pool = (Object.keys(ENEMIES) as EnemyKind[]).filter(
      (k) => ENEMIES[k].from <= depth && (ENEMIES[k].side ?? this.realm) === this.realm,
    );
    const bag = pool.flatMap((k) => Array<EnemyKind>(ENEMIES[k].weight).fill(k));
    const ground = rng.shuffle(layout.ground);
    const air = rng.shuffle(layout.air);
    let count = Math.min(4 + Math.floor(depth * 0.7), 10);
    if (horde) count = Math.round(count * HORDE.more);
    if (this.twist === 'ambush') {
      this.ambush = Math.ceil(count * 0.5);
      count = Math.ceil(count * 0.6);
    }
    if (this.twist === 'invader') {
      this.invasion = INVADER_DELAY;
      count = Math.ceil(count * 0.5);
    }
    // Elites keep to their own rooms at first. Deeper down, one may lead any pack.
    const champion = this.twist !== 'invader' && !horde && rng.chance(championChance(depth));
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
      const e = newEnemy(world, kind, this.realm, x, at.y, depth, elites-- > 0);
      if (e.elite) {
        imbue(e, pickTraits(rng, kind, elite && depth >= TWO_TRAITS_FROM ? 2 : 1, taken));
        taken.push(...e.traits);
      }
      world.enemies.push(e);
    }
    if (horde)
      for (const e of world.enemies) {
        e.hp = e.maxHp *= HORDE.health;
        e.loot = HORDE.loot;
      }
    if (this.twist === 'cursed')
      for (const e of world.enemies) {
        e.dmg *= 1.3;
        e.loot = 2;
      }
    if (this.twist === 'thief') {
      const at = ground[ground.length - 1];
      const thief = newEnemy(world, 'grunt', this.realm, at.x, at.y, depth);
      thief.thief = THIEF_TIME;
      thief.loot = THIEF_LOOT;
      world.enemies.push(thief);
    }
  }

  /** The champion of the realm steps in, close enough to be seen but not to strike. */
  private invade(): void {
    const { world, fighter: f, room } = this;
    this.invasion = 0;
    const far = (p: { x: number }): number => Math.abs(Math.abs(p.x - f.x) - 130);
    const at = [...this.layoutExit.ground].sort((a, b) => far(a) - far(b))[0];
    const side = this.realm;
    const knight = newEnemy(world, 'invader', side, at.x, at.y, room);
    knight.loot = INVADER_LOOT;
    knight.facing = f.x > at.x ? 1 : -1;
    this.give(knight, 'weapon', 2);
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
      world.enemies.push(newEnemy(world, world.rng.pick(kinds), this.realm, x, at.y, this.room));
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
      spell: ['spell'],
      altar: ['altar'],
      boss: ['altar'],
    };
    const pool = pools[this.type];
    if (pool) this.chest = { x: exitX + 3 * TILE, y: floor, open: false, pools: pool };
    const next = this.doors();
    this.portals = next.map((type, i) => ({ x: exitX + (8 + i * 5) * TILE, y: floor, type }));
    this.world.emit('clear', exitX, floor);
  }

  /** Whether an altar would have anything to offer. */
  private get teachable(): boolean {
    const { skills } = this.build;
    const more = (s: SkillSlot): boolean =>
      s.rank < topRank(s.id) || (seasoned(s) && (s.rites?.length ?? 0) < RITES_MOST);
    return unionsOf(this.build).length > 0 || skills.some((s) => s && more(s));
  }

  private doors(): RoomType[] {
    // Counted from the start of this phase, so both players meet as many however deep they are.
    if ((this.visited + 1) % BOSS_EVERY === 0) return ['boss'];
    // Coins saved from the last round are worth nothing without somewhere to spend them.
    if (this.start > 0 && this.visited === 1 && this.build.coins >= 50) return ['shop', 'spell'];
    const learn: RoomType[] = this.teachable ? ['spell', 'altar', 'altar'] : ['spell'];
    const fight: RoomType[] = this.room >= 2 ? ['arms', 'relic', 'horde'] : ['horde'];
    // One door teaches and the other pays, as often as not.
    const a = this.loot.pick(learn);
    const pool: RoomType[] = [...fight, ...fight, ...learn];
    if (this.room >= 2 && this.type !== 'shop' && this.build.coins >= 50)
      pool.push('shop', 'shop', 'shop');
    if (this.fighter.hp < this.fighter.stats.maxHp * 0.6 && this.type !== 'rest')
      pool.push('rest', 'rest', 'rest');
    const b = this.loot.pick(pool.filter((t) => t !== a));
    return this.loot.chance(0.5) ? [a, b] : [b, a];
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
        swap: null,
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
    this.gather();
    if (pressed & B.Up && fighter.grounded && fighter.state === 'free') this.interact();
  }

  /** Relics are picked up by walking over them. Weapons wait to be asked for. */
  private gather(): void {
    const g = this.reach;
    if (!g) return;
    g.full = !hasRoom(this.build, g.item);
    if (g.item.kind === 'relic' && !g.full) this.collect(g);
  }

  /** Puts something from the ground on, or in the bag. */
  private collect(g: Gear): void {
    const { build, fighter: f, world } = this;
    const before = build.weapon;
    const coins = build.coins;
    g.dead = true;
    gainItem(build, g.item);
    const { title, text } = describeItem(g.item);
    const worn =
      g.item.kind === 'weapon' ? build.weapon !== before : build.relics.includes(g.item.id);
    if (build.coins > coins)
      this.news = { title, text: `Sold for ${build.coins - coins} coins`, t: 0 };
    else this.news = { title, text: worn ? text : 'In the bag', t: 0 };
    refreshStats(f, 'run');
    f.hp = Math.min(f.hp, f.stats.maxHp);
    world.emit('gearpick', g.body.x, g.body.y - 8, { id: f.id, n: rarityOf(g.item) });
    // More than it can carry: something has to go.
    if (build.spill) this.bag = openBag();
  }

  /** Whatever still lies around comes along through the door, as far as there is room. */
  private sweep(): void {
    for (const g of this.world.gear) {
      if (hasRoom(this.build, g.item)) gainItem(this.build, g.item);
      else this.build.coins += worthOf(g.item);
      g.dead = true;
    }
    this.world.gear = [];
    refreshStats(this.fighter, 'run');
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
    const gear = this.reach;
    if (gear) {
      // With enemies about there is no time to sort out a full bag.
      if (gear.full && world.enemies.length > 0) world.emit('deny', gear.body.x, gear.body.y - 20);
      else this.collect(gear);
      return;
    }
    const door = this.portals.find((p) => Math.abs(p.x - f.x) < 16);
    if (door) {
      this.sweep();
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
    applyChoice(this.build, c);
    if (c.kind === 'union') this.unveil(c.union.makes);
    if (c.kind === 'weapon' && this.build.weapon !== c.weapon)
      this.news = { title: 'In the bag', text: 'The weapon in your hand is rarer', t: 0 };
    if (c.kind === 'heal') this.fighter.hp = this.fighter.stats.maxHp;
    refreshStats(this.fighter, 'run');
    if (this.build.spill) this.bag = openBag();
  }

  /** Two spells have become one. */
  private unveil(id: SkillId): void {
    const slot = this.build.skills.findIndex((s) => s?.id === id);
    this.fighter.cd[slot] = 0;
    this.boast(SKILLS[id].name, SKILLS[id].text);
  }

  private boast(title: string, text: string): void {
    this.news = { title, text, t: 0 };
    this.world.emit('oath', this.fighter.x, this.fighter.y - 13, { tag: this.faction });
  }

  /** Called when phase 1 runs out: settles any card still being chosen. */
  finish(): void {
    if (this.pick) {
      const { cards, sel, swap } = this.pick;
      const card = cards[sel];
      this.take(card.kind === 'learn' && swap !== null ? { ...card, slot: swap } : card);
    }
    this.pick = null;
    this.sweep();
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
      if (typeof done === 'object' && 'union' in done) {
        this.closeBag();
        this.unveil(done.union);
      } else if (typeof done === 'object') {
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
    const { skills } = this.build;
    if (p.swap === null) {
      if (move !== 0) p.sel = (p.sel + move + p.cards.length) % p.cards.length;
    } else {
      if (move !== 0) p.swap = (p.swap + move + skills.length) % skills.length;
      if (pressed & (B.Heavy | B.Dash | B.Up)) p.swap = null;
    }
    if (!(pressed & (B.Attack | B.Jump))) return;
    let card = p.cards[p.sel];
    if (card.kind === 'learn' && needsSlot(this.build, card)) {
      // Every slot is taken: first it has to be said which spell goes.
      if (p.swap === null) {
        p.swap = placeFor(this.build, card.id);
        return;
      }
      card = { ...card, slot: p.swap };
    }
    this.take(card);
    this.pick = null;
    // The press that chose the card must not also swing the weapon.
    this.fighter.input = 0xffff;
    this.world.emit('levelup', this.fighter.x, this.fighter.y - 12, { tag: 'pick' });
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
    f.debt = 0;
    f.bind = null;
    f.tow = null;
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
    this.gain('spell');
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
    // Weapons and relics stand for what fell from the foes it would have met.
    const cycle: ChoicePool[] = ['level', 'altar', 'weapon', 'level', 'relic', 'spell'];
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
    const cards = rollChoices(this.build, pool, this.rng, this.room);
    if (cards.length) takeCard(this.build, cards, this.rng);
  }
}
