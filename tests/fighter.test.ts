import { describe, expect, it } from 'vitest';
import { flatWorld, hold } from './helpers';
import { newEnemy } from '../src/sim/enemies';
import { newFighter } from '../src/sim/fighter';
import { newBuild } from '../src/sim/build';
import { launchSpeed } from '../src/sim/combat';
import type { RelicId } from '../src/content/upgrades';
import { B } from '../src/core/buttons';

function peak(held: number, faction: 'hell' | 'heaven' = 'hell'): number {
  const { w, f } = flatWorld('run', faction);
  let top = f.y;
  for (let i = 0; i < 60; i++) {
    w.step([i < held ? B.Jump : 0]);
    top = Math.min(top, f.y);
  }
  return 160 - top;
}

describe('fighter movement', () => {
  it('jumps between four and five tiles, and lower on a tap', () => {
    expect(peak(40)).toBeGreaterThan(64);
    expect(peak(40)).toBeLessThan(84);
    expect(peak(3)).toBeLessThan(peak(40) * 0.75);
  });

  it('has one air jump in Hell and two in Heaven', () => {
    expect(flatWorld('run', 'hell').f.stats.airJumps).toBe(1);
    expect(flatWorld('run', 'heaven').f.stats.airJumps).toBe(2);
  });

  it('dashes untouchable, then waits for the cooldown', () => {
    const { w, f } = flatWorld('run');
    w.step([B.Dash | B.Right]);
    expect(f.state).toBe('dash');
    expect(f.invuln).toBeGreaterThan(0);
    const x = f.x;
    hold(w, 0, 14);
    expect(f.x - x).toBeGreaterThan(50);
    w.step([B.Dash]);
    expect(f.state).toBe('free');
  });

  it('glides only in Heaven', () => {
    const fall = (faction: 'hell' | 'heaven'): number => {
      const { w, f } = flatWorld('run', faction);
      f.y = 20;
      f.grounded = false;
      f.jumpsLeft = 0;
      f.coyote = 0;
      hold(w, B.Jump, 30);
      return f.y;
    };
    expect(fall('heaven')).toBeLessThan(fall('hell') - 30);
  });
});

describe('fighter attacks', () => {
  it('chains three light hits into a grunt', () => {
    const { w, f } = flatWorld('run');
    const e = newEnemy(w, 'brute', 'hell', f.x + 24, 160, 1);
    e.state = 'recover';
    e.rest = 999;
    w.enemies.push(e);
    const moves = new Set<string>();
    for (let i = 0; i < 90; i++) {
      w.step([i % 6 < 2 ? B.Attack : 0]);
      if (f.state === 'attack') moves.add(f.move);
    }
    expect([...moves]).toEqual(['light1', 'light2', 'light3']);
    expect(e.hp).toBeLessThan(e.maxHp - 25);
  });

  it('hits harder after a charge', () => {
    const swing = (charge: number): number => {
      const { w, f } = flatWorld('arena');
      const foe = newFighter(w, 1, newBuild('heaven'), f.x + 26, 160);
      f.stats.crit = 0;
      w.fighters.push(foe);
      for (let i = 0; i < 90; i++) w.step([i < charge ? B.Heavy : 0, 0]);
      return foe.percent;
    };
    expect(swing(60)).toBeGreaterThan(swing(2) * 1.3);
  });

  it('keeps the full launch of a heavy hit that also sets off an explosion', () => {
    const launch = (relics: RelicId[]): number => {
      const { w, f } = flatWorld('arena');
      const foe = newFighter(w, 1, newBuild('heaven'), f.x + 26, 160);
      foe.percent = 80;
      f.stats.crit = 0;
      f.build.relics = relics;
      w.fighters.push(foe);
      for (let i = 0; i < 70; i++) w.step([i < 2 ? B.Heavy : 0, 0]);
      return foe.x - f.x;
    };
    expect(launch(['ember'])).toBeGreaterThanOrEqual(launch([]) * 0.95);
  });

  it('launches farther as damage builds up', () => {
    const heavy = { base: 4.2, growth: 0.066 };
    expect(launchSpeed(heavy, 100, 1, 1)).toBeGreaterThan(launchSpeed(heavy, 0, 1, 1) * 2);
    expect(launchSpeed(heavy, 100, 1, 1.2)).toBeLessThan(launchSpeed(heavy, 100, 1, 1));
  });
});
