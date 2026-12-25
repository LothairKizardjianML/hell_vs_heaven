import { biquad, steep } from './filter';
import { RATE, type Wave } from './wave';

const db = (v: number): number => (v > 1e-9 ? 20 * Math.log10(v) : -180);

/** How the ear weighs pitches, as broadcast loudness meters do it (ITU-R BS.1770). */
export function weigh(x: Wave): Wave {
  const y = biquad(
    x.slice(),
    1.530841230049836,
    -2.650979995153699,
    1.169079079921096,
    -1.66365511325602,
    0.712595428073225,
  );
  return biquad(y, 1, -2, 1, -1.9891696736297957, 0.9891990357870394);
}

/** Loudness of the loudest tenth of a second, in decibels below full scale. */
export function loudness(x: Wave, window = 0.1): number {
  const y = weigh(x);
  const n = Math.round(window * RATE);
  let sum = 0;
  let best = 0;
  for (let i = 0; i < y.length; i++) {
    sum += y[i] * y[i];
    if (i >= n) sum -= y[i - n] * y[i - n];
    best = Math.max(best, sum);
  }
  return db(Math.sqrt(best / n)) - 0.7;
}

/** Loudness of the whole. */
export function average(x: Wave): number {
  const y = weigh(x);
  let sum = 0;
  for (let i = 0; i < y.length; i++) sum += y[i] * y[i];
  return db(Math.sqrt(sum / y.length)) - 0.7;
}

