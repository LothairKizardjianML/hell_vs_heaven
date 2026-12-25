import { takeOf, takesOf } from './bank';
import { DUCKS, MENU, type MenuSound, type Say } from './cues';
import { clearTheWay, duck, getMixer, type Mixer } from './engine';
import { SOUNDS } from './sounds';
import type { HallId } from './synth/halls';

export interface PlayOptions {
  /** From -1 on the left to 1 on the right. */
  pan?: number;
  vol?: number;
  /** Multiplies the pitch, and with it the speed. */
  rate?: number;
  /** Seconds to wait. */
  after?: number;
  hall?: HallId;
  /** Multiplies what goes to the echo. */
  wet?: number;
  /** How far beyond the edge of the picture it is, from 0 to 1. */
  far?: number;
  /** Which take, for the listening page. Chance decides otherwise. */
  take?: number;
  /** Another sound to play as long as this one is not made yet. */
  or?: string;
  /** Distant sounds belong to the place and not to the fight. */
  to?: 'world';
}

/** Most sounds at the same time. More would only be mud, and work. */
const MOST = 40;

interface Voice {
  rank: number;
  ends: number;
  out: GainNode;
}
let voices: Voice[] = [];

/** Takes left in the bag of each sound. Every take is heard once before any comes back. */
const bags = new Map<string, number[]>();
const lastTake = new Map<string, number>();
function draw(id: string, n: number): number {
  if (n < 2) return 0;
  let bag = bags.get(id);
  if (!bag?.length) {
    bag = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    // The first of a new bag must not be the last of the old one.
    if (bag[n - 1] === lastTake.get(id)) [bag[0], bag[n - 1]] = [bag[n - 1], bag[0]];
    bags.set(id, bag);
  }
  const take = bag.pop()!;
  lastTake.set(id, take);
  return take;
}

/** When each sound was last heard, how crowded it has been since, and how often it was heard. */
export const recent = new Map<string, { t: number; crowd: number; n: number }>();

/** Drops a voice that is worth less than `rank`, the oldest first. */
function makeRoom(m: Mixer, rank: number): boolean {
  const now = m.ctx.currentTime;
  voices = voices.filter((v) => v.ends > now);
  if (voices.length < MOST) return true;
  let worst: Voice | null = null;
  for (const v of voices) if (v.rank <= rank && (!worst || v.rank < worst.rank)) worst = v;
  if (!worst) return false;
  worst.out.gain.setTargetAtTime(0, now, 0.01);
  voices.splice(voices.indexOf(worst), 1);
  return true;
}

/** Plays one take of a sound by its name in `src/audio/sounds`. Does nothing if it is not ready. */
export function sound(id: string, o: PlayOptions = {}): void {
  const m = getMixer();
  if (!m || m.ctx.state !== 'running') return;
  const recipe = SOUNDS[id];
  const takes = recipe ? takesOf(id) : 0;
  if (!takes) {
    if (o.or && o.or !== id) sound(o.or, { ...o, or: undefined });
    return;
  }
  const now = m.ctx.currentTime + (o.after ?? 0);
  const seen = recent.get(id);
  const gap = seen ? now - seen.t : 9;
  // The same sound twice within a few frames only adds mud. A crowd of them gets quieter.
  if (gap >= 0 && gap < 0.03) return;
  const crowd = seen ? Math.max(0, seen.crowd - gap * 5) : 0;
  recent.set(id, { t: now, crowd: Math.min(4, crowd + 1), n: (seen?.n ?? 0) + 1 });
  const rank = recipe.rank ?? 1;
  if (!makeRoom(m, rank)) return;

  const { ctx } = m;
  const src = ctx.createBufferSource();
  src.buffer = takeOf(id, (o.take ?? draw(id, takes)) % takes);
  const loose = recipe.loose ?? 0.04;
  const rate = (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * loose);
  src.playbackRate.value = rate;
  const out = ctx.createGain();
  const far = o.far ?? 0;
  const vol =
    (o.vol ?? 1) *
    (1 - 0.7 * far) *
    Math.pow(0.8, crowd) *
    (rank < 3 ? 0.88 + Math.random() * 0.24 : 1);
  out.gain.value = vol;
  let tail: AudioNode = src;
  if (far > 0.05) {
    // Distance eats the highs.
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 9000 * Math.pow(0.09, far);
    tail = tail.connect(f);
  }
  tail.connect(out);
  const pan = ctx.createStereoPanner();
  pan.pan.value = Math.max(-0.85, Math.min(0.85, o.pan ?? 0));
  out.connect(pan).connect(o.to === 'world' ? m.world : rank >= 2 ? m.front : m.back);
  const hall = o.hall && m.halls[o.hall];
  const wet = (recipe.wet ?? 0.25) * (o.wet ?? 1) * (1 + far);
  if (hall && wet > 0.02) {
    const send = ctx.createGain();
    send.gain.value = wet;
    pan.connect(send).connect(hall);
  }
  src.start(now);
  voices.push({ rank, ends: now + src.buffer.duration / rate, out });
  if (rank === 3) clearTheWay();
}

