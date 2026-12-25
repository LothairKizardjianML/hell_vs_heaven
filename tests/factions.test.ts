import { describe, expect, it } from 'vitest';
import { flatWorld } from './helpers';
import type { Faction } from '../src/content/factions';
import { B } from '../src/core/buttons';
import { describeChoice, newBuild } from '../src/sim/build';
import { CINDERS, MARK_FLIGHT, applyHit } from '../src/sim/combat';
import { newEnemy } from '../src/sim/enemies';
import type { Fighter, Hit } from '../src/sim/entities';
import { newFighter } from '../src/sim/fighter';
import { SKILL_CASTS } from '../src/sim/skills';
import type { World } from '../src/sim/world';

function pair(side: Faction): { w: World; a: Fighter; d: Fighter } {
  const { w, f: a } = flatWorld('arena', side);
  const d = newFighter(w, 1, newBuild(side === 'hell' ? 'heaven' : 'hell'), a.x + 40, 160);
  w.fighters.push(d);
  a.stats = { ...a.stats, crit: 0 };
  return { w, a, d };
}

const blow = (attacker: Fighter, more: Partial<Hit> = {}): Hit => ({
  dmg: 10,
  angle: 45,
  base: 0,
  growth: 0,
  dir: 1,
  heavy: false,
  source: 'skill',
  element: 'none',
  attacker,
  ...more,
});

const land = (w: World, a: Fighter, d: Fighter, more?: Partial<Hit>): void => {
  d.invuln = 0;
  applyHit(w, d, blow(a, more), d.x, d.y);
};

describe("Hell's cinders", () => {
  it('deepen with every burning hit, up to a limit', () => {
    const { w, a, d } = pair('hell');
    for (let i = 1; i <= CINDERS + 2; i++) {
      land(w, a, d, { burns: true });
      expect(d.burn?.stacks).toBe(Math.min(i, CINDERS));
    }
    expect(d.marks).toBeNull();
  });

  it('erupt under a heavy weapon hit, and only then', () => {
    const { w, a, d } = pair('hell');
    land(w, a, d, { burns: true });
    land(w, a, d, { source: 'melee' });
    expect(d.burn).not.toBeNull();
    expect(w.zones).toHaveLength(0);
    land(w, a, d, { source: 'melee', heavy: true });
    expect(d.burn).toBeNull();
    expect(w.zones).toHaveLength(1);
  });
});

describe("Heaven's marks", () => {
  it('bring down a verdict on the third, which veils the one who placed them', () => {
    const { w, a, d } = pair('heaven');
    land(w, a, d);
    land(w, a, d);
    // Two hits at once count as one.
    expect(d.marks?.n).toBe(1);
    for (const n of [2, 0]) {
      d.marks!.t = 60;
      land(w, a, d);
      expect(d.marks?.n ?? 0).toBe(n);
    }
    expect(w.zones.map((z) => z.kind)).toEqual(['verdict']);
    expect(a.ward).toBeGreaterThan(0);
    expect(d.burn).toBeNull();
  });

  it('fade if nobody adds to them', () => {
    const { w, a, d } = pair('heaven');
    land(w, a, d);
    for (let i = 0; i < 400; i++) w.step([0, 0]);
    expect(d.marks).toBeNull();
  });

  it('veil soaks up damage until it is spent', () => {
    const { w, a, d } = pair('hell');
    d.ward = 4;
    d.wardT = 100;
    land(w, a, d, { dmg: 2, soft: true });
    expect(d.percent).toBe(0);
    land(w, a, d, { dmg: 20, soft: true });
    expect(d.ward).toBe(0);
    expect(d.percent).toBeGreaterThan(0);
  });
});

