import { Rng } from '../core/rng';
import { hurry, pitchesOf } from './bank';
import { getMixer, type Mixer } from './engine';
import { LEAD, instrument, roundOf } from './music/instruments';
import { PIECES, type TrackId } from './music/pieces';
import { perform, presence, type Bar, type Note, type Part, type Piece } from './music/score';
import { scenery, tendScenery } from './scenery';
import { tendDrones } from './sfx';

/**
 * Leads the orchestra. It reads a few bars ahead, gives each note to the players just before it is
 * due, and brings parts in and out as the fight gets hotter or cools down.
 */

/** Seconds that notes are handed out ahead of time. A busy frame must not make a gap. */
const AHEAD = 0.45;
const TICK = 90;

/** One part on its way to the hall: two seats, so that a crowd has a left and a right. */
interface Desk {
  level: GainNode;
  seats: readonly AudioNode[];
  heard: number;
}

/** A piece being played. */
class Performance {
  private readonly out: GainNode;
  private readonly desks: Desk[];
  private readonly bars: Generator<Bar, never>;
  private readonly queue: { t: number; note: Note }[] = [];
  private barAt: number;
  section = '';

  constructor(
    private readonly m: Mixer,
    readonly piece: Piece,
    from: number,
    seed: number,
    /** Parts that are left out, or `null`. For the listening page. */
    private readonly mute: ReadonlySet<number> | null = null,
  ) {
    const { ctx } = m;
    this.out = ctx.createGain();
    this.out.gain.value = piece.gain ?? 1;
    this.out.connect(m.band);
    this.bars = perform(piece, new Rng(seed));
    this.barAt = from;
    this.desks = piece.parts.map((p) => {
      const level = ctx.createGain();
      level.gain.value = 0;
      level.connect(this.out);
      const it = instrument(p.who);
      const seats = (it.wide ? [-0.42, 0.42] : [0]).map((side) => {
        const pan = ctx.createStereoPanner();
        pan.pan.value = Math.max(-0.8, Math.min(0.8, (p.pan ?? 0) + side));
        pan.connect(level);
        return pan;
      });
      return { level, seats, heard: 0 };
    });
  }

  /** Hands out whatever is due before `now + AHEAD`. */
  tick(now: number, heat: number): void {
    this.piece.parts.forEach((p, i) => {
      const d = this.desks[i];
      const want = this.mute?.has(i) ? 0 : presence(p, heat) * p.gain;
      if (Math.abs(want - d.heard) < 0.01 && (want > 0 || d.heard === 0)) return;
      // Players come in quickly and leave slowly.
      d.level.gain.setTargetAtTime(want, now, want > d.heard ? 0.35 : 1.4);
      d.heard = want;
    });
    // After a pause of the page there is no use in catching up.
    if (this.barAt < now - 1) this.barAt = now + 0.1;
    while (this.barAt < now + AHEAD + 0.1) {
      const bar = this.bars.next().value;
      this.section = bar.section;
      for (const note of bar.notes) this.queue.push({ t: this.barAt + note.at, note });
      this.barAt += bar.sec;
    }
    this.queue.sort((a, b) => a.t - b.t);
    while (this.queue.length && this.queue[0].t < now + AHEAD) {
      const { t, note } = this.queue.shift()!;
      const d = this.desks[note.part];
      if (d.heard > 0.02)
        this.play(this.piece.parts[note.part], note, Math.max(t, now + 0.005), d, heat);
    }
  }

