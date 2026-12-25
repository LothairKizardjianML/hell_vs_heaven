import { Rng } from '../../core/rng';
import { filter, gust, noise, steep } from '../synth/filter';
import {
  bar,
  bowl,
  cloth,
  links,
  plate,
  ring,
  rubble,
  snap,
  splinter,
  strew,
  wet,
  type Mode,
} from '../synth/matter';
import type { Book } from '../synth/recipe';
import {
  RATE,
  drive,
  fall,
  glide,
  lay,
  normal,
  secs,
  shape,
  stack,
  type Wave,
} from '../synth/wave';
import { ARMOUR, CENSER, CLAW, GATE, GREATSWORD, SCYTHE, SLAB, SPEARHEAD, SWORD } from './arms';

/**
 * Blows, and what they land on. A blow is played as two or three sounds at once: what the weapon
 * does, what the target is made of, and weight if it was heavy.
 *
 * Three rules keep them from sounding like a ball or a racket:
 *
 * 1. No pitch in the body of a blow. It is noise, pressed until it is dense. Anything that sinks
 *    from one note to another is heard as something that bounces.
 * 2. One moment of contact. Every layer starts on the same sample, and only the weapon brings a body.
 * 3. Dry. Nothing goes to the hall, and nothing rings on: iron is choked by what it struck.
 */
const DRY = 0;

/** Iron that is held fast: only what lies above the body of the blow, and only for a moment. */
const choked = (modes: readonly Mode[], t60: number, from = 950): Mode[] =>
  modes.filter(([f]) => f >= from).map(([f, a, t]) => [f, a, Math.min(t, t60)]);

/** Ends a sound: open for `sec` seconds, then shut. A blow stops, it does not fade. */
const shut = (x: Wave, sec: number, over = 0.045): Wave =>
  shape(x.slice(0, Math.round((sec + over) * RATE)), (t) =>
    t < sec ? 1 : Math.max(0, 1 - (t - sec) / over) ** 2,
  );

/** The shove of a mass. Its pitch is down before the ear can follow it, so only the push is left. */
function shove(f: number, t60: number): Wave {
  const x = secs(t60 * 1.1);
  const env = fall(t60, 0.0006);
  let p = 0.08;
  for (let i = 0; i < x.length; i++) {
    const t = i / RATE;
    p += (f * (1 + 3.2 * Math.exp(-t / 0.0032))) / RATE;
    x[i] = Math.sin(p * 2 * Math.PI) * env(t);
  }
  return x;
}

/** Meat and mass: dark noise without a pitch, pressed flat so that it hits as one block. */
function slab(rng: Rng, f: number, t60: number, press: number): Wave {
  const x = filter(noise(rng, t60 * 1.2, 'pink'), 'band', f, 0.45);
  return shape(drive(steep(x, 'low', f * 3.2), press), fall(t60, 0.0008));
}

interface Strike {
  /** Pitch of the push and seconds it takes. Everything below 80 Hz is felt, not heard. */
  push?: number;
  shove: number;
  /** Middle of the dark body, its seconds, and how flat it is pressed. */
  mass: number;
  body: number;
  press?: number;
  /** Where the hard edge of the blow sits, its seconds, and its strength. */
  edge: number;
  bite: number;
  hard?: number;
  /** What the weapon is made of, how long it may speak, and how loud. */
  iron?: readonly Mode[];
  speak?: number;
  loud?: number;
  /** Seconds after which all is over. */
  end: number;
  /** Grit over the whole. */
  grit?: number;
  /** How much there is between the dark body and the edge. */
  meat?: number;
}

/** One blow, all of it at once. */
function strike(rng: Rng, o: Strike, ...more: (readonly [Wave, number])[]): Wave {
  const {
    push = 0.95,
    press = 3.2,
    hard = 1,
    speak = 0.07,
    loud = 0.4,
    grit = 2.2,
    meat = 0.75,
  } = o;
  const k = rng.range(0.93, 1.07);
  const x = secs(o.end + 0.06);
  lay(x, normal(slab(rng, o.mass * k, o.body, press)), 0, 0.95);
  // The meat of it, in the middle, so that small speakers strike as hard as large ones.
  lay(
    x,
    normal(gust(rng, o.body, o.mass * 3 * k, 0.4, fall(o.body * 0.6, 0.0005), 'pink')),
    0,
    meat,
  );
  // The crack: a burst over all pitches that is gone in five milliseconds, and the bite after it.
  lay(x, normal(shape(noise(rng, 0.012), fall(0.009, 0.0001))), 0, 0.8 * hard);
  lay(
    x,
    normal(gust(rng, o.bite * 1.3, o.edge * k, 0.4, fall(o.bite, 0.0003), 'white')),
    0,
    0.7 * hard,
  );
  if (o.iron)
    lay(x, normal(ring(rng, choked(o.iron, speak), speak * 1.4, { ms: 0.12, vary: 0.7 })), 0, loud);
  for (const [w, level] of more) lay(x, normal(w), 0, level);
  // The push stays out of the grit, which would turn it into a hum three times as high.
  return shut(lay(drive(x, grit), shove(54 * k, o.shove), 0, push * 1.15), o.end);
}

