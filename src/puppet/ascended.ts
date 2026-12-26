import type { Tones } from '../art/carve';
import { mail, plume, rag, sized } from './common';
import type { Cloth, Doll, Mood, Part } from './doll';
import { P } from './palette';

/**
 * The Ascended: a saint in armour. Tall and narrow in pale plate, a mask of gold where a face was,
 * a hood against the light, and a halo that cracked when they were carried up.
 */
export interface AscendedDress {
  plate: Tones;
  trim: Tones;
  cloth: Tones;
  hood: Tones;
  hair: Tones;
  feather: Tones;
  light: Tones;
}

const thigh = (d: AscendedDress): Part => ({
  box: [-2.2, -2, 2.4, 8.6],
  paint(b) {
    mail(b, '-1.35,-1.4 1.3,-1.4 1.4,1.8 .95,5 !.75,8.2 !-.75,8.2 -1,5 -1.45,1.6');
    b.form('!-1.3,.8 .1,.2 !1.4,.7 1.4,3 1,5 .1,6.8 -1,5 -1.4,2.8', d.plate, { shade: 0.6 });
    b.stroke('.45,.9 .65,3.2 .3,6.2', d.plate[5], 0.16, 0.8);
    b.stroke('-1.2,1.1 .1,.55 1.3,1', d.trim[3], 0.13);
    b.stroke('-1,4.8 .1,6.5 .95,4.8', d.trim[3], 0.13);
    b.stroke('-.2,1.6 -.4,3 .1,4.4', d.trim[3], 0.08, 0.8);
  },
});

const shin = (d: AscendedDress): Part => ({
  box: [-2, -3, 2.4, 8.4],
  paint(b) {
    b.form('!-.9,-.3 .95,-.3 1.2,1.6 .9,4.4 !.65,7.6 !-.6,7.6 -.9,4.8 -1.4,2.3', d.plate, {
      shade: 0.6,
    });
    b.stroke('.4,1 .6,3 .2,7.2', d.plate[5], 0.15, 0.85);
    b.stroke('-.85,6.6 0,6.35 .75,6.55', d.trim[3], 0.14);
    b.stroke('-.6,2 -.35,3.6 -.5,5.4', d.trim[3], 0.08, 0.8);
    // The knee rises to a point, like the door of a chapel.
    b.form('!-1.05,.6 -1.15,-.8 !.2,-2.7 1.4,-.9 !1.15,.8 .1,1.5', d.plate, { shade: 0.5 });
    b.stroke('-.95,.3 -.95,-.7 .2,-2.2 1.2,-.8 1,.5', d.trim[3], 0.12);
    b.stroke('.2,-1.8 .3,-.4 .1,1.1', d.plate[5], 0.1, 0.8);
  },
});

const foot = (d: AscendedDress): Part => ({
  box: [-2, -2, 5, 1.9],
  paint(b) {
    b.form('!-.6,-1.3 .46,-1.4 1.05,-.4 2.3,.6 !4.4,1.38 !-.7,1.4 !-1.05,1.1 -.9,.2', d.plate, {
      shade: 0.45,
    });
    for (const o of ['.7,-1 1,-.2 .7,1.2', '1.6,-.1 1.9,.5 1.7,1.3'])
      b.stroke(o, d.plate[0], 0.11, 0.8);
    b.stroke('-1,1.2 1.6,1.15 4.2,1.28', d.trim[3], 0.12);
  },
});

const upper = (d: AscendedDress): Part => ({
  box: [-1.8, -1.6, 1.8, 6.4],
  paint(b) {
    mail(b, '-.9,-1 .9,-1 1,1.6 !.7,6 !-.7,6 -.95,1.6');
    b.form('!-.95,1.8 0,1.5 !1,1.8 .95,3.2 !.75,4.8 0,5.1 !-.8,4.8 -.95,3.2', d.plate, {
      shade: 0.45,
    });
    b.stroke('-.75,4.5 0,4.75 .7,4.5', d.trim[3], 0.11);
  },
});

