import type { Tones } from '../art/carve';
import { along, type Brush, type Line } from './brush';
import { rag, sized } from './common';
import type { Cloth, Doll, LimbId, Mood, Part } from './doll';
import { P } from './palette';

/** Pieces that foes and lords are put together from: starved limbs, robes, hoods, helms and arms. */

export type Limbs = Doll['limbs'];
export type Figure = Omit<Doll, 'id' | 'actor'>;

/** The same limbs, thicker or longer. */
export const built = (limbs: Limbs, sx: number, sy = 1): Limbs =>
  Object.fromEntries(Object.entries(limbs).map(([k, p]) => [k, sized(p, sx, sy)])) as Partial<
    Record<LimbId, Part>
  >;

/** A head that shows the same face to everything. */
export const mask = (part: Part): ((mood: Mood) => Part) => {
  const small = sized(part, 0.8);
  return () => small;
};

/** Strips of linen wound around a limb. */
const wound = (b: Brush, o: Line, t: Tones, from: number, to: number, half: number): void =>
  b.within(o, () => {
    for (let y = from; y < to; y += 0.62) {
      b.stroke(`${-half - 0.3},${y + 0.5} 0,${y + 0.16} ${half + 0.3},${y - 0.1}`, t[0], 0.2, 0.75);
      b.stroke(
        `${-half - 0.3},${y + 0.22} 0,${y - 0.1} ${half + 0.3},${y - 0.36}`,
        t[4],
        0.12,
        0.5,
      );
    }
  });

/** Limbs with nothing left on them but sinew, in rags and a few straps. */
export function gaunt(flesh: Tones, cloth: Tones, metal: Tones): Limbs {
  const shin = '!-.7,-.4 .75,-.5 1,1.2 .55,3.4 !.45,7.7 !-.45,7.7 -.6,4 -1.2,1.8';
  const fore = '!-.6,-.5 .6,-.6 .85,1 .5,3.4 !.5,5.6 !-.5,5.6 -.55,3 -.85,1.2';
  return {
    thigh: {
      box: [-2, -2, 2, 9],
      paint(b) {
        b.form('!-1.1,-1.2 1,-1.3 1.2,1.4 .75,4.8 !.75,8.6 !-.65,8.6 -.75,5 -1.25,1.8', flesh, {
          shade: 0.55,
        });
        b.stroke('.35,.6 .5,3.4 .2,7.4', flesh[4], 0.13, 0.6);
        b.stroke('-.6,1 -.25,4 -.35,7.4', flesh[0], 0.16, 0.6);
        // What is left of the breeches.
        b.form(
          '!-1.35,-1.4 1.25,-1.5 1.45,1.4 !1.2,3.6 !.7,2.8 !.3,4.3 !-.3,3 !-1.1,3.9 -1.4,1.4',
          cloth,
          {
            shade: 0.5,
            glint: 0.16,
          },
        );
      },
    },
    shin: {
      box: [-2, -2, 2, 8.6],
      paint(b) {
        b.form(shin, flesh, { shade: 0.5 });
        b.stroke('.4,.4 .35,3.4 .2,7', flesh[5], 0.1, 0.5);
        const band = '!-1.1,2.6 1,2.3 !.55,7.2 !-.6,7.3';
        b.form(band, cloth, { shade: 0.4, glint: 0.16 });
        wound(b, band, cloth, 2.8, 7.4, 0.9);
        b.form('!-.9,-.8 .3,-1.4 !1.3,-.9 1.2,.6 !.1,1.3 -.9,.5', flesh, { shade: 0.4 });
      },
    },
    foot: {
      box: [-2, -1.8, 4.6, 1.9],
      paint(b) {
        b.form('!-.55,-1.2 .45,-1.3 1.1,-.2 2.4,.6 !3.9,1.15 !3.6,1.4 !-.8,1.4 -.95,.4', flesh, {
          shade: 0.4,
        });
        for (const x of [2.3, 2.8, 3.3]) b.stroke(`${x},.7 ${x + 0.4},1.3`, flesh[0], 0.12, 0.9);
        b.form('!-.7,-1.3 .55,-1.4 1.2,-.2 !1.5,.5 .4,.8 !-1,.6', cloth, { shade: 0.3 });
      },
    },
    upper: {
      box: [-1.7, -1.6, 1.7, 6.4],
      paint(b) {
        b.form('!-.8,-1 .8,-1 .85,1.6 !.55,6 !-.55,6 -.85,1.6', flesh, { shade: 0.45 });
        b.stroke('.3,.4 .4,2.6 .2,5.4', flesh[4], 0.11, 0.6);
        b.form('!-1.05,-1.2 1,-1.2 !1.2,1.6 !.6,1 !.2,2.4 !-.4,1.3 !-1.1,2', cloth, {
          shade: 0.35,
        });
      },
    },
    fore: {
      box: [-1.7, -1.6, 1.7, 6.2],
      paint(b) {
        b.form(fore, flesh, { shade: 0.4 });
        const band = '!-.75,1.9 .75,1.8 !.6,5.2 !-.6,5.2';
        b.form(band, cloth, { shade: 0.35, glint: 0.14 });
        wound(b, band, cloth, 2, 5.4, 0.7);
      },
    },
    hand: {
      box: [-1.5, -1.2, 1.7, 2.5],
      paint(b) {
        b.form('!-.6,-.5 .6,-.6 .95,.5 .8,1.6 .1,2 -.6,1.6 -.8,.5', flesh, { shade: 0.35 });
        for (const x of [-0.25, 0.15, 0.55])
          b.stroke(`${x},.5 ${x + 0.06},1.1 ${x - 0.08},1.8`, flesh[0], 0.11, 0.9);
      },
    },
    shoulder: {
      box: [-2.8, -2.6, 2.4, 2.6],
      paint(b) {
        b.form('!-1.5,1 -1.6,-.5 -.6,-1.6 .7,-1.5 1.5,-.5 !1.5,.9 0,1.4', metal, { shade: 0.5 });
        b.form('!-1.3,.9 0,1.2 !1.3,.8 !1.1,1.9 0,2.2 !-1.2,2', metal, { shade: 0.3, lift: -0.4 });
        b.trim('-1.45,.8 0,1.2 1.4,.7', metal, 0.1);
      },
    },
  };
}

