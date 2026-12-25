import { describe, expect, it } from 'vitest';
import { flatWorld, hold } from './helpers';
import { TRAITS, type Trait } from '../src/content/traits';
import { Rng } from '../src/core/rng';
import { applyHit } from '../src/sim/combat';
import { newEnemy } from '../src/sim/enemies';
import type { Enemy, EnemyKind, Fighter, Hit } from '../src/sim/entities';
import { RunSession } from '../src/sim/run';
import { HERALD, imbue, pickTraits, plateOf } from '../src/sim/traits';
import type { World } from '../src/sim/world';

const ALL = Object.keys(TRAITS) as Trait[];

/** An awake foe `gap` away from a player who stands still. */
function meet(traits: Trait[], gap: number, kind: EnemyKind = 'grunt') {
  const { w, f } = flatWorld('run');
  f.stats = { ...f.stats, crit: 0, leech: 0, burn: 0 };
  const add = (t: Trait[], at: number): Enemy => {
    const e = newEnemy(w, kind, 'hell', f.x + at, 160, 1, t.length > 0);
    e.state = 'roam';
    e.rest = 9999;
    imbue(e, t);
    w.enemies.push(e);
    return e;
  };
  return { w, f, e: add(traits, gap), add };
}

const strike = (w: World, f: Fighter, e: Enemy, dmg: number, more: Partial<Hit> = {}): void => {
  applyHit(
    w,
    e,
    {
      dmg,
      angle: 45,
      base: 3,
      growth: 0,
      dir: 1,
      heavy: false,
      source: 'melee',
      element: 'none',
      attacker: f,
      ...more,
    },
    e.x,
    e.y,
  );
};
/** What a small blow really does, with the damage bonuses of the player. */
const lost = (w: World, f: Fighter, e: Enemy, more: Partial<Hit> = {}): number => {
  const { hp } = e;
  strike(w, f, e, 4, more);
  return hp - e.hp;
};

describe('elite traits', () => {
  it('are drawn without repeats, and never one that would do nothing', () => {
    for (let i = 0; i < 60; i++) {
      const two = pickTraits(new Rng(i), 'flyer', 2, ['legion']);
      expect(new Set(two).size).toBe(2);
      expect(two).not.toContain('legion');
      expect(two).not.toContain('trailing');
    }
  });

  it('volatile foes burst a moment after they fall', () => {
    const { w, f, e } = meet(['volatile'], 20);
    strike(w, f, e, 9999);
    expect(w.zones).toHaveLength(1);
    const { hp } = f;
    hold(w, 0, 40);
    expect(f.hp).toBe(hp);
    hold(w, 0, 25);
    expect(f.hp).toBeLessThan(hp);
  });

  it('plates soak blows until heavy hits break them', () => {
    const { w, f, e } = meet(['plated'], 20);
    const full = e.plate;
    expect(lost(w, f, e)).toBe(0);
    const light = full - e.plate;
    const before = e.plate;
    expect(lost(w, f, e, { heavy: true })).toBe(0);
    expect(before - e.plate).toBeGreaterThan(light * 2);
    expect(e.state).toBe('roam');
    strike(w, f, e, 60, { heavy: true });
    expect(e.plate).toBe(0);
    expect(e.state).toBe('stun');
    e.burn = null;
    hold(w, 0, 460);
    expect(e.plate).toBe(plateOf(e));
  });

  it('legions leave two small ones, who leave nothing', () => {
    const { w, f, e } = meet(['legion'], 60);
    strike(w, f, e, 9999);
    hold(w, 0, 1);
    expect(w.enemies).toHaveLength(2);
    expect(w.enemies.every((h) => h.small && h.hp < e.maxHp / 3)).toBe(true);
    hold(w, 0, 40);
    for (const h of [...w.enemies]) strike(w, f, h, 9999);
    hold(w, 0, 1);
    expect(w.enemies).toHaveLength(0);
  });

  it('heralds shelter the others, not themselves', () => {
    const { w, f, e, add } = meet(['herald'], 60);
    const near = add([], 90);
    const far = add([], 60 + HERALD.range + 20);
    const plain = lost(w, f, far);
    expect(lost(w, f, near)).toBeCloseTo(plain * HERALD.taken, 5);
    expect(lost(w, f, e)).toBeCloseTo(plain, 5);
    e.dead = true;
    near.burn = far.burn = null;
    expect(lost(w, f, near)).toBeCloseTo(plain, 5);
  });

  it('thirsting foes heal when they draw blood', () => {
    const { w, f, e } = meet(['thirsting'], 18);
    e.hp = e.maxHp * 0.5;
    e.rest = 0;
    f.invuln = 0;
    hold(w, 0, 45);
    expect(f.hp).toBeLessThan(f.stats.maxHp);
    expect(e.hp).toBeGreaterThan(e.maxHp * 0.5);
  });

  it('frenzied foes rest half as long once wounded', () => {
    const { w, e } = meet(['frenzied'], 300);
    e.rest = 100;
    hold(w, 0, 20);
    expect(e.rest).toBe(80);
    e.hp = e.maxHp * 0.4;
    hold(w, 0, 20);
    expect(e.rest).toBe(40);
  });

  it('stalking foes turn up behind the player, and fade in first', () => {
    const { w, f, e } = meet(['stalking'], 150);
    e.prowl = 1;
    hold(w, 0, 1);
    expect(Math.sign(e.x - f.x)).toBe(-f.facing);
    expect(Math.abs(e.x - f.x)).toBeLessThan(60);
    expect(e.state).toBe('spawn');
  });

  it('blazing foes leave fire where they walk', () => {
    const { w } = meet(['trailing'], 150);
    hold(w, 0, 60);
    expect(w.zones.filter((z) => z.kind === 'fire').length).toBeGreaterThan(1);
  });
});

describe('elites in the hunt', () => {
  /** Traits of every elite over a set of first rooms at some depth. */
  const elites = (level: number): Enemy[] => {
    const out: Enemy[] = [];
    for (let seed = 0; seed < 60; seed++) {
      const { build } = new RunSession('hell', seed);
      build.level = level;
      out.push(...new RunSession('hell', seed, 0, build).world.enemies.filter((e) => e.elite));
    }
    return out;
  };

  it('stay out of the first rooms, then lead packs of their own', () => {
    expect(elites(1)).toHaveLength(0);
    const deep = elites(14);
    expect(deep.length).toBeGreaterThan(8);
    expect(deep.every((e) => e.traits.length === 1)).toBe(true);
    expect(new Set(deep.flatMap((e) => e.traits)).size).toBeGreaterThan(ALL.length / 2);
  });
});
