import { Slab } from './carve';
import { DENSITY } from './pixels';
import type { Pose } from './poses';

export type Pt = readonly [number, number];

/** Where the joints of a body are, in units from the feet. Up is negative. */
export interface Joints {
  hip: Pt;
  chest: Pt;
  neck: Pt;
  shoulder: readonly [Pt, Pt];
  elbow: readonly [Pt, Pt];
  hand: readonly [Pt, Pt];
  hipOf: readonly [Pt, Pt];
  knee: readonly [Pt, Pt];
  foot: readonly [Pt, Pt];
  /** Angles of the far arm, which may have been led to the weapon. */
  far: readonly [number, number];
  /** Angle of the weapon, which the ground may have stopped. */
  wp: number;
}

/**
 * What a two-legged character is made of. Every part is drawn in the frame of its own bone: the
 * joint at (0, 0), the bone running down, the front to the right. Near parts come first in pairs.
 */
export interface Kit {
  leg: readonly [number, number];
  arm: readonly [number, number];
  torso: number;
  /** How far apart the two shoulders and the two hips look, seen from three quarters. */
  broad: number;
  hips: number;
  /** Size of the picture, and where the feet go. */
  frame: readonly [number, number, number, number];
  ink: number;
  /** Colour and strength of the light from behind. */
  back: readonly [number, number];
  behind?(s: Slab, j: Joints, p: Pose): void;
  thigh(s: Slab, far: boolean): void;
  shin(s: Slab, far: boolean): void;
  foot(s: Slab, far: boolean): void;
  upperArm(s: Slab, far: boolean): void;
  foreArm(s: Slab, far: boolean): void;
  hand(s: Slab, far: boolean): void;
  /** Its frame is upside down no more than the others: the chest at (0, 0), the hip below. */
  chest(s: Slab, p: Pose): void;
  /** Skirts, belts and robes, in the frame of the whole figure. */
  waist?(s: Slab, j: Joints, p: Pose): void;
  /** The neck at (0, 0), the face to the right. */
  head(s: Slab, p: Pose): void;
  shoulder?(s: Slab, far: boolean): void;
  /** Its grip at (0, 0), its tip to the right. */
  weapon?(s: Slab, far: boolean): void;
  /** Whether both hands hold one. */
  pair?: boolean;
  /** Where the far hand holds it, along the weapon. */
  grip?: number;
  /** Length and half width of a weapon so big that the ground stops it. */
  reach?: readonly [number, number];
  front?(s: Slab, j: Joints, p: Pose): void;
}

const RAD = Math.PI / 180;
/** From a point, along a direction: 0 is down, 90 is forward. */
export const along = (from: Pt, len: number, deg: number): Pt => [
  from[0] + Math.sin(deg * RAD) * len,
  from[1] + Math.cos(deg * RAD) * len,
];

/** Angles that bring a two-boned arm from a shoulder to a point, its elbow hanging low. */
function reachFor(from: Pt, to: Pt, au: number, al: number): [number, number] {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const d = Math.max(Math.abs(au - al) + 0.2, Math.min(au + al - 0.05, Math.hypot(dx, dy)));
  const dir = Math.atan2(dx, dy) / RAD;
  const a = Math.acos((au * au + d * d - al * al) / (2 * au * d)) / RAD;
  const b = Math.acos((au * au + al * al - d * d) / (2 * au * al)) / RAD;
  return [dir - a, 180 - b];
}

