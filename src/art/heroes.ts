import type { Slab, Tones } from './carve';
import { drape, edges, folds } from './cloth';
import type { Joints, Kit } from './figure';
import type { Actor, Pose, Stance } from './poses';
import { T } from './tones';
import { HOLD, drawArm } from './arms';
import type { Faction } from '../content/factions';
import { MOVES, type Weapon, type WeaponClass } from '../content/weapons';

/** The colours of one outfit. */
interface Dress {
  plate: Tones;
  trim: Tones;
  cloth: Tones;
  under: Tones;
  eye: number;
  ink: number;
  back: readonly [number, number];
}

const HELL: readonly Dress[] = [
  {
    plate: T.iron,
    trim: T.brass,
    cloth: T.blood,
    under: T.leather,
    eye: 0xff9030,
    ink: 0x08060a,
    back: [0xe87838, 0.55],
  },
  // Dragged up from the river: green bronze and grave linen.
  {
    plate: T.verdigris,
    trim: T.rust,
    cloth: T.ash,
    under: T.leather,
    eye: 0x7cf0d8,
    ink: 0x070b0c,
    back: [0xe87838, 0.5],
  },
];
const HEAVEN: readonly Dress[] = [
  {
    plate: T.silver,
    trim: T.gilt,
    cloth: T.azure,
    under: T.linen,
    eye: 0xffe890,
    ink: 0x12121c,
    back: [0xffe6a8, 0.6],
  },
  // Gilded once, and robbed of half of it. Crimson for the martyrs.
  {
    plate: T.brass,
    trim: T.silver,
    cloth: T.blood,
    under: T.linen,
    eye: 0xb0f4ff,
    ink: 0x140e0c,
    back: [0xffe6a8, 0.55],
  },
];

/** How each weapon is carried: what a player sees most of the time. */
const STANCES: Record<WeaponClass, Stance> = {
  hellfang: { af: -4, ef: 52, wp: -24, lean: 9 },
  scythe: { af: 26, ef: 62, wp: 62, lean: 8 },
  maul: { af: 30, ef: 96, wp: 128, lean: 5, two: 0 },
  claws: { af: 18, ef: 68, ab: 40, eb: 70, wp: 12, lean: 16, lf: 34, kf: 44, kb: 26 },
  blade: { af: 12, ef: 54, wp: 34, lean: 5 },
  lance: { af: 6, ef: 66, wp: 26, lean: 6 },
  censer: { af: 24, ef: 40, wp: -58, two: 0, lean: 3 },
  bow: { af: 34, ef: 30, wp: -12, two: 0, lean: 4 },
};

const LEG = [6.7, 6.7] as const;
const ARM = [5.2, 5] as const;

/** Plate legs, shared by both sides but for the shape of the knee. */
function greaves(d: Dress, spiked: boolean): Pick<Kit, 'thigh' | 'shin' | 'foot'> {
  return {
    thigh(s) {
      s.carve('-1.9,-1 1.9,-1 2.2,2.6 1.4,6.6 -1.3,6.6 -2.2,2.8', d.under, { rim: 0.7, top: 3 });
      s.carve('-1.4,.6 2.2,.2 2.5,3 1.7,5.4 -1.2,5.2 -1.8,3', d.plate, { rim: 0.8 });
      s.score('-1.6,3.2 2.3,3', d.plate[1]);
    },
    shin(s) {
      s.carve('-1.5,.4 1.7,.2 2,2.6 1.2,6.8 -1.1,6.8 -1.9,3', d.plate, { rim: 0.8 });
      s.score('.9,1.4 1.1,3 .6,6.4', d.plate[4]);
      s.score('-1.6,5 1.4,5', d.trim[2]);
      if (spiked) s.carve('-1.6,-1.3 1.2,-1.9 3.8,-1.7 2.4,.9 -1.3,1.2', d.plate, { as: 'ridge' });
      else {
        s.carve('-1.6,-1.2 .8,-2 2.6,-.4 1.4,1.4 -1.3,1.2', d.plate, { as: 'ridge', top: 5 });
        s.dots('.8,-.4', d.trim[4]);
      }
    },
    foot(s) {
      s.carve('-1.8,-.8 .8,-1 2.4,-.2 4.6,.9 4.4,1.4 -1.9,1.4', d.plate, { rim: 0.7 });
      s.score('1.2,-.6 .9,1', d.plate[1]);
      s.score('2.6,0 2.4,1', d.plate[1]);
    },
  };
}

