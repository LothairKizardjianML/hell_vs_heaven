import { getMixer, type Mixer } from './engine';

/**
 * A small orchestra. Every piece is written here as text: one character is a sixteenth note, a
 * digit or letter is a step of the scale, `.` lets the last note ring and `-` is a rest. Each row is
 * a bar, and every part loops over its own number of rows, so long pieces come from short ones.
 */
interface Track {
  bpm: number;
  /** Lowest note, as a MIDI number. */
  root: number;
  scale: number[];
  /** Scale steps of the chord in each bar. */
  chords: number[][];
  /** Which bars the choir sings in, one character per bar. */
  choir: string;
  /** How open the choir sings: 0 is a hum, 1 a full "ah". */
  open: number;
  /** Cellos and basses, counted from the chord. */
  bass: string[];
  /** Short repeated strings, counted from the chord. */
  bows: string[];
  /** Plucked harp, counted from the chord. */
  harp: string[];
  /** The tune, counted from the scale. */
  lead: string[];
  /** Who has the tune. */
  voice: 'soprano' | 'cello' | 'horns';
  bell: string[];
  /** War drums: `x` is a heavy stroke, `o` a light one. */
  drums: string[];
  mix: {
    strings: number;
    choir: number;
    bass: number;
    bows: number;
    harp: number;
    lead: number;
    bell: number;
    drums: number;
  };
}

const REST = ['-...............'];
const NONE = ['................'];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
/** Natural minor with a raised seventh, which pulls hard towards home. */
const HARMONIC = [0, 2, 3, 5, 7, 8, 11];
/** The lowered second step makes this one sound cursed. */
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 11];

const I = [0, 2, 4];
const II = [1, 3, 5];
const III = [2, 4, 6];
const IV = [3, 5, 7];
const V = [4, 6, 8];
const VI = [5, 7, 9];
const VII = [6, 8, 10];

