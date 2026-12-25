import { describe, expect, it } from 'vitest';
import { INSTRUMENTS } from '../src/audio/music/instruments';
import { PIECES } from '../src/audio/music/pieces';
import {
  chordsOf,
  midiOf,
  perform,
  presence,
  type Bar,
  type Piece,
} from '../src/audio/music/score';
import { Rng } from '../src/core/rng';

/** The first bars of a piece, enough to go through its whole form once. */
function bars(piece: Piece, seed = 3): Bar[] {
  const all = perform(piece, new Rng(seed));
  const length = piece.form.reduce((n, f) => {
    const beats = chordsOf(piece.chords[f.split(':')[0]], piece.meter).reduce(
      (k, c) => k + c.len,
      0,
    );
    return n + beats / piece.meter;
  }, 0);
  return Array.from({ length: Math.round(length) }, () => all.next().value);
}

describe('reading', () => {
  it('knows notes and chords', () => {
    expect(midiOf('A4')).toBe(69);
    expect(midiOf('Bb3')).toBe(58);
    expect(midiOf('C#4')).toBe(61);
    const [a, b] = chordsOf('Dm:2 Eb/D', 4);
    expect(a.tones).toEqual([2, 5, 9]);
    expect([b.at, b.len, b.bass]).toEqual([2, 4, 2]);
    expect(() => chordsOf('H7', 4)).toThrow();
  });
});

const ALL = (Object.entries(PIECES) as [string, Piece][]).flatMap(([name, p]): [string, Piece][] =>
  p.second
    ? [
        [name, p],
        [`${name}, second half`, p.second],
      ]
    : [[name, p]],
);

for (const [name, piece] of ALL)
  describe(`piece ${name}`, () => {
    const played = bars(piece);

    it('fills whole bars, and every melody is as long as its chords', () => {
      for (const [section, chords] of Object.entries(piece.chords)) {
        const beats = chordsOf(chords, piece.meter).reduce((n, c) => n + c.len, 0);
        expect(beats % piece.meter, section).toBe(0);
        for (const p of piece.parts) {
          const text = p.play[section];
          if (p.kind !== 'line' || !text) continue;
          const sum = text
            .split(/[\s|']+/)
            .filter((t) => /^(_|~?[A-G][#b]?-?\d)(:|$|[<>])/.test(t))
            .reduce((n, t) => n + parseFloat(t.split(':')[1] ?? '1'), 0);
          // A bell may leave the end of a section out, but nobody plays past it.
          expect(sum, `${section} ${p.who}`).toBeLessThanOrEqual(beats + 1e-6);
          if (p.role) expect(sum, `${section} ${p.who}`).toBeCloseTo(beats, 5);
        }
      }
    });

    it('names only roles that somebody plays', () => {
      for (const f of piece.form)
        for (const role of (f.split(':')[1] ?? '').split('+').filter(Boolean))
          expect(
            piece.parts.some((p) => p.role === role && (p.play[f.split(':')[0]] ?? p.play['*'])),
            `${f} ${role}`,
          ).toBe(true);
    });

    it('stays within reach of every instrument', () => {
      for (const b of played)
        for (const n of b.notes) {
          const { who } = piece.parts[n.part];
          const it_ = INSTRUMENTS[who] as { pitches: readonly number[]; drum?: boolean };
          expect(n.force).toBeGreaterThan(0);
          expect(n.force).toBeLessThanOrEqual(1);
          expect(n.sec).toBeGreaterThan(0.02);
          if (it_.drum) continue;
          expect(n.midi, who).toBeGreaterThanOrEqual(it_.pitches[0] - 5);
          expect(n.midi, who).toBeLessThanOrEqual(it_.pitches[it_.pitches.length - 1] + 5);
        }
    });

    it('is not played by a machine', () => {
      const again = bars(piece, 4);
      expect(again.map((b) => b.sec)).not.toEqual(played.map((b) => b.sec));
      const beat = 60 / piece.bpm;
      const off = played.flatMap((b) =>
        b.notes.map((n) => Math.abs(((n.at / beat) * 4) % 1)).filter((k) => k > 0.004 && k < 0.996),
      );
      expect(off.length).toBeGreaterThan(20);
    });

    it('has more to say when the fight gets hot', () => {
      const count = (heat: number): number =>
        piece.parts.filter((p) => presence(p, heat) > 0.5).length;
      // The second half of a boss is all heat from the start.
      if (name !== 'menu' && !name.includes('second')) expect(count(0.9)).toBeGreaterThan(count(0));
      expect(count(0)).toBeGreaterThan(0);
    });
  });
