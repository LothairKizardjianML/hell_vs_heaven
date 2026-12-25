import { describe, expect, it } from 'vitest';
import { B } from '../src/core/buttons';
import { newEnemy } from '../src/sim/enemies';
import { RunSession } from '../src/sim/run';
import { RANKS, STREAK, Streak } from '../src/sim/streak';

const wait = (s: Streak, frames: number, struck = false, hurt = false): void => {
  for (let i = 0; i < frames; i++) s.step(struck, hurt);
};

/** A hunt past its first card. */
function hunt(side: 'hell' | 'heaven', seed = 3): RunSession {
  const s = new RunSession(side, seed);
  for (let i = 0; s.pick || i < 2; i++) s.update(i % 8 < 3 ? B.Attack : 0);
  return s;
}

describe('a streak', () => {
  it('climbs by ranks, up to the last one', () => {
    const s = new Streak('hell');
    expect(s.add(RANKS[0] - 1)).toBe(false);
    expect(s.add(1)).toBe(true);
    expect(s.rank).toBe(1);
    s.add(100);
    expect(s.rank).toBe(RANKS.length);
    expect(s.share).toBe(1);
  });

  it('of Hell fades once the blows stop, and wounds do not matter', () => {
    const s = new Streak('hell');
    s.add(12);
    wait(s, 600, true, true);
    expect(s.kills).toBe(12);
    wait(s, 80);
    expect(s.kills).toBe(12);
    wait(s, 600);
    expect(s.kills).toBe(0);
  });

  it('of Heaven outlasts any wait, and pays for every wound', () => {
    const s = new Streak('heaven');
    s.add(12);
    wait(s, 3000);
    expect(s.kills).toBe(12);
    s.step(false, true);
    const left = s.kills;
    expect(left).toBeLessThan(12);
    // Burning costs health many times in a row, which is still one wound.
    wait(s, 20, false, true);
    expect(s.kills).toBe(left);
  });

  it('quickens the feet and the learning, and ends with a fall', () => {
    const s = hunt('heaven');
    s.streak.add(12);
    s.update(0);
    expect(s.fighter.streak).toBe(3);
    const top = (): number => {
      let v = 0;
      for (let i = 0; i < 30; i++) {
        s.fighter.invuln = 9;
        s.update(B.Right);
        v = Math.max(v, s.fighter.vx);
      }
      return v;
    };
    expect(top()).toBeCloseTo(s.fighter.stats.speed * (1 + 3 * STREAK.speed), 1);
    s.fighter.hp = 0;
    s.update(0);
    expect(s.fighter.state).toBe('dead');
    expect(s.streak.kills).toBe(0);
    expect(s.fighter.streak).toBe(0);
  });
});

describe('the last of a pack', () => {
  it('come looking for the player, but a whole pack waits', () => {
    const gap = (n: number): number => {
      const s = hunt('hell', 5);
      const { world, fighter: f } = s;
      const floor = world.map.floorBelow(f.x, f.y - 2)!;
      const far = Array.from({ length: n }, () =>
        newEnemy(world, 'grunt', 'heaven', f.x + 330, floor, 1),
      );
      world.enemies = far;
      for (let i = 0; i < 240; i++) {
        f.invuln = 9;
        s.update(0);
      }
      return Math.abs(far[0].x - f.x);
    };
    expect(gap(1)).toBeLessThan(120);
    expect(gap(5)).toBeGreaterThan(200);
  });
});