const TRACKS = {
  // A lone voice in an empty cathedral.
  menu: {
    bpm: 54,
    root: 38,
    scale: HARMONIC,
    chords: [I, VI, IV, V, I, IV, V, I],
    choir: '....xxxxxxxxxxxx',
    open: 0.35,
    bass: ['0...............'],
    bows: NONE,
    harp: ['0...2...4...7...', '7...4...2...4...'],
    lead: [
      ...REST,
      ...REST,
      ...REST,
      ...REST,
      ...REST,
      ...REST,
      ...REST,
      ...REST,
      '4.......7...8...',
      '9.......8...7...',
      '7.......5.......',
      '6...........4...',
      '7...9...b.......',
      'a.......9...8...',
      '8.......6.......',
      '7...............',
    ],
    voice: 'soprano',
    bell: ['7...............', ...NONE, ...NONE, ...NONE],
    drums: NONE,
    mix: {
      strings: 0.8,
      choir: 0.7,
      bass: 0.7,
      bows: 0,
      harp: 0.6,
      lead: 0.9,
      bell: 0.7,
      drums: 0,
    },
  },
  // Something large breathes under the keep.
  hell: {
    bpm: 66,
    root: 37,
    scale: PHRYGIAN,
    chords: [I, I, II, I, VI, IV, II, I],
    choir: '....xx.x..xxxxxx',
    open: 0.15,
    bass: ['0.......0...0...', '0.......0.....1.'],
    bows: ['................', '................', '0.0.0.0.1.1.0.0.', '0.0.0.0.0.0.0.0.'],
    harp: NONE,
    lead: [
      ...REST,
      ...REST,
      ...REST,
      ...REST,
      '4.......5...4...',
      '3...........1...',
      '1.......3...1...',
      '0...............',
      '7.......8...7...',
      '5...........4...',
      '5...3...1.......',
      '0...............',
    ],
    voice: 'cello',
    bell: [
      '0...............',
      ...NONE,
      ...NONE,
      ...NONE,
      ...NONE,
      ...NONE,
      '1.......0.......',
      ...NONE,
    ],
    drums: ['x.........o.o...', '................', 'x.........o.x...', '..........o.o.oo'],
    mix: {
      strings: 0.6,
      choir: 0.7,
      bass: 1,
      bows: 0.45,
      harp: 0,
      lead: 0.95,
      bell: 0.55,
      drums: 0.7,
    },
  },
  // Glory remembered, not felt.
  heaven: {
    bpm: 66,
    root: 41,
    scale: MINOR,
    chords: [VI, VII, I, III, VI, VII, V, I],
    choir: 'xxxx....xxxxxxxx',
    open: 0.6,
    bass: ['0...............', '0.......4.......'],
    bows: NONE,
    harp: ['0.2.4.7.9.7.4.2.', '0.2.4.7.b.9.7.4.'],
    lead: [
      ...REST,
      ...REST,
      ...REST,
      ...REST,
      '9.......b...a...',
      'a.......8.......',
      '7...8...9...8...',
      '7.......4.......',
      'c.......b...9...',
      'a...b...8.......',
      '8...9...a.......',
      'b.......9...7...',
    ],
    voice: 'soprano',
    bell: [...NONE, ...NONE, '7...............', ...NONE],
    drums: [...NONE, ...NONE, ...NONE, '........o...o.o.'],
    mix: {
      strings: 0.8,
      choir: 0.7,
      bass: 0.7,
      bows: 0,
      harp: 0.75,
      lead: 0.7,
      bell: 0.6,
      drums: 0.45,
    },
  },
  // The duel: driven strings, horns, full choir.
  arena: {
    bpm: 104,
    root: 36,
    scale: HARMONIC,
    chords: [I, I, VI, VI, IV, IV, V, V],
    choir: '....xxxxxxxx....xxxxxxxx',
    open: 1,
    bass: ['0.......0...0...', '0.......0...4...'],
    bows: ['0.000.000.000.20', '0.000.000.004.20'],
    harp: NONE,
    lead: [
      ...REST,
      ...REST,
      ...REST,
      ...REST,
      '7.......8...9...',
      '7...........4...',
      '9.......a...b...',
      '9...........7...',
      'a.......b...c...',
      'a...........9...',
      '8.......9...8...',
      '6...............',
      'b.......9...7...',
      'c...........b...',
      'c.......b...a...',
      '9...........c...',
      'a.......9...8...',
      '7...8...a...c...',
      'b.......8.......',
      '6.......8.......',
    ],
    voice: 'horns',
    bell: ['7...............', ...NONE, ...NONE, ...NONE, ...NONE, ...NONE, ...NONE, ...NONE],
    drums: ['x..o..x...o.o...', 'x..o..x...x.o.oo'],
    mix: {
      strings: 0.7,
      choir: 0.9,
      bass: 0.9,
      bows: 0.8,
      harp: 0,
      lead: 0.8,
      bell: 0.7,
      drums: 1,
    },
  },
  // Slower and heavier than the duel. It has all the time in the world.
  boss: {
    bpm: 84,
    root: 35,
    scale: PHRYGIAN,
    chords: [I, II, I, VI, IV, II, V, I],
    choir: 'xxxxxxxx',
    open: 0.9,
    bass: ['0.....0.0...0...', '0.....0.0.1.0...'],
    bows: ['0.0.0.000.0.0.00', '0.0.0.000.2.1.00'],
    harp: NONE,
    lead: [
      '7.......8.......',
      '8...7...5.......',
      '7.......b.......',
      'c...b...9.......',
      'a.......9...8...',
      '8.......7...5...',
      '6.......8...b...',
      '7...............',
    ],
    voice: 'horns',
    bell: ['0...............', ...NONE, '0...............', ...NONE],
    drums: ['x.....x.x...o.o.', 'x.....x.x.o.oooo'],
    mix: { strings: 0.6, choir: 1, bass: 1, bows: 0.7, harp: 0, lead: 0.8, bell: 0.8, drums: 1 },
  },
} satisfies Record<string, Track>;

export type TrackId = keyof typeof TRACKS;

