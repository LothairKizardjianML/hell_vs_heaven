import { describe, expect, it } from 'vitest';
import { B } from '../src/core/buttons';
import { newBuild } from '../src/sim/build';
import { newEnemy } from '../src/sim/enemies';
import { dropGear } from '../src/sim/gear';
import { BAG_SLOTS, itemsOf, rarityOf, type Item } from '../src/sim/items';
import { RunSession } from '../src/sim/run';
import type { Gear } from '../src/sim/entities';
import { flatWorld } from './helpers';

const wing: Item = { kind: 'relic', id: 'wing' };
const maul = (rarity = 1): Item => ({
  kind: 'weapon',
  weapon: { cls: 'maul', rarity, affixes: [] },
});

/** A hunt that has only just begun, without foes. */
function hunt(seed = 5): RunSession {
  const s = new RunSession('hell', seed, 0, newBuild('hell'));
  s.world.enemies = [];
  s.world.gear = [];
  return s;
}

const wait = (s: RunSession, n: number, input = 0): void => {
  for (let i = 0; i < n; i++) s.update(input);
};

/** Drops something, lets it settle, and steps onto it. */
function find(s: RunSession, item: Item): Gear {
  const g = dropGear(s.world, item, s.fighter.x + 60, s.fighter.y - 10);
  wait(s, 70);
  s.fighter.x = g.body.x;
  wait(s, 2);
  return g;
}

describe('what foes carry', () => {
  it('falls out when they are slain, and lands on the ground', () => {
    const { w, f } = flatWorld('run');
    const e = newEnemy(w, 'grunt', 'heaven', f.x + 60, 160, 1);
    e.carries.push(maul(3));
    e.state = 'roam';
    e.hp = 1;
    w.enemies.push(e);
    w.things = [];
    for (let i = 0; i < 200 && !e.dead; i++) {
      f.x = e.x - 20;
      f.facing = 1;
      w.step([i % 30 < 2 ? B.Attack : 0]);
    }
    expect(w.gear.map((g) => g.item)).toEqual([maul(3)]);
    const seen = w.drain();
    expect(seen.find((o) => o.type === 'gear')?.n).toBe(3);
    for (let i = 0; i < 160; i++) w.step([0]);
    expect(w.gear[0].body.grounded).toBe(true);
    expect(w.drain().some((o) => o.type === 'gearland')).toBe(true);
  });

  it('is a weapon behind one door, a relic behind another, and both on a boss', () => {
    for (const [type, kinds] of [
      ['arms', ['weapon']],
      ['relic', ['relic']],
      ['boss', ['relic', 'weapon']],
    ] as const)
      for (let seed = 1; seed <= 6; seed++) {
        const s = new RunSession('heaven', seed, 0, newBuild('heaven'));
        s['enter'](type);
        const [first] = s.world.enemies.filter((e) => e.carries.length);
        expect(first.elite || first.kind === 'boss').toBe(true);
        expect(first.carries.map((i) => i.kind).sort()).toEqual(kinds);
        if (type !== 'boss') expect(rarityOf(first.carries[0])).toBeGreaterThanOrEqual(1);
      }
  });

  it('is never handed over by a chest', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const s = new RunSession('hell', seed, 0, newBuild('hell'));
      for (const type of ['spell', 'altar', 'arms', 'relic', 'horde', 'boss'] as const) {
        s['enter'](type);
        for (const pool of s.chest?.pools ?? []) expect(['spell', 'altar']).toContain(pool);
      }
    }
  });
});

describe('what lies on the ground', () => {
  it('is put on by walking over a relic, and by asking for a weapon', () => {
    const s = hunt();
    const { world, build } = s;
    find(s, wing);
    expect(build.relics).toEqual(['wing']);
    expect(world.gear).toHaveLength(0);
    expect(s.news?.title).toBe('Torn Wing');

    find(s, maul());
    expect(build.weapon.cls).not.toBe('maul');
    wait(s, 2, B.Up);
    expect(itemsOf(build).some((i) => i.kind === 'weapon' && i.weapon.cls === 'maul')).toBe(true);
    expect(world.gear).toHaveLength(0);
  });

  it('stays there if there is no room, and does not hide what lies beside it', () => {
    const s = hunt();
    const { fighter: f, world, build } = s;
    build.relics = ['heart', 'spurs', 'die'];
    build.bag = Array.from({ length: BAG_SLOTS }, () => maul(0));
    const relic = find(s, wing);
    expect(relic.full).toBe(true);
    expect(world.gear).toHaveLength(1);
    build.bag = [];
    relic.full = true;
    const other = dropGear(world, maul(), f.x, f.y - 10);
    for (const g of [relic, other]) Object.assign(g, { age: 99 });
    Object.assign(other.body, { x: relic.body.x, y: relic.body.y });
    f.x = relic.body.x;
    expect(s.reach).toBe(other);
  });

  it('comes along through the door instead of being lost', () => {
    const s = hunt();
    dropGear(s.world, wing, s.fighter.x + 200, s.fighter.y - 10);
    s.finish();
    expect(s.build.relics).toEqual(['wing']);
  });

  it('leaps out of a pit', () => {
    const { w, f } = flatWorld('run');
    const g = dropGear(w, wing, f.x + 40, 150);
    g.body.y = w.map.pxH + 60;
    w.step([0]);
    expect(g.body.y).toBeLessThan(w.map.pxH);
  });
});
