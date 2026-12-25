import type { WeaponClass } from './weapons';

export type MoveId =
  | 'light1'
  | 'light2'
  | 'light3'
  | 'side'
  | 'up'
  | 'low'
  | 'air'
  | 'airSide'
  | 'airUp'
  | 'spike'
  | 'heavy'
  | 'heavyUp'
  | 'heavyLow'
  | 'slam'
  | 'finish';

/** How the body moves under a blow. */
export type BodyId =
  | 'cut'
  | 'back'
  | 'chop'
  | 'thrust'
  | 'rise'
  | 'crouch'
  | 'tumble'
  | 'reach'
  | 'dive'
  | 'wide'
  | 'uppercut'
  | 'ram'
  | 'pounce'
  | 'slide'
  | 'spin'
  | 'plant'
  | 'leap'
  | 'kick';

/** A sweep from one angle to another, or a stab along one. `k` scales the weapon's reach. */
type Shape = readonly [kind: 'arc' | 'stab', from: number, to: number, k: number];
const cut = (from: number, to: number, k = 1): Shape => ['arc', from, to, k];
const stab = (deg = 0, k = 1): Shape => ['stab', deg, deg, k];

/** Damage, launch angle (over 90 comes back toward the striker), launch speed, and its growth. */
type Force = readonly [dmg: number, angle: number, base: number, growth: number];

export interface Stroke {
  shape: Shape;
  hit: Force;
  /** Frames that it hurts for, and frames until the next stroke. */
  on: number;
  gap?: number;
  /** Throws foes away from the striker on either side, rather than where the striker looks. */
  out?: boolean;
}

export interface Sketch {
  wind: number;
  strokes: readonly Stroke[];
  rest: number;
  body: BodyId;
  /** Speed given on one frame: forward, and up or down. */
  go?: readonly [at: number, vx: number, vy?: number];
  /** Leaps after whoever it hits. */
  hop?: number;
  /** What a hit can be cancelled into. No move comes twice in one string. */
  links?: readonly MoveId[];
  /** Arrows it looses, in degrees. The first is the shot itself. */
  arrows?: readonly number[];
}

const one = (shape: Shape, on: number, ...hit: Force): Stroke[] => [{ shape, on, hit }];
const around = (shape: Shape, on: number, ...hit: Force): Stroke[] => [
  { shape, on, hit, out: true },
];

/** The dive onto the ground is the same for all: a fall with a shockwave at the end. */
const slam = (dmg: number, wind = 10, rest = 16): Sketch => ({
  wind,
  strokes: one(cut(-90, -90), 60, dmg, -70, 3, 0.06),
  rest,
  body: 'dive',
  go: [wind, 0, 9],
});

