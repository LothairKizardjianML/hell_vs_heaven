import { Rng } from '../../core/rng';
import { gust, noise } from '../synth/filter';
import {
  bar,
  blaze,
  bowl,
  burst,
  church,
  cloth,
  held,
  links,
  plate,
  ring,
  rubble,
  scrape,
  skin,
  snap,
  splinter,
  strew,
  thump,
  tone,
  wingbeat,
  type Mode,
} from '../synth/matter';
import { pluck } from '../synth/pluck';
import type { Book } from '../synth/recipe';
import { pant, throng, utter } from '../synth/voice';
import {
  drive,
  fall,
  glide,
  hump,
  lay,
  line,
  secs,
  shape,
  stack,
  wander,
  type Wave,
} from '../synth/wave';
import { ARMOUR, GATE, SLAB, whoosh } from './arms';
import { chant } from './magic';

/** The great moments, the things in a room, and the interface. */

const COIN: Mode[] = [
  [2310, 1, 0.28],
  [5180, 0.8, 0.2],
  [5290, 0.6, 0.2],
  [8420, 0.5, 0.12],
  [9100, 0.4, 0.1],
  [12100, 0.3, 0.07],
];
const TAMTAM: Mode[] = plate(new Rng(91), 62, 5200, 60, 4.2, 0.75);

/** A bell so large that it is felt: hum, note, and a slow quarrel between its halves. */
const great = (rng: Rng, f: number, sec: number, soft = 1.6): Wave =>
  stack(
    [ring(rng, church(f, sec * 1.5, 0.7), sec, { ms: soft, beat: 0.0018, vary: 0.3 })],
    [snap(rng, 700, 0.5, 0.05), 0, 0.5],
    [ring(rng, held(GATE, 0.2), 0.3, { ms: 0.8 }), 0, 0.3],
  );

/** A horn of bone, blown too hard. */
const warhorn = (rng: Rng, sec: number, f: number): Wave => {
  const x = utter(rng, {
    sec,
    mouth: 'uoo',
    size: 1.7,
    rough: 0.28,
    breath: 0.25,
    pitch: glide(0, f * 0.9, 0.12, f, sec * 0.8, f * 1.01, sec, f * 0.94),
    level: line(0, 0, 0.09, 0.8, sec * 0.6, 1, sec, 0),
  });
  return drive(x, 2.2);
};

const heavyDoor = (rng: Rng, sec: number): Wave =>
  stack(
    [
      scrape(rng, GATE, sec, glide(0, 26, sec * 0.6, 90, sec, 40), hump(sec * 0.4, sec, 0.8)),
      0,
      0.8,
    ],
    [scrape(rng, SLAB, sec, () => 130, hump(sec * 0.5, sec, 0.8)), 0, 0.8],
    [gust(rng, sec, 110, 0.7, hump(sec * 0.5, sec, 0.9), 'brown'), 0, 2],
  );

const latch = (rng: Rng, size = 1): Wave =>
  stack(
    [ring(rng, bar(620 / size, 6, 0.09), 0.12, { ms: 0.25 }), 0, 0.8],
    [snap(rng, 2200 / size, 0.8, 0.01), 0, 0.8],
    [thump(150 / size, 80 / size, 0.05), 0, 0.5],
  );

