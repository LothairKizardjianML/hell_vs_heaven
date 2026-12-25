import { hallOf, onMade, openBank } from './bank';
import { HALLS, type HallId } from './synth/halls';

/**
 * The mixing desk.
 *
 *   blows, warnings ── front ─┐
 *   steps, coins ───── back ──┴─ sfx ───────┐
 *   echoes of each place ───────┘           │
 *   beds, distant sounds ── world ─ ambience ┼─ glue ─ ceiling ─ ears
 *   instruments ── band ─ music ────────────┘
 *
 * `front` is never turned down. Everything else steps back for it.
 */
export interface Mixer {
  ctx: AudioContext | OfflineAudioContext;
  /** What the player must hear: blows, warnings, great moments. */
  front: GainNode;
  /** Everything small. */
  back: GainNode;
  /** Beds and distant sounds. */
  world: GainNode;
  /** What the orchestra plays into. */
  band: GainNode;
  /** The orchestra's way into its own hall. */
  stage: GainNode;
  /** Ways into the echo of each place. */
  halls: Partial<Record<HallId, GainNode>>;
  /** Volumes that the player sets. */
  volumes: Record<Volume, GainNode>;
  /** Dulls music and surroundings when the player is badly hurt. */
  veils: BiquadFilterNode[];
  /** The last node, for anybody who wants to measure what is heard. */
  out: AudioNode;
}

export const VOLUMES = ['sfx', 'music', 'ambience'] as const;
export type Volume = (typeof VOLUMES)[number];

let mixer: Mixer | null = null;
const volume: Record<Volume, number> = { sfx: 0.7, music: 0.5, ambience: 0.6 };
/** Slider positions at which the mix is as it was meant to be. */
const EVEN: Record<Volume, number> = { sfx: 0.7, music: 0.5, ambience: 0.6 };

/** Ten effects at once must still leave the compressor little to do. */
const FULL: Record<Volume, number> = { sfx: 0.72, music: 1, ambience: 1 };

/** Ears hear steps of loudness, not of voltage, so the slider bends. */
const level = (kind: Volume): number => FULL[kind] * Math.pow(volume[kind] / EVEN[kind], 1.6);

/** Browsers only allow sound after a key press or click, so this is called from one. */
export function unlockAudio(): Mixer | null {
  if (mixer) {
    const { ctx } = mixer;
    if (ctx.state === 'suspended' && ctx instanceof AudioContext && !document.hidden)
      void ctx.resume();
    return mixer;
  }
  if (typeof AudioContext === 'undefined') return null;
  let ctx: AudioContext;
  try {
    // The rate that everything is made at, so that nothing has to be converted while it plays.
    ctx = new AudioContext({ sampleRate: 44100, latencyHint: 'interactive' });
  } catch {
    ctx = new AudioContext();
  }
  mixer = createMixer(ctx);
  openBank();
  // A hidden page stops the game, so it stops the sound as well.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });
  return mixer;
}

/** Straight up to four fifths of full scale, then ever flatter. Nothing gets past 0.98. */
function ceiling(): Float32Array<ArrayBuffer> {
  const n = 4097;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * 4;
    const a = Math.abs(x);
    const y = a < 0.8 ? a : 0.8 + 0.18 * Math.tanh((a - 0.8) / 0.18);
    curve[i] = Math.sign(x) * y;
  }
  return curve;
}

