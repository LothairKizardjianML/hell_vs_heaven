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
  snap,
  splinter,
  thump,
  tone,
  wet,
} from '../synth/matter';
import type { Book, Recipe } from '../synth/recipe';
import { pant, throng, utter } from '../synth/voice';
import {
  RATE,
  drive,
  fall,
  glide,
  hump,
  lay,
  line,
  reverse,
  secs,
  shape,
  stack,
  wander,
  type Curve,
  type Wave,
} from '../synth/wave';
import { GATE, SCYTHE, whoosh } from './arms';

/**
 * Magic, by what it is made of. Every element has the same six sounds, so anything new only has to
 * name its element: `cast` gathers it, `loose` lets it fly, `hit` is a small touch, `burst` a great
 * one, `hum` goes on for as long as it stays, and `mark` clings to a foe.
 */

/** A choir caught in one breath: a few throats on the notes of a chord. */
export function chant(
  rng: Rng,
  sec: number,
  notes: readonly number[],
  mouth: string,
  level: Curve,
  size = 0.95,
): Wave {
  const out = secs(sec);
  for (const f of notes)
    for (let i = 0; i < 2; i++) {
      const off = rng.range(0.992, 1.008);
      const late = rng.range(0, 0.05);
      const sway = wander(rng, 5.5);
      const v = utter(rng, {
        sec,
        mouth,
        size: size * rng.range(0.92, 1.08),
        rough: 0.03,
        breath: 0.35,
        pitch: (t) => f * off * (1 + 0.007 * Math.sin(t * 33 + i * 2) + 0.005 * sway(t)),
        level,
      });
      lay(out, v, late, 1 / Math.sqrt(notes.length));
    }
  return out;
}

/** A bowed glass or bowl: it swells instead of striking. */
const swell = (rng: Rng, f: number, sec: number, count = 5): Wave =>
  ring(rng, bowl(f, sec * 1.3, count), sec, {
    by: shape(noise(rng, sec, 'pink'), hump(sec * 0.45, sec, 1.4)),
    beat: 0.004,
    vary: 0.4,
  });

const FIRE: Book = {
  'fire.cast': {
    db: -19,
    takes: 3,
    make: (rng) =>
      stack(
        [blaze(rng, 0.5, hump(0.26, 0.5, 1.5), 0.9, 90)],
        // Power being drawn in: a burst, backwards.
        [reverse(burst(rng, 0.05, 0.5)).slice(-Math.round(RATE * 0.3)), 0, 0.3],
      ),
  },
  'fire.loose': {
    db: -17,
    takes: 4,
    rank: 2,
    make: (rng) =>
      stack(
        [blaze(rng, 0.6, (t) => Math.min(1, t / 0.02) * Math.exp(-t * 5), 0.8, 60)],
        [whoosh(rng, { low: 260, edge: 900, air: 0.3, sec: 0.35, at: 0.05 }), 0, 1.2],
        [thump(170, 60, 0.13), 0, 0.5],
      ),
  },
  'fire.hit': {
    db: -20,
    takes: 5,
    make: (rng) =>
      stack(
        [blaze(rng, 0.3, (t) => Math.min(1, t / 0.004) * Math.exp(-t * 11), 0.7, 130)],
        [snap(rng, 2300, 0.6, 0.03), 0, 0.4],
      ),
  },
  'fire.burst': {
    db: -11.5,
    takes: 4,
    rank: 2,
    wet: 0.4,
    make: (rng) =>
      drive(
        stack(
          [burst(rng, 0.7)],
          [blaze(rng, 1.1, (t) => Math.min(1, t / 0.03) * Math.exp(-t * 3), 1.2, 120), 0.02, 0.8],
          [rubble(rng, 0.8, 1, 50), 0.08, 0.4],
        ),
        1.9,
      ),
  },
  'fire.hum': {
    db: -25,
    takes: 2,
    rank: 0,
    loop: 0.6,
    make: (rng) => blaze(rng, 4.2, () => 1, 0.9, 16),
  },
  'fire.mark': {
    db: -28,
    takes: 5,
    rank: 0,
    make: (rng) => blaze(rng, 0.22, (t) => Math.min(1, t / 0.006) * Math.exp(-t * 14), 0.6, 110),
  },
};

