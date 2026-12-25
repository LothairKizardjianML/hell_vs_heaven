import type { Rng } from '../../core/rng';
import { eq, filter, gust, noise } from '../synth/filter';
import {
  bar,
  blaze,
  bowl,
  burst,
  church,
  cloth,
  held,
  links,
  ring,
  rubble,
  scrape,
  skin,
  snap,
  splinter,
  strew,
  thump,
  wet,
  wingbeat,
  type Mode,
} from '../synth/matter';
import { pluck } from '../synth/pluck';
import type { Book, Recipe } from '../synth/recipe';
import { pant, throng, utter, type Utterance } from '../synth/voice';
import {
  drive,
  fall,
  glide,
  hump,
  lay,
  line,
  normal,
  secs,
  shape,
  stack,
  type Curve,
  type Wave,
} from '../synth/wave';
import { ARMOUR, GATE, GREATSWORD, SLAB, SWORD, whoosh } from './arms';
import { chant } from './magic';

/**
 * The voices of monsters. Each has one throat, or one material, that all its sounds come from, so
 * that it can be told with eyes closed. A warning lasts as long as the monster takes to strike, and
 * always climbs: in pitch, in speed or in both. That is what to listen for.
 */

/** Length of a warning in frames, as in `src/sim/enemies.ts`. */
const frames = (n: number): number => n / 60;

/** A climb that breaks off right before the blow. */
const climb =
  (sec: number, from = 0.25): Curve =>
  (t) =>
    t >= sec
      ? 0
      : Math.min(1, t / 0.02) *
        (from + (1 - from) * (t / sec) ** 1.3) *
        Math.min(1, (sec - t) / 0.03);

const bark =
  (sec: number, rise = 0.018): Curve =>
  (t) =>
    Math.min(1, t / rise) * Math.max(0, 1 - t / sec) ** 0.8;

type Throat = Omit<Utterance, 'sec' | 'pitch' | 'level' | 'mouth'>;

/** How loud each kind of sound is. Warnings come through everything. */
const DB = { warn: -14.5, attack: -17, hurt: -19.5, death: -16, idle: -28 } as const;

/** Clears the bottom and lifts the middle, so that a warning is heard on small speakers too. */
const carry = (x: Wave): Wave => eq(eq(filter(x, 'high', 95, 0.7), 1900, 7, 0.6), 420, 3, 0.8);

const as = (
  kind: keyof typeof DB,
  takes: number,
  make: Recipe['make'],
  more: Partial<Recipe> = {},
): Recipe => ({
  db: DB[kind],
  takes,
  make: kind === 'warn' ? (rng, i) => carry(make(rng, i)) : make,
  rank: kind === 'warn' ? 3 : kind === 'idle' ? 0 : 1,
  loose: kind === 'warn' ? 0.03 : 0.07,
  ...more,
});

const speak = (
  rng: Rng,
  who: Throat,
  sec: number,
  mouth: string,
  pitch: Curve,
  level: Curve,
  below = 0,
): Wave => {
  const k = rng.range(0.93, 1.07);
  const u = { ...who, sec, mouth, pitch: (t: number) => pitch(t) * k, level };
  return below > 0
    ? throng(rng, u, [
        [1, 1],
        [0.5, below],
      ])
    : utter(rng, u);
};

// Hell.
const IMP: Throat = { size: 0.62, rough: 0.75, breath: 0.35 };
const HOUND: Throat = { size: 1.15, rough: 0.95, breath: 0.35 };
const OGRE: Throat = { size: 1.95, rough: 0.7, breath: 0.3 };
const CULTIST: Throat = { size: 1.05, rough: 0.35, breath: 0.6 };
const MAW: Throat = { size: 2.3, rough: 1, breath: 0.6 };
// Heaven.
const ZEALOT: Throat = { size: 0.97, rough: 0.25, breath: 0.35 };
const SINGER: Throat = { size: 0.8, rough: 0.02, breath: 0.3 };
const LION: Throat = { size: 1.35, rough: 0.6, breath: 0.25 };
const MOURNER: Throat = { size: 0.84, rough: 0.08, breath: 0.75 };
const KNIGHT: Throat = { size: 1.12, rough: 0.4, breath: 0.6 };

const TEETH: Mode[] = bar(1150, 5, 0.03);
const WHEEL: Mode[] = bowl(286, 1.6, 9);
const STATUE: Mode[] = held(SLAB, 1.8);

/** Dry jaws knocking together, slower or faster. */
const chatter = (rng: Rng, sec: number, speed: Curve, level: Curve): Wave => {
  const out = secs(sec);
  let t = 0.005;
  while (t < sec) {
    lay(out, ring(rng, TEETH, 0.05, { ms: 0.2, vary: 0.8 }), t, level(t) * rng.range(0.7, 1));
    t += rng.range(0.85, 1.15) / speed(t);
  }
  return out;
};

/** A bronze wheel turning in the air. Its tone throbs as often as it turns. */
const whirl = (rng: Rng, sec: number, speed: Curve, level: Curve): Wave => {
  const x = ring(rng, WHEEL, sec, { by: noise(rng, sec, 'pink'), vary: 0.3, beat: 0.002 });
  let p = 0;
  const step = 1 / 44100;
  for (let i = 0; i < x.length; i++) {
    const t = i * step;
    p += speed(t) * step;
    x[i] *= (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(p * 2 * Math.PI)) ** 2) * level(t);
  }
  return x;
};

/** A blade leaving its sheath. */
const drawn = (rng: Rng, sec: number): Wave =>
  stack(
    [scrape(rng, SWORD, sec, glide(0, 260, sec, 1100), climb(sec, 0.2))],
    [ring(rng, held(SWORD, 0.7), 0.5, { ms: 0.3 }), sec * 0.92, 0.1],
  );

const falls = (rng: Rng, armour: number): Wave =>
  stack(
    [thump(120, 52, 0.18), 0, 0.9],
    [gust(rng, 0.14, 340, 0.6, fall(0.12), 'pink'), 0, 1.4],
    [cloth(rng, 0.3, hump(0.04, 0.3), 1, 1100), 0, 0.7],
    [ring(rng, ARMOUR, 0.35, { ms: 0.5 }), 0.01, 0.3 * armour],
    [links(rng, 0.4, glide(0, 140, 0.4, 12), fall(0.4)), 0.04, 0.4 * armour],
  );

