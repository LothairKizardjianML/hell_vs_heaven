import { describe, expect, it } from 'vitest';
import { flatWorld, hold } from './helpers';
import { ENEMIES } from '../src/content/enemies';
import type { Faction } from '../src/content/factions';
import { newBuild } from '../src/sim/build';
import { HURL, applyHit } from '../src/sim/combat';
import { DIG, PRAYER, newEnemy } from '../src/sim/enemies';
import type { Enemy, EnemyKind, Fighter } from '../src/sim/entities';
import { RunSession } from '../src/sim/run';
import { T, TILE } from '../src/sim/tilemap';
import type { World } from '../src/sim/world';

/** An awake foe `gap` away from a player who does nothing. */
function meet(kind: EnemyKind, gap: number) {
  const { w, f } = flatWorld('run');
  f.stats = { ...f.stats, crit: 0, leech: 0, burn: 0 };
  const add = (k: EnemyKind, at: number): Enemy => {
    const e = newEnemy(w, k, 'heaven', f.x + at, f.y, 1);
    e.state = 'roam';
    e.rest = 0;
    w.enemies.push(e);
    return e;
  };
  return { w, f, e: add(kind, gap), add };
}

const hit = (w: World, f: Fighter, e: Enemy, dmg: number): void => {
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
    },
    e.x,
    e.y,
  );
};

/** Steps the world until `done`, and returns how many frames that took. */
function until(w: World, done: () => boolean, most = 900): number {
  for (let t = 0; t < most; t++) {
    if (done()) return t;
    hold(w, 0, 1);
  }
  return Infinity;
}

describe('Grave Maw', () => {
  it('cannot be hit below ground, and comes up where the player stands', () => {
    const { w, f, e } = meet('digger', 90);
    expect(until(w, () => e.state === 'under')).toBeLessThan(90);
    expect([...w.foes(f.team)]).not.toContain(e);
    expect(until(w, () => e.state === 'windup')).toBeLessThan(200);
    expect(Math.abs(e.x - f.x)).toBeLessThan(8);
    expect([...w.foes(f.team)]).toContain(e);
  });

  it('hurts whoever stays, and no one who steps aside during the warning', () => {
    for (const leaves of [false, true]) {
      const { w, f, e } = meet('digger', 60);
      until(w, () => e.state === 'windup');
      const { hp } = f;
      hold(w, 0, 10);
      if (leaves) f.x += DIG.wide;
      until(w, () => e.state === 'recover');
      if (leaves) expect(f.hp).toBe(hp);
      else expect(f.hp).toBeLessThan(hp);
    }
  });

  it('stays out for over a second after it has struck', () => {
    const { w, e } = meet('digger', 60);
    until(w, () => e.state === 'recover' && e.pattern === 'open');
    expect(until(w, () => e.state === 'under')).toBeGreaterThan(75);
  });

  it('follows the earth down a cliff, but never crosses a gap', () => {
    for (const gap of [false, true]) {
      const { w, f, e } = meet('digger', 0);
      // High ground on the right of the player, joined to the floor or cut off from it.
      for (let x = 16; x < 40; x++) for (let y = 4; y < 10; y++) w.map.set(x, y, T.Solid);
      if (gap) for (let y = 6; y < 12; y++) w.map.set(16, y, T.Empty);
      e.x = 18 * TILE;
      e.y = 4 * TILE;
      until(w, () => e.state === 'under');
      until(w, () => e.state === 'windup');
      if (gap) expect(e.y).toBe(4 * TILE);
      else {
        expect(e.y).toBe(f.y);
        expect(Math.abs(e.x - f.x)).toBeLessThan(8);
      }
    }
  });

  it('is stopped by a blow to the claws that show first', () => {
    const { w, f, e } = meet('digger', 60);
    until(w, () => e.state === 'windup');
    hit(w, f, e, 5);
    expect(e.state).toBe('stun');
  });
});