const fore = (d: AscendedDress): Part => ({
  box: [-2.6, -2.2, 1.9, 6.4],
  paint(b) {
    mail(b, '-.7,-.6 .7,-.6 .75,1.4 !-.75,1.4');
    b.form('!-.9,.6 0,.3 !.95,.5 1,1.7 .7,4 !.9,5.6 !-.8,5.7 -.7,4 -1.05,1.8', d.plate, {
      shade: 0.5,
    });
    b.stroke('.35,.9 .4,2.6 .2,5', d.plate[5], 0.13, 0.85);
    b.stroke('-.75,5.2 0,4.95 .85,5.1', d.trim[3], 0.14);
    b.stroke('-.8,.95 0,.7 .85,.85', d.trim[3], 0.11);
    b.form('!.85,.4 .8,-.7 -.1,-1.2 -1.1,-.9 !-2,.1 -1.1,.7 !-.2,1', d.plate, { shade: 0.35 });
    b.stroke('-1.6,0 -.9,-.6 .5,-.7', d.trim[3], 0.1);
  },
});

const hand = (d: AscendedDress): Part => ({
  box: [-1.6, -1.2, 1.9, 2.5],
  paint(b) {
    b.form('!-.7,-.5 .7,-.6 1.1,.5 .9,1.5 .2,1.85 -.7,1.5 -.95,.5', d.plate, { shade: 0.4 });
    for (const x of [-0.3, 0.2, 0.6])
      b.stroke(`${x},.4 ${x + 0.08},1 ${x - 0.08},1.65`, d.plate[0], 0.11, 0.8);
  },
});

const shoulder = (d: AscendedDress): Part => ({
  box: [-3, -2.8, 2.8, 4.4],
  paint(b) {
    // Three feathers of steel lie over one another down the arm.
    b.form('!-1.2,1.2 1.25,1.1 1,2.8 !-.1,4 -1.1,2.8', d.plate, { shade: 0.4, lift: -0.4 });
    b.stroke('-1,2.7 -.1,3.7 .95,2.7', d.trim[3], 0.1);
    b.form('!-1.55,.2 1.55,.1 1.3,1.7 !0,2.9 -1.4,1.8', d.plate, { shade: 0.4, lift: -0.2 });
    b.stroke('-1.3,1.7 0,2.6 1.25,1.6', d.trim[3], 0.1);
    b.form('!-1.95,.6 -1.9,-.8 -.8,-1.9 .7,-1.8 1.7,-.8 !1.9,.5 0,1.6', d.plate, { shade: 0.6 });
    b.stroke('-1.8,.45 0,1.35 1.75,.35', d.trim[3], 0.14);
    b.stroke('-1,-1.2 .2,-1.5 1.2,-.8', d.plate[5], 0.16, 0.8);
    b.stroke('-.9,.3 -.6,-.6 .1,-1', d.trim[3], 0.08, 0.8);
    b.stroke('.9,.3 .7,-.5 .1,-1', d.trim[3], 0.08, 0.8);
  },
});

const tasset = (d: AscendedDress): Part => ({
  box: [-2.2, -1.2, 2.3, 6],
  paint(b) {
    b.form('!-1.1,-.6 1.1,-.7 1.5,1.4 1.35,3.4 !.1,5.4 -1.3,3.5 -1.45,1.5', d.plate, {
      shade: 0.6,
    });
    b.stroke('-1.2,1.6 -1.1,3.3 .1,4.95 1.15,3.2 1.25,1.4', d.trim[3], 0.13);
    b.stroke('.05,-.2 .15,2 .1,4.2', d.trim[3], 0.08, 0.8);
  },
});

const hips = (d: AscendedDress): Part => ({
  box: [-2.6, -4.4, 2.8, 2.6],
  paint(b) {
    mail(b, '!-1.25,-3.8 1.35,-3.8 1.5,-1.2 1.8,.9 .6,1.8 -.8,1.8 -1.75,.8 -1.5,-1.2');
    b.form('!-1.6,-1.1 0,-.8 !1.7,-1.2 1.75,-.2 0,.2 !-1.65,-.1', d.trim, { shade: 0.25 });
    b.form('!.65,-1.6 1.35,-.6 !.75,.7 !.05,-.5', d.trim, { shade: 0.2 });
    b.gem(0.7, -0.5, 0.24, d.light);
  },
});