/** The mail and plates between belt and knee, which follow the legs. */
function fauld(s: Slab, j: Joints, d: Dress, long: number): void {
  const [hx, hy] = j.hip;
  const back = Math.min(j.knee[0][0], j.knee[1][0], hx - 1.6) - 0.9;
  const front = Math.max(j.knee[0][0], j.knee[1][0], hx + 1.4) + 0.8;
  const y = hy + long;
  drape(
    s,
    {
      left: [
        [hx - 2.7, hy - 1.6],
        [hx - 3.2 + (back - hx + 3) * 0.3, hy + long * 0.4],
        [back * 0.75 + (hx - 2.8) * 0.25, y],
      ],
      right: [
        [hx + 2.7, hy - 1.6],
        [hx + 3.2 + (front - hx - 3) * 0.3, hy + long * 0.4],
        [front * 0.75 + (hx + 2.8) * 0.25, y],
      ],
    },
    d.under,
    folds(
      [0, 0.2, 1, 0.92],
      [0.2, 0.42, 2, 1],
      [0.42, 0.62, 3, 0.94],
      [0.62, 0.82, 2, 1.0],
      [0.82, 1, 3, 0.9],
    ),
  );
}

/** A length of cloth that hangs from the belt in front. */
function tabard(s: Slab, j: Joints, p: Pose, c: Tones, hem: number, x: number): void {
  const [hx, hy] = j.hip;
  const push = Math.max(0, Math.max(p.lf, p.lb) - 20) * 0.3;
  const e = edges({
    x: hx + x,
    y: hy - 1,
    len: 9.4,
    angle: p.flow * 46 - push,
    curl: p.flow * 34 - push * 0.4,
    wave: 9 + p.flow * 12,
    phase: p.wave,
    wide: [3.2, 4],
  });
  drape(
    s,
    e,
    c,
    folds([0, 0.3, 2, 0.86], [0.3, 0.55, 3, 1], [0.55, 0.72, 1, 0.9], [0.72, 1, 3, 0.96]),
  );
  for (const v of [5, 6]) {
    const [a, b] = [e.left[v], e.right[v]];
    if (v === 5) s.score([...a, ...b], hem);
  }
}

