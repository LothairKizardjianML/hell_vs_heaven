import type { Tones } from '../art/carve';
import { eye, lock, tabard } from './common';
import type { Cloth, Doll, Mood, Part } from './doll';
import { P } from './palette';

/**
 * The Damned: a prince who was crowned below. Black plate edged in gold that has gone dull, a crown
 * grown together with his horns, ash-white hair, and coals where his heart should be.
 */
export interface DamnedDress {
  plate: Tones;
  trim: Tones;
  cloth: Tones;
  lining: Tones;
  hair: Tones;
  skin: Tones;
  fire: Tones;
}

const thigh = (d: DamnedDress): Part => ({
  box: [-3, -2, 3.4, 8],
  paint(b) {
    b.form('-1.9,-1.4 1.8,-1.4 2.1,1.6 1.5,4.6 !1.3,7.2 !-1.1,7.2 -1.7,4.2 -2.2,1.4', P.leather, {
      lift: -0.6,
    });
    b.form('!-1.9,.2 .4,-.6 !2.3,.1 2.5,2.4 1.9,4.6 !.7,5.9 -1.1,4.8 -2.1,2.6', d.plate, {
      shade: 1,
    });
    b.trim('-1.9,2.8 -.8,4.6 .7,5.6 1.7,4.5 2.4,2.5', d.trim, 0.25);
    b.stroke('.5,.1 .9,2 .7,4.6', d.plate[4], 0.3, 0.8);
  },
});

const shin = (d: DamnedDress): Part => ({
  box: [-3, -3, 4.4, 8],
  paint(b) {
    b.form('!-1.5,-.4 1.3,-.6 1.9,1.8 1.3,4.4 !1.1,7 !-.9,7 -1.3,4.4 -2.1,2', d.plate, {
      shade: 1,
    });
    b.stroke('.7,.6 1,2.8 .5,6.6', d.plate[4], 0.34, 0.9);
    b.trim('-1.2,5.9 .1,5.5 1.2,5.8', d.trim, 0.24);
    b.stroke('-1.3,2.2 -.4,3.4 -.9,4.8', d.plate[1], 0.24, 0.9);
    // A knee like the beak of a bird.
    b.form('!-1.8,-.3 -1.3,-1.8 .6,-2.2 !3.9,-2.3 2.3,-.6 !1.4,1.7 -.2,1.1', d.plate, {
      shade: 0.7,
    });
    b.trim('-1.5,-.2 .3,.3 1.5,1.3', d.trim, 0.21);
    b.gem(0.5, -0.8, 0.44, d.fire, d.trim);
  },
});

const foot = (d: DamnedDress): Part => ({
  box: [-3, -2.4, 6.4, 2],
  paint(b) {
    b.form('!-1.5,-1.6 .9,-1.7 1.8,-.7 3.6,.2 !5.7,1.3 !-2.1,1.4 -2.3,.2', d.plate, { shade: 0.5 });
    b.stroke('.5,-1 1.2,-.1 1,1.2', d.plate[0], 0.2);
    b.stroke('1.9,-.4 2.3,.3 2.1,1.2', d.plate[0], 0.2);
    b.trim('-1.6,-1.2 -.2,-.9 1.1,-1.3', d.trim, 0.22);
    b.stroke('-1.8,1.15 1.4,1.1 5.2,1.2', d.trim[3], 0.3);
  },
});

const upper = (d: DamnedDress): Part => ({
  box: [-2.6, -2, 2.6, 6.4],
  paint(b) {
    b.form('-1.4,-1.2 1.3,-1.2 1.5,1.4 !1.2,5.5 !-1.1,5.5 -1.5,1.4', P.leather, { lift: -0.6 });
    b.form('!-1.6,1.6 1.5,1.5 1.6,3 !1.4,4.7 -1.3,4.8', d.plate, { shade: 0.6 });
    b.trim('-1.5,4.5 0,4.8 1.4,4.4', d.trim, 0.2);
  },
});

const fore = (d: DamnedDress): Part => ({
  box: [-5, -3.6, 3.2, 6.2],
  paint(b) {
    b.form('!-1.6,-.8 1.4,-1 2,1.2 1.4,3.6 !1.1,5.3 !-1.1,5.3 -1.5,3.4 -2,1.2', d.plate, {
      shade: 0.9,
    });
    // The elbow runs out into a thorn.
    b.form('!1.7,.7 .6,-1.6 -1.2,-1.9 !-4.4,-3 -2.9,-.8 !-1.7,1.3', d.plate, { shade: 0.6 });
    b.trim('-1.8,1.2 0,.6 1.8,.8', d.trim, 0.21);
    b.trim('-1.2,4.7 0,4.4 1.2,4.6', d.trim, 0.25);
    b.stroke('.6,1.6 .7,3 .4,4', d.plate[4], 0.3);
  },
});

