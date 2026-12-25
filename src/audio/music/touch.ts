import { LEAD, instrument, type InstrumentId } from './instruments';
import type { Note, Part, Swell } from './score';

/**
 * How one note is played: which of the made pitches it takes, how fast that has to run, and how
 * strong and how bright it is from its start to its end. The conductor and the tool that writes
 * music to a file both ask here, so that they cannot drift apart.
 */
export interface Touch {
  /** Players heard, softest first. Those who also exist at full force are two. */
  who: readonly InstrumentId[];
  /** Pitch that was made, and how much faster it is played. */
  pitch: number;
  rate: number;
  /** Seconds in which it comes. */
  rise: number;
  /** Seconds in which it slides here from the note before, and from how much faster or slower. */
  slide: number;
  from: number;
  /** Strength of each of `who`, and where highs end, at points spread evenly over the note. */
  points: readonly { vol: readonly number[]; cut: number }[];
}

/** What is left of the force at `u`, from 0 at the start of a note to 1 at its end. */
export function swell(s: Swell | undefined, u: number): number {
  switch (s) {
    case '<':
      return 0.34 + 0.72 * u ** 1.5;
    case '>':
      return 0.34 + 0.72 * (1 - u) ** 2.2;
    case '<>':
      return 0.36 + 0.7 * Math.sin(Math.PI * Math.min(1, u * 1.05)) ** 1.4;
    default:
      return 1;
  }
}

const smooth = (x: number): number => {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
};

/** At full heat everybody plays harder. */
export const forceOf = (n: Note, heat: number): number =>
  Math.min(1, n.force * (0.82 + 0.3 * heat));

export function touch(p: Part, n: Note, heat: number): Touch {
  const it = instrument(p.who);
  const pitch = it.pitches.reduce((q, r) => (Math.abs(r - n.midi) < Math.abs(q - n.midi) ? r : q));
  const force = forceOf(n, heat);
  const at = (f: number): Touch['points'][number] => {
    // Played softly, everything is not only quieter but darker.
    const cut = it.soft * Math.pow(it.hard / it.soft, f) * Math.pow(2, (n.midi - 60) / 48);
    const vol = Math.pow(f, 0.9);
    if (!it.loud) return { vol: [vol], cut: Math.min(18000, cut) };
    // Brass does not get brighter evenly. Past a certain force it begins to blaze.
    const k = smooth((f - 0.4) / 0.5);
    return { vol: [vol * (1 - k), vol * k], cut: Math.min(18000, cut) };
  };
  const steps = n.swell ? 6 : 1;
  return {
    who: it.loud ? [p.who, it.loud as InstrumentId] : [p.who],
    pitch,
    rate: Math.pow(2, (n.midi - pitch) / 12),
    rise: Math.min(it.rise * (n.tied ? 0.7 : 1) * (1.25 - 0.5 * force), n.sec * 0.6),
    slide: n.slide ? Math.min(0.75, n.sec * 0.5) : 0,
    from: n.slide ? Math.pow(2, n.slide / 12) : 1,
    points: Array.from({ length: steps }, (_, i) =>
      at(force * swell(n.swell, steps > 1 ? i / (steps - 1) : 0)),
    ),
  };
}

/** Where in its own start a note begins. One that runs on from another has no attack. */
export const into = (n: Note, second: boolean, random: number): number =>
  (n.slide ? 0.3 : n.tied ? 0.09 : 0) + (second ? LEAD + random * 1.5 : 0);