const HOLY: Book = {
  'holy.cast': {
    db: -20,
    takes: 3,
    make: (rng) =>
      stack(
        [swell(rng, 587, 0.6)],
        [chant(rng, 0.55, [293, 440], 'uo', hump(0.32, 0.55, 1.3)), 0, 0.7],
      ),
  },
  'holy.loose': {
    db: -17.5,
    takes: 4,
    rank: 2,
    make: (rng) =>
      stack(
        [
          ring(rng, bowl(rng.pick([1174, 1318, 988]), 0.7, 6), 0.7, { ms: 0.2, beat: 0.003 }),
          0,
          0.22,
        ],
        [whoosh(rng, { low: 700, edge: 2200, air: 0.7, sec: 0.34, at: 0.05 }), 0, 1],
        [snap(rng, 4200, 0.6, 0.03), 0, 0.3],
      ),
  },
  'holy.hit': {
    db: -20.5,
    takes: 5,
    make: (rng) =>
      stack(
        [
          ring(rng, bowl(rng.pick([1568, 1760, 1976]), 0.35, 5), 0.4, { ms: 0.12, beat: 0.004 }),
          0,
          0.3,
        ],
        [snap(rng, 5200, 0.6, 0.025), 0, 0.5],
      ),
  },
  'holy.burst': {
    db: -12,
    takes: 4,
    rank: 2,
    wet: 0.5,
    make: (rng) =>
      stack(
        [burst(rng, 0.45, 1.5), 0, 0.55],
        [ring(rng, church(rng.pick([392, 440]), 2, 0.6), 1.6, { ms: 0.2, beat: 0.002 }), 0, 0.35],
        [chant(rng, 1, [392, 587, 784], 'oa', line(0, 0, 0.05, 1, 1, 0)), 0, 0.6],
      ),
  },
  'holy.hum': {
    db: -27,
    takes: 2,
    rank: 0,
    loop: 1,
    make: (rng) =>
      stack(
        [chant(rng, 5, [196, 294, 392], 'uouou', () => 1), 0, 1],
        [ring(rng, bowl(784, 3, 4), 5, { by: noise(rng, 5, 'pink'), beat: 0.004 }), 0, 0.3],
      ),
  },
  /** A small bell, answered by the next one up as judgement draws near. */
  'holy.mark': {
    db: -22,
    takes: 3,
    loose: 0.004,
    make: (rng) => ring(rng, church(1174, 0.9), 0.9, { ms: 0.25, beat: 0.0015, vary: 0.4 }),
  },
  'holy.mark.2': {
    db: -20.5,
    takes: 3,
    loose: 0.004,
    make: (rng) =>
      stack(
        [ring(rng, church(1174, 0.9), 0.9, { ms: 0.25, beat: 0.0015 }), 0, 0.7],
        [ring(rng, church(1396, 1.1), 1.1, { ms: 0.2, beat: 0.0015 }), 0.09, 1],
      ),
  },
};

