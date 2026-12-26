import type { Tones } from '../art/carve';
import type { Stance } from '../art/poses';
import { ASCENDED, ascended } from './ascended';
import { along, css, type Brush } from './brush';
import { DAMNED, damned } from './damned';
import type { Doll, Part } from './doll';
import { foe } from './foes';
import { built, cloak, eyes, flame, girdle, horn, mask, skirt, sleeved, veil, vest } from './horde';
import { P } from './palette';

/**
 * The lords that walk on two legs. They stand twice as tall as whoever comes for them, so they are
 * painted finer, and each wears the thing that they fell for.
 */

const ASHEN: Tones = [0x0c0a0b, 0x2a2424, 0x4c4240, 0x7a6c66, 0xb4a498, 0xf0e4d4];
const VOID = 0x030304;
/** Plate of old gold, for those who kept it bright. */
const GILT: Tones = [0x120b06, 0x3a2612, 0x6b4a20, 0xa47c3a, 0xdcb86c, 0xfff2c4];
const LIGHT: Tones = [0x7a4a10, 0xc88a30, 0xf4c25c, 0xffe6a0, 0xfff8dc, 0xffffff];

const wider = (c: Part, k: number, over?: (b: Brush) => void): Part => ({
  ...c,
  box: [c.box[0] * k, c.box[1], c.box[2] * k, c.box[3]],
  paint(b) {
    b.at(0, 0, 0, () => c.paint(b), k, 1);
    over?.(b);
  },
});

/** A blade along the x axis, from its root to its tip, `half` wide. */
function sword(b: Brush, t: Tones, x0: number, x1: number, half: number): void {
  const near = x0 + (x1 - x0) * 0.86;
  b.form(
    `!${x0},${-half} ${(x0 + x1) / 2},${-half * 0.9} !${near},${-half * 0.8} !${x1},.05 !${near},${half * 0.8} ${(x0 + x1) / 2},${half * 0.9} !${x0},${half}`,
    t,
    { shade: half * 0.9, glint: 0.14 },
  );
  b.stroke(`${x0},${-half * 0.9} ${near},${-half * 0.7} ${x1 - 0.2},0`, t[5], 0.15, 0.9);
  b.stroke(`${x0},.05 ${near},.05`, t[0], half * 0.36, 0.8);
  b.stroke(`${x0},${half * 0.2} ${near},${half * 0.2}`, t[4], 0.1, 0.6);
}

/* ---- Hell ---- */

const hellPlate = damned({ ...DAMNED, plate: P.scorched, trim: P.tarnish });

