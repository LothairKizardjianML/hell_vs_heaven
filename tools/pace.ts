/**
 * Measures phase 1 by letting a bot play it with the same buttons a person has.
 *
 *   npx vite-node tools/pace.ts [runs] [rounds] [dodge chance] [first seed] [seconds] [side]
 *
 * The bot walks, fights and shops sensibly but without finesse, so read the numbers
 * as a rough middle and compare them with each other, not with a real player.
 */
import type { Faction } from '../src/content/factions';
import { B } from '../src/core/buttons';
import { Rng } from '../src/core/rng';
import { fuses, type Build } from '../src/sim/build';
import type { Enemy } from '../src/sim/entities';
import { reachOf } from '../src/sim/fighter';
import { forgePrice, fusionsOf, itemsOf, rarityOf } from '../src/sim/items';
import { RunSession } from '../src/sim/run';
import { T, TILE } from '../src/sim/tilemap';

const [runs = '12', rounds = '1', dodge = '0.5', first = '0', seconds = '300', side = ''] =
  process.argv.slice(2);

class Bot {
  private stuck = 0;
  private bestD = Infinity;
  private detour = 0;
  private detourDir = 1;
  private guard = 0;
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
      // Takes what completes a fusion, or else the first card.
      const best = Math.max(
        0,
        s.pick.cards.findIndex((c) => fuses(c, s.build)),
      );
      return s.pick.sel === best ? B.Attack : B.Right;
    }
    const ready = fusionsOf(s.build).length > 0 && s.build.coins >= forgePrice(s.build);
    if (s.bag) {
      if (!beat) return 0;
      if (ready) return s.bag.row < 2 ? B.Down : B.Attack;
      return B.Bag;
    }
    const f = s.fighter;
    if (f.state === 'dead' || s.fade > 0) return 0;
    if (f.state === 'dizzy') return beat ? B.Attack : 0;

    if (ready && s.cleared) return beat ? B.Bag : 0;

    if (s.grave) return this.walk(s, s.grave.x, s.grave.y, beat);
    // The last foe can fall a frame before the room counts as cleared.
    if (!s.cleared) return s.world.enemies.length > 0 ? this.hunt(s, beat) : 0;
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
    for (const i of [0, 1] as const)
      if (f.build.skills[i] && f.cd[i] === 0 && Math.abs(dx) < 110 && Math.abs(dy) < 60 && beat)
        return toward | (i === 0 ? B.Skill1 : B.Skill2);
    const reach = reachOf(f) + e.w / 2 + 4;
    if (Math.abs(dx) < reach && Math.abs(dy) < 26) {
      if (Math.abs(dx) > 5 && Math.sign(dx) !== f.facing) return toward;
      return beat ? (this.rng.chance(0.03) ? B.Heavy : B.Attack) : 0;
    }
    if (Math.abs(dx) < 24 && dy < -20 && dy > -48) return beat ? B.Attack | B.Up : 0;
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
    if (f.grounded && this.detour > 0 && this.t % 40 < 8) return B.Down;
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

interface Row {
  rooms: number;
  kills: number;
  level: number;
  picks: number;
  coins: number;
  deaths: number;
  /** Share of the time the bot had lost its way. */
  astray: number;
  /** Damage taken each minute. */
  hurt: number;
  bossTime: number;
  /** Things forged, and things found that have a rarity. */
  fused: number;
  items: number;
}

const rankSum = (b: Build): number =>
  Object.values(b.passives).reduce((a, n) => a + n, 0) +
  b.skills.reduce((a, k) => a + (k?.level ?? 0), 0) +
  b.relics.length +
  Object.values(b.mastery).reduce((a, n) => a + n, 0);

const table: Row[][] = Array.from({ length: Number(rounds) }, () => []);
const spent: Record<string, number[]> = {};
const forgedAt: number[] = [];
const rarities = [0, 0, 0, 0, 0];
for (let i = 0; i < Number(runs); i++) {
  const seed = Number(first) + i * 31 + 1;
  const faction = (side || (i % 2 ? 'heaven' : 'hell')) as Faction;
  let build: Build | null = null;
  for (let r = 0; r < Number(rounds); r++) {
    const s: RunSession = new RunSession(faction, seed + r * 7717, 0, build);
    const bot = new Bot(new Rng(seed + r), Number(dodge));
    const before = rankSum(s.build);
    let room = s.room;
    let since = 0;
    let boss = 0;
    let hurt = 0;
    let fused = 0;
    let news = s.news;
    let type = s.type;
    for (let t = 0; t < Number(seconds) * 60; t++) {
      s.update(bot.think(s));
      for (const e of s.world.drain()) if (e.type === 'hit' && e.id === s.fighter.id) hurt += e.n;
      if (s.news !== news && s.news?.title.startsWith('Forged')) {
        fused++;
        forgedAt.push(t / 60);
      }
      news = s.news;
      if (s.room !== room) {
        (spent[type] ??= []).push((t - since) / 60);
        if (type === 'boss') boss = Math.max(boss, (t - since) / 60);
        [room, since, type] = [s.room, t, s.type];
      }
    }
    s.finish();
    table[r].push({
      rooms: s.visited,
      kills: s.kills,
      level: s.build.level,
      picks: rankSum(s.build) - before,
      coins: s.build.coins,
      deaths: s.deaths,
      astray: (100 * bot.astray) / (Number(seconds) * 60),
      hurt: (60 * hurt) / Number(seconds),
      bossTime: boss,
      fused,
      items: itemsOf(s.build).length + fused - 1,
    });
    build = s.build;
    for (const i of itemsOf(build)) rarities[rarityOf(i)]++;
  }
}

const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
table.forEach((rows, r) => {
  const cell = (k: keyof Row): string => {
    const v = rows.map((o) => o[k]);
    return `${k} ${mean(v).toFixed(1)} (${Math.min(...v).toFixed(0)}-${Math.max(...v).toFixed(0)})`;
  };
  console.log(
    `round ${r + 1}: ` +
      (
        [
          'rooms',
          'level',
          'picks',
          'kills',
          'deaths',
          'hurt',
          'coins',
          'astray',
          'items',
          'fused',
        ] as const
      )
        .map(cell)
        .join('  '),
  );
});
console.log(
  'seconds per room: ' +
    Object.entries(spent)
      .map(([k, v]) => `${k} ${mean(v).toFixed(0)} (n=${v.length})`)
      .join(', '),
);
console.log(
  `forged after ${mean(forgedAt).toFixed(0)}s on average (n=${forgedAt.length}), ` +
    `rarities held at the end: ${rarities.join(' ')}`,
);