/** Ribs under a harness of straps. */
export const ribs = (flesh: Tones, strap: Tones, ember?: Tones): Part => ({
  box: [-3.6, -3.2, 3.6, 9.6],
  paint(b) {
    b.form(
      '!-1.7,-1.4 0,-1.9 !1.7,-1.5 2.3,.2 2.3,2.2 1.7,4.4 1.1,6.2 !1.4,9 !-1.4,9 -1.2,6.4 -1.7,4 -2.1,1.6 -2.1,-.1',
      flesh,
      { shade: 1, glint: 0.26 },
    );
    if (ember) b.glow(0.4, 2.4, 2.4, ember[2], 0.55);
    for (let i = 0; i < 5; i++) {
      const y = 0.5 + i * 0.95;
      const w = 1.9 - i * 0.16;
      b.stroke(`${-w * 0.7},${y + 0.5} ${w * 0.3},${y + 0.6} ${w},${y - 0.1}`, flesh[0], 0.26, 0.8);
      b.stroke(`${-w * 0.7},${y + 0.2} ${w * 0.3},${y + 0.3} ${w},${y - 0.4}`, flesh[4], 0.14, 0.6);
      if (ember) b.stroke(`0,${y + 0.55} ${w * 0.8},${y + 0.2}`, ember[3], 0.1, 0.7);
    }
    b.stroke('1.5,-1.2 1.7,1.6 1.1,5', flesh[4], 0.14, 0.5);
    // One strap across, one around.
    b.form('!-2.1,-.6 !-1.5,-1.4 .4,1.6 !2,4 !1.5,4.7 -.6,2.4', strap, { shade: 0.25 });
    b.form('!-1.5,6.4 0,6.8 !1.4,6.3 !1.5,7.5 0,8 !-1.5,7.6', strap, { shade: 0.25 });
    b.gem(0.3, 1.7, 0.3, strap, P.brass);
  },
});

/** A belt and what hangs from it. */
export const girdle = (cloth: Tones, strap: Tones): Part => ({
  box: [-2.6, -4.2, 2.6, 2.6],
  paint(b) {
    b.form('!-1.3,-3.6 1.3,-3.6 1.6,-1.2 1.8,.9 .6,1.9 -.8,1.9 -1.7,.8 -1.5,-1.2', cloth, {
      shade: 0.5,
    });
    b.form('!-1.6,-1.2 0,-.9 !1.7,-1.3 1.75,-.3 0,.1 !-1.7,-.2', strap, { shade: 0.3 });
    b.stroke('-1.1,-.3 !-1.5,1.6', strap[3], 0.2, 0.9);
  },
});