const chest = (d: AscendedDress): Part => ({
  box: [-3.8, -3.4, 3.9, 9.6],
  paint(b) {
    for (const [y, w] of [
      [7.2, 1.6],
      [6, 1.42],
      [4.9, 1.32],
    ]) {
      b.form(
        `!${-w},${y - 0.3} 0,${y} !${w},${y - 0.4} !${w + 0.16},${y + 1.3} 0,${y + 1.7} !${-w - 0.14},${y + 1.4}`,
        d.plate,
        { shade: 0.35, lift: -0.3 },
      );
      b.stroke(`${-w},${y + 1.2} 0,${y + 1.45} ${w},${y + 1.1}`, d.trim[3], 0.08, 0.8);
    }
    b.form(
      '!-1.85,-1.3 0,-1.8 !1.85,-1.4 2.65,0 2.85,1.7 2.3,3.6 !1.3,5.6 .2,5.3 !-1.2,5.4 -2,3.6 -2.4,1.5 -2.3,-.1',
      d.plate,
      { shade: 1.05, glint: 0.32 },
    );
    // A tree of gold, laid into the breast.
    b.stroke('.7,5 .9,2.6 1,.2 .9,-1.1', d.trim[3], 0.15);
    for (const o of [
      '.95,2.4 .1,1.6 -.6,.5',
      '.95,1.3 .3,.6 -.1,-.4',
      '.95,2.4 1.7,1.7 2.2,.7',
      '1,1.3 1.5,.6 1.7,-.2',
      '.85,3.6 0,3 -1,2.2',
      '.85,3.6 1.5,3 2.2,2.4',
      '.1,1.6 -.5,1.6 -1.2,1.1',
      '1.7,1.7 2.1,1.7 2.5,1.3',
    ])
      b.stroke(o, d.trim[3], 0.1, 0.9);
    b.stroke('1.4,-1.2 2.2,1.2 1.1,5', d.plate[5], 0.17, 0.75);
    b.form('!-1.25,-1 -1.05,-2.6 .3,-2.3 !1.5,-2.5 !1.7,-1 .2,-.7', d.plate, { shade: 0.5 });
    b.stroke('-1,-2.3 .3,-2.05 1.45,-2.25', d.trim[3], 0.13);
    // The hood spreads over the shoulders.
    b.form(
      '!-2.7,.5 -2.6,-1.1 -1.2,-2.3 .4,-1.9 1.8,-2 !2.5,-.7 1.5,.1 !.9,1 0,.2 -1.2,.9 !-1.9,1.9',
      d.hood,
      { shade: 0.8, glint: 0.2 },
    );
    b.stroke('-2.3,-.3 -.8,-.8 1.7,-1', d.hood[1], 0.2, 0.7);
    b.stroke('-2.1,.7 -1,-.1 .8,-.3', d.hood[1], 0.16, 0.6);
    b.stroke('-2.4,.6 -1.8,1.5 -1,.7 0,0 .9,.8 1.6,-.1 2.3,-.7', d.trim[3], 0.1, 0.8);
  },
});