describe('Veiled Mourner', () => {
  const grieve = () => {
    const m = meet('mourner', 150);
    m.e.rest = 5;
    const dead = m.add('grunt', 180);
    hit(m.w, m.f, dead, 999);
    return m;
  };

  it('brings back whoever fell, at half its health and worth nothing', () => {
    const { w, f } = grieve();
    until(w, () => w.enemies.some((o) => o.raised));
    const back = w.enemies.find((o) => o.raised)!;
    expect(back.kind).toBe('grunt');
    expect(back.hp).toBeCloseTo(back.maxHp / 2);
    w.pickups = [];
    until(w, () => back.state !== 'spawn');
    hit(w, f, back, 999);
    expect(back.dead).toBe(true);
    expect(w.pickups).toHaveLength(0);
    // The dead do not come back twice.
    expect(w.fallen).toHaveLength(0);
  });

  it('gives time to act, and any blow breaks the prayer', () => {
    const { w, f, e } = grieve();
    until(w, () => e.state === 'windup' && e.pattern === 'raise');
    expect(PRAYER.raise).toBeGreaterThan(60);
    hold(w, 0, PRAYER.raise - 10);
    hit(w, f, e, 1);
    hold(w, 0, 12);
    expect(w.enemies.some((o) => o.raised)).toBe(false);
  });

  it('runs out of prayers, so that every room can be cleared', () => {
    const { w, f, e, add } = grieve();
    let raised = 0;
    for (let t = 0; t < 6000; t++) {
      f.hp = f.stats.maxHp;
      for (const o of w.enemies)
        if (o.raised && o.state !== 'spawn' && !o.dead) {
          raised++;
          hit(w, f, o, 999);
          hit(w, f, add('grunt', 180), 999);
        }
      hold(w, 0, 1);
    }
    expect(raised).toBe(3);
    expect(e.dead).toBe(false);
  });
});

describe('the foes of each side', () => {
  it('are as many for both, so that two players still meet the same rooms', () => {
    const share = (side: Faction): number[] =>
      Object.values(ENEMIES)
        .filter((s) => (s.side ?? side) === side)
        .map((s) => s.weight);
    expect(share('hell')).toEqual(share('heaven'));
  });

  it('keeps the special ones to their own land, which the other side hunts in, and few in one room', () => {
    const met: Record<Faction, Set<EnemyKind>> = { hell: new Set(), heaven: new Set() };
    for (const side of ['hell', 'heaven'] as const)
      for (let seed = 0; seed < 40; seed++) {
        const s = new RunSession(side, seed, 0, { ...newBuild(side), level: 12 });
        const count = new Map<EnemyKind, number>();
        for (const e of s.world.enemies) {
          met[side].add(e.kind);
          count.set(e.kind, (count.get(e.kind) ?? 0) + 1);
        }
        for (const [k, n] of count) expect(n).toBeLessThanOrEqual(ENEMIES[k].most ?? Infinity);
      }
    expect(met.heaven.has('digger')).toBe(true);
    expect(met.heaven.has('mourner')).toBe(false);
    expect(met.hell.has('mourner')).toBe(true);
    expect(met.hell.has('digger')).toBe(false);
  });
});

describe('thrown monsters', () => {
  const heavy = (w: World, f: Fighter, e: Enemy, base = 5): void => {
    applyHit(
      w,
      e,
      {
        dmg: 1,
        angle: 25,
        base,
        growth: 0,
        dir: 1,
        heavy: true,
        source: 'melee',
        element: 'none',
        attacker: f,
      },
      e.x,
      e.y,
    );
  };
  const pair = (gap: number) => {
    const { w, f, e, add } = meet('grunt', 30);
    const other = add('grunt', 30 + gap);
    for (const o of [e, other]) {
      o.rest = 9999;
      o.hp = o.maxHp = 500;
    }
    return { w, f, e, other };
  };

  it('knock over those they meet, and are hurt by it themselves', () => {
    const { w, f, e, other } = pair(45);
    heavy(w, f, e);
    const { hp } = e;
    until(w, () => other.hp < 500, 60);
    expect(other.state).toBe('stun');
    expect(500 - other.hp).toBeGreaterThan(HURL.min * HURL.dmg);
    expect(e.hp).toBeLessThan(hp);
    expect(w.drain().filter((o) => o.type === 'clash')).toHaveLength(1);
  });

  it('do nothing to others after a light push', () => {
    const { w, f, e, other } = pair(20);
    heavy(w, f, e, 1);
    hold(w, 0, 60);
    expect(other.hp).toBe(500);
  });

  it('break against a wall and stay dazed for longer', () => {
    const { w, f, e } = pair(300);
    for (let y = 0; y < 10; y++) w.map.set(17, y, T.Solid);
    heavy(w, f, e);
    const { stun, hp } = e;
    until(w, () => e.wall !== 0, 60);
    expect(e.stun).toBe(stun + HURL.daze);
    expect(e.hp).toBeLessThan(hp);
    expect(w.drain().some((o) => o.type === 'slam')).toBe(true);
  });

  it('fly farther with more launch power, so that it is worth something in a hunt', () => {
    const [plain, strong] = [1, 1.4].map((kb) => {
      const { w, f, e } = pair(300);
      f.stats = { ...f.stats, kb };
      const { x } = e;
      heavy(w, f, e);
      hold(w, 0, 60);
      return e.x - x;
    });
    expect(strong).toBeGreaterThan(plain * 1.2);
  });
});
