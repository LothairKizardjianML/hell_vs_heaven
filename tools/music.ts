import { mkdirSync, writeFileSync } from 'node:fs';
import { Rng } from '../src/core/rng';
import {
  INSTRUMENTS,
  LEAD,
  bakeNote,
  instrument,
  roundOf,
  type InstrumentId,
} from '../src/audio/music/instruments';
import { PIECES, type TrackId } from '../src/audio/music/pieces';
import { perform, presence, type Piece } from '../src/audio/music/score';
import { average, brightness, loudness } from '../src/audio/synth/measure';
import { RATE, peak } from '../src/audio/synth/wave';
import { wav } from './wav';

/**
 * Plays music without a browser and writes it down, to be measured or listened to. The
 * hall is left out.
 *
 *   npx vite-node tools/music.ts notes [outdir]
 *   npx vite-node tools/music.ts <piece> <heat> <seconds> [outdir]
 */
const [what = 'notes', a = '0', b = '40', c] = process.argv.slice(2);

const baked = new Map<string, Float32Array>();
const note = (id: InstrumentId, midi: number): Float32Array => {
  const key = `${id}${midi}`;
  let x = baked.get(key);
  if (!x) baked.set(key, (x = bakeNote(id, midi)));
  return x;
};

if (what === 'notes') {
  const dir = a === '0' ? '' : a;
  if (dir) mkdirSync(dir, { recursive: true });
  let bytes = 0;
  for (const id of Object.keys(INSTRUMENTS) as InstrumentId[]) {
    const t = performance.now();
    const rows = instrument(id).pitches.map((p) => {
      const x = note(id, p);
      bytes += x.length * 4;
      if (dir) writeFileSync(`${dir}/${id}-${p}.wav`, wav(x, RATE));
      let seam = 0;
      if (instrument(id).round) {
        // How far the end of the round is from its start, against the usual step between samples.
        const from = Math.round(LEAD * RATE);
        const step = Math.abs(x[from + 1] - x[from]) + 1e-4;
        seam = Math.abs(x[x.length - 1] - x[from - 1]) / Math.max(step, peak(x) * 0.02);
      }
      return `${p}:${loudness(x, 0.2).toFixed(0)}/${peak(x).toFixed(2)}/${Math.round(brightness(x))}${seam > 1 ? `!${seam.toFixed(1)}` : ''}`;
    });
    console.log(id.padEnd(9), `${Math.round(performance.now() - t)}ms`.padEnd(7), rows.join(' '));
  }
  console.log(`${(bytes / 1e6).toFixed(0)} MB`);
} else {
  const id = what as TrackId;
  const piece: Piece = PIECES[id];
  const heat = Number(a);
  const sec = Number(b);
  const n = Math.round(sec * RATE);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  // What each part does on its own, to see who is drowned.
  const alone = piece.parts.map(() => new Float32Array(n));
  let at = 0.1;
  const bars = perform(piece, new Rng(5));
  while (at < sec) {
    const bar = bars.next().value;
    for (const e of bar.notes) {
      const p = piece.parts[e.part];
      const k = presence(p, heat) * p.gain;
      if (k < 0.02) continue;
      const it = instrument(p.who);
      const pitch = it.drum
        ? it.pitches[(Math.random() * it.pitches.length) | 0]
        : it.pitches.reduce((q, r) => (Math.abs(r - e.midi) < Math.abs(q - e.midi) ? r : q));
      const x = note(p.who, pitch);
      const rate = it.drum ? 1 : Math.pow(2, (e.midi - pitch) / 12);
      const force = Math.min(1, e.force * (0.82 + 0.3 * heat));
      const cut = it.soft * Math.pow(it.hard / it.soft, force) * Math.pow(2, (e.midi - 60) / 48);
      const vol = Math.pow(force, 0.9) * k * (piece.gain ?? 1);
      const rise = it.round ? Math.min(it.rise * (1.25 - 0.5 * force), e.sec * 0.6) : 0.002;
      const from = Math.round((at + e.at) * RATE);
      const len = Math.round((e.sec + it.fade * 1.8) * RATE);
      const [lead, round] = [LEAD * RATE, it.round ? roundOf(p.who) * RATE : 0];
      const c0 = 1 - Math.exp((-2 * Math.PI * cut) / RATE);
      const pan = p.pan ?? 0;
      let [y1, y2] = [0, 0];
      for (let i = 0; i < len; i++) {
        let j = i * rate;
        if (round && j >= lead + round) j = lead + ((j - lead) % round);
        const q = j | 0;
        if (q + 1 >= x.length || from + i >= n) break;
        if (from + i < 0) continue;
        const v = x[q] + (x[q + 1] - x[q]) * (j - q);
        y1 += c0 * (v - y1);
        y2 += c0 * (y1 - y2);
        const t = i / RATE;
        const g =
          vol *
          Math.min(1, t / rise) *
          (t > e.sec && (it.round || !it.drum) ? Math.exp((-(t - e.sec) * 3) / it.fade) : 1);
        alone[e.part][from + i] += y2 * g;
        L[from + i] += y2 * g * Math.min(1, 1 - pan);
        R[from + i] += y2 * g * Math.min(1, 1 + pan);
      }
    }
    at += bar.sec;
  }
  const mono = L.map((v, i) => (v + R[i]) / 2);
  const windows: string[] = [];
  for (let t = 0; t + 5 <= sec; t += 5)
    windows.push(average(mono.slice(t * RATE, (t + 5) * RATE)).toFixed(0));
  console.log(
    `${id} heat ${heat}: average ${average(mono).toFixed(1)} dB, loudest 0.4 s ${loudness(mono, 0.4).toFixed(1)}, peak ${Math.max(peak(L), peak(R)).toFixed(2)}, centre ${Math.round(brightness(mono))} Hz`,
  );
  console.log('  each 5 s:', windows.join(' '));
  const parts = piece.parts.map((p, i) =>
    peak(alone[i]) ? `${p.role ?? p.who}.${p.kind} ${loudness(alone[i], 1).toFixed(0)}` : '',
  );
  console.log('  loudest second of each part:', parts.filter(Boolean).join(', '));
  if (c) {
    mkdirSync(c, { recursive: true });
    writeFileSync(`${c}/${id}-${heat}.wav`, wav(L, RATE, R));
  }
}