/** Lord of Hell: he swallowed the furnace that was to judge him, and wears the skull of a bull. */
export const moloch = foe(
  'moloch',
  { af: 24, ef: 42, ab: 30, eb: 54, wp: -48, two: 0, lean: 10, lf: 24, kf: 26, lb: -20, kb: 18 },
  {
    ...hellPlate,
    broad: 2.6,
    hips: 1.6,
    reach: [26.3, 4.7],
    back: [0xe8702c, 0.5],
    limbs: built(hellPlate.limbs, 1.42, 1),
    chest: wider(hellPlate.chest, 1.5, (b) => {
      // The door of a furnace, with someone behind it.
      b.glow(0.6, 3.4, 5.4, 0xff6a1c, 0.75);
      b.form('!-1.9,1.4 .6,.2 !3,1.4 !3.1,5 !2.4,6.6 !-1.2,6.6 !-2,5', P.tarnish, { shade: 0.3 });
      b.flat('!-1.3,1.9 .6,1 !2.4,1.9 !2.5,4.8 !2,5.9 !-.8,5.9 !-1.4,4.8', P.ember[1]);
      for (const [x, y, r] of [
        [-0.5, 5.4, 1.6],
        [0.7, 5.4, 2.3],
        [1.7, 5.4, 1.5],
      ])
        flame(b, x, y, r, P.ember);
      for (const x of [-0.7, 0.1, 0.9, 1.7])
        b.stroke(`${x},1.2 ${x + 0.08},3.6 ${x},6.2`, P.scorched[0], 0.32, 1, 0.9);
      for (const y of [2.6, 4.4])
        b.stroke(`-1.6,${y} .6,${y + 0.2} 2.7,${y}`, P.scorched[0], 0.26, 1, 0.9);
    }),
    hips2: wider(girdle(P.oxblood, P.tarnish), 1.45),
    head: mask({
      box: [-9.6, -11.6, 9, 4.4],
      paint(b) {
        horn(b, '-1.2,-3 -4.6,-3.9 -7.4,-6.2 -8,-9.4 -6.4,-11', P.horn, 1.9);
        horn(b, '1.2,-3.6 3.4,-5.4 6.4,-6.6 8.2,-9 7.4,-11', P.horn, 1.7);
        b.form('!-2.2,2.6 -2.8,-.6 -1.8,-3.4 0,-4.4 !2.4,-4 !2.6,1.8 .4,3', P.scorched, {
          shade: 0.9,
        });
        // The long skull lies over the helm like a visor.
        b.form(
          '!-1.4,-2.2 -.4,-4.4 1.6,-4.6 2.8,-3.4 3.4,-1.2 !4.8,1.6 !5,2.8 !4,3.6 2.8,3 1.6,1.2 !.4,.4 !-.8,-.4',
          P.bone,
          { shade: 1, lift: -0.8 },
        );
        b.flat('.9,-2.4 2,-2.6 2.5,-1.6 1.7,-.8 .8,-1.3', VOID);
        b.flat('!3.9,1.6 !4.5,2.2 !4.2,2.8 !3.7,2.4', VOID);
        b.stroke('-.2,-3.6 1.2,-4 2.3,-3.4', P.bone[4], 0.18, 0.7);
        b.stroke('!1.6,-4.4 !1.9,-3.4 !1.3,-2.8', P.bone[0], 0.16, 0.9);
        b.stroke('2.8,-1 3.6,.8 4.4,2', P.bone[0], 0.14, 0.7);
        eyes(b, [[1.65, -1.75]], P.ember, 0.17);
        b.trim('-2.4,-.4 -1.6,1.2 .2,2.6', P.tarnish, 0.18);
      },
    }),
    weapon: {
      box: [-11, -6.6, 27, 6.8],
      paint(b) {
        b.form('!-10,-.55 4,-.6 !21,-.7 !21,.7 4,.6 !-10,.55', P.driftwood, {
          shade: 0.3,
          lift: -0.9,
        });
        for (let x = -7; x < 4; x += 0.7) b.stroke(`${x},.55 ${x + 0.3},-.55`, P.leather[1], 0.2);
        for (const x of [8, 11.6]) b.trim(`${x},-.8 ${x + 0.1},0 ${x},.8`, P.tarnish, 0.3);
        // An axe with a sun of teeth at its back.
        b.form(
          '!15.4,.6 16.4,2.6 15,4.4 !13.6,5.6 !18,5.2 21,6 !26,4.6 25.4,2 !25.6,-1 !21,-.6 !20.4,.6',
          P.scorched,
          { shade: 1.1, glint: 0.16 },
        );
        b.stroke('13.8,5.5 18,5.1 21,5.9 25.8,4.6', P.scorched[5], 0.26, 0.9);
        b.engrave('16.6,1.4 17.4,3 20,4 23.6,3.2', P.scorched, 0.2);
        b.stroke('17.2,1 18.4,2.6 21,3 23.4,1.8', P.ember[2], 0.2);
        b.stroke('17.2,1 18.4,2.6 21,3 23.4,1.8', P.ember[4], 0.08);
        for (const [x, l] of [
          [15.8, 3.2],
          [17.8, 4.8],
          [19.8, 3.8],
        ])
          b.form(`!${x - 0.8},-.6 !${x + 0.2},${-l - 0.6} !${x + 0.9},-.6`, P.scorched, {
            shade: 0.3,
          });
        b.form('!21,-.9 !24,-.5 !26.6,0 !24,.5 !21,.9', P.scorched, { shade: 0.3 });
      },
    },
    cloths: [
      cloak(P.oxblood, P.soot, 25, 5, P.tarnish[2]),
      skirt(P.soot, 'back', -1, 13, 2.4, -6),
      skirt(P.oxblood, 'front', 0.7, 12.6, 1.9, 0, P.tarnish[2]),
    ],
  },
);