const hand = (d: DamnedDress): Part => ({
  box: [-2.6, -2, 3, 3],
  paint(b) {
    b.form('!-1.3,-1 1.2,-1.1 1.9,.3 1.5,1.7 .3,2.2 -1.1,1.8 -1.7,.5', d.plate, { shade: 0.6 });
    for (const x of [-0.5, 0.3, 1])
      b.stroke(`${x},.3 ${x + 0.15},1.1 ${x - 0.1},1.9`, d.plate[0], 0.2);
    b.stroke('-1.1,-.4 .2,-.7 1.4,-.3', d.trim[3], 0.32);
  },
});

const shoulder = (d: DamnedDress): Part => ({
  box: [-7.4, -7, 4.6, 5],
  paint(b) {
    const plate = { shade: 0.6 } as const;
    b.form('!-2.3,1.2 0,1 !2.3,.9 2.2,2.6 !1.6,3.9 0,3.7 !-1.9,4.1 -2.4,2.6', d.plate, {
      ...plate,
      lift: -0.5,
    });
    b.trim('-1.9,3.8 0,3.4 1.7,3.6', d.trim, 0.2);
    b.form('!-2.9,-.2 0,-.4 !2.8,-.4 2.8,1.1 !2.2,2.3 0,2.1 !-2.5,2.5 -3,1.1', d.plate, plate);
    b.trim('-2.5,2.25 0,1.8 2.2,2', d.trim, 0.22);
    // Flames of iron stand on it.
    b.form('!-2.6,-.4 -4.2,-1.6 !-7,-3.6 -4,-3.7 !-1.4,-2.2', d.plate, plate);
    b.form('!-2.3,-1.2 -3.8,-3.2 !-5.2,-6.4 -2.4,-4.8 !-.2,-2.5', d.plate, plate);
    b.form('!-1,-1.9 -1.5,-3.6 !-1.4,-5.6 .4,-4.1 !1.5,-2', d.plate, plate);
    b.engrave('-3.4,-2.2 -4.6,-2.9 -5.8,-3.3', d.plate);
    b.engrave('-2.2,-2.8 -3.2,-4 -4.4,-5.4', d.plate);
    b.form('!-3.5,.8 -3.4,-1.4 -1.7,-2.7 .3,-2.9 2.3,-2 !3.4,.4 1.7,.9 0,1 -1.7,1.1', d.plate, {
      shade: 0.95,
    });
    b.trim('-3.3,.55 -1.7,.75 0,.65 1.7,.55 3.2,.15', d.trim, 0.21);
    // Gold laid into the plate: thorns around the stone.
    for (const o of [
      '-.7,-1 -1.7,-.5 -2.7,-.6 -2.9,-1.3',
      '-.6,-1.4 -1.3,-2 -2.1,-1.8',
      '.8,-1.1 1.6,-.6 2.5,-.6',
      '.7,-1.5 1.3,-1.9 2,-1.5',
    ])
      b.stroke(o, d.trim[3], 0.17, 0.95);
    b.stroke('-1.6,-2 .3,-2.4 1.9,-1.6', d.plate[5], 0.24, 0.5);
    b.gem(0.05, -1.1, 0.5, d.fire, d.trim);
    b.glow(0.05, -1.1, 1.8, d.fire[3], 0.3);
  },
});

const tasset = (d: DamnedDress): Part => ({
  box: [-3.6, -1.8, 3.6, 7],
  paint(b) {
    b.form('!-2,-.8 1.9,-.9 2.6,1.8 !2.5,3.6 .4,5.9 !-1.8,4.2 -2.6,2', d.plate, { shade: 0.9 });
    b.trim('-2.3,2.2 -1.7,4 .4,5.5 2.2,3.4 2.4,1.8', d.trim, 0.27);
    b.stroke('.1,-.4 .4,2 .3,4.6', d.trim[3], 0.18, 0.9);
    for (const y of [0.6, 1.9, 3.1]) {
      b.stroke(`.25,${y} -.5,${y + 0.2} -1,${y - 0.4}`, d.trim[3], 0.15, 0.9);
      b.stroke(`.35,${y} 1,${y + 0.2} 1.5,${y - 0.4}`, d.trim[3], 0.15, 0.9);
    }
    b.engrave('-1.6,1.6 -1.2,3.4 -.4,4.4', d.plate);
  },
});

