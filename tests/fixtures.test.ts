import { describe, expect, it } from 'vitest';
import { STAGES, STAGE_FLOOR } from '../src/content/stages';
import { B } from '../src/core/buttons';
import { Rng } from '../src/core/rng';
import { ArenaMatch, COUNTDOWN } from '../src/sim/arena';
import { BELL, bellBox, strikeBell } from '../src/sim/bell';
import { newBuild } from '../src/sim/build';
import { CpuBrain } from '../src/sim/cpu';
import type { Fighter, Hit } from '../src/sim/entities';
import { SCALES, standsOn } from '../src/sim/scales';
import { TILE } from '../src/sim/tilemap';

const FLOOR = STAGE_FLOOR * TILE;

function on(id: string): ArenaMatch {
  const m = new ArenaMatch(
    STAGES.find((s) => s.id === id)!,
    [newBuild('hell'), newBuild('heaven')],
    4,
  );
  for (let i = 0; i < COUNTDOWN; i++) m.step([0, 0]);
  m.soulIn = Infinity;
  m.world.drain();
  return m;
}
const wait = (m: ArenaMatch, n: number, input = 0): void => {
  for (let i = 0; i < n; i++) m.step([input, 0]);
};
const put = (f: Fighter, x: number, y: number): void => {
  Object.assign(f, { x, y, vx: 0, vy: 0, grounded: false, state: 'free' });
};

describe('the scales', () => {
  const set = () => {
    const m = on('scales');
    const { pans } = m.world.scales!;
    const [me, foe] = m.world.fighters;
    const over = (i: 0 | 1) => pans[i].x + pans[i].w / 2;
    return { m, pans, me, foe, over, scales: m.world.scales! };
  };

  it('sink under whoever stands on a pan, raise the other, and level out again', () => {
    const { m, pans, me, over, scales } = set();
    put(me, over(0), pans[0].y - 20);
    wait(m, 200);
    expect(standsOn(me, pans[0])).toBe(true);
    expect(me.y).toBe(pans[0].y);
    expect(pans[0].y - scales.rest).toBeCloseTo(SCALES.pull);
    expect(scales.rest - pans[1].y).toBeCloseTo(SCALES.pull);
    put(me, 352, FLOOR);
    wait(m, 300);
    expect(scales.tilt).toBe(0);
  });

  it('weigh wounds, and never sink below the ground', () => {
    const { m, pans, me, foe, over, scales } = set();
    foe.percent = 90;
    put(me, over(0), pans[0].y - 5);
    put(foe, over(1), pans[1].y - 5);
    wait(m, 200);
    expect(pans[1].y).toBeGreaterThan(pans[0].y + 40);
    put(me, 352, FLOOR);
    foe.percent = 999;
    wait(m, 300);
    expect(pans[1].y).toBe(scales.rest + SCALES.swing);
    expect(pans[1].y).toBeLessThanOrEqual(FLOOR);
  });

  it('carry a fighter from a sunken pan onto the ground without a stumble', () => {
    const { m, pans, me, over } = set();
    me.percent = 150;
    put(me, over(0), pans[0].y - 5);
    wait(m, 250);
    expect(pans[0].y).toBe(FLOOR);
    let lowest = 0;
    for (let i = 0; i < 60; i++) {
      m.step([B.Right, 0]);
      lowest = Math.max(lowest, me.y);
    }
    expect(me.x).toBeGreaterThan(pans[0].x + pans[0].w + 20);
    expect(lowest).toBeLessThanOrEqual(FLOOR);
  });

  it('catch a fighter who falls while the pan comes up', () => {
    const { m, pans, me, foe, over } = set();
    put(foe, over(1), pans[1].y - 2);
    foe.percent = 100;
    wait(m, 20);
    for (let k = 0; k < 12; k++) {
      put(me, over(0), pans[0].y - 1 - k);
      me.vy = 1;
      wait(m, 14);
      expect(standsOn(me, pans[0])).toBe(true);
    }
  });

  it('let a fighter drop through and jump up from below', () => {
    const { m, pans, me, over } = set();
    put(me, over(0), pans[0].y - 5);
    wait(m, 30);
    wait(m, 14, B.Down);
    expect(me.y).toBeGreaterThan(pans[0].y + 4);
    put(me, over(0), pans[0].y + 20);
    me.vy = -7;
    wait(m, 40);
    expect(standsOn(me, pans[0])).toBe(true);
  });
});