/** A sound that goes on for as long as somebody holds it. */
interface Held {
  src: AudioBufferSourceNode;
  gain: GainNode;
  pan: StereoPannerNode;
  /** Set again by every step that still wants it. */
  wanted: boolean;
}

/** Those who hold sounds. If the game stops, nobody steps, and somebody has to let go for them. */
const holders = new Set<Drones>();
export function tendDrones(): void {
  const now = performance.now();
  for (const d of holders) if (now - d.steppedAt > 250) d.stop();
}

/** Sounds that last: fires, hums, wind in the ears. Hold them each step, and they stop when you do. */
export class Drones {
  private readonly held = new Map<string, Held>();
  steppedAt = 0;

  hold(key: string, id: string, vol: number, pan = 0, rate = 1): void {
    const m = getMixer();
    if (!m || m.ctx.state !== 'running' || vol < 0.01) return;
    const now = m.ctx.currentTime;
    const old = this.held.get(key);
    if (old) {
      old.wanted = true;
      old.gain.gain.setTargetAtTime(vol, now, 0.06);
      old.pan.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, pan)), now, 0.05);
      old.src.playbackRate.setTargetAtTime(rate, now, 0.08);
      return;
    }
    const takes = takesOf(id);
    if (!takes || this.held.size > 14) return;
    const src = m.ctx.createBufferSource();
    src.buffer = takeOf(id, Math.floor(Math.random() * takes));
    src.loop = true;
    src.playbackRate.value = rate;
    const gain = m.ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(vol, now, 0.05);
    const p = m.ctx.createStereoPanner();
    p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
    src.connect(gain).connect(p).connect(m.back);
    src.start(now, Math.random() * src.buffer.duration);
    this.held.set(key, { src, gain, pan: p, wanted: true });
  }

  /** Call once a step, after everything was held. */
  step(): void {
    const m = getMixer();
    if (!m) return;
    this.steppedAt = performance.now();
    if (this.held.size) holders.add(this);
    const now = m.ctx.currentTime;
    for (const [key, h] of this.held) {
      if (!h.wanted) {
        h.gain.gain.cancelScheduledValues(now);
        h.gain.gain.setTargetAtTime(0, now, 0.09);
        h.src.stop(now + 0.6);
        this.held.delete(key);
      }
      h.wanted = false;
    }
  }

  stop(): void {
    this.step();
    this.step();
    holders.delete(this);
  }
}

/** Plays a sound of the menus by what it means. */
export function play(id: MenuSound): void {
  const { id: name, ...how }: Say = MENU[id];
  sound(name, { hall: 'cathedral', ...how });
  const dip = DUCKS[`menu.${id}`];
  if (dip) duck(...dip);
}

/** How many sounds are being played, for tests and the listening page. */
export const voicesNow = (): number => {
  const now = getMixer()?.ctx.currentTime ?? 0;
  return voices.filter((v) => v.ends > now).length;
};
