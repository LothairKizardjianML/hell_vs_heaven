import type { Mixer } from './engine';
import { blend, type Take } from './music/takes';

/**
 * Plays recordings of an orchestra. It fetches them when they are first needed, and lets them go
 * round without a seam: the bars after the end are the bars at the start, so one fades into the other.
 */

const FILES = import.meta.glob<string>('./takes/*.m4a', {
  eager: true,
  query: '?url',
  import: 'default',
});

/**
 * Seconds around the end of a round in which both its ends are heard. Nearly all of it comes after the
 * end, where both play the same notes.
 */
export const LEAD = 0.15;
export const TRAIL = 1.3;
/** Seconds that a round is handed out ahead of time. Hidden pages only wake up once a second. */
const AHEAD = 2.5;
/** Recordings that are kept open. One of a minute and a half weighs 30 MB. */
const MOST = 4;

type Shelf = { buffer: AudioBuffer | null; failed: boolean; usedAt: number };
const shelves = new Map<string, Shelf>();

/** The recording if it is here, `null` while it is on its way, and `undefined` if it cannot come. */
export function open(m: Mixer, file: string): AudioBuffer | null | undefined {
  const known = shelves.get(file);
  if (known) {
    known.usedAt = performance.now();
    return known.failed ? undefined : known.buffer;
  }
  const url = FILES[`./takes/${file}.m4a`];
  if (!url) return undefined;
  const shelf: Shelf = { buffer: null, failed: false, usedAt: performance.now() };
  shelves.set(file, shelf);
  fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`${r.status} for ${file}`);
      return r.arrayBuffer();
    })
    .then((bytes) => m.ctx.decodeAudioData(bytes))
    .then((buffer) => {
      shelf.buffer = buffer;
      tidy();
    })
    .catch(() => (shelf.failed = true));
  return null;
}

/** Closes those that nobody has asked for the longest. What still sounds is not cut off by it. */
function tidy(): void {
  const old = [...shelves].filter(([, s]) => s.buffer).sort(([, a], [, b]) => a.usedAt - b.usedAt);
  for (const [file] of old.slice(0, Math.max(0, old.length - MOST))) shelves.delete(file);
}

/** One recording, or two of the same bars, on their way round. */
export class Playback {
  private readonly out: GainNode;
  private readonly rows: { level: GainNode; take: Take; buffer: AudioBuffer }[];
  /** When the round that sounds now reaches its end. */
  private ends: number;
  private warm = -1;
  private last: { fade: GainNode; src: AudioBufferSourceNode }[] = [];
  section = 'calm';

  constructor(
    private readonly m: Mixer,
    takes: readonly { take: Take; buffer: AudioBuffer }[],
    from: number,
  ) {
    const { ctx } = m;
    this.out = ctx.createGain();
    this.out.connect(m.band);
    this.rows = takes.map((t) => {
      const level = ctx.createGain();
      level.connect(this.out);
      return { ...t, level };
    });
    this.round(from, 0, 0);
    this.ends = from + takes[0].take.to;
  }

  /** Starts all recordings at one moment, `offset` seconds into them. */
  private round(at: number, offset: number, rise: number): void {
    const { ctx } = this.m;
    this.last = this.rows.map(({ level, buffer }) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const fade = ctx.createGain();
      src.connect(fade).connect(level);
      if (rise) fade.gain.setValueCurveAtTime(RISE, at, rise);
      src.start(at, offset);
      return { fade, src };
    });
  }

  tick(now: number, heat: number): void {
    const pair = this.rows.length > 1;
    if (Math.abs(heat - this.warm) > 0.01) {
      const k = blend(heat);
      const first = this.warm < 0;
      this.warm = heat;
      this.section = pair && k.hot > k.calm ? 'heated' : 'calm';
      this.rows.forEach(({ level, take }, i) => {
        const want = (take.gain ?? 1) * (!pair ? 1 : i ? k.hot : k.calm);
        if (first) level.gain.value = want;
        else level.gain.setTargetAtTime(want, now, 0.6);
      });
    }
    if (now + AHEAD < this.ends) return;
    const { from, to } = this.rows[0].take;
    // A page that slept through the end starts again as soon as it can.
    const end = Math.max(this.ends, now + LEAD * 2);
    const lead = Math.min(LEAD, from);
    const [begin, over] = [end - lead, lead + TRAIL];
    for (const { fade, src } of this.last) {
      fade.gain.setValueCurveAtTime(FALL, begin, over);
      src.stop(begin + over + 0.05);
    }
    this.round(begin, from - lead, over);
    this.ends = end + to - from;
  }

  end(now: number, over: number): void {
    this.out.gain.setTargetAtTime(0, now, over / 3);
    for (const { src } of this.last) src.stop(now + over * 3);
    window.setTimeout(() => this.out.disconnect(), (over * 3 + 1) * 1000);
  }
}

/** Two halves of equal power. */
const curve = (f: (k: number) => number): Float32Array<ArrayBuffer> =>
  new Float32Array(33).map((_, i) => f((i / 32) * (Math.PI / 2)));
const RISE = curve(Math.sin);
const FALL = curve(Math.cos);
