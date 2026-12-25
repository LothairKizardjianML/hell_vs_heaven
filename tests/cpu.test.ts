import { describe, expect, it } from 'vitest';
import { STAGES } from '../src/content/stages';
import { Rng } from '../src/core/rng';
import { ArenaMatch, COUNTDOWN } from '../src/sim/arena';
import { newBuild } from '../src/sim/build';
import { CpuBrain } from '../src/sim/cpu';
import { Habits, type Opening } from '../src/sim/habits';
import type { Difficulty } from '../src/sim/run';
import type { Fighter } from '../src/sim/entities';

/** The hurt done in half a minute to someone who only stands at a place. */
function hunt(stage: number, x: number, y: number, level: Difficulty, seed: number): number {
  const m = new ArenaMatch(STAGES[stage], [newBuild('hell'), newBuild('heaven')], seed);
  m.t = COUNTDOWN;
  const [me, cpu] = m.world.fighters;
  const brain = new CpuBrain(level, new Rng(seed));
  let hurt = 0;
  for (let i = 0; i < 1800; i++) {
    if (me.state === 'free' && me.percent > 0) {
      hurt += me.percent;
      me.percent = 0;
    }
    if (i === 0 || me.state === 'free') Object.assign(me, { x, y, vx: 0, vy: 0 });
    m.step([0, brain.think(m.world, cpu)]);
    m.world.drain();
  }
  return hurt;
}

describe('the computer', () => {
  it('gets to a foe on a platform, however slow it is', () => {
    const [low, high] = [STAGES.findIndex((s) => s.name === 'Styx Crossing'), 0];
    for (const level of ['easy', 'normal', 'hard'] as const) {
      const sum = (stage: number, x: number, y: number): number =>
        [1, 2, 3].reduce((n, seed) => n + hunt(stage, x, y, level, seed), 0);
      expect(sum(low, 200, 192)).toBeGreaterThan(10);
      expect(sum(high, 352, 128)).toBeGreaterThan(0);
    }
  });

  it('gets to a foe on an island past the end of the ground', () => {
    const stage = STAGES.findIndex((s) => s.name === 'Cloud Throne');
    for (const level of ['easy', 'normal', 'hard'] as const) {
      const hurt = [1, 2, 3].reduce((n, seed) => n + hunt(stage, 600, 208, level, seed), 0);
      expect(hurt).toBeGreaterThan(10);
    }
  });
});

describe('habits', () => {
  const foe = (o: Opening | null): Fighter =>
    ({
      state: o === null ? 'free' : o === 'skill' ? 'skill' : 'attack',
      move: o === 'heavy' ? 'heavy' : o === 'air' ? 'spike' : 'light1',
    }) as Fighter;
  const show = (h: Habits, o: Opening, n: number): void => {
    for (let i = 0; i < n; i++) for (const s of [o, o, null]) h.watch(foe(s));
  };

  it('say nothing before there is enough to go by', () => {
    const h = new Habits();
    show(h, 'heavy', 5);
    expect(h.expected).toBeNull();
    expect(h.alert('heavy')).toBe(1);
  });

  it('make it wait for what always comes, and miss what never does', () => {
    const h = new Habits();
    show(h, 'heavy', 15);
    expect(h.expected).toBe('heavy');
    expect(h.alert('heavy')).toBeGreaterThan(1.5);
    expect(h.alert('air')).toBeLessThan(0.8);
    expect(h.alert(null)).toBe(1);
  });

  it('expect nothing of someone who mixes things up', () => {
    const h = new Habits();
    for (let i = 0; i < 12; i++)
      for (const o of ['light', 'heavy', 'air', 'skill'] as const) show(h, o, 1);
    expect(h.expected).toBeNull();
    for (const o of ['light', 'heavy', 'air', 'skill'] as const)
      expect(Math.abs(h.alert(o) - 1)).toBeLessThan(0.25);
  });

  it('are given up for new ones within a duel', () => {
    const h = new Habits();
    show(h, 'light', 60);
    show(h, 'air', 25);
    expect(h.expected).toBe('air');
  });
});
