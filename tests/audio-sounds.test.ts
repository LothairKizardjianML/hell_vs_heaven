import { describe, expect, it } from 'vitest';
import { SOUNDS } from '../src/audio/sounds';
import { loudness } from '../src/audio/synth/measure';
import { CEILING, bake, pack, unpack } from '../src/audio/synth/recipe';
import { RATE, peak } from '../src/audio/synth/wave';

const sine = (hz: number, level: number): Float32Array =>
  Float32Array.from({ length: RATE }, (_, i) => level * Math.sin((2 * Math.PI * hz * i) / RATE));

const clean = (x: Float32Array): boolean => x.every((v) => Number.isFinite(v));

describe('loudness', () => {
  it('reads a full tone at 997 Hz as -3.01, as the standard asks', () => {
    // The standard takes 0.691 off, and its filter adds the same at this pitch.
    expect(loudness(sine(997, 1), 0.4)).toBeCloseTo(-3.01, 0);
    expect(loudness(sine(997, 0.1), 0.4)).toBeCloseTo(-23.01, 0);
  });

  it('hears a deep tone as quieter than a high one', () => {
    expect(loudness(sine(40, 0.5), 0.4)).toBeLessThan(loudness(sine(3000, 0.5), 0.4) - 6);
  });
});

/** Every sound is baked once here. More takes of each are compared below. */
describe('sounds', () => {
  for (const [id, recipe] of Object.entries(SOUNDS))
    it(`${id} is whole, neither silent nor clipped, and as loud as it should be`, () => {
      const x = bake(id, recipe, 0);
      expect(clean(x)).toBe(true);
      expect(peak(x)).toBeLessThanOrEqual(CEILING);
      expect(peak(x)).toBeGreaterThan(0.003);
      // Rounding the peaks off may cost a little.
      expect(Math.abs(loudness(x) - recipe.db)).toBeLessThan(3);
      if (!recipe.loop) {
        // It starts and ends near silence, or it would click.
        expect(Math.abs(x[0])).toBeLessThan(0.02);
        expect(Math.abs(x[x.length - 1])).toBeLessThan(0.02);
      }
    });

  it('has several takes of whatever is heard often, and no two are alike', () => {
    for (const id of ['step.hell', 'blow.blade', 'swing.scythe', 'matter.flesh', 'hurt.hell']) {
      const { takes } = SOUNDS[id];
      expect(takes, id).toBeGreaterThanOrEqual(3);
      const [a, b] = [bake(id, SOUNDS[id], 0), bake(id, SOUNDS[id], 1)];
      let [dot, aa, bb] = [0, 0, 0];
      for (let i = 0; i < Math.min(a.length, b.length); i++) {
        dot += a[i] * b[i];
        aa += a[i] * a[i];
        bb += b[i] * b[i];
      }
      expect(Math.abs(dot) / Math.sqrt(aa * bb), id).toBeLessThan(0.9);
    }
  });

  it('makes the same take twice', () => {
    expect(bake('parry', SOUNDS.parry, 1)).toEqual(bake('parry', SOUNDS.parry, 1));
  });
});

describe('storing', () => {
  it('loses next to nothing', () => {
    const x = sine(440, 0.3);
    const y = unpack(pack(x, false, false));
    expect(Math.max(...x.map((v, i) => Math.abs(v - y[i])))).toBeLessThan(1e-4);
  });

  it('halves the rate of dark sounds alone', () => {
    expect(pack(sine(200, 0.3)).rate).toBe(RATE / 2);
    expect(pack(sine(12000, 0.3)).rate).toBe(RATE);
  });
});
