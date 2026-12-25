/**
 * Measures balance by letting computer players fight with chosen builds.
 *
 *   npx vite-node tools/balance.ts [topic] [matches] [difficulty] [first seed] [only names with]
 *
 * Topics: factions, kits, hunts, weapons, arms, hell, heaven, fused, relics, forged, runs, decrees, late,
 * stages, levels, rites, mix, mixfused, cross, crossfused,
 * all.
 * Every pairing is played from both sides, so the spawn point cannot skew it.
 */
import { Bot } from './bot';
import { FUSED, SKILLS, WHEEL, topRank, type SkillId } from '../src/content/skills';
import { DECREE_IDS, type Decree } from '../src/content/decrees';
import { RITES, RITE_IDS, suits, type RiteId } from '../src/content/rites';
import { STAGES } from '../src/content/stages';
import { FORGED_ARMS } from '../src/content/forge';
import { FORGED_RELICS, RELIC_IDS, type RelicId } from '../src/content/upgrades';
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
/** How well the second build of each fight is played. */
let rival = difficulty;
/** And the first. */
let best = difficulty;

function fight(a: Build, b: Build, seed: number, t: Tally, flip: boolean): void {
  const builds = structuredClone(flip ? [b, a] : [a, b]) as [Build, Build];
  const m = new ArenaMatch(STAGES[place ?? seed % STAGES.length], builds, seed, decree);
  const levels = flip ? [rival, best] : [best, rival];
  const cpu = levels.map((d, n) => new CpuBrain(d, new Rng(seed * 7 + n + 1)));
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

/** A plain build with three spells at the rank before the last, to change one thing at a time. */
function base(faction: Faction, spells?: readonly SkillId[]): Build {
  const b = newBuild(faction);
  b.level = 10;
  b.weapon = { ...starter(faction), rarity: 1 };
  const known =
    spells ?? (faction === 'hell' ? ['firebolt', 'rush', 'keg'] : ['lance', 'ascend', 'stars']);
  b.skills = [0, 1, 2].map((i) =>
    known[i] ? { id: known[i], rank: Math.max(1, topRank(known[i]) - 1) } : null,
  );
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
  /** Hell against Heaven with the same kit, at each stage of growth: where one side pulls ahead. */
  kits() {
    const kits: Record<string, (f: Faction, rng: Rng) => SkillId[]> = {
      'no spells': () => [],
      'one spell': (f, rng) => rng.shuffle(WHEEL[f]).slice(0, 1),
      'three spells': (f, rng) => rng.shuffle(WHEEL[f]).slice(0, 3),
      'three fusions': (f, rng) => rng.shuffle(FUSED[f]).slice(0, 3),
    };
    for (const [name, draw] of Object.entries(kits)) {
      if (!name.includes(only)) continue;
      const make = (f: Faction, i: number): Build => {
        const rng = new Rng(i * 97 + (f === 'hell' ? 5 : 6));
        const b = top(base(f, draw(f, rng)));
        b.weapon.cls = rng.pick(ARSENAL[f]);
        return b;
      };
      report(
        `hell, ${name}`,
        duel(
          (i) => make('hell', i),
          (i) => make('heaven', i),
        ),
      );
    }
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
  hell: () => spells('hell', WHEEL.hell),
  heaven: () => spells('heaven', WHEEL.heaven),
  /** Each fused spell in place of a plain one at its highest rank. */
  fused() {
    for (const f of ['hell', 'heaven'] as const) spells(f, FUSED[f]);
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
  /** All spells of a side at once, which says more for the time it takes. */
  mix: () => mix(false),
  mixfused: () => mix(true),
  /** Sets of one side against sets of the other: what each spell is worth to its side. */
  cross: () => cross(WHEEL),
  crossfused: () => cross(FUSED),
  /** Three fused spells with a rite against the same three without it. */
  rites() {
    for (const rite of RITE_IDS.filter((r) => r.includes(only))) {
      const make = (i: number, rites: RiteId[]): Build => {
        const side = i % 4 < 2 ? 'hell' : 'heaven';
        const ids = new Rng(i >> 1).shuffle(FUSED[side].filter((id) => suits(rite, id)));
        const b = top(base(side, ids.slice(0, 3)));
        for (const s of b.skills) if (s) s.rites = rites;
        return b;
      };
      report(
        `rite ${RITES[rite].name}`,
        duel(
          (i) => make(i, [rite]),
          (i) => make(i, []),
        ),
      );
    }
  },
  /** Each level of the computer against the one below it, with equal characters. */
  levels() {
    for (const [a, b] of [
      ['normal', 'easy'],
      ['hard', 'normal'],
    ] as const) {
      rival = b;
      const t: Tally = { wins: 0, games: 0, frames: 0, margin: 0 };
      best = a;
      for (let i = Number(first); i < Number(first) + N; i++) {
        const f = i % 4 < 2 ? 'hell' : 'heaven';
        fight(grown(f, i + 1), grown(f, i + 901), 1 + (i >> 1), t, i % 2 === 1);
      }
      report(`${a} vs ${b}`, t);
    }
    best = rival = difficulty;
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

/** Each spell beside two that take turns, against three others of its side. */
function spells(f: Faction, ids: readonly SkillId[]): void {
  for (const id of ids) {
    if (!`${id} ${SKILLS[id].name}`.toLowerCase().includes(only.toLowerCase())) continue;
    const pool = (i: number): SkillId[] => {
      const of: readonly SkillId[] = SKILLS[id].of ?? [];
      const rng = new Rng((i >> 1) * 97 + 13);
      return rng.shuffle(WHEEL[f].filter((o) => o !== id && !of.includes(o)));
    };
    report(
      `${f} ${SKILLS[id].name}`,
      duel(
        (i) => top(base(f, [id, ...pool(i).slice(0, 2)])),
        (i) => top(base(f, pool(i).slice(2, 5))),
      ),
    );
  }
}

/**
 * Lets two sets of three spells drawn at random fight, over and over, and tells how often a set
 * with a given spell beats one without it. `only` may name a side.
 */
function mix(fused: boolean): void {
  for (const f of (['hell', 'heaven'] as const).filter((s) => s.includes(only))) {
    const score = new Map<SkillId, [number, number]>();
    const t: Tally = { wins: 0, games: 0, frames: 0, margin: 0 };
    for (let i = Number(first); i < Number(first) + N; i++) {
      const rng = new Rng(i * 131 + 17);
      const draw = (): SkillId[] => {
        const own: SkillId[] = fused ? rng.shuffle(FUSED[f]).slice(0, 2) : [];
        const parts = own.flatMap((id): readonly SkillId[] => SKILLS[id].of ?? []);
        const rest = rng.shuffle(WHEEL[f].filter((o) => !parts.includes(o)));
        return [...own, ...rest].slice(0, 3);
      };
      const [a, b] = [draw(), draw()];
      const before = t.wins;
      fight(top(base(f, a)), top(base(f, b)), i, t, i % 2 === 1);
      const won = t.wins - before;
      for (const [mine, theirs, w] of [
        [a, b, won],
        [b, a, 1 - won],
      ] as const)
        for (const id of mine) {
          if (theirs.includes(id)) continue;
          const s = score.get(id) ?? [0, 0];
          score.set(id, [s[0] + w, s[1] + 1]);
        }
    }
    const ids: readonly SkillId[] = fused ? FUSED[f] : WHEEL[f];
    for (const id of ids) {
      const [w, n] = score.get(id) ?? [0, 0];
      const p = w / Math.max(1, n);
      const err = 1.96 * Math.sqrt((p * (1 - p)) / Math.max(1, n));
      const [win, off] = [p, err].map((v) => (v * 100).toFixed(0).padStart(3));
      console.log(`${f} ${SKILLS[id].name.padEnd(18)} win ${win}% ±${off}  (n=${n})`);
    }
  }
}

function cross(from: Record<Faction, readonly SkillId[]>): void {
  const score = new Map<SkillId, [number, number]>();
  const t: Tally = { wins: 0, games: 0, frames: 0, margin: 0 };
  for (let i = Number(first); i < Number(first) + N; i++) {
    const rng = new Rng(i * 131 + 19);
    const sets = (['hell', 'heaven'] as const).map((f) => rng.shuffle(from[f]).slice(0, 3));
    const [a, b] = sets.map((ids, k) => {
      const f = k === 0 ? 'hell' : 'heaven';
      const build = top(base(f, ids));
      build.weapon.cls = rng.pick(ARSENAL[f]);
      return build;
    });
    const before = t.wins;
    fight(a, b, i, t, i % 2 === 1);
    const won = t.wins - before;
    sets.forEach((ids, k) =>
      ids.forEach((id) => {
        const s = score.get(id) ?? [0, 0];
        score.set(id, [s[0] + (k === 0 ? won : 1 - won), s[1] + 1]);
      }),
    );
  }
  report('hell vs heaven', t);
  for (const f of ['hell', 'heaven'] as const)
    console.log(
      `${f}: ` +
        from[f]
          .map((id) => {
            const [w, n] = score.get(id) ?? [0, 1];
            return `${SKILLS[id].name} ${((100 * w) / n).toFixed(0)}`;
          })
          .join(', '),
    );
}

/** Everything known as well as it can be. */
function top(b: Build): Build {
  for (const s of b.skills) if (s) s.rank = topRank(s.id);
  return b;
}

for (const [name, run] of Object.entries(topics)) if (topic === 'all' || topic === name) run();