describe('skills', () => {
  it('Molten Skull falls in an arc and leaves the ground ablaze', () => {
    const { w, a, d } = pair('hell');
    d.x = 600;
    SKILL_CASTS.firebolt.fire(w, a, 1, 0);
    const top = w.shots[0];
    let peak = top.y;
    for (let i = 0; i < 80 && w.shots.length; i++) {
      w.step([0, 0]);
      peak = Math.min(peak, top.y);
    }
    expect(peak).toBeLessThan(a.y - 21);
    expect(w.zones.some((z) => z.kind === 'fire')).toBe(true);
  });

  it('Lances of Dawn wait, then find a foe behind their caster', () => {
    const { w, a, d } = pair('heaven');
    d.x = a.x - 110;
    SKILL_CASTS.lance.fire(w, a, 1, 0);
    for (let i = 0; i < 10; i++) w.step([0, 0]);
    expect(d.percent).toBe(0);
    for (let i = 0; i < 50; i++) w.step([0, 0]);
    expect(d.percent).toBeGreaterThan(0);
  });

  it("Judgment's beam walks after its foe and ends in a burst", () => {
    const { w, a, d } = pair('heaven');
    SKILL_CASTS.judgment.fire(w, a, 1, 0);
    const ray = w.zones[0];
    const from = ray.x;
    d.x += 90;
    for (let i = 0; i < 60; i++) w.step([0, 0]);
    expect(ray.x).toBeGreaterThan(from + 20);
    for (let i = 0; i < 36; i++) w.step([0, 0]);
    expect(w.zones.some((z) => z.kind === 'column')).toBe(true);
  });

  it('Blood Pact is paid for in blood', () => {
    const { w, a } = pair('hell');
    SKILL_CASTS.bloodpact.fire(w, a, 1, 0);
    expect(a.percent).toBeGreaterThan(0);
  });
});

describe('Molten Skull', () => {
  it('has no blind spot between close range and where it lands', () => {
    for (let dist = 4; dist <= 130; dist += 9) {
      const { w, a, d } = pair('hell');
      a.build.skills[0] = { id: 'firebolt', level: 1 };
      d.x = a.x + dist;
      a.facing = 1;
      const before = d.percent;
      for (let i = 0; i < 60; i++) w.step([i === 0 ? B.Skill1 : 0, 0]);
      expect(d.percent, `${dist} away`).toBeGreaterThan(before);
    }
  });
});

describe('marks in a hunt', () => {
  /** A marked foe close to death, and another one `gap` further on. */
  const hunt = (gap: number) => {
    const { w, f: a } = flatWorld('run', 'heaven');
    a.stats = { ...a.stats, crit: 0 };
    const [first, next] = [30, 30 + gap].map((at) => {
      const e = newEnemy(w, 'brute', 'heaven', a.x + at, 160, 1);
      e.state = 'roam';
      w.enemies.push(e);
      return e;
    });
    first.hp = 1;
    return { w, a, first, next };
  };

  it('fly on from the slain to the next foe', () => {
    const { w, a, first, next } = hunt(80);
    applyHit(w, first, blow(a), first.x, first.y);
    expect(first.dead).toBe(true);
    expect(next.marks?.n).toBe(1);
    expect(w.drain().some((e) => e.type === 'pass' && e.id === next.id)).toBe(true);
  });

  it('add up with those already there, and bring down the verdict', () => {
    const { w, a, first, next } = hunt(80);
    first.marks = { n: 1, t: 60 };
    next.marks = { n: 1, t: 60 };
    applyHit(w, first, blow(a), first.x, first.y);
    expect(next.marks).toBeNull();
    expect(w.zones.map((z) => [z.kind, z.x])).toEqual([['verdict', next.x]]);
    expect(a.ward).toBeGreaterThan(0);
  });

  it('are lost when no one is near enough', () => {
    const { w, a, first, next } = hunt(MARK_FLIGHT + 40);
    applyHit(w, first, blow(a), first.x, first.y);
    expect(next.marks).toBeNull();
    expect(w.zones).toHaveLength(0);
  });
});

describe('Holy Mark', () => {
  /** Damage of the verdict that a fighter with this weapon and this many ranks brings down. */
  const verdict = (cls: 'blade' | 'bow', brand: number): number => {
    const { w, a, d } = pair('heaven');
    a.build.weapon.cls = cls;
    a.stats = { ...a.stats, burn: brand };
    land(w, a, d, { dooms: true });
    return w.zones[0].hit.dmg;
  };

  it('lets a sword mark with its first rank, and makes verdicts harsher from the second', () => {
    expect(verdict('blade', 1)).toBe(verdict('blade', 0));
    expect(verdict('blade', 2)).toBeGreaterThan(verdict('blade', 1));
  });

  it('is worth something to the bow from the first rank, whose arrows mark anyway', () => {
    expect(verdict('bow', 1)).toBeGreaterThan(verdict('bow', 0));
    expect(verdict('bow', 0)).toBe(verdict('blade', 0));
  });

  it('says so on its card', () => {
    const b = newBuild('heaven');
    const text = (): string => describeChoice({ kind: 'passive', id: 'brand', rank: 1 }, b).text;
    expect(text()).toContain('Weapon hits mark');
    b.weapon.cls = 'bow';
    expect(text()).toContain('already');
  });
});