export const WORLD: Book = {
  // Deaths and lives.
  /** Under the last cry of any monster: what leaves it. */
  'kill.hell': {
    db: -17,
    takes: 4,
    make: (rng) =>
      stack(
        [blaze(rng, 0.7, (t) => Math.min(1, t / 0.02) * Math.exp(-t * 4.5), 0.9, 90)],
        [gust(rng, 0.7, glide(0, 260, 0.7, 1300), 2, hump(0.16, 0.7, 1), 'pink'), 0.04, 1.2],
      ),
  },
  'kill.heaven': {
    db: -17.5,
    takes: 4,
    make: (rng) =>
      stack(
        [gust(rng, 0.8, glide(0, 420, 0.8, 2400), 2, hump(0.2, 0.8, 1), 'pink'), 0, 1.4],
        [chant(rng, 0.7, [440, 523], 'ou', hump(0.14, 0.7, 1)), 0.02, 0.5],
        [ring(rng, church(880, 0.8), 0.7, { ms: 0.4 }), 0.03, 0.2],
      ),
  },
  'ko.hell': {
    db: -7.5,
    takes: 2,
    rank: 3,
    wet: 0.8,
    make: (rng) =>
      drive(
        stack(
          [burst(rng, 1.4, 1)],
          [blaze(rng, 2, (t) => Math.min(1, t / 0.02) * Math.exp(-t * 1.8), 1.7, 120), 0, 0.9],
          [great(rng, 82, 2.6, 0.8), 0.05, 0.7],
          [
            throng(
              rng,
              {
                sec: 1.6,
                mouth: 'aoou',
                size: 1.3,
                rough: 0.7,
                breath: 0.5,
                pitch: glide(0, 190, 1.6, 74),
                level: line(0, 0, 0.05, 1, 1.6, 0),
              },
              [
                [1, 1],
                [1.5, 0.7],
                [0.5, 0.8],
                [1.26, 0.6],
              ],
            ),
            0.06,
            0.5,
          ],
        ),
        2.4,
      ),
  },
  'ko.heaven': {
    db: -8,
    takes: 2,
    rank: 3,
    wet: 0.9,
    make: (rng) =>
      drive(
        stack(
          [burst(rng, 1.3, 1.4), 0, 0.9],
          [great(rng, 110, 2.8, 0.5), 0.03, 0.9],
          [chant(rng, 2, [220, 330, 349, 440], 'aou', line(0, 0, 0.05, 1, 2, 0)), 0.05, 0.9],
          [ring(rng, plate(new Rng(93), 900, 9000, 30, 1.1), 1.2, { ms: 0.1 }), 0, 0.25],
        ),
        1.9,
      ),
  },
  'respawn.hell': {
    db: -15,
    takes: 2,
    rank: 2,
    wet: 0.5,
    make: (rng) =>
      stack(
        [blaze(rng, 1.2, hump(0.45, 1.2, 1.2), 1.1, 90)],
        [links(rng, 0.9, line(0, 30, 0.5, 120, 0.9, 20), hump(0.45, 0.9, 1)), 0, 0.5],
        [pant(rng, 0.7, hump(0.45, 0.7, 1), 'uoa', 1.15, 0.6), 0.35, 1.2],
      ),
  },
  'respawn.heaven': {
    db: -15.5,
    takes: 2,
    rank: 2,
    wet: 0.7,
    make: (rng) =>
      stack(
        [chant(rng, 1.3, [294, 392, 587], 'uoa', hump(0.5, 1.3, 1)), 0, 1],
        [wingbeat(rng, 0.45), 0.3, 1],
        [wingbeat(rng, 0.45), 0.72, 0.8],
        [ring(rng, church(587, 2), 1.4, { ms: 0.6 }), 0.1, 0.2],
      ),
  },
  /** A gold thief is gone, and laughs about it. */
  escape: {
    db: -17,
    takes: 1,
    make: (rng) =>
      stack(
        [
          utter(rng, {
            sec: 0.7,
            mouth: 'iaiaia',
            size: 0.55,
            rough: 0.5,
            breath: 0.3,
            pitch: glide(0, 520, 0.7, 300),
            level: (t) => Math.abs(Math.sin(t * 30)) * (1 - t / 0.7),
          }),
        ],
        [strew(rng, 0.7, [ring(rng, COIN, 0.3, { ms: 0.08 })], () => 26, fall(0.7)), 0, 0.5],
        [whoosh(rng, { low: 380, edge: 1500, sec: 0.5, at: 0.1 }), 0.1, 0.8],
      ),
  },

  // Alarms.
  ambush: {
    db: -12,
    takes: 1,
    rank: 3,
    wet: 0.6,
    make: (rng) =>
      stack(
        [warhorn(rng, 1.3, 98)],
        [warhorn(rng, 1.1, 147), 0.24, 0.6],
        [skin(rng, 66, 0.7, 0.9), 0, 0.8],
        [heavyDoor(rng, 0.8), 0.1, 0.4],
      ),
  },
  invade: {
    db: -10.5,
    takes: 1,
    rank: 3,
    wet: 0.8,
    make: (rng) =>
      stack(
        [great(rng, 73, 3.4, 2), 0, 1],
        [ring(rng, TAMTAM, 3.2, { ms: 2.5, bloom: 0.16, vary: 0.4 }), 0, 0.5],
        [warhorn(rng, 2.1, 73), 0.35, 0.5],
        [chant(rng, 2.2, [147, 156], 'uou', hump(1, 2.2, 1), 1.15), 0.4, 0.5],
      ),
  },
  /** The great drum and gong that open and close things. */
  gong: {
    db: -12.5,
    takes: 1,
    rank: 2,
    wet: 0.7,
    loose: 0,
    make: (rng) =>
      stack(
        [ring(rng, TAMTAM, 3.6, { ms: 3, bloom: 0.12, vary: 0.4 }), 0, 1],
        [skin(rng, 58, 0.9, 0.6), 0, 0.9],
      ),
  },
  /** The gates open and the duel begins. */
  fight: {
    db: -10.5,
    takes: 1,
    rank: 3,
    wet: 0.8,
    loose: 0,
    make: (rng) =>
      drive(
        stack(
          [great(rng, 98, 3.2, 0.7), 0, 1],
          [skin(rng, 60, 1, 1), 0, 1],
          [
            chant(rng, 1.3, [147, 220, 294], 'oa', line(0, 0, 0.03, 1, 0.4, 0.6, 1.3, 0), 1.1),
            0,
            0.8,
          ],
          [ring(rng, TAMTAM, 2.6, { ms: 1.5, bloom: 0.1 }), 0, 0.4],
        ),
        1.5,
      ),
  },
  /** Counting down: a drum on the side, then the same drum closer. */
  count: {
    db: -16,
    takes: 2,
    rank: 2,
    wet: 0.6,
    loose: 0.01,
    make: (rng) =>
      stack([skin(rng, 74, 0.6, 0.8)], [ring(rng, held(GATE, 0.2), 0.3, { ms: 1 }), 0, 0.3]),
  },
  /** The last ten seconds of a hunt: a tower clock. */
  tick: {
    db: -21,
    takes: 2,
    rank: 2,
    loose: 0.005,
    wet: 0.4,
    make: (rng) =>
      stack(
        [ring(rng, bar(410, 7, 0.16), 0.25, { ms: 0.25 }), 0, 0.8],
        [snap(rng, 1900, 0.8, 0.012), 0, 0.6],
        [ring(rng, church(208, 0.5), 0.4, { ms: 1.4 }), 0, 0.2],
      ),
  },
  /** Time is up. */
  timeup: {
    db: -11,
    takes: 1,
    rank: 3,
    wet: 0.9,
    loose: 0,
    make: (rng) =>
      stack([great(rng, 87, 4, 1.4)], [ring(rng, TAMTAM, 3, { ms: 3, bloom: 0.2 }), 0, 0.3]),
  },

  // The hunt.
  /** The dead leave a breath behind, and the living draw it in. */
  xp: {
    db: -29,
    takes: 7,
    rank: 0,
    loose: 0.09,
    make: (rng) =>
      stack(
        [gust(rng, 0.16, glide(0, 700, 0.16, 2100), 5, hump(0.08, 0.16), 'pink'), 0, 2],
        [ring(rng, bowl(rng.pick([587, 698, 784, 880]), 0.3, 4), 0.25, { ms: 1.2 }), 0.03, 0.1],
      ),
  },
  coin: {
    db: -25,
    takes: 6,
    rank: 0,
    loose: 0.06,
    make: (rng) =>
      stack(
        [ring(rng, COIN, 0.3, { ms: 0.06, vary: 0.8, beat: 0.002 })],
        [ring(rng, COIN, 0.25, { ms: 0.08, vary: 0.9 }), rng.range(0.03, 0.07), 0.5],
        [ring(rng, COIN, 0.2, { ms: 0.08, vary: 0.9 }), rng.range(0.09, 0.13), 0.25],
      ),
  },
  life: {
    db: -20,
    takes: 3,
    make: (rng) =>
      stack(
        [thump(92, 56, 0.14, 0.006), 0, 0.8],
        [thump(84, 52, 0.16, 0.006), 0.17, 0.6],
        [pant(rng, 0.5, hump(0.2, 0.5), 'uo', 1, 0.4), 0.02, 0.9],
        [ring(rng, bowl(440, 0.8, 5), 0.7, { ms: 1.4, bloom: 0.03, beat: 0.004 }), 0.04, 0.25],
      ),
  },
  /** A new level: a struck bell, and the side that takes notice. */
  'levelup.hell': {
    db: -14.5,
    takes: 1,
    rank: 2,
    wet: 0.6,
    loose: 0,
    make: (rng) =>
      stack(
        [great(rng, 147, 2.4, 0.6), 0, 0.8],
        [blaze(rng, 1.2, hump(0.2, 1.2, 1), 1.1, 80), 0, 0.6],
        [chant(rng, 1.7, [147, 220, 294], 'uoa', hump(0.4, 1.7, 1), 1.15), 0.05, 0.9],
        [skin(rng, 73, 0.6, 0.8), 0, 0.6],
      ),
  },
  'levelup.heaven': {
    db: -15,
    takes: 1,
    rank: 2,
    wet: 0.7,
    loose: 0,
    make: (rng) =>
      stack(
        [great(rng, 294, 2.4, 0.5), 0, 0.6],
        [chant(rng, 1.7, [294, 440, 587, 740], 'uoa', hump(0.4, 1.7, 1), 0.88), 0.05, 0.9],
        [ring(rng, bowl(1174, 1.6, 5), 1.5, { ms: 0.4, beat: 0.004 }), 0.02, 0.12],
      ),
  },
  /** A card is taken: a wax seal pressed, and an answer. */
  pick: {
    db: -18,
    takes: 2,
    rank: 2,
    make: (rng) =>
      stack(
        [thump(130, 62, 0.12), 0, 0.8],
        [cloth(rng, 0.2, fall(0.2, 0.006), 0.8, 1800), 0, 0.9],
        [ring(rng, church(440, 1.4), 1.2, { ms: 0.8, beat: 0.002 }), 0.03, 0.45],
      ),
  },
  /** Nothing is left alive. The bars go up. */
  clear: {
    db: -14.5,
    takes: 1,
    rank: 2,
    wet: 0.6,
    loose: 0,
    make: (rng) =>
      stack(
        [great(rng, 110, 3, 1.4), 0, 1],
        [heavyDoor(rng, 1.1), 0.12, 0.6],
        [links(rng, 1, () => 70, hump(0.5, 1, 1), 1.6), 0.12, 0.5],
        [ring(rng, held(GATE, 0.4), 0.8, { ms: 0.7 }), 1.16, 0.6],
      ),
  },
  chest: {
    db: -15.5,
    takes: 1,
    rank: 2,
    make: (rng) =>
      stack(
        [latch(rng, 1.2), 0, 1],
        [scrape(rng, bar(230, 8, 0.12), 0.5, glide(0, 40, 0.5, 120), hump(0.3, 0.5)), 0.1, 0.8],
        [splinter(rng, 0.1, () => 60, fall(0.1), 260), 0.58, 0.6],
        [thump(130, 70, 0.1), 0.58, 0.7],
        [
          strew(rng, 0.8, [ring(rng, COIN, 0.3, { ms: 0.07 })], glide(0, 26, 0.8, 5), fall(0.8)),
          0.5,
          0.5,
        ],
        [chant(rng, 1.1, [294, 440], 'uo', hump(0.4, 1.1, 1)), 0.45, 0.4],
      ),
  },
  door: {
    db: -15,
    takes: 2,
    rank: 2,
    wet: 0.6,
    make: (rng) =>
      stack(
        [latch(rng, 1.8), 0, 0.9],
        [heavyDoor(rng, 0.9), 0.06, 1],
        [gust(rng, 1, glide(0, 180, 1, 700), 1, hump(0.5, 1, 1), 'pink'), 0.1, 1.4],
      ),
  },
  /** Boiling stone, or thorns of light. */
  'lava.hell': {
    db: -14,
    takes: 3,
    rank: 2,
    make: (rng) =>
      stack(
        [gust(rng, 0.7, 3600, 0.5, fall(0.65, 0.01), 'white'), 0, 0.5],
        [blaze(rng, 0.8, (t) => Math.min(1, t / 0.01) * Math.exp(-t * 4), 1.1, 160), 0, 1],
        [thump(130, 52, 0.18), 0, 0.7],
      ),
  },
  'lava.heaven': {
    db: -14.5,
    takes: 3,
    rank: 2,
    make: (rng) =>
      stack(
        [cloth(rng, 0.3, fall(0.3, 0.004), 1.6, 3000), 0, 1],
        [ring(rng, bowl(1046, 0.8, 7), 0.8, { ms: 0.1, beat: 0.006 }), 0, 0.4],
        [thump(150, 62, 0.14), 0, 0.7],
      ),
  },
  buy: {
    db: -19,
    takes: 3,
    make: (rng) =>
      stack(
        [
          strew(rng, 0.4, [ring(rng, COIN, 0.25, { ms: 0.08 })], glide(0, 60, 0.4, 14), fall(0.4)),
          0,
          0.8,
        ],
        [cloth(rng, 0.25, hump(0.06, 0.25), 1, 1200), 0, 0.9],
        [ring(rng, bar(230, 5, 0.1), 0.15, { ms: 0.8 }), 0.05, 0.5],
      ),
  },
  /** Bars that will not move. */
  deny: {
    db: -21,
    takes: 3,
    make: (rng) =>
      stack(
        [ring(rng, held(GATE, 0.07), 0.2, { ms: 0.9 }), 0, 0.8],
        [thump(120, 70, 0.08), 0, 0.7],
        [ring(rng, held(GATE, 0.06), 0.2, { ms: 1.1 }), 0.11, 0.5],
        [thump(104, 62, 0.08), 0.11, 0.5],
      ),
  },
  reclaim: {
    db: -16,
    takes: 1,
    rank: 2,
    wet: 0.5,
    make: (rng) =>
      stack(
        [pant(rng, 0.9, hump(0.5, 0.9, 1), 'uoa', 1, 0.4), 0, 1],
        [chant(rng, 1.1, [220, 330], 'uo', hump(0.4, 1.1, 1)), 0, 0.6],
        [strew(rng, 0.7, [ring(rng, COIN, 0.3, { ms: 0.08 })], () => 24, hump(0.3, 0.7)), 0.2, 0.4],
      ),
  },
  // Streaks. Hell keeps count on drums, Heaven in voices.
  'streak.hell': {
    db: -14,
    takes: 2,
    rank: 2,
    wet: 0.5,
    make: (rng) =>
      stack(
        [skin(rng, 82, 0.5, 1.1)],
        [skin(rng, 82, 0.5, 1.2), 0.15, 0.8],
        [skin(rng, 66, 0.8, 1.2), 0.3, 1.1],
        [
          throng(
            rng,
            {
              sec: 0.7,
              mouth: 'oa',
              size: 1.2,
              rough: 0.75,
              breath: 0.3,
              pitch: glide(0, 120, 0.7, 92),
              level: hump(0.08, 0.7, 1),
            },
            [
              [1, 1],
              [0.75, 0.8],
              [1.5, 0.5],
            ],
          ),
          0.3,
          0.8,
        ],
      ),
  },
  'streak.heaven': {
    db: -15,
    takes: 2,
    rank: 2,
    wet: 0.6,
    make: (rng) =>
      stack(
        [ring(rng, church(587, 1.4), 1, { ms: 0.3 }), 0, 0.4],
        [ring(rng, church(698, 1.4), 1, { ms: 0.3 }), 0.13, 0.4],
        [ring(rng, church(880, 1.8), 1.2, { ms: 0.3 }), 0.26, 0.5],
        [chant(rng, 1.1, [440, 587, 880], 'ua', hump(0.3, 1.1, 1), 0.85), 0.2, 0.7],
      ),
  },
  /** Two blessings belong together and swear to it. */
  oath: {
    db: -12.5,
    takes: 1,
    rank: 2,
    wet: 0.8,
    loose: 0,
    make: (rng) =>
      stack(
        [great(rng, 147, 3, 0.8), 0, 0.9],
        [chant(rng, 2.2, [147, 220, 294, 349, 440], 'uoa', hump(0.8, 2.2, 1), 1), 0.05, 1],
        [ring(rng, ARMOUR, 0.4, { ms: 0.4 }), 0, 0.3],
      ),
  },
  // The lost soul.
  soul: {
    db: -16,
    takes: 1,
    rank: 2,
    wet: 0.9,
    make: (rng) => {
      const sway = wander(rng, 4);
      return stack(
        [
          utter(rng, {
            sec: 2.2,
            mouth: 'uouao',
            size: 0.85,
            rough: 0.02,
            breath: 0.7,
            pitch: (t) =>
              glide(0, 392, 0.6, 466, 1.3, 440, 2.2, 330)(t) *
              (1 + 0.012 * Math.sin(t * 31) + 0.01 * sway(t)),
            level: hump(0.8, 2.2, 1),
          }),
        ],
        [
          ring(rng, bowl(784, 2, 5), 2.2, {
            by: shape(noise(rng, 2.2, 'pink'), hump(1, 2.2)),
            beat: 0.006,
          }),
          0,
          0.7,
        ],
      );
    },
  },
  'soul.gone': {
    db: -18,
    takes: 2,
    wet: 0.9,
    make: (rng) =>
      stack(
        [pant(rng, 1.3, hump(0.2, 1.3, 1), 'aou', 0.9, 0.3), 0, 1],
        [
          utter(rng, {
            sec: 1.3,
            mouth: 'aou',
            size: 0.85,
            rough: 0,
            breath: 0.8,
            pitch: glide(0, 440, 1.3, 262),
            level: hump(0.15, 1.3, 1),
          }),
          0,
          0.7,
        ],
      ),
  },
  'claim.hell': {
    db: -12,
    takes: 1,
    rank: 2,
    wet: 0.7,
    make: (rng) =>
      stack(
        [pant(rng, 0.6, line(0, 0, 0.5, 1, 0.6, 0), 'uoa', 1.3, 0.6), 0, 1.4],
        [burst(rng, 0.5, 0.8), 0.5, 0.6],
        [chant(rng, 1.4, [147, 220, 294], 'oa', hump(0.15, 1.4, 1), 1.2), 0.5, 1],
        [blaze(rng, 1.2, hump(0.1, 1.2, 1), 1.2, 80), 0.5, 0.7],
      ),
  },
  'claim.heaven': {
    db: -12.5,
    takes: 1,
    rank: 2,
    wet: 0.8,
    make: (rng) =>
      stack(
        [gust(rng, 0.6, glide(0, 500, 0.6, 2600), 2, line(0, 0, 0.5, 1, 0.6, 0), 'pink'), 0, 1.6],
        [great(rng, 294, 2.2, 0.5), 0.5, 0.7],
        [chant(rng, 1.5, [294, 440, 587, 880], 'oa', hump(0.15, 1.5, 1), 0.88), 0.5, 1],
      ),
  },

  // The belfry.
  'bell.hit': {
    db: -14,
    takes: 3,
    rank: 2,
    wet: 0.6,
    loose: 0.004,
    make: (rng) =>
      stack(
        [ring(rng, church(196, 2.4, 0.4), 2, { ms: 0.2, beat: 0.002, vary: 0.7 })],
        [snap(rng, 2600, 0.6, 0.02), 0, 0.6],
      ),
  },
  /** The answer, a moment later, for the whole valley. */
  'bell.toll': {
    db: -8.5,
    takes: 1,
    rank: 3,
    wet: 1,
    loose: 0,
    make: (rng) =>
      drive(
        stack(
          [great(rng, 98, 4.4, 1.2), 0, 1],
          [great(rng, 49, 4, 2.4), 0, 0.5],
          [
            gust(rng, 1.2, glide(0, 160, 0.14, 900, 1.2, 120), 0.7, hump(0.12, 1.2, 1), 'pink'),
            0.04,
            1,
          ],
        ),
        1.5,
      ),
  },
  'bell.ready': {
    db: -22,
    takes: 1,
    wet: 0.8,
    loose: 0,
    make: (rng) =>
      stack(
        [links(rng, 0.6, () => 40, hump(0.2, 0.6), 1.8), 0, 0.6],
        [ring(rng, church(196, 2, 1), 1.6, { ms: 2.4 }), 0.2, 0.5],
      ),
  },
};

