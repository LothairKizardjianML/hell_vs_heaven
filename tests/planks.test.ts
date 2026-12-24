import { describe, expect, it } from 'vitest';
import { STAGES, STAGE_FLOOR } from '../src/content/stages';
import { ArenaMatch, COUNTDOWN } from '../src/sim/arena';
import { newBuild } from '../src/sim/build';
import { CpuBrain } from '../src/sim/cpu';
import { PLANK, pitOf } from '../src/sim/planks';
import { TILE } from '../src/sim/tilemap';
import { Rng } from '../src/core/rng';

const FLOOR = STAGE_FLOOR * TILE;
const stage = STAGES.find((s) => s.id === 'causeway')!;

function bridge(): ArenaMatch {
  const m = new ArenaMatch(stage, [newBuild('hell'), newBuild('heaven')], 4);
  for (let i = 0; i < COUNTDOWN; i++) m.step([0, 0]);
  return m;
}

describe('planks', () => {
  it('hold until stepped on, then fall and come back', () => {
    const m = bridge();
    const [f] = m.world.fighters;
    const p = m.world.planks[1];
    expect(m.world.planks.every((o) => o.state === 'whole')).toBe(true);
    f.x = (p.tx + p.n / 2) * TILE;
    m.step([0, 0]);
    expect(p.state).toBe('cracking');
    expect(f.grounded).toBe(true);
    for (let i = 0; i <= PLANK.hold; i++) m.step([0, 0]);
    expect(p.state).toBe('gone');
    for (let i = 0; i < 20; i++) m.step([0, 0]);
    expect(f.y).toBeGreaterThan(FLOOR + 10);
    f.x = 150;
    f.y = FLOOR;
    for (let i = 0; i < PLANK.gone; i++) m.step([0, 0]);
    expect(p.state).toBe('whole');
  });

  it('leave an edge to hang from once they are gone, but not before', () => {
    const m = bridge();
    const [f] = m.world.fighters;
    const pit = pitOf(m.world.planks)!;
    const hang = (): string => {
      Object.assign(f, { state: 'free', x: pit.left + 9, y: FLOOR + 20, vx: 0, vy: 1 });
      f.grounded = false;
      m.step([0, 0]);
      return f.state;
    };
    expect(hang()).not.toBe('ledge');
    m.world.planks.forEach((p) => {
      p.state = 'cracking';
      p.t = PLANK.hold;
    });
    f.x = 150;
    m.step([0, 0]);
    expect(hang()).toBe('ledge');
  });

  it('rarely cost a computer player a life nobody took', () => {
    let alone = 0;
    let lost = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const m = new ArenaMatch(stage, [newBuild('hell'), newBuild('heaven')], seed);
      const cpu = [1, 2].map((n) => new CpuBrain('normal', new Rng(seed * 7 + n)));
      while (m.winner === null && m.t < 60 * 60 * 5) {
        const hit = m.world.fighters.map((f) => f.lastHitBy);
        m.step(m.world.fighters.map((f, i) => cpu[i].think(m.world, f)));
        for (const e of m.world.drain()) {
          if (e.type !== 'ko') continue;
          lost++;
          if (hit[m.world.fighters.findIndex((f) => f.id === e.id)] === 0) alone++;
        }
      }
    }
    expect(lost).toBeGreaterThan(20);
    expect(alone / lost).toBeLessThan(0.1);
  });
});
