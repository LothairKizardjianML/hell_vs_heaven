import { drawArm } from './arms';
import type { Slab, Tones } from './carve';
import { drape, edges, folds, robe, skirt } from './cloth';
import type { Kit } from './figure';
import { bowString, wing, type Body } from './heroes';
import { limb, oval } from './paint';
import type { Pose, Stance } from './poses';
import { T } from './tones';
import type { Faction } from '../content/factions';

/**
 * The foes that walk on two legs. Each has one thing that is seen first: a stolen helm, a cage of
 * fire for a head, a furnace for a belly.
 */

type Parts = Omit<Kit, 'ink' | 'back'> & { ink?: number; back?: readonly [number, number] };
const foe = (stance: Stance, parts: Parts): Body => ({
  ink: 0x0b080c,
  back: [0xd87a40, 0.4],
  ...parts,
  actor: { stance, blow: () => null },
});
const none = (): void => {};

/** A tapering piece down a bone. */
const bone = (s: Slab, len: number, w0: number, w1: number, t: Tones, rim = 1): void =>
  s.carve([-w0, -w0 * 0.6, w0, -w0 * 0.6, w1, len, 0, len + w1 * 0.5, -w1, len], t, {
    rim,
    as: 'round',
  });
/** Bare toes or claws. */
const claws = (s: Slab, t: Tones, nail: number, n = 3, long = 3): void => {
  s.carve([-1.4, -0.8, 0.6, -1, long, 0.6, long, 1.4, -1.5, 1.4], t, { rim: 0.7 });
  for (let i = 0; i < n; i++) s.dots([long - i * 1.1, 1], nail);
};
const swing = (p: Pose, k = 1): number => p.flow * 7 * k + Math.sin(p.wave * Math.PI * 2) * 0.7 * k;

/** A few tongues of fire that lean with the wave of a pose. */
function flames(
  s: Slab,
  x: number,
  y: number,
  h: number,
  wave: number,
  c: readonly number[],
): void {
  c.forEach((col, k) => {
    const q = 1 - k * 0.28;
    for (const [dx, tall, ph] of [
      [-0.28, 0.72, 0],
      [0.26, 0.8, 0.4],
      [0, 1, 0.7],
    ]) {
      const lean = Math.sin((wave + ph) * Math.PI * 2) * h * 0.16;
      const l = h * tall * q * (0.86 + 0.14 * Math.sin((wave * 2 + ph) * Math.PI * 2));
      const r = h * 0.24 * q;
      const cx = x + dx * h * q;
      s.fill(
        [
          cx - r,
          y,
          cx - r * 0.8,
          y - l * 0.45,
          cx + lean,
          y - l,
          cx + r * 0.8,
          y - l * 0.4,
          cx + r,
          y,
        ],
        col,
      );
    }
  });
}
const FIRE = [0xa8301a, 0xf07a28, 0xffc85c, 0xfff4c8];
const GRACE = [0xc08a38, 0xf0c060, 0xfff0b0];

/** An imp in a helm that was made for someone twice its size. */
const imp = foe(
  {
    af: 22,
    ef: 70,
    ab: 48,
    eb: 60,
    wp: 50,
    two: 0,
    lean: 26,
    head: -8,
    lf: 50,
    kf: 78,
    lb: -6,
    kb: 62,
  },
  {
    leg: [4, 4.2],
    arm: [4.4, 4.6],
    torso: 5,
    broad: 1.4,
    hips: 1,
    frame: [84, 76, 42, 54],
    behind(s, j, p) {
      // Its tail has been docked and has a will of its own.
      const [x, y] = j.hip;
      const w = Math.sin(p.wave * Math.PI * 2) * 2;
      limb(s, x - 1, y - 0.5, x - 5, y + 1 + w * 0.4, 1.1, 0.8, T.char);
      limb(s, x - 5, y + 1 + w * 0.4, x - 8, y - 2 + w, 0.8, 0.5, T.char);
      s.carve([x - 7, y - 2 + w, x - 10.6, y - 3 + w, x - 8.4, y - 5.4 + w], T.char, {
        as: 'ridge',
      });
    },
    thigh: (s) => bone(s, 4, 1.7, 1, T.char),
    shin(s) {
      bone(s, 4, 1, 0.7, T.char, 0.7);
      s.score('-1,1.4 1,1.2', T.linen[2]);
      s.score('-1,2.2 1,2', T.linen[3]);
    },
    foot: (s) => claws(s, T.char, T.bone[4]),
    upperArm: (s) => bone(s, 4.2, 1.2, 0.8, T.char, 0.7),
    foreArm: (s) => bone(s, 4.4, 1.2, 0.8, T.char, 0.7),
    hand(s) {
      s.carve('-1.3,-.8 1.3,-.9 1.8,1 .6,2 -1.2,1.6', T.char, { rim: 0.6 });
      s.dots('1.6,1.6 .6,2.2 -.6,2', T.bone[4]);
    },
    chest(s) {
      s.carve('-2.4,-1.4 ~0,-2.6 2,-1.4 3,1.4 1.8,4.8 -1.6,4.8 -2.8,1.6', T.char, {
        as: 'round',
        rim: 1.8,
      });
      for (const y of [0.4, 1.6, 2.8]) s.score([0.2, y, 2.4, y - 0.4], T.char[1]);
      s.score('-2.4,.6 2.4,-1.4', T.leather[4]);
    },
    waist(s, j) {
      skirt(s, j, T.blood, 3.6, folds([0, 0.34, 1, 0.8], [0.34, 0.66, 2, 1], [0.66, 1, 3, 0.7]), 2);
    },
    head(s) {
      s.carve('-1.4,-1.4 -5.4,-3.4 -2.6,-3.8', T.char, { as: 'ridge' });
      // Chin and grin, under the rim.
      s.carve('-1,-1.6 3,-1.8 3.8,-.4 2.4,1.2 .2,1', T.char, { rim: 0.8 });
      s.dots('1.4,.2 2.4,.1 3.2,-.2', T.bone[5]);
      s.carve('-3.8,-1.2 ~-4,-6.4 0,-7 ~4.2,-6.8 4.4,-1.6 5.2,-1 -4.4,-.6', T.rust, { rim: 1.4 });
      s.line('.2,-3 4.2,-3.2', 0x08050a);
      s.line('.2,-2.6 4.2,-2.8', 0x08050a);
      s.dots('1.8,-3 3.4,-3', 0xffb040);
      s.score('-3.6,-1.6 4.6,-2', T.rust[5]);
      s.gouge('-1.6,-7.4 -.8,-5.8 .2,-7.4');
      s.carve('-1.8,-6.2 -3.8,-9.6 -.4,-7', T.horn, { as: 'ridge' });
      s.score('-2.4,-5.4 -1.6,-3.4', T.rust[0]);
    },
    weapon(s) {
      // Half of a sword, wrapped at the other end.
      s.carve('-3,-.7 1.4,-.7 1.4,.7 -3,.7', T.linen, { rim: 0.5, lift: -1 });
      s.carve('1.2,-2 2.2,-2 2.2,2 1.2,2', T.iron, { rim: 0.5 });
      s.carve('2.2,-1.5 9,-1.5 11.4,-2.4 12.6,-.6 10.4,.2 10.8,1.4 2.2,1.3', T.rust, {
        rim: 0.7,
        top: 5,
      });
      s.line('2.4,-1.4 9,-1.4 11.4,-2.2', T.bone[4]);
    },
  },
);

/** A pilgrim who blindfolded itself and nailed its own halo on. */
const zealot = foe(
  { af: 10, ef: 72, ab: 40, eb: 74, wp: 58, two: 0, lean: 14, lf: 26, kf: 30, lb: -14, kb: 18 },
  {
    ink: 0x14121a,
    back: [0xffe2a0, 0.5],
    leg: [4, 4],
    arm: [4.2, 4.2],
    torso: 5.2,
    broad: 1.3,
    hips: 0.8,
    frame: [84, 76, 42, 54],
    behind(s, j) {
      // A book as big as its back, held by a rope.
      const [x, y] = j.chest;
      s.at(x - 3.4, y + 1, 12, () => {
        s.carve('-2.4,-3.4 1.8,-3.4 1.8,4.4 -2.4,4.4', T.leather, { rim: 0.7 });
        s.carve('1.2,-3 2.4,-3 2.4,4 1.2,4', T.linen, { rim: 0.4 });
        s.dots('-1.6,-2.6 1,-2.6 -1.6,3.6 1,3.6', T.brass[4]);
      });
    },
    thigh: (s) => bone(s, 4, 1.4, 1, T.pale, 0.8),
    shin(s) {
      bone(s, 4, 1, 0.8, T.pale, 0.7);
      for (const y of [1.4, 2.4, 3.4]) s.score([-1.2, y, 1.2, y - 0.5], T.linen[4]);
    },
    foot: (s) => claws(s, T.pale, T.pale[1], 2, 2.6),
    upperArm: (s) => bone(s, 4.2, 1.5, 1.3, T.wool, 0.9),
    foreArm(s) {
      bone(s, 4, 1.4, 0.8, T.pale, 0.8);
      s.carve('-1.6,-1 1.7,-1 1.9,1.8 -1.9,2', T.linen, { rim: 0.6 });
    },
    hand: (s) => s.carve('-1,-.8 1.1,-.8 1.4,.8 0,1.6 -1.1,.8', T.pale, { rim: 0.6 }),
    chest(s) {
      s.carve('-2.6,-1.6 ~0,-2.8 2.2,-1.6 3,1.4 2.4,5.2 -2.4,5.2 -3,1.6', T.wool, {
        rim: 1.2,
        top: 5,
      });
      s.score('-.6,-1 0,5', T.wool[1]);
      s.score('1.4,-1.2 1.8,5', T.wool[1]);
      s.score('-2.6,-.4 2.6,3.4', T.leather[2]);
    },
    waist(s, j) {
      skirt(
        s,
        j,
        T.wool,
        5.4,
        folds(
          [0, 0.22, 2, 0.9],
          [0.22, 0.5, 3, 1],
          [0.5, 0.66, 2, 0.94],
          [0.66, 0.86, 4, 1],
          [0.86, 1, 3, 0.86],
        ),
        2.4,
      );
      const [x, y] = j.hip;
      s.line([x - 2.6, y - 1.6, x + 2.8, y - 1.4], T.wood[4]);
      s.line([x + 1, y - 1.4, x + 1.4, y + 2.6], T.wood[4]);
    },
    head(s) {
      s.carve('-3.2,.4 ~-4,-5.6 -.4,-6.2 ~3,-6.4 3.6,-3.2 3.4,-.6 2,1 -1,1', T.linen, {
        rim: 1.2,
        top: 5,
      });
      s.carve('.6,-4.4 3.3,-4 3.2,-.4 1.6,.6 .2,-.6', T.pale, { rim: 0.8 });
      s.line('0,-3.2 3.4,-3', T.blood[3]);
      s.line('0,-2.7 3.4,-2.5', T.blood[2]);
      s.line('-.6,-2.8 -4.6,-1.4', T.blood[3]);
      s.dots('2.4,-2.2 2.4,-1.7', T.blood[3]);
      s.dots('2.4,-.6 2.9,-.7', T.pale[0]);
      // The halo: a ring of iron with nails through it.
      for (let i = -8; i <= 8; i++)
        s.dots([i * 0.5 - 0.2, -7.8 + Math.abs(i) * 0.08], T.gilt[i > 2 ? 5 : 3]);
      for (const x of [-3.2, -0.4, 2.4]) s.line([x, -9.4, x, -6.4], T.gilt[4]);
    },
    weapon(s) {
      s.carve('-3.4,-.6 1,-.6 1,.6 -3.4,.6', T.leather, { rim: 0.5 });
      s.carve('.8,-2.6 2,-2.6 2,2.6 .8,2.6', T.gilt, { rim: 0.5 });
      s.carve('2,-1.1 10.4,-1 13.4,0 10.4,1 2,1.1', T.silver, { as: 'ridge', top: 5 });
      s.line('2.2,-1 10.4,-.9', T.silver[5]);
      s.dots('-4,0', T.gilt[4]);
    },
  },
);