const HELL: Book = {
  // Imp: a snicker that winds itself up.
  'grunt.hell.warn': as('warn', 3, (rng) => {
    const sec = frames(21);
    const beat: Curve = (t) => 0.35 + 0.65 * Math.abs(Math.sin(Math.PI * t * (9 + t * 14)));
    return speak(
      rng,
      IMP,
      sec,
      'iria',
      glide(0, 230, sec, 520),
      (t) => climb(sec, 0.45)(t) * beat(t),
    );
  }),
  'grunt.hell.attack': as('attack', 4, (rng) =>
    speak(rng, IMP, 0.2, 'ra', glide(0, 430, 0.05, 560, 0.2, 300), bark(0.2)),
  ),
  'grunt.hell.hurt': as('hurt', 4, (rng) =>
    speak(rng, IMP, 0.17, 'ie', glide(0, 640, 0.17, 380), bark(0.17, 0.008)),
  ),
  'grunt.hell.death': as('death', 3, (rng) =>
    stack(
      [speak(rng, IMP, 0.55, 'iar', glide(0, 560, 0.1, 640, 0.55, 130), bark(0.55), 0.5)],
      [blaze(rng, 0.6, hump(0.12, 0.6, 1), 0.7, 90), 0.12, 0.6],
      [falls(rng, 0), 0.34, 0.6],
    ),
  ),

  // Magma Slime: it draws itself together, then lets go.
  'hopper.hell.warn': as(
    'warn',
    3,
    (rng) => {
      const sec = frames(14);
      return stack(
        [wet(rng, sec, glide(0, 60, sec, 260), climb(sec, 0.3), 380)],
        [gust(rng, sec, glide(0, 240, sec, 900), 3, climb(sec, 0.3), 'pink'), 0, 1.6],
      );
    },
    { db: -19 },
  ),
  'hopper.hell.attack': as('attack', 4, (rng) =>
    stack(
      [wet(rng, 0.25, glide(0, 220, 0.25, 30), fall(0.25), 260, 1.4)],
      [gust(rng, 0.2, glide(0, 300, 0.2, 820), 4, hump(0.06, 0.2), 'pink'), 0, 1.6],
      [blaze(rng, 0.25, hump(0.05, 0.25), 0.7, 40), 0, 0.4],
    ),
  ),
  'hopper.hell.hurt': as('hurt', 3, (rng) =>
    wet(rng, 0.22, glide(0, 280, 0.22, 20), fall(0.22), 420, 1.6),
  ),
  'hopper.hell.death': as('death', 3, (rng) =>
    stack(
      [wet(rng, 0.7, glide(0, 380, 0.7, 14), fall(0.7), 240, 1.3), 0, 1.2],
      [thump(120, 48, 0.16), 0, 0.7],
      [gust(rng, 0.8, 3400, 0.6, fall(0.75, 0.05), 'white'), 0.05, 0.4],
    ),
  ),

  // Cinder Skull: teeth, faster and faster, and the fire behind them.
  'flyer.hell.warn': as('warn', 3, (rng) => {
    const sec = frames(26);
    return stack(
      [chatter(rng, sec, glide(0, 11, sec, 42), climb(sec, 0.5))],
      [blaze(rng, sec, climb(sec, 0.1), 0.7, 50), 0, 0.9],
    );
  }),
  'flyer.hell.attack': as('attack', 3, (rng) =>
    stack(
      [
        speak(
          rng,
          { size: 0.75, rough: 0.9, breath: 0.8 },
          0.45,
          'iae',
          glide(0, 360, 0.08, 620, 0.45, 260),
          hump(0.07, 0.45, 1),
        ),
      ],
      [blaze(rng, 0.45, hump(0.08, 0.45, 1), 0.8, 60), 0, 0.9],
      [whoosh(rng, { low: 300, edge: 1100, sec: 0.4, at: 0.09 }), 0, 0.8],
    ),
  ),
  'flyer.hell.hurt': as('hurt', 3, (rng) =>
    stack(
      [chatter(rng, 0.12, () => 40, fall(0.12))],
      [ring(rng, bar(760, 5, 0.07), 0.1, { ms: 0.3 }), 0, 0.8],
    ),
  ),
  'flyer.hell.death': as('death', 3, (rng) =>
    stack(
      [splinter(rng, 0.25, glide(0, 260, 0.25, 30), fall(0.25), 800)],
      [
        strew(
          rng,
          0.9,
          [0, 1, 2].map(() => ring(rng, bar(rng.range(600, 1100), 5, 0.06), 0.09, { ms: 0.3 })),
          glide(0, 30, 0.9, 6),
          glide(0, 1, 0.9, 0.15),
        ),
        0.08,
        1,
      ],
      [gust(rng, 0.6, glide(0, 1900, 0.6, 260), 0.8, fall(0.6, 0.01), 'pink'), 0, 1.4],
    ),
  ),

  // Pyre Cultist: a muttered prayer that ends in flame.
  'caster.hell.warn': as('warn', 3, (rng) => {
    const sec = frames(34);
    const talk: Curve = (t) =>
      0.3 + 0.7 * Math.max(0, Math.sin(2 * Math.PI * 6.4 * t + 0.4)) ** 0.7;
    return stack(
      [
        speak(
          rng,
          CULTIST,
          sec,
          'momamera',
          glide(0, 104, sec, 168),
          (t) => climb(sec, 0.5)(t) * talk(t),
          0.4,
        ),
      ],
      [blaze(rng, sec, (t) => (t / sec) ** 2, 0.8, 80), 0, 0.45],
    );
  }),
  'caster.hell.attack': as('attack', 3, (rng) =>
    speak(rng, CULTIST, 0.3, 'ora', glide(0, 170, 0.06, 215, 0.3, 120), bark(0.3), 0.4),
  ),
  'caster.hell.hurt': as('hurt', 3, (rng) =>
    speak(rng, CULTIST, 0.2, 'um', glide(0, 190, 0.2, 110), bark(0.2, 0.01)),
  ),
  'caster.hell.death': as('death', 3, (rng) =>
    stack(
      [speak(rng, CULTIST, 0.8, 'aou', glide(0, 230, 0.1, 250, 0.8, 80), bark(0.8, 0.02), 0.4)],
      [falls(rng, 0.1), 0.45, 0.8],
      [blaze(rng, 0.6, hump(0.2, 0.6), 0.8, 50), 0.4, 0.4],
    ),
  ),

  // Hellhound: a growl from the chest, claws on stone, then a bark.
  'charger.hell.warn': as('warn', 3, (rng) => {
    const sec = frames(28);
    return stack(
      [speak(rng, HOUND, sec, 'mrra', glide(0, 74, sec, 150), climb(sec, 0.4), 0.5)],
      [scrape(rng, bar(900, 6, 0.06), 0.09, () => 420, hump(0.03, 0.09)), 0.14, 0.4],
      [scrape(rng, bar(900, 6, 0.06), 0.09, () => 480, hump(0.03, 0.09)), 0.32, 0.5],
    );
  }),
  'charger.hell.attack': as('attack', 3, (rng) =>
    stack(
      [speak(rng, HOUND, 0.17, 'oa', glide(0, 150, 0.04, 270, 0.17, 130), bark(0.17, 0.01), 0.4)],
      [
        speak(rng, HOUND, 0.2, 'oar', glide(0, 170, 0.04, 300, 0.2, 120), bark(0.2, 0.01), 0.4),
        0.21,
      ],
    ),
  ),
  'charger.hell.hurt': as('hurt', 3, (rng) =>
    speak(
      rng,
      { ...HOUND, rough: 0.4 },
      0.22,
      'ie',
      glide(0, 420, 0.05, 560, 0.22, 330),
      bark(0.22, 0.01),
    ),
  ),
  'charger.hell.death': as('death', 3, (rng) =>
    stack(
      [
        speak(
          rng,
          { ...HOUND, rough: 0.55 },
          0.75,
          'iaou',
          glide(0, 420, 0.12, 380, 0.75, 95),
          bark(0.75, 0.02),
          0.3,
        ),
      ],
      [falls(rng, 0), 0.5, 1],
    ),
  ),

  // Pit Ogre: air going in for a long time.
  'brute.hell.warn': as('warn', 3, (rng) => {
    const sec = frames(36);
    return stack(
      [pant(rng, sec * 0.6, hump(sec * 0.42, sec * 0.6, 1), 'uo', 1.8, 0.5), 0, 1.1],
      [
        speak(
          rng,
          OGRE,
          sec * 0.62,
          'uoa',
          glide(0, 46, sec * 0.62, 96),
          climb(sec * 0.62, 0.2),
          0.6,
        ),
        sec * 0.38,
        1.2,
      ],
      [cloth(rng, 0.3, hump(0.14, 0.3), 1, 700), 0.1, 0.4],
    );
  }),
  'brute.hell.attack': as(
    'attack',
    3,
    (rng) =>
      drive(
        speak(rng, OGRE, 0.6, 'oao', glide(0, 90, 0.1, 128, 0.6, 58), hump(0.09, 0.6, 1), 0.6),
        1.6,
      ),
    { db: -15 },
  ),
  'brute.hell.hurt': as('hurt', 3, (rng) =>
    speak(rng, OGRE, 0.3, 'um', glide(0, 100, 0.3, 62), bark(0.3, 0.02), 0.5),
  ),
  'brute.hell.death': as(
    'death',
    2,
    (rng) =>
      stack(
        [speak(rng, OGRE, 1.2, 'aoum', glide(0, 118, 0.2, 130, 1.2, 38), bark(1.2, 0.04), 0.6)],
        [falls(rng, 0.2), 0.8, 1.2],
        [thump(90, 34, 0.4), 0.82, 1.2],
        [rubble(rng, 0.6, 1.2, 50), 0.86, 0.5],
      ),
    { db: -13.5 },
  ),

  // Grave Maw: the earth knocks from below, closer and closer.
  'digger.hell.warn': as('warn', 3, (rng) => {
    const sec = frames(32);
    const x = secs(sec);
    let t = 0.01;
    while (t < sec - 0.03) {
      const k = t / sec;
      lay(x, thump(90 + 50 * k, 44, 0.1), t, 0.4 + 0.5 * k);
      lay(x, ring(rng, SLAB, 0.07, { ms: 0.9 }), t, 0.5 + k);
      t += 0.1 - 0.07 * k;
    }
    return stack(
      [x],
      [rubble(rng, sec, 0.9, 30), 0, 0.3],
      [shape(rubble(rng, sec, 0.8, 160), (s) => (s / sec) ** 2 * 3), 0, 0.9],
      [speak(rng, MAW, sec, 'ur', glide(0, 40, sec, 92), climb(sec, 0.1), 0), 0, 0.7],
    );
  }),
  'digger.hell.attack': as(
    'attack',
    3,
    (rng) =>
      drive(
        stack(
          [burst(rng, 0.35, 0.4), 0, 0.8],
          [
            speak(rng, MAW, 0.55, 'uae', glide(0, 70, 0.08, 150, 0.55, 60), hump(0.08, 0.55, 1)),
            0,
            1.2,
          ],
          [splinter(rng, 0.09, () => 300, fall(0.09), 600), 0.16, 1],
          [rubble(rng, 0.9, 1.1, 120), 0.02, 0.8],
        ),
        1.7,
      ),
    { db: -13 },
  ),
  'digger.hell.hurt': as('hurt', 3, (rng) =>
    stack(
      [speak(rng, MAW, 0.26, 'ea', glide(0, 150, 0.26, 80), bark(0.26, 0.01))],
      [splinter(rng, 0.12, () => 160, fall(0.12), 520), 0, 0.6],
    ),
  ),
  'digger.hell.death': as('death', 2, (rng) =>
    stack(
      [speak(rng, MAW, 1, 'aeou', glide(0, 150, 0.15, 170, 1, 36), bark(1, 0.02), 0.4)],
      [rubble(rng, 1, 1.1, 110), 0.4, 0.9],
      [wet(rng, 0.5, () => 60, fall(0.5), 300, 2), 0.2, 0.5],
    ),
  ),
  /** Crawling below, going down, and throwing the earth aside. */
  'dig.crawl': {
    db: -27,
    takes: 5,
    rank: 1,
    make: (rng) =>
      stack(
        [gust(rng, 0.24, 160, 0.8, hump(0.09, 0.24), 'brown'), 0, 3],
        [rubble(rng, 0.24, 1, 60), 0, 0.7],
      ),
  },
  'dig.down': {
    db: -20,
    takes: 3,
    make: (rng) =>
      stack(
        [gust(rng, 0.5, glide(0, 700, 0.5, 130), 0.8, hump(0.12, 0.5, 1), 'pink'), 0, 2],
        [shape(rubble(rng, 0.6, 1, 170), (t) => 1.4 * Math.min(1, t / 0.05)), 0, 1],
        [splinter(rng, 0.4, () => 24, hump(0.15, 0.4), 420), 0, 0.5],
      ),
  },
};