const head = (d: AscendedDress, mood: Mood): Part => ({
  box: [-3.6, -6.4, 3.4, 2],
  paint(b) {
    const { trim, hood, light } = d;
    // The mask: long, calm, and without a mouth.
    b.form('!-.5,-3.8 1.2,-4.1 2.05,-2.9 2.2,-1.5 1.75,.2 !1,1.4 .1,.7 !-.8,-1', trim, {
      shade: 0.6,
      glint: 0.26,
      lift: 0.2,
    });
    b.stroke('1.5,-2.5 !2.45,-.9 1.7,-.6', trim[4], 0.14, 0.9);
    b.stroke('1.1,-3.9 1.7,-2.4 1.6,-.7 1,1', trim[5], 0.11, 0.7);
    const wide = { calm: 0.24, shut: 0.12, fierce: 0.34, hurt: 0.16 }[mood];
    b.stroke('.2,-1.95 .8,-2.1 1.35,-1.8', trim[0], wide + 0.1, 1, 0.3);
    b.stroke('1.8,-1.85 2,-1.95 2.2,-1.8', trim[0], wide + 0.06, 1, 0.3);
    if (mood === 'fierce') {
      b.stroke('.4,-1.95 .8,-2.05 1.2,-1.85', light[4], 0.16);
      b.glow(0.9, -1.9, 1.3, light[3], 0.6);
    }
    // Grace ran down it once and set.
    b.stroke('.75,-1.6 .7,-.7 .9,.3', trim[1], 0.12, 0.9);
    b.stroke('.4,.1 .8,.3 1.3,.1', trim[1], 0.1, 0.7);
    // The hood comes forward to a point over the brow.
    b.form(
      '!-1.6,1.3 -2.3,-1 -2.2,-3.2 -1,-5 .5,-5.6 !2.4,-4.8 !1.3,-4.1 .3,-3.5 -.3,-2 -.1,-.2 !.4,1.3 -.6,1.7',
      hood,
      { shade: 0.9, glint: 0.26 },
    );
    b.stroke('2.2,-4.75 1.2,-4.15 .25,-3.5 -.35,-2 -.15,-.2 .3,1.2', trim[3], 0.13);
    b.stroke('-1.9,-1 -1.7,-3 -.4,-4.6', hood[1], 0.22, 0.6);
    b.stroke('-1.2,-.2 -1.2,-2.4 -.2,-3.9', hood[1], 0.16, 0.6);
    b.stroke('-1.5,-3.9 -.4,-5 1.1,-5.1', hood[4], 0.16, 0.8);
    b.gem(0.75, -4.2, 0.13, light);
    b.gem(-0.05, -3.4, 0.13, light);
  },
});

/** One long feather, its quill at (0, 0) and its end far below. Some lost part of their vane. */
const feather = (t: Tones, long: number, half: number): Part => ({
  box: [-half - 0.6, -0.8, half + 0.6, long + 0.6],
  clean: true,
  paint(b) {
    const l = long;
    const w = half;
    const vane = `!-.1,0 !.16,0 ${w * 0.7},${l * 0.16} ${w},${l * 0.5} ${w * 0.9},${l * 0.78} !${w * 0.1},${l} ${-w * 0.7},${l * 0.84} !${-w * 0.95},${l * 0.6} !${-w * 0.6},${l * 0.58} ${-w},${l * 0.36} ${-w * 0.6},${l * 0.14}`;
    b.form(vane, t, { shade: 0.3, glint: 0.12, ink: 0.04, rim: [0xffe2a8, 0.16], lift: 0.2 });
    // Dark where others lie over it, pale toward its end.
    b.veil(vane, t[0], 0.75, [0, l * 0.55], [0, -l * 0.1]);
    b.veil(vane, t[4], 0.4, [0, l * 0.6], [0, l * 1.05]);
    b.stroke(`0,.2 ${w * 0.16},${l * 0.5} ${w * 0.1},${l * 0.95}`, t[4], 0.09, 0.6);
    for (const v of [0.3, 0.42, 0.54, 0.66, 0.78]) {
      const o = (s: number): string =>
        `${w * 0.1},${l * v} ${w * 0.45 * s},${l * (v + 0.05)} ${w * 0.85 * s},${l * (v + 0.12)}`;
      b.stroke(o(1), t[1], 0.07, 0.45);
      b.stroke(o(-1), t[1], 0.07, 0.45);
    }
  },
});