/** The widow of the pit. Her wings are what the moths left, and every thread of the veil has a name. */
export const vexa = foe(
  'vexa',
  { af: 34, ef: 40, ab: 46, eb: 44, wp: 4, two: 0, lean: 16, head: 4, wing: 0.3 },
  {
    ...damned({ ...DAMNED, plate: P.night }),
    pair: true,
    broad: 1.2,
    hips: 0.7,
    ink: 0x050308,
    back: [0xd8584a, 0.45],
    wear: [0.3, [0x050308, 0x9a8094]],
    limbs: {
      ...sleeved(P.night, ASHEN),
      quill: tatter(16.5, 1.3),
      down: tatter(8, 1),
    },
    winged: [-1.2, 1],
    chest: {
      box: [-3.4, -3.4, 3.6, 9.8],
      paint(b) {
        vest(P.night, P.tarnish).paint(b);
        // A corset of bones that were not hers.
        for (let i = 0; i < 5; i++) {
          const y = 0.6 + i * 1.15;
          b.stroke(
            `-1.9,${y - 0.6} -.4,${y + 0.5} .9,${y + 0.4} 2.2,${y - 0.7}`,
            P.bone[0],
            0.5,
            1,
            0.4,
          );
          b.stroke(
            `-1.9,${y - 0.65} -.4,${y + 0.42} .9,${y + 0.3} 2.2,${y - 0.75}`,
            P.bone[3],
            0.28,
          );
        }
        b.gem(0.5, -0.6, 0.42, P.ember, P.tarnish);
      },
    },
    hips2: girdle(P.night, P.tarnish),
    head: mask({
      box: [-4.6, -10.4, 4.4, 2.6],
      paint(b) {
        b.form(
          '!-1.5,1.4 -2.2,-.8 -1.8,-3.2 -.2,-4.4 1.4,-4 !2,-2.6 !1.8,-1.8 !2.4,-.7 !1.8,-.3 1.7,.6 1,1.7 .2,1.9',
          ASHEN,
          {
            shade: 0.7,
          },
        );
        b.flat('.6,-2.2 1.5,-2.4 1.9,-1.9 1.4,-1.5 .7,-1.6', VOID);
        eyes(b, [[1.3, -1.95]], P.ember, 0.17);
        b.stroke('1,-1.5 .9,-.4 1.2,.8', VOID, 0.2, 0.8);
        b.stroke('1.1,.5 1.6,.4 1.9,.5', 0x5a1014, 0.24);
        b.form(
          '!-2.3,1.6 -2.9,-1 -2.4,-3.8 -.6,-5.2 1.2,-4.8 !2.1,-3.3 .7,-3.2 -.4,-1.8 !-.7,1.4',
          P.soot,
          {
            shade: 0.7,
          },
        );
        // A crown of needles, tall as a tower.
        for (const [x, y, u, v] of [
          [-1.7, -4, -3.4, -6.4],
          [-0.9, -4.7, -1.9, -8.4],
          [0, -4.9, -0.2, -10],
          [0.9, -4.7, 1.6, -8.2],
          [1.7, -3.9, 3.1, -6],
        ])
          b.form(`!${x - 0.3},${y + 0.3} !${u},${v} !${x + 0.3},${y + 0.3}`, P.tarnish, {
            shade: 0.14,
            glint: 0.1,
          });
        b.form('!-2.4,-3.2 0,-4.9 !2.2,-3.6 !2.2,-3 0,-4.1 !-2.3,-2.5', P.tarnish, { shade: 0.2 });
        b.gem(0.4, -4.1, 0.26, P.ember);
      },
    }),
    weapon: {
      box: [-3.4, -4, 15.6, 5.6],
      paint(b) {
        b.form('!-2.6,-.3 1.4,-.3 !1.4,.3 !-2.6,.3', P.leather, { shade: 0.2 });
        // A sickle of black glass.
        b.form('!1.4,-.7 6,-1.6 10.6,-.6 13.4,2 !14.6,5.2 12,2.6 9.4,1.1 5.6,.5 !1.4,.8', P.night, {
          shade: 0.6,
          glint: 0.14,
        });
        b.stroke('1.8,.7 5.6,.4 9.4,1 12,2.5 14.4,5', P.night[5], 0.18, 0.95);
        b.stroke('3,-.4 7,-.8 10.8,.4', P.ember[2], 0.16, 0.9);
        b.gem(1.4, 0, 0.44, P.ember, P.tarnish);
      },
    },
    cloths: [
      veil(P.soot, -0.8, -3.4, 25, 2.6),
      skirt(P.night, 'back', -0.8, 18, 3, -8),
      skirt(P.night, 'back', 0.8, 16, 1.8, 3),
      skirt(P.night, 'front', 0.4, 15.4, 1.7, 1, P.tarnish[2]),
    ],
  },
);