/** What each skill does that its element alone does not. */
const SKILLS: Book = {
  // Hell.
  'cast.firebolt': {
    db: -18,
    takes: 3,
    make: (rng) =>
      stack(
        [blaze(rng, 0.4, hump(0.16, 0.4), 0.8, 90)],
        [
          utter(rng, {
            sec: 0.4,
            mouth: 'uo',
            size: 1.5,
            rough: 0.8,
            breath: 0.5,
            pitch: glide(0, 70, 0.4, 115),
            level: hump(0.18, 0.4),
          }),
          0,
          0.6,
        ],
      ),
  },
  'cast.rush': {
    db: -15.5,
    takes: 3,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [blaze(rng, 0.7, hump(0.12, 0.7, 1.1), 1.3, 90)],
          [
            gust(rng, 0.7, glide(0, 180, 0.15, 620, 0.7, 120), 1, hump(0.12, 0.7, 1.2), 'pink'),
            0,
            2.4,
          ],
          [thump(140, 40, 0.3), 0, 0.7],
        ),
        1.5,
      ),
  },
  'cast.meteor': {
    db: -17,
    takes: 2,
    rank: 2,
    wet: 0.5,
    make: (rng) =>
      stack(
        [
          throng(
            rng,
            {
              sec: 0.75,
              mouth: 'uou',
              size: 1.8,
              rough: 0.7,
              breath: 0.4,
              pitch: glide(0, 58, 0.4, 82, 0.75, 60),
              level: hump(0.35, 0.75),
            },
            [
              [1, 1],
              [1.5, 0.6],
            ],
          ),
        ],
        [gust(rng, 0.8, 120, 0.8, hump(0.5, 0.8), 'brown'), 0, 2.4],
      ),
  },
  /** It falls for as long as it is seen to fall, so this only has to grow. */
  'meteor.fall': {
    db: -17,
    takes: 2,
    rank: 2,
    wet: 0.4,
    make: (rng) =>
      stack(
        [gust(rng, 1, glide(0, 1500, 1, 300), 5, (t) => t ** 1.6 * 2.4, 'pink')],
        [blaze(rng, 1, (t) => t ** 1.5, 1.4, 60), 0, 1],
        [tone(1, glide(0, 640, 1, 170), (t) => 0.08 * t), 0, 1],
      ),
  },
  'cast.chain': {
    db: -17,
    takes: 3,
    rank: 2,
    make: (rng) =>
      stack(
        [links(rng, 0.6, line(0, 60, 0.1, 190, 0.6, 60), hump(0.12, 0.6, 1), 1.1)],
        [whoosh(rng, { low: 380, edge: 1500, air: 0.4, sec: 0.3, at: 0.07 }), 0, 0.8],
        [scrape(rng, GATE, 0.4, () => 240, hump(0.1, 0.4)), 0, 0.2],
      ),
  },
  /** The hook bites. */
  'chain.bite': {
    db: -13.5,
    takes: 3,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [ring(rng, held(SCYTHE, 0.6), 0.5, { ms: 0.15 }), 0, 0.4],
          [snap(rng, 1900, 0.6, 0.03), 0, 1],
          [links(rng, 0.6, glide(0, 260, 0.6, 20), fall(0.6), 1.2), 0.01, 0.8],
          [thump(150, 60, 0.12), 0, 0.7],
        ),
        1.6,
      ),
  },
  'cast.eruption': {
    db: -16.5,
    takes: 3,
    rank: 2,
    wet: 0.4,
    make: (rng) =>
      stack(
        [gust(rng, 0.6, glide(0, 60, 0.6, 190), 0.8, hump(0.45, 0.6, 1), 'brown'), 0, 3.4],
        [rubble(rng, 0.6, 1.2, 40), 0, 0.5],
        [thump(90, 38, 0.3), 0, 0.8],
      ),
  },
  'pillar.burst': {
    db: -12.5,
    takes: 4,
    rank: 2,
    wet: 0.4,
    make: (rng) =>
      drive(
        stack(
          [blaze(rng, 0.9, (t) => Math.min(1, t / 0.02) * Math.exp(-t * 3.4), 1.6, 100), 0, 1.4],
          [
            gust(rng, 0.6, glide(0, 160, 0.12, 900, 0.6, 200), 0.8, hump(0.07, 0.6, 1), 'pink'),
            0,
            2.4,
          ],
          [thump(130, 36, 0.4), 0, 0.9],
          [rubble(rng, 0.7, 1, 60), 0.05, 0.4],
        ),
        1.8,
      ),
  },
  'cast.bloodpact': {
    db: -14.5,
    takes: 2,
    rank: 2,
    wet: 0.4,
    make: (rng) =>
      stack(
        [scrape(rng, SCYTHE, 0.12, glide(0, 900, 0.12, 400), hump(0.03, 0.12)), 0, 0.5],
        [wet(rng, 0.4, glide(0, 150, 0.4, 14), fall(0.4), 420, 2.4), 0.06, 0.9],
        [thump(82, 40, 0.3, 0.008), 0.1, 1],
        [thump(70, 38, 0.32, 0.008), 0.36, 0.9],
        [
          throng(
            rng,
            {
              sec: 0.7,
              mouth: 'ura',
              size: 1.25,
              rough: 0.85,
              breath: 0.3,
              pitch: glide(0, 80, 0.3, 135, 0.7, 88),
              level: hump(0.25, 0.7, 1.2),
            },
            [
              [1, 1],
              [0.5, 0.7],
            ],
          ),
          0.1,
          0.8,
        ],
      ),
  },
  // Heaven.
  'cast.lance': {
    db: -18.5,
    takes: 3,
    make: (rng) =>
      stack(
        [ring(rng, bowl(880, 0.9, 6), 0.8, { ms: 0.3, bloom: 0.02, beat: 0.003 }), 0, 0.4],
        [ring(rng, bowl(1318, 0.9, 6), 0.8, { ms: 0.3, bloom: 0.02, beat: 0.003 }), 0.09, 0.4],
        [gust(rng, 0.3, line(0, 900, 0.3, 3200), 1.6, hump(0.18, 0.3), 'pink'), 0, 0.9],
      ),
  },
  'cast.ascend': {
    db: -15.5,
    takes: 3,
    rank: 2,
    wet: 0.4,
    make: (rng) =>
      stack(
        [
          gust(rng, 0.8, glide(0, 260, 0.25, 1500, 0.8, 700), 1.2, hump(0.14, 0.8, 1.1), 'pink'),
          0,
          2.2,
        ],
        [chant(rng, 0.8, [294, 440, 587], 'ua', hump(0.2, 0.8, 1)), 0, 0.8],
        [cloth(rng, 0.5, hump(0.1, 0.5), 1.4, 3600), 0.02, 0.8],
      ),
  },
  'cast.judgment': {
    db: -16.5,
    takes: 2,
    rank: 2,
    wet: 0.6,
    make: (rng) =>
      stack(
        [ring(rng, church(220, 3, 0.8), 1.8, { ms: 0.6, beat: 0.002 }), 0, 0.6],
        [chant(rng, 1, [220, 330, 440], 'oa', hump(0.5, 1, 1.2)), 0, 0.7],
      ),
  },
  'cast.halo': {
    db: -18,
    takes: 3,
    rank: 2,
    make: (rng) =>
      stack(
        [ring(rng, bowl(698, 1, 7), 1, { ms: 0.15, beat: 0.005 }), 0, 0.4],
        [whoosh(rng, { low: 480, edge: 1900, air: 0.6, sec: 0.36, at: 0.07 }), 0, 1],
      ),
  },
  /** A ring that spins: its tone comes and goes with every turn. */
  'halo.hum': {
    db: -23,
    takes: 1,
    rank: 1,
    loop: 0.4,
    make: (rng) => {
      const turn: Curve = (t) => 0.5 + 0.5 * Math.sin(2 * Math.PI * 9 * t);
      const x = ring(rng, bowl(698, 1.2, 6), 2.4, { by: noise(rng, 2.4, 'pink'), beat: 0.003 });
      lay(
        x,
        gust(
          rng,
          2.4,
          (t) => 1100 + 900 * turn(t),
          2.4,
          (t) => 0.3 + turn(t),
          'pink',
        ),
        0,
        0.5,
      );
      return shape(x, (t) => 0.4 + 0.6 * turn(t));
    },
  },
  'cast.aegis': {
    db: -15.5,
    takes: 2,
    rank: 2,
    wet: 0.5,
    make: (rng) =>
      stack(
        [ring(rng, church(330, 2.6, 0.7), 1.8, { ms: 0.4, beat: 0.002 }), 0, 0.5],
        [ring(rng, bowl(495, 2, 6), 1.6, { ms: 0.8, bloom: 0.05, beat: 0.004 }), 0, 0.4],
        [gust(rng, 0.5, line(0, 500, 0.5, 1700), 1, hump(0.12, 0.5), 'pink'), 0, 1],
      ),
  },
  'aegis.hum': {
    db: -26,
    takes: 1,
    rank: 1,
    loop: 0.6,
    make: (rng) =>
      stack(
        [ring(rng, bowl(495, 2, 5), 3.2, { by: noise(rng, 3.2, 'pink'), beat: 0.005 })],
        [ring(rng, bowl(742, 2, 4), 3.2, { by: noise(rng, 3.2, 'pink'), beat: 0.005 }), 0, 0.5],
      ),
  },
  'cast.sanctuary': {
    db: -15.5,
    takes: 2,
    rank: 2,
    wet: 0.6,
    make: (rng) =>
      stack(
        [chant(rng, 1.7, [196, 294, 392, 494], 'uoa', hump(0.6, 1.7, 1)), 0, 1],
        [ring(rng, church(392, 2.6, 0.8), 1.8, { ms: 0.8, beat: 0.002 }), 0.1, 0.3],
        [gust(rng, 1, glide(0, 240, 1, 900), 0.8, hump(0.3, 1), 'pink'), 0, 0.9],
      ),
  },
  /** Light that stands on the floor and burns. */
  'beam.hum': {
    db: -21,
    takes: 1,
    rank: 1,
    loop: 0.5,
    make: (rng) =>
      stack(
        [chant(rng, 2.9, [440, 659, 880], 'aaa', () => 1), 0, 0.7],
        [gust(rng, 2.9, 2600, 0.8, () => 1, 'pink'), 0, 0.7],
        [ring(rng, bowl(1318, 2, 4), 2.9, { by: noise(rng, 2.9, 'pink'), beat: 0.004 }), 0, 0.5],
      ),
  },
  /** The third mark falls due. A gavel, a great bell, and every voice at once. */
  verdict: {
    db: -10.5,
    takes: 3,
    rank: 2,
    wet: 0.7,
    loose: 0.01,
    make: (rng) =>
      drive(
        stack(
          [ring(rng, church(294, 3.4, 0.6), 2.4, { ms: 0.2, beat: 0.002 }), 0, 0.8],
          [
            chant(rng, 1.5, [294, 440, 587, 698], 'oa', line(0, 0, 0.04, 1, 0.4, 0.7, 1.5, 0)),
            0,
            0.8,
          ],
          [burst(rng, 0.4, 1.6), 0, 0.6],
          [thump(150, 42, 0.4), 0, 0.7],
        ),
        1.5,
      ),
  },
  /** Fire that has piled up lets go all at once. */
  rupture: {
    db: -10,
    takes: 3,
    rank: 2,
    wet: 0.5,
    make: (rng) =>
      drive(
        stack(
          [burst(rng, 1, 0.9)],
          [blaze(rng, 1.2, (t) => Math.min(1, t / 0.01) * Math.exp(-t * 2.8), 1.5, 160), 0, 1.2],
          [
            throng(
              rng,
              {
                sec: 0.7,
                mouth: 'ao',
                size: 1.5,
                rough: 0.9,
                breath: 0.5,
                pitch: glide(0, 150, 0.7, 60),
                level: (t) => Math.min(1, t / 0.02) * Math.exp(-t * 4),
              },
              [
                [1, 1],
                [0.5, 0.8],
              ],
            ),
            0,
            0.5,
          ],
        ),
        2.3,
      ),
  },
  'bolt.burst': {
    db: -10.5,
    takes: 3,
    rank: 2,
    wet: 0.6,
    make: (rng) => {
      // A bolt tears the air many times along its way, and the far ends arrive last.
      const x = secs(1.6);
      for (let i = 0; i < 16; i++)
        lay(
          x,
          snap(rng, rng.range(1800, 7000), 0.5, rng.range(0.008, 0.05)),
          Math.pow(rng.next(), 2.4) * 0.24,
          rng.range(0.4, 1.4),
        );
      lay(x, burst(rng, 1.1, 1.3), 0.006, 0.8);
      return drive(x, 2);
    },
  },
  incense: {
    db: -24,
    takes: 3,
    make: (rng) =>
      stack(
        [gust(rng, 1, glide(0, 1300, 1, 420), 0.7, hump(0.16, 1, 1), 'pink'), 0, 1.6],
        [links(rng, 0.5, () => 26, fall(0.5)), 0, 0.3],
      ),
  },
  /** The veil settles on its owner. */
  veil: {
    db: -21,
    takes: 3,
    make: (rng) =>
      stack(
        [swell(rng, 784, 0.9, 5)],
        [chant(rng, 0.8, [392, 587], 'uo', hump(0.3, 0.8)), 0, 0.5],
        [cloth(rng, 0.5, hump(0.2, 0.5), 0.6, 3000), 0, 0.4],
      ),
  },
  'veil.gone': {
    db: -20,
    takes: 3,
    make: (rng) =>
      stack(
        [ring(rng, bowl(784, 0.5, 6), 0.6, { ms: 0.2, beat: 0.006 }), 0, 0.5],
        [cloth(rng, 0.4, fall(0.4, 0.01), 1.4, 2600), 0, 1],
      ),
  },
  /** Marks leave the slain for the living. */
  pass: {
    db: -21,
    takes: 3,
    make: (rng) =>
      stack(
        [gust(rng, 0.35, glide(0, 1200, 0.35, 3800), 3, hump(0.2, 0.35), 'pink'), 0, 1.2],
        [ring(rng, church(1396, 0.6), 0.7, { ms: 0.3 }), 0.16, 0.5],
      ),
  },
};

