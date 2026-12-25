import type { BodyId } from '../content/movesets';
import type { Move, MoveId, Trail } from '../content/weapons';
import { lerp } from '../core/math';

/**
 * Joint angles in degrees. Limbs: 0 hangs down, 90 points forward. `wp` is the weapon's direction:
 * 0 forward, 90 up. The near limbs are `lf`, `kf`, `af`, `ef`, the far ones `lb`, `kb`, `ab`, `eb`.
 */
export interface Pose {
  dy: number;
  crouch: number;
  /** Weight carried forward or back over the feet, in units. */
  shift: number;
  lean: number;
  /** Turn of the shoulders: 1 brings the near one forward, -1 pulls it back. */
  twist: number;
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
  /** How open the wings are, 0 to 1. */
  wing: number;
  /** How far cloth streams back: 0 hangs, 1 flies level. */
  flow: number;
  /** Where the wave that runs through cloth and tails is, 0 to 1. */
  wave: number;
  /** Whether the far hand holds the weapon too, or how far it has drawn a bow. */
  two: number;
}

const BASE: Pose = {
  dy: 0,
  crouch: 0,
  shift: 0,
  lean: 6,
  twist: 0,
  head: 0,
  lf: 24,
  kf: 26,
  lb: -16,
  kb: 14,
  af: 14,
  ef: 46,
  ab: 26,
  eb: 58,
  wp: 40,
  wing: 0.12,
  flow: 0.06,
  wave: 0,
  two: 1,
};

type Ease = (k: number) => number;
const soft: Ease = (k) => k * k * (3 - 2 * k);
/** Leaves at once and settles late, for blows. */
const snap: Ease = (k) => 1 - (1 - k) ** 3;
/** Gathers slowly, for winding up. */
const gather: Ease = (k) => 1 - (1 - k) ** 2;

type Key = [t: number, pose: Partial<Pose>, ease?: Ease];
const FIELDS = Object.keys(BASE) as (keyof Pose)[];

function pose(keys: Key[], t: number, base: Pose = BASE): Pose {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i];
  const [t1, b, ease = soft] = keys[Math.min(i + 1, keys.length - 1)];
  const k = t1 === t0 ? 1 : ease(Math.max(0, Math.min(1, (t - t0) / (t1 - t0))));
  const out = { ...base };
  for (const key of FIELDS) out[key] = lerp(a[key] ?? base[key], b[key] ?? base[key], k);
  return out;
}

/** How each kind of weapon is carried when nothing happens. */
export type Stance = Partial<Pose>;

/** What an animation needs to know of the one who moves. */
export interface Actor {
  stance: Stance;
  /** The strokes of the move being drawn, so that the weapon goes exactly where it hits. */
  blow(move: MoveId): { body: BodyId; strokes: readonly Trail[] } | null;
}

const TAU = Math.PI * 2;

