import { getMixer, type Mixer } from './engine';

/**
 * Every track is written here as text. One character is a sixteenth note:
 * a digit or letter is a step of the scale, `.` is silence.
 */
interface Track {
  bpm: number;
  /** Lowest note, as a MIDI number. */
  root: number;
  scale: number[];
  /** Scale steps of the chord in each bar. */
  chords: number[][];
  bass: string[];
  arp: string[];
  lead: string[];
  kick: string[];
  snare: string[];
  hat: string[];
  bassType: OscillatorType;
  arpType: OscillatorType;
  leadType: OscillatorType;
  mix: { pad: number; bass: number; arp: number; lead: number; drums: number };
}

const TRACKS = {
  menu: {
    bpm: 78,
    root: 45,
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [
      [0, 2, 4],
      [5, 7, 9],
      [3, 5, 7],
      [4, 6, 8],
    ],
    bass: ['0...............', '0.......0.......'],
    arp: ['0.2.4.7.9.7.4.2.', '0.2.4.7.b.9.7.4.'],
    lead: [
      '................',
      '................',
      '9.....8.7.......',
      '4.......6.......',
      '................',
      '................',
      'b.....9.7.......',
      '8.......9.......',
    ],
    kick: ['x...............'],
    snare: ['................'],
    hat: ['................'],
    bassType: 'triangle',
    arpType: 'triangle',
    leadType: 'sine',
    mix: { pad: 0.9, bass: 0.7, arp: 0.5, lead: 0.7, drums: 0.35 },
  },
  hell: {
    bpm: 138,
    root: 38,
    scale: [0, 1, 3, 5, 7, 8, 10],
    chords: [
      [0, 2, 4],
      [0, 2, 4],
      [1, 3, 5],
      [0, 2, 4],
      [5, 7, 9],
      [4, 6, 8],
      [1, 3, 5],
      [0, 2, 4],
    ],
    bass: ['0.00.00.0.00.070', '0.00.00.0.07.050'],
    arp: ['7...7..7....7...', '7..7..7.7..7..7.'],
    lead: [
      '................',
      '................',
      '................',
      '................',
      '7...8...7.4.....',
      '7...8...a.8.7...',
      '8...7...8.7.4...',
      '0.1.0...........',
      'b...a...8.7.....',
      '7...8...7.4.....',
      '8.8.7.7.4.4.1.1.',
      '0...............',
    ],
    kick: ['x...x...x...x.x.', 'x...x...x..xx...'],
    snare: ['....x.......x...', '....x.......x.xx'],
    hat: ['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
    bassType: 'sawtooth',
    arpType: 'sawtooth',
    leadType: 'square',
    mix: { pad: 0.45, bass: 1, arp: 0.32, lead: 0.5, drums: 0.9 },
  },
  heaven: {
    bpm: 126,
    root: 41,
    scale: [0, 2, 4, 6, 7, 9, 11],
    chords: [
      [0, 2, 4],
      [4, 6, 8],
      [5, 7, 9],
      [1, 3, 5],
      [0, 2, 4],
      [2, 4, 6],
      [5, 7, 9],
      [4, 6, 8],
    ],
    bass: ['0.....0.4.....0.', '0.....0.7...4...'],
    arp: ['7.9.b.e.b.9.7.9.', '7.b.9.e.b.g.e.b.'],
    lead: [
      '................',
      '................',
      '................',
      '................',
      'b.......9...8...',
      '9.......b.......',
      'c.....b.9.......',
      '8...9...b.......',
      'e.......d...b...',
      '9.......b.......',
      'c...b...9...7...',
      '8.......b.......',
    ],
    kick: ['x.......x.......', 'x.......x..x....'],
    snare: ['....x.......x...'],
    hat: ['..x...x...x...x.', '..x...x...x.x.x.'],
    bassType: 'triangle',
    arpType: 'triangle',
    leadType: 'triangle',
    mix: { pad: 0.8, bass: 0.9, arp: 0.55, lead: 0.85, drums: 0.55 },
  },
  arena: {
    bpm: 156,
    root: 40,
    scale: [0, 2, 3, 5, 7, 8, 11],
    chords: [
      [0, 2, 4],
      [5, 7, 9],
      [3, 5, 7],
      [4, 6, 8],
    ],
    bass: ['0.0.0.0.0.0.0.07', '0.0.0.0.0.0.4.07'],
    arp: ['7.9.b.9.e.b.9.7.', 'e.b.9.b.7.9.b.9.'],
    lead: [
      '7.....7.9...b...',
      'c...b...9.......',
      'a...9...7...9...',
      '8.....6.8...b...',
      '................',
      '................',
      '................',
      '................',
      'e.....e.d...b...',
      'c.......b.......',
      'a.a.9.9.7.7.9...',
      'b.......d.......',
    ],
    kick: ['x..x..x.x..x..x.', 'x..x..x.x.x.x.x.'],
    snare: ['....x.......x...', '....x.......x..x'],
    hat: ['x.x.x.x.x.x.x.x.', 'xxx.x.x.xxx.x.x.'],
    bassType: 'sawtooth',
    arpType: 'square',
    leadType: 'sawtooth',
    mix: { pad: 0.6, bass: 0.95, arp: 0.22, lead: 0.5, drums: 1 },
  },
  boss: {
    bpm: 150,
    root: 36,
    scale: [0, 1, 4, 5, 7, 8, 10],
    chords: [
      [0, 2, 4],
      [1, 3, 5],
      [0, 2, 4],
      [6, 8, 10],
    ],
    bass: ['0000..00.000..00', '0000..00.0007.51'],
    arp: ['7.8.7...b.a.8...', 'e...d...b...8.7.'],
    lead: ['7.......8.......', 'a...8...7.......', '7.......b.......', 'a.8.7.5.4.......'],
    kick: ['x.x...x.x.x...x.', 'x.x...x.x.x.xxxx'],
    snare: ['....x.......x...'],
    hat: ['x.x.x.x.x.x.x.x.'],
    bassType: 'sawtooth',
    arpType: 'square',
    leadType: 'sawtooth',
    mix: { pad: 0.6, bass: 1, arp: 0.2, lead: 0.45, drums: 1 },
  },
} satisfies Record<string, Track>;

export type TrackId = keyof typeof TRACKS;

const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);
const stepOf = (c: string): number => (c === '.' ? -1 : parseInt(c, 36));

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
        old.gain.setTargetAtTime(0.0001, now, 0.25);
        window.setTimeout(() => old.disconnect(), 2500);
      }
      this.bus = m.ctx.createGain();
      this.bus.connect(m.music);
      this.bus.connect(m.wet);
      this.current = this.wanted;
      this.step = 0;
      this.next = now + 0.08;
    }
    if (!this.current) return;
    // After the tab was hidden, picks up from now and does not rush to catch up.
    if (this.next < now - 0.3) this.next = now + 0.05;
    const track: Track = TRACKS[this.current];
    const dt = 60 / track.bpm / 4;
    while (this.next < now + 0.16) {
      this.schedule(m, track, this.step, this.next, dt);
      this.step++;
      this.next += dt;
    }
  }

  private schedule(m: Mixer, k: Track, step: number, t: number, dt: number): void {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const out = this.bus!;
    const chord = k.chords[bar % k.chords.length];
    const note = (deg: number, octave: number): number => {
      const n = k.scale.length;
      return hz(k.root + octave * 12 + k.scale[((deg % n) + n) % n] + 12 * Math.floor(deg / n));
    };
    const at = (rows: string[]): string => rows[bar % rows.length][s];

    if (s === 0) for (const d of chord) this.pad(m, out, note(d, 1), t, dt * 16, 0.045 * k.mix.pad);
    const b = stepOf(at(k.bass));
    if (b >= 0)
      this.pluck(m, out, k.bassType, note(chord[0] + b, 0), t, dt * 1.8, 0.24 * k.mix.bass, 520);
    const a = stepOf(at(k.arp));
    if (a >= 0)
      this.pluck(m, out, k.arpType, note(chord[0] + a, 1), t, dt * 2.4, 0.11 * k.mix.arp, 2600);
    // The melody rests for the first pass so that it has room to arrive.
    const l = stepOf(at(k.lead));
    if (l >= 0) this.lead(m, out, k.leadType, note(l, 2), t, dt * 5, 0.1 * k.mix.lead);

    const d = k.mix.drums;
    if (at(k.kick) === 'x') this.drum(m, out, t, 130, 44, 0.16, 0.5 * d);
    if (at(k.snare) === 'x') {
      this.hiss(m, out, t, 0.13, 1900, 0.24 * d);
      this.drum(m, out, t, 230, 140, 0.08, 0.16 * d);
    }
    if (at(k.hat) === 'x') this.hiss(m, out, t, 0.035, 8000, 0.09 * d);
  }

  private pad(m: Mixer, out: AudioNode, f: number, t: number, len: number, vol: number): void {
    const g = m.ctx.createGain();
    const lp = m.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.linearRampToValueAtTime(1300, t + len * 0.5);
    lp.frequency.linearRampToValueAtTime(600, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + len * 0.25);
    g.gain.linearRampToValueAtTime(0.0001, t + len * 1.15);
    for (const cents of [-9, 7]) {
      const o = m.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = cents;
      o.connect(lp);
      o.start(t);
      o.stop(t + len * 1.2);
    }
    lp.connect(g).connect(out);
  }

  private pluck(
    m: Mixer,
    out: AudioNode,
    type: OscillatorType,
    f: number,
    t: number,
    len: number,
    vol: number,
    cut: number,
  ): void {
    const o = m.ctx.createOscillator();
    const lp = m.ctx.createBiquadFilter();
    const g = m.ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    lp.type = 'lowpass';
    lp.Q.value = 4;
    lp.frequency.setValueAtTime(cut * 2.4, t);
    lp.frequency.exponentialRampToValueAtTime(cut * 0.6, t + len);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(lp).connect(g).connect(out);
    o.start(t);
    o.stop(t + len + 0.02);
  }

  private lead(
    m: Mixer,
    out: AudioNode,
    type: OscillatorType,
    f: number,
    t: number,
    len: number,
    vol: number,
  ): void {
    const o = m.ctx.createOscillator();
    const wob = m.ctx.createOscillator();
    const depth = m.ctx.createGain();
    const lp = m.ctx.createBiquadFilter();
    const g = m.ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    wob.frequency.value = 5.5;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(f * 0.012, t + len * 0.7);
    wob.connect(depth).connect(o.frequency);
    lp.type = 'lowpass';
    lp.frequency.value = 2800;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(lp).connect(g).connect(out);
    for (const n of [o, wob]) {
      n.start(t);
      n.stop(t + len + 0.02);
    }
  }

  private drum(
    m: Mixer,
    out: AudioNode,
    t: number,
    f0: number,
    f1: number,
    len: number,
    vol: number,
  ): void {
    const o = m.ctx.createOscillator();
    const g = m.ctx.createGain();
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.6);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + len + 0.02);
  }

  private hiss(m: Mixer, out: AudioNode, t: number, len: number, cut: number, vol: number): void {
    const s = m.ctx.createBufferSource();
    const f = m.ctx.createBiquadFilter();
    const g = m.ctx.createGain();
    s.buffer = m.noise;
    f.type = 'highpass';
    f.frequency.value = cut;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(out);
    s.start(t, (t * 3.7) % 0.9);
    s.stop(t + len + 0.02);
  }
}

export const music = new Player();
