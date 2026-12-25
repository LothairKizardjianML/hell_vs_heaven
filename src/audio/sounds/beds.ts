import type { Rng } from '../../core/rng';
import { filter, gust, noise } from '../synth/filter';
import { blaze, bowl, ring, snap, strew, wet } from '../synth/matter';
import type { Book } from '../synth/recipe';
import { pant } from '../synth/voice';
import { shape, stack, wander, type Curve, type Wave } from '../synth/wave';
import { chant } from './magic';

/**
 * What a place sounds like when nothing happens. Every bed runs for its own odd number of seconds,
 * so several together never repeat, and each is played twice at once, apart, to fill the room.
 */

const wind = (rng: Rng, sec: number, f: number, q: number, sway: number): Wave => {
  const a = wander(rng, 0.7);
  const b = wander(rng, 2.3);
  const force: Curve = (t) => 0.55 + 0.35 * a(t) + 0.12 * b(t);
  return gust(
    rng,
    sec,
    (t) => f * (1 + sway * a(t) + 0.08 * b(t)),
    q,
    (t) => force(t) ** 1.4 * 2,
    'pink',
  );
};

export const BEDS: Book = {
  'bed.wind': {
    db: -30,
    takes: 1,
    loop: 1.5,
    make: (rng) =>
      stack([wind(rng, 14.5, 190, 1.2, 0.4)], [gust(rng, 14.5, 70, 0.7, () => 1, 'brown'), 0, 1.2]),
  },
  /** Wind that finds a crack and whistles in it. */
  'bed.draft': {
    db: -34,
    takes: 1,
    loop: 1.5,
    make: (rng) => stack([wind(rng, 12.5, 620, 7, 0.32)], [wind(rng, 12.5, 930, 11, 0.25), 0, 0.5]),
  },
  /** High up, where nothing stands in its way. */
  'bed.sky': {
    db: -30,
    takes: 1,
    loop: 1.5,
    make: (rng) =>
      stack([wind(rng, 13.5, 420, 0.8, 0.35)], [wind(rng, 13.5, 1500, 0.7, 0.3), 0, 0.35]),
  },
  /** Embers a few steps away. */
  'bed.embers': {
    db: -33,
    takes: 1,
    loop: 1,
    make: (rng) => {
      const slow = wander(rng, 0.8);
      const pops = Array.from({ length: 8 }, () => snap(rng, rng.range(900, 5200), 2.6, 0.014));
      return stack(
        [blaze(rng, 10, (t) => 0.45 + 0.2 * slow(t), 1.5, 5)],
        [
          strew(
            rng,
            10,
            pops,
            () => 9,
            () => 1.3,
            [0.4, 1.4],
          ),
        ],
      );
    },
  },
  /** A fire to sit by. */
  'bed.fire': {
    db: -27,
    takes: 1,
    loop: 1,
    make: (rng) => {
      const slow = wander(rng, 1.4);
      return blaze(rng, 9, (t) => 0.7 + 0.25 * slow(t), 0.9, 16);
    },
  },
  /** The breath of a very large cave. */
  'bed.cave': {
    db: -32,
    takes: 1,
    loop: 1.5,
    make: (rng) => {
      const slow = wander(rng, 0.5);
      const air = noise(rng, 14, 'brown');
      return stack(
        [
          ring(
            rng,
            [
              [41, 1, 0.8],
              [58, 0.8, 0.7],
              [87, 0.5, 0.5],
              [131, 0.25, 0.4],
            ],
            14,
            { by: air.slice(), vary: 0.2 },
          ),
        ],
        [shape(filter(air, 'band', 240, 0.8), (t) => 0.5 + 0.4 * slow(t)), 0, 0.7],
      );
    },
  },
  /** Dark water against stone. */
  'bed.water': {
    db: -32,
    takes: 1,
    loop: 1.2,
    make: (rng) => {
      const lap: Curve = (t) =>
        Math.max(0, Math.sin(t * 1.15) * 0.6 + Math.sin(t * 1.9 + 1) * 0.4) ** 1.5;
      return stack(
        [
          gust(
            rng,
            13,
            (t) => 380 + 260 * lap(t),
            0.7,
            (t) => 0.25 + lap(t),
            'pink',
          ),
          0,
          1.1,
        ],
        [
          wet(
            rng,
            13,
            (t) => 3 + 22 * lap(t),
            (t) => 0.4 + lap(t),
            420,
            1.2,
          ),
          0,
          0.7,
        ],
      );
    },
  },
  /** Molten rock, turning over. */
  'bed.lava': {
    db: -31,
    takes: 1,
    loop: 1.2,
    make: (rng) => {
      const slow = wander(rng, 0.7);
      return stack(
        [gust(rng, 12, 95, 0.7, (t) => 0.8 + 0.3 * slow(t), 'brown'), 0, 2.4],
        [
          wet(
            rng,
            12,
            () => 5,
            () => 1,
            130,
            0.9,
          ),
          0,
          1,
        ],
        [gust(rng, 12, 2800, 0.5, (t) => 0.08 + 0.06 * slow(t), 'white'), 0, 0.5],
      );
    },
  },
  /** Voices behind many walls. They hold one open fifth and never arrive anywhere. */
  'bed.choir': {
    db: -37,
    takes: 1,
    loop: 2,
    make: (rng) => {
      const a = wander(rng, 0.35);
      const x = chant(rng, 15, [147, 220, 294], 'uouoouou', (t) => 0.6 + 0.35 * a(t), 1.02);
      return filter(x, 'low', 900, 0.6);
    },
  },
  /** The damned, much too far below to be told apart. */
  'bed.damned': {
    db: -37,
    takes: 1,
    loop: 1.5,
    make: (rng) => {
      const parts = [1.25, 1.1, 0.95].map((size) => {
        const a = wander(rng, 0.9);
        return pant(rng, 13, (t) => Math.max(0, a(t)), 'uoaouaouo', size, 0.2);
      });
      return filter(stack(...parts.map((x) => [x] as const)), 'low', 1100, 0.6);
    },
  },
  /** The metal of a great bell, humming because of the wind. */
  'bed.bronze': {
    db: -38,
    takes: 1,
    loop: 2,
    make: (rng) => {
      const a = wander(rng, 0.4);
      return ring(rng, bowl(98, 3, 6), 13, {
        by: shape(noise(rng, 13, 'pink'), (t) => 0.5 + 0.4 * a(t)),
        beat: 0.004,
      });
    },
  },
};