const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** A note in a part, and how many steps pass before the next one. */
function noteAt(rows: string[], bar: number, s: number): { step: number; len: number } | null {
  const step = parseInt(rows[bar % rows.length][s], 36);
  if (Number.isNaN(step)) return null;
  let len = 1;
  while (len < 32) {
    const at = s + len;
    if (rows[(bar + (at >> 4)) % rows.length][at & 15] !== '.') break;
    len++;
  }
  return { step, len };
}

/** Rises, holds and falls. All times in seconds. */
function envelope(
  g: GainNode,
  t: number,
  vol: number,
  rise: number,
  len: number,
  fall: number,
): void {
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(rise, len * 0.8));
  g.gain.setValueAtTime(vol, t + len);
  g.gain.linearRampToValueAtTime(0, t + len + fall);
}

type Colour = (hz: number) => number;

/**
 * Tones are drawn once per pitch with their colour built in. Filtering every note while it sounds
 * would cost many times more.
 */
const waves = new WeakMap<BaseAudioContext, Map<string, PeriodicWave>>();
function wave(m: Mixer, f: number, name: string, colour: Colour): PeriodicWave {
  let known = waves.get(m.ctx);
  if (!known) waves.set(m.ctx, (known = new Map()));
  const key = `${name}${f.toFixed(1)}`;
  let w = known.get(key);
  if (!w) {
    const n = Math.max(3, Math.min(80, Math.floor(7000 / f)));
    const sin = new Float32Array(n + 1);
    // Partials start at scattered moments, which keeps the tone from buzzing.
    const cos = new Float32Array(n + 1);
    for (let i = 1; i <= n; i++) {
      const a = colour(f * i) / i;
      sin[i] = a * Math.cos(i * i * 1.7);
      cos[i] = a * Math.sin(i * i * 1.7);
    }
    known.set(key, (w = m.ctx.createPeriodicWave(cos, sin)));
  }
  return w;
}

/** Several slightly mistuned players on one note. */
function section(
  m: Mixer,
  to: AudioNode,
  w: PeriodicWave,
  f: number,
  t: number,
  end: number,
  cents: readonly number[],
  vibrato = 0,
): void {
  let depth: GainNode | null = null;
  if (vibrato) {
    const wob = m.ctx.createOscillator();
    depth = m.ctx.createGain();
    wob.frequency.value = 5.1;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(vibrato, t + Math.min(0.9, (end - t) * 0.6));
    wob.connect(depth);
    wob.start(t);
    wob.stop(end);
  }
  for (const c of cents) {
    const o = m.ctx.createOscillator();
    o.setPeriodicWave(w);
    o.frequency.value = f;
    o.detune.automationRate = 'k-rate';
    o.detune.value = c;
    if (depth) depth.connect(o.detune);
    o.connect(to);
    o.start(t);
    o.stop(end);
  }
}

/** Lets low partials through and fades the ones above `cut`. */
const below =
  (cut: number): Colour =>
  (h) =>
    1 / (1 + Math.pow(h / cut, 4));

function strings(m: Mixer, out: AudioNode, f: number, t: number, len: number, vol: number): void {
  const g = m.ctx.createGain();
  envelope(g, t, vol, len * 0.35, len, 1);
  section(m, g, wave(m, f, 'strings', below(1100)), f, t, t + len + 1, [-8, 7]);
  g.connect(out);
}

/** The throat of each vowel, from a closed "oo" to an open "ah": pitch, width, strength. */
const OO = [
  [330, 90, 1],
  [760, 130, 0.35],
  [2300, 260, 0.06],
];
const AH = [
  [680, 150, 1],
  [1120, 190, 0.6],
  [2650, 320, 0.2],
];
const vowel =
  (open: number): Colour =>
  (h) => {
    let a = 0.12 * below(900)(h);
    OO.forEach((o, i) => {
      const [c, w, v] = o.map((q, j) => q + (AH[i][j] - q) * open);
      a += v / (1 + Math.pow((h - c) / w, 2));
    });
    return a;
  };

