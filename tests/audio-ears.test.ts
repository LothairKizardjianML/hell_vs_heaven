import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayOptions } from '../src/audio/sfx';
import { STAGES } from '../src/content/stages';
import { ARSENAL, type WeaponClass } from '../src/content/weapons';
import type { Faction } from '../src/content/factions';
import { Rng } from '../src/core/rng';
import { ArenaMatch, COUNTDOWN } from '../src/sim/arena';
import { newBuild } from '../src/sim/build';
import { CpuBrain } from '../src/sim/cpu';
import { newEnemy } from '../src/sim/enemies';
import type { EnemyKind } from '../src/sim/entities';
import type { World } from '../src/sim/world';
import { flatWorld } from './helpers';

interface Heard {
  t: number;
  id: string;
  o: PlayOptions;
}
const heard: Heard[] = [];
const hums = new Set<string>();
let t = 0;

vi.mock('../src/audio/sfx', () => ({
  sound: (id: string, o: PlayOptions = {}) => heard.push({ t, id, o }),
  tendDrones: () => undefined,
  Drones: class {
    hold(_key: string, id: string): void {
      hums.add(id);
    }
    step(): void {}
    stop(): void {}
  },
}));
const { Ears } = await import('../src/audio/ears');
const { SOUNDS } = await import('../src/audio/sounds');

const FRAME = { x: 0, w: 640, h: 360 };
const CAM = { x: 0, y: 0, zoom: 1 };
const count = (test: (id: string) => boolean): number => heard.filter((h) => test(h.id)).length;
const ids = (): Set<string> => new Set(heard.map((h) => h.id));

beforeEach(() => {
  heard.length = 0;
  hums.clear();
  t = 0;
});

function listen(w: World, ears: InstanceType<typeof Ears>): void {
  t++;
  ears.step(w.drain(), CAM, FRAME);
}

/** Two computers fight for some seconds with these weapons. */
function duel(a: WeaponClass, b: WeaponClass, stage: number, sec: number): void {
  const builds = [newBuild('hell'), newBuild('heaven')] as [
    ReturnType<typeof newBuild>,
    ReturnType<typeof newBuild>,
  ];
  builds[0].weapon.cls = a;
  builds[1].weapon.cls = b;
  const m = new ArenaMatch(STAGES[stage], builds, 11);
  m.t = COUNTDOWN;
  const ears = new Ears(m.world, 'purgatory');
  const brains = [1, 2].map((s) => new CpuBrain('hard', new Rng(s)));
  for (let i = 0; i < sec * 60; i++) {
    m.step([
      brains[0].think(m.world, m.world.fighters[0]),
      brains[1].think(m.world, m.world.fighters[1]),
    ]);
    listen(m.world, ears);
  }
}

const checkAll = (): void => {
  for (const h of heard) {
    expect(h.id in SOUNDS, h.id).toBe(true);
    expect(Number.isFinite(h.o.vol ?? 1), h.id).toBe(true);
    expect(h.o.vol ?? 1, h.id).toBeLessThan(1.8);
    expect(Math.abs(h.o.pan ?? 0), h.id).toBeLessThanOrEqual(1);
    expect(h.o.rate ?? 1, h.id).toBeGreaterThan(0.4);
    expect(h.o.rate ?? 1, h.id).toBeLessThan(2.6);
  }
  for (const id of hums) expect(id in SOUNDS, id).toBe(true);
};

describe('a duel', () => {
  ARSENAL.hell.forEach((a, i) => {
    const b = ARSENAL.heaven[i];
    it(`is heard with ${a} against ${b}`, () => {
      duel(a, b, i % STAGES.length, 25);
      checkAll();
      for (const cls of [a, b])
        expect(
          count((id) => id.startsWith(`swing.${cls}`)),
          cls,
        ).toBeGreaterThan(2);
      expect(count((id) => id.startsWith('blow.'))).toBeGreaterThan(3);
      expect(count((id) => id.startsWith('step.'))).toBeGreaterThan(10);
      // Busy, but nobody plays a hundred sounds a second.
      expect(heard.length / 25).toBeLessThan(40);
      expect(heard.length / 25).toBeGreaterThan(3);
    });
  });
});

