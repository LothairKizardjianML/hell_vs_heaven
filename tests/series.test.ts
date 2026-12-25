import { describe, expect, it } from 'vitest';
import { PASSIVES } from '../src/content/upgrades';
import { Rng } from '../src/core/rng';
import { STAGES } from '../src/content/stages';
import { ArenaMatch, LAST_STOCKS } from '../src/sim/arena';
import {
  TROPHY,
  arenaStats,
  computeStats,
  newBuild,
  rollChoices,
  type Build,
} from '../src/sim/build';
import { RivalRun, RunSession, startDepth, takeCard } from '../src/sim/run';
import { COMEBACK_GAP, LENGTHS, Series, huntShare, matchMinutes } from '../src/sim/series';

const fight = { dealt: 10, kills: 3, bestCombo: 2, hits: 5 };
const run = { rooms: 4, kills: 20, deaths: 1 };

function pair(a: number, b: number): [Build, Build] {
  const out: [Build, Build] = [newBuild('hell'), newBuild('heaven')];
  out[0].level = a;
  out[1].level = b;
  return out;
}

describe('trophies', () => {
  /** Slays the boss that is in the room, or a made-up one. */
  const slay = (s: RunSession): void => {
    s.world.emit('bosskill', 0, 0, {});
    s.update(0);
    s.world.drain();
  };

  it('come from bosses, but only once a duel has been fought', () => {
    const first = new RunSession('hell', 5);
    slay(first);
    expect(first.build.trophies).toBe(0);
    const later = new RunSession('hell', 6, 0, first.build);
    slay(later);
    expect(later.build.trophies).toBe(1);
    expect(later.news?.title).toBe('Trophy');
  });

  it('are gone with the next hunt', () => {
    const b = newBuild('heaven');
    b.trophies = 3;
    expect(new RunSession('heaven', 5, 0, b).build.trophies).toBe(0);
    const rival = new RivalRun('hell', 5, 'hard');
    rival.update(1);
    expect(rival.build.trophies).toBe(0);
    rival.nextRound();
    rival.update(1);
    expect(rival.build.trophies).toBeGreaterThan(0);
    rival.nextRound();
    expect(rival.build.trophies).toBe(0);
  });

  it('toughen in the arena and nowhere else', () => {
    const [plain, proud] = pair(5, 5).map((b, i) => ({
      ...b,
      faction: 'hell' as const,
      trophies: i * 2,
    }));
    expect(arenaStats(proud).weight).toBeCloseTo(
      arenaStats(plain).weight * (1 + 2 * TROPHY.weight),
    );
    expect(arenaStats(proud).taken).toBeCloseTo(arenaStats(plain).taken * TROPHY.taken ** 2);
    expect(computeStats(proud)).toEqual(computeStats(plain));
  });

  it('are as far apart for a strong hunter as for a weak one', () => {
    for (const level of [1, 6, 9, 14]) {
      const b = newBuild('hell');
      b.level = level;
      const s = new RunSession('hell', 5, 0, b);
      const doors: number[] = [];
      for (let i = 0; i < 12; i++) {
        s['clear']();
        if (s.portals[0].type === 'boss') doors.push(s.visited + 1);
        s['enter'](s.portals[0].type);
      }
      expect(doors).toEqual([5, 10]);
    }
  });
});

describe('Series', () => {
  it('knows the round that settles it', () => {
    const s = new Series(5);
    const seen: boolean[] = [];
    for (const w of [0, 0, 1, 1] as const) {
      seen.push(s.decider);
      s.addFight(w, [fight, fight]);
    }
    expect(seen).toEqual([false, false, false, false]);
    expect(s.decider).toBe(true);
    const m = new ArenaMatch(STAGES[0], pair(5, 5), 1, null, LAST_STOCKS);
    expect(m.world.fighters.map((f) => f.stocks)).toEqual([4, 4]);
  });

  it('ends as soon as one side has most of the rounds', () => {
    for (const n of LENGTHS) {
      const s = new Series(n);
      for (let i = 0; i < (n - 1) / 2; i++) {
        s.addFight(0, [fight, fight]);
        s.addFight(1, [fight, fight]);
        expect(s.champion).toBeNull();
      }
      expect(s.round).toBe(n);
      s.addFight(1, [fight, fight]);
      expect(s.champion).toBe(1);
    }
  });

  it('adds up every round for the final screen', () => {
    const s = new Series(3);
    for (let i = 0; i < 2; i++) {
      s.addRun(pair(5, 5), [run, run]);
      s.addFight(0, [fight, fight]);
    }
    expect(s.wins).toEqual([2, 0]);
    expect(s.runs[1]).toEqual({ rooms: 8, kills: 40, deaths: 2 });
    expect(s.fights[0]).toEqual({ dealt: 20, kills: 6, bestCombo: 2, hits: 10 });
  });

  it('gives the loser coins, and cards only when far behind', () => {
    const after = (winner: number, loser: number) => {
      const s = new Series(3);
      s.addRun(pair(winner, loser), [run, run]);
      s.addFight(0, [fight, fight]);
      const gift = s.comeback(new Rng(4));
      expect(gift.player).toBe(1);
      expect(s.builds![1].coins).toBe(gift.coins);
      expect(s.builds![0].coins).toBe(0);
      return gift;
    };
    expect(after(8, 8).coins).toBeGreaterThan(0);
    expect(after(8, 8).cards).toHaveLength(0);
    expect(after(8, 9 - COMEBACK_GAP).cards).toHaveLength(0);
    expect(after(8, 8 - COMEBACK_GAP).cards).toHaveLength(3);
    // Losing with the higher level earns the coins and nothing more.
    expect(after(5, 9)).toMatchObject({ cards: [], coins: after(8, 8).coins });
    expect(after(9, 4).coins).toBeGreaterThan(after(8, 8).coins);
  });
});