/** It carries the fire that eats it: an iron cage where its head was. */
const cultist = foe(
  { af: 30, ef: 60, ab: 20, eb: 90, wp: 78, two: 1, lean: 8 },
  {
    leg: [5, 5],
    arm: [4.8, 4.8],
    torso: 6.4,
    broad: 1.6,
    hips: 0.6,
    grip: -5,
    frame: [104, 92, 52, 66],
    thigh: none,
    shin: none,
    foot: (s) => s.carve('-1.6,-.6 .8,-1 3.2,.6 3,1.4 -1.8,1.4', T.leather, { rim: 0.6 }),
    upperArm: (s) => bone(s, 4.8, 1.7, 1.8, T.wine, 1),
    foreArm(s) {
      bone(s, 4.6, 0.9, 0.7, T.char, 0.6);
      s.carve('-1.8,-1.4 1.8,-1.6 2.6,3.4 1,2.6 -.8,4.8 -2.6,3', T.wine, { rim: 0.8 });
    },
    hand: (s) => s.carve('-1,-.8 1.1,-.8 1.4,.8 0,1.7 -1.1,.8', T.char, { rim: 0.6 }),
    chest(s) {
      s.carve('-3.2,-1.6 ~0,-3 3,-1.6 3.6,2 2.6,7 -2.8,7 -3.6,2', T.wine, { rim: 1.3 });
      s.score('0,-1.6 .6,7', T.wine[1]);
      // Glow from above falls on the collar.
      s.line('-2.6,-1.8 0,-2.6 2.8,-1.8', 0xf07a28);
      s.score('-3,0 0,2.4 3,-.2', T.rust[3]);
      s.carve('-.6,2 1,2 1.4,4 .2,5 -1,4', T.brass, { as: 'ridge' });
    },
    waist(s, j, p) {
      robe(
        s,
        j,
        T.wine,
        [2.9, 9],
        swing(p),
        folds(
          [0, 0.16, 1, 0.96],
          [0.16, 0.34, 2, 1],
          [0.34, 0.44, 1, 0.94],
          [0.44, 0.64, 3, 0.98],
          [0.64, 0.74, 1, 0.9],
          [0.74, 0.92, 3, 1],
          [0.92, 1, 2, 0.92],
        ),
      );
      const [x, y] = j.hip;
      s.line([x - 3, y - 0.6, x + 3, y - 0.8], T.rust[4]);
      for (const [dx, l] of [
        [-2, 4],
        [1.4, 6],
      ]) {
        s.line([x + dx, y, x + dx - 0.4, y + l], T.rust[3]);
        s.dots([x + dx - 0.4, y + l + 0.5], T.bone[4]);
      }
    },
    head(s, p) {
      flames(s, 0.4, 0.4, 10.4, p.wave, FIRE);
      const t = T.iron;
      s.carve('-3.4,1.4 -3,-.4 3.6,-.4 4,1.4', t, { rim: 0.6, top: 5 });
      for (const x of [-3, -0.8, 1.6, 3.6])
        s.line([x, 0, x * 1.16, -4, x * 0.5 + 0.2, -7.4], t[x > 1 ? 4 : 2]);
      s.line('-3.6,-3.6 4.2,-3.8', t[3]);
      s.carve('-1.4,-7 1.8,-7 1,-9 0,-9', t, { rim: 0.5 });
      // Something in the fire still looks out.
      s.dots('1.2,-3 2.8,-3 1.2,-2.5 2.8,-2.5', 0x2c0c0c);
      s.dots('1.6,-1 2.4,-1', 0x2c0c0c);
    },
    weapon(s) {
      s.carve('-14,-.6 13,-.7 13,.7 -14,.6', T.wood, { rim: 0.5 });
      for (const x of [-4, -3, 4, 5]) s.score([x, 0.6, x + 0.5, -0.7], T.leather[4]);
      s.carve('12,-1.4 14,-3 19,-3.6 18.4,3.6 14,3 12,1.4', T.iron, { rim: 0.7 });
      for (const y of [-2, 0, 2]) s.score([14, y, 18.6, y * 1.4], T.iron[0]);
      s.fill('18.4,-3 21,-3.4 20,-1.6 23.6,-1.2 21,0 24,1.4 20,1.6 20.8,3 18.4,3', FIRE[1]);
      s.fill('18.4,-1.6 21,-1 20,.2 21.4,1 18.4,1.8', FIRE[2]);
      s.dots('19,0 19.5,0', FIRE[3]);
    },
  },
);

/** A singer whose mask never closes its mouth. */
const archer = foe(
  { af: 40, ef: 26, wp: -8, two: 0, lean: 4 },
  {
    ink: 0x14141c,
    back: [0xffe2a0, 0.55],
    leg: [5.4, 5.4],
    arm: [4.6, 4.6],
    torso: 6.4,
    broad: 1.3,
    hips: 0.8,
    grip: -8,
    frame: [104, 92, 52, 66],
    behind(s, j, p) {
      const [x, y] = j.chest;
      wing(s, x - 1.6, y + 0.8, p.wing + 0.2, 11, T.feather, [1]);
    },
    thigh: (s) => bone(s, 5.4, 1.5, 1.1, T.linen, 0.9),
    shin(s) {
      bone(s, 5.4, 1.2, 0.8, T.linen, 0.8);
      s.carve('-1.3,.4 1.5,.2 1.6,3 -1.3,3', T.gilt, { rim: 0.6 });
    },
    foot: (s) => s.carve('-1.5,-.8 .6,-1 3.4,.8 3.2,1.4 -1.6,1.4', T.brass, { rim: 0.6 }),
    upperArm: (s) => bone(s, 4.6, 1.3, 1, T.linen, 0.8),
    foreArm(s) {
      bone(s, 4.4, 1, 0.8, T.linen, 0.7);
      s.carve('-1.3,.4 1.4,.2 1.2,3.4 -1.1,3.4', T.gilt, { rim: 0.6 });
    },
    hand: (s) => s.carve('-.9,-.8 1,-.8 1.3,.7 0,1.5 -1,.7', T.pale, { rim: 0.5 }),
    chest(s) {
      s.carve('-2.6,-1.6 ~0,-2.8 2.4,-1.6 3,1.2 1.8,6.4 -1.8,6.4 -2.8,1.4', T.moss, { rim: 1.1 });
      s.carve('-2.4,-1.8 2.2,-2 3,.6 .2,2.4 -2.6,.8', T.gilt, { rim: 0.9 });
      s.score('-1.8,3.4 1.8,3.2', T.gilt[4]);
    },
    waist(s, j, p) {
      skirt(
        s,
        j,
        T.moss,
        6.4,
        folds(
          [0, 0.24, 1, 0.9],
          [0.24, 0.48, 3, 1],
          [0.48, 0.6, 1, 0.9],
          [0.6, 0.84, 3, 1],
          [0.84, 1, 2, 0.84],
        ),
        2.3,
      );
      drape(
        s,
        edges({
          x: j.hip[0] + 0.6,
          y: j.hip[1] - 1.4,
          len: 9,
          angle: p.flow * 40,
          curl: p.flow * 20,
          wave: 8,
          phase: p.wave,
          wide: [1.8, 2.4],
        }),
        T.linen,
        folds([0, 0.5, 3, 1], [0.5, 1, 4, 0.92]),
      );
    },
    head(s) {
      // Hair cut like a page's, a mask of white clay, a wreath gone dry.
      s.carve('-3.4,.4 ~-3.8,-6 -.2,-6.4 ~2.6,-6.4 2.8,-4 1,-3 .4,.6 -1.6,1.4', T.straw, {
        rim: 1,
      });
      for (const x of [-2.4, -1.2]) s.score([x, -5, x - 0.4, 0.6], T.straw[2]);
      s.carve('.2,-5 2.8,-5 3.4,-2.6 3,0 1.4,1 .2,-.4', T.marble, { rim: 0.8, top: 5 });
      s.line('1.4,-3.2 2.8,-3.2', 0x1c1820);
      s.fill('1.8,-1.6 2.9,-1.6 2.7,0 2,0', 0x1c1820);
      s.dots('1.6,-2.4 1.6,-2', T.blood[4]);
      s.score('-3.4,-4.2 0,-5.4 2.8,-5', T.moss[4]);
      s.dots('-2.6,-5 -.8,-5.8 1.4,-5.8', T.gilt[4]);
    },
    weapon: (s) => s.at(0, 0, 0, () => drawArm(s, 'bow', 0), 0.84),
    front: (s, j, p) => bowString(s, j, p, 0),
  },
);