/** A strip of a wing that moths have been at. */
function tatter(long: number, half: number): Part {
  const l = long;
  const w = half;
  return {
    box: [-w - 0.6, -0.8, w + 0.6, l + 0.6],
    clean: true,
    paint(b) {
      const o = `!-.14,0 !.2,0 ${w * 0.8},${l * 0.2} ${w},${l * 0.55} !${w * 0.7},${l * 0.74} !${w * 0.95},${l * 0.8} !${w * 0.3},${l * 0.94} !${w * 0.1},${l * 0.82} !${-w * 0.3},${l} !${-w * 0.6},${l * 0.78} ${-w},${l * 0.5} ${-w * 0.5},${l * 0.15}`;
      b.form(o, P.night, { shade: 0.4, glint: 0.1, ink: 0.05 });
      b.veil(o, P.oxblood[2], 0.7, [0, l * 0.3], [0, l]);
      b.stroke(`0,0 ${w * 0.2},${l * 0.5} 0,${l * 0.9}`, P.night[4], 0.16, 0.7);
      for (const v of [0.34, 0.56]) {
        b.stroke(`${w * 0.1},${l * v} ${w * 0.7},${l * (v + 0.1)}`, P.night[0], 0.12, 0.8);
        b.stroke(`${w * 0.1},${l * v} ${-w * 0.7},${l * (v + 0.1)}`, P.night[0], 0.12, 0.8);
      }
    },
  };
}

/* ---- Heaven ---- */

const goldPlate = ascended({
  ...ASCENDED,
  plate: P.pale,
  trim: P.tarnish,
  cloth: P.oxblood,
  hood: P.sackcloth,
});

