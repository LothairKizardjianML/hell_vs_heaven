import { describe, expect, it } from 'vitest';
import { B } from '../src/core/buttons';
import type { Mode } from '../src/sim/world';
import { newBuild } from '../src/sim/build';
import { newFighter } from '../src/sim/fighter';
import { DIVE } from '../src/sim/spells/heaven';
import { flatWorld, hold } from './helpers';

/** A hero of Heaven who has just taken off with Ascension, and a foe `dx` away. */
function risen(mode: Mode = 'arena', dx = 0) {
  const { w, f } = flatWorld(mode, 'heaven');
  f.build.skills = [{ id: 'ascend', rank: 1 }, null, null];
  const foe = newFighter(w, 1, newBuild('hell'), f.x + dx, f.y);
  foe.grounded = true;
  w.fighters.push(foe);
  for (const x of [f, foe]) x.stats = { ...x.stats, crit: 0 };
  hold(w, B.Skill1, 1);
  hold(w, 0, 27);
  return { w, f, foe };
}

describe('the dive after Ascension', () => {
  it('comes down on a second press, although the skill is not ready', () => {
    const { w, f } = risen('arena', 150);
    expect(f.grounded).toBe(false);
    expect(f.cd[0]).toBeGreaterThan(0);
    hold(w, B.Skill1, 1);
    expect(f.dive).toBe(1);
    let frames = 0;
    while (!f.grounded && frames++ < 60) w.step([0, 0]);
    expect(frames).toBeLessThan(20);
    expect(f.state).toBe('lag');
    expect(f.lag).toBe(DIVE.lag.arena);
    expect(w.zones.some((z) => z.kind === 'holyblast')).toBe(true);
    expect(f.dive).toBe(0);
  });

  it('bursts only where a dive lands', () => {
    const { w, f } = risen('arena', 150);
    while (!f.grounded) w.step([0, 0]);
    expect(w.zones).toHaveLength(0);
  });

  it('drags along a foe who was thrown up, and hurts whoever stands below', () => {
    const { w, f, foe } = risen();
    const before = foe.percent;
    expect(foe.y).toBeLessThan(150);
    foe.x = f.x;
    foe.y = f.y + 4;
    hold(w, B.Skill1, 2);
    expect(foe.vy).toBeGreaterThan(3);
    expect(foe.percent).toBeGreaterThan(before);

    const other = risen('arena', 40);
    hold(other.w, B.Skill1, 1);
    hold(other.w, 0, 20);
    expect(other.foe.percent).toBeGreaterThan(0);
  });

  it('is refused where there is no ground to land on', () => {
    const { w, f } = risen('arena', 150);
    f.x = -60;
    hold(w, B.Skill1, 1);
    expect(f.dive).toBe(0);
    expect(f.fastFall).toBe(false);
  });

  it('ends with whatever breaks the fall', () => {
    const { w, f } = risen('arena', 150);
    hold(w, B.Skill1, 1);
    hold(w, B.Jump, 1);
    hold(w, 0, 2);
    expect(f.dive).toBe(0);
    while (!f.grounded) w.step([0, 0]);
    expect(w.zones).toHaveLength(0);
  });
});