/** The pits feed it well. Everything it wears was nailed on. */
const ogre = foe(
  { af: 26, ef: 40, ab: 30, eb: 50, wp: -52, two: 0, lean: 14, lf: 26, kf: 30, lb: -20, kb: 20 },
  {
    leg: [6.4, 6],
    arm: [8.4, 8.4],
    torso: 11,
    broad: 4,
    hips: 2.8,
    reach: [30, 4],
    frame: [156, 140, 78, 98],
    thigh(s) {
      bone(s, 6.4, 4, 2.8, T.pale, 2);
      s.score('-2,4.4 2,4.2', T.pale[1]);
    },
    shin(s) {
      bone(s, 5.6, 2.8, 2.2, T.pale, 1.6);
      s.carve('-2.6,1 3,.6 2.8,4.6 -2.4,4.8', T.iron, { rim: 0.9 });
      s.dots('-1.6,1.8 2.2,1.6 2,3.8 -1.6,3.8', T.iron[5]);
    },
    foot(s) {
      s.carve('-3,-1.4 1.6,-1.6 5,.4 5,1.4 -3.2,1.4', T.pale, { rim: 1.1 });
      for (const x of [2.6, 3.8, 4.8]) s.dots([x, 0.8], T.pale[0]);
    },
    upperArm(s) {
      bone(s, 8.4, 3.4, 2.4, T.pale, 2.2);
      s.score('-1.6,4 1.8,3.6', T.blood[3]);
    },
    foreArm(s) {
      bone(s, 8, 2.7, 2.1, T.pale, 1.8);
      for (const y of [4, 5.4, 6.8]) s.score([-2.6, y, 2.6, y - 0.8], T.iron[4]);
      for (const y of [4.5, 5.9]) s.score([-2.6, y, 2.6, y - 0.8], T.iron[1]);
    },
    hand(s) {
      s.carve('-2.6,-1.4 2.4,-1.6 3.2,1 1.8,3.2 -1.8,3 -2.9,.8', T.pale, { rim: 1.1 });
      for (const x of [-1, 0.6, 2]) s.score([x, 1, x + 0.2, 3], T.pale[1]);
    },
    chest(s) {
      // A back like a hill, and a belly that has seen a knife.
      s.carve(
        '-7,1 ~-7,-6 0,-6.4 ~6.4,-5.4 7.4,1 ~9.6,6.6 6,11.4 ~0,14 -5.4,11 ~-8,7 -7,1',
        T.pale,
        {
          as: 'round',
          rim: 5,
        },
      );
      s.score('3,2 6.6,5 5.6,8.4', T.blood[2]);
      for (const [x, y] of [
        [4, 3.6],
        [5.4, 5],
        [5.6, 6.6],
      ])
        s.score([x - 1, y + 0.6, x + 1, y - 0.6], T.leather[1]);
      s.dots('4.4,8.6 4.9,8.6', T.pale[1]);
      s.score('-2,1.6 2,3 5,2', T.pale[2]);
      s.score('-6,-2 5.6,7.6', T.leather[2]);
      s.score('-6,-1.4 5.4,8.2', T.leather[4]);
    },
    waist(s, j) {
      skirt(
        s,
        j,
        T.leather,
        7,
        folds([0, 0.26, 1, 0.8], [0.26, 0.46, 3, 1], [0.46, 0.7, 2, 0.86], [0.7, 1, 3, 0.94]),
        5.6,
      );
      const [x, y] = j.hip;
      s.carve([x - 6, y - 2.4, x + 6.4, y - 2.2, x + 6.2, y, x - 5.8, y], T.rust, { rim: 0.6 });
      for (const dx of [-3, 0.6, 4]) {
        s.carve(
          [
            x + dx - 1.4,
            y - 0.4,
            x + dx + 1.4,
            y - 0.4,
            x + dx + 1.2,
            y + 1.6,
            x + dx + 0.6,
            y + 3,
            x + dx - 0.8,
            y + 3,
            x + dx - 1.2,
            y + 1.6,
          ],
          T.bone,
          { rim: 0.6 },
        );
        s.dots([x + dx - 0.4, y + 0.8, x + dx + 0.6, y + 0.8], T.bone[0]);
      }
    },
    head(s) {
      // Small, low, and locked in a jaw of iron.
      s.carve('-3.4,1.6 ~-4.4,-3.4 -.6,-4.4 ~3.4,-4.8 4.4,-1.8 4.6,2 2.4,4.4 -1.4,3.8', T.pale, {
        as: 'round',
        rim: 2.4,
      });
      s.score('1,-1.8 4.6,-1.4', T.pale[0]);
      s.dots('2.4,-1 4,-1', 0xff6a28);
      s.carve('-1.6,1 5.4,.2 5.8,3.4 3,5.4 -.8,4.6', T.iron, { rim: 0.9 });
      for (const x of [1, 2.4, 3.8]) s.score([x, 0.8, x + 0.2, 4.4], T.iron[0]);
      s.score('-1.6,1.6 -4,-1', T.iron[3]);
      s.carve('-3.6,-1 -6.6,-3 -4,-3', T.pale, { as: 'ridge' });
      s.carve('-1.4,-4 -1,-7.6 .8,-4.4', T.horn, { as: 'ridge' });
      s.carve('1.6,-4.2 3.2,-6.4 3.4,-3.6', T.horn, { as: 'ridge' });
    },
    shoulder(s, far) {
      if (far) return;
      s.carve('-4.6,2.4 ~-5,-3 0,-3.6 ~5,-3 4.8,2 0,3.4', T.iron, { rim: 1.4 });
      for (const q of ['-3,.6', '0,1.6', '3,.4']) s.dots(q, T.iron[5]);
      s.score('-2,-2.6 -1,0 -2.4,2', T.iron[0]);
      s.carve('-1,-3 .4,-7 1.8,-3', T.iron, { as: 'ridge' });
    },
    weapon(s) {
      // A young tree, roots and all.
      s.carve('-6,-1.6 10,-1.8 19,-3.6 27,-4.4 30,-2 29.4,2.6 26,4.4 18,3 10,1.8 -6,1.6', T.wood, {
        rim: 1.4,
      });
      for (const q of ['0,-.4 12,-.4 20,-1.4', '8,.8 18,1.4 27,2']) s.score(q, T.wood[1]);
      for (const [x, y, a, b] of [
        [27, -3.6, 31, -8],
        [29, 0, 35, -1],
        [28, 3, 32, 7],
        [21, 3, 22, 7],
      ])
        limb(s, x, y, a, b, 1.5, 0.4, T.wood);
      for (const [x, y] of [
        [16, -2.8],
        [20, -3.6],
        [23.6, -4],
      ])
        s.carve([x - 0.7, y, x + 0.7, y, x + 0.4, y - 3], T.iron, { as: 'ridge', top: 5 });
      s.carve('12,-2.4 14,-2.7 14,2.7 12,2.4', T.iron, { rim: 0.6 });
    },
  },
);

/** What was left of a temple stood up. Gold holds the pieces together. */
const golem = foe(
  { af: 22, ef: 34, ab: 26, eb: 44, wp: -56, two: 0, lean: 8, lf: 20, kf: 18, lb: -16, kb: 12 },
  {
    ink: 0x16141c,
    back: [0xffe2a0, 0.5],
    leg: [6.4, 6],
    arm: [8.4, 8.2],
    torso: 11.4,
    broad: 4.4,
    hips: 2.8,
    reach: [27, 5],
    frame: [156, 140, 78, 98],
    thigh(s) {
      s.carve('-3.6,-1.6 3.8,-1.8 3.2,5.6 -3,5.8', T.limestone, { rim: 1.2 });
      s.score('-3,6 3.2,5.6', T.gilt[4]);
    },
    shin(s) {
      s.carve('-3,.2 3.2,0 3.8,5.6 -3.6,5.8', T.marble, { rim: 1.1 });
      s.score('-.6,.6 .4,2.6 -.4,5.4', T.gilt[3]);
    },
    foot: (s) => s.carve('-4,-1.2 3.4,-1.4 5,0 5,1.4 -4.2,1.4', T.limestone, { rim: 1 }),
    upperArm(s) {
      s.carve('-3,-1.6 3,-1.8 2.6,7.4 -2.6,7.6', T.marble, { as: 'round', rim: 2.2 });
      for (const x of [-1.4, 0, 1.4]) s.score([x, 0, x, 7], T.marble[2]);
    },
    foreArm(s) {
      s.carve('-2.8,.4 3,.2 3.6,3 3,7.6 -2.8,7.8 -3.4,3', T.limestone, { rim: 1.2 });
      s.score('-2.8,.4 3,.2', T.gilt[4]);
      s.score('1,1 -.4,3.4 1,6.8', T.limestone[1]);
    },
    hand(s) {
      s.carve('-3,-1.4 2.8,-1.6 3.6,1.4 2,3.4 -2.2,3.2 -3.4,1', T.marble, { rim: 1.1 });
      for (const x of [-1, 0.8, 2.2]) s.score([x, 1, x, 3.2], T.marble[1]);
    },
    chest(s) {
      s.carve('-7.4,-4 -3,-6.4 4.6,-6.4 8,-3 7,5 4.4,8 -4.6,8 -7,4', T.marble, {
        rim: 1.8,
        top: 5,
      });
      s.carve('-4.4,8 4.2,8 3.8,12 -4,12', T.limestone, { rim: 1.1 });
      // A frieze that nobody can read any more.
      s.carve('-5,-1.6 6,-1.8 5.6,2.6 -4.8,2.8', T.limestone, { rim: 0.6, lift: -1 });
      for (const x of [-3.6, -1.2, 1.4, 4]) {
        s.carve([x - 0.7, 2.6, x - 0.5, 0.4, x + 0.6, 0.4, x + 0.8, 2.6], T.marble, { rim: 0.4 });
        s.dots([x, -0.4], T.marble[4]);
      }
      s.score('3,-6.4 1.4,-3 3.4,-1.6', T.gilt[4]);
      s.score('-7,3.6 -2,4.6 -.6,8', T.gilt[4]);
      s.score('-2,4.6 3,5.4 6.4,4.4', T.gilt[3]);
      for (let i = 0; i < 5; i++)
        s.line([-6 + i, -5 + i * 0.4 - 1, -6.4 + i, -6.4 - (i % 3)], T.moss[4]);
    },
    head(s) {
      // Half the face of a saint, and nothing behind it.
      s.carve(
        '-3.6,3 -4,-2 -2.6,-5.4 -1,-4.4 .4,-6.6 3.4,-5.8 4.6,-2 4.4,2 2.6,4.4 -1.4,4.2',
        T.marble,
        { rim: 1.4, top: 5 },
      );
      s.score('1.4,-2.4 4,-2.4', T.marble[1]);
      s.dots('2.4,-1.6 3.8,-1.6 2.9,-1.6', 0x70e8ff);
      s.score('3.2,-1 3.8,.6 3,1', T.marble[2]);
      s.score('2.4,2.4 4,2.2', T.marble[1]);
      s.score('.4,-6.4 -.6,-2 .6,.4 -.4,4', T.gilt[4]);
      for (const x of [-3, -1.8]) s.score([x, -4, x - 0.2, 2.8], T.marble[2]);
    },
    shoulder(s, far) {
      if (far) return;
      // The capital of a column.
      s.carve('-5,-3.4 5,-3.6 4.4,-1 -4.4,-.8', T.limestone, { rim: 0.8, top: 5 });
      s.carve('-4,-.8 4,-1 2.8,2.8 -2.8,3', T.marble, { rim: 1 });
      for (const f of [-1, 1]) {
        oval(s, f * 3.8, -0.2, 1.4, 1.4, T.marble[4]);
        s.dots([f * 3.8, -0.2], T.marble[1]);
      }
    },
    weapon(s) {
      s.carve('-7,-2 17,-2.6 17,2.6 -7,2', T.limestone, { as: 'round', rim: 2 });
      for (const y of [-1.2, 0, 1.2]) s.score([-6, y, 17, y * 1.2], T.limestone[2]);
      s.carve('17,-3.6 19,-4 19,4 17,3.6', T.gilt, { rim: 0.6 });
      s.carve('19,-4 25,-6 27,-5.4 26,-2 28,0 25.6,2.4 26.4,5 24,5.8 19,4', T.marble, {
        rim: 1.2,
        top: 5,
      });
      s.score('20,-3 23,0 21,3.4', T.marble[1]);
      s.score('-7,-2 -7,2', T.gilt[3]);
    },
  },
);