/** Keeper of the law, who found nobody without guilt and so never put down the sword. */
export const justicar = foe(
  'justicar',
  { af: 10, ef: 60, ab: 30, eb: 60, wp: 62, two: 1, lean: 5 },
  {
    ...goldPlate,
    grip: -6,
    reach: [24.7, 0.8],
    broad: 1.9,
    hips: 1,
    back: [0xffe2a8, 0.5],
    limbs: {
      ...built(goldPlate.limbs, 1.16, 1),
      quill: goldPlate.limbs.quill,
      down: goldPlate.limbs.down,
    },
    chest: wider(goldPlate.chest, 1.18, (b) => {
      // Scales, cut into the breastplate.
      b.stroke('.6,.6 .7,2.6 .6,4.6', P.tarnish[4], 0.16);
      b.stroke('-.9,1.5 .6,1.1 2.1,1.4', P.tarnish[4], 0.16);
      for (const x of [-0.9, 2.1])
        b.stroke(`${x - 0.6},2.7 ${x},3.2 ${x + 0.5},2.7`, P.tarnish[4], 0.2);
    }),
    halo: undefined,
    head: mask({
      box: [-6.4, -11, 5.4, 2.8],
      paint(b) {
        // Wings of steel rise from the temples.
        for (const [k, tone] of [
          [0, -0.9],
          [1, 0],
        ])
          for (let i = 0; i < 4; i++) {
            const [x, y] = [-0.9 - i * 0.5 + (1 - k) * 0.9, -2.6 + i * 0.5];
            const l = 7.6 - i * 1.4;
            b.form(
              `!${x + 0.5},${y} ${x + 0.1},${y - l * 0.5} !${x - l * 0.34},${y - l} ${x - 0.9},${y - l * 0.4} !${x - 0.5},${y + 0.3}`,
              P.tarnish,
              { shade: 0.3, glint: 0.14, lift: tone },
            );
          }
        b.form(
          '!-1.9,1.8 -2.2,-1 -1.6,-3.4 .2,-4.5 1.9,-3.7 !2.8,-1.6 !2.4,.6 !1.4,2.2 0,2.2',
          P.pale,
          {
            shade: 0.9,
            glint: 0.3,
          },
        );
        // The slot of the visor is a pair of scales.
        b.stroke('.3,-1.8 1.4,-2 2.7,-1.6', VOID, 0.5, 1, 0.8);
        b.stroke('1.6,-1.8 1.8,.2 1.5,1.8', VOID, 0.26, 1, 0.8);
        b.stroke('.8,-1.84 1.6,-1.9 2.4,-1.64', LIGHT[3], 0.17);
        b.glow(1.6, -1.8, 1.8, LIGHT[2], 0.5);
        b.trim('-2,-.8 -.6,-1.5 .2,-3 .4,-4.2', P.tarnish, 0.16);
        b.trim('-1.8,1.4 .2,1.9 1.6,1.8', P.tarnish, 0.16);
        b.stroke('.8,-4.2 1.9,-3 2.5,-1.8', P.pale[5], 0.16, 0.8);
      },
    }),
    weapon: {
      box: [-9.6, -4.4, 26, 4.4],
      paint(b) {
        b.form('!-7.6,-.4 1,-.4 !1,.4 !-7.6,.4', P.leather, { shade: 0.2 });
        for (let x = -7; x < 0.6; x += 0.55)
          b.stroke(`${x},.4 ${x + 0.24},-.4`, P.leather[0], 0.14);
        b.form('!-7.4,-.9 -8.8,-.8 !-9.4,0 -8.8,.8 !-7.4,.9', P.tarnish, { shade: 0.3 });
        sword(b, P.pale, 1.6, 25, 1.05);
        for (let i = 0; i < 7; i++) {
          const x = 4 + i * 2.2;
          b.stroke(`!${x},-.3 !${x + 0.5},.1 !${x},.5`, LIGHT[3], 0.13, 0.9);
        }
        b.form(
          '!.9,-.7 .7,-2.6 !-.3,-4.1 1.7,-3.4 !2.3,-.8 !2.3,.8 1.7,3.4 !-.3,4.1 .7,2.6 !.9,.7',
          P.tarnish,
          {
            shade: 0.3,
          },
        );
        b.gem(1.6, 0, 0.42, P.grace, P.tarnish);
      },
    },
    cloths: [
      cloak(P.oxblood, P.sackcloth, 25, 4, P.tarnish[3]),
      skirt(P.sackcloth, 'back', -0.8, 14.5, 2.2, -5, P.tarnish[2]),
      skirt(P.oxblood, 'front', 0.7, 14.5, 1.5, 0, P.tarnish[3]),
    ],
  },
);

/** A ring as wide as she is tall, with much of it gone. */
const brokenRing: Part = {
  box: [-15, -15, 15, 15],
  clean: true,
  aura: [15, 0xffdc90, 0.26],
  paint(b) {
    const { g } = b;
    const arc = (r: number, w: number, c: number, from: number, to: number): void => {
      g.beginPath();
      g.arc(0, 0, r, from, to);
      g.lineWidth = w;
      g.strokeStyle = css(c);
      g.stroke();
    };
    for (const [from, to] of [
      [-2.7, -0.5],
      [-0.3, 0.9],
      [1.5, 3.2],
    ]) {
      arc(11, 0.9, P.tarnish[0], from, to);
      arc(11, 0.6, P.tarnish[3], from + 0.01, to - 0.01);
      arc(11.16, 0.14, P.tarnish[5], from + 0.02, to - 0.02);
      arc(9.7, 0.2, LIGHT[2], from + 0.06, to - 0.08);
      for (let a = from + 0.08; a < to; a += 0.16)
        b.at(0, 0, (a * 180) / Math.PI + 90, () =>
          b.form(`!-.2,-11.4 !.2,-11.4 !0,${-13 - ((a * 25) % 1) * 1.6}`, P.tarnish, {
            shade: 0,
            glint: 0,
            ink: 0.05,
          }),
        );
    }
  },
};

