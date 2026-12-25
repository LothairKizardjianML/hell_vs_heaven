import { describe, expect, it } from 'vitest';
import { B } from '../src/core/buttons';
import { Rng } from '../src/core/rng';
import { computeStats, newBuild } from '../src/sim/build';
import { newEnemy } from '../src/sim/enemies';
import { newFighter } from '../src/sim/fighter';
import { RivalRun } from '../src/sim/run';
import { TileMap } from '../src/sim/tilemap';
import { World } from '../src/sim/world';

/** Damage of one quick blow, thrown at a given speed with some ranks of the legs. */
function blow(ranks: number, speed: number): number {
  const rows = [...Array<string>(10).fill('.'.repeat(40)), '#'.repeat(40), '#'.repeat(40)];
  const w = new World('run', TileMap.parse(rows, true), new Rng(7));
  const b = newBuild('hell');
  if (ranks) b.passives.swift = ranks;
  const f = newFighter(w, 0, b, 200, 160);
  f.grounded = true;
  f.stats = { ...f.stats, crit: 0 };
  w.fighters.push(f);
  const foe = newEnemy(w, 'brute', 'heaven', 222, 160, 1);
  foe.state = 'recover';
  w.enemies.push(foe);
  f.vx = speed;
  const before = foe.hp;
  for (let i = 0; i < 14 && foe.hp === before; i++) w.step([i < 2 ? B.Attack : 0]);
  return before - foe.hp;
}

describe('swift legs', () => {
  it('make a blow struck at a run hit harder, and only that one', () => {
    const plain = blow(0, 0);
    expect(plain).toBeGreaterThan(0);
    expect(blow(0, 2.4)).toBeCloseTo(plain, 5);
    expect(blow(3, 0)).toBeCloseTo(plain, 5);
    expect(blow(3, 2.4) / plain).toBeCloseTo(1.24, 2);
  });
});

describe('fortune', () => {
  it('pays the same share to a person and to the computer', () => {
    const b = newBuild('heaven');
    b.passives.fortune = 2;
    expect(computeStats(b).greed).toBeCloseTo(1.4, 5);
    const level = (rank: number): number => {
      const r = new RivalRun('heaven', 4, 'normal');
      // Held at the same rank all along, whatever it picks.
      for (let k = 1; k <= 60; k++) {
        r.build.passives.fortune = rank;
        r.update(k / 60);
      }
      return r.build.level;
    };
    expect(level(3)).toBeGreaterThan(level(0));
  });
});
