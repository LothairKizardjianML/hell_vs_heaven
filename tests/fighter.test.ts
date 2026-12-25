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

describe('rising uppercut', () => {
  /** Height gained by an upward heavy in the air, with every jump already spent. */
  const climb = (faction: 'hell' | 'heaven', rose = false): number => {
    const { w, f } = flatWorld('arena', faction);
    Object.assign(f, { y: 120, grounded: false, coyote: 0, jumpsLeft: 0, rose });
    let top = f.y;
    for (let i = 0; i < 42; i++) {
      w.step([i < 2 ? B.Up | B.Heavy : 0]);
      top = Math.min(top, f.y);
    }
    return 120 - top;
  };

  it('lifts Hell about as high as a jump, and Heaven not at all', () => {
    expect(climb('hell')).toBeGreaterThan(45);
    expect(climb('hell')).toBeLessThan(90);
    expect(climb('heaven')).toBeLessThan(5);
  });

  it('works once, then again after landing', () => {
    expect(climb('hell', true)).toBeLessThan(5);
    const { w, f } = flatWorld('arena', 'hell');
    Object.assign(f, { y: 150, grounded: false, coyote: 0, rose: true });
    hold(w, 0, 30);
    expect(f.grounded).toBe(true);
    expect(f.rose).toBe(false);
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

  it("answers a hit with one stronger heavy when wearing Martyr's Horn", () => {
    const heavy = (grudge: number): [number, number] => {
      const { w, f } = flatWorld('arena');
      const foe = newFighter(w, 1, newBuild('heaven'), f.x + 26, 160);
      w.fighters.push(foe);
      f.stats.crit = 0;
      f.grudge = grudge;
      for (let i = 0; i < 50; i++) w.step([i < 2 ? B.Heavy : 0, 0]);
      return [foe.percent, f.grudge];
    };
    const [plain] = heavy(0);
    const [angry, left] = heavy(200);
    expect(plain).toBeGreaterThan(0);
    // Hellfang's fire burns the same either way.
    expect(angry / plain).toBeGreaterThan(1.45);
    expect(angry / plain).toBeLessThanOrEqual(1.5);
    expect(left).toBe(0);
  });

  it('limits how much health one hit can steal in phase 1', () => {
    const { w, f } = flatWorld('run');
    const e = newEnemy(w, 'brute', 'hell', f.x + 24, f.y, 30);
    e.state = 'recover';
    w.enemies.push(e);
    f.stats.dmg = 60;
    f.stats.leech = 0.2;
    f.hp = 10;
    for (let i = 0; i < 20; i++) w.step([i < 2 ? B.Attack : 0]);
    expect(e.hp).toBeLessThan(e.maxHp - 100);
    expect(f.hp).toBeGreaterThan(10);
    expect(f.hp).toBeLessThan(10 + f.stats.maxHp * 0.1);
  });

  it('prolongs Blood Pact with weapon hits at its last rank, up to a limit', () => {
    const left = (start: number, swing: boolean, rank = 3): number => {
      const { w, f } = flatWorld('arena');
      w.fighters.push(newFighter(w, 1, newBuild('heaven'), f.x + 26, 160));
      f.pact = start;
      f.pactRank = rank;
      for (let i = 0; i < 20; i++) w.step([swing && i < 2 ? B.Attack : 0, 0]);
      return f.pact;
    };
    expect(left(200, true)).toBeGreaterThan(left(200, false) + 20);
    expect(left(200, true, 1)).toBeLessThanOrEqual(left(200, false));
    expect(left(480, true)).toBeLessThanOrEqual(480);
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
      f.stats = { ...f.stats, relics };
      w.fighters.push(foe);
      for (let i = 0; i < 70; i++) w.step([i < 2 ? B.Heavy : 0, 0]);
      return foe.x - f.x;
    };
    expect(launch(['ember'])).toBeGreaterThanOrEqual(launch([]) * 0.95);
  });

  it('throws the Echo Blade wave from a heavy swing, far past the weapon itself', () => {
    const far = (relics: RelicId[]): number => {
      const { w, f } = flatWorld('arena');
      const foe = newFighter(w, 1, newBuild('heaven'), f.x + 110, 160);
      f.build.relics = relics;
      f.stats = { ...f.stats, relics };
      w.fighters.push(foe);
      for (let i = 0; i < 50; i++) w.step([i < 2 ? B.Heavy | B.Right : 0, 0]);
      return foe.percent;
    };
    expect(far([])).toBe(0);
    expect(far(['echo'])).toBeGreaterThan(3);
  });

  it('launches farther as damage builds up', () => {
    const heavy = { base: 4.2, growth: 0.066 };
    expect(launchSpeed(heavy, 100, 1, 1)).toBeGreaterThan(launchSpeed(heavy, 0, 1, 1) * 2);
    expect(launchSpeed(heavy, 100, 1, 1.2)).toBeLessThan(launchSpeed(heavy, 100, 1, 1));
  });
});