/** An element in five lines, for things the game may get one day. All of it is made last. */
function family(
  name: string,
  touch: (rng: Rng) => Wave,
  body: (rng: Rng, sec: number, level: Curve) => Wave,
): Book {
  const spare = (r: Recipe): Recipe => ({ ...r, spare: true });
  return {
    [`${name}.cast`]: spare({
      db: -19,
      takes: 2,
      make: (rng) => body(rng, 0.55, hump(0.32, 0.55, 1.4)),
    }),
    [`${name}.loose`]: spare({
      db: -17,
      takes: 3,
      rank: 2,
      make: (rng) =>
        stack(
          [touch(rng), 0, 0.6],
          [body(rng, 0.5, (t) => Math.min(1, t / 0.02) * Math.exp(-t * 7))],
          [whoosh(rng, { low: 360, edge: 1300, sec: 0.32, at: 0.05 }), 0, 0.8],
        ),
    }),
    [`${name}.hit`]: spare({ db: -20, takes: 3, make: touch }),
    [`${name}.burst`]: spare({
      db: -11.5,
      takes: 2,
      rank: 2,
      wet: 0.5,
      make: (rng) =>
        drive(
          stack(
            [burst(rng, 0.6), 0, 0.7],
            [touch(rng), 0, 0.8],
            [body(rng, 1.2, (t) => Math.min(1, t / 0.02) * Math.exp(-t * 2.8)), 0, 1.2],
          ),
          1.7,
        ),
    }),
    [`${name}.hum`]: spare({
      db: -26,
      takes: 1,
      rank: 0,
      loop: 0.6,
      make: (rng) => body(rng, 3.6, () => 0.8),
    }),
    [`${name}.mark`]: spare({
      db: -25,
      takes: 2,
      make: (rng) => shape(touch(rng), (t) => Math.exp(-t * 9)),
    }),
  };
}