function sing(
  m: Mixer,
  out: AudioNode,
  f: number,
  t: number,
  len: number,
  vol: number,
  open: number,
  solo: boolean,
): void {
  const g = m.ctx.createGain();
  const fall = solo ? 0.5 : 1.1;
  envelope(g, t, vol, solo ? 0.18 : 0.7, len, fall);
  const w = wave(m, f, `v${open}`, vowel(open));
  section(m, g, w, f, t, t + len + fall, solo ? [-3, 4] : [-13, 1, 12], solo ? 22 : 0);
  g.connect(out);
}

function cello(m: Mixer, out: AudioNode, f: number, t: number, len: number, vol: number): void {
  const g = m.ctx.createGain();
  envelope(g, t, vol, 0.14, len, 0.35);
  const w = wave(m, f, 'cello', below(Math.min(1300, f * 5)));
  section(m, g, w, f, t, t + len + 0.35, [-4, 5], 16);
  g.connect(out);
}

/** Horns open up as they are blown: a bright tone swells over a round one, then sinks back. */
function horns(m: Mixer, out: AudioNode, f: number, t: number, len: number, vol: number): void {
  const round = m.ctx.createGain();
  const bright = m.ctx.createGain();
  envelope(round, t, vol, 0.07, len * 0.94, 0.3);
  bright.gain.setValueAtTime(0, t);
  bright.gain.linearRampToValueAtTime(vol * 0.8, t + 0.16);
  bright.gain.linearRampToValueAtTime(0, t + len);
  section(m, round, wave(m, f, 'round', below(f * 2)), f, t, t + len + 0.3, [-7, 6], 7);
  section(m, bright, wave(m, f, 'bright', below(f * 6)), f, t, t + len, [2]);
  round.connect(out);
  bright.connect(out);
}

function bow(m: Mixer, out: AudioNode, f: number, t: number, len: number, vol: number): void {
  const g = m.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.018);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  section(m, g, wave(m, f, 'bow', below(1900)), f, t, t + len, [-6, 6]);
  g.connect(out);
}

/** Pure tones that die away, each at its own pace: `[pitch, strength, seconds]`. */
function struck(
  m: Mixer,
  out: AudioNode,
  f: number,
  t: number,
  vol: number,
  parts: number[][],
): void {
  for (const [ratio, level, len] of parts) {
    const o = m.ctx.createOscillator();
    const g = m.ctx.createGain();
    o.frequency.value = f * ratio;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * level, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + len);
  }
}

const HARP = [
  [1, 1, 1.7],
  [2, 0.35, 0.9],
  [3, 0.14, 0.5],
];
const BELL = [
  [0.5, 0.5, 5],
  [1, 1, 4],
  [1.19, 0.55, 3],
  [1.5, 0.3, 2.4],
  [2, 0.45, 2],
  [2.74, 0.22, 1.2],
  [4.07, 0.1, 0.6],
];

function drum(m: Mixer, out: AudioNode, t: number, heavy: boolean, vol: number): void {
  const len = heavy ? 1.1 : 0.5;
  const o = m.ctx.createOscillator();
  const g = m.ctx.createGain();
  o.frequency.setValueAtTime(heavy ? 118 : 150, t);
  o.frequency.exponentialRampToValueAtTime(heavy ? 46 : 78, t + 0.12);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len);
  // The stick on the skin.
  const s = m.ctx.createBufferSource();
  const lp = m.ctx.createBiquadFilter();
  const n = m.ctx.createGain();
  s.buffer = m.noise;
  lp.type = 'lowpass';
  lp.frequency.value = heavy ? 700 : 1300;
  n.gain.setValueAtTime(vol * 0.6, t);
  n.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  s.connect(lp).connect(n).connect(out);
  s.start(t, (t * 3.7) % 0.8);
  s.stop(t + 0.13);
}

