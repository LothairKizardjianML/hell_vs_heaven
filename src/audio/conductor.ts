import { Rng } from '../core/rng';
import { hurry, pitchesOf } from './bank';
import { getMixer, type Mixer } from './engine';
import { LEAD, instrument, roundOf, type InstrumentId } from './music/instruments';
import { into, touch } from './music/touch';
import { PIECES, type TrackId } from './music/pieces';
import { perform, presence, type Bar, type Note, type Part, type Piece } from './music/score';
import { RECORDINGS } from './music/takes';
import { Playback, open } from './player';
import { scenery, tendScenery } from './scenery';
import { tendDrones } from './sfx';

/**
 * Leads the orchestra, which has recorded its pieces. Where a recording cannot be had, it plays from
 * the score: it reads a few bars ahead, gives each note to the players just before it is due, and
 * brings parts in and out as the fight gets hotter or cools down.
 */

/** Seconds that a recording may take to arrive before the piece is played from the score. */
const PATIENCE = 9;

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
  /** What far players send to the hall. */
  private readonly afar: GainNode;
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
    this.afar = ctx.createGain();
    this.afar.gain.value = 1.5 * (piece.gain ?? 1);
    this.afar.connect(m.stage);
    if (piece.hall) {
      const send = ctx.createGain();
      send.gain.value = piece.hall;
      this.out.connect(send).connect(m.stage);
    }
    this.bars = perform(piece, new Rng(seed));
    this.barAt = from;
    this.desks = piece.parts.map((p) => {
      const level = ctx.createGain();
      level.gain.value = 0;
      if (p.far) {
        // Of somebody far away, the hall is all that arrives, and it has lost its edge.
        const near = ctx.createGain();
        near.gain.value = 1 - 0.86 * p.far;
        const wall = ctx.createBiquadFilter();
        wall.type = 'lowpass';
        wall.frequency.value = 5200 - 3200 * p.far;
        const echo = ctx.createGain();
        echo.gain.value = p.far;
        level.connect(near).connect(this.out);
        level.connect(wall).connect(echo).connect(this.afar);
      } else level.connect(this.out);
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
    if (!tuned(p.who)) return;
    const { ctx } = this.m;
    const it = instrument(p.who);
    const how = touch(p, n, heat);
    const pitch = it.drum ? it.pitches[Math.floor(Math.random() * it.pitches.length)] : how.pitch;
    const rate = it.drum ? 0.97 + Math.random() * 0.06 : how.rate;
    const end = t + n.sec;
    const last = how.points.length - 1;
    const when = (i: number): number => t + how.rise + ((n.sec - how.rise) * i) / Math.max(1, last);
    d.seats.forEach((seat, i) => {
      const second = i > 0;
      const start = into(n, second, Math.random());
      const spread = d.seats.length > 1 ? 1 + (i ? 0.0016 : -0.0016) : 1;
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.Q.value = 0.4;
      low.frequency.value = how.points[0].cut;
      low.connect(seat);
      if (last)
        for (let k = 1; k <= last; k++)
          low.frequency.linearRampToValueAtTime(how.points[k].cut, when(k));
      how.who.forEach((who, layer) => {
        const vol = (k: number): number => how.points[k].vol[layer];
        if (how.points.every((_, k) => vol(k) < 0.004)) return;
        const buffer = pitchesOf(who)?.get(pitch)?.get();
        if (!buffer) return;
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const speed = src.playbackRate;
        speed.value = rate * spread;
        if (how.slide) {
          speed.setValueAtTime(rate * spread * how.from, t);
          speed.setValueAtTime(rate * spread * how.from, t + 0.05);
          speed.exponentialRampToValueAtTime(rate * spread, t + 0.05 + how.slide);
        }
        const g = ctx.createGain();
        src.connect(g).connect(low);
        g.gain.setValueAtTime(0, t);
        if (it.round) {
          src.loop = true;
          src.loopStart = LEAD;
          src.loopEnd = LEAD + roundOf(who);
          if (last) for (let k = 0; k <= last; k++) g.gain.linearRampToValueAtTime(vol(k), when(k));
          else {
            g.gain.linearRampToValueAtTime(vol(0) * 0.92, t + how.rise);
            // A long note is never still.
            if (n.sec > 1.2) {
              g.gain.linearRampToValueAtTime(vol(0) * 1.06, t + n.sec * 0.55);
              g.gain.linearRampToValueAtTime(vol(0) * 0.86, end);
              if (!layer)
                low.frequency.setTargetAtTime(
                  Math.min(18000, how.points[0].cut * 1.25),
                  t + how.rise,
                  n.sec * 0.3,
                );
            } else g.gain.setValueAtTime(vol(0) * 0.92, end);
          }
          g.gain.setTargetAtTime(0, end, it.fade / 3);
          // The second seat starts elsewhere, or both would be one.
          src.start(t, start);
          src.stop(end + it.fade * 1.8);
        } else {
          g.gain.linearRampToValueAtTime(vol(0), t + 0.002);
          if (!it.drum && n.sec + it.fade < buffer.duration)
            g.gain.setTargetAtTime(0, end, it.fade / 2);
          src.start(t);
          src.stop(Math.min(t + buffer.duration / rate, end + it.fade * 5) + 0.05);
        }
      });
    });
  }

  /** Lets the hall take the rest. */
  end(now: number, over: number): void {
    for (const g of [this.out, this.afar]) {
      g.gain.setTargetAtTime(0, now, over / 3);
      window.setTimeout(() => g.disconnect(), (over * 3 + 1) * 1000);
    }
  }
}

