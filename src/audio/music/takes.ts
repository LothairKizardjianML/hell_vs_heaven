import type { TrackId } from './pieces';

/**
 * The recordings of the music, and where each goes round.
 *
 * Every one of them was played by `tools/orchestra`, note by note on recorded instruments. A fight has
 * two, of the same bars at the same pace: one for when all is calm, and one for when it is not. `play.py`
 * prints `from` and `to`.
 */
export interface Take {
  /** Name of the file in `src/audio/takes`, without its ending. */
  file: string;
  /** It goes round between these two moments, in seconds. The file goes on a little after `to`. */
  from: number;
  to: number;
  /** How loud it is played. */
  gain?: number;
}

export interface Recording {
  calm: Take;
  hot?: Take;
  /** Once a boss has lost half its life. */
  second?: Take;
}

export const RECORDINGS: Partial<Record<TrackId, Recording>> = {
  menu: { calm: { file: 'menu', from: 0.25, to: 195.008, gain: 1.2 } },
  hell: {
    calm: { file: 'hell', from: 0.25, to: 120.25, gain: 0.6 },
    hot: { file: 'hell-hot', from: 0.25, to: 120.25, gain: 0.8 },
  },
  heaven: {
    calm: { file: 'heaven', from: 0.25, to: 98.432, gain: 0.6 },
    hot: { file: 'heaven-hot', from: 0.25, to: 98.432, gain: 0.8 },
  },
  moloch: {
    calm: { file: 'moloch', from: 13.223, to: 130.269 },
    second: { file: 'moloch-second', from: 5.25, to: 70.25 },
  },
  vexa: {
    calm: { file: 'vexa', from: 8.622, to: 100.715 },
    second: { file: 'vexa-second', from: 5.05, to: 57.85 },
  },
  cerberus: {
    calm: { file: 'cerberus', from: 5.788, to: 63.942 },
    second: { file: 'cerberus-second', from: 0.25, to: 39.523 },
  },
  gargoyle: {
    calm: { file: 'gargoyle', from: 0.25, to: 116.917 },
    second: { file: 'gargoyle-second', from: 4.096, to: 69.481 },
  },
  dragon: {
    calm: { file: 'dragon', from: 7.45, to: 93.85 },
    second: { file: 'dragon-second', from: 5.705, to: 76.614 },
  },
  justicar: { calm: { file: 'justicar', from: 8.076, to: 102.105 } },
  seraphine: {
    calm: { file: 'seraphine', from: 7.207, to: 153.293 },
    second: { file: 'seraphine-second', from: 4.865, to: 83.327 },
  },
  wheel: {
    calm: { file: 'wheel', from: 8.327, to: 72.942 },
    second: { file: 'wheel-second', from: 0.25, to: 48.25 },
  },
  ram: {
    calm: { file: 'ram', from: 7.042, to: 81.759 },
    second: { file: 'ram-second', from: 4.956, to: 56.721 },
  },
  archangel: {
    calm: { file: 'archangel', from: 9.481, to: 101.788 },
    second: { file: 'archangel-second', from: 3.832, to: 79.056 },
  },
  arena: {
    calm: { file: 'arena', from: 0.25, to: 106.917, gain: 0.75 },
    hot: { file: 'arena-hot', from: 0.25, to: 106.917, gain: 0.9 },
  },
  last: { calm: { file: 'last', from: 8.821, to: 77.393 } },
};

/** How far a fight is from calm to hot, for the two recordings of it. */
export function blend(heat: number): { calm: number; hot: number } {
  const k = Math.min(1, Math.max(0, (heat - 0.28) / 0.34));
  const s = k * k * (3 - 2 * k);
  return { calm: Math.cos((s * Math.PI) / 2), hot: Math.sin((s * Math.PI) / 2) };
}
