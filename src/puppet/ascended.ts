import type { Tones } from '../art/carve';
import { eye, lock, tabard } from './common';
import type { Cloth, Doll, Mood, Part } from './doll';
import { P } from './palette';

/**
 * The Ascended: someone who was carried up mid-battle and never asked why. Plate white as shell with
 * leaves of gold, hair like barley, wings a little too large, and a ring of thorns for a halo.
 */
export interface AscendedDress {
  plate: Tones;
  trim: Tones;
  cloth: Tones;
  under: Tones;
  hair: Tones;
  skin: Tones;
  feather: Tones;
  eye: Tones;
  light: Tones;
}

const thigh = (d: AscendedDress): Part => ({
  box: [-3, -2, 3.4, 8],
  paint(b) {
    b.form('-1.8,-1.4 1.8,-1.4 2,1.6 1.4,4.6 !1.2,7.2 !-1.1,7.2 -1.6,4.2 -2.1,1.4', d.under, {
      lift: -0.8,
    });
    b.form('!-1.9,.2 .4,-.6 !2.2,.1 2.4,2.4 1.8,4.4 .5,5.6 -1.1,4.6 -2,2.6', d.plate, {
      shade: 0.9,
    });
    b.trim('-1.8,2.8 -1,4.5 .5,5.3 1.7,4.2 2.3,2.4', d.trim, 0.24);
    b.stroke('.2,.6 .5,2.4 .4,4.4', d.trim[3], 0.16);
    b.stroke('.3,2 -.5,1.6 -.9,.9', d.trim[3], 0.14);
    b.stroke('.4,2 1.1,1.6 1.4,.9', d.trim[3], 0.14);
  },
});

const shin = (d: AscendedDress): Part => ({
  box: [-3, -3.4, 3.8, 8],
  paint(b) {
    b.form('!-1.5,-.4 1.3,-.6 1.8,1.8 1.2,4.4 !1,7 !-.9,7 -1.3,4.4 -2,2', d.plate, { shade: 0.9 });
    b.stroke('.6,1.4 .9,3 .5,6.4', d.plate[5], 0.3);
    b.trim('-1.2,5.9 .1,5.5 1.1,5.8', d.trim, 0.22);
    b.engrave('-1.3,1.8 -.5,3.2 -.9,4.8', d.plate, 0.14);
    // Three petals fold over the knee.
    b.form('!-1.7,-.1 -2.2,-1.6 !-1.6,-3 -.2,-1.8 !.2,.6', d.plate, { shade: 0.4 });
    b.form('!1.6,.2 2.7,-1.1 !2.9,-2.7 1.2,-1.9 !.2,.5', d.plate, { shade: 0.4 });
    b.form('!-1.3,-.4 -1,-1.9 !.5,-3.2 1.6,-1.8 1.8,-.3 !.4,1.7', d.plate, { shade: 0.6 });
    b.trim('-1.1,-.3 .4,1.4 1.6,-.3', d.trim, 0.2);
    b.gem(0.4, -1, 0.4, d.light, d.trim);
  },
});

const foot = (d: AscendedDress): Part => ({
  box: [-3, -2.6, 6, 2],
  paint(b) {
    b.form('!-1.5,-1.7 .9,-1.7 1.9,-.6 3.6,.3 !5.2,1.3 !-1.9,1.4 -2.1,.2', d.plate, { shade: 0.5 });
    b.stroke('1.6,-.6 2,.2 1.8,1.2', d.plate[1], 0.16);
    b.stroke('2.8,0 3.1,.6 3,1.2', d.plate[1], 0.16);
    b.trim('-1.6,-1.3 -.2,-1 1.1,-1.3', d.trim, 0.22);
    b.stroke('-1.7,1.15 1.4,1.1 4.8,1.2', d.trim[3], 0.24);
  },
});

