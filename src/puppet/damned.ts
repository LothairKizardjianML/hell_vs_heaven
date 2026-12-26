import type { Tones } from '../art/carve';
import { mail, plume, rag, sized } from './common';
import type { Cloth, Doll, Mood, Part } from './doll';
import { P } from './palette';

/**
 * The Damned: a knight who swore to a king that burned. Thin as a blade in blackened plate, a helm
 * that closed over him and never opened again, and a crown of thorns driven through the steel.
 */
export interface DamnedDress {
  plate: Tones;
  trim: Tones;
  cloth: Tones;
  wrap: Tones;
  horn: Tones;
  fire: Tones;
}

const thigh = (d: DamnedDress): Part => ({
  box: [-2.2, -2, 2.4, 8.6],
  paint(b) {
    mail(b, '-1.4,-1.4 1.35,-1.4 1.45,1.8 1,5 !.8,8.2 !-.8,8.2 -1.05,5 -1.5,1.6');
    b.form('!-1.35,.9 .2,.4 !1.5,.8 1.4,3 1,5.4 !.85,6.9 !-.85,6.9 -1.05,5 -1.45,2.8', d.plate, {
      shade: 0.6,
    });
    b.stroke('.5,1 .65,3.4 .35,6.6', d.plate[4], 0.16, 0.8);
    b.engrave('-1.3,2.4 0,3 1.35,2.3', d.plate, 0.12);
    b.trim('-1.25,1 .2,.6 1.4,.95', d.trim, 0.13);
  },
});

const shin = (d: DamnedDress): Part => ({
  box: [-2.8, -2.6, 2.8, 8.4],
  paint(b) {
    b.form('!-.95,-.3 1,-.3 1.3,1.6 .95,4.4 !.7,7.6 !-.65,7.6 -.95,4.8 -1.5,2.3', d.plate, {
      shade: 0.6,
    });
    // The shinbone of the plate, sharp as a keel.
    b.stroke('.55,1 .75,3 .3,7.4', d.plate[5], 0.15, 0.75);
    b.stroke('-.8,1.8 -.5,4 -.35,7', d.plate[0], 0.14, 0.7);
    b.trim('-.85,6.5 0,6.25 .8,6.45', d.trim, 0.12);
    b.form('!-.9,-.9 !-2.3,-1.9 !-1.1,.6', d.plate, { shade: 0.3 });
    b.form('!-1.15,.5 -1.1,-.9 .1,-1.6 !2.1,-1.5 1.7,-.2 !1.15,1.3 0,1.5', d.plate, {
      shade: 0.5,
    });
    b.stroke('-.8,-.6 .3,-1.1 1.6,-1.2', d.plate[5], 0.12, 0.7);
  },
});

const foot = (d: DamnedDress): Part => ({
  box: [-2, -2, 5.4, 1.9],
  paint(b) {
    b.form('!-.62,-1.3 .5,-1.4 1.1,-.4 2.4,.6 !4.8,1.38 !-.75,1.4 !-1.1,1.1 -.95,.2', d.plate, {
      shade: 0.45,
    });
    for (const o of ['.7,-1 1,-.2 .7,1.2', '1.5,-.2 1.8,.4 1.6,1.3', '2.4,.4 2.6,.8 2.5,1.3'])
      b.stroke(o, d.plate[0], 0.13, 0.9);
    b.stroke('.9,-1 1.9,.1 3.4,.8', d.plate[4], 0.12, 0.7);
  },
});

const upper = (d: DamnedDress): Part => ({
  box: [-1.8, -1.6, 1.8, 6.4],
  paint(b) {
    mail(b, '-.95,-1 .95,-1 1.05,1.6 !.75,6 !-.75,6 -1,1.6');
    b.form('!-1,1.6 0,1.4 !1.05,1.6 1,3.2 !.8,4.9 0,5.1 !-.85,4.9 -1,3.2', d.plate, {
      shade: 0.45,
    });
    b.stroke('.4,1.8 .5,3.2 .3,4.8', d.plate[4], 0.13, 0.75);
  },
});