/** Paper, wax, bone and iron. Quiet, dry, and never a tune. */
export const TOUCH: Book = {
  'ui.move': {
    db: -30,
    takes: 6,
    rank: 1,
    loose: 0.05,
    wet: 0.12,
    make: (rng) =>
      stack(
        [ring(rng, bar(rng.range(880, 960), 4, 0.03), 0.05, { ms: 0.5 }), 0, 0.7],
        [cloth(rng, 0.07, hump(0.012, 0.07), 0.6, 2400), 0, 0.5],
      ),
  },
  'ui.select': {
    db: -22,
    takes: 3,
    rank: 1,
    loose: 0.02,
    wet: 0.35,
    make: (rng) =>
      stack(
        [latch(rng, 1.3)],
        [ring(rng, church(220, 0.9), 0.8, { ms: 1.6 }), 0.004, 0.4],
        [cloth(rng, 0.12, fall(0.12), 0.7, 1500), 0, 0.5],
      ),
  },
  'ui.back': {
    db: -25,
    takes: 3,
    rank: 1,
    wet: 0.2,
    make: (rng) =>
      stack(
        [cloth(rng, 0.18, hump(0.05, 0.18), 0.9, 1300), 0, 1],
        [ring(rng, bar(300, 5, 0.07), 0.1, { ms: 1.2 }), 0.07, 0.7],
        [thump(110, 66, 0.06), 0.07, 0.5],
      ),
  },
  'ui.deny': {
    db: -24,
    takes: 2,
    rank: 1,
    wet: 0.2,
    make: (rng) =>
      stack(
        [ring(rng, bar(190, 5, 0.08), 0.12, { ms: 1.4 }), 0, 1],
        [ring(rng, bar(176, 5, 0.08), 0.12, { ms: 1.4 }), 0.1, 0.7],
        [thump(100, 60, 0.07), 0, 0.6],
      ),
  },
  /** A slider: one bead of a rosary. */
  'ui.bead': {
    db: -28,
    takes: 5,
    rank: 1,
    loose: 0.03,
    wet: 0.1,
    make: (rng) => ring(rng, bar(rng.range(1300, 1420), 4, 0.03), 0.05, { ms: 0.3 }),
  },
  /** A match is over, or a round: a page of a very heavy book. */
  'ui.page': {
    db: -17,
    takes: 1,
    rank: 2,
    wet: 0.7,
    loose: 0,
    make: (rng) =>
      stack(
        [cloth(rng, 0.7, hump(0.3, 0.7), 0.8, 1600), 0, 0.8],
        [thump(100, 48, 0.24), 0.6, 1],
        [great(rng, 147, 2.6, 1.8), 0.6, 0.6],
      ),
  },
};

