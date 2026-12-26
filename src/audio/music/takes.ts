import type { TrackId } from './pieces';

/**
 * The recordings of the music, and where each goes round.
 *
 * Every one of them was played from the score in `pieces.ts` or `bosses.ts`. A fight has two, of the
 * same bars at the same pace: one for when all is calm, and one for when it is not.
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
  menu: { calm: { file: 'menu', from: 0, to: 167.665, gain: 1.3 } },
  hell: {
    calm: { file: 'hell', from: 0, to: 99.884, gain: 0.55 },
    hot: { file: 'hell-hot', from: 0, to: 99.884, gain: 0.75 },
  },
  moloch: { calm: { file: 'moloch', from: 13.223, to: 130.269 } },
};

/** How far a fight is from calm to hot, for the two recordings of it. */
export function blend(heat: number): { calm: number; hot: number } {
  const k = Math.min(1, Math.max(0, (heat - 0.28) / 0.34));
  const s = k * k * (3 - 2 * k);
  return { calm: Math.cos((s * Math.PI) / 2), hot: Math.sin((s * Math.PI) / 2) };
}