const HEAVEN: Book = {
  // Zealot: a sword is drawn, and a breath with it.
  'grunt.heaven.warn': as('warn', 3, (rng) => {
    const sec = frames(21);
    return stack([drawn(rng, sec), 0, 1], [pant(rng, sec, climb(sec, 0.3), 'ie', 1, 0.6), 0, 0.5]);
  }),
  'grunt.heaven.attack': as('attack', 4, (rng) =>
    stack(
      [speak(rng, ZEALOT, 0.26, 'ea', glide(0, 190, 0.05, 262, 0.26, 170), bark(0.26, 0.012))],
      [whoosh(rng, { low: 380, edge: 1100, sec: 0.24, at: 0.06 }), 0, 0.8],
    ),
  ),
  'grunt.heaven.hurt': as('hurt', 4, (rng) =>
    speak(rng, ZEALOT, 0.18, 'em', glide(0, 240, 0.18, 150), bark(0.18, 0.008)),
  ),
  'grunt.heaven.death': as('death', 3, (rng) =>
    stack(
      [speak(rng, ZEALOT, 0.6, 'aeu', glide(0, 260, 0.08, 275, 0.6, 115), bark(0.6))],
      [falls(rng, 1), 0.34, 1],
    ),
  ),

  // Cloudling: a wet finger on the rim of a glass.
  'hopper.heaven.warn': as(
    'warn',
    3,
    (rng) => {
      const sec = frames(14);
      return stack(
        [gust(rng, sec, glide(0, 700, sec, 1900), 9, climb(sec, 0.3), 'pink'), 0, 3],
        [
          ring(rng, bowl(920, 0.4, 4), sec, {
            by: shape(noise(rng, sec, 'pink'), climb(sec, 0.2)),
          }),
          0,
          0.5,
        ],
      );
    },
    { db: -19.5 },
  ),
  'hopper.heaven.attack': as('attack', 4, (rng) =>
    stack(
      [gust(rng, 0.24, glide(0, 420, 0.24, 1500), 1.4, hump(0.06, 0.24), 'pink'), 0, 1.5],
      [ring(rng, bowl(rng.range(1200, 1500), 0.35, 4), 0.4, { ms: 0.5, beat: 0.004 }), 0, 0.25],
    ),
  ),
  'hopper.heaven.hurt': as('hurt', 3, (rng) =>
    stack(
      [
        speak(
          rng,
          { size: 0.42, rough: 0.05, breath: 0.5 },
          0.15,
          'iu',
          glide(0, 620, 0.15, 470),
          bark(0.15, 0.01),
        ),
      ],
      [gust(rng, 0.15, 1200, 0.8, fall(0.14), 'pink'), 0, 0.9],
    ),
  ),
  'hopper.heaven.death': as('death', 3, (rng) =>
    stack(
      [gust(rng, 0.7, glide(0, 1500, 0.7, 300), 0.7, fall(0.7, 0.01), 'pink'), 0, 1.6],
      [
        strew(
          rng,
          0.8,
          [1500, 1900, 2500, 3100].map((f) => ring(rng, bowl(f, 0.3, 4), 0.3)),
          glide(0, 50, 0.8, 5),
          glide(0, 1, 0.8, 0.1),
        ),
        0.02,
        0.4,
      ],
    ),
  ),

  // Ophan: the wheel turns faster.
  'flyer.heaven.warn': as('warn', 3, (rng) => {
    const sec = frames(26);
    return stack(
      [whirl(rng, sec, glide(0, 7, sec, 34), climb(sec, 0.4))],
      [gust(rng, sec, glide(0, 500, sec, 1500), 2, climb(sec, 0.1), 'pink'), 0, 0.5],
    );
  }),
  'flyer.heaven.attack': as('attack', 3, (rng) =>
    stack(
      [whirl(rng, 0.5, glide(0, 38, 0.5, 22), hump(0.08, 0.5, 1))],
      [whoosh(rng, { low: 340, edge: 1300, air: 0.4, sec: 0.42, at: 0.09 }), 0, 1],
    ),
  ),
  'flyer.heaven.hurt': as('hurt', 3, (rng) =>
    ring(rng, held(WHEEL, 0.35), 0.5, { ms: 0.3, vary: 0.8, beat: 0.003 }),
  ),
  'flyer.heaven.death': as('death', 3, (rng) => {
    // A wheel falls over and rattles round its rim, ever faster and flatter.
    const x = secs(1.3);
    lay(x, ring(rng, WHEEL, 1.2, { ms: 0.3, beat: 0.003 }), 0, 0.8);
    let t = 0.16;
    let gap = 0.13;
    while (t < 1.2) {
      lay(x, ring(rng, held(WHEEL, 0.2), 0.2, { ms: 0.5, vary: 0.8 }), t, 0.5 * (1.2 - t));
      t += gap;
      gap = Math.max(0.022, gap * 0.86);
    }
    return x;
  }),

  // Choir Archer: a bow bends while she holds her note.
  'caster.heaven.warn': as('warn', 3, (rng) => {
    const sec = frames(34);
    return stack(
      [
        utter(rng, {
          ...SINGER,
          sec,
          mouth: 'uoa',
          pitch: (t) =>
            440 *
            (1 + 0.012 * Math.sin(t * 34) * Math.min(1, t * 4)) *
            (1 + 0.122 * Math.min(1, Math.max(0, (t - sec * 0.5) / 0.05))),
          level: climb(sec, 0.35),
        }),
        0,
        1,
      ],
      [scrape(rng, bar(240, 7, 0.1), sec, glide(0, 30, sec, 160), climb(sec, 0.3)), 0, 0.5],
    );
  }),
  'caster.heaven.attack': as('attack', 3, (rng) =>
    stack(
      [pluck(rng, 176, 0.3, { t60: 0.2, soft: 0.42, at: 0.45 }), 0, 1],
      [snap(rng, 1900, 0.9, 0.02), 0, 0.6],
      [whoosh(rng, { low: 1300, edge: 3400, air: 0.7, sec: 0.26, at: 0.03 }), 0, 0.6],
    ),
  ),
  'caster.heaven.hurt': as('hurt', 3, (rng) =>
    speak(rng, { ...SINGER, breath: 0.6 }, 0.17, 'ae', glide(0, 520, 0.17, 380), bark(0.17, 0.01)),
  ),
  'caster.heaven.death': as('death', 3, (rng) =>
    stack(
      [speak(rng, SINGER, 0.9, 'aou', glide(0, 523, 0.12, 523, 0.9, 247), bark(0.9, 0.03))],
      [falls(rng, 0.3), 0.55, 0.8],
      [ring(rng, bar(140, 6, 0.2), 0.3, { ms: 0.8 }), 0.62, 0.4],
    ),
  ),

  // Sun Lion: a roar in a brass throat.
  'charger.heaven.warn': as('warn', 3, (rng) => {
    const sec = frames(28);
    const x = speak(rng, LION, sec, 'mroa', glide(0, 88, sec, 196), climb(sec, 0.35), 0.35);
    return stack([x], [ring(rng, bowl(392, 0.3, 7), sec, { by: normal(x.slice()) }), 0, 0.5]);
  }),
  'charger.heaven.attack': as('attack', 3, (rng) => {
    const x = speak(
      rng,
      LION,
      0.55,
      'aoa',
      glide(0, 170, 0.08, 236, 0.55, 110),
      hump(0.07, 0.55, 1),
      0.35,
    );
    return stack([x], [ring(rng, bowl(392, 0.3, 7), 0.6, { by: normal(x.slice()) }), 0, 0.6]);
  }),
  'charger.heaven.hurt': as('hurt', 3, (rng) =>
    stack(
      [speak(rng, LION, 0.22, 'ar', glide(0, 230, 0.22, 130), bark(0.22, 0.01))],
      [ring(rng, bowl(520, 0.3, 6), 0.4, { ms: 0.4 }), 0, 0.3],
    ),
  ),
  'charger.heaven.death': as('death', 3, (rng) =>
    stack(
      [speak(rng, LION, 0.9, 'aou', glide(0, 210, 0.12, 226, 0.9, 62), bark(0.9, 0.03), 0.4)],
      [falls(rng, 0.8), 0.55, 1.1],
      [ring(rng, bowl(300, 1, 7), 1, { ms: 0.5, beat: 0.003 }), 0.58, 0.4],
    ),
  ),

  // Marble Golem: stone grinds on stone.
  'brute.heaven.warn': as('warn', 3, (rng) => {
    const sec = frames(36);
    return stack(
      [scrape(rng, STATUE, sec, glide(0, 24, sec, 210), climb(sec, 0.45)), 0, 1.2],
      [gust(rng, sec, glide(0, 90, sec, 210), 1, climb(sec, 0.3), 'brown'), 0, 2],
      [shape(rubble(rng, sec, 1, 90), () => 1), 0, 0.4],
    );
  }),
  'brute.heaven.attack': as(
    'attack',
    3,
    (rng) =>
      stack(
        [whoosh(rng, { low: 78, edge: 240, air: 0.05, sec: 0.5, at: 0.09, sharp: 1 }), 0, 1.4],
        [scrape(rng, STATUE, 0.3, () => 190, hump(0.06, 0.3)), 0, 0.8],
        [
          utter(rng, {
            size: 2.1,
            rough: 0.2,
            breath: 0.4,
            sec: 0.5,
            mouth: 'uou',
            pitch: glide(0, 62, 0.5, 48),
            level: hump(0.1, 0.5),
          }),
          0,
          0.6,
        ],
      ),
    { db: -15 },
  ),
  'brute.heaven.hurt': as('hurt', 3, (rng) =>
    stack([ring(rng, STATUE, 0.2, { ms: 0.4 }), 0, 1.2], [rubble(rng, 0.35, 0.9, 90), 0.01, 0.8]),
  ),
  'brute.heaven.death': as(
    'death',
    2,
    (rng) =>
      drive(
        stack(
          [ring(rng, STATUE, 0.25, { ms: 0.3, by: snap(rng, 1800, 0.5, 0.03) }), 0, 1.4],
          [shape(rubble(rng, 1.6, 1.8, 150), (t) => 1 + 2 * hump(0.4, 1.4)(t)), 0.02, 1],
          [thump(100, 36, 0.5), 0.28, 1],
          [thump(80, 32, 0.5), 0.55, 0.8],
          [gust(rng, 1.4, glide(0, 500, 1.4, 90), 0.5, hump(0.4, 1.4, 1), 'pink'), 0, 1.6],
        ),
        1.7,
      ),
    { db: -13.5 },
  ),

  // Veiled Mourner: a sob drawn in, or a long keening for the dead.
  'mourner.heaven.warn': as('warn', 3, (rng) => {
    const sec = frames(34);
    return stack(
      [
        speak(
          rng,
          MOURNER,
          sec,
          'uoa',
          glide(0, 262, sec, 466),
          (t) => climb(sec, 0.35)(t) * (0.65 + 0.35 * Math.sin(t * 58)),
        ),
      ],
      [pant(rng, sec, climb(sec, 0.2), 'ui', 0.85, 0.6), 0, 0.7],
    );
  }),
  'mourner.heaven.pray': as(
    'warn',
    2,
    (rng) => {
      const sec = frames(78);
      const tune = glide(0, 294, 0.3, 349, 0.62, 330, 0.8, 440, 1.1, 466, sec, 523);
      return stack(
        [
          speak(
            rng,
            MOURNER,
            sec,
            'muoaoa',
            (t) => tune(t) * (1 + 0.013 * Math.sin(t * 33)),
            climb(sec, 0.45),
          ),
        ],
        [chant(rng, sec, [147, 220], 'muo', climb(sec, 0.1), 1.05), 0, 0.6],
      );
    },
    { wet: 0.6 },
  ),
  'mourner.heaven.attack': as('attack', 2, (rng) =>
    speak(rng, MOURNER, 0.5, 'ao', glide(0, 466, 0.5, 330), bark(0.5, 0.02)),
  ),
  'mourner.heaven.hurt': as('hurt', 3, (rng) =>
    speak(rng, MOURNER, 0.2, 'ae', glide(0, 560, 0.2, 400), bark(0.2, 0.008)),
  ),
  'mourner.heaven.death': as('death', 2, (rng) =>
    stack(
      [speak(rng, MOURNER, 1.4, 'aouum', glide(0, 523, 0.2, 554, 1.4, 208), bark(1.4, 0.04))],
      [cloth(rng, 0.7, hump(0.2, 0.7), 0.8, 1500), 0.7, 1],
    ),
  ),
  /** The dead stand up again. */
  raise: {
    db: -16,
    takes: 2,
    rank: 2,
    wet: 0.6,
    make: (rng) =>
      stack(
        [chant(rng, 1.4, [220, 330, 349], 'uoa', hump(0.5, 1.4, 1)), 0, 1],
        [pant(rng, 1, hump(0.65, 1, 1), 'uoa', 1, 0.6), 0, 0.9],
        [splinter(rng, 0.8, () => 20, hump(0.4, 0.8), 600), 0.1, 0.6],
      ),
  },
};

