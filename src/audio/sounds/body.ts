import type { Rng } from '../../core/rng';
import { gust } from '../synth/filter';
import {
  bar,
  blaze,
  bowl,
  cloth,
  held,
  links,
  ring,
  rubble,
  scrape,
  snap,
  splinter,
  thump,
  wingbeat,
} from '../synth/matter';
import type { Book } from '../synth/recipe';
import { pant, throng, utter } from '../synth/voice';
import { drive, fall, glide, hump, lay, line, secs, stack, type Wave } from '../synth/wave';
import { ARMOUR, GATE, SLAB, whoosh } from './arms';

/** What a champion's own body does: boots, straps, breath and voice. */

/** A boot on stone. The heel lands, the sole rolls over grit, and the harness follows. */
function boot(rng: Rng, weight: number, metal: number, hollow = false): Wave {
  const x = secs(0.24);
  const f = rng.range(0.88, 1.14);
  lay(x, thump(150 * f, 72 * f, 0.05), 0, 0.5 * weight);
  lay(x, gust(rng, 0.06, 330 * f, 0.7, fall(0.05), 'pink'), 0, 1.1 * weight);
  lay(x, snap(rng, rng.range(1500, 2300), 0.8, 0.012), 0.001, 0.8);
  lay(
    x,
    ring(rng, hollow ? bar(118 * f, 6, 0.16) : SLAB, 0.14, { ms: 0.7 }),
    0,
    hollow ? 1.1 : 0.25,
  );
  const roll = rng.range(0.05, 0.085);
  lay(x, rubble(rng, 0.1, 0.45, 90), roll * 0.6, 0.3);
  lay(x, gust(rng, 0.07, rng.range(1900, 3100), 0.8, hump(0.02, 0.07), 'pink'), roll, 0.5);
  if (metal)
    lay(
      x,
      links(rng, 0.16, () => 90, hump(0.05, 0.16), 0.8),
      rng.range(0.02, 0.05),
      metal,
    );
  lay(x, cloth(rng, 0.14, hump(0.05, 0.14), 0.8, 1100), 0.01, 0.25);
  return x;
}

/** Two champions, two throats. One burnt, one disciplined. */
const DAMNED = { size: 1.1, rough: 0.6, breath: 0.35 };
const ASCENDED = { size: 0.94, rough: 0.16, breath: 0.3 };

const cry = (
  rng: Rng,
  who: typeof DAMNED,
  sec: number,
  pitch: readonly [number, number, number],
  mouth: string,
  at = 0.25,
): Wave => {
  const k = rng.range(0.9, 1.12);
  return utter(rng, {
    ...who,
    sec,
    mouth,
    pitch: glide(0, pitch[0] * k, sec * at, pitch[1] * k, sec, pitch[2] * k),
    level: (t) => Math.min(1, t / 0.014) * hump(sec * at, sec * 1.02, 0.8)(Math.max(t, 0.004)),
  });
};