/** She has buried everyone, and will not let them stay buried. */
const mourner = foe(
  { af: 60, ef: 62, ab: 66, eb: 50, wp: 90, two: 0, lean: 8, head: 14 },
  {
    ink: 0x15131c,
    back: [0xffe2a0, 0.6],
    leg: [5.6, 5.6],
    arm: [5.6, 5.8],
    torso: 7.4,
    broad: 1.2,
    hips: 0.5,
    frame: [110, 104, 55, 78],
    thigh: none,
    shin: none,
    foot: none,
    upperArm: (s) => bone(s, 5.6, 1.5, 1.6, T.ash, 1),
    foreArm(s) {
      bone(s, 5.6, 0.9, 0.7, T.brass, 0.6);
      s.carve('-1.7,-1.4 1.7,-1.6 2.8,3 .8,2.4 -.6,4.6 -2.6,2.8', T.ash, { rim: 0.8 });
    },
    hand(s) {
      s.carve('-.9,-.8 1,-.8 1.1,1.4 .6,3 -.4,3 -1,1.2', T.brass, { rim: 0.5, top: 5 });
    },
    chest: (s) => s.carve('-2.8,-1.6 ~0,-2.8 2.6,-1.6 3,2 2,8 -2.4,8 -3.2,2', T.ash, { rim: 1.2 }),
    waist(s, j, p) {
      robe(
        s,
        j,
        T.ash,
        [2.7, 10],
        swing(p, 0.8),
        folds(
          [0, 0.14, 1, 1],
          [0.14, 0.3, 2, 0.94],
          [0.3, 0.4, 1, 1],
          [0.4, 0.58, 3, 0.96],
          [0.58, 0.68, 1, 1],
          [0.68, 0.88, 3, 0.95],
          [0.88, 1, 2, 1],
        ),
      );
      // Beads, one for each of them.
      const [x, y] = j.hip;
      for (let i = 0; i < 9; i++)
        s.dots([x + 1.6 + Math.sin(i * 0.4) * 0.8, y - 1 + i * 1.1], T.brass[i % 3 ? 3 : 5]);
    },
    head(s, p) {
      s.carve('-2.4,.6 -2.6,-3.6 0,-5.4 2.6,-4 3,-1 1.6,1', T.pale, { rim: 0.9, lift: -1 });
      s.score('1.2,-2 2.8,-2', T.pale[0]);
      // The veil falls from a crown of dry thorns down to her waist.
      const w = Math.sin(p.wave * Math.PI * 2) * 0.8;
      s.carve(
        [
          -4,
          13 + w,
          -5.4 - p.flow * 6,
          6,
          -4.6,
          -2,
          -2.6,
          -6.4,
          0.6,
          -7.6,
          3.2,
          -6,
          3.6,
          -3.4,
          1.6,
          -3.6,
          0.6,
          0,
          1.4,
          5,
          0.4,
          11 - w,
          -1.4,
          9,
          -2.6,
          14 + w,
        ],
        T.linen,
        { rim: 1.2, top: 5 },
      );
      for (const q of ['-1.6,-6 -3,0 -2.8,8', '.2,-6.4 -.8,-1 -.4,6', '-3.4,-3 -4,3'])
        s.score(q, T.linen[2]);
      for (let i = -3; i <= 4; i++) {
        s.dots([i, -6.6 - Math.cos(i * 0.4)], T.gilt[3]);
        s.line(
          [i, -6.8 - Math.cos(i * 0.4), i * 1.3, -9.4 - (i % 2 ? 1.4 : 0)],
          T.gilt[i > 0 ? 5 : 4],
        );
      }
    },
  },
);

/** A leathery wing: fingers of bone, and burnt cloth between them. */
function ragWing(
  s: Slab,
  x: number,
  y: number,
  open: number,
  size: number,
  t: Tones,
  wave: number,
): void {
  const RAD = Math.PI / 180;
  const o = Math.max(0, Math.min(1, open));
  const a1 = (-150 + o * 12) * RAD;
  const wrist = [
    x + Math.sin(a1) * size * 0.42,
    y + Math.cos(a1) * size * (0.42 + o * 0.16),
  ] as const;
  const tips = [0, 1, 2, 3].map((i) => {
    const a = (-14 - o * (118 - i * 30) - i * 5 + Math.sin(wave * 6.28 + i) * 2) * RAD;
    const l = size * (0.94 - i * 0.12);
    return [wrist[0] + Math.sin(a) * l, wrist[1] + Math.cos(a) * l] as const;
  });
  const root = [x + 1, y + size * 0.34] as const;
  const all = [...tips, root];
  for (let i = 0; i + 1 < all.length; i++) {
    const [a, b] = [all[i], all[i + 1]];
    const mid = [
      ((a[0] + b[0]) / 2) * 0.8 + wrist[0] * 0.2,
      ((a[1] + b[1]) / 2) * 0.8 + wrist[1] * 0.2,
    ] as const;
    const q = [(a[0] + mid[0]) / 2, (a[1] + mid[1]) / 2 - size * 0.03] as const;
    s.fill(
      [
        wrist[0],
        wrist[1],
        a[0],
        a[1],
        q[0] - 1,
        q[1] - 2,
        q[0] + 1,
        q[1] + 1,
        mid[0],
        mid[1],
        b[0],
        b[1],
      ],
      t[Math.max(0, 1 + (i % 2) + s.lift)],
    );
  }
  for (const p of tips) {
    limb(s, wrist[0], wrist[1], p[0], p[1], 1, 0.4, t, 0.6);
    s.line([wrist[0], wrist[1], p[0], p[1]], t[4]);
  }
  limb(s, x, y, wrist[0], wrist[1], 1.8, 1.4, t);
  s.carve(
    [
      wrist[0] - 1,
      wrist[1],
      wrist[0] + 0.4,
      wrist[1] - size * 0.12,
      wrist[0] + 1.4,
      wrist[1] + 0.4,
    ],
    T.bone,
    { as: 'ridge' },
  );
}

const BIG = [250, 210, 125, 152] as const;