/** Schedules everything that starts on one sixteenth note. */
export function playStep(m: Mixer, out: AudioNode, id: TrackId, step: number, t: number): void {
  const k: Track = TRACKS[id];
  const { mix } = k;
  const dt = 60 / k.bpm / 4;
  const bar = Math.floor(step / 16);
  const s = step % 16;
  const chord = k.chords[bar % k.chords.length];
  const pitch = (deg: number, octave: number): number => {
    const n = k.scale.length;
    return hz(k.root + octave * 12 + k.scale[deg % n] + 12 * Math.floor(deg / n));
  };

  if (s === 0) {
    const len = dt * 16;
    for (const d of chord) strings(m, out, pitch(d, 1), t, len, 0.05 * mix.strings);
    if (k.choir[bar % k.choir.length] === 'x') {
      // The upper voices stay close together instead of leaping with the chord.
      for (const d of chord) {
        const deg = d > 6 ? d - 7 : d;
        sing(m, out, pitch(deg, 2), t, len, 0.1 * mix.choir, k.open, false);
      }
      sing(m, out, pitch(chord[0] % 7, 1), t, len, 0.12 * mix.choir, k.open, false);
    }
  }
  const b = noteAt(k.bass, bar, s);
  if (b) {
    const f = pitch((chord[0] % 7) + b.step, 0);
    cello(m, out, f, t, dt * b.len * 0.95, 0.2 * mix.bass);
  }
  const w = noteAt(k.bows, bar, s);
  if (w) bow(m, out, pitch((chord[0] % 7) + w.step, 1), t, dt * 1.7, 0.13 * mix.bows);
  const h = noteAt(k.harp, bar, s);
  if (h) struck(m, out, pitch((chord[0] % 7) + h.step, 1), t, 0.09 * mix.harp, HARP);
  const l = noteAt(k.lead, bar, s);
  if (l) {
    const len = dt * l.len * 0.96;
    if (k.voice === 'soprano') sing(m, out, pitch(l.step, 2), t, len, 0.17 * mix.lead, 0.7, true);
    else if (k.voice === 'cello') cello(m, out, pitch(l.step, 1), t, len, 0.16 * mix.lead);
    else horns(m, out, pitch(l.step, 1), t, len, 0.1 * mix.lead);
  }
  const g = noteAt(k.bell, bar, s);
  if (g) struck(m, out, pitch(g.step, 1), t, 0.09 * mix.bell, BELL);
  const d = k.drums[bar % k.drums.length][s];
  if (d === 'x' || d === 'o') drum(m, out, t, d === 'x', (d === 'x' ? 0.55 : 0.26) * mix.drums);
}

export const stepTime = (id: TrackId): number => 60 / TRACKS[id].bpm / 4;

class Player {
  private wanted: TrackId | null = null;
  private current: TrackId | null = null;
  private bus: GainNode | null = null;
  private step = 0;
  private next = 0;
  private timer = 0;

  play(id: TrackId): void {
    this.wanted = id;
    if (!this.timer) this.timer = window.setInterval(() => this.tick(), 40);
  }

  private tick(): void {
    const m = getMixer();
    if (!m || m.ctx.state !== 'running') return;
    const now = m.ctx.currentTime;
    if (this.current !== this.wanted) {
      // Fades the old track out while the new one starts.
      const old = this.bus;
      if (old) {
        old.gain.setTargetAtTime(0, now, 0.6);
        window.setTimeout(() => old.disconnect(), 5000);
      }
      this.bus = m.ctx.createGain();
      this.bus.gain.value = 0.7;
      this.bus.connect(m.music);
      this.bus.connect(m.hall);
      this.current = this.wanted;
      this.step = 0;
      this.next = now + 0.12;
    }
    if (!this.current || !this.bus) return;
    // After the tab was hidden, picks up from now and does not rush to catch up.
    if (this.next < now - 0.3) this.next = now + 0.05;
    while (this.next < now + 0.16) {
      playStep(m, this.bus, this.current, this.step, this.next);
      this.step++;
      this.next += stepTime(this.current);
    }
  }
}

export const music = new Player();
