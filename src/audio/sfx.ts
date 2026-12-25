import { getMixer, type Mixer } from './engine';

interface Tone {
  type?: OscillatorType;
  from: number;
  to?: number;
  time: number;
  vol?: number;
  at?: number;
  attack?: number;
}

interface Hiss {
  time: number;
  vol?: number;
  at?: number;
  filter?: BiquadFilterType;
  from: number;
  to?: number;
  q?: number;
}

class Voice {
  constructor(
    private readonly m: Mixer,
    private readonly out: AudioNode,
    private readonly t0: number,
    private readonly pitch: number,
  ) {}

  tone({ type = 'square', from, to = from, time, vol = 0.2, at = 0, attack = 0.004 }: Tone): this {
    const { ctx } = this.m;
    const t = this.t0 + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from * this.pitch, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to * this.pitch), t + time);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + time);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + time + 0.02);
    return this;
  }

  hiss({ time, vol = 0.2, at = 0, filter = 'bandpass', from, to = from, q = 1 }: Hiss): this {
    const { ctx } = this.m;
    const t = this.t0 + at;
    const s = ctx.createBufferSource();
    s.buffer = this.m.noise;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + time);
    s.connect(f).connect(g).connect(this.out);
    s.start(t, (t * 7.3) % 0.9);
    s.stop(t + time + 0.02);
    return this;
  }

  notes(freqs: number[], gap: number, time: number, type: OscillatorType, vol: number): this {
    freqs.forEach((f, i) => this.tone({ type, from: f, time, vol, at: i * gap }));
    return this;
  }
}

