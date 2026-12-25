import { describe, expect, it } from 'vitest';
import { STAGES } from '../src/content/stages';
import type { RelicId } from '../src/content/upgrades';
import { B } from '../src/core/buttons';
import { Rng } from '../src/core/rng';
import { ArenaMatch, COUNTDOWN } from '../src/sim/arena';
import { newBuild } from '../src/sim/build';
import { applyHit } from '../src/sim/combat';
import { CpuBrain } from '../src/sim/cpu';
import type { Hit } from '../src/sim/entities';

function duel(relics: RelicId[] = [], wings = 0) {
  const b = newBuild('hell');
  b.relics = relics;
  if (wings) b.passives.wings = wings;
  const m = new ArenaMatch(STAGES[0], [b, newBuild('heaven')], 5, null);
  m.t = COUNTDOWN;
  const [a, d] = m.world.fighters;
  for (const f of [a, d]) f.stats = { ...f.stats, crit: 0 };
  /** Holds the first player in the air above the other. */
  const above = (dx: number, dy: number): void => {
    a.x = d.x + dx;
    a.y = d.y - dy;
    a.vy = 1;
    a.grounded = false;
    a.coyote = 0;
  };
  return { m, w: m.world, a, d, above };
}

describe('wings', () => {
  it('beat aside a foe right below on an air jump', () => {
    const hurt = (wings: number, dx: number, dy: number): number => {
      const { m, d, above } = duel([], wings);
      above(dx, dy);
      m.step([B.Jump, 0]);
      return d.percent;
    };
    expect(hurt(0, 4, 40)).toBe(0);
    expect(hurt(1, 4, 40)).toBeGreaterThan(0);
    expect(hurt(2, 4, 40)).toBeCloseTo(2 * hurt(1, 4, 40));
    expect(hurt(1, 60, 40)).toBe(0);
    expect(hurt(1, 4, 110)).toBe(0);
  });

  it('push a foe away from whoever beats them', () => {
    for (const side of [-1, 1]) {
      const { m, d, above } = duel([], 1);
      above(-side * 10, 40);
      m.step([B.Jump, 0]);
      expect(Math.sign(d.vx)).toBe(side);
    }
  });
});

describe('the feather', () => {
  it('flies at the nearest foe on a dash in the air, and only there', () => {
    const { m, w, a, d, above } = duel(['feather']);
    m.step([B.Dash | B.Right, 0]);
    expect(w.shots).toHaveLength(0);
    for (let i = 0; i < 90; i++) m.step([0, 0]);
    above(-120, 60);
    // Even a dash the other way looses it at the foe.
    m.step([B.Dash | B.Left, 0]);
    expect(w.shots.map((s) => s.kind)).toEqual(['feather']);
    expect(a.dashX).toBe(-1);
    expect(w.shots[0].vx).toBeGreaterThan(0);
    for (let i = 0; i < 40; i++) m.step([0, 0]);
    expect(d.percent).toBeGreaterThan(0);
  });

  it('is part of the Silver Moth', () => {
    const { m, w, above } = duel(['moth']);
    above(-120, 60);
    m.step([B.Dash | B.Right, 0]);
    expect(w.shots).toHaveLength(1);
  });
});

describe('the Crown of Thorns', () => {
  it('answers whoever hurts its bearer, from near or far, but not a mere burn', () => {
    const paid = (source: Hit['source']): number => {
      const { w, a, d } = duel(['thorns']);
      const hit: Hit = {
        dmg: 20,
        angle: 45,
        base: 3,
        growth: 0.03,
        dir: 1,
        heavy: false,
        source,
        element: 'none',
        attacker: d,
      };
      applyHit(w, a, hit, a.x, a.y);
      return d.percent / a.percent;
    };
    expect(paid('melee')).toBeCloseTo(1 / 3);
    expect(paid('shot')).toBeCloseTo(1 / 3);
    expect(paid('skill')).toBeCloseTo(1 / 3);
    expect(paid('burn')).toBe(0);
  });
});

describe('the computer', () => {
  /** How often it presses a button in the same spot above its foe. */
  const presses = (button: number, relics: RelicId[], wings: number, dx: number, dy: number) => {
    let n = 0;
    for (let i = 0; i < 60; i++) {
      const { w, a, above } = duel(relics, wings);
      const cpu = new CpuBrain('hard', new Rng(i));
      above(dx, dy);
      if (cpu.think(w, a) & button) n++;
    }
    return n;
  };

  it('stomps with Meteor Boots', () => {
    const alone = (r: RelicId[]): number => presses(B.Down, r, 0, 8, 30);
    expect(alone(['boots'])).toBeGreaterThan(alone([]) + 15);
  });

  it('beats its wings above a foe', () => {
    const jumps = (wings: number): number => presses(B.Jump, [], wings, 8, 28);
    expect(jumps(2)).toBeGreaterThan(jumps(0) + 15);
  });
});