const fore = (d: DamnedDress): Part => ({
  box: [-3.4, -2.2, 1.9, 6.4],
  paint(b) {
    mail(b, '-.75,-.6 .75,-.6 .8,1.4 !-.8,1.4');
    b.form('!-.95,.6 0,.3 !1,.5 1.1,1.7 .75,4 !.95,5.7 !-.85,5.8 -.75,4 -1.15,1.8', d.plate, {
      shade: 0.5,
    });
    b.stroke('.45,.9 .5,2.6 .3,5', d.plate[5], 0.13, 0.75);
    b.trim('-.75,4.7 0,4.5 .8,4.6', d.trim, 0.11);
    // A single thorn at the elbow.
    b.form('!.95,.3 .7,-.9 -.3,-1.2 !-3,-1.7 -1.5,-.2 !-.7,.9', d.plate, { shade: 0.35 });
  },
});

const hand = (d: DamnedDress): Part => ({
  box: [-1.6, -1.2, 1.9, 2.5],
  paint(b) {
    b.form('!-.75,-.5 .75,-.6 1.15,.5 .95,1.5 .2,1.9 -.75,1.5 -1,.5', d.plate, { shade: 0.4 });
    for (const x of [-0.3, 0.2, 0.65])
      b.stroke(`${x},.4 ${x + 0.08},1 ${x - 0.08},1.7`, d.plate[0], 0.12, 0.9);
    b.stroke('-.5,-.2 .3,-.3 .9,.3', d.plate[4], 0.12, 0.8);
  },
});

const shoulder = (d: DamnedDress): Part => ({
  box: [-4.6, -4.8, 2.8, 3.9],
  paint(b) {
    b.form('!-1.35,1.2 1.35,1.1 !1.15,3 0,3.3 !-1.3,3.1', d.plate, { shade: 0.4, lift: -0.3 });
    b.form('!-1.65,.3 1.65,.2 !1.45,1.9 0,2.2 !-1.6,2.1', d.plate, { shade: 0.4 });
    b.trim('-1.45,1.9 0,1.95 1.35,1.7', d.trim, 0.1);
    // Its upper edge was drawn out into a wing, as if the steel had tried to leave.
    b.form('!-1.5,-.7 -2.4,-1.9 !-4.1,-4.3 -1.9,-3 !.1,-1.7', d.plate, { shade: 0.4 });
    b.form('!-2,.8 -2,-.8 -.8,-1.9 .7,-1.8 1.7,-.9 !1.95,.6 0,1', d.plate, { shade: 0.6 });
    b.trim('-1.85,.6 0,.8 1.8,.4', d.trim, 0.12);
    b.stroke('-1.1,-1.2 .2,-1.5 1.3,-.8', d.plate[5], 0.15, 0.7);
    b.engrave('-1.3,-.2 0,-.6 1.3,-.3', d.plate, 0.11);
  },
});

const tasset = (d: DamnedDress): Part => ({
  box: [-2.2, -1.2, 2.3, 5.6],
  paint(b) {
    b.form('!-1.1,-.6 1.1,-.7 !1.45,1.2 0,1.6 !-1.4,1.3', d.plate, { shade: 0.4 });
    b.form('!-1.35,1 1.4,.9 !1.6,2.7 0,3.1 !-1.5,2.8', d.plate, { shade: 0.4 });
    b.form('!-1.45,2.5 1.5,2.4 1.5,3.7 !.2,5.1 -1.3,3.9', d.plate, { shade: 0.5 });
    b.trim('-1.3,3.7 .2,4.8 1.4,3.5', d.trim, 0.12);
  },
});