/** An instrument plays only once all of its notes are made. */
const tuned = (who: InstrumentId): boolean => {
  const { loud, pitches } = instrument(who);
  return pitchesOf(who)?.size === pitches.length && (!loud || tuned(loud as InstrumentId));
};

/** A piece begins with those who play when all is calm. The others join as soon as they can. */
const ready = (piece: Piece): boolean => {
  const calm = piece.parts.filter((p) => presence(p, 0.3) > 0);
  return (calm.length ? calm : piece.parts).every((p) => tuned(p.who));
};

let wanted: TrackId | null = null;
let mute: ReadonlySet<number> | null = null;
let playing: { id: TrackId; late: boolean; show: Performance | Playback } | null = null;
let notBefore = 0;
/** When the piece that is wanted now was first asked for. */
let since = 0;
let timer = 0;

/** What each listener thinks of the fight, and when it last said so. */
const opinions = new Map<object, { k: number; at: number; late: TrackId | null }>();
let warm = 0;
let fixed: number | null = null;
let fixedLate = false;

/**
 * Tells how hot the fight is, from 0 to 1. The hottest opinion counts. `late` names the boss that has
 * lost half its life, if there is one: its music has a second half, and that starts now.
 */
export function heat(who: object, k: number, late: TrackId | null = null): void {
  opinions.set(who, { k, at: performance.now(), late });
}

/** Holds the heat where it is told, for the listening page. */
export const fixHeat = (k: number | null): void => void (fixed = k);
export const heatNow = (): number => warm;
/** Goes to the second half of a piece, for the listening page. */
export const fixLate = (on: boolean): void => void (fixedLate = on);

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

const isLate = (id: TrackId): boolean =>
  fixedLate || [...opinions.values()].some((o) => o.late === id);

/** When the boss of the piece that plays lost half its life, until the second half begins. */
let roar = 0;

/** Sends for the recordings of a piece, so that they are here when it is their turn. */
function fetchAhead(m: Mixer, id: TrackId): void {
  const known = mute ? undefined : RECORDINGS[id];
  for (const take of [known?.calm, known?.hot, known?.second]) if (take) open(m, take.file);
}

/** Asks for the instruments of a piece, those of its second half after the others. */
function call(piece: Piece): void {
  const who = (p: Piece): string[] => p.parts.map((q) => q.who);
  if (piece.second) hurry('note', who(piece.second));
  hurry('note', who(piece));
}

/**
 * Starts a piece at `from`, if it can. A recording is waited for. If it does not come, the piece is
 * played from the score as soon as its instruments are there.
 */
function begin(m: Mixer, id: TrackId, late: boolean, from: number, waited: number): boolean {
  const whole: Piece = PIECES[id];
  const piece = late && whole.second ? whole.second : whole;
  const known = mute ? undefined : RECORDINGS[id];
  const takes = known && (late ? [known.second ?? known.calm] : [known.calm, known.hot]);
  const rows = (takes ?? []).flatMap((take) =>
    take ? [{ take, buffer: open(m, take.file) }] : [],
  );
  if (rows.length && rows.every((r) => r.buffer !== undefined) && waited < PATIENCE) {
    const here = rows.flatMap(({ take, buffer }) => (buffer ? [{ take, buffer }] : []));
    if (here.length < rows.length) return false;
    playing = { id, late, show: new Playback(m, here, from) };
    return true;
  }
  if (!ready(piece)) {
    call(whole);
    return false;
  }
  const seed = Math.floor(Math.random() * 1e9);
  playing = { id, late, show: new Performance(m, piece, from, seed, mute) };
  return true;
}

function tick(): void {
  const m = getMixer();
  if (!m || m.ctx.state !== 'running') return;
  const now = m.ctx.currentTime;
  const k = feel(performance.now());
  tendDrones();
  tendScenery(now);
  const whole: Piece | null = wanted && PIECES[wanted];
  if (wanted !== (playing?.id ?? null)) {
    if (playing) {
      playing.show.end(now, 1.6);
      playing = null;
      notBefore = now + 1.1 + (whole?.wait ?? 0);
      since = now;
    }
    if (wanted && whole) {
      const late = !!whole.second && isLate(wanted);
      since ||= now;
      if (now >= notBefore) begin(m, wanted, late, now + 0.15, now - since);
      // It is sent for during the silence before it.
      else fetchAhead(m, wanted);
    }
  } else if (playing && whole?.second && !playing.late && isLate(playing.id)) {
    // It roars, everything stops, and what comes after the breath is another fight.
    const { show } = playing;
    roar ||= now;
    if (begin(m, playing.id, true, now + (whole.second.wait ?? 1), now - roar)) {
      show.end(now, 0.5);
      roar = 0;
    }
  } else if (playing && whole?.second && !playing.late) {
    roar = 0;
    fetchAhead(m, playing.id);
  }
  playing?.show.tick(now, k);
}

export const music = {
  /** Changes to another piece. The old one gets a moment to end. */
  play(id: TrackId | null): void {
    if (id !== wanted) since = 0;
    wanted = id;
    if (id === 'menu') scenery('title');
    if (!timer && typeof AudioContext !== 'undefined') timer = window.setInterval(tick, TICK);
  },
  /** Plays from the score, with some parts left out, for the listening page. */
  leaveOut(parts: ReadonlySet<number> | null): void {
    mute = parts;
  },
  get section(): string {
    return playing?.show.section ?? '';
  },
  /** Whether a boss has driven it into its second half. */
  get late(): boolean {
    return !!playing?.late;
  },
  get playing(): TrackId | null {
    return playing?.id ?? null;
  },
};
export type { TrackId };
