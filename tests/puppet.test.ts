import { afterEach, describe, expect, it } from 'vitest';
import { WEAPON_CLASSES, ARSENAL } from '../src/content/weapons';
import { Between, Glide, beat } from '../src/core/beat';
import { Chain, type ChainSpec } from '../src/puppet/chain';
import { heroDoll } from '../src/puppet/cast';

const CAPE: ChainSpec = {
  beads: 9,
  length: 22,
  weight: 430,
  air: 2.6,
  stiff: [0.8, 0.12],
  pace: [2.4, 1.15],
  breeze: 5,
};
const DT = 1 / 60;

/** Where the end of a cape lies from its root, after some steps at a speed. */
function trail(steps: number, vx: number, vy: number, floor?: number) {
  const c = new Chain(CAPE);
  let [x, y] = [0, 0];
  for (let i = 0; i < steps; i++) c.move(DT, (x += vx), (y += vy), 0, floor);
  return { x: c.x[8] - x, y: c.y[8] - y, chain: c };
}

describe('cloth', () => {
  it('hangs down when nobody moves', () => {
    const { x, y } = trail(120, 0, 0);
    expect(Math.abs(x)).toBeLessThan(4);
    expect(y).toBeGreaterThan(21);
  });

  it('trails behind from the first steps of a run, and never swings in front', () => {
    for (let n = 6; n < 60; n += 3) expect(trail(n, 3, 0).x).toBeLessThan(0);
    expect(trail(30, 3, 0).x).toBeLessThan(-10);
    expect(trail(30, -3, 0).x).toBeGreaterThan(10);
  });

  it('rises in a fall', () => {
    expect(trail(40, 0, 6).y).toBeLessThan(0);
  });

  it('keeps its length, whatever happens', () => {
    const c = new Chain(CAPE);
    const seg = CAPE.length / (CAPE.beads - 1);
    for (let i = 0; i < 300; i++) {
      // Jumps through a door every now and then.
      c.move(DT, i % 50 === 0 ? i * 9 : Math.sin(i) * 20, Math.cos(i * 0.7) * 20, i % 40);
      for (let k = 1; k < CAPE.beads; k++)
        expect(Math.hypot(c.x[k] - c.x[k - 1], c.y[k] - c.y[k - 1])).toBeCloseTo(seg, 6);
    }
  });

  it('does not pass through the ground', () => {
    const { chain } = trail(60, 0, 0, 12);
    for (const y of chain.y) expect(y).toBeLessThanOrEqual(12);
  });
});

describe('pictures between two steps', () => {
  afterEach(() => void Object.assign(beat, { n: 0, part: 1 }));

  it('go from one step to the next', () => {
    const b = new Between();
    beat.n = 10;
    b.step();
    beat.n = 11;
    b.step();
    beat.part = 0.25;
    expect(b.k).toBeCloseTo(0.25);
  });

  it('are spread over the wait in slow motion', () => {
    const b = new Between();
    beat.n = 10;
    b.step();
    beat.n = 14;
    b.step();
    beat.n = 16;
    beat.part = 0;
    expect(b.k).toBeCloseTo(0.5);
  });

  it('stand still in a pause', () => {
    const b = new Between();
    beat.n = 10;
    b.step();
    beat.n = 400;
    beat.part = 0.3;
    expect(b.k).toBe(1);
  });

  it('show things on their way and put them back exactly', () => {
    const g = new Glide();
    const a = { x: 0.1, y: 5 };
    g.mark([a]);
    a.x = 10.7;
    g.mark([a]);
    let seen = 0;
    g.show(0.5, () => (seen = a.x));
    expect(seen).toBeCloseTo(5.4);
    expect(a).toEqual({ x: 10.7, y: 5 });
    expect(() =>
      g.show(0.5, () => {
        throw new Error('torn');
      }),
    ).toThrow('torn');
    expect(a).toEqual({ x: 10.7, y: 5 });
  });

  it('do not slide those who leap', () => {
    const g = new Glide();
    const a = { x: 0, y: 0 };
    g.mark([a]);
    a.x = 300;
    g.mark([a]);
    let seen = 0;
    g.show(0.5, () => (seen = a.x));
    expect(seen).toBe(300);
  });
});

describe('painted champions', () => {
  it('exist for both sides and both outfits, with every weapon', () => {
    const ids = new Set<string>();
    for (const faction of ['hell', 'heaven'] as const)
      for (const alt of [false, true])
        for (const cls of ARSENAL[faction]) {
          const doll = heroDoll(faction, alt, { cls, rarity: 0, affixes: [] });
          expect(doll.weapon).toBeDefined();
          expect(doll.string !== undefined).toBe(cls === 'bow');
          ids.add(doll.id);
        }
    expect(ids.size).toBe(WEAPON_CLASSES.length * 2);
  });

  it('are made once', () => {
    const w = { cls: 'blade', rarity: 2, affixes: [] } as const;
    expect(heroDoll('heaven', false, { ...w, affixes: [] })).toBe(
      heroDoll('heaven', false, { ...w, affixes: [] }),
    );
  });
});