const KINDS: [EnemyKind, Faction][] = [
  ...(['grunt', 'hopper', 'flyer', 'caster', 'charger', 'brute'] as const).flatMap((k) =>
    (['hell', 'heaven'] as const).map((s): [EnemyKind, Faction] => [k, s]),
  ),
  ['digger', 'hell'],
];

describe('a monster', () => {
  for (const [kind, side] of KINDS)
    it(`${side} ${kind} warns before it strikes`, () => {
      const { w, f } = flatWorld('run');
      f.stats = { ...f.stats, maxHp: 1e6 };
      f.hp = 1e6;
      const e = newEnemy(w, kind, side, f.x + 40, f.y - (kind === 'flyer' ? 50 : 0), 1);
      e.state = 'roam';
      e.rest = 0;
      w.enemies.push(e);
      const ears = new Ears(w, 'hell');
      for (let i = 0; i < 900; i++) {
        w.step([0]);
        listen(w, ears);
      }
      checkAll();
      const warn = heard.find((h) => h.id === `${kind}.${side}.warn`);
      const strike = heard.find((h) => h.id === `${kind}.${side}.attack`);
      expect(warn, 'warning').toBeDefined();
      expect(strike, 'attack').toBeDefined();
      expect(strike!.t - warn!.t).toBeGreaterThan(8);
    });

  for (const side of ['hell', 'heaven'] as const)
    for (const variant of [0, 1, 2, 3, 4] as const)
      it(`${side} boss ${variant} speaks when it is met, and names each kind of attack`, () => {
        const { w, f } = flatWorld('run');
        f.stats = { ...f.stats, maxHp: 1e6 };
        f.hp = 1e6;
        const e = newEnemy(w, 'boss', side, f.x + 90, f.y, 1, false, variant);
        w.enemies.push(e);
        const ears = new Ears(w, 'hell');
        for (let i = 0; i < 2400; i++) {
          w.step([0]);
          listen(w, ears);
        }
        checkAll();
        const own = `boss.${side}.${variant}`;
        expect(count((id) => id === `${own}.wake`)).toBe(1);
        expect(
          new Set([...ids()].filter((id) => id.startsWith(`${own}.warn`))).size,
        ).toBeGreaterThan(1);
        expect(count((id) => id === `${own}.attack`)).toBeGreaterThan(1);
      });
});

describe('a champion', () => {
  it('has a heart that is only heard when little life is left', () => {
    const { w, f } = flatWorld('run');
    const ears = new Ears(w, 'hell');
    const beats = (hp: number): number => {
      heard.length = 0;
      f.hp = hp;
      for (let i = 0; i < 300; i++) {
        w.step([0]);
        listen(w, ears);
      }
      return count((id) => id === 'heart');
    };
    expect(beats(f.stats.maxHp)).toBe(0);
    const [low, lower] = [beats(f.stats.maxHp * 0.25), beats(f.stats.maxHp * 0.03)];
    expect(low).toBeGreaterThan(2);
    expect(lower).toBeGreaterThan(low);
  });

  it('is silent when nothing happens', () => {
    const { w } = flatWorld('run');
    const ears = new Ears(w, 'hell');
    for (let i = 0; i < 300; i++) {
      w.step([0]);
      listen(w, ears);
    }
    expect(heard).toEqual([]);
  });

  it('is heard on the side of the picture it stands on', () => {
    const { w, f } = flatWorld('run');
    const ears = new Ears(w, 'hell');
    const panAt = (x: number, frame = FRAME): number => {
      heard.length = 0;
      f.x = x;
      ears.step(
        [
          {
            type: 'dash',
            x,
            y: 100,
            n: 0,
            dir: 1,
            tag: 'hell',
            id: f.id,
            heavy: false,
            crit: false,
          },
        ],
        CAM,
        frame,
      );
      return heard.find((h) => h.id === 'dash.hell')!.o.pan!;
    };
    expect(panAt(40)).toBeLessThan(-0.4);
    expect(panAt(600)).toBeGreaterThan(0.4);
    // In split screen the left half never leaves the left.
    expect(panAt(300, { x: 0, w: 320, h: 360 })).toBeLessThan(0);
    expect(panAt(20, { x: 320, w: 320, h: 360 })).toBeGreaterThan(0);
  });
});