/** Knights who come for the player. Their armour speaks, and a breath inside a helmet. */
function knight(water: boolean): Book {
  const side = water ? 'hell' : 'heaven';
  const from = water ? 88 : 116;
  const depth = (rng: Rng, sec: number, level: Curve): Wave =>
    water ? wet(rng, sec, () => 55, level, 300, 1.2) : pant(rng, sec, level, 'uo', 1.2, 0.5);
  const steel = water ? GREATSWORD : SWORD;
  const warn = (n: number, make: (rng: Rng, sec: number) => Wave): Recipe =>
    as('warn', 2, (rng) => make(rng, frames(n)));
  return {
    // Two short cuts: two short scrapes.
    [`invader.${side}.warn.combo`]: warn(20, (rng, sec) =>
      stack(
        [
          scrape(rng, steel, sec * 0.42, glide(0, 500, sec * 0.42, 1100), climb(sec * 0.42, 0.4)),
          0,
          0.9,
        ],
        [
          scrape(rng, steel, sec * 0.5, glide(0, 600, sec * 0.5, 1500), climb(sec * 0.5, 0.4)),
          sec * 0.5,
          1.1,
        ],
        [depth(rng, sec, climb(sec, 0.3)), 0, 0.6],
      ),
    ),
    // A thrust: one long scrape, up to a point.
    [`invader.${side}.warn.thrust`]: warn(28, (rng, sec) =>
      stack(
        [scrape(rng, steel, sec, glide(0, 220, sec, 1900), climb(sec, 0.25)), 0, 1.1],
        [ring(rng, held(steel, 0.8), 0.5, { ms: 0.2 }), sec * 0.9, 0.2],
        [depth(rng, sec, climb(sec, 0.3)), 0, 0.6],
      ),
    ),
    // A crushing blow: the weight is lifted, and he growls.
    [`invader.${side}.warn.crush`]: warn(38, (rng, sec) =>
      stack(
        [
          speak(
            rng,
            KNIGHT,
            sec,
            'uroa',
            glide(0, from * 0.8, sec, from * 1.7),
            climb(sec, 0.3),
            0.5,
          ),
          0,
          1.2,
        ],
        [ring(rng, ARMOUR, 0.3, { ms: 0.5 }), 0.02, 0.4],
        [links(rng, sec, line(0, 30, sec, 110), climb(sec, 0.3)), 0, 0.5],
        [depth(rng, sec, climb(sec, 0.2)), 0, 0.6],
      ),
    ),
    [`invader.${side}.attack`]: as('attack', 3, (rng) =>
      stack(
        [
          speak(
            rng,
            KNIGHT,
            0.32,
            'ora',
            glide(0, from * 1.3, 0.06, from * 1.8, 0.32, from),
            bark(0.32, 0.015),
            0.4,
          ),
        ],
        [whoosh(rng, { low: 220, edge: 760, air: 0.3, sec: 0.32, at: 0.07 }), 0, 1],
        [depth(rng, 0.3, fall(0.3)), 0, 0.5],
      ),
    ),
    [`invader.${side}.hurt`]: as('hurt', 3, (rng) =>
      stack(
        [speak(rng, KNIGHT, 0.24, 'um', glide(0, from * 1.6, 0.24, from), bark(0.24, 0.01), 0.3)],
        [ring(rng, held(ARMOUR, 0.6), 0.2, { ms: 0.4 }), 0, 0.3],
      ),
    ),
    [`invader.${side}.death`]: as(
      'death',
      2,
      (rng) =>
        stack(
          [
            speak(
              rng,
              KNIGHT,
              1.3,
              'aoum',
              glide(0, from * 1.8, 0.2, from * 1.9, 1.3, from * 0.5),
              bark(1.3, 0.03),
              0.5,
            ),
          ],
          [falls(rng, 1.4), 0.55, 1],
          [falls(rng, 1.8), 0.95, 1.4],
          [ring(rng, steel, 1.2, { ms: 0.2, beat: 0.002 }), 1.12, 0.3],
          [depth(rng, 1.2, hump(0.5, 1.2)), 0.2, 0.8],
        ),
      { db: -13, wet: 0.5 },
    ),
  };
}