/** Single sounds that a place makes now and then, somewhere out of sight. */
export const PLACES: Book = {
  'far.bell': {
    db: -30,
    takes: 3,
    rank: 0,
    wet: 1,
    loose: 0.01,
    make: (rng, i) => ring(rng, church([98, 110, 131][i], 5, 1.4), 4, { ms: 3, beat: 0.002 }),
  },
  'far.chain': {
    db: -33,
    takes: 3,
    rank: 0,
    wet: 0.9,
    make: (rng) =>
      stack(
        [links(rng, 1.6, (t) => 8 + 40 * hump(0.6, 1.6)(t), hump(0.6, 1.6, 1), 2.2)],
        [scrape(rng, GATE, 1.2, () => 18, hump(0.5, 1.2)), 0.1, 0.4],
      ),
  },
  'far.stone': {
    db: -33,
    takes: 3,
    rank: 0,
    wet: 0.9,
    make: (rng) => stack([rubble(rng, 1.4, 1.4, 26)], [thump(90, 44, 0.2), 0.02, 0.6]),
  },
  'far.moan': {
    db: -35,
    takes: 3,
    rank: 0,
    wet: 1,
    make: (rng) =>
      utter(rng, {
        sec: 2.2,
        mouth: 'uoum',
        size: 1.3,
        rough: 0.3,
        breath: 0.7,
        pitch: glide(0, 92, 0.8, 118, 2.2, 74),
        level: hump(0.8, 2.2, 1),
      }),
  },
  'far.voice': {
    db: -35,
    takes: 3,
    rank: 0,
    wet: 1,
    make: (rng, i) =>
      chant(
        rng,
        3,
        [
          [294, 440],
          [262, 392],
          [349, 440],
        ][i],
        'uoou',
        hump(1.2, 3, 1),
        0.9,
      ),
  },
  'far.drip': {
    db: -33,
    takes: 6,
    rank: 0,
    wet: 1,
    loose: 0.12,
    make: (rng) => {
      const f = rng.range(700, 1500);
      return stack(
        [tone(0.12, glide(0, f, 0.12, f * 1.5), fall(0.09, 0.001))],
        [snap(rng, 3200, 1, 0.006), 0, 0.2],
      );
    },
  },
  'far.wings': {
    db: -34,
    takes: 3,
    rank: 0,
    wet: 0.8,
    make: (rng) => {
      const x = secs(2.4);
      for (let i = 0; i < 6; i++)
        lay(x, wingbeat(rng, 0.3), i * 0.33, hump(1, 2.4, 1)(i * 0.33 + 0.1));
      return x;
    },
  },
  'far.rumble': {
    db: -30,
    takes: 3,
    rank: 0,
    wet: 0.7,
    make: (rng) => gust(rng, 3.4, 58, 0.8, hump(1.2, 3.4, 1), 'brown'),
  },
  'far.creak': {
    db: -34,
    takes: 3,
    rank: 0,
    wet: 0.8,
    make: (rng) =>
      scrape(
        rng,
        bar(rng.range(120, 170), 9, 0.2),
        1.1,
        glide(0, 14, 0.7, 50, 1.1, 20),
        hump(0.6, 1.1),
      ),
  },
  'far.gust': {
    db: -30,
    takes: 3,
    rank: 0,
    wet: 0.5,
    make: (rng) => {
      const f = rng.range(420, 700);
      const sway = wander(rng, 1.4);
      return gust(rng, 4, (t) => f * (1 + 0.3 * sway(t)), 5, hump(1.7, 4, 1.2), 'pink');
    },
  },
  'far.pluck': {
    db: -34,
    takes: 3,
    rank: 0,
    wet: 1,
    make: (rng, i) =>
      pluck(rng, [147, 220, 175][i], 2, { t60: 2.2, soft: 0.35, at: 0.2, bright: 1800 }),
  },
};
