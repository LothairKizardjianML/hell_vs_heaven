import { easeInOut, lerp } from '../core/math';

/**
 * Joint angles in degrees. Limbs: 0 hangs down, 90 points forward. `wp` is the
 * weapon's direction: 0 forward, 90 up.
 */
export interface Pose {
  dy: number;
  crouch: number;
  lean: number;
  head: number;
  lf: number;
  kf: number;
  lb: number;
  kb: number;
  af: number;
  ef: number;
  ab: number;
  eb: number;
  wp: number;
  wing: number;
}

const BASE: Pose = {
  dy: 0,
  crouch: 0,
  lean: 3,
  head: 0,
  lf: 14,
  kf: 10,
  lb: -14,
  kb: 8,
  af: 22,
  ef: 40,
  ab: -18,
  eb: 30,
  wp: 48,
  wing: 0.2,
};

type Key = [t: number, pose: Partial<Pose>];

function pose(keys: Key[], t: number): Pose {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i];
  const [t1, b] = keys[Math.min(i + 1, keys.length - 1)];
  const k = t1 === t0 ? 1 : easeInOut(Math.max(0, Math.min(1, (t - t0) / (t1 - t0))));
  const out = { ...BASE };
  for (const key of Object.keys(BASE) as (keyof Pose)[])
    out[key] = lerp(a[key] ?? BASE[key], b[key] ?? BASE[key], k);
  return out;
}

const tuck = { lf: 55, kf: 80, lb: 10, kb: 60 };
const lunge = { lf: 42, kf: 28, lb: -42, kb: 6 };