/** One leg through a stride: thigh and knee at each moment. The foot lands at 0 and leaves at 0.5. */
const STRIDE: readonly (readonly [number, number, number])[] = [
  [0, 36, 8],
  [0.12, 28, 30],
  [0.27, 4, 20],
  [0.42, -26, 10],
  [0.5, -36, 30],
  [0.64, -14, 96],
  [0.78, 32, 98],
  [0.9, 52, 44],
  [1, 36, 8],
];
function stride(t: number): [number, number] {
  const q = ((t % 1) + 1) % 1;
  let i = 0;
  while (q > STRIDE[i + 1][0]) i++;
  const [a, b] = [STRIDE[i], STRIDE[i + 1]];
  const k = soft((q - a[0]) / (b[0] - a[0]));
  return [lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
}

const lunge = { lf: 54, kf: 52, lb: -40, kb: 8, shift: 3 } as const;
const coil = { lf: 34, kf: 52, lb: -8, kb: 44, shift: -2.4 } as const;
const tuck = { lf: 62, kf: 92, lb: 14, kb: 74 } as const;

/** Moments of a blow: it starts to hurt, stops hurting, and has swung out. */
const HIT = { ready: 0.3, from: 0.38, to: 0.56, out: 0.72 } as const;
/** The same for a blow of many strokes, which needs more drawings for them. */
const MANY = { from: 0.24, to: 0.8 } as const;

/** Where in its drawings a blow is, from its frames. `n` counts strokes, `at` the one under way. */
export function blowTime(
  t: number,
  { startup, active, total, windows }: Pick<Move, 'startup' | 'active' | 'total' | 'windows'>,
): number {
  const n = windows.length;
  const { from, to } = n > 1 ? MANY : HIT;
  const end = startup + active;
  if (t < startup) return ((from - 0.01) * t) / startup;
  if (t >= end) return to + ((1 - to) * (t - end)) / Math.max(1, total - end);
  if (n === 1) return 0.4 + (0.16 * (t - startup)) / active;
  let i = n - 1;
  while (i > 0 && t < windows[i].from) i--;
  const until = windows[i + 1]?.from ?? end;
  const k = (t - windows[i].from) / (until - windows[i].from);
  return from + ((to - from) * (i + Math.min(0.99, k))) / n;
}

/** Which stroke a drawing shows, and what moment of a blow with a single stroke it stands for. */
function strokeAt(t: number, n: number): [stroke: number, moment: number] {
  if (n === 1) return [0, t];
  const { from, to } = MANY;
  if (t < from) return [0, (t * HIT.from) / from];
  if (t >= to) return [n - 1, HIT.to + ((t - to) * (1 - HIT.to)) / (1 - to)];
  const k = ((t - from) / (to - from)) * n;
  const i = Math.min(n - 1, Math.floor(k));
  return [i, HIT.from + (k - i) * (HIT.to - HIT.from)];
}

/**
 * Swings of the weapon arm along the strokes of a move, over a body that moves by keys. The arm
 * trails the weapon while it winds up and leads it through the blow.
 */
function swing(t: number, a: Actor, body: Key[], strokes: readonly Trail[]): Pose {
  const base = { ...BASE, ...a.stance };
  const n = strokes.length;
  const [i, m] = strokeAt(t, n);
  // The body goes through its motion once, however many strokes there are.
  const whole = n > 1 && t >= MANY.from && t < MANY.to;
  const k = (t - MANY.from) / (MANY.to - MANY.from);
  const p = pose(body, whole ? HIT.from + k * (HIT.to - HIT.from) : m, base);
  const { from, to, kind } = strokes[i];
  // Many strokes throw the shoulders to and fro.
  if (whole) p.twist = i % 2 ? -0.9 : 0.9;
  if (kind === 'stab') return thrust(m, p, base, from);
  const way = Math.sign(to - from) || -1;
  const wind = from - way * 16;
  const over = to + way * 12;
  // Comes back from wherever the sweep ended by the shorter way.
  const home = over + ((((base.wp - over + 540) % 360) + 360) % 360) - 180;
  const start = wind + ((((base.wp - wind + 540) % 360) + 360) % 360) - 180;
  const q = (a0: number, a1: number): number => Math.max(0, Math.min(1, (m - a0) / (a1 - a0)));
  let w: number;
  if (m < HIT.ready) w = lerp(start, wind, gather(q(0, HIT.ready)));
  else if (m < HIT.from) w = lerp(wind, from, q(HIT.ready, HIT.from) ** 2);
  else if (m < HIT.to) w = lerp(from, to, snap(q(HIT.from, HIT.to)));
  else if (m < HIT.out) w = lerp(to, over, gather(q(HIT.to, HIT.out)));
  else w = lerp(over, home, soft(q(HIT.out, 1)));
  p.wp = w;
  // The upper arm covers less of the way than the blade, and never bends behind the back.
  const swept = m < HIT.out ? 1 : 1 - soft(q(HIT.out, 1));
  const turned = ((((w + 145) % 360) + 360) % 360) - 145;
  const dir = turned + 90;
  const reach = m < HIT.ready ? 0.3 + 0.2 * (1 - q(0, HIT.ready)) : m < HIT.to ? 1 : 0.85;
  const arm = 90 + (dir - 90) * 0.72;
  p.af = lerp(base.af, arm - 16 * (1 - reach), swept);
  p.ef = lerp(base.ef, 6 + 50 * (1 - reach), swept);
  return p;
}

/** A straight blow: the weapon is drawn back level, then driven out along its line. */
function thrust(t: number, p: Pose, base: Pose, aim: number): Pose {
  const arm = pose(
    [
      [0, { af: base.af, ef: base.ef, wp: base.wp, two: 0.4 }],
      [HIT.ready, { af: aim - 62, ef: 96, wp: aim + 4, two: 1 }, gather],
      [HIT.from, { af: aim - 40, ef: 90, wp: aim, two: 1 }],
      [0.46, { af: aim + 84, ef: 4, wp: aim, two: 0.4 }, snap],
      [HIT.out, { af: aim + 78, ef: 10, wp: aim, two: 0.4 }],
      [1, { af: base.af, ef: base.ef, wp: base.wp, two: 0.4 }],
    ],
    t,
    p,
  );
  return { ...p, af: arm.af, ef: arm.ef, wp: arm.wp, two: arm.two };
}

const arc = (from: number, to: number): Trail => ({ kind: 'arc', from, to, r: 30 });
const STAB: Trail = { kind: 'stab', from: 0, to: 0, r: 40 };

/** What the body does under a blow. The weapon arm goes its own way, along the sweep. */
const BODIES: Record<BodyId, Key[]> = {
  cut: [
    [0, {}],
    [HIT.ready, { ...coil, lean: -4, twist: -0.8, head: 4 }, gather],
    [HIT.to, { ...lunge, lean: 18, twist: 0.8, head: -8, flow: 0.5 }, snap],
    [HIT.out, { ...lunge, lean: 20, twist: 0.9, head: -10, flow: 0.25 }],
    [1, {}],
  ],
  back: [
    [0, { ...lunge, lean: 18, twist: 0.8 }],
    [HIT.ready, { ...lunge, kf: 66, lean: 24, twist: 1, crouch: 1 }, gather],
    [HIT.to, { lf: 40, kf: 24, lb: -34, kb: 6, lean: 2, twist: -0.7, flow: 0.5 }, snap],
    [HIT.out, { lf: 36, kf: 22, lb: -30, kb: 8, lean: -2, twist: -0.8, flow: 0.2 }],
    [1, {}],
  ],
  chop: [
    [0, { twist: -0.4 }],
    [HIT.ready, { ...coil, lean: -14, twist: -1, head: 8, crouch: 0.6, wing: 0.5 }, gather],
    [HIT.to, { lf: 64, kf: 70, lb: -50, kb: 4, shift: 4, lean: 30, twist: 1, flow: 0.8 }, snap],
    [HIT.out, { lf: 64, kf: 72, lb: -50, kb: 4, shift: 4, lean: 32, twist: 1, flow: 0.3 }],
    [1, {}],
  ],
  thrust: [
    [0, {}],
    [HIT.ready, { ...coil, lean: -8, twist: -1 }, gather],
    [0.46, { lf: 64, kf: 62, lb: -50, kb: 4, shift: 4, lean: 24, twist: 1, flow: 0.7 }, snap],
    [HIT.out, { lf: 62, kf: 62, lb: -48, kb: 6, shift: 4, lean: 22, twist: 0.9, flow: 0.3 }],
    [1, {}],
  ],
  rise: [
    [0, {}],
    [HIT.ready, { ...coil, lf: 50, kf: 80, kb: 60, lean: 22, twist: 0.6 }, gather],
    [HIT.to, { lf: 16, kf: 6, lb: -16, kb: 4, lean: -8, twist: -0.5, head: -22, flow: -0.3 }, snap],
    [HIT.out, { lf: 18, kf: 10, lb: -16, kb: 6, lean: -10, twist: -0.6, head: -20 }],
    [1, {}],
  ],
  crouch: [
    [0, { lf: 56, kf: 88, kb: 62, lean: 18 }],
    [HIT.ready, { lf: 56, kf: 92, lb: -14, kb: 76, lean: 20, twist: -0.8 }, gather],
    [HIT.to, { lf: 72, kf: 92, lb: -44, kb: 44, shift: 3, lean: 34, twist: 0.8, flow: 0.5 }, snap],
    [HIT.out, { lf: 70, kf: 92, lb: -42, kb: 46, shift: 3, lean: 32, twist: 0.7 }],
    [1, {}],
  ],
  tumble: [
    [0, { ...tuck, wing: 0.8, flow: 0.8 }],
    [HIT.ready, { ...tuck, lean: -14, twist: -0.9, wing: 1, flow: 0.6 }, gather],
    [HIT.to, { lf: 40, kf: 66, lb: -30, kb: 50, lean: 30, twist: 0.9, wing: 0.5, flow: 1 }, snap],
    [1, { ...tuck, lean: 10, wing: 0.7, flow: 1 }],
  ],
  reach: [
    [0, { ...tuck, wing: 0.4, flow: 0.6 }],
    [HIT.ready, { ...tuck, lean: 24, twist: 0.7, wing: 0.2, flow: 0.8 }, gather],
    [HIT.to, { lf: 10, kf: 30, lb: -24, kb: 20, lean: -10, twist: -0.6, wing: 1, flow: 0 }, snap],
    [1, { ...tuck, lean: 0, wing: 0.8, flow: 0.8 }],
  ],
  dive: [
    [0, { ...tuck, wing: 0.9, flow: 0.6 }],
    [HIT.ready, { ...tuck, lean: -10, twist: -0.6, wing: 1, flow: 0.2 }, gather],
    [HIT.to, { lf: 76, kf: 96, lb: 34, kb: 98, lean: 34, twist: 0.6, wing: 1, flow: 1.4 }, snap],
    [1, { ...tuck, lean: 18, wing: 0.8, flow: 1.2 }],
  ],
  wide: [
    [0, {}],
    [
      HIT.ready,
      {
        lf: 40,
        kf: 64,
        lb: -14,
        kb: 56,
        shift: -3.4,
        lean: -20,
        twist: -1,
        head: 12,
        wing: 0.7,
      },
      gather,
    ],
    [HIT.from, { lf: 56, kf: 40, lb: -30, kb: 30, shift: 0, lean: -6, twist: -0.6, flow: 0.4 }],
    [HIT.to, { lf: 72, kf: 82, lb: -58, kb: 2, shift: 5, lean: 38, twist: 1, flow: 1 }, snap],
    [0.84, { lf: 72, kf: 86, lb: -58, kb: 4, shift: 5, lean: 42, twist: 1, flow: 0.2 }],
    [1, {}],
  ],
  uppercut: [
    [0, {}],
    [HIT.ready, { lf: 62, kf: 100, lb: -14, kb: 82, lean: 32, twist: 0.9, head: -8 }, gather],
    [
      HIT.to,
      {
        lf: 14,
        kf: 4,
        lb: -14,
        kb: 2,
        dy: -3,
        lean: -14,
        twist: -0.8,
        head: -26,
        wing: 1,
        flow: -0.6,
      },
      snap,
    ],
    [HIT.out, { lf: 18, kf: 8, lb: -16, kb: 6, dy: -1.5, lean: -14, twist: -0.8, wing: 0.9 }],
    [1, {}],
  ],
  /** A shoulder first, and all the weight behind it. */
  ram: [
    [0, { lean: 14 }],
    [HIT.ready, { ...coil, lf: 44, kf: 74, kb: 66, lean: 24, twist: -0.4, head: -6 }, gather],
    [HIT.from, { lf: 66, kf: 50, lb: -46, kb: 6, shift: 4, lean: 36, twist: 1, flow: 0.8 }, snap],
    [HIT.to, { lf: 40, kf: 30, lb: -58, kb: 24, shift: 5, lean: 40, twist: 1, flow: 1.1 }],
    [HIT.out, { lf: 58, kf: 66, lb: -44, kb: 8, shift: 3, lean: 22, twist: 0.6, flow: 0.4 }],
    [1, {}],
  ],
  /** Off the ground with both legs, body stretched out behind the hands. */
  pounce: [
    [0, { lean: 10 }],
    [HIT.ready, { lf: 66, kf: 116, lb: 10, kb: 104, lean: 34, head: -18 }, gather],
    [HIT.from, { lf: -20, kf: 24, lb: -52, kb: 16, dy: -2, lean: 58, head: -34, flow: 1 }, snap],
    [HIT.to, { lf: 14, kf: 60, lb: -46, kb: 40, dy: -2, lean: 52, head: -30, wing: 1, flow: 1.2 }],
    [1, { ...tuck, lean: 14, wing: 0.7, flow: 0.8 }],
  ],
  /** Low over the ground, one leg far ahead. */
  slide: [
    [0, { lean: 10 }],
    [HIT.ready, { ...coil, lf: 60, kf: 98, kb: 74, lean: 26, twist: -0.7 }, gather],
    [
      HIT.from,
      { lf: 84, kf: 44, lb: -44, kb: 76, shift: 2, lean: 20, twist: 0.2, flow: 0.9 },
      snap,
    ],
    [HIT.to, { lf: 82, kf: 26, lb: -52, kb: 82, shift: 4, lean: 26, twist: 1, flow: 1.2 }],
    [HIT.out, { lf: 72, kf: 60, lb: -44, kb: 62, shift: 3, lean: 20, twist: 0.8, flow: 0.5 }],
    [1, {}],
  ],
  /** All the way around on one foot. */
  spin: [
    [0, {}],
    [HIT.ready, { ...coil, lean: -6, twist: -1, head: 10, flow: 0.2 }, gather],
    [HIT.from, { lf: 30, kf: 44, lb: -10, kb: 40, lean: 10, twist: 1, flow: 0.8 }],
    [0.47, { lf: -8, kf: 20, lb: 34, kb: 46, lean: -8, twist: -1, head: 16, flow: 1.2 }],
    [HIT.to, { lf: 46, kf: 46, lb: -34, kb: 14, shift: 2, lean: 14, twist: 1, flow: 1 }],
    [HIT.out, { lf: 50, kf: 52, lb: -38, kb: 10, shift: 2, lean: 16, twist: 0.8, flow: 0.4 }],
    [1, {}],
  ],
  /** Down on both knees, with everything driven into the ground. */
  plant: [
    [0, {}],
    [
      HIT.ready,
      { lf: 20, kf: 10, lb: -14, kb: 6, dy: -2, lean: -18, twist: -0.4, wing: 0.9 },
      gather,
    ],
    [HIT.from, { lf: 58, kf: 84, lb: -20, kb: 74, lean: 16, twist: 0.2, flow: -0.4 }, snap],
    [HIT.to, { lf: 74, kf: 112, lb: -6, kb: 106, lean: 30, twist: 0.4, head: 10, flow: -0.6 }],
    [HIT.out, { lf: 72, kf: 108, lb: -8, kb: 102, lean: 28, twist: 0.4, head: 6 }],
    [1, {}],
  ],
  /** High up with the weapon behind the head, and down again. */
  leap: [
    [0, { lf: 62, kf: 104, lb: -8, kb: 92, lean: 24 }],
    [HIT.ready, { ...tuck, dy: -3, lean: -26, twist: -1, head: 16, wing: 1, flow: 0.4 }, gather],
    [HIT.from, { ...tuck, dy: -3, lean: -8, twist: -0.4, wing: 1, flow: 0.8 }],
    [HIT.to, { lf: 74, kf: 90, lb: -40, kb: 50, lean: 46, twist: 1, wing: 0.5, flow: 1.4 }, snap],
    [HIT.out, { lf: 74, kf: 104, lb: -44, kb: 40, shift: 3, lean: 44, twist: 1, flow: 0.4 }],
    [1, {}],
  ],
  /** The boot does the work. */
  kick: [
    [0, {}],
    [HIT.ready, { lf: 78, kf: 112, lb: -6, kb: 22, lean: -10, twist: 0.4, head: 6 }, gather],
    [
      HIT.from,
      { lf: 90, kf: 40, lb: -14, kb: 14, shift: 2, lean: -20, twist: -0.4, flow: 0.5 },
      snap,
    ],
    [HIT.to, { lf: 92, kf: 2, lb: -20, kb: 10, shift: 3, lean: -26, twist: -0.6, flow: 0.7 }],
    [HIT.out, { lf: 74, kf: 50, lb: -16, kb: 14, shift: 1, lean: -12, twist: -0.2, flow: 0.3 }],
    [1, {}],
  ],
};

type Anim = (t: number, a: Actor) => Pose;

/** A blow as the weapon in hand strikes it, or in a usual way for those whose arms have no moves. */
const blow =
  (move: MoveId, body: BodyId, usual: Trail): Anim =>
  (t, a) => {
    const own = a.blow(move);
    return swing(t, a, BODIES[own?.body ?? body], own?.strokes ?? [usual]);
  };

/** `t` runs 0 to 1. In attacks, 0.38 is where the swing starts to hurt and 0.56 where it stops. */
export const ANIMS = {
  idle: (t, { stance }) => {
    const s = Math.sin(t * TAU);
    const late = Math.sin(t * TAU - 0.9);
    const b = { ...BASE, ...stance };
    return {
      ...b,
      crouch: b.crouch + 0.5 + s * 0.5,
      lean: b.lean + s * 1.2,
      head: b.head - late * 2,
      af: b.af + late * 2.5,
      ab: b.ab + late * 2,
      wp: b.wp + late * 2.5,
      wing: b.wing + late * 0.03,
      flow: b.flow + 0.04 * late,
      wave: t,
    };
  },
  run: (t, { stance }) => {
    const [lf, kf] = stride(t);
    const [lb, kb] = stride(t + 0.5);
    const s = Math.sin(t * TAU + 0.5);
    // Lowest just after each foot lands, off the ground just after it leaves.
    const bob = Math.cos((t * 2 - 0.12) * TAU);
    return {
      ...BASE,
      ...stance,
      crouch: 0,
      dy: -0.7 + bob * 0.9,
      lean: 19 + bob * 2,
      twist: -s * 0.7,
      head: -8 - bob * 2,
      lf,
      kf,
      lb,
      kb,
      af: 4 - s * 30,
      ef: 62 + s * 12,
      ab: 8 + s * 42,
      eb: 74,
      wp: (stance.wp ?? BASE.wp) * 0.5 + 6 - s * 7,
      wing: 0.18,
      flow: 0.66 + bob * 0.05,
      wave: t * 2,
      two: 0,
    };
  },
  jump: (t, { stance }) =>
    pose(
      [
        [0, { lean: 10, lf: 50, kf: 40, lb: -44, kb: 8, af: 80, ab: -50, wing: 0.7, flow: 0 }],
        [0.5, { lean: 8, lf: 64, kf: 84, lb: -26, kb: 34, af: 66, ab: -40, wing: 1, flow: -0.1 }],
        [1, { lean: 3, lf: 58, kf: 88, lb: 2, kb: 60, af: 60, ab: -30, wing: 0.8, flow: 0.2 }],
      ],
      t,
      { ...BASE, ...stance, two: 0, ef: 34, eb: 26 },
    ),
  fall: (t, { stance }) => ({
    ...BASE,
    ...stance,
    lean: -4,
    head: 10,
    lf: 34,
    kf: 46,
    lb: -18,
    kb: 38,
    af: 88,
    ef: 28,
    ab: -70,
    eb: 22,
    wing: 0.72 + 0.14 * Math.sin(t * TAU),
    flow: 1.5,
    wave: t,
    two: 0,
  }),
  glide: (t, { stance }) => ({
    ...BASE,
    ...stance,
    lean: 22,
    head: -14,
    lf: -6,
    kf: 34,
    lb: -30,
    kb: 22,
    af: 40,
    ef: 14,
    ab: -34,
    eb: 10,
    wing: 0.94 + 0.06 * Math.sin(t * TAU),
    flow: 0.9,
    wave: t,
    two: 0,
  }),
  dash: (t, { stance }) =>
    pose(
      [
        [0, { lean: 34, lf: 66, kf: 70, lb: -40, kb: 6, af: -10, ab: -30, flow: 0.8 }],
        [0.3, { lean: 58, lf: 70, kf: 78, lb: -68, kb: 6, af: -52, ab: -66, flow: 1 }, snap],
        [1, { lean: 44, lf: 58, kf: 60, lb: -58, kb: 20, af: -36, ab: -52, flow: 0.96 }],
      ],
      t,
      { ...BASE, ...stance, head: -26, ef: 14, eb: 12, wp: 196, crouch: 2.4, two: 0, wing: 0 },
    ),
  wall: (_t, { stance }) => ({
    ...BASE,
    ...stance,
    lean: -8,
    head: 16,
    lf: 58,
    kf: 88,
    lb: 24,
    kb: 58,
    af: 128,
    ef: 24,
    ab: -20,
    eb: 48,
    wp: 104,
    wing: 0.4,
    flow: 1.1,
    two: 0,
  }),
  hurt: (t, { stance }) => {
    const s = Math.sin(t * TAU);
    return {
      ...BASE,
      ...stance,
      lean: -30 + s * 3,
      twist: -0.6,
      head: -26 + s * 6,
      lf: 48 + s * 6,
      kf: 34,
      lb: 14 - s * 8,
      kb: 52,
      af: 96 + s * 10,
      ef: 34,
      ab: 72 - s * 10,
      eb: 30,
      wp: 122 + s * 8,
      wing: 0.62,
      flow: -0.7,
      wave: t,
      two: 0,
    };
  },
  ledge: (_t, { stance }) => ({
    ...BASE,
    ...stance,
    lean: -4,
    head: -14,
    lf: 22,
    kf: 46,
    lb: -6,
    kb: 26,
    af: 168,
    ef: 12,
    ab: 156,
    eb: 18,
    wp: -104,
    wing: 0.1,
    two: 0,
  }),
  crouch: (_t, { stance }) => ({
    ...BASE,
    ...stance,
    crouch: 1,
    lean: 24,
    head: -10,
    lf: 62,
    kf: 98,
    lb: -8,
    kb: 76,
    af: 40,
    ef: 60,
    wp: 66,
  }),
  cast: (t, { stance }) =>
    pose(
      [
        [0, {}],
        [HIT.ready, { ...coil, af: -30, ef: 70, ab: -10, eb: 96, lean: -8, twist: -0.6 }, gather],
        [0.46, { ...lunge, af: -34, ef: 24, ab: 92, eb: 2, lean: 18, twist: 0.6, flow: 0.7 }, snap],
        [0.72, { ...lunge, af: -30, ef: 28, ab: 88, eb: 8, lean: 15, twist: 0.5, flow: 0.4 }],
        [1, {}],
      ],
      t,
      { ...BASE, ...stance, two: 0 },
    ),
  shoot: (t, { stance }) =>
    pose(
      [
        [0, { two: 0 }],
        [0.12, { af: 78, ef: 8, wp: 4, two: 0.3, twist: -0.4 }],
        [HIT.ready, { af: 88, ef: 0, wp: 0, two: 1, lean: -4, twist: -0.9, shift: -1 }, gather],
        [HIT.from, { af: 88, ef: 0, wp: 0, two: 1, lean: -5, twist: -1, shift: -1.2 }],
        [0.42, { af: 90, ef: 0, wp: 3, two: 0, ab: -40, eb: 40, lean: 2, twist: -0.6, flow: 0.3 }],
        [0.72, { af: 84, ef: 4, wp: -4, two: 0, ab: -30, eb: 40, lean: 4, twist: -0.4 }],
        [1, { two: 0 }],
      ],
      t,
      { ...BASE, ...stance },
    ),
  raise: (t, { stance }) =>
    pose(
      [
        [0, {}],
        [HIT.ready, { ...coil, lean: 20, af: 24, ef: 60, ab: 30, eb: 80, head: 16 }, gather],
        [0.46, { af: 150, ef: 14, ab: 168, eb: 4, wp: 96, lean: -10, head: -22, wing: 1 }, snap],
        [0.76, { af: 146, ef: 18, ab: 164, eb: 8, wp: 94, lean: -8, head: -18, wing: 0.9 }],
        [1, {}],
      ],
      t,
      { ...BASE, ...stance, two: 0 },
    ),
  win: (t, { stance }) => ({
    ...BASE,
    ...stance,
    lean: -3,
    head: -6 + 2 * Math.sin(t * TAU),
    lf: 12,
    kf: 8,
    lb: -10,
    kb: 6,
    af: 152,
    ef: 16,
    ab: -14,
    eb: 34,
    wp: 82 + 2 * Math.sin(t * TAU),
    wing: 0.55 + 0.08 * Math.sin(t * TAU),
    flow: 0.3,
    wave: t,
    two: 0,
  }),

  /** Blows. What the body does, and where the weapon goes, comes from the weapon's own moves. */
  light1: blow('light1', 'cut', arc(80, -40)),
  light2: blow('light2', 'back', arc(-55, 65)),
  light3: blow('light3', 'chop', arc(120, -60)),
  side: blow('side', 'thrust', STAB),
  up: blow('up', 'rise', arc(0, 150)),
  low: blow('low', 'crouch', arc(-80, 0)),
  air: blow('air', 'tumble', arc(110, -60)),
  airSide: blow('airSide', 'cut', arc(110, -60)),
  airUp: blow('airUp', 'reach', arc(0, 150)),
  spike: blow('spike', 'dive', arc(-20, -160)),
  heavy: blow('heavy', 'wide', arc(130, -60)),
  heavyUp: blow('heavyUp', 'uppercut', arc(-40, 140)),
  heavyLow: blow('heavyLow', 'plant', arc(-80, 0)),
  finish: blow('finish', 'leap', arc(130, -60)),
  /** The thrust of those foes who carry a spear. */
  stab: (t, a) => swing(t, a, BODIES.thrust, [STAB]),
  slam: (t, { stance }) =>
    pose(
      [
        [0, { ...tuck, af: 150, ef: 20, wp: 90, wing: 1, flow: 0.4 }],
        [HIT.ready, { ...tuck, af: 170, ef: 14, wp: 104, lean: -10, wing: 1, flow: 0 }, gather],
        [
          0.5,
          { lf: 44, kf: 104, lb: -6, kb: 104, af: 30, ef: 0, wp: -90, lean: 16, flow: 1.6 },
          snap,
        ],
        [1, { lf: 44, kf: 104, lb: -6, kb: 104, af: 30, ef: 0, wp: -90, lean: 16, flow: 1.7 }],
      ],
      t,
      { ...BASE, ...stance, two: 1, wing: 1 },
    ),
} satisfies Record<string, Anim>;

export type AnimId = keyof typeof ANIMS;

/** Drawings per animation. Looping ones wrap around. */
export const ANIM_FRAMES: Record<AnimId, number> = {
  idle: 10,
  run: 12,
  jump: 4,
  fall: 6,
  glide: 6,
  dash: 4,
  wall: 1,
  hurt: 4,
  ledge: 1,
  crouch: 1,
  cast: 12,
  shoot: 12,
  raise: 12,
  win: 8,
  light1: 13,
  light2: 13,
  light3: 14,
  side: 14,
  stab: 13,
  up: 13,
  low: 13,
  air: 13,
  airSide: 12,
  airUp: 12,
  spike: 12,
  heavy: 16,
  heavyUp: 15,
  heavyLow: 16,
  slam: 7,
  finish: 20,
};

/** Animations that go round and round. */
export const LOOPING = new Set<AnimId>(['idle', 'run', 'fall', 'glide', 'win', 'hurt']);

/** Animations whose feet should stay planted. */
export const PLANTED = new Set<AnimId>([
  'idle',
  'crouch',
  'cast',
  'shoot',
  'raise',
  'win',
  'light1',
  'light2',
  'light3',
  'stab',
  'up',
  'low',
  'heavy',
  'heavyUp',
  'run',
]);
