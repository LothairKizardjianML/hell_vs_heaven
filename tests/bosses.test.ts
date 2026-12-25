import { describe, expect, it } from 'vitest';
import { BOSSES, LORDS, bossAfter, bossOf, drawLords } from '../src/content/bosses';
import { LORE, warning } from '../src/sim/bosses';
import { rayMeets } from '../src/sim/bosses/kit';
import { newBuild } from '../src/sim/build';
import { newEnemy } from '../src/sim/enemies';
import type { Enemy, Fighter } from '../src/sim/entities';
import { newFighter } from '../src/sim/fighter';
import { TILE, TileMap, T } from '../src/sim/tilemap';
import { World } from '../src/sim/world';
import type { Faction } from '../src/content/factions';
import { B } from '../src/core/buttons';
import { Rng } from '../src/core/rng';

const SIDES = ['hell', 'heaven'] as const;
const ALL = SIDES.flatMap((side) => BOSSES[side].map((spec, variant) => ({ side, variant, spec })));

/** The boss room: one screen, a floor, a roof and three platforms. */
function hall(side: Faction, variant: number, seed = 1): { w: World; f: Fighter; e: Enemy } {
  const map = new TileMap(40, 23, true);
  for (let x = 0; x < 40; x++)
    for (let y = 0; y < 23; y++) if (y < 3 || y >= 16) map.set(x, y, T.Solid);
  for (const [from, to, y] of [
    [6, 11, 13],
    [28, 33, 13],
    [16, 23, 10],
  ])
    for (let x = from; x <= to; x++) map.set(x, y, T.Platform);
  const w = new World('run', map, new Rng(seed));
  const f = newFighter(w, 0, newBuild(side === 'hell' ? 'heaven' : 'hell'), 300, 256);
  f.stats.maxHp = f.hp = 1e6;
  const e = newEnemy(w, 'boss', side, 28 * TILE, 256, 5, false, variant);
  w.fighters.push(f);
  w.enemies.push(e);
  return { w, f, e };
}

/** Starts a move as the boss would by itself. */
function begin(w: World, e: Enemy, f: Fighter, id: string): void {
  e.state = 'roam';
  e.rest = 0;
  const lore = LORE[bossOf(e).id];
  const { moves } = lore;
  const only = { [id]: { ...moves[id], when: undefined } };
  (lore as { moves: typeof moves }).moves = only;
  e.pattern = '';
  for (let i = 0; i < 40 && e.state === 'roam'; i++) w.step([0]);
  (lore as { moves: typeof moves }).moves = moves;
  expect(e.pattern).toBe(id);
  expect(f.state).not.toBe('dead');
}

type Path = (i: number, f: Fighter, e: Enemy) => number;
const toward: Path = (_i, f, e) => (e.x > f.x ? B.Right : B.Left);
const from: Path = (_i, f, e) => (e.x > f.x ? B.Left : B.Right);
/** Simple ways to move, the first of which is not to. A player mixes them, and sees what comes. */
const PATHS: Path[] = [
  () => 0,
  toward,
  from,
  (i, f, e) => from(i, f, e) | (i % 40 < 14 ? B.Jump : 0),
  (i, f, e) => toward(i, f, e) | (i % 40 < 14 ? B.Jump : 0),
  (i) => (i % 34 < 12 ? B.Jump : 0),
  (i, f, e) => toward(i, f, e) | (i % 30 < 3 ? B.Dash : 0),
  (i, f, e) => from(i, f, e) | (i % 30 < 3 ? B.Dash : 0),
  () => B.Block,
];