const hips = (d: DamnedDress): Part => ({
  box: [-2.6, -4.4, 2.8, 2.4],
  paint(b) {
    mail(b, '!-1.3,-3.8 1.4,-3.8 1.6,-1.2 1.9,.9 .6,1.8 -.8,1.8 -1.85,.8 -1.55,-1.2');
    b.form('!-1.65,-1.2 0,-.9 !1.8,-1.3 1.85,-.2 0,.2 !-1.75,-.1', P.leather, { shade: 0.3 });
    b.form('!.3,-1.3 1.2,-1.4 !1.4,-.1 !.4,.1', d.trim, { shade: 0.2 });
    b.stroke('-1.4,-.7 -.4,-.5 .4,-.6', P.leather[4], 0.1, 0.6);
  },
});

const chest = (d: DamnedDress): Part => ({
  box: [-3.8, -3.4, 3.9, 9.6],
  paint(b) {
    // Lames over the belly, one under another.
    for (const [y, w] of [
      [7.2, 1.65],
      [6, 1.5],
      [4.9, 1.4],
    ])
      b.form(
        `!${-w},${y - 0.3} 0,${y} !${w},${y - 0.4} !${w + 0.18},${y + 1.3} 0,${y + 1.7} !${-w - 0.15},${y + 1.4}`,
        d.plate,
        { shade: 0.35, lift: -0.2 },
      );
    b.form(
      '!-1.9,-1.3 0,-1.8 !1.9,-1.4 2.75,0 2.95,1.8 2.4,3.7 !1.35,5.7 .2,5.4 !-1.25,5.5 -2.1,3.6 -2.5,1.5 -2.4,-.1',
      d.plate,
      { shade: 1.1, glint: 0.32 },
    );
    // The keel of the breastplate.
    b.stroke('1.1,-1.3 1.75,1.4 .75,5.3', d.plate[5], 0.2, 0.8);
    b.stroke('1.3,-1.2 2,1.4 1,5.2', d.plate[0], 0.24, 0.55);
    b.engrave('-2,.6 -.6,1.8 1,2.1', d.plate, 0.12);
    b.engrave('-1.9,2 -.6,3.1 .8,3.4', d.plate, 0.12);
    // What burns in there shows where the steel split.
    b.glow(0.2, 2.6, 2, d.fire[2], 0.4);
    b.stroke('!-.3,1.2 !.1,2 !-.3,2.7 !.2,3.6 !0,4.3', d.fire[1], 0.3);
    b.stroke('!-.3,1.2 !.1,2 !-.3,2.7 !.2,3.6 !0,4.3', d.fire[4], 0.13);
    b.stroke('!.1,2 !.7,2.3', d.fire[3], 0.12);
    b.form('!-1.3,-1 -1.15,-2.7 .3,-2.4 !1.6,-2.6 !1.75,-1 .2,-.7', d.plate, { shade: 0.5 });
    b.trim('-1.1,-2.4 .3,-2.2 1.5,-2.35', d.trim, 0.11);
    // Rags of a cloak wound about the shoulders.
    b.form(
      '!-3.1,.2 -2.7,-1.4 -1.4,-2.2 .3,-1.7 1.9,-1.9 !2.8,-.6 1.6,.5 !1.3,1.7 .3,.7 !-.5,2.1 -1.1,.9 !-2.3,2.4 -2.4,1',
      d.wrap,
      { shade: 0.8, glint: 0.2 },
    );
    b.stroke('-2.5,-.4 -.8,-.7 1.9,-.9', d.wrap[0], 0.2, 0.8);
    b.stroke('-2.5,.5 -1,.1 1.2,-.1', d.wrap[0], 0.16, 0.7);
    b.stroke('-2.3,-.9 -.8,-1.3 1.4,-1.3', d.wrap[4], 0.13, 0.6);
  },
});

/** Thorns of the crown: where each stands on the brow, where it ends, and how thick it is. */
const THORNS: readonly (readonly [number, number, number, number, number])[] = [
  [-1.6, -3.3, -2.9, -5.2, 0.34],
  [-0.9, -3.7, -1.5, -6.7, 0.36],
  [-0.1, -3.9, 0.1, -5.9, 0.3],
  [0.7, -3.8, 1.1, -7.2, 0.36],
  [1.5, -3.4, 2.5, -5.4, 0.3],
];