const ICE = plate(new Rng(81), 1500, 9000, 26, 0.28, 0.6);

const SPARE: Book = {
  ...family(
    'frost',
    (rng) =>
      stack(
        [ring(rng, ICE, 0.4, { ms: 0.1, vary: 0.8 }), 0, 0.4],
        [splinter(rng, 0.2, glide(0, 240, 0.2, 20), fall(0.2), 1600), 0, 0.8],
      ),
    (rng, sec, level) =>
      stack(
        [gust(rng, sec, 3400, 0.8, level, 'pink')],
        [splinter(rng, sec, () => 40, level, 1900), 0, 0.8],
        [ring(rng, bowl(1760, 1.2, 4), sec, { by: shape(noise(rng, sec, 'pink'), level) }), 0, 0.5],
      ),
  ),
  ...family(
    'storm',
    (rng) => {
      const x = secs(0.3);
      for (let i = 0; i < 9; i++)
        lay(
          x,
          snap(rng, rng.range(1800, 7000), 0.6, 0.02),
          rng.next() ** 2 * 0.16,
          rng.range(0.3, 1),
        );
      return x;
    },
    (rng, sec, level) => {
      const arc = wander(rng, 60);
      return stack(
        [gust(rng, sec, 2800, 0.7, (t) => level(t) * Math.max(0, arc(t)) ** 1.5 * 1.6, 'white')],
        [gust(rng, sec, 110, 2, (t) => level(t) * (0.6 + 0.4 * arc(t)), 'brown'), 0, 3],
      );
    },
  ),
  ...family(
    'blood',
    (rng) =>
      stack(
        [wet(rng, 0.3, glide(0, 260, 0.3, 14), fall(0.3), 480, 2.4)],
        [thump(130, 56, 0.1), 0, 0.5],
        [cloth(rng, 0.14, fall(0.14), 1.4, 1700), 0, 0.7],
      ),
    (rng, sec, level) =>
      stack(
        [wet(rng, sec, () => 110, level, 380, 1.8)],
        [gust(rng, sec, 240, 0.8, level, 'brown'), 0, 1.6],
      ),
  ),
  ...family(
    'shadow',
    (rng) =>
      stack(
        [gust(rng, 0.3, glide(0, 900, 0.3, 160), 1.2, fall(0.3, 0.006), 'pink'), 0, 1.6],
        [thump(110, 44, 0.16), 0, 0.7],
      ),
    (rng, sec, level) =>
      stack(
        [pant(rng, sec, level, 'uoua', 1.4, 0.4)],
        [
          throng(
            rng,
            { sec, mouth: 'uou', size: 1.5, rough: 0.5, breath: 0.8, pitch: () => 66, level },
            [
              [1, 1],
              [1.06, 0.8],
            ],
          ),
          0,
          0.6,
        ],
      ),
  ),
  ...family(
    'venom',
    (rng) =>
      stack(
        [gust(rng, 0.3, 4200, 0.8, fall(0.28, 0.004), 'white'), 0, 0.5],
        [wet(rng, 0.3, glide(0, 200, 0.3, 20), fall(0.3), 1100, 1.6)],
      ),
    (rng, sec, level) =>
      stack(
        [wet(rng, sec, () => 80, level, 900, 1.4)],
        [gust(rng, sec, 3600, 0.6, level, 'white'), 0, 0.3],
      ),
  ),
  ...family(
    'stone',
    (rng) =>
      stack(
        [ring(rng, bar(300, 7, 0.07), 0.1, { ms: 0.5 }), 0, 1],
        [thump(150, 60, 0.1), 0, 0.7],
        [rubble(rng, 0.4, 1, 90), 0.01, 0.8],
      ),
    (rng, sec, level) =>
      stack(
        [shape(rubble(rng, sec, 1.4, 120), level), 0, 1],
        [gust(rng, sec, 130, 0.7, level, 'brown'), 0, 2.4],
      ),
  ),
  ...family(
    'soul',
    (rng) =>
      stack(
        [ring(rng, bowl(620, 0.6, 5), 0.6, { ms: 0.5, beat: 0.012 }), 0, 0.5],
        [pant(rng, 0.35, hump(0.05, 0.35), 'ao', 0.9, 0.3)],
      ),
    (rng, sec, level) =>
      stack(
        [chant(rng, sec, [220, 233], 'uou', level, 0.9)],
        [pant(rng, sec, level, 'ouo', 0.9, 0.3), 0, 0.8],
      ),
  ),
};

export const MAGIC: Book = { ...FIRE, ...HOLY, ...SKILLS, ...SPARE };
/** Elements that have all six sounds. */
export const ELEMENTS = [
  'fire',
  'holy',
  'frost',
  'storm',
  'blood',
  'shadow',
  'venom',
  'stone',
  'soul',
] as const;