describe('the bell', () => {
  const blow = (f: Fighter, source: Hit['source'] = 'melee'): Hit => ({
    dmg: 5,
    angle: 40,
    base: 2,
    growth: 0,
    dir: 1,
    heavy: false,
    source,
    element: 'none',
    attacker: f,
  });
  const set = () => {
    const m = on('belfry');
    const [me, foe] = m.world.fighters;
    return { m, me, foe, bell: m.world.bell! };
  };

  it('throws back the foe of whoever struck it, after a warning, and then rests', () => {
    const { m, me, foe, bell } = set();
    put(me, bell.x - 20, FLOOR);
    put(foe, bell.x + 60, FLOOR);
    wait(m, 2);
    expect(strikeBell(m.world, bellBox(bell), blow(me))).toBe(true);
    expect(strikeBell(m.world, bellBox(bell), blow(foe))).toBe(false);
    wait(m, BELL.delay - 1);
    expect(foe.percent).toBe(0);
    wait(m, 1);
    expect(foe.percent).toBeGreaterThan(0);
    expect(foe.state).toBe('stun');
    expect(foe.vx).toBeGreaterThan(0);
    expect(me.percent).toBe(0);
    wait(m, BELL.rest);
    expect(strikeBell(m.world, bellBox(bell), blow(foe))).toBe(true);
  });

  it('is heard as far as its ring is drawn, and no farther', () => {
    for (const [extra, heard] of [
      [-3, true],
      [3, false],
    ] as const) {
      const { m, me, foe, bell } = set();
      const dy = FLOOR - foe.h - bell.y;
      put(foe, bell.x + Math.sqrt(BELL.reach ** 2 - dy ** 2) + foe.w / 2 + extra, FLOOR);
      wait(m, 2);
      strikeBell(m.world, bellBox(bell), blow(me));
      wait(m, BELL.delay);
      expect(foe.percent > 0).toBe(heard);
    }
  });

  it('only answers to real blows', () => {
    const { m, me, bell } = set();
    expect(strikeBell(m.world, bellBox(bell), blow(me, 'burn'))).toBe(false);
    expect(strikeBell(m.world, { x: 0, y: 0, w: 9, h: 9 }, blow(me))).toBe(false);
  });
});

describe('the computer', () => {
  const watch = (id: string) => {
    let [alone, lost, tolls, rides] = [0, 0, 0, 0];
    for (let seed = 1; seed <= 8; seed++) {
      const m = new ArenaMatch(
        STAGES.find((s) => s.id === id)!,
        [newBuild('hell'), newBuild('heaven')],
        seed,
      );
      const { world } = m;
      const cpu = [1, 2].map((n) => new CpuBrain('normal', new Rng(seed * 7 + n)));
      while (m.winner === null && m.t < 60 * 60 * 5) {
        const hit = world.fighters.map((f) => f.lastHitBy);
        m.step(world.fighters.map((f, i) => cpu[i].think(world, f)));
        if (world.scales?.pans.some((p) => world.fighters.some((f) => standsOn(f, p)))) rides++;
        for (const e of world.drain()) {
          if (e.type === 'toll') tolls++;
          if (e.type !== 'ko') continue;
          lost++;
          if (hit[world.fighters.findIndex((f) => f.id === e.id)] === 0) alone++;
        }
      }
      expect(m.winner).not.toBeNull();
    }
    return { alone: alone / lost, tolls, rides };
  };

  it('rides the pans without falling to its death', () => {
    const { alone, rides } = watch('scales');
    expect(rides).toBeGreaterThan(100);
    expect(alone).toBeLessThan(0.1);
  });

  it('rings the bell', () => {
    const { alone, tolls } = watch('belfry');
    expect(tolls).toBeGreaterThan(8);
    expect(alone).toBeLessThan(0.1);
  });

  it('goes after a foe who hides on a pan', () => {
    const m = on('scales');
    const { pans } = m.world.scales!;
    const [me, foe] = m.world.fighters;
    const cpu = new CpuBrain('normal', new Rng(3));
    put(foe, 352, FLOOR);
    put(me, pans[0].x + 40, pans[0].y - 1);
    let hurt = 0;
    for (let i = 0; i < 60 * 10 && !hurt; i++) {
      m.step([0, cpu.think(m.world, foe)]);
      hurt = me.percent;
    }
    expect(hurt).toBeGreaterThan(0);
  });
});
