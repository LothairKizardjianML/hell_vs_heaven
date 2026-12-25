import { describe, expect, it } from 'vitest';
import { DECREE_IDS, type Decree } from '../src/content/decrees';
import { STAGES } from '../src/content/stages';
import { B } from '../src/core/buttons';
import { Rng } from '../src/core/rng';
import { ArenaMatch, COUNTDOWN } from '../src/sim/arena';
import { newBuild } from '../src/sim/build';
import { applyHit } from '../src/sim/combat';
import { DECREE, wisest } from '../src/sim/decrees';
import type { Fighter, Hit } from '../src/sim/entities';
import { COMEBACK_ROUNDS, Series } from '../src/sim/series';

function duel(decree: Decree | null) {
  const m = new ArenaMatch(STAGES[0], [newBuild('hell'), newBuild('heaven')], 5, decree);
  m.t = COUNTDOWN;
  const [a, d] = m.world.fighters;
  for (const f of [a, d]) f.stats = { ...f.stats, crit: 0 };
  const run = (n: number, mine = 0, theirs = 0): void => {
    for (let i = 0; i < n; i++) m.step([mine, theirs]);
  };
  return { m, w: m.world, a, d, run };
}

const blow = (from: Fighter): Hit => ({
  dmg: 20,
  angle: 45,
  base: 3,
  growth: 0.03,
  dir: 1,
  heavy: false,
  source: 'melee',
  element: 'none',
  attacker: from,
});
/** Lands one blow, and tells what it did. */
function strike(decree: Decree | null, prepare?: (a: Fighter, d: Fighter) => void) {
  const { w, a, d } = duel(decree);
  prepare?.(a, d);
  const before = { a: a.percent, d: d.percent };
  applyHit(w, d, blow(a), d.x, d.y);
  return {
    dealt: d.percent - before.d,
    healed: before.a - a.percent,
    speed: Math.hypot(d.vx, d.vy),
    shield: d.shield,
  };
}

describe('decrees', () => {
  it('haste brings skills back twice as fast', () => {
    const left = (d: Decree | null): number => {
      const { a, run } = duel(d);
      a.cd = [100, 100];
      run(20);
      return a.cd[0];
    };
    expect(left(null)).toBe(80);
    expect(left('haste')).toBe(60);
  });

  it('blood heals whoever lands a blow', () => {
    const hurt = (a: Fighter): void => void (a.percent = 80);
    expect(strike(null, hurt).healed).toBe(0);
    expect(strike('blood', hurt).healed).toBeGreaterThan(1);
  });

  it('glass launches farther, for the same damage', () => {
    const [plain, glass] = [strike(null), strike('glass')];
    expect(glass.dealt).toBeCloseTo(plain.dealt, 5);
    expect(glass.speed).toBeCloseTo(plain.speed * DECREE.launch, 5);
  });

  it('vengeance helps whoever has fewer lives, and nobody at a tie', () => {
    const plain = strike(null).dealt;
    expect(strike('vengeance').dealt).toBeCloseTo(plain, 5);
    expect(strike('vengeance', (a) => a.stocks--).dealt).toBeCloseTo(
      plain * DECREE.vengeance.dmg,
      5,
    );
    expect(strike('vengeance', (_, d) => d.stocks--).dealt).toBeCloseTo(plain, 5);
  });

  it('ruin wears shields out twice as fast', () => {
    const cost = (d: Decree | null): number => {
      const { w, a, d: foe, run } = duel(d);
      run(20, 0, B.Block);
      const { shield } = foe;
      applyHit(w, foe, { ...blow(a), dmg: 6 }, foe.x, foe.y);
      return shield - foe.shield;
    };
    expect(cost(null)).toBeGreaterThan(0);
    expect(cost('ruin')).toBeCloseTo(cost(null) * DECREE.ruin, 5);
  });

  it('wings add a jump and a dash', () => {
    const [plain, wings] = [duel(null).a.stats, duel('wings').a.stats];
    expect(wings.airJumps).toBe(plain.airJumps + 1);
    expect(wings.airDashes).toBe(plain.airDashes + 1);
  });

  it('souls bring the first lost soul much sooner', () => {
    const wait = (d: Decree | null): number => {
      const { m } = duel(d);
      let n = 0;
      while (!m.world.soul) {
        m.step([0, 0]);
        n++;
      }
      return n;
    };
    expect(wait('souls') * 2).toBeLessThan(wait(null));
  });

  it('stars fall on both sides, after a warning', () => {
    const { w, a, d, run } = duel('stars');
    let warned = false;
    for (let i = 0; i < 3000; i++) {
      run(1);
      warned ||= w.zones.some((z) => z.delay >= 40);
      w.drain();
    }
    expect(warned).toBe(true);
    expect(a.percent).toBeGreaterThan(0);
    expect(d.percent).toBeGreaterThan(0);
  });

  it('scars mark every life, the first and the next', () => {
    const { a, run } = duel('scars');
    expect(a.percent).toBe(DECREE.scars);
    a.y = 9999;
    run(1);
    expect(a.stocks).toBe(2);
    run(90);
    expect(a.state).not.toBe('dead');
    expect(a.percent).toBe(DECREE.scars);
  });
});

describe('the loser of a round', () => {
  const fight = { dealt: 0, kills: 0, bestCombo: 0, hits: 0 };
  const series = (): Series => {
    const s = new Series(7);
    s.builds = [newBuild('hell'), newBuild('heaven')];
    return s;
  };

  it('names the next decree out of three, never the same one twice in a row', () => {
    for (let seed = 0; seed < 40; seed++) {
      const s = series();
      s.addFight(0, [fight, fight]);
      const { decrees, player } = s.comeback(new Rng(seed));
      expect(player).toBe(1);
      expect(new Set(decrees).size).toBe(3);
      expect(s.decree).toBeNull();
      s.decree = DECREE_IDS[seed % DECREE_IDS.length];
      const last = s.decree;
      s.addFight(1, [fight, fight]);
      expect(s.comeback(new Rng(seed)).decrees).not.toContain(last);
    }
  });

  it('gets more the further behind they are in rounds', () => {
    const s = series();
    const gifts = [1, 2, 3].map(() => {
      s.addFight(0, [fight, fight]);
      return s.comeback(new Rng(1));
    });
    expect(gifts[1].coins).toBeGreaterThan(gifts[0].coins);
    expect(gifts[2].coins).toBeGreaterThan(gifts[1].coins);
    expect(gifts.map((g) => g.cards.length > 0)).toEqual(
      [1, 2, 3].map((n) => n >= COMEBACK_ROUNDS),
    );
  });
});

describe('the computer', () => {
  it('names a decree that suits it', () => {
    const [weak, strong] = [newBuild('hell'), newBuild('heaven')];
    strong.level = 9;
    strong.skills = [{ id: 'orrery', rank: 2 }, { id: 'palm', rank: 3 }, null];
    const pick = (mine: typeof weak, theirs: typeof weak, options: Decree[]): Set<Decree> =>
      new Set(Array.from({ length: 30 }, (_, i) => wisest(options, mine, theirs, new Rng(i))));
    expect(pick(weak, strong, ['haste', 'souls', 'scars'])).toEqual(new Set(['scars']));
    expect(pick(strong, weak, ['haste', 'souls', 'scars'])).toEqual(new Set(['haste']));
    // With nothing to choose by, it does not always say the same.
    expect(pick(weak, weak, ['stars', 'souls', 'ruin']).size).toBeGreaterThan(1);
  });
});