const hips = (d: DamnedDress): Part => ({
  box: [-4, -4.6, 4.2, 3],
  paint(b) {
    b.form('!-1.9,-3.8 1.9,-3.8 2.3,-1.4 2.9,.8 1.2,2 -1.2,2 -2.8,.8 -2.4,-1.4', P.leather, {
      lift: -0.4,
    });
    b.stroke('-1.7,-2.9 0,-2.5 1.9,-3', P.leather[0], 0.2);
    b.form('!-2.7,-1.5 0,-1.1 !2.8,-1.6 3,.2 0,.8 !-2.9,.3', d.trim, { shade: 0.5 });
    b.form('!.3,-2.2 1.9,-1.6 !2.6,-.2 1.7,1.4 !.6,2.3 -.4,1 !-1,-.4', d.trim, { shade: 0.5 });
    b.gem(0.8, -0.1, 0.72, d.fire);
    b.glow(0.8, -0.1, 1.8, d.fire[3], 0.4);
  },
});

const chest = (d: DamnedDress): Part => ({
  box: [-6, -5.4, 6.4, 8],
  paint(b) {
    b.form('!-1.6,3.8 1.9,3.8 1.7,5.6 !1.9,7.4 !-1.9,7.4 -1.7,5.6', P.leather, { lift: -0.3 });
    b.stroke('-1.5,5.2 0,5.6 1.7,5.1', P.leather[0], 0.2);
    b.stroke('-1.6,6.4 0,6.8 1.8,6.3', P.leather[0], 0.2);
    // Breastplate: broad above, drawn in at the waist.
    b.form(
      '!-2.7,-2 -.4,-2.6 !2.4,-2.2 4.1,-.4 4.5,1.6 3.6,3.6 !1.7,5.4 .2,4.9 !-1.5,5.2 -3.1,3.2 -3.9,.8 -3.7,-.8',
      d.plate,
      { shade: 1.5, glint: 0.42 },
    );
    b.stroke('2.7,-1.8 3.3,1 1.8,4.8', d.plate[4], 0.42, 0.8);
    b.stroke('-2.8,1.4 -.6,2.4 1.6,1.6', d.plate[1], 0.3, 0.9);
    b.stroke('-2.4,2.9 -.7,3.6 1,3', d.plate[1], 0.26, 0.9);
    // Coals show where it cracked.
    b.glow(1.5, 0.5, 3.4, d.fire[2], 0.55);
    const crack = (o: string, w: number): void => {
      b.stroke(o, d.fire[1], w + 0.4);
      b.stroke(o, d.fire[3], w);
      b.stroke(o, d.fire[5], w * 0.4);
    };
    crack('!1.4,-1.4 !.7,-.4 !1.7,.4 !1,1.6 !1.6,2.6', 0.46);
    crack('!1.6,.4 !2.6,-.1 !3.4,.5', 0.32);
    crack('!.8,-.4 !-.4,.2 !-1.2,-.4', 0.28);
    b.trim('-3.7,-.6 -2.4,-1 -.2,-2 2.3,-1.9 4,-.4', d.trim, 0.29);
    b.trim('-1.6,4.9 .2,4.5 1.7,5', d.trim, 0.25);
    // A high collar, open in front.
    b.form('!-3,-1.8 -3.4,-3.4 !-3.2,-4.8 -1.4,-3.2 !.6,-2.7 2.2,-2.6 !2.6,-1.6 0,-1.2', d.plate, {
      shade: 0.6,
    });
    b.trim('-3.2,-4.5 -1.5,-3 .6,-2.5 2.4,-2.3', d.trim, 0.22);
  },
});

