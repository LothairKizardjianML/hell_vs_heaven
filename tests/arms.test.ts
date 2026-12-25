import { describe, expect, it } from 'vitest';
import { flatWorld } from './helpers';
import { otherFaction, type Faction } from '../src/content/factions';
import {
  ARSENAL,
  ULTIMATE,
  WEAPON_CLASSES,
  rollWeapon,
  type WeaponClass,
} from '../src/content/weapons';
import { B } from '../src/core/buttons';
import { Rng } from '../src/core/rng';
import { STAGES } from '../src/content/stages';
import { ArenaMatch } from '../src/sim/arena';
import { newBuild } from '../src/sim/build';
import { applyHit } from '../src/sim/combat';
import { CpuBrain } from '../src/sim/cpu';
import type { Fighter } from '../src/sim/entities';
import { newFighter } from '../src/sim/fighter';
import type { World } from '../src/sim/world';

/** Someone with a weapon, and a foe `gap` ahead. Nobody lands critical hits. */
function arm(cls: WeaponClass, gap: number): { w: World; a: Fighter; d: Fighter } {
  const side: Faction = ARSENAL.hell.includes(cls) ? 'hell' : 'heaven';
  const { w, f: a } = flatWorld('arena', side);
  a.build.weapon.cls = cls;
  const d = newFighter(w, 1, newBuild(otherFaction(side)), a.x + gap, 160);
  d.grounded = true;
  w.fighters.push(d);
  a.stats = { ...a.stats, crit: 0 };
  return { w, a, d };
}

/** Presses one button and lets the move play out. */
function press(w: World, button: number, frames = 60): void {
  w.step([button, 0]);
  for (let i = 0; i < frames; i++) w.step([0, 0]);
}

describe('weapons', () => {
  it('belong to one side only', () => {
    expect(new Set(WEAPON_CLASSES).size).toBe(ARSENAL.hell.length + ARSENAL.heaven.length);
    const rng = new Rng(3);
    for (const side of ['hell', 'heaven'] as const)
      for (let i = 0; i < 60; i++)
        expect(ARSENAL[side]).toContain(rollWeapon(rng, i / 6, side).cls);
  });

  it('Hellfang ignites with a heavy hit', () => {
    const { w, d } = arm('hellfang', 26);
    press(w, B.Heavy, 24);
    expect(d.burn).not.toBeNull();
  });

  it('Harvester cuts deeper into a hurt foe', () => {
    const deal = (percent: number): number => {
      const { w, d } = arm('scythe', 26);
      d.percent = percent;
      press(w, B.Attack, 16);
      return d.percent - percent;
    };
    expect(deal(120)).toBeCloseTo(deal(0) * 1.3, 1);
  });

  it('Skullmaul sends fire along the ground', () => {
    const { w, d } = arm('maul', 95);
    press(w, B.Heavy);
    expect(d.percent).toBeGreaterThan(0);
  });

  it('Ripper Claws hit harder with each hit in a row', () => {
    const { w, a } = arm('claws', 20);
    press(w, B.Attack, 12);
    expect(a.frenzy).toBe(1);
    for (let i = 0; i < 120; i++) w.step([0, 0]);
    expect(a.frenzy).toBe(0);
  });

  it('Dawnblade veils its owner with a heavy hit', () => {
    const { w, a } = arm('blade', 26);
    press(w, B.Heavy, 24);
    expect(a.ward).toBeGreaterThan(0);
  });

  it('Seraph Lance marks with its tip and not up close', () => {
    for (const [gap, marked] of [
      [44, true],
      [14, false],
    ] as const) {
      const { w, d } = arm('lance', gap);
      press(w, B.Attack, 14);
      expect(d.percent, `${gap}`).toBeGreaterThan(0);
      expect(d.marks !== null, `${gap}`).toBe(marked);
    }
  });

  it('Vigil Censer strikes behind its owner and leaves smoke', () => {
    const { w, d } = arm('censer', -24);
    w.fighters[0].facing = 1;
    press(w, B.Heavy, 24);
    expect(d.percent).toBeGreaterThan(0);
    expect(w.zones.some((z) => z.kind === 'incense')).toBe(true);
  });

  it('Choir Bow hits from afar and marks', () => {
    const { w, d } = arm('bow', 110);
    press(w, B.Attack, 30);
    expect(d.percent).toBeGreaterThan(0);
    expect(d.marks?.n).toBe(1);
  });
});