const BOSS_WARNINGS = ['smash', 'rush', 'cast', 'blink', 'call'] as const;
type Warning = (typeof BOSS_WARNINGS)[number];

interface Boss {
  /** What it can do, and has to warn of. */
  moves: readonly Warning[];
  who: Throat;
  pitch: number;
  mouth: string;
  /** Loudness of the octave below. */
  below: number;
  /** What it is made of, laid under its voice: over so many seconds, at such a level. */
  body: (rng: Rng, sec: number, level: Curve) => Wave;
  /** What answers when it strikes. */
  blow: (rng: Rng) => Wave;
}

const BOSSES: Record<string, Boss> = {
  // Moloch, the Gatekeeper: a furnace with a gate for a chest.
  'hell.0': {
    moves: ['smash', 'rush', 'cast', 'call'],
    who: { size: 2.4, rough: 0.8, breath: 0.35 },
    pitch: 52,
    mouth: 'uoao',
    below: 0.7,
    body: (rng, sec, level) =>
      stack(
        [blaze(rng, sec, level, 1.8, 40), 0, 0.9],
        [links(rng, sec, () => 26, level, 2), 0, 0.5],
        [scrape(rng, GATE, sec, () => 34, level), 0, 0.3],
      ),
    blow: (rng) => ring(rng, GATE, 1.2, { ms: 0.6, vary: 0.7 }),
  },
  // Vexa, the Ash Widow: a whisper in too many mouths.
  'hell.1': {
    moves: ['blink', 'cast'],
    who: { size: 1.05, rough: 0.55, breath: 0.95 },
    pitch: 128,
    mouth: 'ieae',
    below: 0.8,
    body: (rng, sec, level) =>
      stack(
        [chatter(rng, sec, () => 26, level), 0, 0.35],
        [cloth(rng, sec, level, 1.4, 3200), 0, 0.6],
        [pant(rng, sec, level, 'iei', 1.05, 0.8), 0, 0.9],
      ),
    blow: (rng) => splinter(rng, 0.5, glide(0, 240, 0.5, 20), fall(0.5), 700),
  },
  // Justicar, the First Blade: a statue's breath, and a very long sword.
  'heaven.0': {
    moves: ['rush', 'cast', 'smash', 'blink'],
    who: { size: 1.7, rough: 0.3, breath: 0.45 },
    pitch: 82,
    mouth: 'oaoa',
    below: 0.45,
    body: (rng, sec, level) =>
      stack(
        [scrape(rng, GREATSWORD, sec, glide(0, 160, sec, 760), level), 0, 0.8],
        [links(rng, sec, () => 34, level, 1.4), 0, 0.4],
      ),
    blow: (rng) => ring(rng, held(GREATSWORD, 1.5), 1.2, { ms: 0.1, beat: 0.002 }),
  },
  // Seraphine, the Last Choir: one singer who is many.
  'heaven.1': {
    moves: ['cast', 'call'],
    who: { size: 0.86, rough: 0.05, breath: 0.4 },
    pitch: 294,
    mouth: 'uoaa',
    below: 0.4,
    body: (rng, sec, level) =>
      stack(
        [chant(rng, sec, [294, 349, 440], 'uoa', level, 0.85), 0, 0.9],
        [
          ring(rng, bowl(587, 2, 5), sec, {
            by: shape(noise(rng, sec, 'pink'), level),
            beat: 0.005,
          }),
          0,
          0.5,
        ],
      ),
    blow: (rng) => ring(rng, church(587, 2), 1.4, { ms: 0.2, beat: 0.002 }),
  },
  // Cerberus, the Threefold Hunger: three hounds who never quite growl together.
  'hell.2': {
    moves: ['rush', 'cast', 'call', 'smash'],
    who: { size: 1.7, rough: 1, breath: 0.45 },
    pitch: 74,
    mouth: 'uroa',
    below: 0.6,
    body: (rng, sec, level) =>
      stack(
        [speak(rng, HOUND, sec, 'oruo', () => 97, level, 0.4), 0.03, 0.7],
        [speak(rng, HOUND, sec, 'raoa', () => 118, level, 0.3), 0.07, 0.55],
        [pant(rng, sec, level, 'aea', 1.5, 0.9), 0, 0.6],
      ),
    blow: (rng) =>
      stack(
        [ring(rng, TEETH, 0.4, { ms: 0.3, beat: 0.004 }), 0, 0.6],
        [ring(rng, TEETH, 0.4, { ms: 0.3, beat: 0.004 }), 0.05, 0.4],
      ),
  },
  // Malgrith, the Perched Stone: a cathedral block that learned to breathe.
  'hell.3': {
    moves: ['blink', 'smash', 'cast', 'rush'],
    who: { size: 1.5, rough: 0.7, breath: 0.7 },
    pitch: 66,
    mouth: 'ouao',
    below: 0.5,
    body: (rng, sec, level) =>
      stack(
        [scrape(rng, STATUE, sec, glide(0, 40, sec, 120), level), 0, 0.9],
        [cloth(rng, sec, level, 1.8, 900), 0, 0.5],
      ),
    blow: (rng) => splinter(rng, 0.7, glide(0, 160, 0.7, 12), fall(0.7), 380),
  },
  // Vharok, the Buried Flame: too large a chest, and a fire that never went out in it.
  'hell.4': {
    moves: ['cast', 'smash', 'rush', 'blink'],
    who: { size: 3.1, rough: 0.9, breath: 0.6 },
    pitch: 39,
    mouth: 'uaoa',
    below: 0.9,
    body: (rng, sec, level) =>
      stack(
        [blaze(rng, sec, level, 2.4, 26), 0, 1],
        [pant(rng, sec, level, 'uou', 3, 0.9), 0, 0.8],
        [chatter(rng, sec, () => 14, level), 0, 0.25],
      ),
    blow: (rng) => stack([blaze(rng, 1.1, fall(1.1), 2.6, 18), 0, 0.9], [thump(90, 30, 0.5), 0, 1]),
  },
  // Galgaliel, the Thousand Eyes: bronze rims that turn in each other, and no mouth at all.
  'heaven.2': {
    moves: ['cast', 'rush', 'call'],
    who: { size: 1.2, rough: 0.02, breath: 0.15 },
    pitch: 147,
    mouth: 'uuoo',
    below: 0.6,
    body: (rng, sec, level) =>
      stack(
        [scrape(rng, WHEEL, sec, glide(0, 90, sec, 260), level), 0, 0.9],
        [chant(rng, sec, [147, 156, 220], 'uou', level, 0.9), 0, 0.6],
      ),
    blow: (rng) => ring(rng, WHEEL, 1.4, { ms: 0.2, beat: 0.003 }),
  },
  // Agnath, the Seven-Horned: a bull's lungs under a choirboy's bell.
  'heaven.3': {
    moves: ['rush', 'smash', 'cast', 'blink'],
    who: { size: 2, rough: 0.45, breath: 0.7 },
    pitch: 98,
    mouth: 'eaou',
    below: 0.7,
    body: (rng, sec, level) =>
      stack(
        [pant(rng, sec, level, 'uoa', 2, 1), 0, 0.9],
        [
          ring(rng, bowl(392, 2, 6), sec, {
            by: shape(noise(rng, sec, 'pink'), level),
            beat: 0.004,
          }),
          0,
          0.4,
        ],
      ),
    blow: (rng) =>
      stack([thump(130, 44, 0.24), 0, 1], [ring(rng, bowl(392, 2, 6), 1, { ms: 0.4 }), 0, 0.3]),
  },
  // Raguel, the Sealed Helm: an empty suit of armour that the wind has taught to speak.
  'heaven.4': {
    moves: ['rush', 'cast', 'smash'],
    who: { size: 1.35, rough: 0.12, breath: 1 },
    pitch: 110,
    mouth: 'aoae',
    below: 0.7,
    body: (rng, sec, level) =>
      stack(
        [links(rng, sec, () => 22, level, 1.1), 0, 0.5],
        [scrape(rng, ARMOUR, sec, () => 70, level), 0, 0.5],
        [cloth(rng, sec, level, 2, 4200), 0, 0.4],
      ),
    blow: (rng) => ring(rng, held(SWORD, 1.7), 1.1, { ms: 0.12, beat: 0.002 }),
  },
};

