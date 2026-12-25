import type { Rng } from '../../core/rng';
import type { InstrumentId } from './instruments';

/**
 * How music is written down, and how it is played.
 *
 * A melody is text. `D4:1.5` is a D held for one and a half beats, `_` is a rest, and one beat is
 * meant where no length is given. `|` is there for the eye. `'` is where a singer would breathe:
 * the notes between two of them are one phrase, and are played as one. `p` or `f` set how loud it
 * is from there on. `D4:4<` grows over its length, `D4:4>` is struck and lets go, `D4:4<>` does both.
 * `~D4` slides there from the note before. Chords read `Dm:3 Eb/G:3`, and drums `X..x..o.`, from loud
 * to barely there.
 */
export interface Part {
  who: InstrumentId;
  kind: 'line' | 'pad' | 'bass' | 'harp' | 'drum';
  gain: number;
  /** Where it sits, from -1 to 1. */
  pan?: number;
  /** Heat of the fight at which it begins to be heard, and at which it is all there. */
  heat?: readonly [number, number];
  /** Heat above which it steps aside for others. */
  until?: number;
  /** Only plays when the form names it, as in `A:cello`. */
  role?: string;
  /** Octaves up or down. */
  shift?: number;
  /** How far away it stands, from 0 to 1: little more than its echo is heard. */
  far?: number;
  /** Pads: how many notes, and around which one. */
  voices?: number;
  around?: number;
  /** What it plays in each part of the form, or `*` for all of them. */
  play: Record<string, string>;
}

export interface Piece {
  /** Beats a minute. */
  bpm: number;
  /** How loud all of it is. A quiet piece still has to be heard. */
  gain?: number;
  /** Beats in a bar. */
  meter: number;
  /** Chords for each part of the form. They also say how long it is. */
  chords: Record<string, string>;
  /** Order of the parts. It starts again at `again` when it is over. */
  form: readonly string[];
  again: number;
  parts: readonly Part[];
  /** Seconds of silence before it starts. */
  wait?: number;
  /** How freely time is treated: 0 marches, 1 breathes. */
  free: number;
  /** Share that goes to the hall. The first pieces were written, and liked, without any. */
  hall?: number;
  /** What is played instead once a boss has lost half its life. */
  second?: Piece;
}

/** How the strength of one note changes while it is held. */
export type Swell = '<' | '>' | '<>';

export interface Note {
  /** Seconds from the start of the bar. */
  at: number;
  sec: number;
  midi: number;
  /** From 0 to 1. */
  force: number;
  /** Which part plays it. */
  part: number;
  /** Runs on from the note before it, without a new start. */
  tied: boolean;
  swell?: Swell;
  /** Half steps between here and the note it slides from. */
  slide?: number;
}

export interface Bar {
  section: string;
  n: number;
  sec: number;
  notes: Note[];
}

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const FORCE: Record<string, number> = {
  pp: 0.24,
  p: 0.36,
  mp: 0.48,
  mf: 0.6,
  f: 0.76,
  ff: 0.92,
};