/** `t` runs 0 to 1. In attacks, 0.35 is where the swing starts to hurt and 0.6 where it stops. */
export const ANIMS = {
  idle: (t) => {
    const s = Math.sin(t * Math.PI * 2);
    return pose(
      [
        [
          0,
          {
            crouch: 0.7 + s * 0.7,
            af: 22 + s * 4,
            ab: -18 - s * 4,
            wp: 48 + s * 4,
            wing: 0.18 + s * 0.08,
          },
        ],
      ],
      0,
    );
  },
  run: (t) => {
    const a = t * Math.PI * 2;
    const s = Math.sin(a);
    const c = Math.cos(a);
    return {
      ...BASE,
      dy: -Math.abs(c) * 2.2,
      lean: 15,
      lf: s * 52,
      kf: 18 + Math.max(0, c) * 70,
      lb: -s * 52,
      kb: 18 + Math.max(0, -c) * 70,
      af: 12 - s * 30,
      ef: 55,
      ab: s * 48,
      eb: 62,
      wp: 22 + s * 8,
      wing: 0.25 + Math.abs(s) * 0.12,
    };
  },
  jump: () => ({
    ...BASE,
    lean: 6,
    lf: 48,
    kf: 74,
    lb: -20,
    kb: 26,
    af: 60,
    ef: 40,
    ab: -62,
    eb: 20,
    wp: 60,
    wing: 0.95,
  }),
  fall: (t) => ({
    ...BASE,
    lean: -3,
    lf: 26,
    kf: 34,
    lb: -22,
    kb: 44,
    af: 96,
    ef: 20,
    ab: -84,
    eb: 12,
    wp: 74,
    wing: 0.62 + 0.18 * Math.sin(t * Math.PI * 2),
  }),
  glide: (t) => ({
    ...BASE,
    lean: 12,
    lf: -8,
    kf: 26,
    lb: -28,
    kb: 18,
    af: 70,
    ef: 10,
    ab: -70,
    eb: 8,
    wp: 30,
    wing: 0.9 + 0.1 * Math.sin(t * Math.PI * 2),
  }),
  dash: () => ({
    ...BASE,
    lean: 48,
    crouch: 2,
    lf: 40,
    kf: 60,
    lb: -62,
    kb: 10,
    af: -50,
    ef: 20,
    ab: -70,
    eb: 10,
    wp: 200,
    wing: 0.05,
  }),
  wall: () => ({
    ...BASE,
    lean: -6,
    lf: 50,
    kf: 74,
    lb: 18,
    kb: 40,
    af: 120,
    ef: 20,
    ab: -30,
    eb: 40,
    wp: 100,
    wing: 0.4,
  }),
  hurt: (t) => ({
    ...BASE,
    lean: -24 - t * 6,
    head: -14,
    lf: 38,
    kf: 24,
    lb: 12,
    kb: 40,
    af: 100,
    ef: 26,
    ab: 60,
    eb: 22,
    wp: 118,
    wing: 0.7,
  }),
  ledge: () => ({
    ...BASE,
    lean: -2,
    lf: 16,
    kf: 34,
    lb: -4,
    kb: 20,
    af: 168,
    ef: 14,
    ab: 160,
    eb: 16,
    wp: -100,
    wing: 0.15,
  }),
  crouch: () => ({ ...BASE, crouch: 4, lean: 12, lf: 48, kf: 78, lb: -14, kb: 58, wp: 36 }),
  cast: (t) =>
    pose(
      [
        [0, { af: -20, ef: 60, ab: 40, eb: 80, wp: 100, lean: -8 }],
        [0.35, { af: 92, ef: 0, ab: 80, eb: 10, wp: 20, lean: 12, ...lunge, wing: 0.8 }],
        [0.7, { af: 88, ef: 4, ab: 70, eb: 14, wp: 24, lean: 9, ...lunge, wing: 0.6 }],
        [1, {}],
      ],
      t,
    ),
  raise: (t) =>
    pose(
      [
        [0, { af: 40, ef: 50, wp: 80, crouch: 2 }],
        [0.4, { af: 172, ef: 4, ab: 150, eb: 10, wp: 90, lean: -5, wing: 1 }],
        [0.75, { af: 168, ef: 6, ab: 146, eb: 12, wp: 90, lean: -4, wing: 0.85 }],
        [1, {}],
      ],
      t,
    ),
  win: (t) => ({
    ...BASE,
    lean: -4,
    af: 170,
    ef: 6,
    ab: -30,
    eb: 80,
    wp: 88 + 6 * Math.sin(t * Math.PI * 2),
    wing: 0.8 + 0.2 * Math.sin(t * Math.PI * 2),
  }),

  light1: (t) =>
    pose(
      [
        [0, { af: 130, ef: 30, wp: 120, lean: -6 }],
        [0.34, { af: 150, ef: 20, wp: 118, lean: -8 }],
        [0.55, { af: 74, ef: 4, wp: -28, lean: 14, ...lunge }],
        [0.75, { af: 62, ef: 6, wp: -40, lean: 12, ...lunge }],
        [1, {}],
      ],
      t,
    ),
  light2: (t) =>
    pose(
      [
        [0, { af: 40, ef: 10, wp: -50, lean: 14, ...lunge }],
        [0.34, { af: 20, ef: 10, wp: -72, lean: 16, ...lunge }],
        [0.55, { af: 112, ef: 4, wp: 58, lean: 4, ...lunge }],
        [0.75, { af: 122, ef: 8, wp: 74, lean: 2 }],
        [1, {}],
      ],
      t,
    ),
  light3: (t) =>
    pose(
      [
        [0, { af: 140, ef: 40, wp: 130, lean: -10 }],
        [0.34, { af: 178, ef: 26, wp: 148, lean: -16, crouch: 1 }],
        [0.56, { af: 66, ef: 0, wp: -36, lean: 24, crouch: 3, ...lunge }],
        [0.8, { af: 52, ef: 4, wp: -50, lean: 22, crouch: 3, ...lunge }],
        [1, {}],
      ],
      t,
    ),
  stab: (t) =>
    pose(
      [
        [0, { af: -30, ef: 80, wp: 4, lean: -8 }],
        [0.34, { af: -44, ef: 88, wp: 2, lean: -10 }],
        [0.48, { af: 88, ef: 0, wp: 0, lean: 20, ...lunge }],
        [0.72, { af: 84, ef: 4, wp: 0, lean: 18, ...lunge }],
        [1, {}],
      ],
      t,
    ),
  up: (t) =>
    pose(
      [
        [0, { af: 40, ef: 20, wp: -20, crouch: 3 }],
        [0.34, { af: 30, ef: 10, wp: -40, crouch: 4 }],
        [0.55, { af: 165, ef: 0, wp: 96, lean: -4 }],
        [0.8, { af: 184, ef: 0, wp: 128, lean: -8 }],
        [1, {}],
      ],
      t,
    ),
  low: (t) =>
    pose(
      [
        [0, { af: 10, ef: 40, wp: -70, crouch: 4, lean: 10, lf: 48, kf: 78, kb: 50 }],
        [0.34, { af: -20, ef: 30, wp: -110, crouch: 5, lean: 14, lf: 48, kf: 78, kb: 50 }],
        [0.55, { af: 62, ef: 0, wp: -14, crouch: 5, lean: 24, lf: 56, kf: 80, kb: 40 }],
        [0.8, { af: 74, ef: 0, wp: -4, crouch: 4, lean: 20, lf: 52, kf: 74, kb: 40 }],
        [1, {}],
      ],
      t,
    ),
  air: (t) =>
    pose(
      [
        [0, { ...tuck, af: 130, ef: 40, wp: 130, lean: -8, wing: 0.9 }],
        [0.34, { ...tuck, af: 160, ef: 20, wp: 130, lean: -12, wing: 1 }],
        [0.56, { ...tuck, af: 60, ef: 0, wp: -46, lean: 20, wing: 0.5 }],
        [1, { ...tuck, af: 40, ef: 10, wp: -40, lean: 8, wing: 0.6 }],
      ],
      t,
    ),
  airUp: (t) =>
    pose(
      [
        [0, { ...tuck, af: 40, wp: 0, wing: 0.4 }],
        [0.34, { ...tuck, af: 50, wp: -10, wing: 0.3 }],
        [0.56, { ...tuck, af: 172, ef: 0, wp: 100, wing: 1 }],
        [1, { ...tuck, af: 190, ef: 0, wp: 140, wing: 0.8 }],
      ],
      t,
    ),
  spike: (t) =>
    pose(
      [
        [0, { ...tuck, af: 120, ef: 30, wp: 60, lean: 0, wing: 0.9 }],
        [0.34, { ...tuck, af: 150, ef: 20, wp: 30, lean: 8, wing: 1 }],
        [0.56, { lf: 70, kf: 90, lb: 30, kb: 90, af: 26, ef: 0, wp: -92, lean: 24, wing: 1 }],
        [1, { lf: 60, kf: 80, lb: 20, kb: 80, af: 14, ef: 0, wp: -110, lean: 20, wing: 0.8 }],
      ],
      t,
    ),
  heavy: (t) =>
    pose(
      [
        [0, { af: 120, ef: 30, wp: 110, lean: -8 }],
        [0.34, { af: 204, ef: 34, wp: 168, lean: -20, crouch: 2.5, lf: 30, lb: -30, kb: 30 }],
        [0.54, { af: 62, ef: 0, wp: -34, lean: 32, crouch: 4, lf: 58, kf: 44, lb: -54, kb: 4 }],
        [0.82, { af: 48, ef: 0, wp: -52, lean: 30, crouch: 4, lf: 58, kf: 44, lb: -54, kb: 4 }],
        [1, {}],
      ],
      t,
    ),
  heavyUp: (t) =>
    pose(
      [
        [0, { af: 20, ef: 20, wp: -40, crouch: 3 }],
        [0.34, { af: -20, ef: 20, wp: -120, crouch: 6, lean: 18, lf: 50, kf: 82, lb: -20, kb: 60 }],
        [
          0.55,
          { af: 176, ef: 0, wp: 96, dy: -3, lean: -8, wing: 1, lf: 10, kf: 6, lb: -10, kb: 4 },
        ],
        [0.82, { af: 196, ef: 0, wp: 128, dy: -2, lean: -12, wing: 0.9 }],
        [1, {}],
      ],
      t,
    ),
  slam: (t) =>
    pose(
      [
        [0, { ...tuck, af: 150, ef: 20, wp: 90, wing: 1 }],
        [0.34, { ...tuck, af: 176, ef: 10, wp: 100, wing: 1 }],
        [0.5, { lf: 40, kf: 100, lb: -10, kb: 100, af: 22, ef: 0, wp: -90, lean: 18, wing: 1 }],
        [1, { lf: 40, kf: 100, lb: -10, kb: 100, af: 22, ef: 0, wp: -90, lean: 18, wing: 1 }],
      ],
      t,
    ),
} satisfies Record<string, (t: number) => Pose>;

export type AnimId = keyof typeof ANIMS;

/** Drawings per animation. Looping ones wrap around. */
export const ANIM_FRAMES: Record<AnimId, number> = {
  idle: 6,
  run: 8,
  jump: 1,
  fall: 4,
  glide: 4,
  dash: 1,
  wall: 1,
  hurt: 2,
  ledge: 1,
  crouch: 1,
  cast: 7,
  raise: 7,
  win: 6,
  light1: 9,
  light2: 9,
  light3: 10,
  stab: 9,
  up: 9,
  low: 9,
  air: 8,
  airUp: 8,
  spike: 8,
  heavy: 12,
  heavyUp: 11,
  slam: 5,
};

/** Animations whose feet should stay planted. */
export const PLANTED = new Set<AnimId>([
  'idle',
  'crouch',
  'cast',
  'raise',
  'win',
  'light1',
  'light2',
  'light3',
  'stab',
  'up',
  'low',
  'heavy',
  'run',
]);
