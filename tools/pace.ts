/**
 * Measures phase 1 by letting a bot play it with the same buttons a person has.
 *
 *   npx vite-node tools/pace.ts [runs] [rounds] [dodge chance] [first seed] [seconds] [side]
 *
 * The bot walks, fights and shops sensibly but without finesse, so read the numbers
 * as a rough middle and compare them with each other, not with a real player.
 */
import type { Faction } from '../src/content/factions';
import { Bot } from './bot';
import { Rng } from '../src/core/rng';
import type { Build } from '../src/sim/build';
import { itemsOf, rarityOf } from '../src/sim/items';
import { RunSession } from '../src/sim/run';

const [runs = '12', rounds = '1', dodge = '0.5', first = '0', seconds = '300', side = ''] =
  process.argv.slice(2);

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