/** The same tune in another key. */
export const up = (text: string, by: number): string =>
  text.replace(/[A-G][#b]?-?\d/g, (name) => nameOfPitch(midiOf(name) + by));
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const nameOfPitch = (midi: number): string => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
/** The same chords in another key. */
export const lift = (text: string, by: number): string =>
  text.replace(/[A-G][#b]?/g, (name) => NAMES[(midiOf(`${name}0`) + by) % 12]);

export function midiOf(name: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Not a note: ${name}`);
  return STEPS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
}

const QUALITY: Record<string, readonly number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '5': [0, 7],
  '6': [0, 4, 7, 9],
  '7': [0, 4, 7, 10],
  m6: [0, 3, 7, 9],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  sus4: [0, 5, 7],
  sus2: [0, 2, 7],
  dim: [0, 3, 6],
  m9: [0, 3, 7, 14],
  aug: [0, 4, 8],
  dim7: [0, 3, 6, 9],
  m7b5: [0, 3, 6, 10],
};

export interface Chord {
  /** Beat on which it starts, and how many it lasts. */
  at: number;
  len: number;
  root: number;
  bass: number;
  tones: readonly number[];
}

export function chordsOf(text: string, meter: number): Chord[] {
  let at = 0;
  return tokens(text).map((t) => {
    const [name, len] = t.split(':');
    const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(name);
    const shape = m && QUALITY[m[2]];
    if (!m || !shape) throw new Error(`Not a chord: ${name}`);
    const root = (midiOf(`${m[1]}0`) + 12) % 12;
    const bass = m[3] ? (midiOf(`${m[3]}0`) + 12) % 12 : root;
    const chord = {
      at,
      len: len ? Number(len) : meter,
      root,
      bass,
      tones: shape.map((s) => (root + s) % 12),
    };
    at += chord.len;
    return chord;
  });
}

const tokens = (text: string): string[] => text.split(/[\s|]+/).filter(Boolean);

/** The nearest note with this name to a pitch. */
const near = (tone: number, to: number): number => {
  const d = (((tone - to) % 12) + 12) % 12;
  return to + (d > 6 ? d - 12 : d);
};

/** A note counted in beats, before anybody has played it. */
interface Written {
  beat: number;
  len: number;
  midi: number;
  force: number;
  tied: boolean;
  swell?: Swell;
  slide?: number;
}

const NOTE = /^(~?)([A-G][#b]?-?\d|_)(?::([\d.]+))?(<>|<|>)?$/;

function melody(text: string, shift: number): Written[] {
  const out: Written[] = [];
  let phrase: Written[] = [];
  let beat = 0;
  let force = FORCE.mf;
  const close = (): void => {
    if (!phrase.length) return;
    // A phrase swells towards its highest note and lets go of its last.
    const top = phrase.reduce((a, b) => (b.midi > a.midi ? b : a));
    const last = phrase[phrase.length - 1];
    const first = phrase[0].beat;
    const end = last.beat + last.len;
    for (const n of phrase) {
      const k =
        n.beat <= top.beat
          ? (n.beat - first) / Math.max(1, top.beat - first)
          : 1 - (n.beat - top.beat) / Math.max(1, end - top.beat);
      n.force *= 0.82 + 0.26 * k;
      n.tied = n !== phrase[0];
    }
    if (phrase.length > 1) last.force *= 0.9;
    last.len -= Math.min(0.35, last.len * 0.16);
    out.push(...phrase);
    phrase = [];
  };
  for (const t of tokens(text)) {
    if (t === "'") close();
    else if (t in FORCE) force = FORCE[t];
    else {
      const m = NOTE.exec(t);
      if (!m) throw new Error(`Not a note: ${t}`);
      const len = m[3] ? Number(m[3]) : 1;
      if (m[2] === '_') close();
      else {
        const midi = midiOf(m[2]) + shift * 12;
        const n: Written = { beat, len, midi, force, tied: false };
        if (m[4]) n.swell = m[4] as Swell;
        const before = phrase[phrase.length - 1];
        if (m[1] && before && before.midi !== midi) n.slide = before.midi - midi;
        phrase.push(n);
      }
      beat += len;
    }
  }
  close();
  return out;
}

/** Holds chords, each voice moving as little as it can. `text` says how loud, as in `mp` or `f<`. */
function pad(text: string, chords: readonly Chord[], voices: number, around: number): Written[] {
  const [, level, swell] = /^([mpf]+)(<>|<|>)?$/.exec(text) ?? [];
  const force = FORCE[level] ?? FORCE.mp;
  const out: Written[] = [];
  let last: number[] = Array.from(
    { length: voices },
    (_, i) => around + (i - (voices - 1) / 2) * 5,
  );
  const held: (Written | undefined)[] = [];
  for (const c of chords) {
    const free = [...c.tones];
    const next = last.map((from, i) => {
      // Every note of the chord gets a voice before any is doubled.
      const from2 = from + (around + (i - (voices - 1) / 2) * 5 - from) * 0.15;
      const pool = free.length ? free : c.tones;
      const tone = pool.reduce((a, b) =>
        Math.abs(near(b, from2) - from2) < Math.abs(near(a, from2) - from2) ? b : a,
      );
      if (free.length) free.splice(free.indexOf(tone), 1);
      return Math.round(near(tone, Math.round(from2)));
    });
    next.sort((a, b) => a - b);
    next.forEach((midi, i) => {
      const before = held[i];
      // A voice that stays where it is does not breathe in again.
      if (before && !swell && before.midi === midi && before.len < 9) before.len += c.len;
      else {
        const n: Written = { beat: c.at, len: c.len, midi, force, tied: false };
        if (swell) n.swell = swell as Swell;
        out.push(n);
        held[i] = n;
      }
    });
    last = next;
  }
  return out;
}

const chordAt = (chords: readonly Chord[], beat: number): Chord =>
  chords.reduce((a, c) => (c.at <= beat + 1e-6 ? c : a));

/** Repeats a bar for as long as the chords go on: `r` root, `f` fifth, `o` octave, `_` rest. */
function bass(text: string, chords: readonly Chord[], beats: number, shift: number): Written[] {
  const list = tokens(text);
  let force = FORCE.mf;
  const out: Written[] = [];
  let beat = 0;
  while (beat < beats - 1e-6) {
    const before = beat;
    for (const t of list) {
      if (t in FORCE && !t.includes(':') && t !== 'f') {
        force = FORCE[t];
        continue;
      }
      const [name, l] = t.split(':');
      const len = l ? Number(l) : 1;
      if (name !== '_' && beat < beats - 1e-6) {
        const c = chordAt(chords, beat);
        const root = near(c.bass, 38 + shift * 12);
        const midi = name === 'o' ? root + 12 : name === 'f' ? root + 7 : root;
        const downbeat = Math.abs(beat - Math.round(beat)) < 0.01;
        out.push({ beat, len, midi, force: force * (downbeat ? 1 : 0.84), tied: false });
      }
      beat += len;
    }
    if (beat === before) break;
  }
  return out;
}

/** Broken chords. Each figure is the number of a string, counted up from the lowest that fits. */
function harp(
  text: string,
  chords: readonly Chord[],
  beats: number,
  meter: number,
  shift: number,
): Written[] {
  const [level, ...bars] = tokens(text);
  const out: Written[] = [];
  for (let b = 0; b * meter < beats; b++) {
    const row = bars[b % bars.length];
    const step = meter / row.length;
    [...row].forEach((ch, i) => {
      const n = parseInt(ch, 10);
      if (Number.isNaN(n)) return;
      const beat = b * meter + i * step;
      const c = chordAt(chords, beat);
      const low = near(c.bass, 45 + shift * 12);
      const above = [...new Set(c.tones.map((t) => (((t - low) % 12) + 12) % 12))].sort(
        (x, y) => x - y,
      );
      const midi = low + above[n % above.length] + 12 * Math.floor(n / above.length);
      out.push({ beat, len: 4, midi, force: FORCE[level] * (i === 0 ? 1.15 : 0.9), tied: false });
    });
  }
  return out;
}

const HITS: Record<string, number> = { X: 0.95, x: 0.62, o: 0.34, '.': 0 };
function drum(text: string, beats: number, meter: number): Written[] {
  const bars = tokens(text);
  const out: Written[] = [];
  for (let b = 0; b * meter < beats; b++) {
    const row = bars[b % bars.length];
    [...row].forEach((ch, i) => {
      if (HITS[ch])
        out.push({
          beat: b * meter + (i * meter) / row.length,
          len: 2,
          midi: 0,
          force: HITS[ch],
          tied: false,
        });
    });
  }
  return out;
}

const cached = new WeakMap<
  Piece,
  Map<string, { beats: number; chords: Chord[]; written: Written[][] }>
>();

/** One part of the form for every player, in beats. */
function read(
  piece: Piece,
  name: string,
): { beats: number; chords: Chord[]; written: Written[][] } {
  let known = cached.get(piece);
  if (!known) cached.set(piece, (known = new Map()));
  const old = known.get(name);
  if (old) return old;
  const chords = chordsOf(piece.chords[name], piece.meter);
  const beats = chords.reduce((n, c) => n + c.len, 0);
  const written = piece.parts.map((p) => {
    const text = p.play[name] ?? p.play['*'];
    if (!text) return [];
    switch (p.kind) {
      case 'line':
        return melody(text, p.shift ?? 0);
      case 'pad':
        return pad(text, chords, p.voices ?? 3, p.around ?? 60);
      case 'bass':
        return bass(text, chords, beats, p.shift ?? 0);
      case 'harp':
        return harp(text, chords, beats, piece.meter, p.shift ?? 0);
      case 'drum':
        return drum(text, beats, piece.meter);
    }
  });
  const made = { beats, chords, written };
  known.set(name, made);
  return made;
}

/** How early or late each kind of player is, and how unsure, in seconds. */
const HANDS: Record<Part['kind'], readonly [lag: number, stray: number]> = {
  line: [0.014, 0.016],
  pad: [-0.03, 0.03],
  bass: [0, 0.01],
  harp: [0.006, 0.013],
  drum: [0, 0.007],
};

/**
 * Plays a piece without end, bar by bar. Time gives way at the end of a phrase, no two players are
 * quite together, and nothing is as loud as it was the last time.
 */
export function* perform(piece: Piece, rng: Rng): Generator<Bar, never> {
  const beat = 60 / piece.bpm;
  let at = 0;
  for (;;) {
    const [name, cast = ''] = piece.form[at].split(':');
    const roles = cast.split('+');
    const { beats, written } = read(piece, name);
    const bars = Math.ceil(beats / piece.meter - 1e-6);
    // Leans forward in the middle of a phrase of four bars and holds back at its end.
    const starts = [0];
    for (let b = 0; b < bars; b++) {
      const k = b % 4;
      const held = b === bars - 1 ? 0.075 : k === 3 ? 0.035 : k === 1 ? -0.015 : 0;
      const pace = 1 + piece.free * (held + rng.range(-0.012, 0.012));
      starts.push(starts[b] + beat * piece.meter * pace);
    }
    const time = (b: number): number => {
      const i = Math.min(bars - 1, Math.floor(b / piece.meter + 1e-9));
      return starts[i] + (b / piece.meter - i) * (starts[i + 1] - starts[i]);
    };
    const out: Note[][] = Array.from({ length: bars }, () => []);
    piece.parts.forEach((p, part) => {
      if (p.role && !roles.includes(p.role)) return;
      const [lag, stray] = HANDS[p.kind];
      const mood = rng.range(0.93, 1.05);
      for (const n of written[part]) {
        const bar = Math.min(bars - 1, Math.floor(n.beat / piece.meter + 1e-9));
        const from = time(n.beat);
        out[bar].push({
          at: from - starts[bar] + lag + rng.range(-stray, stray),
          sec: time(n.beat + n.len) - from,
          midi: n.midi,
          force: Math.min(1, n.force * mood * rng.range(0.9, 1.08)),
          part,
          tied: n.tied,
          ...(n.swell && { swell: n.swell }),
          ...(n.slide && { slide: n.slide }),
        });
      }
    });
    for (let b = 0; b < bars; b++)
      yield {
        section: piece.form[at],
        n: b,
        sec: starts[b + 1] - starts[b],
        notes: out[b].sort((x, y) => x.at - y.at),
      };
    at++;
    if (at >= piece.form.length) at = piece.again;
  }
}

/** How much of a part is heard at this heat, from 0 to 1. */
export function presence(p: Part, heat: number): number {
  const [from, full] = p.heat ?? [0, 0];
  let k =
    from <= 0 && full <= 0
      ? 1
      : Math.max(0, Math.min(1, (heat - from) / Math.max(0.01, full - from)));
  if (p.until !== undefined) k *= Math.max(0, Math.min(1, (p.until + 0.12 - heat) / 0.12));
  return k * k * (3 - 2 * k);
}
