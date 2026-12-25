import { describe, expect, it } from 'vitest';
import { ArenaMatch, BLOODLUST, COUNTDOWN, STOCKS } from '../src/sim/arena';
import { CpuBrain } from '../src/sim/cpu';
import { RivalRun, type Difficulty } from '../src/sim/run';
import { STAGES } from '../src/content/stages';
import { Rng } from '../src/core/rng';
import { B } from '../src/core/buttons';
import { otherFaction, type Faction } from '../src/content/factions';
import { ARSENAL, ULTIMATE, type WeaponClass } from '../src/content/weapons';
import { newBuild } from '../src/sim/build';

function grow(f: Faction, seed: number, d: Difficulty = 'normal') {
  const r = new RivalRun(f, seed, d);
  r.update(1);
  return r.build;
}

export function simulate(
  seed: number,
  da: Difficulty,
  db: Difficulty,
  fa: Faction = 'hell',
  fb: Faction = 'heaven',
) {
  const m = new ArenaMatch(
    STAGES[seed % STAGES.length],
    [grow(fa, seed), grow(fb, seed + 99)],
    seed,
  );
  const cpu = [new CpuBrain(da, new Rng(seed + 1)), new CpuBrain(db, new Rng(seed + 2))];
  const limit = 60 * 60 * 8;
  while (m.winner === null && m.t < limit)
    m.step(m.world.fighters.map((f, i) => cpu[i].think(m.world, f)));
  return m;
}

describe('ArenaMatch', () => {
  it('has a layout with ledges for every stage', () => {
    for (const s of STAGES) {
      for (const r of s.rows) expect(r.length, s.id).toBe(44);
      const m = new ArenaMatch(s, [grow('hell', 1), grow('heaven', 2)], 1);
      expect(m.world.ledges.length, s.id).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < 30; i++) m.step([0, 0]);
      for (const f of m.world.fighters) expect(f.grounded, s.id).toBe(true);
    }
  });

  it('takes a life for leaving the arena, then ends the match', () => {
    const m = new ArenaMatch(STAGES[0], [grow('hell', 1), grow('heaven', 2)], 1);
    const [a] = m.world.fighters;
    for (let i = 0; i < COUNTDOWN; i++) m.step([0, 0]);
    for (let life = 1; life <= STOCKS; life++) {
      a.x = -400;
      m.step([0, 0]);
      expect(a.stocks).toBe(STOCKS - life);
      for (let i = 0; i < 100; i++) m.step([0, 0]);
    }
    expect(m.winner).toBe(1);
  });

  it('heals only a champion of Hell for taking a life', () => {
    const m = new ArenaMatch(STAGES[0], [grow('hell', 1), grow('heaven', 2)], 1);
    const [hell, heaven] = m.world.fighters;
    for (let i = 0; i < COUNTDOWN; i++) m.step([0, 0]);
    hell.percent = 60;
    heaven.lastHitBy = hell.id;
    heaven.x = -400;
    m.step([0, 0]);
    expect(hell.percent).toBe(60 - BLOODLUST);
    for (let i = 0; i < 100; i++) m.step([0, 0]);
    heaven.percent = 60;
    hell.lastHitBy = heaven.id;
    hell.x = -400;
    m.step([0, 0]);
    expect(heaven.percent).toBe(60);
  });

  it('lets a falling fighter grab a ledge and climb up', () => {
    const m = new ArenaMatch(STAGES[0], [grow('hell', 1), grow('heaven', 2)], 1);
    const [a] = m.world.fighters;
    for (let i = 0; i < COUNTDOWN; i++) m.step([0, 0]);
    const l = m.world.ledges.find((e) => e.dir === 1)!;
    Object.assign(a, { x: l.x - 10, y: l.y + 6, vx: 0, vy: 0, grounded: false, coyote: 0 });
    for (let i = 0; i < 20 && a.state !== 'ledge'; i++) m.step([B.Right, 0]);
    expect(a.state).toBe('ledge');
    for (let i = 0; i < 40; i++) m.step([i > 10 ? B.Up : 0, 0]);
    expect(a.y).toBe(l.y);
    expect(a.grounded).toBe(true);
  });

  it('finishes full matches between computer players, with sane numbers', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const m = simulate(seed, 'normal', 'normal');
      expect(m.winner, `seed ${seed}`).not.toBeNull();
      for (const f of m.world.fighters) expect(Number.isFinite(f.x + f.y + f.percent)).toBe(true);
    }
  });
});

describe('the computer', () => {
  /** Lets a computer with a weapon face a foe that never moves, and counts what it does. */
  const watch = (
    cls: WeaponClass,
    gap: number,
    rarity: number,
    see: (m: ArenaMatch) => boolean,
  ): number => {
    let seen = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const side = ARSENAL.hell.includes(cls) ? 'hell' : 'heaven';
      const me = { ...newBuild(side), weapon: { cls, rarity, affixes: [] } };
      me.skills = [null, null];
      const m = new ArenaMatch(STAGES[0], [me, newBuild(otherFaction(side))], seed);
      const cpu = new CpuBrain('hard', new Rng(seed));
      m.t = COUNTDOWN;
      for (let i = 0; i < 40; i++) m.step([0, 0]);
      const [a, d] = m.world.fighters;
      d.x = a.x + gap * a.facing;
      for (let i = 0; i < 90; i++) {
        m.step([cpu.think(m.world, a), 0]);
        if (!see(m)) continue;
        seen++;
        break;
      }
    }
    return seen;
  };
  const far = (m: ArenaMatch): boolean =>
    Math.abs(m.world.fighters[0].x - m.world.fighters[1].x) > 60;

  it('sends the fire of a Skullmaul at a foe out of reach', () => {
    expect(
      watch('maul', 100, 1, (m) => far(m) && m.world.shots.some((s) => s.kind === 'shock')),
    ).toBeGreaterThan(3);
  });

  it('shoots with a Choir Bow, and gives ground to a foe that comes close', () => {
    expect(
      watch('bow', 110, 1, (m) => far(m) && m.world.shots.some((s) => s.kind === 'arrow')),
    ).toBeGreaterThan(9);
    expect(watch('bow', 25, 1, far)).toBeGreaterThan(2);
  });

  it('throws the ghost of a forged scythe', () => {
    const thrown = (m: ArenaMatch): boolean => m.world.shots.some((s) => s.kind === 'reaper');
    expect(watch('scythe', 100, ULTIMATE, thrown)).toBeGreaterThan(5);
    expect(watch('scythe', 100, 2, thrown)).toBe(0);
  });
});