function hellKnight(d: Dress): Omit<Kit, 'weapon' | 'grip' | 'pair'> {
  return {
    leg: LEG,
    arm: ARM,
    torso: 8.4,
    broad: 1.5,
    hips: 0.9,
    frame: [120, 104, 58, 70],
    ink: d.ink,
    back: d.back,
    ...greaves(d, true),
    behind(s, j, p) {
      // A cape torn to strips, held by one shoulder.
      const [x, y] = j.chest;
      const e = edges({
        x: x - 2.2,
        y: y - 1.2,
        len: 21,
        angle: 13 + p.flow * 58 + p.lean * 0.25,
        curl: -4 + p.flow * 22 - p.lean * 0.2,
        wave: 7 + Math.abs(p.flow) * 14,
        phase: p.wave,
        wide: [4.6, 11],
      });
      drape(
        s,
        e,
        d.cloth,
        folds(
          [0, 0.13, 2, 0.8],
          [0.1, 0.24, 3, 0.98],
          [0.24, 0.35, 1, 0.86],
          [0.35, 0.52, 2, 1],
          [0.52, 0.6, 1, 0.74],
          [0.6, 0.78, 3, 0.94],
          [0.78, 0.88, 1, 0.82],
          [0.88, 1, 2, 0.9],
        ),
      );
    },
    upperArm(s) {
      s.carve('-1.5,-.8 1.5,-.8 1.5,5.4 -1.4,5.4', d.under, { rim: 0.7, top: 3 });
      s.carve('-1.5,2 1.6,1.8 1.6,4.4 -1.5,4.6', d.plate, { rim: 0.7 });
    },
    foreArm(s) {
      s.carve('-1.4,-.6 1.4,-.8 1.9,1.6 1.1,4.8 -1,4.8 -1.7,1.8', d.plate, { rim: 0.8 });
      s.carve('-1.5,-1.2 1.2,-1.5 2,0 1,1.2 -1.3,1.1', d.plate, { as: 'ridge' });
      s.score('-1.3,3.6 1.4,3.6', d.trim[2]);
    },
    hand(s) {
      s.carve('-1.3,-.9 1.2,-1 1.7,.5 .9,1.7 -.9,1.7 -1.5,.5', d.plate, { rim: 0.6 });
      s.score('-.6,1 1.2,.9', d.plate[1]);
    },
    chest(s) {
      s.carve('-2.6,4.6 2.6,4.6 2.9,8 -2.8,8', d.under, { rim: 0.6, top: 3 });
      s.carve(
        '-3.3,-1.8 ~-.8,-2.8 1.8,-2 ~4.4,-.6 4.3,2.2 ~3.8,4.6 2.4,5.8 -2.3,5.8 ~-3.8,4 -4,1',
        d.plate,
        { rim: 1.5, fall: [-0.4, 0.8, 0.22] },
      );
      // The crest of the breastplate, and a blow that once went through it.
      s.score('2,-1.8 3.1,1.4 2.2,5.4', d.plate[4]);
      s.score('1.4,-1.6 2.4,1.6 1.6,5.4', d.plate[1]);
      s.score('-1.2,.6 .4,2 -.2,3.4', d.plate[0]);
      s.score('-.8,.6 .8,2', d.plate[4]);
      s.carve('-2.6,6.2 2.8,6.2 3,7.8 -2.9,7.8', d.trim, { rim: 0.5, lift: -1 });
      s.carve('.4,5.8 2.6,5.8 2.8,8 .5,8', d.trim, { as: 'ridge' });
      s.carve('-2.2,-3.2 1.8,-3.4 2.6,-1.6 -2.4,-1.2', d.plate, { rim: 0.6, lift: -1 });
    },
    waist(s, j, p) {
      fauld(s, j, d, 6);
      tabard(s, j, p, d.cloth, d.cloth[1], 1);
    },
    head(s) {
      // The far horn is broken off, the near one sweeps back.
      s.carve('.8,-6 1,-8.2 1.8,-7.6 2.4,-8.8 3,-5.8', T.horn, { as: 'ridge', lift: -1 });
      s.carve(
        '-2.7,-3.4 ~-2.8,-6.8 .4,-6.9 ~2.8,-6.8 3.3,-4.4 4.3,-2.2 3.2,.2 1,.9 -1.8,.5 -2.8,-1',
        d.plate,
        { rim: 1.2 },
      );
      s.score('3.2,-4 .4,-3.6 -1.4,-3.8', d.plate[4]);
      s.line('.6,-3.1 3.6,-3', 0x050305);
      s.line('.6,-2.6 3.8,-2.5', 0x050305);
      s.dots('1.6,-3 2.2,-3 2.8,-3', d.eye);
      s.dots('2.2,-3.1', 0xfff0c0);
      s.dots('2,-1.2 3,-1.2 2.5,-.4', d.plate[0]);
      s.score('-.4,.4 .2,-3.4', d.plate[1]);
      s.dots('-1.2,-1.6 -1.6,-3', d.trim[4]);
      s.carve(
        '.6,-6.4 ~-1.6,-8.6 -4.6,-8.2 ~-7.4,-8.6 -8,-12.4 ~-9.4,-7.6 -6,-5.8 ~-3.4,-4.4 -.8,-4.6',
        T.horn,
        { as: 'ridge' },
      );
      s.score('-2.4,-7.8 -2,-5.2', T.horn[1]);
      s.score('-4.2,-7.8 -4,-5.6', T.horn[1]);
      s.score('-6,-7.8 -6.4,-6.4', T.horn[1]);
    },
    shoulder(s, far) {
      if (far) {
        s.carve('-2.4,.8 ~-2.4,-1.8 0,-2 ~2.4,-1.8 2.4,.8', d.plate, { rim: 0.8 });
        return;
      }
      s.carve('-2.6,1 2.8,.8 2.4,3.4 -2.2,3.6', d.plate, { rim: 0.6, lift: -1 });
      s.carve('-3.2,-.4 3.2,-.6 3,2 -2.8,2.2', d.plate, { rim: 0.6 });
      s.carve('-3.8,.6 ~-3.8,-2.9 -.2,-3.2 ~3.4,-3 3.8,.4 ~.4,1.6 -3.8,.6', d.plate, { rim: 1.3 });
      s.score('-3.4,.3 0,.9 3.4,.1', d.trim[3]);
      s.dots('-2.4,0 2.4,-.2', d.trim[5]);
      s.carve('-2.6,-2 -4,-5 -.6,-3', d.plate, { as: 'ridge' });
      s.carve('-.2,-2.8 -.4,-4.6 1.6,-2.8', d.plate, { as: 'ridge' });
    },
  };
}

