import { describe, expect, it } from 'vitest';
import { flatWorld } from './helpers';
import { otherFaction, type Faction } from '../src/content/factions';
import { ARSENAL, WEAPON_CLASSES, rollWeapon, type WeaponClass } from '../src/content/weapons';
import { B } from '../src/core/buttons';
import { Rng } from '../src/core/rng';
import { newBuild } from '../src/sim/build';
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