  private play(p: Part, n: Note, t: number, d: Desk, heat: number): void {
    const { ctx } = this.m;
    const it = instrument(p.who);
    const known = pitchesOf(p.who);
    if (!known || !tuned(p.who)) return;
    let pitch = -1;
    if (it.drum) pitch = it.pitches[Math.floor(Math.random() * it.pitches.length)];
    else
      for (const q of known.keys())
        if (pitch < 0 || Math.abs(q - n.midi) < Math.abs(pitch - n.midi)) pitch = q;
    const buffer = known.get(pitch)?.get();
    if (!buffer) return;
    const rate = it.drum ? 0.97 + Math.random() * 0.06 : Math.pow(2, (n.midi - pitch) / 12);
    const force = Math.min(1, n.force * (0.82 + 0.3 * heat));
    // Played softly, everything is not only quieter but darker.
    const cut = it.soft * Math.pow(it.hard / it.soft, force) * Math.pow(2, (n.midi - 60) / 48);
    const vol = Math.pow(force, 0.9);
    const rise = Math.min(it.rise * (n.tied ? 0.7 : 1) * (1.25 - 0.5 * force), n.sec * 0.6);
    const end = t + n.sec;
    d.seats.forEach((seat, i) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = rate * (d.seats.length > 1 ? 1 + (i ? 0.0016 : -0.0016) : 1);
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.Q.value = 0.4;
      low.frequency.value = Math.min(18000, cut);
      const g = ctx.createGain();
      src.connect(low).connect(g).connect(seat);
      g.gain.setValueAtTime(0, t);
      if (it.round) {
        src.loop = true;
        src.loopStart = LEAD;
        src.loopEnd = LEAD + roundOf(p.who);
        g.gain.linearRampToValueAtTime(vol * 0.92, t + rise);
        // A long note is never still.
        if (n.sec > 1.2) {
          g.gain.linearRampToValueAtTime(vol * 1.06, t + n.sec * 0.55);
          g.gain.linearRampToValueAtTime(vol * 0.86, end);
          low.frequency.setTargetAtTime(Math.min(18000, cut * 1.25), t + rise, n.sec * 0.3);
        } else g.gain.setValueAtTime(vol * 0.92, end);
        g.gain.setTargetAtTime(0, end, it.fade / 3);
        // The second seat starts elsewhere, or both would be one.
        const into = (n.tied ? 0.09 : 0) + (i ? LEAD + Math.random() * 1.5 : 0);
        src.start(t, into);
        src.stop(end + it.fade * 1.8);
      } else {
        g.gain.linearRampToValueAtTime(vol, t + 0.002);
        if (!it.drum && n.sec + it.fade < buffer.duration)
          g.gain.setTargetAtTime(0, end, it.fade / 2);
        src.start(t);
        src.stop(Math.min(t + buffer.duration / rate, end + it.fade * 5) + 0.05);
      }
    });
  }

  /** Lets the hall take the rest. */
  end(now: number, over: number): void {
    this.out.gain.setTargetAtTime(0, now, over / 3);
    window.setTimeout(() => this.out.disconnect(), (over * 3 + 1) * 1000);
  }
}

/** An instrument plays only once all of its notes are made. */
const tuned = (who: Part['who']): boolean =>
  pitchesOf(who)?.size === instrument(who).pitches.length;

/** A piece begins with those who play when all is calm. The others join as soon as they can. */
const ready = (piece: Piece): boolean => {
  const calm = piece.parts.filter((p) => presence(p, 0.3) > 0);
  return (calm.length ? calm : piece.parts).every((p) => tuned(p.who));
};

let wanted: TrackId | null = null;
let mute: ReadonlySet<number> | null = null;
let playing: { id: TrackId; show: Performance } | null = null;
let notBefore = 0;
let timer = 0;

/** What each listener thinks of the fight, and when it last said so. */
const opinions = new Map<object, { k: number; at: number }>();
let warm = 0;
let fixed: number | null = null;

/** Tells how hot the fight is, from 0 to 1. The hottest opinion counts. */
export function heat(who: object, k: number): void {
  opinions.set(who, { k, at: performance.now() });
}

/** Holds the heat where it is told, for the listening page. */
export const fixHeat = (k: number | null): void => void (fixed = k);
export const heatNow = (): number => warm;

function feel(now: number): number {
  let k = 0;
  for (const [who, o] of opinions)
    if (now - o.at > 700) opinions.delete(who);
    else k = Math.max(k, o.k);
  if (fixed !== null) return (warm = fixed);
  // Quick to flare up, slow to forget.
  warm += (k - warm) * (k > warm ? 0.09 : 0.014);
  return warm;
}

function tick(): void {
  const m = getMixer();
  if (!m || m.ctx.state !== 'running') return;
  const now = m.ctx.currentTime;
  const k = feel(performance.now());
  tendDrones();
  tendScenery(now);
  if (wanted !== (playing?.id ?? null)) {
    if (playing) {
      playing.show.end(now, 1.6);
      playing = null;
      notBefore = now + 1.1 + (wanted ? ((PIECES[wanted] as Piece).wait ?? 0) : 0);
    }
    if (wanted && !ready(PIECES[wanted]))
      hurry(
        'note',
        PIECES[wanted].parts.map((p) => p.who),
      );
    else if (wanted && now >= notBefore) {
      const seed = Math.floor(Math.random() * 1e9);
      playing = { id: wanted, show: new Performance(m, PIECES[wanted], now + 0.15, seed, mute) };
    }
  }
  playing?.show.tick(now, k);
}

export const music = {
  /** Changes to another piece. The old one gets a moment to end. */
  play(id: TrackId | null): void {
    wanted = id;
    if (id === 'menu') scenery('title');
    if (!timer && typeof AudioContext !== 'undefined') timer = window.setInterval(tick, TICK);
  },
  /** Plays it again from the start with some parts left out, for the listening page. */
  leaveOut(parts: ReadonlySet<number> | null): void {
    mute = parts;
  },
  get section(): string {
    return playing?.show.section ?? '';
  },
  get playing(): TrackId | null {
    return playing?.id ?? null;
  },
};
export type { TrackId };