export function createMixer(ctx: AudioContext | OfflineAudioContext): Mixer {
  const gain = (v: number, to: AudioNode): GainNode => {
    const g = ctx.createGain();
    g.gain.value = v;
    g.connect(to);
    return g;
  };
  const top = ctx.createWaveShaper();
  top.curve = ceiling();
  top.connect(ctx.destination);
  // Undoes the lift that browsers add to a compressor, and scales into the curve above.
  const trim = gain(Math.pow(10, -2.9 / 20) / 4, top);
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -9;
  glue.knee.value = 6;
  glue.ratio.value = 4;
  glue.attack.value = 0.004;
  glue.release.value = 0.16;
  glue.connect(trim);

  const volumes = {
    sfx: gain(level('sfx'), glue),
    music: gain(level('music'), glue),
    ambience: gain(level('ambience'), glue),
  };
  const veil = (to: AudioNode): BiquadFilterNode => {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 20000;
    f.Q.value = 0.5;
    f.connect(to);
    return f;
  };
  const veils = [veil(volumes.music), veil(volumes.ambience)];
  const m: Mixer = {
    ctx,
    front: gain(1, volumes.sfx),
    back: gain(1, volumes.sfx),
    world: gain(1, veils[1]),
    band: gain(1, veils[0]),
    // Leads nowhere until its hall stands.
    stage: ctx.createGain(),
    halls: {},
    volumes,
    veils,
    out: top,
  };
  raiseHalls(m);
  return m;
}

/** How loud echoes are against what caused them. */
const ECHO = { place: 0.62, music: 0.5 };

/** Builds each echo as soon as it is ready. One at a time, as it takes a few milliseconds. */
function raiseHalls(m: Mixer): void {
  const missing = new Set(Object.keys(HALLS) as HallId[]);
  const build = (): boolean => {
    for (const id of missing) {
      const buffer = hallOf(id);
      if (!buffer) continue;
      missing.delete(id);
      const room = m.ctx.createConvolver();
      room.normalize = false;
      room.buffer = buffer;
      const out = m.ctx.createGain();
      room.connect(out);
      if (id === 'hall') {
        out.gain.value = ECHO.music;
        out.connect(m.veils[0]);
        m.stage.connect(room);
      } else {
        out.gain.value = ECHO.place;
        out.connect(m.volumes.sfx);
        const into = m.ctx.createGain();
        into.connect(room);
        m.halls[id] = into;
      }
      return true;
    }
    return false;
  };
  while (build());
  if (!missing.size) return;
  const stop = onMade(() => {
    if (build() && !missing.size) stop();
  });
}

export const getMixer = (): Mixer | null => mixer;

export function setVolume(kind: Volume, v: number): void {
  volume[kind] = v;
  if (mixer) mixer.volumes[kind].gain.setTargetAtTime(level(kind), mixer.ctx.currentTime, 0.05);
}

/** Pulls something down at once and lets it come back: `depth` is what is left of it. */
function dip(g: GainNode, now: number, depth: number, hold: number, back: number): void {
  const p = g.gain;
  // A deeper dip that is still under way must not be cut short.
  const was = p.value;
  p.cancelScheduledValues(now);
  p.setValueAtTime(was, now);
  p.linearRampToValueAtTime(Math.min(was, depth), now + 0.03);
  p.setValueAtTime(Math.min(was, depth), now + 0.03 + hold);
  p.setTargetAtTime(1, now + 0.03 + hold, back / 3);
}

let hushedUntil = 0;

/** Makes room for a great moment. Music and surroundings step back, then return over `back` seconds. */
export function duck(depth: number, hold: number, back = 0.8): void {
  const m = mixer;
  if (!m) return;
  const now = m.ctx.currentTime;
  if (now < hushedUntil && depth > 0.05) return;
  if (depth <= 0.05) hushedUntil = now + hold;
  dip(m.band, now, depth, hold, back);
  dip(m.stage, now, depth, hold, back);
  dip(m.world, now, depth, hold * 0.7, back);
}

/** Lets a warning through: only small sounds give way, for a moment. */
export function clearTheWay(): void {
  if (mixer) dip(mixer.back, mixer.ctx.currentTime, 0.45, 0.16, 0.35);
}

let hurt = 0;
/** How badly the player is hurt, from 0 to 1. The world grows dull and distant with it. */
export function setHurt(k: number): void {
  if (!mixer || Math.abs(k - hurt) < 0.02) return;
  hurt = k;
  const f = 20000 * Math.pow(1100 / 20000, k);
  for (const v of mixer.veils) v.frequency.setTargetAtTime(f, mixer.ctx.currentTime, 0.35);
}