/** Moloch the Gatekeeper: a bull of bronze with a furnace for a belly, and the gate he tore down. */
const moloch = foe(
  { af: 24, ef: 42, ab: 30, eb: 54, wp: -48, two: 0, lean: 10, lf: 24, kf: 26, lb: -20, kb: 18 },
  {
    ink: 0x0a0608,
    back: [0xf07a30, 0.5],
    leg: [10, 9.6],
    arm: [11, 11],
    torso: 16,
    broad: 6,
    hips: 4,
    reach: [50, 9],
    frame: BIG,
    behind(s, j, p) {
      const [x, y] = j.chest;
      const e = edges({
        x: x - 5,
        y: y - 3,
        len: 38,
        angle: 12 + p.flow * 40,
        curl: p.flow * 16,
        wave: 5,
        phase: p.wave,
        wide: [12, 22],
      });
      drape(
        s,
        e,
        T.blood,
        folds(
          [0, 0.12, 1, 0.82],
          [0.12, 0.26, 2, 1],
          [0.26, 0.36, 1, 0.76],
          [0.36, 0.52, 2, 0.95],
          [0.52, 0.62, 0, 0.88],
          [0.62, 0.8, 2, 1],
          [0.8, 1, 1, 0.8],
        ),
      );
    },
    thigh(s) {
      bone(s, 10, 5, 3.6, T.char, 2.6);
      s.score('-2,3 -1,8', T.char[1]);
    },
    shin(s) {
      bone(s, 9, 3.4, 2.4, T.char, 1.8);
      s.carve('-3.4,-1.6 3.4,-2.4 4.4,1.4 3.4,7 -2.8,7.2 -4,2', T.brass, { rim: 1.2 });
      s.score('1.8,-1 2.2,6.4', T.brass[5]);
      s.carve('-2.6,-3 2.6,-4 5,-1 2.4,2 -2.4,2', T.brass, { as: 'ridge' });
    },
    foot(s) {
      // Hooves.
      s.carve('-3.4,-2.4 2.6,-2.8 5.4,1.4 -3.6,1.4', T.horn, { rim: 1 });
      s.score('1.4,-2 2,1.2', T.horn[0]);
    },
    upperArm(s) {
      bone(s, 11, 4.2, 3, T.char, 2.6);
      s.carve('-3.6,5.4 3.8,5 3.6,8 -3.4,8.2', T.brass, { rim: 0.8 });
    },
    foreArm(s) {
      bone(s, 10.4, 3.4, 2.4, T.char, 2);
      s.carve('-3.6,1 4,.6 3,8.6 -2.8,8.8', T.brass, { rim: 1.2 });
      for (const y of [2.6, 5, 7.4]) s.score([-3.4, y, 3.8, y - 0.4], T.brass[1]);
      s.carve('3.4,1 7,-1.4 3.8,4', T.brass, { as: 'ridge' });
    },
    hand(s) {
      s.carve('-3,-1.6 2.8,-1.8 3.8,1.4 2.2,4 -2.2,3.8 -3.4,1', T.char, { rim: 1.2 });
      for (const x of [-1, 0.8, 2.4]) s.score([x, 1.2, x + 0.2, 3.8], T.char[1]);
    },
    chest(s, p) {
      s.carve(
        '-10,-2 ~-9,-8.6 0,-9 ~8.6,-8.4 10,-2 ~10.6,5 8,11 ~4,16 0,16 ~-6,16 -8,11 ~-11,4 -10,-2',
        T.char,
        { as: 'round', rim: 5 },
      );
      s.score('0,-8 1,-1 -7,1', T.char[1]);
      s.score('1,-1 9,0', T.char[1]);
      // The furnace. Its door has long since melted.
      s.carve('-5.6,3 -4,1 6.4,.8 8,3 8,11 6,13.6 -3.6,13.8 -5.6,11.6', T.brass, {
        rim: 1.4,
        top: 5,
      });
      s.fill('-3.4,4 -2.4,3 5,2.8 6,4 6,10.8 5,12 -2.4,12.2 -3.4,11', 0x2c0808);
      flames(s, 1.4, 11.8, 8.4, p.wave, FIRE);
      for (const x of [-1.6, 0.6, 2.8, 5]) s.line([x, 3, x, 12], T.iron[1]);
      for (const x of [-1.1, 1.1, 3.3]) s.line([x, 3, x, 12], T.iron[4]);
      for (const q of ['-4.6,2.6', '-4.6,12', '7,2.4', '7,12']) s.dots(q, T.brass[5]);
      for (const q of ['6,.6 7.4,-2.6 6.6,-6', '-4,.8 -5.6,-3 -4,-7']) s.score(q, 0xc04a1c);
    },
    waist(s, j) {
      skirt(
        s,
        j,
        T.leather,
        11,
        folds(
          [0, 0.2, 1, 0.9],
          [0.2, 0.4, 2, 1],
          [0.4, 0.56, 1, 0.86],
          [0.56, 0.78, 3, 1],
          [0.78, 1, 2, 0.88],
        ),
        8,
      );
      const [x, y] = j.hip;
      for (let i = 0; i < 9; i++) {
        const cx = x - 8 + i * 2;
        const cy = y - 1 + Math.sin((i / 8) * Math.PI) * 3.4;
        s.carve([cx - 1.2, cy - 1, cx + 1.2, cy - 1, cx + 1.2, cy + 1, cx - 1.2, cy + 1], T.iron, {
          rim: 0.6,
          lift: i % 2,
        });
      }
      for (const dx of [-5, 2]) {
        s.carve(
          [
            x + dx - 1.8,
            y + 2,
            x + dx + 1.8,
            y + 2,
            x + dx + 1.6,
            y + 4.6,
            x + dx + 0.8,
            y + 6.4,
            x + dx - 1,
            y + 6.4,
            x + dx - 1.6,
            y + 4.6,
          ],
          T.bone,
          { rim: 0.7 },
        );
        s.dots([x + dx - 0.6, y + 3.8, x + dx + 0.8, y + 3.8], T.bone[0]);
      }
    },
    head(s) {
      // Bull's skull over living eyes.
      s.carve('1,-6 ~5,-10 3,-17 ~10,-11 7,-4', T.horn, { as: 'ridge', lift: -1 });
      s.carve('-5,3 -6,-4 -3,-8.4 3.4,-8.6 7,-5 9.6,.6 12.4,4.4 11,7.8 6.4,8 2,5 -2,5.6', T.bone, {
        as: 'round',
        rim: 3,
      });
      s.carve('2,5 6.4,8 10.4,8 9,10.6 4,10 0,6.6', T.char, { rim: 1 });
      s.fill('3,-4.6 6.4,-4 6,-1 3,-1.6', 0x140608);
      s.dots('4.4,-2.8 5,-2.8 4.4,-2.3 5,-2.3', 0xffb040);
      s.fill('9.6,3 11.4,4.2 10.6,5.8 9,4.8', 0x140608);
      s.score('6,0 8.4,3.4', T.bone[1]);
      s.score('-1,-8 .6,-3 -1,1', T.bone[1]);
      for (const x of [5.4, 7, 8.6]) s.line([x, 7.4, x, 9], T.bone[5]);
      for (let a = 0; a < 360; a += 24) {
        const q = (a * Math.PI) / 180;
        s.dots([11.6 + Math.cos(q) * 1.6, 8 + Math.sin(q) * 1.8], T.brass[a > 180 ? 5 : 3]);
      }
      s.carve('-3,-6 ~-12,-6 -14,-12 ~-15,-18 -8,-21 ~-11,-16 -9,-12 ~-6,-9 0,-9.4', T.horn, {
        as: 'ridge',
      });
      for (const q of ['-6,-10 -6.4,-6.6', '-9,-11.4 -11,-8', '-10,-14 -13.6,-13'])
        s.score(q, T.horn[1]);
      s.carve('-4,-8.8 -3,-7 -5.6,-6 -7,-8', T.brass, { rim: 0.6 });
    },
    shoulder(s, far) {
      if (far) {
        s.carve('-5,2 ~-5,-4 0,-4.4 ~5,-4 5,2', T.brass, { rim: 1.2 });
        return;
      }
      // A corner of the gate itself.
      s.carve(
        '-8,3 -8.4,-6 -5,-6 -4.6,-9 -1.6,-9 -1.2,-6 2,-6 2.4,-8 5,-8 5.4,-5 7.6,-4.6 7,3.4 0,5',
        T.iron,
        { rim: 1.2 },
      );
      for (const x of [-5.4, -1, 3.6]) s.score([x, -5, x, 3.6], T.iron[0]);
      s.score('-8,-1 7,-1', T.iron[0]);
      s.score('-8,-.5 7,-.5', T.iron[4]);
      for (const q of ['-7,-3.4', '-3.2,-3.4', '1.4,-3.4', '5.6,-3', '-7,1.4', '5.4,1.4'])
        s.dots(q, T.iron[5]);
    },
    weapon(s) {
      // The bar of the gate, with its lock still on.
      s.carve('-14,-1.7 32,-2 32,2 -14,1.7', T.iron, { rim: 0.9 });
      for (const x of [-4, -2.4, 2, 3.6]) s.score([x, 1.6, x + 1, -1.8], T.leather[4]);
      s.carve('-17,0 -14.6,-3 -12.6,0 -14.6,3', T.brass, { as: 'ridge' });
      s.carve('30,-8 34,-11 46,-11 50,-7.6 50,7.6 46,11 34,11 30,8', T.brass, { rim: 1.8, top: 5 });
      s.carve('33,-6 47,-6 47,6 33,6', T.iron, { rim: 1 });
      s.fill('38,-1.8 41,-2.6 42,0 41,2.6 38,1.8', 0x160608);
      s.dots('40,0 40.5,0', 0xff8a30);
      for (const [x, y] of [
        [32.6, -8.4],
        [47.4, -8.4],
        [32.6, 8],
        [47.4, 8],
      ])
        s.carve([x - 1.2, y - 1.2, x + 1.2, y - 1.2, x + 1.2, y + 1.2, x - 1.2, y + 1.2], T.iron, {
          as: 'ridge',
          top: 5,
        });
      s.score('34,-10 38,-7 36,-3', T.brass[1]);
    },
  },
);

/** Vexa the Ash Widow: a wedding dress that never stopped burning. */
const vexa = foe(
  { af: 34, ef: 40, ab: 46, eb: 44, wp: 4, two: 0, lean: 16, head: 4, wing: 0.3 },
  {
    ink: 0x0a070c,
    back: [0xe87838, 0.5],
    leg: [11, 11],
    arm: [10.6, 10.8],
    torso: 14.6,
    broad: 2.6,
    hips: 1.4,
    pair: true,
    frame: BIG,
    behind(s, j, p) {
      const [x, y] = j.chest;
      s.shaded(-1, () => ragWing(s, x + 1, y, p.wing * 0.9 + 0.1, 34, T.wine, p.wave));
      ragWing(s, x - 3, y + 1, p.wing + 0.14, 38, T.wine, p.wave);
      // The train of the dress, and of her hair.
      const e = edges({
        x: x - 1,
        y: y - 4,
        len: 34,
        angle: 16 + p.flow * 44,
        curl: 14,
        wave: 10,
        phase: p.wave,
        wide: [6, 10],
      });
      drape(
        s,
        e,
        T.ash,
        folds([0, 0.3, 4, 0.9], [0.3, 0.52, 3, 1], [0.52, 0.76, 4, 0.8], [0.76, 1, 2, 0.94]),
      );
    },
    thigh: (s) => bone(s, 11, 2.4, 1.7, T.pale, 1.6),
    shin(s) {
      bone(s, 11, 1.8, 1.1, T.basalt, 1.2);
      s.carve('-1.8,-2 1.4,-3 3.4,-.4 1.4,2 -1.6,1.6', T.basalt, { as: 'ridge' });
    },
    foot(s) {
      s.carve('-1.6,-1.8 1,-2 5.4,.8 5.2,1.4 1,1 -1,.6 -1.4,1.4 -2,1.4', T.basalt, { rim: 0.7 });
    },
    upperArm(s) {
      bone(s, 10.6, 1.9, 1.4, T.pale, 1.4);
      for (const q of ['-1,3 1,4.4', '.6,5.6 -1.2,7.6']) s.score(q, 0xe86a28);
    },
    foreArm(s) {
      // Burnt black from the elbow down.
      bone(s, 10.4, 1.7, 1.2, T.basalt, 1.2);
      for (const q of ['0,1 .8,4 -.4,7', '.8,4 1.4,6']) s.score(q, 0xe86a28);
    },
    hand: (s) => s.carve('-1.6,-1.2 1.6,-1.4 2.2,1 1,2.4 -1.2,2.2 -2,.6', T.basalt, { rim: 0.8 }),
    weapon(s) {
      // Fingers like the ribs of a fan, red at the joints.
      for (const [a, l] of [
        [-32, 13],
        [-14, 17.6],
        [4, 18.6],
        [22, 15.4],
      ])
        s.at(0, 0, a, () => {
          s.carve([0, -1, l * 0.45, -1.7, l, 1.4, l * 0.45, 0.6, 0, 1], T.basalt, {
            as: 'ridge',
            top: 5,
          });
          s.line([l * 0.3, -1.2, l * 0.7, -0.6, l, 1.2], T.bone[4]);
          s.dots([l * 0.45, -0.6, l * 0.45 + 0.5, -0.6], 0xf07a28);
        });
    },
    chest(s) {
      s.carve('-3.6,-3 ~0,-5 3.8,-3.2 5,.4 3.4,6 2.6,14 -2.8,14 -3.2,6 -4.6,1', T.pale, {
        as: 'round',
        rim: 2.4,
      });
      s.carve('-4.2,1.4 -1,3 2,1.6 4.8,1.4 3.4,6.4 3,14.4 -3.2,14.4 -3.4,6.4', T.wine, {
        rim: 1.3,
      });
      for (const y of [4.6, 7, 9.4, 11.8]) {
        s.score([-1.2, y, 1.8, y + 1.2], T.linen[3]);
        s.score([1.8, y, -1.2, y + 1.2], T.linen[2]);
      }
      s.score('-3,-1.6 .4,.4 3.6,-1.4', T.brass[4]);
      s.dots('.4,1 .4,1.5', 0xff8a30);
    },
    waist(s, j, p) {
      robe(
        s,
        { ...j, chest: j.hip },
        T.wine,
        [4, 19],
        swing(p, 1.6),
        folds(
          [0, 0.1, 2, 0.84],
          [0.1, 0.22, 1, 1],
          [0.22, 0.34, 2, 0.78],
          [0.34, 0.42, 1, 0.92],
          [0.42, 0.56, 3, 0.8],
          [0.56, 0.62, 1, 0.66],
          [0.78, 0.9, 3, 0.86],
          [0.9, 1, 1, 0.98],
        ),
      );
      // The hem still glows where it burns.
      const gy = Math.max(j.foot[0][1], j.foot[1][1]) - 3;
      for (let i = 0; i < 10; i++) {
        const x = j.hip[0] - 11 + i * 2.2 - swing(p, 1.2);
        const y = gy - ((i * 7) % 5) * 1.6;
        if (s.has(Math.round((x + s.ox) * 2), Math.round((y + s.oy) * 2)))
          s.dots([x, y, x + 0.5, y, x + 0.5, y - 0.5], i % 3 ? 0xe85a20 : 0xffc060);
      }
    },
    head(s) {
      s.carve('-3.6,1.4 ~-5.4,-7 0,-8.6 ~5,-8.4 5.6,-3.6 5.4,.4 3,3.6 0,2.6', T.pale, {
        as: 'round',
        rim: 2.4,
        top: 5,
      });
      s.fill('2.6,-3.6 5.2,-3.2 4.8,-1.6 3,-1.8', 0x140608);
      s.dots('3.8,-2.6 4.3,-2.6', 0xffa040);
      s.score('3.6,-1.4 3.2,1.4 3.6,2.4', 0x2c1418);
      s.score('3.6,1 5,.8', T.blood[3]);
      // Hair of ash, a crown of burnt-out candles, and a scrap of veil.
      s.carve('-4.6,4 ~-7.4,-7 -.4,-9.8 ~5,-10 5.6,-6 2.6,-6.6 .6,-4 -.6,1 -1,6 -3,3', T.ash, {
        rim: 1.4,
        top: 5,
      });
      for (const q of ['-1,-9 -3.6,-3 -3,3', '1.6,-9.2 -1.2,-4 -1.6,3']) s.score(q, T.ash[2]);
      for (const [x, y, h] of [
        [-4, -8, 5],
        [-1.6, -9.6, 7.4],
        [1.2, -9.8, 6],
        [3.8, -8.8, 4],
      ]) {
        s.carve([x - 0.9, y + 1, x - 0.8, y - h, x + 0.8, y - h, x + 1, y + 1], T.basalt, {
          rim: 0.5,
        });
        s.dots([x, y - h - 0.5, x, y - h - 1], x === -1.6 ? 0xffc060 : 0xd84a1c);
      }
    },
  },
);