/** The halo: a thin ring with rays, cracked open at one place. */
const halo = (t: Tones, trim: Tones): Part => ({
  box: [-10, -10, 10, 10],
  clean: true,
  aura: [9, t[3], 0.32],
  paint(b) {
    const { g } = b;
    const ring = (r: number, w: number, c: number, from: number, to: number): void => {
      g.beginPath();
      g.arc(0, 0, r, from, to);
      g.lineWidth = w;
      g.strokeStyle = `#${c.toString(16).padStart(6, '0')}`;
      g.stroke();
    };
    const [from, to] = [-2.1, 3.8];
    for (let i = 0; i < 24; i++) {
      const a = i * 15;
      const rad = ((a - 90) * Math.PI) / 180;
      const turn = (((rad - from) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      if (turn > to - from) continue;
      const long = i % 6 === 0 ? 8.4 : i % 2 ? 6 : 6.9;
      b.at(0, 0, a, () =>
        b.form(`!-.13,-5.1 !.13,-5.1 !0,${-long}`, t, { shade: 0, glint: 0, ink: 0.05 }),
      );
    }
    ring(5, 0.36, trim[0], from, to);
    ring(5, 0.24, t[3], from, to);
    ring(5.04, 0.09, t[5], from, to);
    ring(4.35, 0.12, t[2], from + 0.2, to - 0.3);
  },
});

const HEM = [
  [-1, 0.86],
  [-0.8, 0.95],
  [-0.62, 0.9],
  [-0.4, 0.99],
  [-0.2, 0.9],
  [-0.05, 0.97],
  [0.2, 1],
  [0.4, 0.88],
  [0.55, 0.96],
  [0.8, 0.9],
  [1, 0.84],
] as const;

const robe = (
  t: Tones,
  trim: number,
  layer: 'back' | 'front',
  x: number,
  long: number,
  half: number,
  deg: number,
): Cloth => ({
  spec: {
    beads: 8,
    length: long,
    weight: 400,
    air: 1.7,
    stiff: [1.3, 0.2],
    pace: [3, 1.6],
    breeze: 4,
  },
  layer,
  root: (j, p) => [
    [j.hip[0] + x, j.hip[1] - 0.4],
    deg + (layer === 'front' ? Math.max(0, Math.max(p.lf, p.lb) - 14) * 0.45 : -p.lean * 0.2),
  ],
  wide: (v) => half * (0.75 + 0.7 * v),
  ripple: 0.45,
  draw: rag(t, t, HEM, trim),
});

const mantle = (d: AscendedDress): Cloth => ({
  spec: {
    beads: 9,
    length: 20,
    weight: 400,
    air: 2.7,
    stiff: [0.8, 0.12],
    pace: [2.4, 1.15],
    breeze: 6,
  },
  layer: 'back',
  root: (_j, p, on) => [on.chest(-1.1, -0.6), -12 - p.lean * 0.3],
  wide: (v) => 1.3 + 2.5 * v ** 0.9,
  ripple: 0.7,
  draw: rag(d.cloth, d.cloth, HEM, d.trim[2]),
});

export const ASCENDED: AscendedDress = {
  plate: P.pale,
  trim: P.brass,
  cloth: P.slate,
  hood: P.sackcloth,
  hair: P.sackcloth,
  feather: P.pale,
  light: P.grace,
};

/** One who bled for it. The gold went, and the cloth never came clean. */
export const MARTYR: AscendedDress = {
  ...ASCENDED,
  plate: P.driftwood,
  cloth: P.oxblood,
  hood: P.oxblood,
  hair: P.driftwood,
  feather: P.driftwood,
};

export const ascended = (d: AscendedDress): Omit<Doll, 'id' | 'actor' | 'weapon'> => {
  const heads = new Map<Mood, Part>();
  return {
    leg: [8.4, 8.2],
    arm: [5.6, 5.4],
    torso: 8.6,
    broad: 1.45,
    hips: 0.75,
    ink: 0x07070a,
    back: [0xffe2a8, 0.42],
    wear: [0.6, [0x1a1610, 0xf4ead0]],
    limbs: {
      thigh: sized(thigh(d), 1, 1.06),
      shin: sized(shin(d), 0.95, 1.1),
      foot: foot(d),
      upper: upper(d),
      fore: fore(d),
      hand: hand(d),
      shoulder: shoulder(d),
      tasset: tasset(d),
      quill: feather(d.feather, 17, 0.85),
      down: feather(d.feather, 7.5, 0.72),
    },
    chest: chest(d),
    hips2: hips(d),
    head: (m) => {
      let h = heads.get(m);
      if (!h) heads.set(m, (h = sized(head(d, m), 0.8)));
      return h;
    },
    halo: { part: halo(d.light, d.trim), at: [-0.4, -2.4], turn: 4 },
    winged: [-1.2, 1],
    cloths: [
      mantle(d),
      robe(d.hood, d.trim[2], 'back', -0.7, 13, 1.7, -5),
      plume(d.hair, -1.3, 0.2, 13, 0.5, -16, 0.4),
      robe(d.hood, d.trim[3], 'front', 0.7, 12.5, 1.15, 0),
    ],
  };
};