export const BODY: Book = {
  'step.hell': { db: -33, takes: 9, rank: 0, make: (rng) => boot(rng, 1, 0.35) },
  'step.heaven': { db: -34, takes: 9, rank: 0, make: (rng) => boot(rng, 0.75, 0.14) },
  'step.wood': { db: -32, takes: 6, rank: 0, make: (rng) => boot(rng, 0.9, 0.2, true) },
  /** Straps, mail and cloak when turning, stopping or starting. */
  rustle: {
    db: -35,
    takes: 5,
    rank: 0,
    make: (rng) =>
      stack(
        [cloth(rng, 0.26, hump(0.08, 0.26), 1.2, 1300)],
        [links(rng, 0.24, () => 60, hump(0.09, 0.24), 0.9), 0, 0.35],
      ),
  },
  'jump.hell': {
    db: -26,
    takes: 5,
    make: (rng) =>
      stack(
        [boot(rng, 1.1, 0.4)],
        [cloth(rng, 0.24, hump(0.07, 0.24), 1.1, 900), 0.01, 1],
        [gust(rng, 0.22, line(0, 260, 0.22, 700), 1, hump(0.08, 0.22), 'pink'), 0.02, 0.8],
      ),
  },
  'jump.heaven': {
    db: -27,
    takes: 5,
    make: (rng) =>
      stack(
        [boot(rng, 0.7, 0.15), 0, 0.8],
        [cloth(rng, 0.26, hump(0.08, 0.26), 0.9, 1700), 0.01, 1],
        [gust(rng, 0.24, line(0, 500, 0.24, 1300), 1, hump(0.08, 0.24), 'pink'), 0.02, 0.7],
      ),
  },
  // In the air, Hell kicks off its own fire. Heaven beats its wings.
  'airjump.hell': {
    db: -22,
    takes: 4,
    make: (rng) =>
      stack(
        [blaze(rng, 0.4, hump(0.05, 0.4, 1.3), 0.8, 60)],
        [thump(130, 60, 0.12), 0, 0.5],
        [wingbeat(rng, 0.3, true), 0, 0.8],
      ),
  },
  'airjump.heaven': {
    db: -22,
    takes: 4,
    make: (rng) => wingbeat(rng, rng.range(0.32, 0.38)),
  },
  /** The down draught of a stronger pair of wings. */
  gust: {
    db: -18,
    takes: 3,
    make: (rng) =>
      stack(
        [wingbeat(rng, 0.5)],
        [gust(rng, 0.7, glide(0, 700, 0.7, 180), 0.7, hump(0.12, 0.7, 1.2), 'pink'), 0.04, 1.6],
        [rubble(rng, 0.5, 0.5, 50), 0.12, 0.2],
      ),
  },
  land: {
    db: -26,
    takes: 6,
    rank: 0,
    make: (rng) => stack([boot(rng, 1.4, 0.3)], [boot(rng, 1, 0.2), rng.range(0.022, 0.045), 0.7]),
  },
  'land.hard': {
    db: -19,
    takes: 4,
    make: (rng) =>
      stack(
        [thump(150, 50, 0.16), 0, 0.8],
        [boot(rng, 1.6, 0.6)],
        [boot(rng, 1.2, 0.5), 0.03, 0.8],
        [ring(rng, held(ARMOUR, 0.6), 0.2, { ms: 0.8 }), 0.01, 0.3],
        [rubble(rng, 0.4, 0.8, 70), 0.03, 0.6],
      ),
  },
  /** Something huge comes down: the floor answers. */
  quake: {
    db: -10.5,
    takes: 3,
    rank: 2,
    wet: 0.5,
    make: (rng) =>
      drive(
        stack(
          [thump(120, 31, 0.6), 0, 1],
          [gust(rng, 0.7, glide(0, 420, 0.7, 70), 0.5, fall(0.6, 0.003), 'brown'), 0, 3],
          [ring(rng, SLAB, 0.2, { ms: 1.2, by: gust(rng, 0.06, 900, 0.5, fall(0.05)) }), 0, 1.4],
          [rubble(rng, 1.2, 1.5, 110), 0.04, 1],
        ),
        2.2,
      ),
  },
  'dash.hell': {
    db: -20,
    takes: 4,
    make: (rng) =>
      stack(
        [whoosh(rng, { low: 230, edge: 700, air: 0.2, sec: 0.3, at: 0.06 })],
        [blaze(rng, 0.34, hump(0.05, 0.34, 1.4), 0.8, 50), 0, 0.5],
        [cloth(rng, 0.2, hump(0.05, 0.2), 1.2, 1000), 0, 0.6],
      ),
  },
  'dash.heaven': {
    db: -20.5,
    takes: 4,
    make: (rng) =>
      stack(
        [whoosh(rng, { low: 480, edge: 1500, air: 0.5, sec: 0.28, at: 0.06 })],
        [ring(rng, bowl(1174, 0.5, 4), 0.5, { ms: 1, bloom: 0.02, beat: 0.004 }), 0.02, 0.06],
        [cloth(rng, 0.2, hump(0.05, 0.2), 1, 1700), 0, 0.7],
      ),
  },
  /** Head first, blade down. */
  dive: {
    db: -18,
    takes: 3,
    make: (rng) =>
      stack(
        [gust(rng, 0.5, glide(0, 2100, 0.5, 420), 3, hump(0.12, 0.5, 1.1), 'pink'), 0, 2],
        [wingbeat(rng, 0.3), 0, 0.8],
        [ring(rng, bowl(880, 0.7, 4), 0.6, { ms: 1, bloom: 0.02 }), 0.02, 0.05],
      ),
  },
  /** Fingers and iron over an edge. */
  ledge: {
    db: -25,
    takes: 4,
    make: (rng) =>
      stack(
        [gust(rng, 0.05, 900, 0.7, fall(0.04), 'pink'), 0, 1.4],
        [thump(170, 90, 0.05), 0, 0.5],
        [scrape(rng, ARMOUR, 0.12, () => 260, hump(0.02, 0.12)), 0.012, 0.35],
        [rubble(rng, 0.45, 0.5, 60), 0.05, 0.5],
        [cloth(rng, 0.16, hump(0.05, 0.16), 1, 1000), 0.02, 0.6],
      ),
  },

  // Voices.
  'effort.hell': {
    db: -27,
    takes: 6,
    make: (rng, i) =>
      cry(rng, DAMNED, rng.range(0.13, 0.2), [118, 142, 96], ['ra', 'ro', 'e'][i % 3]),
  },
  'effort.heaven': {
    db: -28,
    takes: 6,
    make: (rng, i) =>
      cry(rng, ASCENDED, rng.range(0.12, 0.18), [176, 205, 150], ['e', 'ra', 'ia'][i % 3]),
  },
  'strain.hell': {
    db: -20.5,
    takes: 5,
    make: (rng, i) =>
      cry(rng, DAMNED, rng.range(0.34, 0.46), [104, 168, 92], ['ora', 'roa', 'ura'][i % 3], 0.35),
  },
  'strain.heaven': {
    db: -21.5,
    takes: 5,
    make: (rng, i) =>
      cry(rng, ASCENDED, rng.range(0.3, 0.4), [170, 262, 160], ['ea', 'ia', 'ra'][i % 3], 0.35),
  },
  'hurt.hell': {
    db: -21,
    takes: 6,
    make: (rng, i) =>
      cry(rng, DAMNED, rng.range(0.2, 0.3), [168, 150, 88], ['ar', 'or', 'um'][i % 3], 0.12),
  },
  'hurt.heaven': {
    db: -21.5,
    takes: 6,
    make: (rng, i) =>
      cry(rng, ASCENDED, rng.range(0.18, 0.28), [255, 228, 150], ['ar', 'em', 'ra'][i % 3], 0.12),
  },
  'dead.hell': {
    db: -15,
    takes: 2,
    rank: 2,
    wet: 0.5,
    make: (rng) =>
      stack(
        [
          throng(
            rng,
            {
              ...DAMNED,
              rough: 0.75,
              sec: 1.5,
              mouth: 'raoum',
              pitch: glide(0, 150, 0.18, 190, 1.5, 58),
              level: line(0, 0, 0.03, 1, 0.5, 0.8, 1.5, 0),
            },
            [
              [1, 1],
              [0.5, 0.5],
            ],
          ),
        ],
        [boot(rng, 1.6, 0.8), 0.72, 0.8],
        [links(rng, 0.6, glide(0, 160, 0.6, 14), fall(0.6)), 0.9, 0.4],
        [thump(110, 48, 0.24), 0.98, 0.8],
      ),
  },
  'dead.heaven': {
    db: -15.5,
    takes: 2,
    rank: 2,
    wet: 0.6,
    make: (rng) =>
      stack(
        [
          utter(rng, {
            ...ASCENDED,
            sec: 1.4,
            mouth: 'eaou',
            pitch: glide(0, 250, 0.15, 300, 1.4, 118),
            level: line(0, 0, 0.03, 1, 0.45, 0.7, 1.4, 0),
          }),
        ],
        [boot(rng, 1.4, 0.4), 0.7, 0.8],
        [ring(rng, held(ARMOUR, 1.2), 0.4, { ms: 0.7 }), 0.92, 0.4],
        [thump(120, 54, 0.22), 0.94, 0.7],
        [cloth(rng, 0.5, hump(0.1, 0.5), 1, 1300), 0.86, 0.6],
      ),
  },
  /** Reeling, with no guard left. */
  dazed: {
    db: -24,
    takes: 3,
    make: (rng) =>
      pant(rng, 0.7, line(0, 0, 0.12, 0.8, 0.34, 0.1, 0.46, 0.9, 0.7, 0), 'uaua', 1, 0.3),
  },
  /** Blood in the ears. Two beats of a heart, heard from inside. */
  heart: {
    db: -21,
    takes: 3,
    loose: 0.01,
    wet: 0,
    rank: 2,
    make: (rng) =>
      stack(
        [thump(74, 44, 0.16, 0.008)],
        [gust(rng, 0.12, 110, 0.9, hump(0.02, 0.12), 'brown'), 0, 2],
        [thump(62, 40, 0.2, 0.01), rng.range(0.2, 0.23), 0.72],
        [gust(rng, 0.12, 95, 0.9, hump(0.03, 0.12), 'brown'), 0.22, 1.2],
      ),
  },
  /** A deep breath, drawn when a wound closes. */
  relief: {
    db: -24,
    takes: 3,
    make: (rng) =>
      stack(
        [pant(rng, 0.7, hump(0.42, 0.7, 1.2), 'ue', 1, 0.5)],
        [ring(rng, bowl(392, 1.2, 5), 1.1, { ms: 2, bloom: 0.06, beat: 0.004 }), 0.18, 0.16],
      ),
  },
  /** Planks underfoot. */
  creak: {
    db: -21,
    takes: 4,
    make: (rng) => {
      const sec = rng.range(0.35, 0.6);
      return stack(
        [
          scrape(
            rng,
            bar(rng.range(180, 260), 8, 0.13),
            sec,
            glide(0, 38, sec * 0.6, 130, sec, 60),
            hump(sec * 0.55, sec, 0.8),
          ),
        ],
        [splinter(rng, sec, () => 14, hump(sec * 0.7, sec), 380), 0, 0.5],
      );
    },
  },
  collapse: {
    db: -13,
    takes: 3,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [splinter(rng, 0.7, glide(0, 260, 0.7, 14), fall(0.7), 300), 0, 1.3],
          [thump(140, 52, 0.22), 0, 0.8],
          [splinter(rng, 0.8, () => 26, line(0, 0, 0.2, 0.8, 0.8, 0), 210), 0.25, 0.7],
          [ring(rng, held(GATE, 0.1), 0.2, { ms: 2 }), 0.03, 0.4],
        ),
        1.6,
      ),
  },
};
