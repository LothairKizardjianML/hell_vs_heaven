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
import { perform, presence, type Note, type Part, type Piece } from '../src/audio/music/score';
import { into, touch } from '../src/audio/music/touch';
import { echo } from '../src/audio/synth/halls';
import { average, brightness, loudness } from '../src/audio/synth/measure';
import { RATE, gain, lay, peak, shape } from '../src/audio/synth/wave';
import { ALWAYS, SESSIONS } from './takes';
import { wav } from './wav';

/**
 * Plays music without a browser and writes it down, to be measured or listened to.
 *
 *   npx vite-node tools/music.ts notes [outdir] [instrument]
 *   npx vite-node tools/music.ts <piece> <heat> <seconds> [outdir] [name]
 *   npx vite-node tools/music.ts <piece> <heat> A:cello,B:horns/1 [outdir]
 *   npx vite-node tools/music.ts take <name> <outdir>
 *
 * `moloch+` is the second half of `moloch`. With a name, the file is brought to the loudness of a
 * preview for a phone. With a form in place of the seconds, it writes the sketch of a recording: that
 * form once, and what follows when it starts again at the part after the `/`. `take` does so for one of
 * those in `takes.ts`, and writes down what the orchestra is told.
 */
const args = process.argv.slice(2);
if (args[0] === 'take') {
  const [, name, dir] = args;
  const s = SESSIONS[name];
  const request = {
    task_type: 'cover-nofsq',
    // How much of the time it looks at the sketch. Drums need a stricter hand, or they blur.
    audio_cover_strength: s.heat > 0.5 ? 0.75 : 0.5,
    caption: `${s.words}. ${ALWAYS}`,
    lyrics: '[Instrumental]',
    vocal_language: 'unknown',
    bpm: s.pulse,
    keyscale: s.key,
    timesignature: s.meter ? `${s.meter}` : '',
    seed: s.seed,
    output_format: 'wav16',
  };
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/${name}.json`, JSON.stringify(request, null, 2));
  args.splice(
    0,
    3,
    s.late ? `${s.piece}+` : s.piece,
    `${s.heat}`,
    `${s.form.join()}/${s.again}`,
    dir,
    name,
  );
}
const [what = 'notes', a = '0', b = '40', c, d] = args;
/** Seconds that a sketch goes on after its form. An orchestra that sees the end slows down for it. */
const ON = 14;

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
    if (b !== '40' && !id.startsWith(b)) continue;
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
  // `moloch+` is the second half of `moloch`.
  const id = what.replace('+', '') as TrackId;
  const whole: Piece = PIECES[id];
  const half = what.endsWith('+') && whole.second ? whole.second : whole;
  const [form, again = '0'] = b.split('/');
  const sketch = /[a-z]/i.test(form);
  const piece = sketch ? { ...half, form: form.split(','), again: Number(again) } : half;
  const heat = Number(a);
  const sec = sketch ? once(piece) + ON : Number(b);
  const n = Math.round((sec + 3) * RATE);
  const [L, R, hallL, hallR] = Array.from({ length: 4 }, () => new Float32Array(n));
  // What each part does on its own, to see who is drowned.
  const alone = piece.parts.map(() => new Float32Array(n));
  const all = piece.gain ?? 1;
  const send = piece.hall ?? 0;
  let at = sketch ? 0 : 0.1;
  const rng = new Rng(11);
  const bars = perform(piece, new Rng(5));
  const sections: string[] = [];
  while (at < sec) {
    const bar = bars.next().value;
    if (!bar.n) sections.push(`${bar.section} ${at.toFixed(1)}`);
    for (const e of bar.notes) {
      const p = piece.parts[e.part];
      const k = presence(p, heat) * p.gain * all;
      if (k < 0.02 || at + e.at > sec) continue;
      const x = play(p, e, heat, rng);
      const from = Math.round((at + e.at) * RATE);
      const far = p.far ?? 0;
      x.forEach((mono, seat) => {
        const pan = Math.max(
          -0.8,
          Math.min(0.8, (p.pan ?? 0) + (x.length > 1 ? (seat ? 0.42 : -0.42) : 0)),
        );
        const [gl, gr] = [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)];
        const near = far ? 1 - 0.86 * far : 1;
        // As in `conductor.ts`: far players reach the hall by a duller way.
        const c = 1 - Math.exp((-2 * Math.PI * (5200 - 3200 * far)) / RATE);
        let y = 0;
        for (let i = 0; i < mono.length && from + i < n; i++) {
          if (from + i < 0) continue;
          const v = mono[i] * k;
          y += c * (v - y);
          alone[e.part][from + i] += v * near;
          L[from + i] += v * near * gl;
          R[from + i] += v * near * gr;
          const h = v * near * send + (far ? y * far * 1.5 : 0);
          hallL[from + i] += h * gl;
          hallR[from + i] += h * gr;
        }
      });
    }
    at += bar.sec;
  }
  if (send || piece.parts.some((p) => p.far)) {
    const [el, er] = echo('hall');
    lay(L, convolve(hallL, el), 0, 0.5);
    lay(R, convolve(hallR, er), 0, 0.5);
  }
  const mono = L.map((v, i) => (v + R[i]) / 2);
  const windows: string[] = [];
  for (let t = 0; t + 5 <= sec; t += 5)
    windows.push(average(mono.slice(t * RATE, (t + 5) * RATE)).toFixed(0));
  console.log(
    `${what} heat ${heat}: average ${average(mono).toFixed(1)} dB, loudest 0.4 s ${loudness(mono, 0.4).toFixed(1)}, peak ${Math.max(peak(L), peak(R)).toFixed(2)}, centre ${Math.round(brightness(mono))} Hz`,
  );
  if (sketch) {
    const [from, to] = [
      once({ ...piece, form: piece.form.slice(0, piece.again), again: 0 }),
      once(piece),
    ];
    console.log(`  goes round from ${from.toFixed(3)} to ${to.toFixed(3)}`);
  }
  console.log('  each 5 s:', windows.join(' '), '|', sections.join(', '));
  const parts = piece.parts.map((p, i) =>
    peak(alone[i])
      ? `${p.role ? `${p.role}:` : ''}${p.who}.${p.kind} ${loudness(alone[i], 1).toFixed(0)}`
      : '',
  );
  console.log('  loudest second of each part:', parts.filter(Boolean).join(', '));
  if (c) {
    mkdirSync(c, { recursive: true });
    // A preview is brought to one loudness. Phones have small speakers.
    const k =
      d && !sketch
        ? Math.min(0.89 / Math.max(peak(L), peak(R)), Math.pow(10, (-17 - average(mono)) / 20))
        : sketch
          ? 0.7 / Math.max(peak(L), peak(R))
          : 1;
    const end = (x: Float32Array): Float32Array =>
      shape(gain(x, k), (t) => Math.min(1, Math.max(0, (sec + 3 - t) / 2.4)));
    writeFileSync(`${c}/${d ?? `${what}-${heat}`}.wav`, wav(end(L), RATE, end(R)));
  }
}

/** Seconds that a form takes, played once. */
function once(piece: Piece): number {
  if (!piece.form.length) return 0;
  const bars = perform(piece, new Rng(5));
  let sec = 0;
  // A form that is over begins again with the first bar of some part.
  for (let i = 0, at = 0; ; i++) {
    const bar = bars.next().value;
    if (i && !bar.n) at++;
    if (at >= piece.form.length) return sec;
    sec += bar.sec;
  }
}

/** One note, for each of its seats, as `conductor.ts` plays it. */
function play(p: Part, e: Note, heat: number, rng: Rng): Float32Array[] {
  const it = instrument(p.who);
  const how = touch(p, e, heat);
  const pitch = it.drum ? it.pitches[Math.floor(rng.next() * it.pitches.length)] : how.pitch;
  const base = it.drum ? rng.range(0.97, 1.03) : how.rate;
  const rows = it.round && it.wide ? [-1, 1] : it.wide ? [-1, 1] : [0];
  const last = how.points.length - 1;
  const len = Math.ceil((e.sec + it.fade * (it.round ? 1.8 : 5)) * RATE);
  return rows.map((side, seat) => {
    const out = new Float32Array(len);
    const start = into(e, seat > 0, rng.next()) * RATE;
    how.who.forEach((who, layer) => {
      if (how.points.every((q) => q.vol[layer] < 0.004)) return;
      const x = note(who, pitch);
      const [lead, round] = [LEAD * RATE, it.round ? roundOf(who) * RATE : 0];
      let j = it.round ? start : 0;
      for (let i = 0; i < len; i++) {
        const t = i / RATE;
        const s = how.slide
          ? Math.pow(how.from, 1 - Math.min(1, Math.max(0, (t - 0.05) / how.slide)))
          : 1;
        while (round && j >= lead + round) j -= round;
        const q = j | 0;
        if (q + 1 >= x.length && !round) break;
        const next = q + 1 < x.length ? x[q + 1] : x[Math.round(lead)];
        const v = x[q] + (next - x[q]) * (j - q);
        j += base * s * (1 + side * 0.0016);
        const u = Math.max(0, (t - how.rise) / Math.max(0.01, e.sec - how.rise)) * last;
        const a = how.points[Math.min(last, u | 0)].vol[layer];
        const b = how.points[Math.min(last, (u | 0) + 1)].vol[layer];
        let g = a + (b - a) * Math.min(1, u - (u | 0));
        if (it.round) {
          g *= Math.min(1, t / how.rise);
          if (!last && e.sec > 1.2)
            g *=
              t < e.sec * 0.55
                ? 0.92 + (0.14 * t) / (e.sec * 0.55)
                : 1.06 - 0.2 * Math.min(1, (t - e.sec * 0.55) / (e.sec * 0.45));
          if (t > e.sec) g *= Math.exp((-(t - e.sec) * 3) / it.fade);
        } else if (!it.drum && t > e.sec) g *= Math.exp((-(t - e.sec) * 2) / it.fade);
        out[i] += v * g;
      }
    });
    // Two gentle steps, as the browser's filter has.
    let [y1, y2] = [0, 0];
    for (let i = 0; i < len; i++) {
      const u = Math.max(0, (i / RATE - how.rise) / Math.max(0.01, e.sec - how.rise)) * last;
      const a = how.points[Math.min(last, u | 0)].cut;
      const b = how.points[Math.min(last, (u | 0) + 1)].cut;
      const w = 1 - Math.exp((-2 * Math.PI * (a + (b - a) * Math.min(1, u - (u | 0)))) / RATE);
      y1 += w * (out[i] - y1);
      y2 += w * (y1 - y2);
      out[i] = y2;
    }
    return out;
  });
}

/** Everything that `x` leaves behind in a hall. */
function convolve(x: Float32Array, h: Float32Array): Float32Array {
  let n = 1;
  while (n < x.length + h.length) n *= 2;
  // Two real signals fit into one complex transform.
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  re.set(x);
  im.set(h);
  turn(re, im, 1);
  const [a, b] = [new Float64Array(n), new Float64Array(n)];
  for (let i = 0; i < n; i++) {
    const j = (n - i) % n;
    const [xr, xi] = [(re[i] + re[j]) / 2, (im[i] - im[j]) / 2];
    const [hr, hi] = [(im[i] + im[j]) / 2, (re[j] - re[i]) / 2];
    a[i] = xr * hr - xi * hi;
    b[i] = xr * hi + xi * hr;
  }
  turn(a, b, -1);
  const out = new Float32Array(x.length);
  for (let i = 0; i < out.length; i++) out[i] = a[i] / n;
  return out;
}

function turn(re: Float64Array, im: Float64Array, way: number): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2;
    const cos = new Float64Array(half).map((_, k) => Math.cos((2 * Math.PI * k) / size));
    const sin = new Float64Array(half).map((_, k) => -way * Math.sin((2 * Math.PI * k) / size));
    for (let i = 0; i < n; i += size)
      for (let k = 0; k < half; k++) {
        const [p, q] = [i + k, i + k + half];
        const tr = re[q] * cos[k] - im[q] * sin[k];
        const ti = re[q] * sin[k] + im[q] * cos[k];
        re[q] = re[p] - tr;
        im[q] = im[p] - ti;
        re[p] += tr;
        im[p] += ti;
      }
  }
}