/** First of the choir. She sang one note until the sky cracked, and has not breathed since. */
export const seraphine = foe(
  'seraphine',
  { af: 34, ef: 40, ab: 40, eb: 60, wp: 64, two: 0, lean: 4, head: 6, wing: 0.4 },
  {
    ...goldPlate,
    broad: 1.2,
    hips: 0.6,
    reach: [27.4, 2.1],
    back: [0xffeab8, 0.55],
    wear: [0.2, [0x1a1610, 0xf4ead0]],
    limbs: {
      ...sleeved(P.sackcloth, P.pale),
      quill: goldPlate.limbs.quill,
      down: goldPlate.limbs.down,
    },
    chest: {
      ...vest(P.sackcloth, P.tarnish),
      paint(b) {
        vest(P.sackcloth, P.tarnish).paint(b);
        // A collar of gold, and pipes of an organ from throat to belt.
        for (let i = 0; i < 6; i++) {
          const x = -1.2 + i * 0.55;
          b.form(
            `!${x - 0.2},.6 !${x + 0.2},.5 !${x + 0.2},${4.6 - Math.abs(i - 3) * 0.6} !${x},${5.2 - Math.abs(i - 3) * 0.6} !${x - 0.2},${4.6 - Math.abs(i - 3) * 0.6}`,
            P.tarnish,
            { shade: 0.14, glint: 0.08 },
          );
        }
        b.form('!-2.6,.4 -2,-1.4 0,-2 1.8,-1.6 !2.7,.2 1,1 !-1.2,1.1', P.tarnish, { shade: 0.4 });
        b.gem(0.5, -0.3, 0.4, P.grace, P.tarnish);
      },
    },
    hips2: girdle(P.sackcloth, P.tarnish),
    halo: { part: brokenRing, at: [-1.4, -4], turn: 6 },
    head: mask({
      box: [-4.6, -9.6, 4.6, 2.8],
      paint(b) {
        b.form(
          '!-1.6,1.8 -2.3,-.6 -2,-3.2 -.4,-4.6 1.4,-4.2 !2.1,-2.7 !1.9,-1.9 !2.5,-.8 !1.9,-.4 1.9,.5 1.3,1.8 .2,2.1',
          P.sackcloth,
          {
            shade: 0.7,
          },
        );
        // Bound eyes, and an open mouth full of light.
        b.form('!-2.3,-2.6 0,-2.8 !2.3,-2.5 !2.2,-1.4 0,-1.5 !-2.3,-1.4', P.oxblood, {
          shade: 0.2,
        });
        b.stroke('1.2,-1.4 1.1,-.4 1.3,.8', 0x5a1414, 0.22, 0.8);
        b.flat('1.3,.2 1.9,.1 2,.9 1.5,1.2', VOID);
        b.gem(1.66, 0.64, 0.2, LIGHT);
        b.glow(1.7, 0.6, 1.6, LIGHT[3], 0.6);
        for (const [x, y, l] of [
          [-1.8, -3.4, 2.6],
          [-1, -4.1, 3.8],
          [0, -4.5, 5],
          [1, -4.2, 3.8],
          [1.8, -3.4, 2.6],
        ])
          b.form(
            `!${x - 0.36},${y + 0.4} ${x - 0.3},${y - l * 0.5} !${x * 1.25},${y - l} ${x + 0.3},${y - l * 0.5} !${x + 0.36},${y + 0.4}`,
            P.tarnish,
            { shade: 0.16, glint: 0.1 },
          );
        b.form('!-2.3,-2.7 0,-4.3 !2.3,-3 !2.3,-3.7 0,-5 !-2.3,-3.5', P.tarnish, { shade: 0.2 });
      },
    }),
    weapon: {
      box: [-14, -5, 28.4, 5],
      clean: true,
      aura: [6, 0xffe6a0, 0.36, 23, 0],
      paint(b) {
        b.form('!-13,-.3 0,-.36 !19,-.36 !19,.36 0,.36 !-13,.3', P.tarnish, { shade: 0.2 });
        for (let x = -11; x < 19; x += 3) b.trim(`${x},-.5 ${x + 0.06},0 ${x},.5`, P.tarnish, 0.24);
        // A bell without a tongue, in a ring of rays.
        for (let i = 0; i < 12; i++)
          b.at(23, 0, i * 30, () =>
            b.form(`!-.24,-3 !0,${i % 2 ? -4 : -4.9} !.24,-3`, P.tarnish, {
              shade: 0.1,
              ink: 0.05,
            }),
          );
        const { g } = b;
        for (const [w, c] of [
          [0.9, P.tarnish[0]],
          [0.6, P.tarnish[3]],
          [0.16, P.tarnish[5]],
        ]) {
          g.beginPath();
          g.arc(23, 0, 3, 0, Math.PI * 2);
          g.lineWidth = w;
          g.strokeStyle = css(c);
          g.stroke();
        }
        b.gem(23, 0, 1.2, P.grace, P.tarnish);
      },
    },
    cloths: [
      veil(P.sackcloth, -0.8, -3.2, 26, 2.7),
      skirt(P.sackcloth, 'back', -0.8, 18, 3, -7, P.tarnish[2]),
      skirt(P.sackcloth, 'front', 0.4, 15.6, 2.3, 1, P.tarnish[3]),
    ],
  },
);