const upper = (d: AscendedDress): Part => ({
  box: [-2.6, -2, 2.6, 6.4],
  paint(b) {
    b.form('-1.3,-1.2 1.2,-1.2 1.4,1.4 !1.1,5.5 !-1,5.5 -1.4,1.4', d.under, { lift: -0.5 });
    for (const y of [2, 3, 4]) b.stroke(`-1.3,${y} 0,${y + 0.35} 1.3,${y}`, d.under[1], 0.16);
  },
});

const fore = (d: AscendedDress): Part => ({
  box: [-3.8, -3.4, 3.2, 6.2],
  paint(b) {
    b.form('!-1.5,-.8 1.3,-1 1.9,1.2 1.3,3.6 !1.1,5.3 !-1.1,5.3 -1.4,3.4 -1.9,1.2', d.plate, {
      shade: 0.8,
    });
    // A feather of gold lies along the elbow.
    b.form('!1.4,.9 .4,-1.5 -1,-1.9 !-3.4,-3 -2.7,-1 !-1.4,1.5', d.trim, { shade: 0.5 });
    b.stroke('-2.9,-2.4 -1.4,-1 .8,.4', d.trim[1], 0.18);
    b.trim('-1.2,4.7 0,4.4 1.2,4.6', d.trim, 0.24);
    b.engrave('.5,1.8 .7,3 .3,4.2', d.plate, 0.14);
  },
});

const hand = (d: AscendedDress): Part => ({
  box: [-2.6, -2, 3, 3],
  paint(b) {
    b.form('!-1.2,-1 1.1,-1.1 1.8,.3 1.4,1.6 .3,2.1 -1,1.7 -1.6,.5', d.plate, { shade: 0.6 });
    for (const x of [-0.5, 0.3, 1])
      b.stroke(`${x},.3 ${x + 0.15},1.1 ${x - 0.1},1.8`, d.plate[1], 0.17);
    b.stroke('-1.1,-.5 .2,-.8 1.3,-.4', d.trim[3], 0.24);
  },
});

const shoulder = (d: AscendedDress): Part => ({
  box: [-6.4, -5.4, 4.6, 5.2],
  paint(b) {
    // A folded wing of steel: long feathers below, short ones above.
    for (const [x, y, deg, s] of [
      [-1.6, 0.6, 18, 1],
      [-0.4, 0.9, 6, 1.05],
      [0.9, 0.8, -8, 0.95],
    ])
      b.at(
        x,
        y,
        deg,
        () => {
          b.form('!-1,-.6 1,-.6 1.1,1.6 !0,3.7 -1.1,1.6', d.plate, { shade: 0.6 });
          b.stroke('0,-.2 .05,1.4 0,3', d.trim[3], 0.16);
        },
        s,
      );
    b.form('!-2.4,-1 -4,-1.9 !-6,-4.2 -3.2,-4 !-.8,-2.6', d.plate, { shade: 0.5 });
    b.form('!-1.6,-1.8 -2.6,-3.3 !-3.6,-5.2 -.8,-4.2 !.8,-2.4', d.plate, { shade: 0.5 });
    b.engrave('-2.6,-2.1 -3.7,-2.9 -5,-3.8', d.plate, 0.14);
    b.form('!-3.2,1 -3.2,-1.2 -1.7,-2.6 .2,-2.9 2.2,-2.1 !3.2,.5 1.7,1.1 0,1.3 -1.7,1.3', d.plate, {
      shade: 0.95,
      glint: 0.4,
    });
    b.trim('-3,.8 -1.7,1 0,1 1.7,.8 3,.3', d.trim, 0.3);
    for (const o of [
      '-.6,-.9 -1.5,-.3 -2.4,-.4',
      '-.5,-1.3 -1.2,-1.9 -2,-1.7',
      '.8,-1 1.5,-.4 2.4,-.5',
      '.7,-1.4 1.3,-1.8 1.9,-1.5',
    ])
      b.stroke(o, d.trim[3], 0.17);
    b.gem(0.1, -1, 0.48, d.light, d.trim);
  },
});

