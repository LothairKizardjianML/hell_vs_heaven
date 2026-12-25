import { describe, expect, it } from 'vitest';
import type { RelicId } from '../src/content/upgrades';
import { B } from '../src/core/buttons';
import { Rng } from '../src/core/rng';
import { computeStats, newBuild } from '../src/sim/build';
import { newEnemy } from '../src/sim/enemies';
import { newFighter } from '../src/sim/fighter';
import { RivalRun } from '../src/sim/run';
import { TileMap } from '../src/sim/tilemap';
import { World } from '../src/sim/world';

/** Damage of one quick blow, thrown at a given speed with these relics. */
function blow(relics: RelicId[], speed: number, smoke = 0): number {
  const rows = [...Array<string>(10).fill('.'.repeat(40)), '#'.repeat(40), '#'.repeat(40)];
  const w = new World('run', TileMap.parse(rows, true), new Rng(7));
  const f = newFighter(w, 0, { ...newBuild('hell'), relics }, 200, 160);
  f.grounded = true;
  f.stats = { ...f.stats, crit: 0 };
  f.smoke = smoke;
  w.fighters.push(f);
  const foe = newEnemy(w, 'brute', 'heaven', 222, 160, 1);
  foe.state = 'recover';
  w.enemies.push(foe);
  f.vx = speed;
  const before = foe.hp;
  for (let i = 0; i < 14 && foe.hp === before; i++) w.step([i < 2 ? B.Attack : 0]);
  return before - foe.hp;
}

describe('stats', () => {
  it('come from what is worn, and from nothing else', () => {
    const b = newBuild('hell');
    const bare = computeStats(b);
    b.level = 20;
    b.skills = [
      { id: 'howler', rank: 2 },
      { id: 'keg', rank: 3 },
      { id: 'spite', rank: 1 },
    ];
    expect(computeStats(b)).toEqual(bare);
    b.relics = ['heart'];
    expect(computeStats(b).maxHp).toBeGreaterThan(bare.maxHp);
    b.weapon = { ...b.weapon, affixes: ['swift', 'winged', 'learned'] };
    const worn = computeStats(b);
    expect(worn.speed).toBeGreaterThan(bare.speed);
    expect(worn.airJumps).toBe(bare.airJumps + 1);
    expect(worn.cooldown).toBeLessThan(bare.cooldown);
  });
});

describe('relics', () => {
  it('Spurs make a blow struck at a run hit harder, and only that one', () => {
    const plain = blow([], 0);
    expect(plain).toBeGreaterThan(0);
    expect(blow([], 2.4)).toBeCloseTo(plain, 5);
    expect(blow(['spurs'], 0)).toBeCloseTo(plain, 5);
    expect(blow(['spurs'], 2.4) / plain).toBeCloseTo(1.25, 2);
  });

  it('the Smoke Vial sharpens the first blow after a dash', () => {
    expect(blow(['smoke'], 0, 30) / blow(['smoke'], 0)).toBeCloseTo(1.4, 2);
  });

  it("the Miser's Purse pays the same share to a person and to the computer", () => {
    expect(computeStats({ ...newBuild('heaven'), relics: ['purse'] }).greed).toBeCloseTo(1.4, 5);
    const level = (relics: RelicId[]): number => {
      const r = new RivalRun('heaven', 4, 'normal');
      // Wears the same all along, whatever it finds.
      for (let k = 1; k <= 60; k++) {
        r.build.relics = [...relics];
        r.update(k / 60);
      }
      return r.build.level;
    };
    expect(level(['purse'])).toBeGreaterThan(level([]));
  });
});
