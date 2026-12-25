import { Rng } from '../../core/rng';
import { gust, noise, steep } from '../synth/filter';
import {
  bar,
  blade,
  blaze,
  bowl,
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
  strew,
  thump,
  wet,
  type Mode,
} from '../synth/matter';
import { pluck } from '../synth/pluck';
import type { Book } from '../synth/recipe';
import { drive, fall, glide, hump, lay, line, secs, shape, stack, type Wave } from '../synth/wave';

/**
 * Weapons, and what they strike. A blow is played as two or three sounds at once: what the weapon
 * does, what the target is made of, and weight if it was heavy. So the parts leave room for each other.
 */

// Every object rings at its own pitches, always the same ones.
const own = (seed: number): Rng => new Rng(seed);
export const GREATSWORD = blade(own(3), 74, 1.1, 30);
export const SWORD = blade(own(5), 118, 1.5, 26);
export const SCYTHE = blade(own(7), 96, 0.9, 28);
export const SPEARHEAD = blade(own(9), 240, 1.2, 18);
export const CLAW = bar(520, 6, 0.3);
export const HAFT: Mode[] = bar(210, 6, 0.09);
export const CENSER: Mode[] = [...bowl(318, 1.1, 6), ...bowl(501, 0.7, 4)];
export const ARMOUR = plate(own(11), 260, 5200, 34, 0.24, 0.8);
export const SLAB = plate(own(23), 170, 3600, 22, 0.07, 0.7);
export const GATE = plate(own(37), 58, 2600, 40, 1.5, 1);

interface Air {
  sec?: number;
  /** When it is fastest. */
  at?: number;
  /** Pitch of the thick part, of the edge, and how much thin air there is. */
  low: number;
  edge: number;
  air?: number;
  sharp?: number;
}

/**
 * A blade through the air. Air tears off behind it at a pitch that follows its speed, and gets
 * louder with the cube of it, so the sound is all in the middle of the swing.
 */
export function whoosh(rng: Rng, o: Air): Wave {
  const { sec = 0.24, at = 0.085, low, edge, air = 0.3, sharp = 1.5 } = o;
  const v = hump(at * rng.range(0.9, 1.12), sec, sharp);
  const slur = rng.range(0.9, 1.1);
  const x = stack(
    [
      gust(
        rng,
        sec,
        (t) => low * slur * (0.4 + 0.8 * v(t)),
        2.4,
        (t) => 3 * v(t) ** 2.4,
      ),
    ],
    [
      gust(
        rng,
        sec,
        (t) => edge * slur * (0.3 + 0.9 * v(t)),
        2,
        (t) => 2.4 * v(t) ** 3.2,
      ),
    ],
    [gust(rng, sec, 6200, 0.5, (t) => air * v(t) ** 4.5, 'white')],
  );
  return steep(x, 'high', low * 0.55);
}

/** Something thin that sings as it cuts the air. */
const sing = (rng: Rng, sec: number, at: number, f: number, level: number): Wave => {
  const v = hump(at, sec, 2);
  return gust(
    rng,
    sec,
    (t) => f * (0.55 + 0.6 * v(t)),
    26,
    (t) => level * 9 * v(t) ** 3,
    'white',
  );
};

interface Chop {
  /** Pitch and seconds of the push. */
  low: number;
  push?: number;
  /** Pitch of the edge biting in, and seconds it takes. */
  cut: number;
  bite?: number;
  /** What the weapon itself rings like, how loud, and how hard it struck. */
  iron?: readonly Mode[];
  loud?: number;
  ms?: number;
  /** Tearing, in seconds. */
  tear?: number;
}

function chop(rng: Rng, o: Chop): Wave {
  const { low, push = 0.13, cut, bite = 0.035, iron, loud = 0.3, ms = 0.25, tear = 0 } = o;
  const f = rng.range(0.9, 1.1);
  const x = stack(
    [thump(low * 2.4 * f, low * f, push), 0, 0.55],
    [gust(rng, push, 230 * f, 0.6, fall(push * 0.8), 'pink'), 0, 1.3],
    [gust(rng, 0.1, rng.range(640, 900), 0.6, fall(0.065), 'pink'), 0, 1.6],
    [snap(rng, cut * f, 0.6, bite), 0.001, 1.7],
    [snap(rng, cut * 2.5 * f, 0.5, bite * 0.6), 0, 0.9],
  );
  const out = secs(Math.max(0.5, tear * 1.4 + 0.05));
  lay(out, x);
  if (tear) {
    // Cloth and skin give way at once, then follow the edge.
    const rip = cloth(
      rng,
      tear * 1.4,
      (t) => Math.min(1, t / 0.006) * Math.max(0, 1 - t / (tear * 1.4)) ** 2,
      1.1,
      rng.range(1900, 2900),
    );
    lay(out, rip, 0.002, 0.75);
  }
  if (iron) lay(out, ring(rng, iron, 0.5, { ms, vary: 0.7, beat: 0.002 }), 0, loud);
  return out;
}