/** A feather that is only light. */
const shine = (long: number, half: number): Part => ({
  box: [-half - 1, -1, half + 1, long + 1],
  clean: true,
  paint(b) {
    const [l, w] = [long, half];
    const { g } = b;
    const wash = g.createLinearGradient(0, 0, 0, l);
    wash.addColorStop(0, css(LIGHT[1]));
    wash.addColorStop(0.4, css(LIGHT[3]));
    wash.addColorStop(1, `${css(LIGHT[2])}30`);
    const pts = along(`0,0 ${w},${l * 0.3} ${w * 0.8},${l * 0.7} 0,${l}`);
    g.beginPath();
    for (const [x, y] of pts) g.lineTo(x, y);
    for (const [x, y] of [...pts].reverse()) g.lineTo(-x * 0.7, y);
    g.closePath();
    g.globalAlpha = 0.85;
    g.fillStyle = wash;
    g.fill();
    g.globalAlpha = 1;
    b.stroke(`0,0 ${w * 0.2},${l * 0.4} 0,${l * 0.94}`, 0xffffff, 0.16, 0.9);
  },
});

const sunPlate = ascended({
  ...ASCENDED,
  plate: GILT,
  trim: P.pale,
  cloth: P.oxblood,
  hood: P.oxblood,
});
const raguelStance: Stance = { af: 14, ef: 64, ab: 34, eb: 60, wp: 8, two: 1, lean: 4, wing: 0.5 };
const raguelFigure = {
  ...sunPlate,
  broad: 2.2,
  hips: 1.3,
  back: [0xfff0c0, 0.55] as const,
  halo: undefined,
  limbs: { ...built(sunPlate.limbs, 1.3, 1), quill: shine(20, 0.9), down: shine(9, 0.8) },
  chest: wider(sunPlate.chest, 1.36, (b) => {
    b.gem(0.7, 1.6, 0.8, P.grace, GILT);
    for (let i = 0; i < 10; i++)
      b.at(0.7, 1.6, i * 36, () => b.stroke('0,-1.4 0,-2.6', i % 2 ? GILT[4] : GILT[5], 0.22));
  }),
  hips2: wider(girdle(P.oxblood, GILT), 1.3),
  head: mask({
    box: [-5, -10, 5, 3.4],
    clean: true,
    aura: [8, 0xffe6a0, 0.34, 0.6, -1.6],
    paint(b) {
      b.form('!-2.4,2.2 -3,-.8 -2.4,-3.8 -.4,-5.2 !1.9,-4.8 !2.8,-3.4 !2.2,2 .2,2.8', GILT, {
        shade: 1,
        glint: 0.32,
      });
      // Nothing is in there but dark, and in the dark a light.
      b.form(
        '!-.1,-3.4 1.6,-3.9 !2.7,-3 !2.7,.6 1.6,2.1 !.2,1.2',
        [VOID, VOID, VOID, 0x0a0806, 0x1a140c, 0x2a2014],
        {
          shade: 0,
          glint: 0,
        },
      );
      b.glow(1.5, -1.3, 2.6, LIGHT[2], 0.5);
      b.stroke('.7,-1.6 1.5,-1.75 2.4,-1.4', LIGHT[4], 0.24);
      b.stroke('1.2,-2.9 1.5,-1.4 1.3,.8', LIGHT[3], 0.1, 0.7);
      b.trim('.1,-3.4 -.3,-1.2 .2,1.4', GILT, 0.2);
      // A crest like the rays of a morning.
      for (const [x, y, l, a] of [
        [-2.2, -3.4, 3, -46],
        [-1.4, -4.4, 4.4, -28],
        [-0.3, -5, 5.2, -10],
        [0.9, -5, 4.2, 8],
      ])
        b.at(x, y, a, () =>
          b.form(`!-.42,.5 -.3,${-l * 0.6} !0,${-l} .3,${-l * 0.6} !.42,.5`, GILT, {
            shade: 0.2,
            glint: 0.12,
          }),
        );
      b.stroke('-1.9,-3.2 -.4,-4.6 1.6,-4.4', GILT[5], 0.18, 0.8);
    },
  }),
  cloths: [
    cloak(P.oxblood, GILT, 23, 3.4, GILT[3]),
    skirt(P.oxblood, 'back', -0.8, 14, 2.2, -5, GILT[3]),
    skirt(P.oxblood, 'front', 0.7, 14, 1.6, 0, GILT[3]),
  ],
};