/** One wing, feather by feather. `open` runs 0 to 1: folded along the back, then spread. */
export function wing(
  s: Slab,
  x: number,
  y: number,
  open: number,
  size: number,
  t: Tones,
  gaps: readonly number[] = [],
): void {
  const RAD = Math.PI / 180;
  const o = Math.max(0, Math.min(1, open));
  // The arm of the wing: up and back, then the hand of it.
  const a1 = (-152 + o * 14) * RAD;
  const a2 = (-28 - o * 92) * RAD;
  const l1 = size * (0.24 + o * 0.12);
  const l2 = size * (0.22 + o * 0.3);
  const elbow = [x + Math.sin(a1) * l1, y + Math.cos(a1) * l1] as const;
  const tip = [elbow[0] + Math.sin(a2) * l2, elbow[1] + Math.cos(a2) * l2] as const;
  const at = (k: number): readonly [number, number] =>
    k < 0.4
      ? [x + ((elbow[0] - x) * k) / 0.4, y + ((elbow[1] - y) * k) / 0.4]
      : [
          elbow[0] + ((tip[0] - elbow[0]) * (k - 0.4)) / 0.6,
          elbow[1] + ((tip[1] - elbow[1]) * (k - 0.4)) / 0.6,
        ];
  const row = (n: number, long: number, wide: number, lift: number, spread: number): void => {
    for (let i = n - 1; i >= 0; i--) {
      if (lift < 1 && gaps.includes(i)) continue;
      const k = i / (n - 1);
      const [rx, ry] = at(k);
      const turn = 4 + k * (10 + o * spread);
      const len = size * long * (0.62 + 0.5 * Math.sin((0.25 + k * 0.6) * Math.PI));
      s.at(rx, ry, turn, () =>
        s.carve(
          [
            -wide * 0.5,
            -0.6,
            wide * 0.5,
            -0.6,
            wide * 0.62,
            len * 0.55,
            wide * 0.3,
            len * 0.9,
            -wide * 0.25,
            len,
            -wide * 0.6,
            len * 0.82,
            -wide * 0.62,
            len * 0.4,
          ],
          t,
          { as: 'ridge', lift: lift + (i % 2 ? 0 : -0.4), fall: [0, 1, 0.7 / len], top: 4 },
        ),
      );
    }
  };
  // Folded feathers lie on one another, so that fewer of them show.
  const w = size * 0.115;
  row(o < 0.45 ? 5 : 8, 0.92, w * 1.2, 0, 66);
  row(o < 0.45 ? 4 : 6, 0.5, w * 1.2, 0.5, 52);
  row(o < 0.45 ? 3 : 5, 0.24, w * 1.2, 1, 40);
  s.carve(
    [
      x + 0.6,
      y + 0.6,
      x - 0.8,
      y - 0.6,
      elbow[0] - 0.4,
      elbow[1] - 1,
      tip[0],
      tip[1],
      elbow[0] + 0.6,
      elbow[1] + 1,
    ],
    t,
    { rim: 0.8, lift: 1 },
  );
}

/** A saint's nimbus, thin as wire. Time has broken a piece out of it. */
function nimbus(s: Slab, x: number, y: number, r: number): void {
  for (let a = 0; a < 360; a += 3) {
    if (a > 214 && a < 252) continue;
    const q = (a * Math.PI) / 180;
    s.dots([x + Math.cos(q) * r, y + Math.sin(q) * r], a > 252 && a < 330 ? 0xfff0b8 : 0xc99c48);
  }
  for (const a of [262, 284, 306, 328, 350]) {
    const q = (a * Math.PI) / 180;
    const [c, n] = [Math.cos(q), Math.sin(q)];
    s.line([x + c * r, y + n * r, x + c * (r + 1.4), y + n * (r + 1.4)], 0xe4be68);
  }
}

