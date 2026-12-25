/**
 * Measures balance by letting computer players fight with chosen builds.
 *
 *   npx vite-node tools/balance.ts [topic] [matches] [difficulty] [first seed] [only names with]
 *
 * Topics: factions, hunts, weapons, arms, hell, heaven, forms, passives, oaths, relics, forged, runs, decrees, late,
 * stages, all.
 * Every pairing is played from both sides, so the spawn point cannot skew it.
 */
import { Bot } from './bot';
import { SKILLS, skillsOf, type SkillId } from '../src/content/skills';
import { DECREE_IDS, type Decree } from '../src/content/decrees';
import { STAGES } from '../src/content/stages';
import { FORMS } from '../src/content/forms';
import { FORGED_ARMS } from '../src/content/forge';
import {
  FORGED_RELICS,
  OATHS,
  PASSIVES,
  PASSIVE_IDS,
  RELIC_IDS,
  type RelicId,
} from '../src/content/upgrades';
import { ARSENAL, ULTIMATE, WEAPON_CLASSES, starter } from '../src/content/weapons';
import type { Faction } from '../src/content/factions';
import { Rng } from '../src/core/rng';
import { ArenaMatch } from '../src/sim/arena';
import { newBuild, type Build } from '../src/sim/build';
import { CpuBrain } from '../src/sim/cpu';
import { RivalRun, RunSession, type Difficulty } from '../src/sim/run';

const [topic = 'all', count = '60', level = 'hard', first = '0', only = ''] = process.argv.slice(2);
const N = Number(count);
const difficulty = level as Difficulty;
/** Takes the oaths from the second build of each fight. */
let muted = false;
const LIMIT = 60 * 60 * 8;

interface Tally {
  wins: number;
  games: number;
  frames: number;
  /** Lives left to the winner, to tell close matches from routs. */
  margin: number;
}

/** Fixes the stage. Otherwise fights take turns on all of them. */
let place: number | undefined;
/** The rule that all fights are under. */
let decree: Decree | null = null;

function fight(a: Build, b: Build, seed: number, t: Tally, flip: boolean): void {
  const builds = structuredClone(flip ? [b, a] : [a, b]) as [Build, Build];
  const m = new ArenaMatch(STAGES[place ?? seed % STAGES.length], builds, seed, decree);
  if (muted) {
    const f = m.world.fighters[flip ? 0 : 1];
    f.stats = { ...f.stats, oaths: [] };
  }
  const cpu = [1, 2].map((n) => new CpuBrain(difficulty, new Rng(seed * 7 + n)));
  while (m.winner === null && m.t < LIMIT)
    m.step(m.world.fighters.map((f, i) => cpu[i].think(m.world, f)));
  t.games++;
  t.frames += m.t;
  if (m.winner === null) t.wins += 0.5;
  else {
    if ((m.winner === 0) !== flip) t.wins++;
    t.margin += m.world.fighters[m.winner].stocks;
  }
}

function duel(a: (seed: number) => Build, b: (seed: number) => Build, n = N): Tally {
  const t: Tally = { wins: 0, games: 0, frames: 0, margin: 0 };
  for (let i = 0; i < n; i++) {
    const n = i + Number(first);
    fight(a(n), b(n), 1 + (n >> 1), t, n % 2 === 1);
  }
  return t;
}

function report(name: string, t: Tally): void {
  const p = t.wins / t.games;
  const err = 1.96 * Math.sqrt((p * (1 - p)) / t.games);
  console.log(
    `${name.padEnd(26)} win ${(p * 100).toFixed(0).padStart(3)}% ±${(err * 100).toFixed(0).padStart(2)}` +
      `  length ${(t.frames / t.games / 60).toFixed(0).padStart(3)}s` +
      `  margin ${(t.margin / t.games).toFixed(1)}`,
  );
}

/** A plain build with two mid-level skills, to change one thing at a time. */
function base(faction: Faction, skills?: [SkillId, SkillId]): Build {
  const b = newBuild(faction);
  b.level = 10;
  b.weapon = { ...starter(faction), rarity: 1 };
  const [s0, s1] = skills ?? (faction === 'hell' ? ['firebolt', 'rush'] : ['lance', 'ascend']);
  b.skills = [
    { id: s0, level: 3 },
    { id: s1, level: 3 },
  ];
  return b;
}