const head = (d: DamnedDress, mood: Mood): Part => ({
  box: [-7, -9.6, 3.9, 1.6],
  paint(b) {
    const { plate, horn, fire } = d;
    // One horn left, long and thin.
    b.form('!-.7,-3.9 -2.2,-4.7 -3.8,-6.2 !-5.9,-9 -4.6,-5.9 -2.8,-3.6 !-1.3,-2.6', horn, {
      shade: 0.5,
      glint: 0.2,
    });
    for (const [x, y] of [
      [-2.1, -4.1],
      [-3, -4.8],
      [-3.9, -5.7],
    ])
      b.stroke(`${x + 0.4},${y - 0.6} ${x + 0.1},${y} ${x - 0.2},${y + 0.5}`, horn[0], 0.12, 0.7);
    b.form('!-1.3,1 -1.75,-.8 -1.8,-2.7 -.8,-4.1 .7,-4.3 !1.8,-3.3 1.7,-1 !1.1,1.1', plate, {
      shade: 0.8,
      glint: 0.3,
    });
    // The visor comes to an edge like the bow of a ship.
    b.form('!.1,-3.1 1.6,-3.2 !2.9,-1.9 2.4,-.3 !1.5,1.3 .3,.8 !-.2,-.8', plate, {
      shade: 0.55,
      glint: 0.24,
    });
    b.stroke('1.7,-3 2.5,-1.8 1.4,1', plate[5], 0.13, 0.75);
    const wide = mood === 'fierce' ? 0.42 : mood === 'shut' ? 0.2 : 0.32;
    b.stroke('.2,-2.05 1.3,-2 2.6,-1.6', 0x000000, wide + 0.16, 1, 0.7);
    const lit = { calm: 0.85, shut: 0.25, fierce: 1, hurt: 0.5 }[mood];
    b.stroke('.5,-2.02 1.3,-1.97 2.2,-1.75', fire[2], wide * 0.8, lit);
    b.stroke('.9,-2 1.4,-1.95 1.8,-1.86', fire[5], wide * 0.4, lit);
    b.glow(1.4, -1.9, mood === 'fierce' ? 2.2 : 1.5, fire[3], 0.4 * lit);
    for (const [x, y] of [
      [0.75, -0.9],
      [1.2, -0.85],
      [1.65, -0.75],
      [0.8, -0.2],
      [1.2, -0.15],
    ])
      b.stroke(`${x},${y - 0.25} ${x - 0.03},${y + 0.25}`, 0x000000, 0.14, 0.9, 0.6);
    b.engrave('-1.6,-.9 -.8,-.5 0,-.6', plate, 0.11);
    for (const [x0, y0, x1, y1, w] of THORNS) {
      const [dx, dy] = [x1 - x0, y1 - y0];
      const l = Math.hypot(dx, dy);
      const [nx, ny] = [(-dy / l) * w, (dx / l) * w];
      b.form(
        `!${x0 - nx},${y0 - ny} ${x0 + dx * 0.4 - nx * 0.7},${y0 + dy * 0.4 - ny * 0.7} !${x1},${y1} ${x0 + dx * 0.4 + nx * 0.5},${y0 + dy * 0.4 + ny * 0.5} !${x0 + nx},${y0 + ny}`,
        plate,
        { shade: 0.16, glint: 0.14 },
      );
    }
    b.form('!-1.95,-2.7 -.3,-3.6 !1.95,-3.3 !2,-2.7 -.2,-2.9 !-1.9,-2', plate, { shade: 0.25 });
    b.trim('-1.85,-2.5 -.3,-3.25 1.9,-3', d.trim, 0.1);
  },
});