/** Justicar the First Blade: he won every fight he was sent to, and has stopped asking why. */
const justicar = foe(
  { af: 10, ef: 60, ab: 30, eb: 60, wp: 62, two: 1, lean: 5 },
  {
    ink: 0x15121a,
    back: [0xffe2a0, 0.6],
    leg: [10.4, 10.2],
    arm: [10, 10],
    torso: 15.4,
    broad: 4.6,
    hips: 2.6,
    grip: -6,
    reach: [47, 1],
    frame: BIG,
    behind(s, j, p) {
      const [x, y] = j.chest;
      s.shaded(-1, () => wing(s, x + 2, y, p.wing, 36, T.feather, [1, 4]));
      wing(s, x - 4, y + 1, p.wing + 0.06, 40, T.feather, [3]);
      const e = edges({
        x: x - 3,
        y: y - 2,
        len: 40,
        angle: 8 + p.flow * 46,
        curl: p.flow * 16 - 2,
        wave: 6,
        phase: p.wave,
        wide: [8, 15],
      });
      drape(
        s,
        e,
        T.blood,
        folds(
          [0, 0.16, 2, 0.94],
          [0.16, 0.34, 3, 1],
          [0.34, 0.44, 1, 0.9],
          [0.44, 0.66, 3, 0.96],
          [0.66, 0.78, 1, 0.86],
          [0.78, 1, 2, 0.97],
        ),
      );
    },
    thigh(s) {
      s.carve('-3,-1.6 3.2,-1.8 3.6,4 2.4,10 -2.2,10 -3.6,4', T.brass, { rim: 1.4, top: 5 });
      s.score('1.4,-1 1.6,8.6', T.brass[5]);
    },
    shin(s) {
      s.carve('-2.4,.6 2.8,.2 3.4,4 2,10 -1.8,10 -3,4', T.brass, { rim: 1.3, top: 5 });
      s.score('1.4,1 1.8,4 1,9.6', T.brass[5]);
      s.carve('-2.6,-2 1.6,-3.4 4.6,-.6 2,2.6 -2.2,2.2', T.gilt, { as: 'ridge', top: 5 });
    },
    foot(s) {
      s.carve('-2.8,-1.4 1.4,-1.8 7,.8 6.8,1.4 -3,1.4', T.brass, { rim: 1, top: 5 });
      s.score('1.6,-1.4 1.4,1.2', T.brass[1]);
      s.score('3.6,-.6 3.4,1.2', T.brass[1]);
    },
    upperArm: (s) => s.carve('-2.4,-1.4 2.4,-1.4 2.4,9.6 -2.2,9.6', T.leather, { rim: 1.2 }),
    foreArm(s) {
      s.carve('-2.4,-.6 2.6,-1 3.2,3 2,9.4 -1.8,9.4 -3,3.4', T.brass, { rim: 1.3, top: 5 });
      s.carve('-2.4,-2 1.6,-2.8 4,-.4 2,2 -2,2', T.gilt, { as: 'ridge', top: 5 });
    },
    hand(s) {
      s.carve('-2,-1.4 2,-1.6 2.8,1 1.4,2.8 -1.6,2.6 -2.4,.6', T.brass, { rim: 0.9 });
      s.score('-1,1.6 2,1.4', T.brass[1]);
    },
    chest(s) {
      s.carve('-4.2,8 4.4,8 4.8,14.6 -4.6,14.6', T.leather, { rim: 1 });
      s.carve(
        '-6,-3 ~-1,-5 3,-3.6 ~8,-1.4 7.4,4 ~6.4,8.4 3.6,10.2 -3.6,10.4 ~-6.4,7 -7,1.6',
        T.brass,
        { rim: 2.4, top: 5 },
      );
      s.score('3.6,-3 5.4,2.4 3.4,9.6', T.brass[5]);
      s.score('2.8,-3 4.4,2.4 2.4,9.6', T.brass[1]);
      // A pair of scales on his breast, out of balance.
      s.score('-3.4,1.4 2.6,-.2', T.gilt[5]);
      s.score('-.4,-1.4 -.4,6', T.gilt[5]);
      for (const [x, y] of [
        [-3.4, 1.4],
        [2.6, -0.2],
      ]) {
        s.score([x, y, x - 1.2, y + 3, x + 1.2, y + 3, x, y], T.gilt[4]);
      }
      s.carve('-4.4,11 5,11 5.2,13.6 -4.8,13.6', T.gilt, { rim: 0.7 });
      s.carve('-3.4,-5 3,-5.4 4,-2.6 -3.8,-2', T.gilt, { rim: 0.9 });
    },
    waist(s, j, p) {
      skirt(
        s,
        j,
        T.linen,
        13,
        folds(
          [0, 0.18, 2, 0.94],
          [0.18, 0.38, 3, 1],
          [0.38, 0.5, 2, 0.9],
          [0.5, 0.72, 4, 1],
          [0.72, 0.84, 2, 0.9],
          [0.84, 1, 3, 0.96],
        ),
        5,
      );
      const e = edges({
        x: j.hip[0] + 2,
        y: j.hip[1] - 2,
        len: 17,
        angle: p.flow * 40,
        curl: p.flow * 24,
        wave: 7,
        phase: p.wave,
        wide: [5.4, 6.4],
      });
      drape(
        s,
        e,
        T.blood,
        folds([0, 0.3, 2, 0.95], [0.3, 0.6, 3, 1], [0.6, 0.72, 1, 0.95], [0.72, 1, 3, 0.97]),
      );
      s.score([...e.left[6], ...e.right[6]], T.gilt[4]);
      s.carve(
        [
          j.hip[0] - 6,
          j.hip[1] - 2.6,
          j.hip[0] - 1.4,
          j.hip[1] - 3,
          j.hip[0] - 2,
          j.hip[1] + 5,
          j.hip[0] - 4.6,
          j.hip[1] + 7,
          j.hip[0] - 7,
          j.hip[1] + 4,
        ],
        T.brass,
        { rim: 1.1, top: 5 },
      );
    },
    head(s) {
      // A helm without eyes. A blade of light stands for them.
      s.carve('-4.6,2 -5.4,-3 ~-5.4,-10.6 0,-11 ~5,-11 5.8,-6 6.4,-2 5,2.4 2.6,4 -1,2.6', T.gilt, {
        rim: 2,
        top: 5,
      });
      s.carve('1.6,-9.6 5.8,-6 6.4,-2 5,2.4 2.6,4 1.4,0', T.brass, { rim: 1.1, top: 5 });
      s.line('2,-4.4 6,-4', 0x140e10);
      s.line('2,-3.9 6.2,-3.5', 0x140e10);
      s.line('3.6,-7.6 3.8,1.6', 0x140e10);
      s.dots('3,-4.2 3.5,-4.1 4.4,-4 4.9,-4 5.4,-4', 0xa8f4ff);
      s.score('-5,-3.4 1,-4.6', T.gilt[1]);
      // A crest of red horsehair, and rays behind.
      for (let i = 0; i < 9; i++) {
        const a = ((-168 + i * 16) * Math.PI) / 180;
        const l = 13 + (i % 2) * 3.6 - (i === 5 ? 5 : 0);
        limb(
          s,
          Math.cos(a) * 6,
          -4.4 + Math.sin(a) * 6.4,
          Math.cos(a) * l,
          -4.4 + Math.sin(a) * l,
          0.8,
          0.3,
          T.gilt,
          0.5,
        );
      }
      s.carve(
        '4,-10 ~1,-16 -5,-15.4 ~-11,-14 -11.6,-5 ~-12,2 -9.4,6 ~-8.6,-2 -6.4,-7 ~-3,-11 4,-10',
        T.blood,
        { rim: 1.4 },
      );
      for (const q of ['0,-13.6 -6,-10 -9.4,0', '-3,-14.6 -9,-9 -10.4,2']) s.score(q, T.blood[1]);
    },
    shoulder(s, far) {
      s.carve('-4.4,1.6 5,1.2 4.2,5.4 -3.6,5.8', T.brass, { rim: 0.9, lift: far ? -1 : 0 });
      s.carve('-6,1 ~-6.2,-4.6 0,-5.2 ~5.6,-4.8 6.2,.6 ~.4,3.6 -6,1', T.gilt, { rim: 2, top: 5 });
      s.score('-5.4,.8 .2,2.6 5.6,.4', T.gilt[5]);
      s.carve('-4,-3.6 -8.4,-7.4 -1.4,-5', T.gilt, { as: 'ridge', top: 5 });
    },
    weapon(s) {
      s.carve('-11,-1.2 3,-1.2 3,1.2 -11,1.2', T.leather, { rim: 0.8 });
      for (let x = -10; x < 2; x += 2) s.score([x, 1, x + 1.2, -1.2], T.gilt[4]);
      s.carve('-14.4,0 -12.4,-2.4 -10.6,0 -12.4,2.4', T.gilt, { as: 'ridge', top: 5 });
      s.carve('5,-3 40,-2.8 47.6,0 40,2.8 5,3', T.silver, { as: 'ridge', top: 5 });
      s.line('5,-2.9 40,-2.7 47,0', 0xffffff);
      s.carve('6,-.7 33,-.6 33,.6 6,.7', T.brass, { rim: 0.4 });
      for (let x = 9; x < 32; x += 3) s.dots([x, 0, x + 0.5, 0], 0xa8f4ff);
      s.carve('2.4,-2 5,-2.4 6,-6 9.4,-9.4 5,-9 2.2,-5.4', T.gilt, { as: 'ridge', top: 5 });
      s.carve('2.4,2 5,2.4 6,6 9.4,9.4 5,9 2.2,5.4', T.gilt, { as: 'ridge', top: 5 });
      s.carve('1.6,-2.6 5.4,-3 6.6,0 5.4,3 1.6,2.6', T.gilt, { rim: 0.9, top: 5 });
      s.dots('3.6,0 4.1,0 3.6,-.5', 0xa8f4ff);
      s.gouge('27,3.6 28.6,1.6 30,3.6');
    },
  },
);