const tasset = (d: AscendedDress): Part => ({
  box: [-3.4, -1.8, 3.4, 7.6],
  paint(b) {
    b.form('!-1.8,-.8 1.7,-.9 2.5,1.8 2.2,4 !.4,6.9 -1.8,4.2 -2.4,2', d.plate, { shade: 0.9 });
    b.trim('-2.2,2.2 -1.7,4.1 .4,6.4 2,4 2.3,1.8', d.trim, 0.26);
    b.stroke('.1,-.4 .3,2.4 .4,5.2', d.trim[3], 0.18);
    for (const y of [1, 2.4, 3.7]) {
      b.stroke(`.3,${y + 0.5} -.6,${y} -1,${y - 0.9}`, d.trim[3], 0.15);
      b.stroke(`.35,${y + 0.5} 1.1,${y} 1.4,${y - 0.9}`, d.trim[3], 0.15);
    }
  },
});

const hips = (d: AscendedDress): Part => ({
  box: [-4, -4.6, 4.2, 3],
  paint(b) {
    b.form('!-1.8,-3.8 1.8,-3.8 2.1,-1.4 2.7,.8 1.2,2 -1.2,2 -2.6,.8 -2.2,-1.4', d.under, {
      lift: -0.4,
    });
    b.form('!-2.5,-1.4 0,-1 !2.6,-1.5 2.8,.1 0,.7 !-2.7,.2', d.trim, { shade: 0.45 });
    b.form('!.8,-2 2,-.9 !2.3,.2 1.4,1 !.8,2.1 .1,1 !-.6,.2 -.3,-.9', d.trim, { shade: 0.45 });
    b.gem(0.8, 0, 0.62, d.light);
  },
});

const chest = (d: AscendedDress): Part => ({
  box: [-6, -5.4, 6.4, 8],
  paint(b) {
    b.form('!-1.5,3.8 1.8,3.8 1.6,5.6 !1.8,7.4 !-1.8,7.4 -1.6,5.6', d.under, { lift: -0.4 });
    b.stroke('-1.4,5.2 0,5.6 1.6,5.1', d.under[1], 0.18);
    b.stroke('-1.5,6.4 0,6.8 1.7,6.3', d.under[1], 0.18);
    b.form(
      '!-2.6,-2 -.4,-2.6 !2.3,-2.2 3.9,-.4 4.3,1.5 3.4,3.4 !1.6,5.4 .2,4.8 !-1.4,5.2 -2.9,3.2 -3.7,.8 -3.5,-.8',
      d.plate,
      { shade: 1.35, glint: 0.42 },
    );
    b.stroke('2.6,-1.6 3.1,1 1.7,4.6', d.plate[5], 0.36);
    // Leaves of gold grow from the middle of the breast.
    b.stroke('1.3,-1.8 1.8,1 1.1,4.6', d.trim[3], 0.24);
    for (const [x, y] of [
      [1.6, 0],
      [1.7, 1.4],
      [1.5, 2.7],
    ]) {
      b.form(
        `!${x},${y + 0.5} ${x - 1.1},${y + 0.2} !${x - 2},${y - 0.9} ${x - 0.8},${y - 0.7}`,
        d.trim,
        { shade: 0.25, ink: 0.14 },
      );
      b.form(
        `!${x},${y + 0.5} ${x + 0.8},${y + 0.1} !${x + 1.4},${y - 0.9} ${x + 0.5},${y - 0.6}`,
        d.trim,
        { shade: 0.2, ink: 0.14 },
      );
    }
    b.gem(1.4, -1.4, 0.56, d.light, d.trim);
    b.glow(1.4, -1.4, 2, d.light[3], 0.4);
    b.trim('-3.5,-.6 -2.2,-1.1 -.2,-2 2.2,-1.9 3.8,-.4', d.trim, 0.28);
    b.trim('-1.5,4.9 .2,4.4 1.6,5', d.trim, 0.24);
    b.form('!-2.8,-1.8 -3.1,-3.2 !-2.7,-4.4 -1.2,-3.1 !.6,-2.7 2,-2.6 !2.4,-1.6 0,-1.2', d.plate, {
      shade: 0.5,
    });
    b.trim('-2.7,-4.1 -1.3,-2.9 .6,-2.5 2.2,-2.3', d.trim, 0.22);
  },
});