/** Cloth, skin and what is under it, giving way at once. */
const rip = (rng: Rng, sec: number, f: number): Wave =>
  cloth(rng, sec, (t) => Math.min(1, t / 0.001) * Math.max(0, 1 - t / sec) ** 2.2, 1.3, f);

/** Things that break: dense at first, then nothing. */
const crack = (rng: Rng, sec: number, f: number): Wave =>
  splinter(rng, sec, glide(0, 420, sec, 20), fall(sec, 0.0004), f);

const spray = (rng: Rng, sec: number, f = 480): Wave =>
  wet(rng, sec, glide(0, 260, sec, 14), fall(sec, 0.0006), f, 3);

const grains = (rng: Rng, sec: number): Wave => shape(rubble(rng, sec, 0.9, 110), fall(sec, 0.001));

const spit = (rng: Rng, sec: number): Wave =>
  strew(
    rng,
    sec,
    [snap(rng, 5200, 1.2, 0.007), snap(rng, 7400, 1.2, 0.006), snap(rng, 3600, 1.2, 0.008)],
    glide(0, 240, sec, 10),
    fall(sec, 0.0004),
    [0.7, 1.5],
  );

const chain = (rng: Rng, sec: number, size: number): Wave =>
  links(rng, sec, glide(0, 620, sec, 20), fall(sec, 0.0005), size);