describe('forged weapons', () => {
  /** The same as `arm`, with the weapon forged or merely epic. */
  const forged = (cls: WeaponClass, gap: number, rarity = ULTIMATE): ReturnType<typeof arm> => {
    const all = arm(cls, gap);
    all.a.build.weapon.rarity = rarity;
    return all;
  };

  it('Hellmouth leaves the ground ahead on fire', () => {
    for (const rarity of [2, ULTIMATE]) {
      const { w } = forged('hellfang', 300, rarity);
      press(w, B.Heavy, 40);
      expect(w.zones.some((z) => z.kind === 'fire')).toBe(rarity === ULTIMATE);
    }
  });

  it('Reaper of Lineages throws a scythe that comes back', () => {
    const { w, a, d } = forged('scythe', 95);
    press(w, B.Heavy, 40);
    expect(d.percent).toBeGreaterThan(0);
    let last = Infinity;
    for (let i = 0; i < 80 && w.shots.length; i++) {
      last = Math.abs(w.shots[0].x - a.x);
      w.step([0, 0]);
    }
    expect(last).toBeLessThan(40);
  });

  it('Worldbreaker sends fire behind as well', () => {
    for (const rarity of [2, ULTIMATE]) {
      const { w, d } = forged('maul', -80, rarity);
      w.fighters[0].facing = 1;
      press(w, B.Heavy);
      expect(d.percent > 0).toBe(rarity === ULTIMATE);
    }
  });

  it('Thousand Thorns bursts on the sixth hit in a row', () => {
    const { w, a, d } = forged('claws', 20);
    a.frenzy = 5;
    a.frenzyT = 100;
    press(w, B.Attack, 12);
    expect(a.frenzy).toBe(0);
    expect(w.zones.some((z) => z.kind === 'blast') || d.percent > 6).toBe(true);
  });

  it('First Light throws foes back when its veil breaks, and not when it fades', () => {
    const { w, a, d } = forged('blade', 30);
    a.ward = 1;
    a.wardT = 2;
    for (let i = 0; i < 6; i++) w.step([0, 0]);
    expect(a.ward).toBe(0);
    expect(d.percent).toBe(0);
    a.ward = 1;
    a.wardT = 60;
    const blow = { dmg: 5, angle: 45, base: 1, growth: 0, dir: -1, heavy: false } as const;
    applyHit(w, a, { ...blow, source: 'melee', element: 'none', attacker: null }, a.x, a.y);
    for (let i = 0; i < 8; i++) w.step([0, 0]);
    expect(d.percent).toBeGreaterThan(0);
  });

  it('Stormspire calls lightning with a heavy hit of its tip only', () => {
    for (const [gap, struck] of [
      [48, true],
      [14, false],
    ] as const) {
      const { w } = forged('lance', gap);
      let bolt = false;
      w.step([B.Heavy, 0]);
      for (let i = 0; i < 40; i++) {
        w.step([0, 0]);
        bolt ||= w.zones.some((z) => z.kind === 'bolt');
      }
      expect(bolt, `${gap}`).toBe(struck);
    }
  });

  it('Hour of Vespers has smoke that drifts after foes', () => {
    const { w, a } = forged('censer', 150);
    press(w, B.Heavy, 90);
    const smoke = w.zones.find((z) => z.kind === 'incense')!;
    expect(smoke.x).toBeGreaterThan(a.x + 40);
  });

  it('Last Hymn looses three arrows, of which one is the shot itself', () => {
    const { w } = forged('bow', 300);
    w.step([B.Heavy, 0]);
    let most = 0;
    for (let i = 0; i < 40; i++) {
      w.step([0, 0]);
      most = Math.max(most, w.shots.length);
      if (w.shots.length) expect(w.shots.filter((s) => s.hit.heavy)).toHaveLength(1);
    }
    expect(most).toBe(3);
  });
});

describe('the computer with a lance', () => {
  /** How many of 200 computers first back away from a foe right in front of them. */
  const wary = (cls: WeaponClass): number => {
    let n = 0;
    for (let seed = 0; seed < 200; seed++) {
      const saint = newBuild('heaven');
      saint.weapon.cls = cls;
      const { world: w } = new ArenaMatch(STAGES[0], [saint, newBuild('hell')], seed, null);
      for (let i = 0; i < 200; i++) w.step([0, 0]);
      const [a, d] = w.fighters;
      d.x = a.x + 22;
      const cpu = new CpuBrain('hard', new Rng(seed));
      let input = 0;
      for (let i = 0; i < 60 && !input; i++) input = cpu.think(w, a);
      if (input === B.Left) n++;
    }
    return n;
  };

  it('makes room for the tip, where one with a sword stays close', () => {
    expect(wary('lance')).toBeGreaterThan(wary('blade') * 1.5);
  });
});