const head = (d: AscendedDress, mood: Mood): Part => ({
  box: [-7.4, -12.4, 7.4, 3],
  paint(b) {
    const { hair, skin, trim } = d;
    b.form('.8,-9 -2.4,-8.6 -4.3,-5.8 -4.1,-2.4 !-3.6,.8 -1.8,-.4 !-.6,-1.2 .6,-4', hair, {
      lift: -0.7,
      shade: 1.2,
    });
    b.form('!-1.1,-1.6 1.4,-1.4 !1.5,1.6 !-1,1.6', skin, { lift: -0.8, shade: 0.4 });
    b.form('!-1.4,-6 -1.2,-2.8 .1,-.9 !2.6,.4 3.6,-.6 4.2,-2.2 !4.4,-3.4 4.4,-5.6 2,-7.6', skin, {
      shade: 0.5,
      glint: 0,
      ink: 0.18,
    });
    b.form('-1.6,-3.9 -.9,-4.5 -.5,-3.4 -.9,-2.3 -1.6,-2.7', skin, {
      shade: 0.3,
      glint: 0,
      ink: 0.16,
    });
    b.gem(-1.1, -1.9, 0.26, d.light, trim);
    b.stroke('3.9,-2.7 !4.25,-2 3.8,-1.85', skin[1], 0.16, 0.8);
    b.flat('.6,-2.6 1.6,-2.4 1.5,-1.9 .5,-2', skin[2], 0.45);
    if (mood === 'fierce') {
      b.flat('!2.5,-1.1 3.2,-1.2 !3.7,-1.25 3.3,-.65 2.8,-.65', 0x7a2c34);
      b.flat('!2.6,-1.05 3.2,-1.15 !3.6,-1.2 3.2,-.95', 0xffffff);
    } else if (mood === 'hurt') b.stroke('2.5,-.9 3,-1.15 3.5,-.9', 0x7a2c34, 0.26);
    else b.stroke('2.5,-1.05 3.1,-.9 3.6,-1.15', 0xa04c4c, 0.2);
    eye(b, 1.35, -3.4, 1, mood, d.eye, hair[0]);
    eye(b, 3.7, -3.4, 0.62, mood, d.eye, hair[0]);
    // Two lines of gold run down from the eyes: grace that was wept.
    b.stroke('1.3,-2.6 1.2,-1.9 1.4,-1.2', trim[3], 0.17, 0.9);
    b.stroke('3.8,-2.6 3.75,-2.1 3.6,-1.6', trim[3], 0.15, 0.9);
    const brow =
      mood === 'hurt'
        ? [-4.5, -5.1, -5.2]
        : mood === 'fierce'
          ? [-5.1, -5, -4.4]
          : [-4.9, -5.1, -4.8];
    b.stroke(`0,${brow[0]} 1.2,${brow[1]} 2.3,${brow[2]}`, hair[1], 0.26);
    b.stroke(`3.3,${brow[2]} 3.9,${brow[1]} 4.3,${brow[0]}`, hair[1], 0.22);
    // Hair parted above the near eye, long in front of the ear.
    b.form(
      '!.6,-8.8 -1.4,-7.2 -2.1,-4.4 -1.7,-1.4 !-1.9,1.6 -.8,-.6 -.5,-3.2 -.2,-5.4 !1.4,-7.2',
      hair,
      { shade: 0.6 },
    );
    b.stroke('-.2,-7.4 -1.2,-5 -1.2,-1.4', hair[2], 0.17);
    b.form(
      '!1.2,-8.9 1,-7 1.9,-5.6 !3.4,-4.5 3.5,-5.6 !4.5,-4.2 !5,-2.4 5.1,-5.2 4.4,-7.6 !2.8,-9',
      hair,
      { shade: 0.5 },
    );
    b.stroke('2,-8.2 2.2,-6.9 3.1,-5.6', hair[2], 0.17);
    b.stroke('3.2,-8.2 4,-6.8 4.5,-5.2', hair[2], 0.17);
    b.form(
      '!3.6,-8.2 1.8,-9.9 -1.2,-9.9 -3.7,-8 -4.6,-5 !-4.4,-3.2 -3,-6.2 -.6,-7.8 !1.8,-8',
      hair,
      { shade: 0.7, glint: 0.5 },
    );
    b.stroke('-3.4,-6.6 -1.4,-8.4 1.2,-9', hair[5], 0.36, 0.75);
    // A thin circlet, and two small wings of gold at the temple.
    b.trim('-3.4,-6.5 -1,-7.6 1.8,-7.9 4.7,-6.9', trim, 0.26);
    b.form('!-1.6,-6.6 -3.4,-7.4 !-6,-10 -3.2,-9.6 !-.6,-7.8', trim, { shade: 0.4 });
    b.form('!-1.2,-7.2 -2.2,-8.8 !-3.6,-11.6 -1,-10 !.2,-7.8', trim, { shade: 0.4 });
    b.stroke('-1.8,-7 -3.2,-8.2 -5,-9.4', trim[1], 0.16);
    b.stroke('-1,-7.6 -1.8,-9.2 -3,-10.8', trim[1], 0.16);
    b.gem(-0.8, -7.3, 0.42, d.light, trim);
  },
});

