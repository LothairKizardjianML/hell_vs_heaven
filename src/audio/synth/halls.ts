import { Rng } from '../../core/rng';
import { filter, noise } from './filter';
import { RATE, lay, secs, shape, type Wave } from './wave';

/** A place, as an echo hears it. Lengths in metres, times in seconds. */
interface Hall {
  /** Length, width and height. */
  size: readonly [number, number, number];
  /** Share of sound that a wall gives back. */
  wall: number;
  /** Seconds for echoes to die, for low, middle and high pitches. */
  tail: readonly [number, number, number];
  /** Strength of the tail against the first echoes. */
  deep: number;
  /** Cliffs that answer from afar: `[seconds, strength, side]`. */
  far?: readonly (readonly [number, number, number])[];
}

export const HALLS = {
  /** A burnt keep: thick walls close by, half the roof gone. */
  keep: { size: [14, 9, 7], wall: 0.82, tail: [1.5, 1.1, 0.5], deep: 0.7 },
  /** A ruined nave: high, long, and slow to fall silent. */
  cathedral: { size: [52, 18, 24], wall: 0.86, tail: [4.4, 3.4, 1.3], deep: 1 },
  /** The open edge of a cliff: hardly a room, but the rock across the drop answers. */
  cliff: {
    size: [30, 30, 40],
    wall: 0.3,
    tail: [1.1, 0.7, 0.3],
    deep: 0.16,
    far: [
      [0.19, 0.5, -0.7],
      [0.31, 0.34, 0.8],
      [0.47, 0.22, -0.3],
      [0.74, 0.12, 0.5],
    ],
  },
  /** A cavern over dark water. */
  cavern: { size: [34, 26, 13], wall: 0.76, tail: [3.4, 2.3, 0.7], deep: 0.95 },
  /** Where the music is played. Nobody stands in it. */
  hall: { size: [38, 22, 17], wall: 0.8, tail: [3.6, 2.9, 1.5], deep: 1 },
} satisfies Record<string, Hall>;

export type HallId = keyof typeof HALLS;

/**
 * The echo of one clap in a place, for both ears. The first echoes are worked out from the walls,
 * as if each were a mirror. What follows is too dense to tell apart, so it is noise that dies at
 * the pace of each pitch.
 */
export function echo(id: HallId): [Wave, Wave] {
  const hall: Hall = HALLS[id];
  const [lx, ly, lz] = hall.size;
  const rng = new Rng(1000 + lx * 7 + ly);
  const last = hall.far ? hall.far[hall.far.length - 1][0] + 0.4 : 0;
  const sec = Math.min(4.6, Math.max(last, hall.tail[0] * 1.02));
  const at = [lx * 0.42, ly * 0.46, 1.6];
  const from = [lx * 0.61, ly * 0.55, 1.3];
  const out = [secs(sec), secs(sec)] as [Wave, Wave];
  const order = 4;
  // The sound itself is played dry, so only its echoes belong here.
  const direct = Math.hypot(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
  for (let ear = 0; ear < 2; ear++) {
    const early = secs(Math.min(sec, 0.4));
    const y = at[1] + (ear ? 0.11 : -0.11);
    for (let i = -order; i <= order; i++)
      for (let j = -order; j <= order; j++)
        for (let k = -2; k <= 2; k++) {
          const n = Math.abs(i) + Math.abs(j) + Math.abs(k);
          if (n === 0 || n > order) continue;
          const px = i % 2 ? (i + 1) * lx - from[0] : i * lx + from[0];
          const py = j % 2 ? (j + 1) * ly - from[1] : j * ly + from[1];
          const pz = k % 2 ? (k + 1) * lz - from[2] : k * lz + from[2];
          const d = Math.hypot(px - at[0], py - y, pz - at[2]);
          // Heads cast a shadow on whatever comes from the other side.
          const side = (py - at[1]) / d;
          const shade = 0.62 + 0.38 * (ear ? side : -side);
          const s = Math.round(((d - direct) / 343) * RATE);
          if (s < early.length) early[s] += (Math.pow(hall.wall, n) * shade * direct) / d;
        }
    // Rough stone does not mirror highs.
    filter(early, 'low', 5200, 0.6);
    lay(out[ear], early, 0, 1.1);
    const mix = Math.min(0.06, (Math.cbrt(lx * ly * lz) / 343) * 1.4);
    const bands: [Wave, number][] = [
      [filter(noise(rng, sec), 'low', 320, 0.6), hall.tail[0]],
      [filter(noise(rng, sec), 'band', 1100, 0.55), hall.tail[1]],
      [filter(noise(rng, sec), 'band', 4200, 0.6), hall.tail[2]],
    ];
    for (const [x, t60] of bands) {
      shape(x, (t) => Math.min(1, t / mix) * Math.exp((-6.9 * t) / t60));
      lay(out[ear], x, 0, hall.deep * 0.05);
    }
    for (const [t, k, pan] of hall.far ?? []) {
      // Far rock gives back a smear, and the air on the way eats its edges.
      const answer = shape(
        filter(noise(rng, 0.12, 'pink'), 'low', 1500 - t * 900, 0.6),
        (s) => Math.min(1, s / 0.012) * Math.exp(-s * 34),
      );
      lay(
        out[ear],
        answer,
        t + (ear ? 0.0004 : 0) * pan,
        k * 0.12 * (1 + (ear ? pan : -pan) * 0.7),
      );
    }
  }
  // All places give back the same amount of sound, whatever their size, and as much to each ear.
  for (const w of out) {
    let sum = 0;
    for (let i = 0; i < w.length; i++) sum += w[i] * w[i];
    const k = 1 / Math.sqrt(sum);
    for (let i = 0; i < w.length; i++) w[i] *= k;
  }
  return out;
}