describe('later rounds', () => {
  it('goes on with the same character, without another free skill', () => {
    const first = new RunSession('hell', 5);
    first.update(0);
    expect(first.pick).not.toBeNull();

    const b = newBuild('hell');
    Object.assign(b, { level: 9, coins: 80, relics: ['horn'] });
    const next = new RunSession('hell', 6, 0, b);
    next.update(0);
    expect(next.pick).toBeNull();
    expect(next.build).toBe(b);
    expect(next.fighter.hp).toBe(next.fighter.stats.maxHp);
    expect(next.room).toBe(startDepth(b) + 1);
    expect(next.visited).toBe(1);
  });

  it('can shorten every hunt but the first, and the match with them', () => {
    expect([1, 2, 7].map((r) => huntShare(r, false))).toEqual([1, 1, 1]);
    expect(huntShare(1, true)).toBe(1);
    expect(huntShare(2, true) * 5).toBeCloseTo(3);
    for (const n of LENGTHS) {
      const [least, most] = matchMinutes(n, false);
      expect(least).toBeLessThan(most);
      expect(matchMinutes(n, true)[1]).toBeLessThan(most);
    }
  });

  it('gives the computer less from a shorter hunt', () => {
    const gained = (share: number): number => {
      const r = new RivalRun('hell', 4, 'normal');
      r.update(1);
      r.nextRound(share);
      r.update(1);
      return r.visited;
    };
    expect(gained(0.6)).toBeLessThan(gained(1));
  });

  it('starts deeper for a stronger character', () => {
    const [low, high] = pair(3, 15);
    expect(startDepth(newBuild('hell'))).toBe(0);
    expect(startDepth(high)).toBeGreaterThan(startDepth(low));
  });

  it('lets the computer spend its consolation coins', () => {
    const ranks = (gift: number): number => {
      const r = new RivalRun('hell', 3, 'easy');
      r.update(1);
      const saved = r.build.coins;
      r.build.coins += gift;
      r.nextRound();
      // What it put aside for the forge is left alone.
      expect(r.build.coins).toBeGreaterThanOrEqual(saved);
      expect(r.build.coins).toBeLessThan(saved + 75);
      const { passives, skills } = r.build;
      const sum = Object.values(passives).reduce((a, b) => a + b, 0);
      return sum + skills.reduce((a, s) => a + (s?.level ?? 0), 0);
    };
    expect(ranks(150)).toBeGreaterThan(ranks(0));
  });

  it('keeps growing the computer through seven rounds without breaking its limits', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const r = new RivalRun('heaven', seed, 'hard');
      const levels: number[] = [];
      for (let round = 0; round < 7; round++) {
        if (round > 0) r.nextRound();
        expect(r.visited).toBeLessThanOrEqual(1);
        for (let i = 0; i <= 50; i++) r.update(i / 50);
        levels.push(r.build.level);
        expect(r.visited).toBeGreaterThan(5);
      }
      for (let i = 1; i < 7; i++) expect(levels[i]).toBeGreaterThan(levels[i - 1]);
      expect(levels[1] - levels[0]).toBeLessThan(levels[0]);
      expect(new Set(r.build.relics).size).toBe(r.build.relics.length);
      for (const [id, n] of Object.entries(r.build.passives))
        expect(n).toBeLessThanOrEqual(PASSIVES[id as keyof typeof PASSIVES].max);
      for (const s of r.build.skills) expect(s!.level).toBeLessThanOrEqual(5);
    }
  });
});

describe('the cards the computer takes', () => {
  it('never cost it an evolved skill, and leave nothing without room', () => {
    for (let seed = 0; seed < 300; seed++) {
      const b = newBuild('hell');
      b.level = 12;
      b.skills = [
        { id: 'firebolt', level: 5, form: 1 },
        { id: 'rush', level: 5, form: 2 },
      ];
      const rng = new Rng(seed);
      for (let n = 0; n < 6; n++) takeCard(b, rollChoices(b, 'level', rng, 12), rng);
      expect(b.skills.map((k) => k?.id)).toEqual(['firebolt', 'rush']);
      expect(b.skills.every((k) => k?.form)).toBe(true);
      expect(b.spill).toBeNull();
    }
  });
});