/** Seraphine the Last Choir: six wings, no face, and the masks of those who used to sing with her. */
const seraphine = foe(
  { af: 34, ef: 40, ab: 40, eb: 60, wp: 64, two: 0, lean: 4, head: 6, wing: 0.4 },
  {
    ink: 0x12131e,
    back: [0xffeab8, 0.6],
    leg: [11, 11],
    arm: [10, 10.4],
    torso: 14.4,
    broad: 2.6,
    hips: 1,
    reach: [52, 4],
    frame: BIG,
    behind(s, j, p) {
      const [x, y] = j.chest;
      // A great thin ring, most of it gone.
      const [nx, ny] = [j.neck[0] - 1, j.neck[1] - 6];
      for (let a = 0; a < 360; a += 2) {
        if ((a > 20 && a < 96) || (a > 204 && a < 232)) continue;
        const q = (a * Math.PI) / 180;
        s.dots([nx + Math.cos(q) * 15, ny + Math.sin(q) * 15], T.gilt[a > 180 ? 5 : 3]);
        if (a % 18 === 0)
          s.line(
            [
              nx + Math.cos(q) * 15,
              ny + Math.sin(q) * 15,
              nx + Math.cos(q) * 18,
              ny + Math.sin(q) * 18,
            ],
            T.gilt[4],
          );
      }
      s.shaded(-1, () => {
        wing(s, x + 3, y + 8, p.wing * 0.5 + 0.02, 27, T.feather, [2]);
        wing(s, x + 3, y - 1, p.wing * 0.9 + 0.1, 36, T.feather, [3]);
      });
      wing(s, x - 2, y + 10, p.wing * 0.5, 30, T.feather, [1, 4]);
      wing(s, x - 3, y, p.wing + 0.1, 41, T.feather, [6]);
    },
    thigh: none,
    shin: none,
    foot: none,
    upperArm: (s) => bone(s, 10, 1.9, 1.6, T.linen, 1.4),
    foreArm(s) {
      bone(s, 10, 1.4, 1, T.pale, 1);
      s.carve('-2,-1.6 2.2,-1.8 4.4,6.4 1.4,5 -.6,9 -3.6,5.4', T.linen, { rim: 1.2, top: 5 });
      s.score('0,-1 -.4,7.4', T.linen[2]);
    },
    hand: (s) => s.carve('-1.4,-1.2 1.5,-1.3 2,1 1,2.6 -.8,2.6 -1.6,.8', T.pale, { rim: 0.8 }),
    chest(s) {
      s.carve('-3.8,-3 ~0,-5 3.8,-3.2 5,1 3.2,7 3,14 -3,14 -3.2,7 -4.8,1.4', T.linen, {
        rim: 1.8,
        top: 5,
      });
      s.carve('-3.8,-3 0,-4.4 3.8,-3.2 4.8,.8 .8,4.6 -4.4,1', T.gilt, { rim: 1.1, top: 5 });
      for (const q of ['0,-3.6 .6,4', '-2.4,-2.6 -1,3', '2.4,-3 2,3.2']) s.score(q, T.gilt[2]);
      s.carve('-3.2,8.6 3.2,8.4 3.2,10.6 -3.2,10.8', T.gilt, { rim: 0.6 });
    },
    waist(s, j, p) {
      robe(
        s,
        { ...j, chest: j.hip },
        T.azure,
        [4, 22],
        swing(p, 1.4),
        folds(
          [0, 0.1, 1, 0.95],
          [0.1, 0.22, 2, 1],
          [0.22, 0.3, 1, 0.92],
          [0.3, 0.44, 3, 0.98],
          [0.44, 0.52, 1, 0.9],
          [0.52, 0.68, 3, 1],
          [0.68, 0.76, 1, 0.92],
          [0.76, 0.9, 4, 0.97],
          [0.9, 1, 2, 0.9],
        ),
      );
      // The choir. Each mask hangs by a thread of gold, mouth open.
      const [x, y] = j.hip;
      const w = Math.sin(p.wave * Math.PI * 2);
      for (const [dx, l, r] of [
        [-6, 9, 2.2],
        [-2, 14, 2.6],
        [2.4, 8, 2.1],
        [5, 15, 2.4],
      ]) {
        const [mx, my] = [x + dx + w * 0.5 - p.flow * l * 0.5, y + l];
        s.line([x + dx * 0.6, y - 1, mx, my - r * 1.2], T.gilt[3]);
        s.carve(
          [
            mx - r,
            my - r,
            mx + r * 0.2,
            my - r * 1.3,
            mx + r,
            my - r * 0.8,
            mx + r * 0.9,
            my + r * 0.6,
            mx,
            my + r * 1.4,
            mx - r * 0.8,
            my + r * 0.7,
          ],
          T.marble,
          { rim: 0.8, top: 5 },
        );
        s.dots(
          [
            mx - r * 0.3,
            my - r * 0.3,
            mx + r * 0.5,
            my - r * 0.3,
            mx + r * 0.1,
            my + r * 0.4,
            mx + r * 0.1,
            my + r * 0.6,
          ],
          0x1a1822,
        );
      }
    },
    head(s) {
      // Two small wings are folded over where a face would be.
      s.carve('-3.4,2.4 ~-5.4,-6 0,-8 ~5,-8 5,-3 4,2 1.6,4', T.pale, { rim: 1.4 });
      s.carve('-4.4,9 ~-7.4,-6 -1,-9 ~4,-9.8 5,-6.4 1,-6 -.8,-1 -1,6 -2.6,11', T.linen, {
        rim: 1.4,
        top: 5,
      });
      for (const q of ['-1.6,-8 -4,-2 -3.4,7', '1.4,-8 -1.6,-3 -2,6']) s.score(q, T.linen[2]);
      for (let i = 0; i < 4; i++)
        s.at(-0.6, -4 + i * 1.6, -26 + i * 13, () =>
          s.carve('0,-1 5,-1.7 8.4,-.4 5,1 0,1', T.feather, {
            as: 'ridge',
            lift: i % 2 ? 0 : 1,
            top: 5,
          }),
        );
      s.carve('-3.6,-7 0,-9.6 4,-8.4 3,-7 0,-8 -3,-5.6', T.gilt, { rim: 0.6, top: 5 });
      s.carve('.4,-9 1.4,-13.4 2.4,-9', T.gilt, { as: 'ridge', top: 5 });
    },
    weapon(s) {
      // A tuning fork, tall as a lance. It has not found its note for an age.
      s.carve('-26,-.9 24,-1 24,1 -26,.9', T.gilt, { rim: 0.6 });
      for (const x of [-10, -8.6, 2, 3.4]) s.score([x, 0.9, x + 0.6, -1], T.azure[3]);
      s.carve('-29,0 -26,-1.8 -25,0 -26,1.8', T.gilt, { as: 'ridge', top: 5 });
      s.carve(
        '23,-1.6 26,-2 28,-4.6 30,-5.4 48,-4.6 52,-3.2 48,-2.6 31,-2.8 29.6,0 31,2.8 48,2.6 52,3.2 48,4.6 30,5.4 28,4.6 26,2 23,1.6',
        T.silver,
        { as: 'ridge', top: 5 },
      );
      s.line('28,-4.4 30,-5.2 48,-4.4 51.6,-3.2', 0xffffff);
      s.carve('20,-2 23.4,-2.4 23.4,2.4 20,2', T.gilt, { rim: 0.6, top: 5 });
      s.dots('36,0 40,.5 44,-.5', GRACE[2]);
    },
  },
);

/** Ribbons of light where wings should be. They burn upward, and lean with whatever he does. */
function lights(s: Slab, x: number, y: number, p: Pose, far: boolean): void {
  const n = 7;
  const [deep, mid, hot] = [0xc8983c, 0xfbeab0, 0xffffff];
  const spread = 0.5 + p.wing * 1.1;
  const layers: readonly (readonly [number, number])[] = far
    ? [[deep, 1]]
    : [
        [deep, 1],
        [mid, 0.62],
        [hot, 0.26],
      ];
  for (const [color, k] of layers)
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const long = (50 - Math.abs(u - 0.3) * 30) * (0.72 + p.wing * 0.4) * (far ? 0.9 : 1);
      const a = -1.95 - u * spread * 1.15 + Math.sin((p.wave + u * 0.8) * Math.PI * 2) * 0.06;
      const bend = 0.34 + p.flow * 0.5;
      const w = 3.4 * k * (1 - u * 0.3);
      const pts: number[] = [];
      const back: number[] = [];
      for (let j = 0; j <= 7; j++) {
        const v = j / 7;
        const q = a - bend * v * v;
        const ripple = Math.sin((v * 1.4 - p.wave + u) * Math.PI * 2) * 1.6 * v;
        const [cx, cy] = [
          x + Math.cos(q) * long * v - Math.sin(q) * ripple,
          y + Math.sin(q) * long * v + Math.cos(q) * ripple,
        ];
        const half = w * Math.sin(Math.min(1, v * 2.4 + 0.25) * Math.PI * 0.5) * (1 - v ** 2.2);
        pts.push(cx - Math.sin(q) * half, cy + Math.cos(q) * half);
        back.unshift(cx + Math.sin(q) * half, cy - Math.cos(q) * half);
      }
      s.fill([...pts, ...back], color);
    }
}

