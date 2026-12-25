/**
 * Measures each boss against a bot with the character a hunt would have given it by then.
 *
 *   npx vite-node tools/bosses.ts [fights] [room] [dodge chance] [first seed] [only names with]
 *
 * As in `pace.ts`, compare the numbers with each other rather than with a real player.
 */
import { Bot } from './bot';
import { BOSSES, LORDS } from '../src/content/bosses';
import { realmOf } from '../src/content/factions';
import { Rng } from '../src/core/rng';
import { RivalRun, RunSession } from '../src/sim/run';

const [fights = '12', room = '10', dodge = '0.5', first = '1', only = ''] = process.argv.slice(2);
const LIMIT = 120;

interface Inner {
  room: number;
  enter(type: string): void;
}

for (const side of ['hell', 'heaven'] as const)
  BOSSES[realmOf(side)].forEach((spec, variant) => {
    if (!spec.name.toLowerCase().includes(only.toLowerCase())) return;
    const time: number[] = [];
    let [hurt, deaths, slow] = [0, 0, 0];
    const by: Record<string, number> = {};
    for (let i = 0; i < Number(fights); i++) {
      const seed = Number(first) + i * 131;
      const rival = new RivalRun(side, seed, 'normal');
      rival.update(Number(room) / 14);
      const s = new RunSession(side, seed);
      Object.assign(s.build, rival.build, {
        met: 0,
        lords: Array.from({ length: LORDS }, (_, k) => (variant + k) % LORDS),
      });
      s.pick = null;
      const inner = s as unknown as Inner;
      inner.room = Number(room) - 1;
      inner.enter('boss');
      const e = s.world.enemies[0];
      const bot = new Bot(new Rng(seed), Number(dodge));
      let t = 0;
      for (; t < LIMIT * 60 && !e.dead; t++) {
        s.update(bot.think(s));
        for (const o of s.world.drain())
          if (o.type === 'hit' && o.id === s.fighter.id) {
            hurt += o.n / s.fighter.stats.maxHp;
            by[e.pattern] = (by[e.pattern] ?? 0) + o.n;
          }
      }
      if (e.dead) time.push(t / 60);
      else slow++;
      deaths += s.deaths;
    }
    const n = Number(fights);
    const mean = time.reduce((a, b) => a + b, 0) / Math.max(1, time.length);
    const all = Object.values(by).reduce((a, b) => a + b, 0) || 1;
    console.log(
      `${spec.name.padEnd(10)} ${mean.toFixed(0).padStart(3)}s  unbeaten ${slow}/${n}  ` +
        `lives lost ${(hurt / n).toFixed(2)}  deaths ${(deaths / n).toFixed(2)}  ` +
        Object.entries(by)
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => `${k} ${((100 * v) / all).toFixed(0)}%`)
          .join(' '),
    );
  });