/** One long feather, its quill at (0, 0) and its end far below. */
const feather = (t: Tones, long: number, half: number): Part => ({
  box: [-half - 0.6, -0.8, half + 0.6, long + 0.6],
  paint(b) {
    const l = long;
    const w = half;
    b.form(
      `!-.2,0 !.3,0 ${w * 0.8},${l * 0.22} ${w},${l * 0.6} !${w * 0.25},${l} ${-w * 0.7},${l * 0.82} ${-w},${l * 0.5} ${-w * 0.75},${l * 0.2}`,
      t,
      { shade: 0.55, glint: 0.26, ink: 0.17, rim: [0xffe6a8, 0.35] },
    );
    b.stroke(`0,.2 ${w * 0.18},${l * 0.5} ${w * 0.16},${l * 0.92}`, t[1], 0.17, 0.85);
    b.stroke(`${w * 0.5},${l * 0.66} ${w * 0.75},${l * 0.74}`, t[1], 0.15, 0.7);
    b.stroke(`${-w * 0.8},${l * 0.44} ${-w * 0.4},${l * 0.52}`, t[1], 0.15, 0.7);
  },
});

/** The halo: a thin ring with thorns, like a crown seen from below. */
const halo = (t: Tones): Part => ({
  box: [-12, -12, 12, 12],
  aura: [12, t[3], 0.5],
  paint(b) {
    const { g } = b;

    const ring = (r: number, w: number, c: number): void => {
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.lineWidth = w;
      g.strokeStyle = `#${c.toString(16).padStart(6, '0')}`;
      g.stroke();
    };
    for (let i = 0; i < 12; i++)
      b.at(0, 0, i * 30, () =>
        b.form(i % 3 ? '!-.4,-6 !.4,-6 !0,-7.3' : '!-.55,-6 !.55,-6 !0,-8.6', t, {
          shade: 0.1,
          glint: 0,
          ink: 0.14,
        }),
      );
    ring(6, 0.8, t[0]);
    ring(6, 0.5, t[3]);
    ring(6.08, 0.2, t[4]);
    ring(4.9, 0.36, t[0]);
    ring(4.9, 0.2, t[3]);
  },
});

