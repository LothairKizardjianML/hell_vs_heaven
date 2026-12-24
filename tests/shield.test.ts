import { describe, expect, it } from 'vitest';
import { flatWorld, hold } from './helpers';
import { B } from '../src/core/buttons';
import { newBuild } from '../src/sim/build';
import { SHIELD, applyHit } from '../src/sim/combat';
import type { Fighter, Hit } from '../src/sim/entities';
import { newEnemy } from '../src/sim/enemies';
import { newFighter } from '../src/sim/fighter';
import type { World } from '../src/sim/world';

/** Two fighters face to face. The second one holds block. */
function pair(frames = 20): { w: World; a: Fighter; d: Fighter } {
  const { w, f: a } = flatWorld('arena');
  const d = newFighter(w, 1, newBuild('heaven'), a.x + 26, 160);
  Object.assign(d, { grounded: true, coyote: 7 });
  a.stats.crit = 0;
  w.fighters.push(d);
  for (let i = 0; i < frames; i++) w.step([0, B.Block]);
  return { w, a, d };
}

const swing = (w: World, frames = 30, defence: number = B.Block): void => {
  for (let i = 0; i < frames; i++) w.step([i < 2 ? B.Heavy : 0, defence]);
};

describe('shield', () => {
  it('takes the damage and the launch of a hit, and gets weaker', () => {
    const { w, d } = pair();
    const before = d.shield;
    swing(w);
    expect(d.percent).toBe(0);
    expect(d.state).toBe('shield');
    expect(d.shield).toBeLessThan(before - 8);
  });

  it('shrinks while held and refills once lowered', () => {
    const { w, f } = flatWorld('arena');
    hold(w, B.Block, 100);
    const low = f.shield;
    expect(low).toBeLessThan(SHIELD.max - 8);
    hold(w, 0, 100);
    expect(f.state).toBe('free');
    expect(f.shield).toBeGreaterThan(low + 4);
  });

  it('breaks after enough hits, leaving the fighter helpless for a while', () => {
    const { w, d } = pair();
    for (let n = 0; n < 6 && d.state !== 'dizzy'; n++) swing(w, 60);
    expect(d.state).toBe('dizzy');
    for (let i = 0; i < 60; i++) w.step([0, B.Block]);
    expect(d.state).toBe('dizzy');
    for (let i = 0; i < SHIELD.dizzy; i++) w.step([0, 0]);
    expect(d.state).toBe('free');
  });

  it('breaks from being held too long', () => {
    const { w, f } = flatWorld('arena');
    hold(w, B.Block, SHIELD.max / SHIELD.drain + 5);
    expect(f.state).toBe('dizzy');
  });

  it('is shaken off sooner by mashing', () => {
    const recover = (mash: boolean): number => {
      const { w, f } = flatWorld('arena');
      f.shield = 0.05 + 2;
      while (f.state !== 'dizzy') w.step([B.Block]);
      let n = 0;
      while (f.state === 'dizzy') w.step([mash && n++ % 4 < 2 ? B.Attack : (n++, 0)]);
      return n;
    };
    expect(recover(true)).toBeLessThan(recover(false) * 0.75);
  });

  it('costs nothing when raised at the last moment, and staggers the attacker', () => {
    const { w, a, d } = pair(0);
    let raised = false;
    for (let i = 0; i < 40 && a.state !== 'lag'; i++) {
      // Raised two frames before the swing becomes active.
      raised ||= a.state === 'attack' && a.moveT >= 11;
      w.step([i < 2 ? B.Heavy : 0, raised ? B.Block : 0]);
    }
    expect(a.state).toBe('lag');
    expect(d.percent).toBe(0);
    expect(d.shield).toBeGreaterThan(SHIELD.max - 1);
  });

  it('lets hooks through', () => {
    const { w, a, d } = pair();
    const hook: Hit = {
      dmg: 11,
      angle: 24,
      base: 3,
      growth: 0,
      dir: 1,
      heavy: false,
      source: 'shot',
      element: 'fire',
      attacker: a,
      pull: true,
    };
    applyHit(w, d, hook, d.x, d.y);
    expect(d.state).toBe('stun');
    expect(d.percent).toBeGreaterThan(0);
    // The caster needs 18 more frames to finish, and must still have time to strike.
    expect(d.stun).toBeGreaterThan(18 + 8);
  });

  it('gives way to a jump at once, and never works in the air', () => {
    const { w, f } = flatWorld('arena');
    hold(w, B.Block, 10);
    w.step([B.Block | B.Jump]);
    expect(f.vy).toBeLessThan(0);
    for (let i = 0; i < 10; i++) {
      w.step([B.Block]);
      expect(f.state).toBe('free');
    }
  });

  it('turns an attack press into a swing even with block still held', () => {
    const { w, f } = flatWorld('arena');
    hold(w, B.Block, 10);
    w.step([B.Block | B.Attack]);
    hold(w, B.Block, 8);
    expect(f.state).toBe('attack');
  });

  it('protects against monsters in phase 1', () => {
    const hurt = (input: number): number => {
      const { w, f } = flatWorld('run');
      w.enemies.push(newEnemy(w, 'grunt', 'hell', f.x + 30, 160, 1));
      for (let i = 0; i < 240; i++) w.step([input]);
      return f.stats.maxHp - f.hp;
    };
    expect(hurt(0)).toBeGreaterThan(0);
    expect(hurt(B.Block)).toBeLessThan(hurt(0));
  });
});