export const BLOWS: Book = {
  // A slab of iron that is driven through, not swung past.
  'blow.hellfang': {
    db: -12.5,
    takes: 5,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(
        rng,
        { shove: 0.13, mass: 150, body: 0.1, edge: 1500, bite: 0.03, iron: GREATSWORD, end: 0.13 },
        [rip(rng, 0.08, 1500), 0.4],
      ),
  },
  'blow.hellfang.heavy': {
    db: -9,
    takes: 4,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(
        rng,
        {
          shove: 0.2,
          mass: 120,
          body: 0.17,
          meat: 0.95,
          press: 4.5,
          edge: 1150,
          bite: 0.05,
          hard: 1.45,
          iron: GREATSWORD,
          speak: 0.1,
          loud: 0.5,
          end: 0.2,
          grit: 3,
        },
        [rip(rng, 0.13, 1200), 0.5],
        [spit(rng, 0.14), 0.3],
      ),
  },
  // Goes in and through: less mass, a long wet cut.
  'blow.scythe': {
    db: -13,
    takes: 5,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(
        rng,
        {
          push: 0.75,
          shove: 0.1,
          mass: 185,
          body: 0.075,
          edge: 2500,
          bite: 0.045,
          iron: SCYTHE,
          end: 0.13,
        },
        [rip(rng, 0.12, 2300), 0.75],
      ),
  },
  'blow.scythe.heavy': {
    db: -9.5,
    takes: 4,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(
        rng,
        {
          push: 0.9,
          shove: 0.17,
          mass: 145,
          body: 0.13,
          meat: 0.95,
          press: 4,
          edge: 2000,
          bite: 0.07,
          hard: 1.45,
          iron: SCYTHE,
          speak: 0.09,
          end: 0.2,
          grit: 2.8,
        },
        [rip(rng, 0.19, 1700), 0.9],
        [spray(rng, 0.16), 0.4],
      ),
  },
  // Iron on a post, brought down. Nothing sharp in it: it crushes.
  'blow.maul': {
    db: -11.5,
    takes: 5,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(
        rng,
        {
          push: 1.1,
          shove: 0.16,
          mass: 115,
          body: 0.13,
          press: 5,
          edge: 700,
          bite: 0.045,
          iron: GATE,
          loud: 0.25,
          end: 0.15,
          grit: 3,
        },
        [crack(rng, 0.08, 320), 0.6],
      ),
  },
  'blow.maul.heavy': {
    db: -8,
    takes: 4,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(
        rng,
        {
          push: 1.25,
          shove: 0.26,
          mass: 92,
          body: 0.22,
          meat: 0.95,
          press: 6,
          edge: 560,
          bite: 0.07,
          hard: 1.45,
          iron: GATE,
          speak: 0.09,
          loud: 0.3,
          end: 0.25,
          grit: 3.8,
        },
        [crack(rng, 0.15, 260), 0.8],
        [grains(rng, 0.22), 0.4],
      ),
  },
  // Four edges, so close together that they tear as one.
  'blow.claws': {
    db: -13.5,
    takes: 6,
    rank: 2,
    wet: DRY,
    make: (rng) => {
      const tear = secs(0.11);
      for (let i = 0; i < 4; i++)
        lay(
          tear,
          rip(rng, 0.08, rng.range(1900, 3400)),
          i * rng.range(0.002, 0.005),
          rng.range(0.6, 1),
        );
      return strike(
        rng,
        {
          push: 0.7,
          shove: 0.08,
          mass: 200,
          body: 0.06,
          edge: 2300,
          bite: 0.025,
          hard: 1.1,
          iron: CLAW,
          speak: 0.03,
          loud: 0.25,
          end: 0.1,
        },
        [tear, 0.9],
      );
    },
  },
  'blow.claws.heavy': {
    db: -10,
    takes: 4,
    rank: 2,
    wet: DRY,
    make: (rng) => {
      const tear = secs(0.2);
      for (let i = 0; i < 5; i++)
        lay(
          tear,
          rip(rng, 0.15, rng.range(1300, 2600)),
          i * rng.range(0.002, 0.006),
          rng.range(0.6, 1),
        );
      return strike(
        rng,
        {
          push: 0.9,
          shove: 0.15,
          mass: 150,
          body: 0.12,
          meat: 0.95,
          press: 4,
          edge: 1800,
          bite: 0.045,
          hard: 1.45,
          iron: CLAW,
          speak: 0.04,
          loud: 0.25,
          end: 0.18,
          grit: 2.8,
        },
        [tear, 1],
        [spray(rng, 0.14, 560), 0.4],
      );
    },
  },
  // Clean steel: the hardest edge of all, and the shortest.
  'blow.blade': {
    db: -13,
    takes: 5,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(
        rng,
        {
          push: 0.85,
          shove: 0.1,
          mass: 175,
          body: 0.075,
          edge: 2900,
          bite: 0.028,
          hard: 1.2,
          iron: SWORD,
          speak: 0.055,
          loud: 0.45,
          end: 0.11,
        },
        [rip(rng, 0.06, 2600), 0.4],
      ),
  },
  'blow.blade.heavy': {
    db: -9.5,
    takes: 4,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(
        rng,
        {
          shove: 0.17,
          mass: 135,
          body: 0.14,
          meat: 0.95,
          press: 4,
          edge: 2200,
          bite: 0.045,
          hard: 1.5,
          iron: SWORD,
          speak: 0.09,
          loud: 0.6,
          end: 0.18,
          grit: 2.8,
        },
        [rip(rng, 0.12, 2000), 0.5],
      ),
  },
  // A point with a whole body behind it: one stab, no swing.
  'blow.lance': {
    db: -13,
    takes: 5,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(
        rng,
        {
          push: 0.9,
          shove: 0.085,
          mass: 165,
          body: 0.06,
          press: 4,
          edge: 1900,
          bite: 0.018,
          hard: 1.2,
          iron: SPEARHEAD,
          speak: 0.03,
          loud: 0.3,
          end: 0.09,
        },
        [spray(rng, 0.07, 620), 0.4],
      ),
  },
  'blow.lance.heavy': {
    db: -9.5,
    takes: 4,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(
        rng,
        {
          push: 1.05,
          shove: 0.16,
          mass: 125,
          body: 0.12,
          meat: 0.95,
          press: 5,
          edge: 1500,
          bite: 0.035,
          hard: 1.5,
          iron: SPEARHEAD,
          speak: 0.05,
          loud: 0.35,
          end: 0.17,
          grit: 3,
        },
        [crack(rng, 0.1, 420), 0.6],
        [spray(rng, 0.13), 0.4],
      ),
  },
  // Bronze full of embers on a chain. The bell in it is stopped by what it meets.
  'blow.censer': {
    db: -12.5,
    takes: 5,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(
        rng,
        {
          shove: 0.13,
          mass: 135,
          body: 0.1,
          press: 4,
          edge: 1150,
          bite: 0.03,
          iron: CENSER,
          speak: 0.06,
          loud: 0.45,
          end: 0.14,
          grit: 2.6,
        },
        [chain(rng, 0.11, 1.2), 0.4],
      ),
  },
  'blow.censer.heavy': {
    db: -9,
    takes: 4,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(
        rng,
        {
          push: 1.1,
          shove: 0.21,
          mass: 105,
          body: 0.18,
          meat: 0.95,
          press: 5,
          edge: 900,
          bite: 0.05,
          hard: 1.45,
          iron: CENSER,
          speak: 0.09,
          loud: 0.5,
          end: 0.21,
          grit: 3.2,
        },
        [chain(rng, 0.18, 1.3), 0.5],
        [spit(rng, 0.16), 0.3],
      ),
  },
  // An arrow stops dead in what it hits.
  'blow.bow': {
    db: -13.5,
    takes: 5,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(
        rng,
        {
          push: 0.8,
          shove: 0.07,
          mass: 190,
          body: 0.05,
          press: 4,
          edge: 2100,
          bite: 0.014,
          hard: 1.2,
          end: 0.075,
        },
        [crack(rng, 0.035, 760), 0.45],
      ),
  },
  'blow.bow.heavy': {
    db: -10,
    takes: 4,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(
        rng,
        {
          push: 1,
          shove: 0.15,
          mass: 135,
          body: 0.11,
          meat: 0.95,
          press: 5,
          edge: 1600,
          bite: 0.03,
          hard: 1.5,
          end: 0.16,
          grit: 3,
        },
        [crack(rng, 0.09, 480), 0.6],
      ),
  },
  'blow.any': {
    db: -13,
    takes: 4,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(rng, { shove: 0.11, mass: 160, body: 0.085, edge: 1500, bite: 0.028, end: 0.12 }, [
        rip(rng, 0.07, 1700),
        0.35,
      ]),
  },
  'blow.any.heavy': {
    db: -9.5,
    takes: 3,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      strike(
        rng,
        {
          shove: 0.18,
          mass: 125,
          body: 0.15,
          meat: 0.95,
          press: 4.5,
          edge: 1100,
          bite: 0.045,
          hard: 1.45,
          end: 0.19,
          grit: 2.8,
        },
        [rip(rng, 0.12, 1300), 0.45],
      ),
  },
  /** Under every heavy blow: the floor feels it. */
  'blow.weight': {
    db: -11,
    takes: 3,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      shut(
        stack([shove(rng.range(44, 50), 0.2), 0, 1.1], [slab(rng, 84, 0.19, 5), 0, 0.8]),
        0.17,
        0.05,
      ),
  },
  /** Something in there broke. */
  'blow.crit': {
    db: -11.5,
    takes: 3,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      shut(
        drive(
          stack(
            [normal(crack(rng, 0.14, 560)), 0, 1],
            [normal(shape(noise(rng, 0.02), fall(0.014, 0.0001))), 0, 0.9],
            [normal(ring(rng, choked(ARMOUR, 0.09, 1400), 0.12, { ms: 0.1 })), 0, 0.45],
          ),
          2.8,
        ),
        0.14,
      ),
  },

  // What it lands on. The weapon brings the weight, so these are skin only: no body of their own.
  'matter.flesh': {
    db: -17,
    takes: 5,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      shut(
        stack(
          [normal(gust(rng, 0.07, rng.range(420, 620), 0.4, fall(0.055, 0.0006), 'pink')), 0, 1],
          [normal(snap(rng, rng.range(1400, 2100), 0.4, 0.014)), 0, 0.6],
          [normal(spray(rng, 0.11, 560)), 0, 0.55],
        ),
        0.1,
      ),
  },
  'matter.mail': {
    db: -16.5,
    takes: 5,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      shut(
        stack(
          [normal(gust(rng, 0.07, rng.range(380, 560), 0.4, fall(0.055, 0.0006), 'pink')), 0, 0.9],
          [normal(chain(rng, 0.12, 0.7)), 0, 0.8],
          [normal(ring(rng, choked(ARMOUR, 0.05), 0.07, { ms: 0.3 })), 0, 0.25],
        ),
        0.11,
      ),
  },
  'matter.plate': {
    db: -15,
    takes: 5,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      shut(
        drive(
          stack(
            [normal(ring(rng, choked(ARMOUR, 0.1, 800), 0.14, { ms: 0.14, vary: 0.85 })), 0, 0.8],
            [normal(gust(rng, 0.07, 480, 0.4, fall(0.05, 0.0004), 'pink')), 0, 0.9],
            [normal(spit(rng, 0.09)), 0, 0.35],
          ),
          2.2,
        ),
        0.12,
      ),
  },
  'matter.stone': {
    db: -15.5,
    takes: 5,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      shut(
        drive(
          stack(
            [normal(snap(rng, 1900, 0.4, 0.02)), 0, 1],
            [normal(ring(rng, choked(SLAB, 0.035, 900), 0.05, { ms: 0.3 })), 0, 0.5],
            [normal(grains(rng, 0.17)), 0, 0.8],
          ),
          1.8,
        ),
        0.17,
      ),
  },
  'matter.bone': {
    db: -16,
    takes: 5,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      shut(
        drive(
          stack(
            [normal(crack(rng, 0.09, rng.range(680, 860))), 0, 1],
            [normal(snap(rng, 2300, 0.4, 0.012)), 0, 0.8],
            [
              normal(ring(rng, choked(bar(rng.range(620, 820), 6, 0.03), 0.03), 0.04, { ms: 0.2 })),
              0,
              0.3,
            ],
          ),
          1.8,
        ),
        0.1,
      ),
  },
  'matter.slime': {
    db: -16.5,
    takes: 5,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      shut(
        stack(
          [normal(spray(rng, 0.2, 330)), 0, 1],
          [normal(gust(rng, 0.1, 620, 0.4, fall(0.08, 0.0006), 'pink')), 0, 0.9],
        ),
        0.19,
      ),
  },
  'matter.cloth': {
    db: -17.5,
    takes: 4,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      shut(
        stack(
          [normal(rip(rng, 0.14, 1500)), 0, 1],
          [normal(gust(rng, 0.06, 460, 0.4, fall(0.05, 0.0006), 'pink')), 0, 0.7],
        ),
        0.13,
      ),
  },
  'matter.cloud': {
    db: -17.5,
    takes: 4,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      shut(
        stack(
          [
            normal(gust(rng, 0.15, glide(0, 1100, 0.15, 300), 0.4, fall(0.13, 0.001), 'pink')),
            0,
            1,
          ],
          [normal(spit(rng, 0.08)), 0, 0.2],
        ),
        0.14,
      ),
  },
  'matter.bronze': {
    db: -15.5,
    takes: 4,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      shut(
        drive(
          stack(
            [
              normal(
                ring(rng, choked(bowl(412, 0.9, 7), 0.11, 1000), 0.15, { ms: 0.15, vary: 0.8 }),
              ),
              0,
              0.7,
            ],
            [normal(snap(rng, 2600, 0.4, 0.014)), 0, 0.8],
            [normal(gust(rng, 0.07, 520, 0.4, fall(0.05, 0.0004), 'pink')), 0, 0.9],
          ),
          2,
        ),
        0.13,
      ),
  },
  'matter.shell': {
    db: -16,
    takes: 4,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      shut(
        stack(
          [normal(crack(rng, 0.11, 520)), 0, 1],
          [normal(spray(rng, 0.13, 420)), 0, 0.6],
          [normal(snap(rng, 1700, 0.4, 0.014)), 0, 0.6],
        ),
        0.13,
      ),
  },
  'matter.glass': {
    db: -16.5,
    takes: 4,
    rank: 2,
    wet: DRY,
    make: (rng) =>
      shut(
        stack(
          [
            normal(
              ring(rng, choked(plate(new Rng(71), 1300, 9000, 20, 0.35, 0.8), 0.08), 0.12, {
                ms: 0.08,
                vary: 0.8,
              }),
            ),
            0,
            0.6,
          ],
          [normal(snap(rng, 3600, 0.4, 0.012)), 0, 0.9],
          [
            normal(
              strew(
                rng,
                0.16,
                [2600, 3700, 5100].map((f) => ring(rng, bowl(f, 0.05, 4), 0.06)),
                glide(0, 130, 0.16, 12),
                fall(0.16, 0.001),
              ),
            ),
            0,
            0.5,
          ],
        ),
        0.15,
      ),
  },
};