/** A short cape that falls between the wings. */
const mantle = (d: AscendedDress): Cloth => ({
  spec: {
    beads: 8,
    length: 17,
    weight: 400,
    air: 2.8,
    stiff: [0.9, 0.16],
    pace: [2.5, 1.25],
    breeze: 6,
  },
  layer: 'back',
  root: (_j, p, on) => [on.chest(-1.8, 1.6), -18 - p.lean * 0.3],
  wide: (v) => 1.8 + 3.4 * v ** 0.9,
  ripple: 0.8,
  draw(r, flat) {
    const hem = [
      [-1, 0.88],
      [-0.6, 0.96],
      [-0.2, 1],
      [0.2, 0.97],
      [0.6, 0.99],
      [1, 0.9],
    ] as const;
    r.strip(-1, 1, hem);
    if (flat !== undefined) return r.fill(flat);
    const t = d.cloth;
    r.fill(t[2]);
    for (const [a, z, c, k] of [
      [-1, -0.6, 3, 1],
      [-0.9, -0.74, 4, 0.8],
      [-0.6, -0.4, 1, 1],
      [-0.4, 0.2, 3, 1],
      [-0.16, 0, 4, 0.6],
      [0.2, 0.4, 1, 1],
      [0.75, 1, 1, 1],
    ]) {
      r.strip(
        a,
        z,
        [
          [a, 0.94],
          [z, 0.95],
        ],
        0.02,
      );
      r.fill(t[c], k);
    }
    r.line(
      [
        [-0.94, 0.02],
        [-0.94, 0.5],
        [-0.93, 0.84],
        [-0.56, 0.91],
        [-0.18, 0.95],
        [0.2, 0.92],
        [0.58, 0.94],
        [0.94, 0.86],
      ],
      d.trim[3],
      0.32,
    );
    r.strip(-1, 1, hem);
    r.wash(t[0], 0.5, 0.35, -0.05);
    r.strip(-1, 1, hem);
    r.ink(t[0], 0.2);
  },
});

export const ASCENDED: AscendedDress = {
  plate: P.ivory,
  trim: P.gold,
  cloth: P.azure,
  under: P.linen,
  hair: P.goldhair,
  skin: P.skin,
  feather: P.ivory,
  eye: P.azure,
  light: P.grace,
};

/** Gilded once, and robbed of half of it. Crimson for the martyrs. */
export const MARTYR: AscendedDress = {
  ...ASCENDED,
  plate: P.dusk,
  trim: P.gold,
  cloth: P.crimson,
  hair: P.auburn,
  eye: P.jade,
};

export const ascended = (d: AscendedDress): Omit<Doll, 'id' | 'actor' | 'weapon'> => {
  const heads = new Map<Mood, Part>();
  return {
    leg: [6.7, 6.7],
    arm: [5.2, 5],
    torso: 8.4,
    broad: 1.5,
    hips: 0.9,
    ink: 0x15142a,
    back: [0xffe6a8, 0.55],
    limbs: {
      thigh: thigh(d),
      shin: shin(d),
      foot: foot(d),
      upper: upper(d),
      fore: fore(d),
      hand: hand(d),
      shoulder: shoulder(d),
      tasset: tasset(d),
      quill: feather(d.feather, 15, 1.5),
      down: feather(d.feather, 7, 1.35),
    },
    chest: chest(d),
    hips2: hips(d),
    head: (m) => {
      let h = heads.get(m);
      if (!h) heads.set(m, (h = head(d, m)));
      return h;
    },
    halo: { part: halo(d.light), at: [-0.8, -5.6], turn: 9 },
    winged: [-1.6, 1.2],
    cloths: [
      mantle(d),
      lock(d.hair, -2.6, -4.6, 16, 1.45, -16, -1),
      lock(d.hair, -3.2, -6, 14.5, 1.5, -30, 0),
      lock(d.hair, -3.4, -4.6, 12, 1.2, -24, -0.4),
      lock(d.hair, -2.4, -3.2, 9.5, 1, -10, 0),
      tabard(d.cloth, d.trim),
    ],
  };
};