/** The buzz of a shaft that quivers where it stuck. */
const quiver = (rng: Rng, f: number): Wave => {
  const x = ring(rng, bar(f * 3, 4, 0.2), 0.28, { ms: 0.6 });
  return shape(x, (t) => 0.5 + 0.5 * Math.cos(2 * Math.PI * f * t * (1 - t)));
};

/** Sparks thrown by iron. */
const sparks = (rng: Rng, sec: number, level = 1): Wave =>
  strew(
    rng,
    sec,
    [snap(rng, 5200, 2, 0.01), snap(rng, 7400, 2, 0.008), snap(rng, 3600, 2, 0.012)],
    glide(0, 160, sec, 14),
    glide(0, level, sec, 0.06 * level),
    [0.7, 1.5],
  );

const kick = (from: number, to: number, sec: number, k: number): Wave =>
  drive(thump(from, to, sec), k);

export const ARMS: Book = {
  // Swings. The blow lands about 80 ms in.
  'swing.hellfang': {
    db: -23,
    takes: 5,
    rank: 1,
    make: (rng) =>
      stack(
        [whoosh(rng, { low: 210, edge: 620, air: 0.16, sec: 0.27 })],
        [blaze(rng, 0.25, hump(0.09, 0.25, 2), 0.7, 40), 0, 0.35],
      ),
  },
  'swing.hellfang.heavy': {
    db: -18,
    takes: 4,
    rank: 1,
    make: (rng) =>
      stack(
        [whoosh(rng, { low: 130, edge: 430, air: 0.2, sec: 0.42, at: 0.11, sharp: 1.2 })],
        [blaze(rng, 0.45, hump(0.12, 0.45, 1.4), 1.1, 60), 0, 0.6],
      ),
  },
  'swing.scythe': {
    db: -23.5,
    takes: 5,
    rank: 1,
    make: (rng) =>
      stack(
        [whoosh(rng, { low: 330, edge: 1250, air: 0.4, sec: 0.32, at: 0.1 })],
        [sing(rng, 0.3, 0.12, rng.range(1450, 1750), 0.5)],
      ),
  },
  'swing.scythe.heavy': {
    db: -18.5,
    takes: 4,
    rank: 1,
    make: (rng) =>
      stack(
        [whoosh(rng, { low: 190, edge: 820, air: 0.5, sec: 0.48, at: 0.13, sharp: 1.2 })],
        [sing(rng, 0.5, 0.15, rng.range(1050, 1250), 0.8)],
      ),
  },
  'swing.maul': {
    db: -22,
    takes: 5,
    rank: 1,
    make: (rng) =>
      stack(
        [whoosh(rng, { low: 105, edge: 290, air: 0.05, sec: 0.3, at: 0.095 })],
        [scrape(rng, HAFT, 0.12, () => 120, hump(0.04, 0.12)), 0, 0.12],
      ),
  },
  'swing.maul.heavy': {
    db: -17.5,
    takes: 4,
    rank: 1,
    make: (rng) =>
      stack(
        [whoosh(rng, { low: 72, edge: 215, air: 0.06, sec: 0.46, at: 0.125, sharp: 1.1 })],
        [scrape(rng, HAFT, 0.2, () => 90, hump(0.06, 0.2)), 0, 0.14],
      ),
  },
  'swing.claws': {
    db: -24,
    takes: 6,
    rank: 1,
    make: (rng) => {
      const x = secs(0.24);
      for (let i = 0; i < 4; i++)
        lay(
          x,
          whoosh(rng, { low: 900, edge: rng.range(2100, 3400), air: 0.5, sec: 0.13, at: 0.055 }),
          i * rng.range(0.009, 0.017),
          rng.range(0.5, 1),
        );
      return x;
    },
  },
  'swing.claws.heavy': {
    db: -19,
    takes: 4,
    rank: 1,
    make: (rng) => {
      const x = secs(0.36);
      for (let i = 0; i < 5; i++)
        lay(
          x,
          whoosh(rng, { low: 520, edge: rng.range(1500, 2600), air: 0.6, sec: 0.24, at: 0.08 }),
          i * rng.range(0.012, 0.024),
          rng.range(0.5, 1),
        );
      return x;
    },
  },
  'swing.blade': {
    db: -23.5,
    takes: 5,
    rank: 1,
    make: (rng) =>
      stack(
        [whoosh(rng, { low: 420, edge: 1080, air: 0.32, sec: 0.23 })],
        [ring(rng, held(SWORD, 0.3), 0.3, { ms: 0.5 }), 0.012, 0.03],
      ),
  },
  'swing.blade.heavy': {
    db: -18.5,
    takes: 4,
    rank: 1,
    make: (rng) =>
      stack(
        [whoosh(rng, { low: 260, edge: 760, air: 0.4, sec: 0.38, at: 0.11, sharp: 1.2 })],
        [ring(rng, held(SWORD, 0.7), 0.6, { ms: 0.4 }), 0.05, 0.05],
      ),
  },
  'swing.lance': {
    db: -24,
    takes: 5,
    rank: 1,
    make: (rng) =>
      stack(
        [whoosh(rng, { low: 560, edge: 1900, air: 0.5, sec: 0.17, at: 0.075, sharp: 2.4 })],
        [cloth(rng, 0.12, hump(0.05, 0.12), 0.6, 900), 0, 0.5],
        [ring(rng, HAFT, 0.12, { ms: 1.4 }), 0.075, 0.12],
      ),
  },
  'swing.lance.heavy': {
    db: -19,
    takes: 4,
    rank: 1,
    make: (rng) =>
      stack(
        [whoosh(rng, { low: 310, edge: 1350, air: 0.6, sec: 0.3, at: 0.1, sharp: 1.8 })],
        [cloth(rng, 0.16, hump(0.05, 0.16), 0.6, 800), 0, 0.5],
        [ring(rng, HAFT, 0.15, { ms: 1.1 }), 0.1, 0.16],
        [ring(rng, held(SPEARHEAD, 0.5), 0.5, { ms: 0.3 }), 0.1, 0.035],
      ),
  },
  'swing.censer': {
    db: -23,
    takes: 5,
    rank: 1,
    make: (rng) =>
      stack(
        [whoosh(rng, { low: 260, edge: 560, air: 0.15, sec: 0.34, at: 0.11, sharp: 1.2 })],
        [links(rng, 0.34, (t) => 20 + 90 * hump(0.1, 0.34)(t), hump(0.1, 0.34), 1.15), 0, 0.55],
      ),
  },
  'swing.censer.heavy': {
    db: -18.5,
    takes: 4,
    rank: 1,
    make: (rng) =>
      stack(
        [whoosh(rng, { low: 170, edge: 400, air: 0.2, sec: 0.55, at: 0.15, sharp: 1 })],
        [links(rng, 0.6, (t) => 30 + 130 * hump(0.14, 0.6)(t), hump(0.14, 0.6, 1), 1.3), 0, 0.6],
        [blaze(rng, 0.5, hump(0.16, 0.5), 0.8, 30), 0, 0.3],
      ),
  },
  'swing.bow': {
    db: -21,
    takes: 5,
    rank: 1,
    make: (rng) =>
      stack(
        [pluck(rng, rng.range(148, 160), 0.3, { t60: 0.16, soft: 0.42, at: 0.45 }), 0.05, 0.8],
        [snap(rng, 1700, 1, 0.016), 0.05, 0.5],
        [ring(rng, HAFT, 0.12, { ms: 0.6 }), 0.052, 0.2],
        [
          whoosh(rng, { low: 1500, edge: 3600, air: 0.7, sec: 0.2, at: 0.04, sharp: 1.6 }),
          0.055,
          0.4,
        ],
      ),
  },
  'swing.bow.heavy': {
    db: -17.5,
    takes: 4,
    rank: 1,
    make: (rng) =>
      stack(
        [pluck(rng, rng.range(96, 104), 0.45, { t60: 0.26, soft: 0.4, at: 0.45 }), 0.05, 1],
        [snap(rng, 1300, 0.9, 0.022), 0.05, 0.6],
        [ring(rng, HAFT, 0.14, { ms: 0.7 }), 0.052, 0.25],
        [
          whoosh(rng, { low: 900, edge: 2700, air: 0.8, sec: 0.34, at: 0.05, sharp: 1.3 }),
          0.055,
          0.5,
        ],
      ),
  },
  // For weapons that are not in the list: one of each weight.
  'swing.any': {
    db: -23,
    takes: 4,
    rank: 1,
    make: (rng) => whoosh(rng, { low: 340, edge: 900, sec: 0.25 }),
  },
  'swing.any.heavy': {
    db: -18.5,
    takes: 3,
    rank: 1,
    make: (rng) => whoosh(rng, { low: 170, edge: 540, sec: 0.42, at: 0.11, sharp: 1.2 }),
  },

  // What each weapon does when it lands.
  'blow.hellfang': {
    db: -14,
    takes: 5,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [chop(rng, { low: 66, cut: 1500, iron: held(GREATSWORD, 0.3), loud: 0.28, tear: 0.08 })],
          [sparks(rng, 0.2), 0.004, 0.3],
        ),
        1.7,
      ),
  },
  'blow.hellfang.heavy': {
    db: -10.5,
    takes: 4,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [
            chop(rng, {
              low: 48,
              push: 0.26,
              cut: 1150,
              bite: 0.06,
              iron: held(GREATSWORD, 0.6),
              loud: 0.4,
              tear: 0.14,
            }),
          ],
          [blaze(rng, 0.4, fall(0.4, 0.01), 1, 90), 0.01, 0.5],
          [sparks(rng, 0.35), 0.004, 0.4],
        ),
        2.4,
      ),
  },
  'blow.scythe': {
    db: -14.5,
    takes: 5,
    rank: 2,
    make: (rng) =>
      drive(
        chop(rng, {
          low: 84,
          push: 0.09,
          cut: 2500,
          bite: 0.05,
          iron: held(SCYTHE, 0.35),
          loud: 0.26,
          tear: 0.17,
        }),
        1.5,
      ),
  },
  'blow.scythe.heavy': {
    db: -11,
    takes: 4,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [
            chop(rng, {
              low: 60,
              push: 0.2,
              cut: 2000,
              bite: 0.08,
              iron: held(SCYTHE, 0.7),
              loud: 0.36,
              tear: 0.3,
            }),
          ],
          [wet(rng, 0.25, glide(0, 120, 0.25, 10), fall(0.25), 500, 3), 0.03, 0.5],
        ),
        2,
      ),
  },
  'blow.maul': {
    db: -13,
    takes: 5,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [
            chop(rng, {
              low: 52,
              push: 0.18,
              cut: 620,
              bite: 0.05,
              iron: held(GATE, 0.1),
              loud: 0.35,
              ms: 1,
            }),
          ],
          [splinter(rng, 0.12, glide(0, 160, 0.12, 20), fall(0.12), 300), 0.003, 0.5],
        ),
        2.2,
      ),
  },
  'blow.maul.heavy': {
    db: -9.5,
    takes: 4,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [
            chop(rng, {
              low: 38,
              push: 0.36,
              cut: 480,
              bite: 0.09,
              iron: held(GATE, 0.25),
              loud: 0.5,
              ms: 0.9,
            }),
          ],
          [splinter(rng, 0.25, glide(0, 220, 0.25, 12), fall(0.25), 240), 0.004, 0.6],
          [rubble(rng, 0.5, 1.3, 40), 0.05, 0.35],
        ),
        3,
      ),
  },
  'blow.claws': {
    db: -15,
    takes: 6,
    rank: 2,
    make: (rng) => {
      const x = secs(0.32);
      for (let i = 0; i < 3; i++)
        lay(
          x,
          chop(rng, {
            low: 110,
            push: 0.05,
            cut: rng.range(2600, 3600),
            bite: 0.02,
            iron: CLAW,
            loud: 0.12,
            tear: 0.06,
          }),
          i * rng.range(0.016, 0.026),
          rng.range(0.6, 1),
        );
      return drive(x, 1.6);
    },
  },
  'blow.claws.heavy': {
    db: -11.5,
    takes: 4,
    rank: 2,
    make: (rng) => {
      const x = secs(0.45);
      for (let i = 0; i < 4; i++)
        lay(
          x,
          chop(rng, {
            low: 74,
            push: 0.1,
            cut: rng.range(1900, 2900),
            bite: 0.03,
            iron: CLAW,
            loud: 0.16,
            tear: 0.13,
          }),
          i * rng.range(0.02, 0.034),
          rng.range(0.7, 1),
        );
      return drive(x, 2);
    },
  },
  'blow.blade': {
    db: -14.5,
    takes: 5,
    rank: 2,
    make: (rng) =>
      drive(
        chop(rng, {
          low: 88,
          push: 0.09,
          cut: 2100,
          iron: held(SWORD, 0.45),
          loud: 0.3,
          ms: 0.18,
          tear: 0.09,
        }),
        1.5,
      ),
  },
  'blow.blade.heavy': {
    db: -11,
    takes: 4,
    rank: 2,
    make: (rng) =>
      drive(
        chop(rng, {
          low: 60,
          push: 0.2,
          cut: 1700,
          bite: 0.05,
          iron: SWORD,
          loud: 0.45,
          ms: 0.15,
          tear: 0.16,
        }),
        1.9,
      ),
  },
  'blow.lance': {
    db: -14.5,
    takes: 5,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [
            chop(rng, {
              low: 96,
              push: 0.07,
              cut: 3000,
              bite: 0.018,
              iron: held(SPEARHEAD, 0.35),
              loud: 0.18,
              tear: 0.05,
            }),
          ],
          [ring(rng, HAFT, 0.14, { ms: 0.8 }), 0.002, 0.5],
        ),
        1.5,
      ),
  },
  'blow.lance.heavy': {
    db: -11,
    takes: 4,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [
            chop(rng, {
              low: 64,
              push: 0.17,
              cut: 2300,
              bite: 0.03,
              iron: SPEARHEAD,
              loud: 0.24,
              tear: 0.12,
            }),
          ],
          [ring(rng, bar(130, 6, 0.16), 0.2, { ms: 0.9 }), 0.002, 0.7],
        ),
        1.9,
      ),
  },
  'blow.censer': {
    db: -14,
    takes: 5,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [
            chop(rng, {
              low: 92,
              push: 0.09,
              cut: 1300,
              iron: held(CENSER, 0.7),
              loud: 0.6,
              ms: 0.45,
            }),
          ],
          [links(rng, 0.3, glide(0, 130, 0.3, 14), fall(0.3)), 0.012, 0.5],
        ),
        1.4,
      ),
  },
  'blow.censer.heavy': {
    db: -10.5,
    takes: 4,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [
            chop(rng, {
              low: 62,
              push: 0.2,
              cut: 1000,
              bite: 0.05,
              iron: CENSER,
              loud: 0.9,
              ms: 0.4,
            }),
          ],
          [links(rng, 0.5, glide(0, 170, 0.5, 14), fall(0.5), 1.2), 0.012, 0.6],
          [blaze(rng, 0.4, fall(0.4, 0.02), 0.8, 70), 0.01, 0.4],
        ),
        1.8,
      ),
  },
  'blow.bow': {
    db: -15,
    takes: 5,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [chop(rng, { low: 120, push: 0.05, cut: 2700, bite: 0.012 })],
          [quiver(rng, rng.range(38, 52)), 0.002, 0.5],
        ),
        1.4,
      ),
  },
  'blow.bow.heavy': {
    db: -12,
    takes: 4,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [chop(rng, { low: 76, push: 0.12, cut: 2200, bite: 0.022, tear: 0.08 })],
          [quiver(rng, rng.range(28, 36)), 0.002, 0.7],
        ),
        1.7,
      ),
  },
  'blow.any': {
    db: -14.5,
    takes: 4,
    rank: 2,
    make: (rng) => drive(chop(rng, { low: 90, cut: 1500, tear: 0.07 }), 1.6),
  },
  'blow.any.heavy': {
    db: -11,
    takes: 3,
    rank: 2,
    make: (rng) => drive(chop(rng, { low: 56, push: 0.2, cut: 1100, bite: 0.05, tear: 0.13 }), 2),
  },
  /** Under every heavy blow. */
  'blow.weight': {
    db: -12,
    takes: 3,
    rank: 2,
    wet: 0.4,
    make: (rng) =>
      stack(
        [kick(rng.range(125, 150), 36, 0.42, 1.8)],
        [gust(rng, 0.3, glide(0, 700, 0.3, 110), 0.5, fall(0.26, 0.003), 'pink'), 0, 0.9],
      ),
  },
  'blow.crit': {
    db: -12.5,
    takes: 3,
    rank: 2,
    wet: 0.4,
    make: (rng) =>
      drive(
        stack(
          [splinter(rng, 0.16, glide(0, 260, 0.16, 20), fall(0.16), 520), 0, 0.9],
          [snap(rng, 3400, 0.7, 0.05), 0, 0.7],
          [ring(rng, bowl(1180, 0.9, 5), 0.8, { ms: 0.12, beat: 0.003 }), 0, 0.4],
          [kick(190, 40, 0.3, 2), 0, 0.7],
        ),
        1.7,
      ),
  },

  // What it lands on.
  'matter.flesh': {
    db: -17,
    takes: 5,
    rank: 2,
    make: (rng) =>
      stack(
        [thump(rng.range(170, 210), 74, 0.08), 0, 0.6],
        [gust(rng, 0.1, 260, 0.6, fall(0.08), 'pink'), 0, 1.4],
        [snap(rng, rng.range(1300, 1900), 0.6, 0.018), 0, 1.1],
        [gust(rng, 0.08, rng.range(700, 1000), 0.8, fall(0.05), 'pink'), 0, 1.2],
        [wet(rng, 0.16, glide(0, 150, 0.16, 12), fall(0.16), 620, 3), 0.006, 0.8],
      ),
  },
  'matter.mail': {
    db: -17,
    takes: 5,
    rank: 2,
    make: (rng) =>
      stack(
        [thump(rng.range(150, 185), 66, 0.09), 0, 0.55],
        [gust(rng, 0.1, 240, 0.6, fall(0.08), 'pink'), 0, 1.4],
        [gust(rng, 0.09, rng.range(520, 760), 0.8, fall(0.06), 'pink'), 0, 1],
        [links(rng, 0.2, glide(0, 520, 0.2, 24), fall(0.2), 0.7), 0.002, 0.6],
        [ring(rng, held(ARMOUR, 0.4), 0.14, { ms: 0.5 }), 0, 0.16],
      ),
  },
  'matter.plate': {
    db: -15.5,
    takes: 5,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [ring(rng, ARMOUR, 0.4, { ms: 0.22, vary: 0.8 }), 0, 0.5],
          [thump(150, 80, 0.08), 0, 0.6],
          [sparks(rng, 0.18), 0.003, 0.3],
        ),
        1.4,
      ),
  },
  'matter.stone': {
    db: -16,
    takes: 5,
    rank: 2,
    make: (rng) =>
      stack(
        [ring(rng, SLAB, 0.12, { ms: 0.3, by: snap(rng, 2200, 0.6, 0.012) }), 0, 1.3],
        [thump(140, 70, 0.08), 0, 0.6],
        [rubble(rng, 0.4, 0.8, 70), 0.02, 0.7],
      ),
  },
  'matter.bone': {
    db: -17,
    takes: 5,
    rank: 2,
    make: (rng) =>
      stack(
        [ring(rng, bar(rng.range(620, 820), 6, 0.06), 0.1, { ms: 0.25 }), 0, 0.9],
        [splinter(rng, 0.13, glide(0, 170, 0.13, 20), fall(0.13), 700), 0.002, 0.8],
        [thump(180, 95, 0.05), 0, 0.5],
      ),
  },
  'matter.slime': {
    db: -17,
    takes: 5,
    rank: 2,
    make: (rng) =>
      stack(
        [thump(rng.range(130, 170), 58, 0.1), 0, 0.6],
        [wet(rng, 0.32, glide(0, 260, 0.32, 14), fall(0.32), 330, 1.8), 0, 1.2],
        [gust(rng, 0.12, 900, 0.8, fall(0.1), 'pink'), 0, 0.8],
      ),
  },
  'matter.cloth': {
    db: -18,
    takes: 4,
    rank: 2,
    make: (rng) =>
      stack([thump(150, 80, 0.07), 0, 0.7], [cloth(rng, 0.2, fall(0.2, 0.008), 1.5, 1500), 0, 1.3]),
  },
  'matter.cloud': {
    db: -18,
    takes: 4,
    rank: 2,
    make: (rng) =>
      stack(
        [gust(rng, 0.22, glide(0, 900, 0.22, 260), 0.7, fall(0.2, 0.01), 'pink'), 0, 1.4],
        [
          ring(rng, bowl(rng.range(1500, 1900), 0.4, 4), 0.4, { ms: 0.4, beat: 0.004 }),
          0.004,
          0.14,
        ],
      ),
  },
  'matter.bronze': {
    db: -16,
    takes: 4,
    rank: 2,
    make: (rng) =>
      stack(
        [ring(rng, bowl(412, 0.9, 7), 0.8, { ms: 0.25, beat: 0.003, vary: 0.8 }), 0, 0.5],
        [thump(170, 90, 0.07), 0, 0.5],
        [snap(rng, 2800, 0.7, 0.014), 0, 0.5],
      ),
  },
  'matter.shell': {
    db: -16.5,
    takes: 4,
    rank: 2,
    make: (rng) =>
      stack(
        [splinter(rng, 0.15, glide(0, 240, 0.15, 20), fall(0.15), 480), 0, 1],
        [wet(rng, 0.18, glide(0, 120, 0.18, 10), fall(0.18), 420, 3), 0.01, 0.7],
        [thump(160, 74, 0.09), 0, 0.7],
      ),
  },
  'matter.glass': {
    db: -17,
    takes: 4,
    rank: 2,
    make: (rng) =>
      stack(
        [ring(rng, plate(own(71), 1300, 9000, 20, 0.35, 0.8), 0.4, { ms: 0.1, vary: 0.8 }), 0, 0.3],
        [thump(190, 110, 0.05), 0, 0.5],
        [
          strew(
            rng,
            0.35,
            [2600, 3700, 5100].map((f) => ring(rng, bowl(f, 0.12, 4), 0.13)),
            glide(0, 60, 0.35, 8),
            fall(0.35),
          ),
          0.02,
          0.35,
        ],
      ),
  },

  // Guards.
  'guard.hell': {
    db: -14,
    takes: 4,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [ring(rng, held(GATE, 0.28), 0.5, { ms: 0.5, vary: 0.8 }), 0, 0.7],
          [thump(150, 62, 0.13), 0, 0.8],
          [blaze(rng, 0.25, fall(0.25), 0.8, 60), 0, 0.3],
        ),
        1.5,
      ),
  },
  'guard.heaven': {
    db: -14.5,
    takes: 4,
    rank: 2,
    make: (rng) =>
      stack(
        [ring(rng, church(523, 0.55), 0.6, { ms: 0.5, beat: 0.002, vary: 0.7 }), 0, 0.3],
        [thump(170, 80, 0.11), 0, 0.8],
        [snap(rng, 1900, 0.6, 0.02), 0, 0.5],
      ),
  },
  'guard.raise.hell': {
    db: -25,
    takes: 3,
    make: (rng) =>
      stack(
        [blaze(rng, 0.3, hump(0.08, 0.3), 0.8, 20), 0, 0.8],
        [ring(rng, held(GATE, 0.15), 0.25, { ms: 1.4 }), 0.02, 0.4],
      ),
  },
  'guard.raise.heaven': {
    db: -26,
    takes: 3,
    make: (rng) =>
      stack(
        [ring(rng, bowl(784, 0.5, 4), 0.5, { ms: 1.2, bloom: 0.03, beat: 0.003 }), 0, 0.3],
        [gust(rng, 0.2, line(0, 700, 0.2, 1800), 1, hump(0.07, 0.2), 'pink'), 0, 0.6],
      ),
  },
  /** Iron turned aside at the last moment. The one clean, long ring in the game. */
  parry: {
    db: -10.5,
    takes: 3,
    rank: 3,
    loose: 0.015,
    wet: 0.5,
    make: (rng) =>
      drive(
        stack(
          [
            ring(rng, blade(own(13), 150, 2.8, 30), 2.4, { ms: 0.06, beat: 0.0016, vary: 0.4 }),
            0,
            0.3,
          ],
          [ring(rng, ARMOUR, 0.3, { ms: 0.12 }), 0, 0.35],
          [scrape(rng, SWORD, 0.16, glide(0, 700, 0.16, 180), fall(0.16)), 0.01, 0.5],
          [snap(rng, 4200, 0.5, 0.03), 0, 0.8],
          [thump(210, 90, 0.09), 0, 0.7],
          [sparks(rng, 0.45), 0.004, 0.5],
        ),
        1.5,
      ),
  },
  'shatter.hell': {
    db: -9.5,
    takes: 2,
    rank: 3,
    wet: 0.5,
    make: (rng) =>
      drive(
        stack(
          [ring(rng, GATE, 1.4, { ms: 0.2, vary: 0.7 }), 0, 0.6],
          [kick(160, 34, 0.6, 2), 0, 0.9],
          [
            strew(
              rng,
              1.1,
              [1, 2, 3, 4].map(() => ring(rng, held(ARMOUR, 1.2), 0.3, { ms: 0.2, vary: 0.9 })),
              glide(0, 46, 1.1, 3),
              glide(0, 1, 1.1, 0.08),
              [0.6, 1.7],
            ),
            0.03,
            0.5,
          ],
          [blaze(rng, 0.7, fall(0.7, 0.01), 1.2, 120), 0, 0.6],
        ),
        1.9,
      ),
  },
  'shatter.heaven': {
    db: -10,
    takes: 2,
    rank: 3,
    wet: 0.5,
    make: (rng) =>
      drive(
        stack(
          [ring(rng, plate(own(73), 700, 9500, 46, 0.9, 0.9), 1, { ms: 0.08, vary: 0.8 }), 0, 0.4],
          [kick(170, 38, 0.5, 2), 0, 0.8],
          [
            strew(
              rng,
              1.2,
              [1900, 2500, 3300, 4400, 5600].map((f) => ring(rng, bowl(f, 0.3, 5), 0.3)),
              glide(0, 90, 1.2, 4),
              glide(0, 1, 1.2, 0.05),
              [0.7, 1.4],
            ),
            0.02,
            0.5,
          ],
          [snap(rng, 3800, 0.4, 0.06), 0, 0.8],
        ),
        1.6,
      ),
  },
  /** A shot sent back, or a blow that finds only holy armour. */
  reflect: {
    db: -14,
    takes: 3,
    rank: 2,
    make: (rng) =>
      stack(
        [ring(rng, church(880, 0.9), 0.9, { ms: 0.12, beat: 0.002, vary: 0.6 }), 0, 0.3],
        [snap(rng, 3600, 0.6, 0.02), 0, 0.7],
        [whoosh(rng, { low: 900, edge: 2400, air: 0.6, sec: 0.22, at: 0.05 }), 0.02, 0.5],
      ),
  },
  /** A blade over the floor, when a sweep goes low. */
  graze: {
    db: -23,
    takes: 4,
    make: (rng) =>
      stack(
        [scrape(rng, held(SCYTHE, 0.3), 0.2, glide(0, 900, 0.2, 300), hump(0.05, 0.2)), 0, 0.7],
        [sparks(rng, 0.2, 0.8), 0.02, 0.5],
        [rubble(rng, 0.2, 0.6, 40), 0.03, 0.3],
      ),
  },
  /** A blow held back until it is ready: the grip tightens, then the edge answers. */
  ready: {
    db: -17,
    takes: 2,
    rank: 2,
    make: (rng) =>
      stack(
        [
          ring(rng, blade(own(15), 190, 1.2, 14), 1, { ms: 0.15, bloom: 0.01, beat: 0.003 }),
          0.02,
          0.4,
        ],
        [cloth(rng, 0.12, hump(0.04, 0.12), 1, 900), 0, 0.8],
        [thump(120, 60, 0.14), 0.02, 0.7],
      ),
  },
  /** Two bodies knocked together. */
  clash: {
    db: -13,
    takes: 3,
    rank: 2,
    make: (rng) =>
      drive(
        stack(
          [thump(190, 58, 0.13), 0, 0.6],
          [snap(rng, 1500, 0.6, 0.03), 0, 1.2],
          [gust(rng, 0.14, 480, 0.6, fall(0.12), 'pink'), 0, 1.4],
          [splinter(rng, 0.14, glide(0, 140, 0.14, 12), fall(0.14), 420), 0.004, 0.6],
          [links(rng, 0.25, glide(0, 160, 0.25, 10), fall(0.25)), 0.02, 0.3],
        ),
        1.8,
      ),
  },
  /** A body thrown against a wall. */
  slam: {
    db: -11,
    takes: 3,
    rank: 2,
    wet: 0.45,
    make: (rng) =>
      drive(
        stack(
          [kick(150, 40, 0.34, 2)],
          [ring(rng, SLAB, 0.16, { ms: 0.8, by: noise(rng, 0.03) }), 0, 1.3],
          [gust(rng, 0.2, 380, 0.5, fall(0.18), 'pink'), 0, 1.4],
          [rubble(rng, 0.9, 1.1, 90), 0.03, 0.9],
        ),
        2,
      ),
  },
};