describe('the lords', () => {
  it('are ten, five a side, and no two share a move', () => {
    expect(BOSSES.hell).toHaveLength(LORDS);
    expect(BOSSES.heaven).toHaveLength(LORDS);
    const moves = Object.values(LORE).flatMap((b) => Object.keys(b.moves));
    expect(new Set(moves).size).toBe(moves.length);
    for (const { spec } of ALL) expect(Object.keys(LORE[spec.id].moves).length).toBeGreaterThan(3);
  });

  it('never strike without a fair warning, not even angry', () => {
    for (const b of Object.values(LORE))
      for (const m of Object.values(b.moves)) {
        expect(m.wind).toBeGreaterThanOrEqual(20);
        expect(warning(m.wind, true)).toBeGreaterThanOrEqual(20);
      }
  });

  it('come in an order of their own in each match, all five before the other side', () => {
    const rng = new Rng(4);
    const firsts = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const order = drawLords((of) => rng.shuffle(of));
      expect([...order].sort()).toEqual([0, 1, 2, 3, 4]);
      firsts.add(order[0]);
      const met = Array.from({ length: 10 }, (_, n) => bossAfter('hell', n, order));
      expect(met.slice(0, 5).every(([side]) => side === 'hell')).toBe(true);
      expect(new Set(met.map(String)).size).toBe(10);
    }
    expect([...firsts].sort()).toEqual([0, 1, 2, 3]);
  });

  for (const { side, variant, spec } of ALL)
    it(`${spec.name} uses every move, never gets stuck and never leaves the room`, () => {
      const used = new Set<string>();
      for (const seed of [1, 2]) {
        const { w, f, e } = hall(side, variant, seed);
        let same = 0;
        let last = '';
        const rng = new Rng(seed);
        let input = 0;
        for (let i = 0; i < 60 * 75; i++) {
          if (i === 60 * 30) e.hp = e.maxHp * 0.45;
          if (i % 25 === 0) input = rng.pick([0, 1, 2, 1 | 16, 2 | 16]);
          w.step([input]);
          w.drain();
          f.hp = 1e6;
          e.hp = Math.max(e.hp, e.maxHp * 0.3);
          if (e.state === 'strike') used.add(e.pattern);
          const now = `${e.state} ${e.pattern}`;
          same = now === last ? same + 1 : 0;
          last = now;
          expect(same, now).toBeLessThan(290);
          expect(Number.isFinite(e.x + e.y + e.vx + e.vy + e.hp), now).toBe(true);
          expect(e.x, now).toBeGreaterThan(0);
          expect(e.x, now).toBeLessThan(640);
          expect(e.y, now).toBeGreaterThan(20);
          expect(e.y, now).toBeLessThan(300);
        }
        expect(w.shots.length).toBeLessThan(90);
      }
      const all = Object.keys(LORE[spec.id].moves).filter((m) => m !== 'answer');
      expect([...used].filter((m) => m !== 'answer').sort()).toEqual(all.sort());
    });

  /** Moves that hurt nobody by themselves. */
  const HARMLESS = ['call', 'perch', 'riposte', 'answer', 'graze'];

  for (const { side, variant, spec } of ALL)
    it(`${spec.name} hurts whoever stands still, and can be dodged`, () => {
      for (const id of Object.keys(LORE[spec.id].moves)) {
        if (HARMLESS.includes(id)) continue;
        let struck = 0;
        let spared = 0;
        for (const dir of [1, -1])
          for (const gap of [50, 130, 230])
            for (const path of PATHS) {
              const { w, f, e } = hall(side, variant, 1 + gap);
              e.phase = 2;
              e.hp = e.maxHp * 0.4;
              e.x = 320;
              f.x = 320 + dir * gap;
              // It looks at whoever it means to burn.
              f.facing = dir > 0 ? -1 : 1;
              begin(w, e, f, id);
              const from = f.hp;
              for (let i = 0; i < 330 && f.hp === from; i++) {
                e.rest = 99;
                w.step([path(i, f, e)]);
              }
              if (path === PATHS[0]) struck += f.hp < from ? 1 : 0;
              else spared += f.hp === from ? 1 : 0;
            }
        expect(struck, `${id} hits`).toBeGreaterThan(0);
        expect(spared, `${id} can be dodged`).toBeGreaterThan(0);
      }
    });
});

describe('a ray', () => {
  it('meets only what lies ahead of it, within its reach and width', () => {
    const at = (x: number, y: number) => ({ x: x - 7, y: y - 13, w: 14, h: 26 });
    expect(rayMeets(0, 0, 0, 200, 6, at(100, 0))).toBe(true);
    expect(rayMeets(0, 0, 0, 200, 6, at(100, 18))).toBe(true);
    expect(rayMeets(0, 0, 0, 200, 6, at(100, 24))).toBe(false);
    expect(rayMeets(0, 0, 0, 200, 6, at(-40, 0))).toBe(false);
    expect(rayMeets(0, 0, 0, 200, 6, at(230, 0))).toBe(false);
    expect(rayMeets(0, 0, Math.PI / 4, 200, 6, at(80, 80))).toBe(true);
    expect(rayMeets(0, 0, Math.PI / 4, 200, 6, at(80, 20))).toBe(false);
  });
});