function boss(key: string, b: Boss): Book {
  const { who, pitch: p, mouth, below, body, blow, moves } = b;
  const id = (name: string): string => `boss.${key}.${name}`;
  const warn = (n: number, make: (rng: Rng, sec: number) => Wave): Recipe => ({
    db: -12.5,
    takes: 2,
    rank: 3,
    wet: 0.4,
    loose: 0.02,
    make: (rng) => carry(make(rng, frames(n))),
  });
  const all: Book = {
    // It lifts something heavy: a slow climb, and a drum below it.
    [id('warn.smash')]: warn(38, (rng, sec) =>
      stack(
        [speak(rng, who, sec, mouth, glide(0, p * 0.8, sec, p * 1.9), climb(sec, 0.25), below)],
        [body(rng, sec, climb(sec, 0.2)), 0, 0.7],
        [skin(rng, 62, 0.4, 0.7), 0.02, 0.7],
        [skin(rng, 70, 0.4, 0.8), sec * 0.55, 0.9],
      ),
    ),
    // It is about to run: three quick steps up.
    [id('warn.rush')]: warn(28, (rng, sec) => {
      const x = body(rng, sec, climb(sec, 0.3));
      for (let i = 0; i < 3; i++) {
        lay(
          x,
          speak(
            rng,
            who,
            sec * 0.3,
            mouth,
            glide(0, p * (1 + i * 0.35), sec * 0.3, p * (1.25 + i * 0.4)),
            bark(sec * 0.3),
            below,
          ),
          i * sec * 0.32,
          0.9 + i * 0.2,
        );
        lay(x, thump(120 + i * 25, 50, 0.12), i * sec * 0.32, 0.6);
      }
      return x;
    }),
    // It calls something down: a held note over a swelling one.
    [id('warn.cast')]: warn(34, (rng, sec) =>
      stack(
        [
          speak(
            rng,
            who,
            sec,
            'uouoa',
            (t) => p * 1.5 * (1 + 0.035 * Math.sin(t * 44)),
            climb(sec, 0.5),
            below,
          ),
        ],
        [
          ring(rng, bowl(key.startsWith('hell') ? 220 : 440, 1, 6), sec, {
            by: shape(noise(rng, sec, 'pink'), climb(sec, 0.1)),
            beat: 0.006,
          }),
          0,
          1,
        ],
        [body(rng, sec, climb(sec, 0.1)), 0, 0.5],
      ),
    ),
    // It is gone: everything is sucked away, and comes back from elsewhere.
    [id('warn.blink')]: warn(40, (rng, sec) =>
      stack(
        [
          gust(
            rng,
            0.24,
            glide(0, 2600, 0.24, 260),
            3,
            (t) => Math.min(1, t / 0.01) * Math.max(0, 1 - t / 0.24),
            'pink',
          ),
          0,
          2.4,
        ],
        [
          speak(
            rng,
            who,
            sec - 0.28,
            mouth,
            glide(0, p * 1.1, sec - 0.28, p * 2.4),
            climb(sec - 0.28, 0.4),
            below,
          ),
          0.28,
          1.2,
        ],
        [body(rng, sec - 0.28, climb(sec - 0.28, 0.4)), 0.28, 0.6],
      ),
    ),
    // It summons: a short call, and its echo a fifth up.
    [id('warn.call')]: warn(40, (rng, sec) =>
      stack(
        [speak(rng, who, 0.3, 'oa', glide(0, p, 0.3, p * 1.5), bark(0.3), below)],
        [
          speak(
            rng,
            who,
            sec - 0.3,
            'oaa',
            glide(0, p * 1.5, sec - 0.3, p * 2.25),
            climb(sec - 0.3, 0.6),
            below,
          ),
          0.3,
          1.1,
        ],
        [body(rng, sec, climb(sec, 0.2)), 0, 0.5],
      ),
    ),
    [id('attack')]: {
      db: -12.5,
      takes: 3,
      rank: 2,
      wet: 0.4,
      make: (rng) =>
        drive(
          stack(
            [
              speak(
                rng,
                who,
                0.6,
                mouth.slice(1),
                glide(0, p * 1.6, 0.08, p * 2.1, 0.6, p),
                hump(0.07, 0.6, 1),
                below,
              ),
              0,
              1.2,
            ],
            [whoosh(rng, { low: 95, edge: 330, air: 0.2, sec: 0.5, at: 0.08, sharp: 1 }), 0, 1.2],
            [blow(rng), 0.03, 0.25],
          ),
          1.5,
        ),
    },
    [id('hurt')]: {
      db: -16,
      takes: 3,
      make: (rng) =>
        stack(
          [speak(rng, who, 0.4, 'aou', glide(0, p * 1.7, 0.4, p * 0.9), bark(0.4, 0.015), below)],
          [body(rng, 0.3, fall(0.3)), 0, 0.5],
        ),
    },
    /** Half its life is gone, and now it is angry. */
    [id('rage')]: {
      db: -9.5,
      takes: 1,
      rank: 3,
      wet: 0.6,
      make: (rng) =>
        drive(
          stack(
            [
              speak(
                rng,
                { ...who, rough: Math.min(1, (who.rough ?? 0) + 0.25) },
                2,
                `${mouth}a`,
                glide(0, p, 0.35, p * 2.3, 1.2, p * 2, 2, p * 0.8),
                line(0, 0, 0.1, 0.8, 0.4, 1, 1.2, 0.9, 2, 0),
                below,
              ),
            ],
            [body(rng, 1.8, hump(0.5, 1.8, 1)), 0.1, 1],
            [thump(110, 30, 0.8), 0.28, 1],
            [blow(rng), 0.3, 0.6],
          ),
          2,
        ),
    },
    /** It has seen you. */
    [id('wake')]: {
      db: -13,
      takes: 1,
      rank: 3,
      wet: 0.7,
      make: (rng) =>
        stack(
          [skin(rng, 52, 1.1, 0.6), 0, 1],
          [
            speak(
              rng,
              who,
              1.7,
              `m${mouth}`,
              glide(0, p * 0.7, 0.9, p * 1.2, 1.7, p * 0.75),
              hump(0.8, 1.7, 1),
              below,
            ),
            0.25,
            1,
          ],
          [body(rng, 1.6, hump(0.8, 1.6, 1)), 0.2, 0.8],
        ),
    },
    [id('death')]: {
      db: -8.5,
      takes: 1,
      rank: 3,
      wet: 0.7,
      make: (rng) =>
        drive(
          stack(
            [burst(rng, 1.2, 0.8), 0, 0.8],
            [
              speak(
                rng,
                who,
                2.8,
                `${mouth}um`,
                glide(0, p * 1.9, 0.4, p * 2.3, 1.4, p * 1.3, 2.8, p * 0.42),
                line(0, 0, 0.06, 1, 1.4, 0.7, 2.8, 0),
                below,
              ),
              0.05,
              1,
            ],
            [body(rng, 2.6, hump(1, 2.6, 1)), 0.2, 0.9],
            [blow(rng), 0.02, 0.7],
            [thump(96, 28, 1), 1.75, 1.3],
            [rubble(rng, 1.4, 1.8, 90), 1.78, 0.9],
            [
              ring(rng, church(key.startsWith('hell') ? 98 : 147, 5, 0.8), 2.2, {
                ms: 0.8,
                beat: 0.002,
              }),
              1.8,
              0.7,
            ],
          ),
          1.8,
        ),
    },
  };
  const other = BOSS_WARNINGS.filter((w) => !moves.includes(w));
  for (const w of other) delete all[id(`warn.${w}`)];
  return all;
}