/** Every blow of every weapon. Frames are at 60 a second. */
export const MOVESETS: Record<WeaponClass, Record<MoveId, Sketch>> = {
  /** Long blows, each of which carries over into the next by its own weight. */
  hellfang: {
    light1: {
      wind: 5,
      strokes: one(cut(120, -30), 4, 9, 28, 2.1, 0.008),
      rest: 10,
      body: 'cut',
      go: [4, 2.2],
      links: ['low', 'up', 'side'],
    },
    light2: {
      wind: 5,
      strokes: one(cut(-50, 110), 4, 9, 58, 2.6, 0.01),
      rest: 12,
      body: 'back',
      go: [4, 2.2],
      links: ['up', 'side', 'heavy'],
    },
    light3: {
      wind: 8,
      strokes: one(cut(160, -60, 1.12), 4, 13, 36, 3.8, 0.055),
      rest: 18,
      body: 'chop',
      go: [6, 3],
    },
    side: {
      wind: 9,
      strokes: one(stab(0, 1.2), 5, 10, 34, 2.7, 0.03),
      rest: 17,
      body: 'thrust',
      go: [6, 5.4],
      links: ['up', 'heavyUp', 'light3'],
    },
    up: {
      wind: 6,
      strokes: one(cut(-10, 165, 1.05), 5, 11, 91, 4, 0.02),
      rest: 15,
      body: 'rise',
      links: ['heavyUp'],
    },
    low: {
      wind: 6,
      strokes: one(cut(-95, -5, 1.05), 4, 9, 93, 3.5, 0.012),
      rest: 13,
      body: 'crouch',
      links: ['up', 'heavyUp', 'heavy'],
    },
    air: {
      wind: 6,
      strokes: around(cut(200, -160), 7, 10, 42, 2.8, 0.05),
      rest: 12,
      body: 'tumble',
      links: ['airSide', 'spike'],
    },
    airSide: {
      wind: 7,
      strokes: one(cut(130, -80, 1.1), 5, 12, 32, 3.3, 0.055),
      rest: 14,
      body: 'cut',
      links: ['spike'],
    },
    airUp: {
      wind: 6,
      strokes: one(cut(-10, 175), 4, 10, 82, 3.4, 0.052),
      rest: 13,
      body: 'reach',
      links: ['airSide'],
    },
    spike: {
      wind: 8,
      strokes: one(cut(10, -170), 5, 12, -80, 2.8, 0.055),
      rest: 16,
      body: 'dive',
    },
    heavy: {
      wind: 15,
      strokes: one(cut(165, -60, 1.3), 4, 21, 37, 4.5, 0.104),
      rest: 23,
      body: 'wide',
      go: [14, 4],
    },
    heavyUp: {
      wind: 12,
      strokes: one(cut(-60, 200, 1.2), 5, 17, 88, 4.4, 0.1),
      rest: 21,
      body: 'uppercut',
    },
    heavyLow: {
      wind: 14,
      strokes: around(cut(5, -185, 1.15), 5, 15, 70, 4, 0.076),
      rest: 20,
      body: 'plant',
    },
    slam: slam(15),
    /** Leaps, and comes down with everything it has. */
    finish: {
      wind: 13,
      strokes: one(cut(215, -80, 1.35), 5, 20, 40, 5, 0.108),
      rest: 24,
      body: 'leap',
      go: [4, 3.4, -3.6],
    },
  },

  /** Hooks foes in, and cuts them on their way. */
  scythe: {
    light1: {
      wind: 6,
      strokes: one(cut(130, -45), 4, 7, 145, 1.9, 0.004),
      rest: 11,
      body: 'cut',
      go: [4, 1.6],
      links: ['low', 'up'],
    },
    light2: {
      wind: 6,
      strokes: one(cut(-70, 100), 4, 8, 52, 2.2, 0.008),
      rest: 12,
      body: 'back',
      go: [4, 1.8],
      links: ['side', 'up', 'low'],
    },
    light3: {
      wind: 8,
      strokes: around(cut(200, -160, 1.05), 6, 13, 40, 3.6, 0.055),
      rest: 18,
      body: 'spin',
    },
    /** The hook. */
    side: {
      wind: 10,
      strokes: one(cut(55, -35, 1.28), 4, 8, 148, 3.6, 0.002),
      rest: 15,
      body: 'cut',
      links: ['low', 'up', 'heavyLow', 'light3'],
    },
    up: {
      wind: 7,
      strokes: one(cut(20, 170, 1.05), 5, 9, 94, 4.7, 0.04),
      rest: 15,
      body: 'rise',
      links: ['heavyUp'],
    },
    low: {
      wind: 7,
      strokes: one(cut(-85, 5, 1.1), 4, 8, 98, 3.5, 0.01),
      rest: 13,
      body: 'crouch',
      links: ['up', 'side', 'heavyUp'],
    },
    air: {
      wind: 6,
      strokes: around(cut(180, -180, 0.95), 7, 8, 45, 2.7, 0.05),
      rest: 13,
      body: 'tumble',
      links: ['airSide', 'airUp'],
    },
    airSide: {
      wind: 7,
      strokes: one(cut(90, -60, 1.15), 4, 9, 140, 3.2, 0.012),
      rest: 14,
      body: 'cut',
      links: ['airUp', 'spike', 'air'],
    },
    airUp: {
      wind: 6,
      strokes: one(cut(-20, 180), 5, 9, 84, 3.4, 0.052),
      rest: 14,
      body: 'reach',
    },
    spike: {
      wind: 9,
      strokes: one(cut(-10, -170, 1.05), 5, 10, -72, 2.8, 0.055),
      rest: 16,
      body: 'dive',
    },
    heavy: {
      wind: 15,
      strokes: one(cut(155, -80, 1.25), 5, 19, 38, 4.3, 0.1),
      rest: 24,
      body: 'wide',
      go: [13, 3],
    },
    heavyUp: {
      wind: 12,
      strokes: one(cut(-30, 210, 1.2), 6, 17, 90, 4.4, 0.1),
      rest: 22,
      body: 'uppercut',
    },
    /** Mows both sides: in with the first stroke, out with the second. */
    heavyLow: {
      wind: 13,
      strokes: [
        { shape: cut(-5, -175, 1.2), on: 4, gap: 4, hit: [5, 140, 2.2, 0], out: true },
        { shape: cut(-175, -5, 1.2), on: 4, hit: [11, 66, 4, 0.08], out: true },
      ],
      rest: 21,
      body: 'plant',
    },
    slam: slam(14, 11),
    /** Draws in all around it, then reaps. */
    finish: {
      wind: 9,
      strokes: [
        { shape: cut(180, -180, 1.3), on: 5, gap: 5, hit: [6, 150, 3.2, 0], out: true },
        { shape: cut(-180, 180, 1.2), on: 5, hit: [14, 48, 4.9, 0.106], out: true },
      ],
      rest: 25,
      body: 'spin',
    },
  },

  /** Drives foes into the ground, and catches them as they bounce. */
  maul: {
    light1: {
      wind: 7,
      strokes: one(cut(115, -60), 4, 9, -72, 3.7, 0.008),
      rest: 13,
      body: 'chop',
      go: [5, 1.8],
      links: ['up', 'low'],
    },
    light2: {
      wind: 6,
      strokes: one(cut(-80, 75), 4, 9, 55, 2.9, 0.012),
      rest: 14,
      body: 'back',
      go: [4, 2],
      links: ['heavy', 'up'],
    },
    light3: {
      wind: 10,
      strokes: one(cut(165, -75, 1.12), 4, 17, 40, 3.9, 0.058),
      rest: 20,
      body: 'chop',
      go: [8, 2.6],
    },
    /** A shoulder behind all that iron. */
    side: {
      wind: 7,
      strokes: one(stab(0, 0.72), 8, 8, 62, 3.3, 0.012),
      rest: 17,
      body: 'ram',
      go: [6, 5.8],
      links: ['up', 'light3', 'heavyUp'],
    },
    up: {
      wind: 8,
      strokes: one(cut(-30, 150, 1.05), 5, 12, 91, 4, 0.02),
      rest: 17,
      body: 'rise',
      links: ['heavyUp'],
    },
    /** The ground shakes on both sides. */
    low: {
      wind: 9,
      strokes: around(cut(-5, -175, 1.05), 4, 8, 84, 2.9, 0.004),
      rest: 14,
      body: 'plant',
      links: ['up', 'heavyUp', 'side'],
    },
    air: {
      wind: 7,
      strokes: one(cut(130, -90), 5, 11, 40, 3, 0.055),
      rest: 14,
      body: 'cut',
      links: ['airSide'],
    },
    airSide: {
      wind: 9,
      strokes: one(cut(85, -100, 1.1), 5, 13, -42, 3.4, 0.05),
      rest: 16,
      body: 'chop',
    },
    airUp: {
      wind: 7,
      strokes: one(cut(10, 170), 5, 11, 85, 3.6, 0.055),
      rest: 15,
      body: 'reach',
      links: ['airSide', 'spike'],
    },
    spike: {
      wind: 10,
      strokes: one(cut(60, -120), 5, 14, -84, 3.2, 0.06),
      rest: 18,
      body: 'dive',
    },
    heavy: {
      wind: 17,
      strokes: one(cut(155, -60, 1.25), 4, 23, 38, 4.6, 0.108),
      rest: 25,
      body: 'wide',
      go: [15, 3.4],
    },
    heavyUp: {
      wind: 14,
      strokes: one(cut(-50, 190, 1.2), 5, 19, 88, 4.7, 0.104),
      rest: 24,
      body: 'uppercut',
    },
    heavyLow: {
      wind: 17,
      strokes: around(cut(25, -205, 1.15), 5, 18, 78, 4.6, 0.086),
      rest: 23,
      body: 'plant',
    },
    slam: slam(18, 12, 20),
    /** Down on the anvil, and off it. */
    finish: {
      wind: 9,
      strokes: [
        { shape: cut(130, -80, 1.1), on: 4, gap: 7, hit: [7, -88, 4.2, 0] },
        { shape: cut(-140, 140, 1.3), on: 5, hit: [18, 56, 5.2, 0.108], out: true },
      ],
      rest: 26,
      body: 'chop',
    },
  },

  /** The shortest arms and the longest strings. */
  claws: {
    light1: {
      wind: 3,
      strokes: one(cut(70, -50), 3, 7, 22, 1.7, 0.006),
      rest: 8,
      body: 'cut',
      go: [2, 2.2],
      links: ['low', 'up', 'side'],
    },
    light2: {
      wind: 3,
      strokes: one(cut(-50, 75), 3, 6, 30, 1.8, 0.006),
      rest: 8,
      body: 'back',
      go: [2, 2.2],
      links: ['low', 'up', 'side'],
    },
    /** Both hands, crosswise. */
    light3: {
      wind: 5,
      strokes: [
        { shape: cut(100, -60, 1.08), on: 3, gap: 2, hit: [4, 40, 1.6, 0] },
        { shape: cut(-60, 100, 1.08), on: 3, hit: [7, 38, 3.5, 0.052] },
      ],
      rest: 14,
      body: 'chop',
      go: [4, 2.8],
    },
    /** A leap at the throat. */
    side: {
      wind: 5,
      strokes: one(stab(0, 1.05), 7, 7, 58, 3, 0.014),
      rest: 10,
      body: 'pounce',
      go: [4, 5.4, -2.8],
      links: ['air', 'airSide', 'airUp'],
    },
    up: {
      wind: 4,
      strokes: one(cut(0, 150, 1.05), 4, 7, 86, 4.3, 0.018),
      rest: 12,
      body: 'rise',
      hop: 4.7,
      links: ['airUp', 'air', 'airSide'],
    },
    /** Under a blow and into the shins. */
    low: {
      wind: 4,
      strokes: one(cut(-60, -5, 1.12), 6, 6, 74, 3.1, 0.014),
      rest: 11,
      body: 'slide',
      go: [3, 4.4],
      links: ['up', 'side', 'heavyUp'],
    },
    air: {
      wind: 4,
      strokes: [
        { shape: cut(120, -60), on: 3, gap: 2, hit: [4, 60, 1.6, 0] },
        { shape: cut(-60, 120), on: 3, hit: [5, 44, 2.6, 0.046] },
      ],
      rest: 11,
      body: 'tumble',
      links: ['airSide', 'spike'],
    },
    airSide: {
      wind: 4,
      strokes: one(cut(75, -60, 1.15), 4, 7, 48, 2.7, 0.036),
      rest: 10,
      body: 'pounce',
      go: [3, 4.6, -1.2],
      links: ['airUp', 'spike', 'air'],
    },
    airUp: {
      wind: 4,
      strokes: one(cut(10, 160, 1.05), 4, 7, 83, 3.1, 0.026),
      rest: 11,
      body: 'reach',
      hop: 3,
      links: ['airSide', 'air'],
    },
    spike: {
      wind: 6,
      strokes: one(cut(-30, -150, 1.1), 5, 9, -78, 2.6, 0.052),
      rest: 14,
      body: 'dive',
    },
    heavy: {
      wind: 11,
      strokes: [
        { shape: cut(130, -60, 1.2), on: 3, gap: 3, hit: [6, 40, 1.8, 0] },
        { shape: cut(-60, 130, 1.25), on: 4, hit: [13, 38, 4.2, 0.1] },
      ],
      rest: 19,
      body: 'wide',
      go: [9, 4.2],
    },
    heavyUp: {
      wind: 9,
      strokes: [
        { shape: cut(-20, 160, 1.1), on: 3, gap: 2, hit: [5, 88, 3, 0] },
        { shape: cut(180, 10, 1.25), on: 4, hit: [11, 88, 4.3, 0.098] },
      ],
      rest: 19,
      body: 'uppercut',
    },
    heavyLow: {
      wind: 10,
      strokes: [
        { shape: cut(0, -180, 1.2), on: 3, gap: 3, hit: [5, 100, 1.8, 0], out: true },
        { shape: cut(-180, 0, 1.25), on: 4, hit: [11, 62, 3.9, 0.08], out: true },
      ],
      rest: 17,
      body: 'spin',
    },
    slam: slam(13, 9, 14),
    /** Five cuts before the first is felt. */
    finish: {
      wind: 6,
      strokes: [
        { shape: cut(100, -50, 1.15), on: 3, gap: 1, hit: [3, 40, 1.4, 0] },
        { shape: cut(-50, 100, 1.15), on: 3, gap: 1, hit: [3, 40, 1.4, 0] },
        { shape: cut(120, -70, 1.2), on: 3, gap: 1, hit: [3, 40, 1.4, 0] },
        { shape: cut(-70, 120, 1.2), on: 3, gap: 3, hit: [3, 50, 1.6, 0] },
        { shape: cut(170, -70, 1.4), on: 4, hit: [11, 40, 4.9, 0.106] },
      ],
      rest: 22,
      body: 'wide',
      go: [5, 3.6],
    },
  },

  /** A duellist's sword: it steps through a foe, and cuts from behind. */
  blade: {
    light1: {
      wind: 4,
      strokes: one(cut(80, -40), 3, 8, 25, 1.9, 0.008),
      rest: 9,
      body: 'cut',
      go: [3, 2.4],
      links: ['low', 'side', 'up'],
    },
    light2: {
      wind: 4,
      strokes: one(cut(-55, 65), 3, 8, 28, 1.9, 0.008),
      rest: 10,
      body: 'back',
      go: [3, 2.6],
      links: ['side', 'low', 'up'],
    },
    light3: {
      wind: 6,
      strokes: one(stab(0, 1.2), 4, 11, 36, 3.6, 0.055),
      rest: 16,
      body: 'thrust',
      go: [5, 3],
    },
    /** Passes through whoever stands there. */
    side: {
      wind: 6,
      strokes: one(cut(45, -40, 1.05), 6, 7, 94, 3.6, 0.01),
      rest: 10,
      body: 'slide',
      go: [4, 7.4],
      links: ['light1', 'up', 'heavy'],
    },
    up: {
      wind: 5,
      strokes: one(cut(-30, 140), 4, 9, 87, 4.3, 0.026),
      rest: 13,
      body: 'rise',
      hop: 5.2,
      links: ['airUp', 'airSide'],
    },
    low: {
      wind: 5,
      strokes: one(cut(-75, 0), 4, 8, 94, 3.5, 0.012),
      rest: 11,
      body: 'crouch',
      go: [4, 2.8],
      links: ['up', 'side', 'heavyUp'],
    },
    air: {
      wind: 5,
      strokes: one(cut(110, -70), 5, 8, 44, 2.7, 0.05),
      rest: 12,
      body: 'tumble',
      links: ['airSide', 'airUp'],
    },
    airSide: {
      wind: 6,
      strokes: one(stab(0, 1.2), 4, 9, 34, 3, 0.052),
      rest: 13,
      body: 'thrust',
      go: [4, 4.4, -0.8],
      links: ['spike'],
    },
    airUp: {
      wind: 5,
      strokes: one(cut(10, 160), 4, 9, 84, 3.4, 0.052),
      rest: 13,
      body: 'reach',
      links: ['airSide', 'air'],
    },
    spike: {
      wind: 7,
      strokes: one(stab(-88, 1.05), 5, 11, -80, 2.8, 0.055),
      rest: 15,
      body: 'dive',
    },
    heavy: {
      wind: 13,
      strokes: one(cut(150, -50, 1.25), 4, 19, 38, 4.2, 0.1),
      rest: 20,
      body: 'wide',
      go: [12, 3.6],
    },
    heavyUp: {
      wind: 11,
      strokes: one(cut(-30, 185, 1.2), 5, 17, 88, 4.4, 0.1),
      rest: 20,
      body: 'uppercut',
    },
    /** Before it, then behind it. */
    heavyLow: {
      wind: 10,
      strokes: [
        { shape: cut(-90, 15, 1.15), on: 4, gap: 5, hit: [10, 68, 3.7, 0.06], out: true },
        { shape: cut(-90, -195, 1.15), on: 4, hit: [12, 60, 4, 0.08], out: true },
      ],
      rest: 18,
      body: 'plant',
    },
    slam: slam(15),
    /** Three cuts on the way through. */
    finish: {
      wind: 7,
      strokes: [
        { shape: cut(60, -50, 1.1), on: 3, gap: 2, hit: [4, 88, 2.2, 0], out: true },
        { shape: cut(-60, 110, 1.1), on: 3, gap: 4, hit: [4, 88, 2.2, 0], out: true },
        { shape: cut(200, -160, 1.3), on: 5, hit: [13, 44, 4.9, 0.106], out: true },
      ],
      rest: 22,
      body: 'slide',
      go: [6, 4.6],
    },
  },

  /** Holds foes at its tip, and leaps over them. */
  lance: {
    light1: {
      wind: 5,
      strokes: one(stab(0), 3, 7, 18, 1.6, 0.006),
      rest: 9,
      body: 'thrust',
      go: [3, 1.6],
      links: ['side', 'low'],
    },
    light2: {
      wind: 5,
      strokes: one(stab(9), 3, 7, 22, 1.7, 0.006),
      rest: 10,
      body: 'thrust',
      go: [3, 1.8],
      links: ['side', 'up', 'low'],
    },
    light3: {
      wind: 7,
      strokes: one(stab(0, 1.12), 4, 14, 36, 3.7, 0.057),
      rest: 17,
      body: 'thrust',
      go: [5, 2.8],
    },
    side: {
      wind: 9,
      strokes: one(stab(0, 1.15), 6, 10, 40, 3, 0.028),
      rest: 15,
      body: 'ram',
      go: [6, 5.6],
      links: ['up', 'heavyUp', 'heavyLow'],
    },
    up: {
      wind: 6,
      strokes: one(stab(82), 5, 10, 88, 4.8, 0.044),
      rest: 15,
      body: 'rise',
      links: ['heavyUp'],
    },
    /** The shaft takes the legs away. */
    low: {
      wind: 6,
      strokes: one(cut(-115, 0, 0.92), 4, 8, 97, 3.2, 0.006),
      rest: 13,
      body: 'crouch',
      links: ['up', 'heavyLow', 'side'],
    },
    /** Whirls it by the middle. */
    air: {
      wind: 5,
      strokes: [
        { shape: cut(180, -180, 0.74), on: 5, gap: 1, hit: [4, 60, 1.8, 0], out: true },
        { shape: cut(180, -180, 0.74), on: 5, hit: [6, 42, 2.8, 0.05], out: true },
      ],
      rest: 12,
      body: 'spin',
      links: ['airSide', 'airUp'],
    },
    airSide: {
      wind: 7,
      strokes: one(stab(-16, 1.12), 4, 10, 30, 3.1, 0.055),
      rest: 14,
      body: 'thrust',
      links: ['spike'],
    },
    airUp: {
      wind: 6,
      strokes: one(stab(78, 1.02), 4, 9, 84, 3.5, 0.055),
      rest: 13,
      body: 'reach',
      links: ['airSide'],
    },
    spike: {
      wind: 8,
      strokes: one(stab(-88), 6, 11, -82, 2.8, 0.055),
      rest: 15,
      body: 'dive',
    },
    heavy: {
      wind: 14,
      strokes: one(stab(0, 1.28), 4, 19, 36, 4.5, 0.108),
      rest: 21,
      body: 'thrust',
      go: [12, 3.8],
    },
    heavyUp: {
      wind: 11,
      strokes: one(stab(84, 1.25), 5, 17, 88, 4.7, 0.106),
      rest: 21,
      body: 'uppercut',
    },
    /** Sets it in the ground, and vaults. */
    heavyLow: {
      wind: 9,
      strokes: one(cut(-60, 60, 0.95), 5, 12, 80, 4.3, 0.008),
      rest: 15,
      body: 'leap',
      go: [9, 3, -6.2],
      links: ['airSide', 'airUp', 'spike'],
    },
    slam: slam(15),
    /** Drills, then lifts whatever is on it. */
    finish: {
      wind: 7,
      strokes: [
        { shape: stab(0, 1.12), on: 3, gap: 2, hit: [4, 25, 1.4, 0] },
        { shape: stab(6, 1.12), on: 3, gap: 2, hit: [4, 25, 1.4, 0] },
        { shape: stab(-4, 1.15), on: 3, gap: 5, hit: [4, 40, 1.8, 0] },
        { shape: stab(34, 1.3), on: 5, hit: [12, 50, 5.1, 0.11] },
      ],
      rest: 23,
      body: 'thrust',
      go: [5, 3.2],
    },
  },

  /** A weight on a chain. What it misses in front of it, it strikes behind. */
  censer: {
    light1: {
      wind: 6,
      strokes: one(cut(110, -70), 4, 8, 24, 1.9, 0.008),
      rest: 11,
      body: 'cut',
      go: [4, 2.2],
      links: ['low', 'side'],
    },
    light2: {
      wind: 5,
      strokes: around(cut(45, -250), 6, 8, 66, 2.1, 0.006),
      rest: 12,
      body: 'spin',
      links: ['up', 'low', 'side'],
    },
    light3: {
      wind: 7,
      strokes: around(cut(180, -180, 1.12), 6, 14, 38, 3.5, 0.055),
      rest: 17,
      body: 'spin',
    },
    /** Lets the chain run out, and reels it in again. */
    side: {
      wind: 10,
      strokes: one(stab(0, 1.4), 4, 8, 146, 3.4, 0.002),
      rest: 16,
      body: 'thrust',
      links: ['low', 'heavyLow', 'light3'],
    },
    up: {
      wind: 7,
      strokes: one(cut(-60, 190, 1.05), 6, 10, 86, 4.5, 0.042),
      rest: 15,
      body: 'rise',
      links: ['heavyUp'],
    },
    low: {
      wind: 6,
      strokes: one(cut(-110, 20), 5, 9, 94, 3.5, 0.012),
      rest: 13,
      body: 'crouch',
      links: ['up', 'heavyLow', 'heavyUp'],
    },
    air: {
      wind: 6,
      strokes: [
        { shape: cut(180, -180), on: 6, gap: 1, hit: [5, 70, 1.9, 0], out: true },
        { shape: cut(180, -180), on: 6, hit: [6, 42, 2.7, 0.05], out: true },
      ],
      rest: 13,
      body: 'tumble',
      links: ['airSide', 'airUp'],
    },
    airSide: {
      wind: 7,
      strokes: one(cut(150, -40, 1.2), 5, 10, 36, 3, 0.054),
      rest: 14,
      body: 'cut',
      links: ['spike'],
    },
    airUp: {
      wind: 6,
      strokes: one(cut(0, 200), 5, 9, 86, 3.4, 0.054),
      rest: 13,
      body: 'reach',
      links: ['airSide', 'air'],
    },
    spike: {
      wind: 8,
      strokes: one(cut(0, -180, 1.05), 6, 11, -80, 2.8, 0.054),
      rest: 16,
      body: 'dive',
    },
    heavy: {
      wind: 14,
      strokes: around(cut(200, -160, 1.25), 6, 20, 38, 4.2, 0.1),
      rest: 23,
      body: 'spin',
      go: [12, 3],
    },
    heavyUp: {
      wind: 12,
      strokes: [
        { shape: cut(-20, 200, 1.05), on: 5, gap: 2, hit: [6, 90, 3.2, 0], out: true },
        { shape: cut(200, -20, 1.2), on: 5, hit: [12, 88, 4.4, 0.098], out: true },
      ],
      rest: 21,
      body: 'uppercut',
    },
    /** Three rounds along the ground. */
    heavyLow: {
      wind: 11,
      strokes: [
        { shape: cut(20, -200, 1.1), on: 4, gap: 2, hit: [4, 120, 1.9, 0], out: true },
        { shape: cut(-200, 20, 1.15), on: 4, gap: 2, hit: [4, 110, 1.9, 0], out: true },
        { shape: cut(20, -200, 1.25), on: 5, hit: [10, 62, 4, 0.08], out: true },
      ],
      rest: 20,
      body: 'spin',
    },
    slam: slam(14, 11),
    /** Gathers a crowd, and sends it off. */
    finish: {
      wind: 8,
      strokes: [
        { shape: cut(180, -180, 1.35), on: 5, gap: 1, hit: [4, 150, 2.6, 0], out: true },
        { shape: cut(180, -180, 1.2), on: 5, gap: 1, hit: [4, 140, 2, 0], out: true },
        { shape: cut(180, -180, 1.1), on: 5, gap: 4, hit: [4, 100, 2, 0], out: true },
        { shape: cut(200, -170, 1.35), on: 6, hit: [11, 44, 4.9, 0.106], out: true },
      ],
      rest: 24,
      body: 'spin',
    },
  },

  /** Arrows any way it likes. Its kicks open the way for them. */
  bow: {
    light1: {
      wind: 5,
      strokes: one(stab(), 3, 8, 22, 1.8, 0.008),
      rest: 10,
      body: 'thrust',
      arrows: [0],
      links: ['side', 'low'],
    },
    light2: {
      wind: 5,
      strokes: one(stab(), 3, 8, 26, 1.8, 0.008),
      rest: 11,
      body: 'thrust',
      arrows: [0],
      links: ['side', 'low', 'up'],
    },
    light3: {
      wind: 7,
      strokes: one(stab(), 4, 11, 38, 3.5, 0.055),
      rest: 18,
      body: 'thrust',
      arrows: [2, 10],
    },
    /** A kick to make room. */
    side: {
      wind: 5,
      strokes: one(cut(35, -35, 1.55), 5, 9, 50, 3.4, 0.02),
      rest: 13,
      body: 'kick',
      go: [4, 4.4],
      links: ['light1', 'heavy', 'up'],
    },
    up: {
      wind: 6,
      strokes: one(stab(82), 4, 10, 86, 4.6, 0.045),
      rest: 15,
      body: 'rise',
      arrows: [82],
      links: ['heavyUp'],
    },
    low: {
      wind: 5,
      strokes: one(cut(-70, 0, 1.6), 5, 9, 90, 3.7, 0.012),
      rest: 12,
      body: 'slide',
      go: [3, 3],
      links: ['up', 'heavyUp', 'side'],
    },
    air: {
      wind: 6,
      strokes: one(stab(-24), 4, 9, 40, 2.7, 0.052),
      rest: 13,
      body: 'thrust',
      arrows: [-24],
      links: ['airSide'],
    },
    /** Its own shot throws it back. */
    airSide: {
      wind: 7,
      strokes: one(stab(), 4, 10, 32, 3, 0.055),
      rest: 14,
      body: 'thrust',
      arrows: [0],
      go: [7, -3.4, -1.6],
      links: ['air'],
    },
    airUp: {
      wind: 6,
      strokes: one(stab(80), 4, 9, 84, 3.4, 0.055),
      rest: 14,
      body: 'reach',
      arrows: [80],
      links: ['airSide'],
    },
    spike: {
      wind: 8,
      strokes: one(stab(-62), 5, 11, 30, 2.8, 0.052),
      rest: 16,
      body: 'dive',
      arrows: [-62],
    },
    heavy: {
      wind: 14,
      strokes: one(stab(), 4, 19, 38, 4.2, 0.1),
      rest: 23,
      body: 'thrust',
      arrows: [0],
    },
    heavyUp: {
      wind: 12,
      strokes: one(stab(86), 5, 17, 88, 4.4, 0.1),
      rest: 22,
      body: 'uppercut',
      arrows: [86],
    },
    /** One to each side. */
    heavyLow: {
      wind: 12,
      strokes: around(cut(20, -200, 1.5), 4, 14, 60, 4, 0.08),
      rest: 20,
      body: 'spin',
      arrows: [4, 176],
    },
    slam: slam(15, 11),
    /** Five at once. */
    finish: {
      wind: 10,
      strokes: one(stab(8), 4, 16, 42, 4.8, 0.106),
      rest: 24,
      body: 'thrust',
      arrows: [6, -4, 16, 26, -12],
      go: [10, -3, -1.5],
    },
  },
};