const head = (d: DamnedDress, mood: Mood): Part => ({
  box: [-13, -15.4, 7.6, 3],
  paint(b) {
    const { hair, skin, plate, trim } = d;
    // The horn on the far side was broken long ago.
    b.form('!1.6,-7.4 2.2,-9.6 !3,-11 !3.3,-9.9 !4.2,-10.1 !4.4,-7', P.horn, {
      lift: -0.8,
      shade: 0.5,
    });
    // Hair at the back of the head.
    b.form('.6,-8.9 -2.4,-8.4 -4.1,-5.6 -4,-2.4 !-3.4,.6 -1.6,-.4 !-.4,-1.2 .6,-4', hair, {
      lift: -0.7,
      shade: 1.2,
    });
    b.form('!-1.2,-1.6 1.5,-1.4 !1.6,1.6 !-1,1.6', skin, { lift: -0.9, shade: 0.4 });
    b.form('!-1.4,-6 -1.2,-2.7 .2,-.7 !2.7,.6 3.6,-.5 4.2,-2.1 !4.45,-3.4 4.45,-5.6 2,-7.6', skin, {
      shade: 0.55,
      glint: 0,
      ink: 0.26,
    });
    // Ear, then the dark that crept up his neck.
    b.form('-1.6,-3.9 -.9,-4.5 -.5,-3.4 -.9,-2.3 -1.6,-2.7', skin, {
      shade: 0.3,
      glint: 0,
      ink: 0.22,
    });
    b.stroke('!.2,-1 !.6,-2 !.3,-2.6 !.9,-3', d.fire[2], 0.22, 0.85);
    b.stroke('!.6,-2 !1.3,-1.7', d.fire[2], 0.18, 0.85);
    b.stroke('3.95,-2.7 !4.35,-1.95 3.85,-1.8', skin[1], 0.17, 0.85);
    b.flat('-.6,-2.4 .6,-1.7 1.6,-.6 .4,-.7 -.4,-1.6', skin[2], 0.7);
    if (mood === 'fierce') {
      b.flat('!2.5,-1.1 3.3,-1.2 !3.9,-1.3 3.4,-.6 2.8,-.6', 0x5a1420);
      b.flat('!2.6,-1.05 3.3,-1.15 !3.8,-1.2 3.3,-.95', 0xfff6f0);
    } else if (mood === 'hurt') b.stroke('2.5,-.9 3.1,-1.2 3.7,-.9', 0x5a1420, 0.3);
    else b.stroke('2.5,-1.05 3.1,-.95 3.7,-1.1', 0x6a2430, 0.24);
    const iris = d.fire;
    eye(b, 1.35, -3.35, 1, mood, iris, hair[0]);
    eye(b, 3.75, -3.35, 0.62, mood, iris, hair[0]);
    if (mood === 'calm' || mood === 'fierce') b.glow(1.6, -3.3, 1.5, d.fire[3], 0.3);
    const brow =
      mood === 'hurt'
        ? [-4.4, -5, -5.2]
        : mood === 'fierce'
          ? [-5, -4.9, -4.3]
          : [-4.75, -4.72, -4.2];
    b.stroke(`0,${brow[0]} 1.2,${brow[1]} 2.4,${brow[2]}`, hair[1], 0.36);
    b.stroke(`3.3,${brow[2]} 4,${brow[1]} 4.4,${brow[0]}`, hair[1], 0.3);
    // Locks over the brow, the largest across one eye.
    b.form('!.4,-8.6 -1.4,-7 -1.9,-4.4 !-1.7,-1 -.7,-2.6 -.2,-5 !1,-7', hair, { shade: 0.5 });
    b.form('!2.4,-8.8 3.8,-7.8 5,-6 !5.1,-3.2 4.2,-4.8 !2.6,-6.2 1.6,-7.4', hair, { shade: 0.4 });
    b.form('!1.6,-8.9 .4,-7.2 .2,-5.6 !.7,-3.6 1.3,-5 !2.6,-6.6 3,-8', hair, { shade: 0.5 });
    b.form('!2.2,-8.9 1.9,-6.8 !2.5,-4.6 3.2,-6 !4,-7.4 3.6,-8.6', hair, { shade: 0.4 });
    b.stroke('.9,-7.8 .8,-6.4 .9,-4.8', hair[2], 0.2);
    b.stroke('2.7,-7.8 2.5,-6.4 2.7,-5.4', hair[2], 0.2);
    b.form('!3.2,-8.4 1.4,-10 -1.4,-9.8 -3.6,-8 !-4.2,-5.6 -2.4,-7.2 0,-7.9 !2,-7.7', hair, {
      shade: 0.6,
      glint: 0.5,
    });
    // The crown: black iron that grew into thorns.
    b.form(
      '!-3.6,-6.6 -1,-7.7 1.6,-7.9 !4.6,-6.9 !4.9,-8.4 !3.9,-8.1 !3.5,-10 !2.4,-8.9 !1.2,-11.2 !.2,-9.2 !-1.6,-10.6 !-1.9,-8.7 !-3.9,-8.9',
      plate,
      { shade: 0.5 },
    );
    b.trim('-3.5,-6.8 -1,-7.9 1.6,-8.1 4.6,-7.1', trim, 0.25);
    b.gem(1.5, -8.7, 0.5, d.fire, trim);
    b.glow(1.5, -8.7, 1.6, d.fire[3], 0.4);
    // The other horn swept back and up.
    b.form(
      '!-.6,-7.4 -2,-9.6 -5,-10 -8,-10.4 !-10.4,-14.4 -10.6,-10.2 -8.4,-7.6 -5.4,-6.6 !-2.6,-5.6',
      P.horn,
      { shade: 1, glint: 0.4 },
    );
    for (const [x, y, q] of [
      [-3, -8, 1.5],
      [-4.7, -8.3, 1.4],
      [-6.4, -8.6, 1.3],
      [-8, -9.3, 1.1],
      [-9.2, -10.4, 0.8],
    ])
      b.stroke(`${x - 0.2},${y - q} ${x + 0.35},${y} ${x},${y + q}`, P.horn[1], 0.24, 0.85);
    b.trim('-1.6,-9.2 -1.3,-7.8 -2.4,-6', trim, 0.29);
  },
});