function heavenKnight(d: Dress): Omit<Kit, 'weapon' | 'grip' | 'pair'> {
  return {
    leg: LEG,
    arm: ARM,
    torso: 8.4,
    broad: 1.4,
    hips: 0.9,
    frame: [120, 104, 58, 70],
    ink: d.ink,
    back: d.back,
    ...greaves(d, false),
    behind(s, j, p) {
      const [x, y] = j.chest;
      nimbus(s, j.neck[0] - 0.4, j.neck[1] - 4.4, 7.2);
      s.shaded(-1, () => wing(s, x + 0.4, y + 0.4, p.wing * 0.96, 17, T.feather, [2]));
      wing(s, x - 2, y + 0.8, p.wing, 18.5, T.feather, [5]);
    },
    upperArm(s) {
      s.carve('-1.5,-.8 1.5,-.8 1.5,5.4 -1.4,5.4', d.under, { rim: 0.7, top: 3, lift: -1 });
      s.carve('-1.5,1.8 1.6,1.6 1.7,4.6 -1.5,4.6', d.plate, { rim: 0.7 });
    },
    foreArm(s) {
      s.carve('-1.3,-.6 1.4,-.8 1.7,1.6 1.1,4.8 -1,4.8 -1.6,1.8', d.plate, { rim: 0.8 });
      s.carve('-1.3,-1.2 1,-1.6 2.4,-.4 1.2,1.2 -1.2,1.1', d.plate, { as: 'ridge', top: 5 });
      s.carve('-1.7,3 1.8,2.8 1.5,4.2 -1.4,4.4', d.trim, { rim: 0.5 });
    },
    hand(s) {
      s.carve('-1.2,-.9 1.2,-1 1.6,.5 .9,1.6 -.9,1.6 -1.4,.5', d.plate, { rim: 0.6 });
      s.score('-.5,1 1.2,.9', d.plate[1]);
    },
    chest(s) {
      s.carve('-2.4,4.6 2.4,4.6 2.7,8 -2.6,8', d.under, { rim: 0.6, top: 3 });
      s.carve(
        '-3,-1.8 ~-.6,-2.8 1.8,-2 ~4,-.6 3.9,2 ~3.4,4.4 2,5.6 -2,5.6 ~-3.4,4 -3.6,1',
        d.plate,
        { rim: 1.5, top: 5 },
      );
      s.score('2,-1.6 2.9,1.4 1.8,5.2', d.plate[5]);
      s.score('1.5,-1.6 2.3,1.6 1.3,5.2', d.plate[2]);
      // Gilded rays, half of them picked out with a knife.
      for (const q of ['1.6,2.4 -.8,.2', '1.4,2.8 -1.8,2.4', '1.5,3.2 -.8,4.6'])
        s.score(q, d.trim[3]);
      s.score('-3,-.8 -.4,-1.4 2,-.8', d.trim[4]);
      s.carve('-2.4,6 2.6,6 2.8,7.6 -2.7,7.6', T.leather, { rim: 0.5 });
      s.carve('.6,5.6 2.4,5.6 2.4,7.9 .6,7.9', d.trim, { as: 'ridge', top: 5 });
      s.carve('-2,-3.2 1.8,-3.4 2.4,-1.6 -2.2,-1.2', d.plate, { rim: 0.6, lift: -1 });
    },
    waist(s, j, p) {
      fauld(s, j, d, 5.6);
      tabard(s, j, p, d.cloth, d.trim[3], 0.9);
      s.carve(
        [
          j.hip[0] - 3,
          j.hip[1] - 1.4,
          j.hip[0] - 0.4,
          j.hip[1] - 1.6,
          j.hip[0] - 0.8,
          j.hip[1] + 2.4,
          j.hip[0] - 2.2,
          j.hip[1] + 3.4,
          j.hip[0] - 3.4,
          j.hip[1] + 1.8,
        ],
        d.plate,
        { rim: 0.7 },
      );
    },
    head(s) {
      // A sallet with a long tail, closed to the chin. One wing is left on it.
      s.carve(
        '-5,-.4 -3,-2 ~-3.2,-7 .2,-7.2 ~3,-7.2 3.3,-4 3.9,-2 3,.8 1.5,1.5 .2,.4 -1.4,-.2 -3.2,.3',
        d.plate,
        { rim: 1.4, top: 5 },
      );
      s.carve('.7,-2.6 3.8,-2.4 3,.8 1.5,1.5 .4,.4', d.plate, { rim: 0.8, lift: -1 });
      s.line('.6,-3.6 3.4,-3.6', d.ink);
      s.line('.8,-3.1 3.6,-3.1', d.ink);
      s.dots('2,-3.6 2.5,-3.6 3,-3.6', d.eye);
      s.dots('2,-1.2 2.6,-.2 1.6,-.1', d.ink);
      s.score('-3,-1.2 -.8,-1.6 .2,.2', d.plate[1]);
      s.carve('-1.4,-5.4 -4.4,-5.2 -8.4,-7.4 -5.6,-7 -3.6,-7.2 -1,-6.8', T.feather, {
        as: 'ridge',
      });
      s.carve('-1.2,-6 -3.6,-7.2 -7.4,-10.8 -3.4,-9 -.6,-7.4', T.feather, { as: 'ridge', top: 5 });
      s.carve('-1,-6.4 -2.6,-8.6 -4.2,-12.6 -.8,-9.6 .6,-6.8 0,-5.2', T.feather, {
        as: 'ridge',
        lift: 1,
        top: 5,
      });
      s.carve('-1.6,-6.2 -.2,-6.8 .8,-5.6 -.2,-4.6 -1.4,-4.9', d.trim, { as: 'ridge', top: 5 });
    },
    shoulder(s, far) {
      if (far) {
        s.carve('-2.2,.8 ~-2.2,-1.6 0,-1.8 ~2.2,-1.6 2.2,.8', d.plate, { rim: 0.8 });
        return;
      }
      s.carve('-2.4,.8 2.6,.6 2.2,3 -2,3.2', d.plate, { rim: 0.6, lift: -1 });
      s.carve('-3.2,.6 ~-3.3,-2.4 -.2,-2.7 ~2.9,-2.5 3.2,.4 ~.2,1.8 -3.2,.6', d.plate, {
        rim: 1.2,
        top: 5,
      });
      s.score('-2.9,.4 0,1.1 2.9,.2', d.trim[4]);
      s.dots('-.2,-1 .3,-1', d.trim[4]);
    },
  };
}