const grown = (f: Faction, seed: number, progress = 1, rounds = 1): Build => {
  const r = new RivalRun(f, seed, 'normal');
  for (let i = 1; i < rounds; i++) {
    r.update(1);
    r.nextRound();
  }
  r.update(progress);
  return r.build;
};

/** A character made in a real phase 1, played by the bot. */
function hunted(f: Faction, seed: number): Build {
  const s = new RunSession(f, seed, 0);
  const bot = new Bot(new Rng(seed), 0.5);
  for (let t = 0; t < 300 * 60; t++) {
    s.update(bot.think(s));
    s.world.drain();
  }
  s.finish();
  return s.build;
}

const topics: Record<string, () => void> = {
  factions() {
    report(
      'hell vs heaven (grown)',
      duel(
        (i) => grown('hell', i + 1),
        (i) => grown('heaven', i + 901),
        N * 3,
      ),
    );
  },
  weapons() {
    for (const cls of WEAPON_CLASSES.filter((c) => c.includes(only))) {
      const side = ARSENAL.hell.includes(cls) ? 'hell' : 'heaven';
      const others = ARSENAL[side].filter((c) => c !== cls);
      const make = (c: typeof cls): Build => {
        const b = base(side);
        b.weapon.cls = c;
        return b;
      };
      report(
        `weapon ${cls}`,
        duel(
          () => make(cls),
          (i) => make(others[(i >> 1) % 3]),
          N * 2,
        ),
      );
    }
  },
  /** Every weapon of one side against every weapon of the other. */
  arms() {
    for (const h of ARSENAL.hell)
      for (const a of ARSENAL.heaven) {
        const make = (f: Faction, cls: typeof h): Build => {
          const b = base(f);
          b.weapon.cls = cls;
          return b;
        };
        report(
          `${h} vs ${a}`,
          duel(
            () => make('hell', h),
            () => make('heaven', a),
          ),
        );
      }
  },
  hell: () => skills('hell'),
  heaven: () => skills('heaven'),
  /** Each evolution against the same skill at its highest level. */
  forms() {
    for (const f of ['hell', 'heaven'] as const) {
      const ids = skillsOf(f).map((s) => s.id);
      for (const id of ids)
        for (const form of [1, 2] as const) {
          const { name } = FORMS[id][form - 1];
          if (!`${id} ${name}`.toLowerCase().includes(only.toLowerCase())) continue;
          const rest = ids.filter((o) => o !== id);
          const make = (i: number, evolved: boolean): Build => {
            const b = base(f, [id, rest[(i >> 1) % 5]]);
            b.skills = [
              { id, level: 5, ...(evolved && { form }) },
              { id: b.skills[1]!.id, level: 5 },
            ];
            return b;
          };
          report(
            `${id}: ${name}`,
            duel(
              (i) => make(i, true),
              (i) => make(i, false),
            ),
          );
        }
    }
  },
  passives() {
    for (const id of PASSIVE_IDS.filter((p) => p.includes(only))) {
      const rank = Math.min(3, PASSIVES[id].max);
      report(
        `passive ${id} x${rank}`,
        duel(
          (i) => ({ ...base(i % 4 < 2 ? 'hell' : 'heaven'), passives: { [id]: rank } }),
          (i) => base(i % 4 < 2 ? 'hell' : 'heaven'),
        ),
      );
    }
  },
  /** Each oath against the same passives without it. */
  oaths() {
    for (const o of OATHS.filter((k) => k.id.includes(only))) {
      const make = (i: number): Build => ({
        ...base(i % 4 < 2 ? 'hell' : 'heaven'),
        passives: Object.fromEntries(o.needs),
      });
      muted = true;
      report(`oath of ${o.id}`, duel(make, make, N * 2));
      muted = false;
    }
  },
  relics() {
    for (const id of RELIC_IDS.filter((r) => r.includes(only)))
      report(
        `relic ${id}`,
        duel(
          (i) => ({ ...base(i % 4 < 2 ? 'hell' : 'heaven'), relics: [id] }),
          (i) => base(i % 4 < 2 ? 'hell' : 'heaven'),
        ),
      );
  },
  /** Things that have to be forged against their two parts, worn side by side. */
  forged() {
    for (const { id, of } of FORGED_RELICS.filter((r) => r.id.includes(only)))
      report(
        `forged ${id}`,
        duel(
          (i) => ({ ...base(i % 4 < 2 ? 'hell' : 'heaven'), relics: [id] }),
          (i) => ({ ...base(i % 4 < 2 ? 'hell' : 'heaven'), relics: [...of!] }),
        ),
      );
    for (const cls of WEAPON_CLASSES.filter((c) => c.includes(only))) {
      const make = (rarity: number, relics: RelicId[]): Build => {
        const b = base(ARSENAL.hell.includes(cls) ? 'hell' : 'heaven');
        b.weapon = { cls, rarity, affixes: [] };
        b.relics = relics;
        return b;
      };
      report(
        `forged ${cls}`,
        duel(
          () => make(ULTIMATE, []),
          () => make(2, [FORGED_ARMS[cls].relic]),
        ),
      );
    }
  },
  /** Hell against Heaven on each stage, to spot one that suits a side or drags on. */
  stages() {
    STAGES.forEach((s, i) => {
      place = i;
      report(
        s.name,
        duel(
          (n) => grown('hell', n),
          (n) => grown('heaven', n + 7),
        ),
      );
    });
    place = undefined;
  },
  /** Hell against Heaven under each decree, with the characters of a second round. */
  decrees() {
    for (const d of [null, ...DECREE_IDS]) {
      if (!(d ?? 'none').includes(only)) continue;
      decree = d;
      report(
        `hell vs heaven, ${d ?? 'no decree'}`,
        duel(
          (i) => grown('hell', i + 1, 1, 2),
          (i) => grown('heaven', i + 901, 1, 2),
        ),
      );
    }
    decree = null;
  },
  /** Hell against Heaven in the last round of each match length. */
  late() {
    for (const round of [3, 5, 7])
      report(
        `hell vs heaven, round ${round}`,
        duel(
          (i) => grown('hell', i + 1, 1, round),
          (i) => grown('heaven', i + 901, 1, round),
        ),
      );
  },
  /** Both sides again, with what each of them brings home from the same five minutes of rooms. */
  hunts() {
    const t: Tally = { wins: 0, games: 0, frames: 0, margin: 0 };
    const levels = [0, 0];
    for (let i = Number(first); i < Number(first) + N; i++) {
      const [a, b] = (['hell', 'heaven'] as const).map((f) => hunted(f, i * 31 + 1));
      levels[0] += a.level / N;
      levels[1] += b.level / N;
      for (let g = 0; g < 4; g++) fight(a, b, i * 3 + (g >> 1), t, g % 2 === 1);
    }
    report('hell vs heaven (hunted)', t);
    console.log(`levels: hell ${levels[0].toFixed(1)}, heaven ${levels[1].toFixed(1)}`);
  },
  /** How much a better phase 1 is worth in phase 2. */
  runs() {
    for (const p of [0.3, 0.6, 0.8])
      report(
        `full run vs ${p * 100}% run`,
        duel(
          (i) => grown(i % 4 < 2 ? 'hell' : 'heaven', i + 1),
          (i) => grown(i % 4 < 2 ? 'hell' : 'heaven', i + 901, p),
        ),
      );
  },
};

/** Each skill beside a rotating partner, against the other pairs. */
function skills(f: Faction): void {
  const ids = skillsOf(f).map((s) => s.id);
  for (const id of ids) {
    const rest = ids.filter((o) => o !== id);
    report(
      `${f} ${SKILLS[id].name}`,
      duel(
        (i) => base(f, [id, rest[(i >> 1) % 5]]),
        (i) => base(f, [rest[((i >> 1) + 1) % 5], rest[((i >> 1) + 2 + ((i >> 3) % 3)) % 5]]),
        N * 2,
      ),
    );
  }
}

for (const [name, run] of Object.entries(topics)) if (topic === 'all' || topic === name) run();
