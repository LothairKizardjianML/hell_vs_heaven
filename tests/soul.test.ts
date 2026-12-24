import { describe, expect, it } from 'vitest';
import { STAGES } from '../src/content/stages';
import { newBuild } from '../src/sim/build';
import { ArenaMatch, COUNTDOWN } from '../src/sim/arena';
import { SOUL, spawnSoul, strikeSoul } from '../src/sim/soul';
import type { Fighter, Hit } from '../src/sim/entities';

const match = (): ArenaMatch =>
  new ArenaMatch(STAGES[0], [newBuild('hell'), newBuild('heaven')], 4);

const blow = (f: Fighter, dmg: number, source: Hit['source'] = 'melee'): Hit => ({
  dmg,
  angle: 40,
  base: 2,
  growth: 0,
  dir: 1,
  heavy: false,
  source,
  element: 'none',
  attacker: f,
});

function ready(m: ArenaMatch) {
  for (let i = 0; i < COUNTDOWN; i++) m.step([0, 0]);
  const s = spawnSoul(m.world);
  for (let i = 0; i < SOUL.arrive + 5; i++) m.step([0, 0]);
  return { s, box: { x: s.x - 5, y: s.y - 5, w: 10, h: 10 } };
}

describe('lost souls', () => {
  it('drift in during the fight, stay over the stage, and leave if nobody cares', () => {
    const m = match();
    let seen = 0;
    let gone = 0;
    for (let i = 0; i < COUNTDOWN + 60 * 100; i++) {
      m.step([0, 0]);
      for (const e of m.world.drain()) {
        if (e.type === 'soul') seen++;
        if (e.type === 'soulgone') gone++;
      }
      const s = m.world.soul;
      if (i < COUNTDOWN + 60 * 20) expect(s).toBeNull();
      if (s) expect(Math.abs(s.x - m.world.map.pxW / 2)).toBeLessThan(160);
    }
    expect(seen).toBe(2);
    expect(gone).toBeGreaterThanOrEqual(1);
  });

  it('go to whoever lands the last blow, not to whoever did the most', () => {
    const m = match();
    const { box } = ready(m);
    const [a, b] = m.world.fighters;
    b.cd = [300, 300];
    b.percent = 50;
    expect(strikeSoul(m.world, box, blow(a, SOUL.hp * 0.8))).toBe(true);
    expect(m.world.soul).not.toBeNull();
    strikeSoul(m.world, box, blow(b, SOUL.hp * 0.4));
    expect(m.world.soul).toBeNull();
    expect(a.surge).toBe(0);
    expect(b.surge).toBe(SOUL.surge);
    expect(b.cd).toEqual([0, 0]);
    expect(b.percent).toBe(50 - SOUL.heal);
  });

  it('bring skills back faster until the surge ends or a life is lost', () => {
    const m = match();
    for (let i = 0; i < COUNTDOWN; i++) m.step([0, 0]);
    const [a, b] = m.world.fighters;
    a.surge = SOUL.surge;
    a.cd = [300, 300];
    b.cd = [300, 300];
    for (let i = 0; i < 60; i++) m.step([0, 0]);
    expect(300 - a.cd[0]).toBe((300 - b.cd[0]) * SOUL.haste);
    a.x = -400;
    m.step([0, 0]);
    expect(a.surge).toBe(0);
  });

  it('cannot be hit while arriving, or by burns', () => {
    const m = match();
    for (let i = 0; i < COUNTDOWN; i++) m.step([0, 0]);
    const s = spawnSoul(m.world);
    const [a] = m.world.fighters;
    const around = { x: s.x - 20, y: s.y - 20, w: 40, h: 40 };
    expect(strikeSoul(m.world, around, blow(a, 99))).toBe(false);
    const { box } = ready(match());
    expect(strikeSoul(m.world, box, blow(a, 99, 'burn'))).toBe(false);
  });
});
