import { describe, expect, it } from 'vitest';
import { B } from '../src/core/buttons';
import { STOCKS } from '../src/sim/arena';
import { ROWS, Sandbox, newSetup, type Setup } from '../src/sim/sandbox';

const row = (label: string, nth = 0) => ROWS.filter((r) => r.label === label)[nth];
const play = (s: Setup, frames: number, input: (i: number) => number = () => 0): Sandbox => {
  const box = new Sandbox(structuredClone(s), 3);
  for (let i = 0; i < frames; i++) {
    box.step(input(i));
    box.match.world.drain();
  }
  return box;
};

describe('the proving ground', () => {
  it('goes through every value of every row and back, in words', () => {
    for (const side of ['hell', 'heaven'] as const)
      for (const r of ROWS) {
        const s = newSetup(side);
        const first = r.value(s);
        const seen = new Set<string>();
        for (let i = 0; i < 40; i++) {
          expect(r.value(s)).not.toBe('');
          expect(r.text(s)).not.toMatch(/undefined|\.\./);
          seen.add(r.value(s));
          r.turn(s, 1);
        }
        expect(seen.size).toBeGreaterThan(1);
        for (let i = 0; i < 40; i++) r.turn(s, -1);
        expect(r.value(s)).toBe(first);
      }
  });

  it('never puts one spell in two slots', () => {
    const s = newSetup('hell');
    for (let i = 0; i < 12; i++) {
      for (const [label, dir] of [
        ['Spell 1', 1],
        ['Spell 2', -1],
        ['Spell 3', 1],
      ] as const) {
        row(label).turn(s, dir);
        expect(new Set(s.skills.map((k) => k.id)).size).toBe(3);
      }
    }
  });

  it('keeps everything that still makes sense when the side changes', () => {
    const s: Setup = { ...newSetup('hell'), decree: 'stars', foe: 'hard', ready: false, arm: 6 };
    row('Side').turn(s, 1);
    expect(s).toMatchObject({ faction: 'heaven', decree: 'stars', foe: 'hard', ready: false });
    expect(play(s, 1).match.world.fighters[0].faction).toBe('heaven');
  });

  it('gives the fighter what the board says', () => {
    const s: Setup = { ...newSetup('heaven'), arm: 5, decree: 'scars' };
    s.skills = [
      { id: 'orrery', rank: 2 },
      { id: 'lance', rank: 1 },
      { id: 'palm', rank: 3 },
    ];
    const { world } = new Sandbox(s, 1).match;
    const { build } = world.fighters[0];
    expect(build.skills).toEqual(s.skills);
    expect(build.weapon).toMatchObject({ cls: 'lance', rarity: 4 });
    expect(world.decree).toBe('scars');
  });

  it('has spells ready at once, if asked', () => {
    const casts = (ready: boolean): number => {
      const box = new Sandbox({ ...newSetup('hell'), ready }, 3);
      let n = 0;
      for (let i = 0; i < 240; i++) {
        box.step(i % 40 < 2 ? B.Skill1 : 0);
        n += box.match.world.drain().filter((e) => e.type === 'cast').length;
      }
      return n;
    };
    expect(casts(true)).toBeGreaterThan(casts(false) + 2);
  });

  it('goes on forever, whoever falls', () => {
    const box = new Sandbox({ ...newSetup('hell'), foe: 'easy' }, 3);
    const { match } = box;
    for (let n = 0; n < 8; n++) {
      match.world.fighters[n % 2].y = 9999;
      for (let i = 0; i < 100; i++) box.step(0);
    }
    expect(match.winner).toBeNull();
    expect(Math.min(...match.world.fighters.map((f) => f.stocks))).toBeGreaterThan(0);
    expect(match.world.fighters[0].stocks).toBeLessThanOrEqual(STOCKS);
  });

  it('keeps the damage of the foe where the board wants it', () => {
    const hit = (i: number): number => (i % 40 < 2 ? B.Skill1 : 0);
    const left = (wounds: Setup['wounds']): number =>
      play({ ...newSetup('hell'), wounds }, 60, hit).match.world.fighters[1].percent;
    expect(left('heavy')).toBeGreaterThanOrEqual(119);
    expect(left('none')).toBeLessThan(40);
  });
});