/** Raguel the Sealed Helm: armour that went on giving orders after whoever wore it had left. */
const raguelBody: Parts = {
  ink: 0x15111a,
  back: [0xffeab0, 0.65],
  leg: [11.4, 11.2],
  arm: [10.4, 10.4],
  torso: 16.4,
  broad: 5,
  hips: 2.8,
  grip: -13,
  reach: [40, 1],
  frame: BIG,
  behind(s, j, p) {
    const [x, y] = j.chest;
    lights(s, x + 3, y + 1, p, true);
    lights(s, x - 4, y + 2, p, false);
    const e = edges({
      x: x - 3,
      y: y + 6,
      len: 36,
      angle: 7 + p.flow * 48,
      curl: p.flow * 18 - 2,
      wave: 7,
      phase: p.wave,
      wide: [9, 16],
    });
    drape(
      s,
      e,
      T.linen,
      folds(
        [0, 0.2, 2, 0.95],
        [0.2, 0.36, 4, 1],
        [0.36, 0.5, 2, 0.88],
        [0.5, 0.74, 3, 0.98],
        [0.74, 0.84, 1, 0.84],
        [0.84, 1, 3, 0.95],
      ),
    );
  },
  thigh(s) {
    s.carve('-3.4,-1.8 3.4,-2 4,4.4 2.6,11 -2.4,11 -4,4.4', T.gilt, { rim: 1.6, top: 5 });
    s.carve('-3.8,3 4.2,2.6 3.8,6.4 -3.4,6.8', T.silver, { rim: 1, top: 5 });
  },
  shin(s) {
    s.carve('-2.6,.6 3,.2 3.8,4.4 2.2,11 -2,11 -3.2,4.4', T.gilt, { rim: 1.5, top: 5 });
    s.score('1.6,1 2,4.6 1.2,10.4', T.gilt[5]);
    // Knees like the prow of a ship.
    s.carve('-3,-2.4 1.6,-4.6 6.8,-3 3.2,3.2 -2.6,2.6', T.silver, { as: 'ridge', top: 5 });
  },
  foot(s) {
    s.carve('-3,-1.6 1.6,-2 8.4,1 8.2,1.5 -3.2,1.5', T.gilt, { rim: 1, top: 5 });
    s.score('1.8,-1.6 1.6,1.2', T.gilt[1]);
    s.score('4.4,-.6 4.2,1.2', T.gilt[1]);
  },
  upperArm: (s) => s.carve('-2.6,-1.4 2.6,-1.4 2.6,10 -2.4,10', T.silver, { rim: 1.2 }),
  foreArm(s) {
    s.carve('-2.6,-.6 2.8,-1 3.6,3.4 2.2,9.8 -2,9.8 -3.4,3.8', T.gilt, { rim: 1.5, top: 5 });
    s.carve('-3,-2.4 2,-3 7,-7 4.4,1 2.4,2.6 -2.2,2.4', T.silver, { as: 'ridge', top: 5 });
  },
  hand(s) {
    s.carve('-2.2,-1.4 2.2,-1.8 3,1 1.6,3 -1.8,2.8 -2.6,.6', T.silver, { rim: 1 });
    s.score('-1,1.6 2.2,1.4', T.silver[1]);
  },
  chest(s) {
    s.carve('-4.4,8.6 4.6,8.6 5,15.6 -4.8,15.6', T.silver, { rim: 1 });
    s.carve(
      '-6.6,-3.4 ~-1,-5.6 3.4,-4 ~9.4,-1.6 8.6,4.4 ~7,9.2 3.8,11 -3.8,11.2 ~-7,7.6 -7.6,1.8',
      T.gilt,
      { rim: 2.6, top: 5 },
    );
    // Something was torn out of his breast. It still shines there.
    s.carve('1.4,-2 5.6,1.6 1.8,7.4 -2,1.8', T.silver, { as: 'ridge', top: 5 });
    s.fill('1.6,.2 3.6,1.8 1.8,4.8 0,1.9', 0xfbeab0);
    s.fill('1.7,1 2.6,1.9 1.8,3.4 .9,1.9', 0xffffff);
    s.score('-6,-1 -3,2.6 -4,8.6', T.gilt[1]);
    s.score('6.6,-.6 6.6,3.6 4,9.6', T.gilt[1]);
    s.carve('-4.6,11.6 5.2,11.6 5.6,14.6 -5,14.6', T.brass, { rim: 0.8, top: 5 });
    s.carve('-4,-5.6 3.6,-6 4.8,-2.8 -4.4,-2.2', T.silver, { rim: 1, top: 5 });
  },
  waist(s, j, p) {
    skirt(
      s,
      j,
      T.linen,
      15,
      folds(
        [0, 0.2, 2, 0.95],
        [0.2, 0.42, 4, 1],
        [0.42, 0.54, 2, 0.9],
        [0.54, 0.76, 4, 0.98],
        [0.76, 1, 3, 0.94],
      ),
      5.4,
    );
    // Plates that hang over it, one in front and one behind.
    for (const [x, turn] of [
      [-4.4, -8],
      [3.8, 10],
    ])
      s.at(j.hip[0] + x, j.hip[1] - 2, turn - p.flow * 30, () => {
        s.carve('-3.6,-1 3.6,-1 4.4,6 0,13 -4.4,6', T.gilt, { rim: 1.4, top: 5 });
        s.score('0,0 0,11', T.gilt[1]);
      });
  },
  head(s, p) {
    // A crest of rays, like the points of a crown that has grown.
    for (let i = 0; i < 7; i++) {
      const a = ((-172 + i * 20) * Math.PI) / 180;
      const l = 15 + (i % 2 ? 2 : 6) - Math.abs(i - 3) * 0.8;
      s.at(0, -5, (a * 180) / Math.PI, () =>
        s.carve([4, -1.5, l * 0.7, -1.3, l, 0, l * 0.7, 1.2, 4, 1.5], T.gilt, {
          as: 'ridge',
          top: 5,
        }),
      );
    }
    s.carve(
      '-5.4,2.6 -6.4,-3 ~-6.4,-11.6 0,-12.4 ~5.6,-12 6.6,-6.4 7.4,-1 5.6,3.6 2,7 -2,4',
      T.silver,
      { rim: 2.4, top: 5 },
    );
    // Where a face should be, one unbroken plate, closed with wax and strips of prayer.
    s.carve('.6,-10.6 6.2,-6.6 7.2,-1 5.4,3.6 2.2,6.4 .4,1', T.gilt, { as: 'ridge', top: 5 });
    s.score('.8,-3.6 6.8,-3.2', T.gilt[1]);
    s.score('3.4,-8 3.6,4.6', T.gilt[1]);
    s.dots('1.6,-4.6 5.8,-4.2 1.6,-2.4 5.8,-2', T.gilt[0]);
    for (const [x, y, turn] of [
      [5.2, 1.4, 12],
      [-0.4, 1.6, -6],
    ])
      s.at(x, y, turn + p.flow * 40, () => {
        s.carve('-1.3,0 1.3,0 1.5,7 .2,6 -1.1,7.6', T.linen, { rim: 0.5, top: 5 });
        s.score('-.6,2 .8,2', T.linen[1]);
        s.score('-.6,3.6 .8,3.6', T.linen[1]);
        oval(s, 0, 0, 1.7, 1.6, 0x7d2824);
        s.dots('-.5,-.5', 0xd87a58);
      });
    // Light leaks out at the seams.
    s.score('-1,3.4 -4,3', 0xffffff);
    s.score('.4,-10 .2,0', 0xfbeab0);
  },
  shoulder(s, far) {
    s.carve('-5,2 5.8,1.6 4.8,6.6 -4.2,7', T.silver, { rim: 1, lift: far ? -1 : 0, top: 5 });
    s.carve('-7.2,1.6 ~-7.4,-5.4 0,-6.4 ~7,-5.8 7.4,1 ~.4,4.4 -7.2,1.6', T.gilt, {
      rim: 2.2,
      top: 5,
    });
    // Two blades stand up from each.
    s.carve('-5,-4 -11.6,-13 -.6,-6', T.gilt, { as: 'ridge', top: 5 });
    s.carve('-1,-5.4 -4.6,-15 4,-5.6', T.gilt, { as: 'ridge', top: 5, lift: 1 });
    s.score('-6.4,1.2 .4,3.2 6.8,.8', T.gilt[1]);
  },
};
const raguelStance: Stance = {
  ...{ af: 14, ef: 64, ab: 34, eb: 60, wp: 8, two: 1, lean: 4, wing: 0.5 },
};
const raguel = foe(raguelStance, {
  ...raguelBody,
  weapon(s) {
    s.carve('-34,-.9 26,-.9 26,.9 -34,.9', T.leather, { rim: 0.6 });
    for (let x = -30; x < 24; x += 9)
      s.carve([x, -1.4, x + 2, -1.4, x + 2, 1.4, x, 1.4], T.gilt, { rim: 0.5, top: 5 });
    s.carve('-39,0 -34,-1.8 -33,0 -34,1.8', T.gilt, { as: 'ridge', top: 5 });
    // The head of the spear is the ray of a sun, with the sun behind it.
    for (let i = 0; i < 8; i++)
      s.at(25, 0, i * 45 + 22, () => s.carve('2,-1 7.4,0 2,1', T.gilt, { as: 'ridge', top: 5 }));
    oval(s, 25, 0, 3.6, 3.6, 0xc8983c);
    oval(s, 25, 0, 2.2, 2.2, 0xffffff);
    s.carve('27,-1.6 33,-4 50,0 33,4 27,1.6', T.silver, { as: 'ridge', top: 5 });
    s.line('30,0 47,0', 0xfbeab0);
  },
});
/** While his spear stands somewhere else. */
const raguelBare = foe(raguelStance, raguelBody);

export const FOES: Record<
  'grunt' | 'caster' | 'brute' | 'mourner' | 'boss' | 'boss2' | 'raguel' | 'raguelBare',
  Record<Faction, Body>
> = {
  grunt: { hell: imp, heaven: zealot },
  caster: { hell: cultist, heaven: archer },
  brute: { hell: ogre, heaven: golem },
  // Heaven alone has mourners.
  mourner: { hell: mourner, heaven: mourner },
  boss: { hell: moloch, heaven: justicar },
  boss2: { hell: vexa, heaven: seraphine },
  // Heaven alone has him.
  raguel: { hell: raguel, heaven: raguel },
  raguelBare: { hell: raguelBare, heaven: raguelBare },
};
