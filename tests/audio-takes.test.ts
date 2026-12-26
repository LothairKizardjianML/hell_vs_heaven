import { existsSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { Mixer } from '../src/audio/engine';
import { PIECES, type TrackId } from '../src/audio/music/pieces';
import type { Piece } from '../src/audio/music/score';
import { RECORDINGS, blend, type Recording, type Take } from '../src/audio/music/takes';
import { Playback, SEAM } from '../src/audio/player';
import { SESSIONS } from '../tools/takes';

const DIR = new URL('../src/audio/takes/', import.meta.url);
const ALL = Object.entries(RECORDINGS) as [TrackId, Recording][];
const takes = (r: Recording): Take[] => [r.calm, r.hot, r.second].filter((t) => !!t);

describe('recordings', () => {
  it('are all there, and none is there for nothing', () => {
    const named = ALL.flatMap(([, r]) => takes(r).map((t) => `${t.file}.m4a`)).sort();
    const found = existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith('.m4a')) : [];
    expect(found.sort()).toEqual(named);
    // A phone has to fetch them.
    for (const f of found) expect(statSync(new URL(f, DIR)).size, f).toBeLessThan(3.6e6);
  });

  it('go round over more than half a minute', () => {
    for (const [id, r] of ALL)
      for (const t of takes(r)) {
        expect(t.from, id).toBeGreaterThanOrEqual(0);
        expect(t.to - t.from, `${id}, ${t.file}`).toBeGreaterThan(25);
      }
  });

  it('are of the same bars, calm and hot', () => {
    for (const [id, { calm, hot }] of ALL)
      if (hot) expect([hot.from, hot.to], id).toEqual([calm.from, calm.to]);
  });

  it('come from the score', () => {
    for (const [name, s] of Object.entries(SESSIONS)) {
      const whole: Piece = PIECES[s.piece];
      const piece = s.late ? whole.second : whole;
      expect(piece, name).toBeDefined();
      for (const f of s.form) expect(piece!.chords, name).toHaveProperty(f.split(':')[0]);
      expect(s.again, name).toBeLessThan(s.form.length);
    }
  });
});

it('changes from calm to hot without getting louder or softer', () => {
  expect(blend(0)).toEqual({ calm: 1, hot: 0 });
  expect(blend(1).hot).toBeCloseTo(1);
  for (let h = 0; h <= 1; h += 0.05) {
    const { calm, hot } = blend(h);
    expect(calm ** 2 + hot ** 2).toBeCloseTo(1);
  }
});

/** As much of the browser's sound system as a recording needs. */
function hall(): { m: Mixer; starts: [number, number][]; curves: [number, number][] } {
  const starts: [number, number][] = [];
  const curves: [number, number][] = [];
  const param = (): object => ({
    value: 0,
    setTargetAtTime: vi.fn(),
    setValueCurveAtTime: (_: Float32Array, at: number, sec: number) => curves.push([at, sec]),
  });
  const node = (): object => ({
    gain: param(),
    connect: (to: object) => to,
    disconnect: vi.fn(),
    start: (at: number, offset: number) => starts.push([at, offset]),
    stop: vi.fn(),
  });
  const ctx = { createGain: node, createBufferSource: node };
  return { m: { ctx, band: node() } as unknown as Mixer, starts, curves };
}

describe('a recording on its way round', () => {
  const buffer = {} as AudioBuffer;
  const take = { file: 'x', from: 10, to: 70 };

  it('goes back exactly one round, with both ends heard at once', () => {
    const { m, starts, curves } = hall();
    const p = new Playback(m, [{ take, buffer }], 100);
    for (let t = 100; t < 300; t += 0.09) p.tick(t, 0);
    expect(starts[0]).toEqual([100, 0]);
    // It ends at 170, then every 60 seconds.
    const lead = SEAM / 2;
    expect(starts.slice(1).map(([at]) => at + lead)).toEqual([170, 230, 290]);
    for (const [, offset] of starts.slice(1)) expect(offset + lead).toBeCloseTo(10);
    for (const [, sec] of curves) expect(sec).toBeCloseTo(SEAM);
  });

  it('starts at its very beginning if that is where it goes back to', () => {
    const { m, starts } = hall();
    const p = new Playback(m, [{ take: { ...take, from: 0 }, buffer }], 0);
    for (let t = 0; t < 100; t += 0.09) p.tick(t, 0);
    expect(starts).toEqual([
      [0, 0],
      [70, 0],
    ]);
  });

  it('keeps two recordings together', () => {
    const { m, starts } = hall();
    const p = new Playback(
      m,
      [take, take].map((t) => ({ take: t, buffer })),
      0,
    );
    for (let t = 0; t < 200; t += 0.09) p.tick(t, t / 200);
    expect(starts.length).toBe(8);
    for (let i = 0; i < starts.length; i += 2) expect(starts[i]).toEqual(starts[i + 1]);
  });

  it('comes back after the page has slept', () => {
    const { m, starts } = hall();
    const p = new Playback(m, [{ take, buffer }], 0);
    p.tick(1, 0);
    p.tick(500, 0);
    expect(starts[1][0]).toBeGreaterThanOrEqual(500);
  });
});