/** The string follows the far hand, with an arrow on it while it is drawn. */
function bowString(s: Slab, j: Joints, p: Pose, rarity: number): void {
  const at = (x: number, y: number): readonly [number, number] => {
    const r = (-p.wp * Math.PI) / 180;
    return [
      j.hand[0][0] + x * Math.cos(r) - y * Math.sin(r),
      j.hand[0][1] + x * Math.sin(r) + y * Math.cos(r),
    ];
  };
  const drawn = p.two > 0.05;
  const nock = at(drawn ? -9.5 * p.two : -3.4, 0);
  s.line([...at(-3.4, -14), ...nock, ...at(-3.4, 14)], 0xe8dcc0);
  if (!drawn) return;
  s.line([...nock, ...at(4, 0)], rarity > 0 ? 0xffe08a : 0xc8a878);
  s.line([...at(4, 0), ...at(5.5, 0)], 0xffffff);
}

/** A figure with its own way to stand and to swing. */
export interface Body extends Kit {
  actor: Actor;
}

/** A champion with a weapon in hand. */
export function heroKit(faction: Faction, alt: boolean, weapon: Weapon): Body {
  const { cls, rarity } = weapon;
  const body =
    faction === 'hell' ? hellKnight(HELL[alt ? 1 : 0]) : heavenKnight(HEAVEN[alt ? 1 : 0]);
  return {
    ...body,
    ...HOLD[cls],
    actor: { stance: STANCES[cls], trail: (move) => MOVES[cls][move].trail },
    weapon: (s) => drawArm(s, cls, rarity),
    front: cls === 'bow' ? (s, j, p) => bowString(s, j, p, rarity) : undefined,
  };
}
