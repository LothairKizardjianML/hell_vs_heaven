import { describe, expect, it } from 'vitest';
import {
  INSTRUMENTS,
  LEAD,
  bakeNote,
  roundOf,
  type InstrumentId,
} from '../src/audio/music/instruments';
import { HALLS, echo, type HallId } from '../src/audio/synth/halls';
import { loudness } from '../src/audio/synth/measure';
import { RATE, peak } from '../src/audio/synth/wave';

const clean = (x: Float32Array): boolean => x.every((v) => Number.isFinite(v));

describe('halls', () => {
  it('gives back the same energy from every one', () => {
    for (const id of Object.keys(HALLS) as HallId[]) {
      const [l, r] = echo(id);
      expect(clean(l) && clean(r), id).toBe(true);
      const energy = (x: Float32Array): number => x.reduce((n, v) => n + v * v, 0);
      expect(energy(l), id).toBeCloseTo(1, 3);
      expect(energy(r), id).toBeCloseTo(1, 3);
    }
  });
});

describe('instruments', () => {
  for (const id of Object.keys(INSTRUMENTS) as InstrumentId[])
    it(`${id} is in tune with itself and goes round without a seam`, () => {
      const it_ = INSTRUMENTS[id];
      const midi = it_.pitches[Math.floor(it_.pitches.length / 2)];
      const x = bakeNote(id, midi);
      expect(clean(x)).toBe(true);
      expect(peak(x)).toBeLessThanOrEqual(0.951);
      // The notes are all as loud as their instrument is meant to be.
      expect(loudness(x, 0.2)).toBeGreaterThan(it_.db - 3);
      expect(loudness(x, 0.2)).toBeLessThan(it_.db + 0.5);
      if (!it_.round) return;
      const from = Math.round(LEAD * RATE);
      expect(x.length - from).toBe(Math.round(roundOf(id) * RATE));
      // What follows the last sample is the first one of the round.
      let most = 0;
      for (let i = from + 1; i < x.length; i++) most = Math.max(most, Math.abs(x[i] - x[i - 1]));
      expect(Math.abs(x[from] - x[x.length - 1])).toBeLessThanOrEqual(most * 1.2);
    });
});