/** The front of a robe, wrapped about a narrow body. */
export const vest = (t: Tones, trim: Tones): Part => ({
  box: [-3.8, -3.4, 3.8, 9.8],
  paint(b) {
    b.form(
      '!-1.8,-1.4 0,-1.9 !1.8,-1.5 2.5,.1 2.5,2.4 1.8,5 !1.7,9.2 !-1.6,9.2 -1.7,5 -2.2,2 -2.2,0',
      t,
      { shade: 1, glint: 0.26 },
    );
    for (const o of ['-1.4,-.8 -.9,3 -1.1,8.6', '-.2,-.4 .4,3.6 -.1,8.8', '1.4,.4 1.3,4 .9,8.8']) {
      b.stroke(o, t[0], 0.34, 0.6);
      b.at(0.24, 0, 0, () => b.stroke(o, t[4], 0.14, 0.4));
    }
    b.stroke('!-1.2,-1.6 .9,1.8 !1.9,6.6', trim[2], 0.24, 0.95);
    b.stroke('!-1.2,-1.6 .9,1.8 !1.9,6.6', trim[4], 0.09, 0.9);
    b.form('!-1.75,5.6 0,6 !1.8,5.4 !1.8,6.5 0,7.1 !-1.75,6.7', P.leather, { shade: 0.25 });
  },
});

/** Sleeves and legs of cloth. Only hands and feet come out of them. */
export function sleeved(t: Tones, flesh: Tones): Limbs {
  const g = gaunt(flesh, t, P.brass);
  const { thigh, shin, foot, hand } = g;
  return {
    thigh,
    shin,
    foot,
    hand,
    upper: {
      box: [-2, -1.6, 2, 6.8],
      paint(b) {
        b.form('!-1.1,-1.1 1.1,-1.1 1.3,2 !1.2,6.3 !-1.1,6.3 -1.25,2', t, { shade: 0.55 });
        b.stroke('.2,0 .5,3 .1,6', t[0], 0.24, 0.6);
      },
    },
    fore: {
      box: [-3.4, -1.8, 2.6, 7.6],
      paint(b) {
        b.form('!-.6,1 .6,1 !.5,5.6 !-.5,5.6', flesh, { shade: 0.3 });
        // The sleeve hangs open.
        b.form(
          '!-1.1,-1 1.1,-1.1 1.5,1.6 !1.7,4.6 !.7,4 !-.6,5 !-1.4,4.6 !-2.9,7 -2.4,3 -1.4,1',
          t,
          { shade: 0.6, glint: 0.2 },
        );
        b.stroke('-.2,-.4 -.5,2 -1.6,5.4', t[0], 0.26, 0.6);
        b.stroke('.6,-.4 .8,2 .8,3.8', t[4], 0.12, 0.5);
      },
    },
    shoulder: {
      box: [-2.4, -2.4, 2.2, 2.8],
      paint(b) {
        b.form('!-1.5,1.4 -1.6,-.4 -.6,-1.6 .7,-1.5 1.5,-.4 !1.6,1.6 !.4,1.1 !-.6,2.1', t, {
          shade: 0.5,
        });
      },
    },
  };
}

const TORN = [
  [-1, 0.84],
  [-0.8, 0.97],
  [-0.62, 0.8],
  [-0.4, 0.99],
  [-0.2, 0.86],
  [0, 0.97],
  [0.2, 0.82],
  [0.42, 1],
  [0.6, 0.78],
  [0.8, 0.95],
  [1, 0.82],
] as const;

/** Cloth from the hips: a robe when it is wide, a rag when it is narrow. */
export const skirt = (
  t: Tones,
  layer: 'back' | 'front',
  x: number,
  long: number,
  half: number,
  deg: number,
  trim?: number,
): Cloth => ({
  spec: {
    beads: 8,
    length: long,
    weight: 410,
    air: 1.6,
    stiff: [1.4, 0.24],
    pace: [3, 1.6],
    breeze: 4,
  },
  layer,
  root: (j, p) => [
    [j.hip[0] + x, j.hip[1] - 0.6],
    deg + (layer === 'front' ? Math.max(0, Math.max(p.lf, p.lb) - 14) * 0.5 : -p.lean * 0.2),
  ],
  wide: (v) => half * (0.72 + 0.7 * v),
  ripple: 0.45,
  draw: rag(t, t, TORN, trim),
});

/** Cloth from the shoulders. */
export const cloak = (
  t: Tones,
  lining: Tones,
  long: number,
  half: number,
  trim?: number,
): Cloth => ({
  spec: {
    beads: 9,
    length: long,
    weight: 410,
    air: 2.6,
    stiff: [0.8, 0.1],
    pace: [2.4, 1.1],
    breeze: 6,
  },
  layer: 'back',
  root: (_j, p, on) => [on.chest(-1.1, -0.9), -12 - p.lean * 0.3],
  wide: (v) => half * (0.42 + 0.75 * v ** 0.85),
  ripple: 0.8,
  draw: rag(t, lining, TORN, trim),
});

/** A veil, from the crown of the head down the back. */
export const veil = (t: Tones, x: number, y: number, long: number, half: number): Cloth => ({
  spec: {
    beads: 9,
    length: long,
    weight: 300,
    air: 2.6,
    stiff: [0.9, 0.08],
    pace: [2.4, 1.1],
    breeze: 5,
  },
  layer: 'hair',
  root: (_j, p, on) => [on.head(x, y), -8 - p.lean * 0.3],
  wide: (v) => half * (0.6 + 0.6 * v),
  ripple: 0.6,
  draw: rag(t, t, TORN),
});