/** The archangel, who was made of light and had to be given armour to be seen. */
export const raguel = foe('raguel', raguelStance, {
  ...raguelFigure,
  weapon: {
    box: [-21, -5, 27, 5],
    aura: [6, 0xffe6a0, 0.4, 17, 0],
    paint(b) {
      b.form('!-18,-.34 0,-.4 !13,-.42 !13,.42 0,.4 !-18,.34', P.leather, { shade: 0.2 });
      for (let x = -16; x < 12; x += 3.4) b.trim(`${x},-.6 ${x + 0.06},0 ${x},.6`, GILT, 0.34);
      b.form('!-18,-.7 !-20.6,0 !-18,.7', GILT, { shade: 0.2 });
      for (let i = 0; i < 10; i++)
        b.at(14, 0, i * 36 + 18, () =>
          b.form(`!-.4,-1.6 !0,${i % 2 ? -3.4 : -4.5} !.4,-1.6`, GILT, { shade: 0.16, glint: 0.1 }),
        );
      b.form('!15,-1.1 !17.6,-2.1 22,-1.1 !26.3,0 22,1.1 !17.6,2.1 !15,1.1', P.pale, {
        shade: 0.8,
        lift: 0.3,
      });
      b.stroke('16,0 21,0 25.6,0', LIGHT[3], 0.34);
      b.stroke('16,0 21,0 25.6,0', 0xffffff, 0.12);
      b.gem(14, 0, 1.3, P.grace, GILT);
    },
  },
});
/** While his spear stands somewhere else. */
export const raguelBare = foe('raguelBare', raguelStance, raguelFigure);

export const LORD_DOLLS = {
  moloch,
  vexa,
  justicar,
  seraphine,
  archangel: raguel,
} as const satisfies Record<string, Doll>;
/** How much taller than a champion they are. */
export const LORD_SIZE = 1.86;