/** Works out where the joints go. Planted figures rest on their lower foot. */
export function joints(k: Kit, p: Pose, planted: boolean): Joints {
  const [lu, ll] = k.leg;
  const [au, al] = k.arm;
  let hip: Pt = [p.shift, -(lu + ll) - 1.4 + p.dy + p.crouch];
  const legs = (h: Pt): { hipOf: [Pt, Pt]; knee: [Pt, Pt]; foot: [Pt, Pt] } => {
    const turn = 1 - p.twist * 0.6;
    const hipOf: [Pt, Pt] = [
      [h[0] - k.hips * turn, h[1]],
      [h[0] + k.hips * turn, h[1] - 0.2],
    ];
    const knee: [Pt, Pt] = [along(hipOf[0], lu, p.lf), along(hipOf[1], lu, p.lb)];
    const foot: [Pt, Pt] = [along(knee[0], ll, p.lf - p.kf), along(knee[1], ll, p.lb - p.kb)];
    return { hipOf, knee, foot };
  };
  if (planted) {
    const { foot } = legs(hip);
    hip = [hip[0], hip[1] - Math.max(foot[0][1], foot[1][1]) - 1.4 + p.dy];
  }
  const lower = legs(hip);
  const chest: Pt = [
    hip[0] + Math.sin(p.lean * RAD) * k.torso,
    hip[1] - Math.cos(p.lean * RAD) * k.torso,
  ];
  // Turning the body swings one shoulder forward and the other back.
  const across = k.broad * (1 - p.twist * 1.5);
  const cos = Math.cos(p.lean * RAD);
  const sin = Math.sin(p.lean * RAD);
  const shoulder: [Pt, Pt] = [
    [chest[0] - across * cos, chest[1] - across * sin],
    [chest[0] + across * cos, chest[1] + across * sin - 0.3],
  ];
  const elbow: [Pt, Pt] = [along(shoulder[0], au, p.af), along(shoulder[1], au, p.ab)];
  const hand: [Pt, Pt] = [along(elbow[0], al, p.af + p.ef), along(elbow[1], al, p.ab + p.eb)];
  let wp = p.wp;
  if (planted && k.reach) {
    const [len, half] = k.reach;
    const most = Math.asin(Math.max(-1, Math.min(1, (-hand[0][1] - half) / len))) / RAD;
    const down = (((-wp % 360) + 540) % 360) - 180;
    if (down > most && down < 180 - most) wp = down <= 90 ? -most : most - 180;
  }
  let far: readonly [number, number] = [p.ab, p.eb];
  if (k.grip !== undefined && p.two > 0.05) {
    // The far hand goes where the weapon is.
    const at = along(hand[0], k.grip * p.two, wp + 90);
    const held = reachFor(shoulder[1], at, au, al);
    const q = Math.min(1, p.two * 2.5);
    far = [p.ab + (held[0] - p.ab) * q, p.eb + (held[1] - p.eb) * q];
    elbow[1] = along(shoulder[1], au, far[0]);
    hand[1] = along(elbow[1], al, far[0] + far[1]);
  }
  const neck: Pt = [chest[0] + sin * 1.6 + 0.5, chest[1] - cos * 1.6];
  return { hip, chest, neck, shoulder, elbow, hand, far, wp, ...lower };
}

/** Draws one pose of a figure. `size` makes it larger or smaller, in pixels of the usual size. */
export function drawFigure(k: Kit, p: Pose, planted: boolean, size = 1): Slab {
  const s = new Slab(...k.frame, DENSITY * size);
  const j = joints(k, p, planted);
  const on = (at: Pt, deg: number, draw: () => void): void => s.at(at[0], at[1], deg, draw);
  const leg = (i: 0 | 1): void => {
    const [up, bend] = i ? [p.lb, p.kb] : [p.lf, p.kf];
    const far = i === 1;
    on(j.knee[i], bend - up, () => k.shin(s, far));
    // A foot on the ground lies flat. In the air it follows the shin.
    const low = planted && j.foot[i][1] > -3.4 * Math.max(1, (k.leg[0] + k.leg[1]) / 14);
    const pitch = low ? 0 : Math.max(-20, Math.min(70, (bend - up) * 0.7 + 12));
    on(j.foot[i], pitch, () => k.foot(s, far));
    on(j.hipOf[i], -up, () => k.thigh(s, far));
  };
  const arm = (i: 0 | 1): void => {
    const [up, bend] = i ? j.far : [p.af, p.ef];
    const far = i === 1;
    on(j.shoulder[i], -up, () => k.upperArm(s, far));
    on(j.elbow[i], -(up + bend), () => k.foreArm(s, far));
    if (k.weapon && (i === 0 || k.pair))
      on(j.hand[i], -(i ? j.wp - 14 : j.wp), () => k.weapon!(s, far));
    on(j.hand[i], -(up + bend), () => k.hand(s, far));
    if (k.shoulder) on(j.shoulder[i], p.lean * 0.7 - up * 0.22, () => k.shoulder!(s, far));
  };
  k.behind?.(s, j, p);
  s.shaded(-1, () => {
    arm(1);
    leg(1);
  });
  leg(0);
  on(j.chest, p.lean, () => k.chest(s, p));
  k.waist?.(s, j, p);
  on(j.neck, p.lean * 0.55 + p.head, () => k.head(s, p));
  arm(0);
  k.front?.(s, j, p);
  s.rim(...k.back);
  s.ink(k.ink);
  return s;
}