/* ---- Heads ---- */

/** Two points of fire in the dark. */
export function eyes(
  b: Brush,
  at: readonly (readonly [number, number])[],
  fire: Tones,
  r = 0.2,
): void {
  for (const [x, y] of at) {
    b.glow(x, y, r * 7, fire[2], 0.55);
    b.gem(x, y, r, fire);
  }
}

/** A horn along a curve, thick where it starts, with rings cut around it. */
export function horn(b: Brush, o: Line, t: Tones, w: number): void {
  const p = along(o);
  const n = p.length - 1;
  const side = (s: number): string[] =>
    p.map(([x, y], i) => {
      const [a, c] = [p[Math.max(0, i - 1)], p[Math.min(n, i + 1)]];
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      const h = (w / 2) * (1 - i / n) ** 0.75 * s;
      return `${(x - ((c[1] - a[1]) / l) * h).toFixed(2)},${(y + ((c[0] - a[0]) / l) * h).toFixed(2)}`;
    });
  const shape = [...side(1), ...side(-1).reverse()].join(' ');
  b.form(shape, t, { shade: w * 0.28, glint: w * 0.12 });
  for (let i = 1; i < n * 0.6; i += 2) {
    const [x, y] = p[i];
    const [a, c] = [p[i - 1], p[i + 1]];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const h = (w / 2) * (1 - i / n) ** 0.75;
    const [nx, ny] = [(-(c[1] - a[1]) / l) * h, ((c[0] - a[0]) / l) * h];
    b.stroke(
      `${x + nx},${y + ny} ${x + nx * 0.2},${y + ny * 0.2} ${x - nx},${y - ny}`,
      t[0],
      w * 0.09,
      0.55,
      0.6,
    );
  }
}

/** A skull with nothing in its sockets but a little light. */
export function skull(b: Brush, t: Tones, fire: Tones): void {
  b.form(
    '!-1.2,.6 -2,-.9 -1.9,-3 -.6,-4.2 1,-4.2 2,-3.1 !2,-1.7 !1.6,-1.1 !2.1,.1 !1.5,.7 !1.3,1.5 .4,1.6 !-.2,.3',
    t,
    { shade: 0.7 },
  );
  b.flat('.3,-2.6 1.1,-2.7 1.3,-1.9 .8,-1.5 .2,-1.8', t[0]);
  b.flat('1.6,-2.5 2,-2.5 2,-1.8 1.65,-1.8', t[0]);
  b.flat('!1.5,-1.4 !1.9,-.7 !1.35,-.8', t[0]);
  for (const x of [0.5, 0.85, 1.2, 1.55]) b.stroke(`${x},.1 ${x - 0.03},.9`, t[0], 0.11, 0.9);
  b.stroke('.2,.45 1,.5 1.8,.35', t[0], 0.13, 0.9);
  eyes(b, [[0.75, -2.15]], fire, 0.17);
}

/** A hood with nothing but dark inside. */
export function hood(b: Brush, t: Tones, trim: Tones, inside: () => void): void {
  b.flat('-1.4,1.4 -1.6,-2.4 .2,-4.8 2.2,-4 2.3,-1.4 1.4,1.4', 0x040405);
  inside();
  b.form(
    '!-2.4,2 -2.7,-1 -2.4,-3.6 -1,-5.4 .6,-6 !2.9,-5 !1.7,-4.2 .5,-3.6 -.1,-2 .1,0 !.9,1.7 !-.2,1.4 !-1,2.4',
    t,
    { shade: 0.95, glint: 0.26 },
  );
  b.stroke('2.7,-4.95 1.6,-4.25 .45,-3.6 -.15,-2 .05,0 .8,1.5', trim[3], 0.14, 0.9);
  for (const o of ['-2.1,-.6 -1.9,-3.2 -.5,-5', '-1.2,0 -1.2,-2.6 -.1,-4.3'])
    b.stroke(o, t[0], 0.26, 0.6);
  b.stroke('-1.7,-4.2 -.4,-5.4 1.2,-5.4', t[4], 0.16, 0.7);
}

/** A flame, or the light around one. */
export function flame(b: Brush, x: number, y: number, r: number, t: Tones): void {
  b.at(
    x,
    y,
    0,
    () => {
      b.flat('!0,.5 -.55,.1 -.5,-.6 !-.1,-1.9 .4,-1 .55,-.1', t[2]);
      b.flat('!0,.4 -.35,.1 -.3,-.4 !0,-1.3 .3,-.5 .3,.05', t[3]);
      b.flat('!0,.3 -.18,0 !0,-.7 .18,0', t[5]);
    },
    r,
  );
}

export { P };