/** A foe nobody wrote a voice for still growls, or sings, before it strikes. */
const ANY: Book = {
  'any.hell.warn': as('warn', 2, (rng) =>
    speak(
      rng,
      { size: 1.2, rough: 0.8, breath: 0.4 },
      0.4,
      'uroa',
      glide(0, 92, 0.4, 190),
      climb(0.4, 0.3),
      0.4,
    ),
  ),
  'any.hell.attack': as('attack', 2, (rng) =>
    speak(
      rng,
      { size: 1.2, rough: 0.8, breath: 0.4 },
      0.3,
      'ao',
      glide(0, 170, 0.3, 105),
      bark(0.3),
      0.4,
    ),
  ),
  'any.hell.hurt': as('hurt', 2, (rng) =>
    speak(
      rng,
      { size: 1.1, rough: 0.7, breath: 0.4 },
      0.2,
      'er',
      glide(0, 210, 0.2, 130),
      bark(0.2, 0.01),
    ),
  ),
  'any.hell.death': as('death', 2, (rng) =>
    stack(
      [
        speak(
          rng,
          { size: 1.2, rough: 0.8, breath: 0.4 },
          0.8,
          'aou',
          glide(0, 200, 0.8, 70),
          bark(0.8, 0.02),
          0.4,
        ),
      ],
      [falls(rng, 0.3), 0.45, 1],
    ),
  ),
  'any.heaven.warn': as('warn', 2, (rng) =>
    stack(
      [chant(rng, 0.4, [330, 494], 'uoa', climb(0.4, 0.3)), 0, 1],
      [scrape(rng, SWORD, 0.4, glide(0, 240, 0.4, 900), climb(0.4, 0.2)), 0, 0.6],
    ),
  ),
  'any.heaven.attack': as('attack', 2, (rng) =>
    stack(
      [speak(rng, ZEALOT, 0.3, 'ae', glide(0, 240, 0.3, 170), bark(0.3))],
      [whoosh(rng, { low: 340, edge: 1000, sec: 0.28, at: 0.06 }), 0, 0.8],
    ),
  ),
  'any.heaven.hurt': as('hurt', 2, (rng) =>
    speak(rng, ZEALOT, 0.2, 'em', glide(0, 260, 0.2, 170), bark(0.2, 0.01)),
  ),
  'any.heaven.death': as('death', 2, (rng) =>
    stack(
      [speak(rng, ZEALOT, 0.7, 'aou', glide(0, 280, 0.7, 120), bark(0.7, 0.02))],
      [falls(rng, 0.8), 0.4, 1],
      [wingbeat(rng, 0.4), 0.2, 0.5],
    ),
  ),
};

export const BEASTS: Book = {
  ...HELL,
  ...HEAVEN,
  ...knight(true),
  ...knight(false),
  ...Object.assign({}, ...Object.entries(BOSSES).map(([k, b]) => boss(k, b))),
  ...ANY,
};