/** Strength of each pitch from 0 to half the rate, over `size` samples from `at` on. */
export function spectrum(x: Wave, at: number, size = 1024): Float32Array {
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const bits = Math.log2(size);
  for (let i = 0; i < size; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
    re[r] = (x[at + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  }
  for (let len = 2; len <= size; len *= 2) {
    const a = (-2 * Math.PI) / len;
    const [wr, wi] = [Math.cos(a), Math.sin(a)];
    for (let i = 0; i < size; i += len) {
      let [cr, ci] = [1, 0];
      for (let j = i; j < i + len / 2; j++) {
        const k = j + len / 2;
        const tr = re[k] * cr - im[k] * ci;
        const ti = re[k] * ci + im[k] * cr;
        re[k] = re[j] - tr;
        im[k] = im[j] - ti;
        re[j] += tr;
        im[j] += ti;
        [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
      }
    }
  }
  const out = new Float32Array(size / 2);
  for (let i = 0; i < out.length; i++) out[i] = (Math.hypot(re[i], im[i]) * 4) / size;
  return out;
}

/** Shares of energy in bands an octave wide, from 44 Hz up. Two sounds alike have like shares. */
export function colours(x: Wave): number[] {
  const bands = new Array<number>(9).fill(0);
  for (let at = 0; at < x.length; at += 1024) {
    const s = spectrum(x, at, 2048);
    for (let i = 2; i < s.length; i++) {
      const b = Math.floor(Math.log2((i * RATE) / 2048 / 44));
      if (b >= 0 && b < 9) bands[b] += s[i] * s[i];
    }
  }
  const all = bands.reduce((a, b) => a + b, 0) || 1;
  return bands.map((v) => v / all);
}

/** Centre of gravity of the spectrum in Hz: how bright a sound is. */
export function brightness(x: Wave): number {
  let [top, sum] = [0, 0];
  for (let at = 0; at < x.length; at += 1024) {
    const s = spectrum(x, at, 1024);
    for (let i = 1; i < s.length; i++) {
      top += s[i] * s[i] * i * (RATE / 1024);
      sum += s[i] * s[i];
    }
  }
  return sum > 0 ? top / sum : 0;
}

/** Seconds until it stays 30 dB below its loudest 5 ms. */
export function length30(x: Wave): number {
  const n = Math.round(0.005 * RATE);
  const e: number[] = [];
  for (let i = 0; i < x.length; i += n) {
    let s = 0;
    for (let j = i; j < Math.min(x.length, i + n); j++) s += x[j] * x[j];
    e.push(s / n);
  }
  const top = Math.max(...e);
  let last = 0;
  e.forEach((v, i) => {
    if (v > top * 0.001) last = i;
  });
  return (last + 1) * 0.005;
}

/** What a blow does in its first moments, in numbers. */
export interface Contact {
  /** Milliseconds from the first touch to the loudest one. */
  peak: number;
  /** Milliseconds between the first and the last band that arrives. One blow has one arrival. */
  spread: number;
  /** Share of the energy between 150 and 900 Hz that sits in its three strongest pitches. */
  tone: number;
  /** Milliseconds for which some pitch between 150 and 900 Hz still stands out. */
  rings: number;
  /** Milliseconds until it stays 20 and 40 dB below its peak. */
  short: number;
  gone: number;
  /** Decibels of weight (45-90 Hz), of body (120-250 Hz) and of crack (2-10 kHz), against the whole. */
  weight: number;
  body: number;
  crack: number;
}

/** Looks at a blow. Noise has a tone of about 0.3, a ball or a bell one of 0.7 and more. */
export function contact(x: Wave): Contact {
  const ms = Math.round(RATE / 1000);
  const envelope = (y: Wave): number[] =>
    Array.from({ length: Math.floor(y.length / ms) }, (_, i) => {
      let s = 0;
      for (let j = i * ms; j < (i + 1) * ms; j++) s += y[j] * y[j];
      return Math.sqrt(s / ms);
    });
  const e = envelope(x);
  const top = Math.max(...e);
  const first = e.findIndex((v) => v > top * 0.12);
  const last = (k: number): number => e.length - [...e].reverse().findIndex((v) => v > top * k);
  const band = (lo: number, hi: number): Wave =>
    steep(steep(x.slice(), 'high', lo), 'low', hi);
  const rises = [
    [120, 300],
    [300, 900],
    [900, 3000],
    [3000, 10000],
  ].map(([lo, hi]) => {
    const b = envelope(band(lo, hi)).slice(0, first + 160);
    const most = Math.max(...b);
    return b.findIndex((v) => v > most * 0.5);
  });
  const at = first * ms;
  const [from, to] = [Math.round((150 * 4096) / RATE), Math.round((900 * 4096) / RATE)];
  const s = spectrum(x, at, 4096).slice(from, to);
  const all = s.reduce((n, v) => n + v * v, 0);
  let strong = 0;
  for (let k = 0; k < 3; k++) {
    const i = s.reduce((a, v, j) => (v > s[a] ? j : a), 0);
    for (let j = Math.max(0, i - 1); j <= Math.min(s.length - 1, i + 1); j++) {
      strong += s[j] * s[j];
      s[j] = 0;
    }
  }
  // A pitch stands out if it is 13 dB above the middle of what is around it.
  let rings = 0;
  let loudest = 0;
  for (let t = 0; t < 600; t += 10) {
    const now = spectrum(x, at + t * ms, 2048);
    loudest = Math.max(loudest, ...now);
    const part = now.slice(Math.round((150 * 2048) / RATE), Math.round((900 * 2048) / RATE));
    const middle = [...part].sort((a, b) => a - b)[part.length >> 1];
    const high = Math.max(...part);
    if (high > middle * 4.5 && high > loudest * 0.03) rings = t + 23;
  }
  const energy = (y: Wave): number => y.reduce((n, v) => n + v * v, 0) || 1e-12;
  const share = (lo: number, hi: number): number =>
    10 * Math.log10(energy(band(lo, hi)) / energy(x));
  return {
    peak: e.indexOf(top) - first,
    spread: Math.max(...rises) - Math.min(...rises),
    tone: strong / (all || 1),
    rings,
    short: last(0.1) - first,
    gone: last(0.01) - first,
    weight: share(45, 90),
    body: share(120, 250),
    crack: share(2000, 10000),
  };
}