const cape = (d: DamnedDress): Cloth => ({
  spec: {
    beads: 9,
    length: 22,
    weight: 430,
    air: 2.6,
    stiff: [0.8, 0.12],
    pace: [2.4, 1.15],
    breeze: 5,
  },
  layer: 'back',
  root: (_j, p, on) => [on.chest(-2, -1.6), -16 - p.lean * 0.3],
  wide: (v) => 2.6 + 4.6 * v ** 0.8,
  ripple: 0.9,
  draw(r, flat) {
    const hem = [
      [-1, 0.86],
      [-0.86, 1],
      [-0.7, 0.88],
      [-0.56, 0.97],
      [-0.4, 0.8],
      [-0.2, 0.99],
      [-0.02, 0.86],
      [0.2, 1],
      [0.38, 0.84],
      [0.56, 0.95],
      [0.74, 0.82],
      [0.88, 0.94],
      [1, 0.8],
    ] as const;
    r.strip(-1, 1, hem);
    if (flat !== undefined) return r.fill(flat);
    const t = d.cloth;
    r.fill(t[2]);
    const part = (from: number, to: number): [number, number][] =>
      hem.filter(([u]) => u >= from && u <= to).map(([u, v]) => [u, v]);
    const fold = (from: number, to: number, c: number, a = 1): void => {
      r.strip(from, to, part(from, to), 0.02);
      r.fill(c, a);
    };
    fold(-1, -0.56, t[3]);
    fold(-0.9, -0.7, t[4], 0.75);
    fold(-0.4, 0.2, t[3]);
    fold(-0.2, -0.02, t[4], 0.6);
    fold(-0.56, -0.4, t[1]);
    fold(0.2, 0.38, t[1]);
    fold(0.74, 1, t[1]);
    for (const u of [-0.56, -0.4, 0.2, 0.38, 0.74])
      r.line(
        [
          [u, 0.08],
          [u, 0.45],
          [u, 0.82],
        ],
        t[0],
        0.2,
        0.7,
      );
    r.line(
      [
        [-0.96, 0.02],
        [-0.96, 0.4],
        [-0.96, 0.84],
      ],
      d.trim[3],
      0.26,
    );
    r.strip(-1, 1, hem);
    r.wash(d.lining[0], 0.6, 0.35, 1.05);
    r.strip(-1, 1, hem);
    r.wash(d.lining[0], 0.55, 0.3, -0.05);
    r.strip(-1, 1, hem);
    r.ink(t[0], 0.2);
  },
});

export const DAMNED: DamnedDress = {
  plate: P.night,
  trim: P.tarnish,
  cloth: P.crimson,
  lining: P.night,
  hair: P.silverhair,
  skin: P.ashen,
  fire: P.ember,
};

/** Dragged up from the river: green bronze, grave linen and wet black hair. */
export const DROWNED: DamnedDress = {
  ...DAMNED,
  plate: P.verdigris,
  cloth: P.shroud,
  hair: P.raven,
  fire: P.jade,
};

export const damned = (d: DamnedDress): Omit<Doll, 'id' | 'actor' | 'weapon'> => {
  const heads = new Map<Mood, Part>();
  return {
    leg: [6.7, 6.7],
    arm: [5.2, 5],
    torso: 8.4,
    broad: 1.6,
    hips: 0.9,
    ink: 0x0a0610,
    back: [0xff7a3c, 0.5],
    limbs: {
      thigh: thigh(d),
      shin: shin(d),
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
      if (!h) heads.set(m, (h = head(d, m)));
      return h;
    },
    cloths: [
      cape(d),
      lock(d.hair, -2.4, -4.6, 17, 1.5, -20, -1),
      lock(d.hair, -3, -6.4, 15.5, 1.5, -34, 0),
      lock(d.hair, -3.4, -5, 13, 1.25, -30, -0.5),
      lock(d.hair, -2.6, -3.4, 10.5, 1, -16, 0),
      tabard(d.cloth, d.trim),
    ],
  };
};
