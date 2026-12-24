import { describe, expect, it } from 'vitest';
import { flatWorld } from './helpers';
import { OATHS, PASSIVE_IDS, oathOf, type OathId } from '../src/content/upgrades';
import { describeChoice, newBuild, oathsOf, swears, type Choice } from '../src/sim/build';
import { applyHit } from '../src/sim/combat';
import type { Fighter, Hit } from '../src/sim/entities';
import { newFighter } from '../src/sim/fighter';
import type { World } from '../src/sim/world';

/** Two fighters without critical hits. The first has sworn the given oaths. */
function pair(...oaths: OathId[]): { w: World; a: Fighter; d: Fighter } {
  const { w, f: a } = flatWorld('arena');
  const d = newFighter(w, 1, newBuild('heaven'), a.x + 26, 160);
  w.fighters.push(d);
  a.stats = { ...a.stats, crit: 0, oaths };
  d.stats = { ...d.stats, crit: 0 };
  return { w, a, d };
}

const blow = (attacker: Fighter, more: Partial<Hit> = {}): Hit => ({
  dmg: 10,
  angle: 45,
  base: 2,
  growth: 0.02,
  dir: 1,
  heavy: false,
  source: 'melee',
  element: 'fire',
  attacker,
  ...more,
});

/** Percent dealt by one blow. */
function deal(w: World, a: Fighter, d: Fighter, more?: Partial<Hit>): number {
  const before = d.percent;
  applyHit(w, d, blow(a, more), d.x, d.y);
  return d.percent - before;
}

describe('oaths', () => {
  it('gives every blessing one oath', () => {
    for (const id of PASSIVE_IDS)
      expect(OATHS.filter((o) => o.needs.some(([p]) => p === id))).toHaveLength(1);
  });

  it('is sworn by the card that completes the pair, and says so', () => {
    for (const o of OATHS) {
      const [[first, n], [second, m]] = o.needs;
      const b = newBuild('hell');
      b.passives[first] = n;
      const last: Choice = { kind: 'passive', id: second, rank: m };
      expect(oathsOf(b)).toEqual([]);
      expect(oathOf(second)).toBe(o);
      expect(swears(last, b)).toBe(true);
      expect(describeChoice(last, b).oath?.sworn).toBe(true);
      b.passives[second] = m;
      expect(oathsOf(b)).toEqual([o.id]);
      expect(describeChoice({ ...last, rank: m + 1 }, b).oath).toBeUndefined();
    }
  });

  it('Phantom strengthens one weapon hit after a dash', () => {
    const { w, a, d } = pair('phantom');
    const plain = deal(w, a, d);
    a.veil = 30;
    expect(deal(w, a, d)).toBeCloseTo(plain * 1.4);
    expect(deal(w, a, d)).toBeCloseTo(plain);
  });

  it('Skyfall counts only off the ground', () => {
    const { w, a, d } = pair('skyfall');
    const plain = deal(w, a, d);
    a.grounded = false;
    expect(deal(w, a, d)).toBeCloseTo(plain * 1.25);
  });

  it('Hunger shortens cooldowns on skill hits, not on weapon hits', () => {
    const { w, a, d } = pair('hunger');
    a.cd = [100, 10];
    deal(w, a, d);
    expect(a.cd).toEqual([100, 10]);
    deal(w, a, d, { source: 'skill' });
    expect(a.cd).toEqual([76, 0]);
  });

  it('Bulwark sends part of a blocked blow back', () => {
    const { w, a, d } = pair();
    d.stats = { ...d.stats, oaths: ['bulwark'] };
    d.grounded = true;
    // Long enough for the block to be no perfect parry.
    for (let i = 0; i < 20; i++) w.step([0, 1 << 30]);
    d.state = 'shield';
    d.t = 60;
    deal(w, a, d);
    expect(d.percent).toBe(0);
    expect(a.percent).toBeGreaterThan(0);
  });
});