/** A long cloak, cut from the shoulders and burned to rags below the knee. */
const cape = (d: DamnedDress): Cloth => ({
  spec: {
    beads: 10,
    length: 24,
    weight: 420,
    air: 2.7,
    stiff: [0.7, 0.08],
    pace: [2.3, 1.05],
    breeze: 6,
  },
  layer: 'back',
  root: (_j, p, on) => [on.chest(-1.1, -1.1), -13 - p.lean * 0.3],
  wide: (v) => 1.5 + 3.3 * v ** 0.85,
  ripple: 0.8,
  draw: rag(d.cloth, d.wrap, [
    [-1, 0.72],
    [-0.88, 0.98],
    [-0.78, 0.8],
    [-0.66, 0.9],
    [-0.56, 0.66],
    [-0.42, 0.95],
    [-0.3, 0.78],
    [-0.12, 1],
    [0, 0.74],
    [0.1, 0.92],
    [0.26, 0.82],
    [0.36, 0.6],
    [0.52, 0.94],
    [0.64, 0.76],
    [0.78, 0.88],
    [0.88, 0.64],
    [1, 0.8],
  ]),
});

/** What is left of a surcoat, hanging in strips around the legs. */
const strip = (
  t: Tones,
  layer: 'back' | 'front',
  x: number,
  long: number,
  half: number,
  deg: number,
): Cloth => ({
  spec: {
    beads: 7,
    length: long,
    weight: 400,
    air: 1.6,
    stiff: [1.4, 0.2],
    pace: [3, 1.6],
    breeze: 4,
  },
  layer,
  root: (j, p) => [
    [j.hip[0] + x, j.hip[1] - 0.4],
    deg + (layer === 'front' ? Math.max(0, Math.max(p.lf, p.lb) - 14) * 0.45 : -p.lean * 0.2),
  ],
  wide: (v) => half * (0.8 + 0.6 * v),
  ripple: 0.4,
  draw: rag(t, t, [
    [-1, 0.82],
    [-0.6, 1],
    [-0.3, 0.78],
    [0, 0.93],
    [0.3, 0.7],
    [0.65, 0.97],
    [1, 0.8],
  ]),
});

export const DAMNED: DamnedDress = {
  plate: P.scorched,
  trim: P.brass,
  cloth: P.oxblood,
  wrap: P.soot,
  horn: P.horn,
  fire: P.ember,
};

/** Dragged up from the river: green bronze, grave linen and a cold light behind the visor. */
export const DROWNED: DamnedDress = {
  ...DAMNED,
  plate: P.moss,
  cloth: P.slate,
  wrap: P.driftwood,
  fire: P.jade,
};

export const damned = (d: DamnedDress): Omit<Doll, 'id' | 'actor' | 'weapon'> => {
  const heads = new Map<Mood, Part>();
  return {
    leg: [8.4, 8.2],
    arm: [5.6, 5.4],
    torso: 8.6,
    broad: 1.5,
    hips: 0.8,
    ink: 0x040405,
    back: [0xd8693a, 0.42],
    wear: [0.9, [0x050506, 0x9a8f84]],
    limbs: {
      thigh: sized(thigh(d), 1, 1.06),
      shin: sized(shin(d), 0.95, 1.1),
      foot: foot(d),
      upper: upper(d),
      fore: fore(d),
      hand: hand(d),
      shoulder: shoulder(d),
      tasset: tasset(d),
    },
    chest: chest(d),
    hips2: hips(d),
    head: (m) => {
      let h = heads.get(m);
      if (!h) heads.set(m, (h = sized(head(d, m), 0.8)));
      return h;
    },
    cloths: [
      cape(d),
      strip(d.wrap, 'back', -1, 13, 1.7, -7),
      strip(d.cloth, 'back', 0.6, 11, 1.3, 2),
      plume(d.cloth, -1, -2.8, 13, 0.55, -52),
      strip(d.cloth, 'front', 0.7, 11.5, 1.1, 0),
    ],
  };
};