/** A string of blows that lands as a whole. `jump` leaves the ground on the way. */
export interface Route {
  name: string;
  steps: readonly (MoveId | 'jump')[];
}

/** What each weapon is best at stringing together, from the easiest on. */
export const ROUTES: Record<WeaponClass, readonly Route[]> = {
  hellfang: [
    { name: 'Rake and Raise', steps: ['light1', 'low', 'up'] },
    { name: 'Breaking Ground', steps: ['low', 'up', 'heavyUp'] },
    { name: 'The Block', steps: ['light1', 'light2', 'up', 'finish'] },
  ],
  scythe: [
    { name: 'Come Here', steps: ['side', 'up'] },
    { name: 'Gleaning', steps: ['light1', 'low', 'up'] },
    { name: 'Last Harvest', steps: ['light1', 'low', 'side', 'finish'] },
  ],
  maul: [
    { name: 'Bounce', steps: ['light1', 'up'] },
    { name: 'Hammer and Tongs', steps: ['side', 'up', 'heavyUp'] },
    { name: 'Anvil Choir', steps: ['light1', 'low', 'side', 'finish'] },
  ],
  claws: [
    { name: 'Up the Tree', steps: ['light1', 'up', 'airUp'] },
    { name: 'Pounce', steps: ['light1', 'light2', 'side', 'airSide'] },
    { name: 'Flaying', steps: ['light1', 'low', 'up', 'airUp', 'finish'] },
  ],
  blade: [
    { name: 'Morning Star', steps: ['light1', 'low', 'up'] },
    { name: 'Lark', steps: ['low', 'up', 'airUp'] },
    { name: 'Daybreak', steps: ['light1', 'light2', 'low', 'finish'] },
  ],
  lance: [
    { name: 'Long Division', steps: ['light1', 'light2', 'side'] },
    { name: 'Vault', steps: ['low', 'heavyLow', 'airSide'] },
    { name: 'Ascension', steps: ['light1', 'light2', 'low', 'finish'] },
  ],
  censer: [
    { name: 'Reel In', steps: ['side', 'low', 'up'] },
    { name: 'Around Again', steps: ['light1', 'light2', 'low'] },
    { name: 'Vespers', steps: ['light1', 'light2', 'low', 'finish'] },
  ],
  bow: [
    { name: 'Boot and Barb', steps: ['side', 'light1'] },
    { name: 'High Mark', steps: ['low', 'up', 'heavyUp'] },
    { name: 'Volley', steps: ['light1', 'light2', 'side', 'finish'] },
  ],
};