const SOUNDS = {
  jump: (v) => v.tone({ from: 210, to: 430, time: 0.11, vol: 0.09 }),
  airjump: (v) =>
    v
      .tone({ from: 320, to: 700, time: 0.13, vol: 0.09 })
      .hiss({ time: 0.14, from: 900, to: 2600, vol: 0.1 }),
  land: (v) => v.hiss({ time: 0.09, filter: 'lowpass', from: 420, to: 120, vol: 0.28 }),
  creak: (v) =>
    v
      .tone({ type: 'sawtooth', from: 95, to: 150, time: 0.22, vol: 0.09 })
      .hiss({ time: 0.12, from: 700, to: 300, vol: 0.16, q: 3 }),
  collapse: (v) =>
    v
      .hiss({ time: 0.34, filter: 'lowpass', from: 1500, to: 120, vol: 0.42 })
      .notes([150, 110, 82], 0.05, 0.14, 'triangle', 0.2),
  dash: (v) => v.hiss({ time: 0.19, from: 2600, to: 500, vol: 0.26, q: 2 }),
  swing: (v) => v.hiss({ time: 0.1, from: 1300, to: 3400, vol: 0.12, q: 2.5 }),
  bigswing: (v) =>
    v
      .hiss({ time: 0.2, from: 500, to: 1900, vol: 0.24, q: 2 })
      .tone({ type: 'triangle', from: 150, to: 70, time: 0.18, vol: 0.12 }),
  hit: (v) =>
    v
      .hiss({ time: 0.08, from: 1900, to: 500, vol: 0.4 })
      .tone({ from: 260, to: 90, time: 0.09, vol: 0.18 }),
  bighit: (v) =>
    v
      .hiss({ time: 0.2, filter: 'lowpass', from: 3400, to: 200, vol: 0.6 })
      .tone({ type: 'sine', from: 170, to: 42, time: 0.28, vol: 0.55 })
      .tone({ type: 'sawtooth', from: 300, to: 60, time: 0.12, vol: 0.16 }),
  crit: (v) =>
    v
      .tone({ type: 'triangle', from: 1500, to: 2300, time: 0.14, vol: 0.16 })
      .tone({ from: 900, to: 1800, time: 0.08, vol: 0.06 }),
  burn: (v) => v.hiss({ time: 0.1, from: 2400, to: 900, vol: 0.06 }),
  rupture: (v) =>
    v
      .hiss({ time: 0.5, filter: 'lowpass', from: 3200, to: 60, vol: 0.55 })
      .tone({ type: 'sawtooth', from: 110, to: 30, time: 0.42, vol: 0.3 }),
  mark: (v) => v.tone({ type: 'sine', from: 1175, time: 0.3, vol: 0.09 }),
  mark2: (v) => v.notes([1175, 1480], 0.05, 0.34, 'sine', 0.09),
  verdict: (v) =>
    v
      .notes([392, 587, 784, 1175], 0.01, 0.8, 'sine', 0.12)
      .hiss({ time: 0.3, filter: 'highpass', from: 2600, to: 6000, vol: 0.2 }),
  ward: (v) => v.notes([784, 988], 0.06, 0.36, 'sine', 0.08),
  block: (v) => v.notes([880, 1320, 1760], 0.02, 0.22, 'triangle', 0.14),
  shield: (v) => v.tone({ type: 'sine', from: 300, to: 520, time: 0.1, vol: 0.12 }),
  guard: (v) =>
    v
      .tone({ type: 'triangle', from: 520, to: 260, time: 0.14, vol: 0.24 })
      .hiss({ time: 0.07, from: 1500, to: 700, vol: 0.16 }),
  parry: (v) =>
    v
      .notes([1175, 1760, 2349], 0.025, 0.34, 'triangle', 0.2)
      .hiss({ time: 0.12, filter: 'highpass', from: 5000, vol: 0.14 }),
  shatter: (v) =>
    v
      .hiss({ time: 0.5, filter: 'highpass', from: 2400, to: 7000, vol: 0.4 })
      .notes([1568, 1245, 988, 740, 523], 0.045, 0.26, 'square', 0.08)
      .tone({ type: 'sine', from: 150, to: 40, time: 0.4, vol: 0.4 }),
  reflect: (v) => v.tone({ type: 'triangle', from: 700, to: 2100, time: 0.16, vol: 0.2 }),
  fire: (v) =>
    v
      .hiss({ time: 0.3, filter: 'lowpass', from: 2600, to: 300, vol: 0.32 })
      .tone({ type: 'sawtooth', from: 190, to: 80, time: 0.22, vol: 0.12 }),
  holy: (v) =>
    v
      .notes([784, 1175, 1568], 0.03, 0.3, 'triangle', 0.11)
      .hiss({ time: 0.2, from: 4000, to: 7000, vol: 0.05 }),
  arrow: (v) =>
    v
      .hiss({ time: 0.12, from: 3500, to: 1400, vol: 0.16, q: 4 })
      .tone({ type: 'triangle', from: 620, to: 340, time: 0.08, vol: 0.1 }),
  chain: (v) =>
    v
      .notes([1200, 900, 1300, 1000, 1400], 0.025, 0.05, 'square', 0.05)
      .hiss({ time: 0.14, from: 3000, vol: 0.1 }),
  explode: (v) =>
    v
      .hiss({ time: 0.42, filter: 'lowpass', from: 2200, to: 70, vol: 0.6 })
      .tone({ type: 'sine', from: 120, to: 34, time: 0.36, vol: 0.45 }),
  holyburst: (v) =>
    v
      .notes([523, 784, 1047, 1568], 0.012, 0.42, 'triangle', 0.13)
      .hiss({ time: 0.34, filter: 'highpass', from: 3000, to: 900, vol: 0.18 }),
  quake: (v) =>
    v
      .hiss({ time: 0.34, filter: 'lowpass', from: 480, to: 50, vol: 0.75 })
      .tone({ type: 'sine', from: 78, to: 30, time: 0.34, vol: 0.5 }),
  bolt: (v) =>
    v
      .hiss({ time: 0.24, filter: 'highpass', from: 1400, to: 4000, vol: 0.34 })
      .tone({ type: 'sawtooth', from: 1400, to: 90, time: 0.16, vol: 0.14 }),
  warn: (v) =>
    v
      .tone({ from: 660, time: 0.05, vol: 0.05 })
      .tone({ from: 880, time: 0.07, vol: 0.05, at: 0.06 }),
  kill: (v) =>
    v
      .tone({ from: 420, to: 60, time: 0.24, vol: 0.14 })
      .hiss({ time: 0.22, from: 1200, to: 200, vol: 0.28 }),
  bosskill: (v) =>
    v
      .hiss({ time: 1.3, filter: 'lowpass', from: 4000, to: 60, vol: 0.7 })
      .tone({ type: 'sawtooth', from: 220, to: 28, time: 1.2, vol: 0.28 })
      .notes([392, 523, 659, 784], 0.14, 0.5, 'triangle', 0.16),
  ko: (v) =>
    v
      .hiss({ time: 0.9, filter: 'lowpass', from: 6000, to: 80, vol: 0.8 })
      .tone({ type: 'sine', from: 240, to: 28, time: 0.8, vol: 0.6 })
      .tone({ type: 'sawtooth', from: 1200, to: 60, time: 0.5, vol: 0.16 }),
  down: (v) => v.notes([330, 262, 208, 165], 0.13, 0.28, 'sawtooth', 0.12),
  respawn: (v) => v.notes([262, 392, 523, 784], 0.06, 0.24, 'triangle', 0.15),
  xp: (v) => v.tone({ type: 'triangle', from: 1100, to: 1500, time: 0.05, vol: 0.07 }),
  coin: (v) =>
    v
      .tone({ from: 1320, time: 0.04, vol: 0.05 })
      .tone({ from: 1760, time: 0.09, vol: 0.05, at: 0.04 }),
  heart: (v) => v.notes([523, 784], 0.07, 0.16, 'triangle', 0.16),
  levelup: (v) =>
    v
      .notes([523, 659, 784, 1047, 1319], 0.06, 0.32, 'triangle', 0.16)
      .notes([523, 1047], 0.12, 0.2, 'square', 0.03),
  pick: (v) => v.notes([659, 988, 1319], 0.045, 0.2, 'triangle', 0.16),
  clear: (v) => v.notes([392, 523, 659, 784], 0.09, 0.4, 'triangle', 0.15),
  chest: (v) =>
    v
      .hiss({ time: 0.12, from: 700, to: 300, vol: 0.2 })
      .notes([587, 740, 880, 1175], 0.07, 0.3, 'triangle', 0.15),
  door: (v) =>
    v
      .hiss({ time: 0.5, from: 300, to: 2400, vol: 0.2, q: 2 })
      .tone({ type: 'sine', from: 140, to: 420, time: 0.45, vol: 0.2 }),
  heal: (v) => v.notes([659, 880], 0.05, 0.16, 'sine', 0.1),
  lava: (v) =>
    v
      .hiss({ time: 0.4, from: 3200, to: 500, vol: 0.4 })
      .tone({ type: 'sawtooth', from: 220, to: 90, time: 0.2, vol: 0.14 }),
  ledge: (v) => v.tone({ from: 340, to: 240, time: 0.05, vol: 0.09 }),
  charge: (v) => v.tone({ type: 'triangle', from: 880, to: 1760, time: 0.12, vol: 0.16 }),
  spawn: (v) => v.tone({ type: 'sawtooth', from: 90, to: 260, time: 0.3, vol: 0.1 }),
  soul: (v) =>
    v
      .notes([440, 523, 659, 880, 1047], 0.13, 0.7, 'sine', 0.13)
      .tone({ type: 'triangle', from: 220, to: 330, time: 1.1, vol: 0.1 }),
  soulhit: (v) => v.tone({ type: 'sine', from: 1250, to: 640, time: 0.16, vol: 0.16 }),
  soulgone: (v) => v.notes([880, 659, 440], 0.12, 0.4, 'sine', 0.09),
  streak: (v) =>
    v
      .notes([330, 494, 659], 0.05, 0.28, 'triangle', 0.13)
      .hiss({ time: 0.22, from: 500, to: 2400, vol: 0.1, q: 2 }),
  claim: (v) =>
    v
      .notes([523, 784, 1047, 1319, 1568], 0.05, 0.5, 'triangle', 0.17)
      .hiss({ time: 0.5, filter: 'highpass', from: 1200, to: 6000, vol: 0.16 }),
  bellhit: (v) =>
    v
      .tone({ type: 'triangle', from: 1180, to: 1140, time: 0.5, vol: 0.14 })
      .tone({ type: 'sine', from: 2790, to: 2700, time: 0.22, vol: 0.08 })
      .hiss({ time: 0.05, filter: 'highpass', from: 3000, vol: 0.2 }),
  toll: (v) =>
    v
      .tone({ type: 'sine', from: 196, to: 194, time: 3.2, vol: 0.5 })
      .tone({ type: 'sine', from: 98, to: 97, time: 2.6, vol: 0.34 })
      .tone({ type: 'triangle', from: 466, to: 462, time: 1.9, vol: 0.14 })
      .tone({ type: 'sine', from: 784, to: 778, time: 1.3, vol: 0.12 })
      .hiss({ time: 0.3, filter: 'lowpass', from: 2400, to: 200, vol: 0.3 }),
  bellready: (v) => v.notes([784, 1175], 0.09, 0.5, 'sine', 0.08),
  buy: (v) => v.notes([988, 1319, 1568], 0.05, 0.14, 'square', 0.06),
  deny: (v) =>
    v
      .tone({ from: 170, time: 0.09, vol: 0.12 })
      .tone({ from: 130, time: 0.14, vol: 0.12, at: 0.1 }),
  move: (v) => v.tone({ from: 520, to: 600, time: 0.04, vol: 0.06 }),
  select: (v) => v.notes([660, 990], 0.05, 0.12, 'square', 0.07),
  back: (v) => v.notes([500, 330], 0.05, 0.1, 'square', 0.06),
  tick: (v) => v.tone({ from: 1000, time: 0.05, vol: 0.12 }),
  dive: (v) =>
    v
      .hiss({ time: 0.22, filter: 'bandpass', from: 2600, to: 500, vol: 0.3 })
      .tone({ type: 'sine', from: 980, to: 260, time: 0.2, vol: 0.16 }),
  clash: (v) =>
    v
      .hiss({ time: 0.16, filter: 'lowpass', from: 2200, to: 180, vol: 0.5 })
      .tone({ type: 'sine', from: 140, to: 52, time: 0.2, vol: 0.42 })
      .tone({ type: 'triangle', from: 620, to: 240, time: 0.07, vol: 0.14 }),
  slam: (v) =>
    v
      .hiss({ time: 0.4, filter: 'lowpass', from: 1300, to: 60, vol: 0.62 })
      .tone({ type: 'sine', from: 104, to: 32, time: 0.36, vol: 0.5 }),
  dig: (v) =>
    v
      .hiss({ time: 0.22, filter: 'lowpass', from: 360, to: 90, vol: 0.4 })
      .tone({ type: 'sine', from: 64, to: 46, time: 0.2, vol: 0.2 }),
  unearth: (v) =>
    v
      .hiss({ time: 0.42, filter: 'lowpass', from: 1700, to: 90, vol: 0.55 })
      .tone({ type: 'sawtooth', from: 74, to: 190, time: 0.2, vol: 0.2 })
      .tone({ type: 'sawtooth', from: 190, to: 58, time: 0.34, vol: 0.18, at: 0.16 }),
  prayer: (v) =>
    v
      .notes([220, 262, 330, 415], 0.26, 0.9, 'sine', 0.09)
      .tone({ type: 'triangle', from: 110, to: 165, time: 1.3, vol: 0.08 }),
  raise: (v) =>
    v
      .notes([415, 523, 659], 0.02, 0.9, 'sine', 0.11)
      .hiss({ time: 0.6, from: 400, to: 2400, vol: 0.12, q: 2 }),
  gong: (v) =>
    v
      .tone({ type: 'sine', from: 98, to: 92, time: 2.6, vol: 0.5 })
      .tone({ type: 'triangle', from: 233, to: 225, time: 1.8, vol: 0.16 })
      .tone({ type: 'triangle', from: 372, to: 360, time: 1.2, vol: 0.1 })
      .hiss({ time: 1.2, from: 900, to: 300, vol: 0.14 }),
} satisfies Record<string, (v: Voice) => Voice>;

export type SoundId = keyof typeof SOUNDS;

const last = new Map<SoundId, number>();

/** Plays an effect. `pan` runs from -1 to 1. */
export function play(id: SoundId, pan = 0, vol = 1): void {
  const m = getMixer();
  if (!m || m.ctx.state !== 'running') return;
  const t = m.ctx.currentTime;
  // The same sound twice within a few frames only adds mud.
  if (t - (last.get(id) ?? -1) < 0.035) return;
  last.set(id, t);
  const out = m.ctx.createGain();
  out.gain.value = vol;
  const p = m.ctx.createStereoPanner();
  p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
  out.connect(p).connect(m.sfx);
  SOUNDS[id](new Voice(m, out, t, 0.94 + Math.random() * 0.12));
}
