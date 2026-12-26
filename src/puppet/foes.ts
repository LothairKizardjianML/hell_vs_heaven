import type { Tones } from '../art/carve';
import type { Stance } from '../art/poses';
import type { Faction } from '../content/factions';
import { armPart } from './arms';
import { ASCENDED, ascended } from './ascended';
import type { Brush } from './brush';
import { DAMNED, damned } from './damned';
import type { Doll, Part } from './doll';
import {
  built,
  cloak,
  eyes,
  flame,
  gaunt,
  girdle,
  hood,
  horn,
  mask,
  ribs,
  skirt,
  sleeved,
  veil,
  vest,
  type Figure,
} from './horde';
import { P } from './palette';

/**
 * The foes that walk on two legs: whoever is left of the armies of both sides. They are as slender as
 * the champions, and each is known by one thing: candles on a helm, a cage of fire, a broken crown.
 */

export const foe = (id: string, stance: Stance, figure: Figure): Doll => ({
  ...figure,
  id,
  actor: { stance, blow: () => null },
});

const CHARRED: Tones = [0x080607, 0x1c1413, 0x33241f, 0x50392e, 0x806048, 0xd0a880];
const WAN: Tones = [0x17130f, 0x3c342b, 0x675b4c, 0x958771, 0xc4b69c, 0xf0e6d0];
const RUST: Tones = [0x0b0706, 0x231410, 0x41261b, 0x684029, 0x9c7050, 0xe0c0a0];
/** Stone that stood in the rain for an age. */
export const STONE: Tones = [0x101012, 0x2d2d30, 0x515152, 0x7e7c78, 0xb0aca2, 0xe8e2d4];
const SHADE = 0x050405;

const bones = { leg: [8.4, 8.2], arm: [5.6, 5.4], torso: 8.6, broad: 1.4, hips: 0.75 } as const;

const blade = (b: Brush, t: Tones, o: string, edge: string): void => {
  b.form(o, t, { shade: 0.5, glint: 0.12 });
  b.stroke(edge, t[4], 0.26, 0.7);
  b.stroke(edge, t[5], 0.11, 0.9);
};

/* ---- Hell ---- */

/** A soldier who burned with his post, and still keeps it. */
const husk = foe(
  'husk',
  {
    af: 22,
    ef: 66,
    ab: 44,
    eb: 58,
    wp: 44,
    two: 0,
    lean: 20,
    head: -8,
    lf: 40,
    kf: 56,
    lb: -8,
    kb: 40,
  },
  {
    ...bones,
    ink: 0x040303,
    back: [0xd8693a, 0.4],
    wear: [0.7, [0x050404, 0x9a7a60]],
    limbs: gaunt(CHARRED, P.soot, RUST),
    chest: ribs(CHARRED, P.leather, P.ember),
    hips2: girdle(P.soot, P.leather),
    head: mask({
      box: [-4.4, -8.4, 4.4, 2.2],
      paint(b) {
        b.form(
          '!-1,1.2 -1.5,-.6 -1.4,-2.6 .2,-3.6 1.7,-2.8 !2.1,-1.4 !1.7,.4 1.1,1.5 .2,1.3',
          CHARRED,
          {
            shade: 0.7,
          },
        );
        b.flat('.2,-1.5 1.9,-1.6 1.9,-.5 .5,-.4', SHADE);
        b.stroke('.5,.5 1.1,.6 1.7,.3', CHARRED[0], 0.16);
        eyes(b, [[1.25, -1.05]], P.ember, 0.18);
        // An iron cap that slid over the brow, with one horn broken.
        horn(b, '-.8,-3 -2.2,-4.2 -2.6,-6 -1.7,-7.7', P.horn, 0.95);
        horn(b, '1,-3.4 1.9,-4.2 2.3,-5', P.horn, 0.8);
        b.form(
          '!-2.1,-.4 -2.2,-2.6 -.9,-4 .8,-4 2,-2.9 !2.5,-1.5 .4,-1.9 !-1.1,-1.3 !-1.3,.6',
          RUST,
          {
            shade: 0.8,
          },
        );
        b.trim('-1.3,-1.2 .4,-1.8 2.4,-1.45', RUST, 0.12);
        b.form('!1.7,-1.7 !2.1,-1.7 !2.3,.1 !1.9,0', RUST, { shade: 0.2 });
      },
    }),
    weapon: {
      box: [-4.6, -3.4, 15.4, 3.4],
      paint(b) {
        b.form('!-3.8,-.34 1,-.34 !1,.34 !-3.8,.34', P.leather, { shade: 0.2 });
        // A cleaver of the kitchens, notched to the back.
        blade(
          b,
          RUST,
          '!1.2,-.6 6,-1.1 10.4,-2 !14.4,-2.9 !13.6,-.9 !12.6,-.7 12,.6 !10.7,.4 9.4,1.2 !8.2,.8 5,1 !1.2,.7',
          '1.6,.6 5,.9 8,.8',
        );
        b.stroke('2,-.3 7,-.7 12.6,-2', RUST[0], 0.16, 0.7);
        b.form('!.6,-1.3 !1.4,-1.4 !1.5,1.5 !.7,1.4', RUST, { shade: 0.2 });
      },
    },
    cloths: [skirt(P.soot, 'back', -0.9, 10, 1.5, -6), skirt(P.oxblood, 'front', 0.6, 9, 1, 0)],
  },
);

/** A priest whose head is gone. What he prayed to burns in a cage where it was. */
const pyre = foe(
  'pyre',
  { af: 30, ef: 60, ab: 20, eb: 90, wp: 78, two: 1, lean: 8 },
  {
    ...bones,
    grip: -5,
    ink: 0x040303,
    back: [0xd8693a, 0.45],
    wear: [0.4, [0x050404, 0x8a5a48]],
    limbs: sleeved(P.oxblood, CHARRED),
    chest: vest(P.oxblood, P.brass),
    hips2: girdle(P.oxblood, P.leather),
    head: mask({
      box: [-4.6, -8, 4.6, 2.6],
      clean: true,
      aura: [7, 0xff7a24, 0.5, 0, -2.4],
      paint(b) {
        b.form('!-1.2,1.8 -1.6,.2 0,-.4 1.6,.1 !1.3,1.8', P.oxblood, { shade: 0.4 });
        flame(b, 0.2, -1.2, 2.5, P.ember);
        flame(b, -0.9, -1.2, 1.5, P.ember);
        flame(b, 1.2, -1.1, 1.4, P.ember);
        // Bars, a crown at the top, and a ring to hang it by.
        for (const x of [-2.2, -0.8, 0.9, 2.3])
          b.stroke(`${x * 0.7},-.3 ${x * 1.08},-2.6 ${x * 0.5},-5.2`, P.scorched[1], 0.36, 1, 0.8);
        for (const x of [-2.2, -0.8, 0.9, 2.3])
          b.stroke(
            `${x * 0.7 + 0.1},-.4 ${x * 1.08 + 0.1},-2.6 ${x * 0.5 + 0.1},-5.1`,
            P.ember[2],
            0.1,
            0.9,
          );
        b.form('!-2,-.5 0,0 !2.1,-.5 !2.2,.3 0,.8 !-2.1,.3', P.scorched, { shade: 0.2 });
        b.form(
          '!-1.3,-4.7 0,-4.4 !1.4,-4.7 !1.1,-5.6 !.6,-5 !.1,-6.8 !-.5,-5 !-1.1,-5.8',
          P.scorched,
          {
            shade: 0.2,
          },
        );
      },
    }),
    weapon: {
      box: [-13, -4, 15, 4],
      paint(b) {
        b.form('!-12,-.3 0,-.36 !10,-.4 !10,.4 0,.36 !-12,.3', P.driftwood, {
          shade: 0.2,
          lift: -0.8,
        });
        for (const x of [-9, -5, 4, 7]) b.stroke(`${x},-.4 ${x + 0.4},.4`, P.brass[3], 0.3);
        // A hand of iron holds a coal.
        b.glow(12, 0, 3.4, 0xff8a24, 0.8);
        b.gem(12, 0, 0.9, P.ember);
        for (const s of [-1, 1])
          b.stroke(
            `!9.6,${s * 0.2} 10.8,${s * 1.7} 13,${s * 1.6} !14.2,${s * 0.3}`,
            P.scorched[3],
            0.4,
            1,
            0.5,
          );
      },
    },
    cloths: [
      cloak(P.soot, P.oxblood, 20, 3),
      skirt(P.oxblood, 'back', -0.5, 15.6, 2.5, -4),
      skirt(P.oxblood, 'front', 0.3, 15.4, 2.2, 1, P.brass[2]),
    ],
  },
);

/** The one who carried out the sentences. Nobody told him that the court is closed. */
const headsman = foe(
  'headsman',
  { af: 26, ef: 40, ab: 30, eb: 50, wp: -52, two: 0, lean: 14, lf: 26, kf: 30, lb: -20, kb: 20 },
  {
    ...bones,
    broad: 2.5,
    hips: 1.5,
    reach: [22.4, 3],
    ink: 0x040303,
    back: [0xd8693a, 0.42],
    wear: [0.9, [0x050404, 0x9a8070]],
    limbs: built(damned({ ...DAMNED, plate: P.scorched }).limbs, 1.42, 1),
    chest: ((c: Part): Part => ({
      box: [-5.6, -4, 5.6, 9.8],
      paint(b) {
        b.at(0, 0, 0, () => c.paint(b), 1.45, 1);
        // An apron of hide, stiff with what fell on it.
        b.form('!-1.9,1.6 .4,2.1 !2.8,1.4 3.2,5 !2.6,9.4 0,9.7 !-1.9,9.3 -2.2,5', P.leather, {
          shade: 0.8,
        });
        b.stroke('.6,3 1.4,5.4 .8,9', 0x3a0a0a, 0.9, 0.55);
        b.stroke('-.8,4 -.6,6.4 -1.2,9', 0x3a0a0a, 0.5, 0.5);
      },
    }))(ribs(CHARRED, P.leather)),
    hips2: ((c: Part): Part => ({
      box: [-4, -4.4, 4, 2.8],
      paint: (b) => b.at(0, 0, 0, () => c.paint(b), 1.45, 1),
    }))(girdle(P.soot, P.leather)),
    head: mask({
      box: [-4.4, -8.8, 5, 2.8],
      paint(b) {
        // A helm like a spire laid over him, without a face.
        b.form('!-2,2 -2.3,-1 -1.6,-4 !.6,-8 2.6,-4.2 !4,-1 !2.6,1.9 .2,2.4', P.scorched, {
          shade: 1,
          glint: 0.3,
        });
        b.stroke('!.6,-7.8 2.2,-3.6 2.5,1.8', P.scorched[5], 0.18, 0.75);
        b.stroke('!.7,-7.6 1.9,-3.6 2.1,1.8', P.scorched[0], 0.2, 0.6);
        b.trim('-2.1,.9 .2,1.4 2.8,.9', P.brass, 0.14);
        b.stroke('2,-2 3.4,-1.5', 0x000000, 0.44, 1, 0.8);
        b.stroke('2.3,-1.9 3.2,-1.6', P.ember[3], 0.16);
        for (const y of [-0.6, 0, 0.6]) b.stroke(`2.4,${y} 3,${y + 0.1}`, 0x000000, 0.18, 0.9, 0.6);
        b.engrave('-1.8,-1 -.4,-2.4 .9,-5.6', P.scorched, 0.12);
      },
    }),
    weapon: {
      box: [-9, -5, 23.4, 5.4],
      paint(b) {
        b.form('!-8,-.5 4,-.55 !7,-.6 !7,.6 4,.55 !-8,.5', P.driftwood, { shade: 0.3, lift: -0.8 });
        for (let x = -6; x < 3; x += 0.7) b.stroke(`${x},.5 ${x + 0.3},-.5`, P.leather[1], 0.2);
        blade(
          b,
          P.scorched,
          '!6,-1.6 10,-3 16,-3.4 !22.4,-2.6 !21,-.4 !22.2,1.6 20.4,3.2 !18.2,2.9 !17.4,3.8 12,3.6 !6,1.6',
          '7,1.9 12,3.4 17.2,3.6',
        );
        b.engrave('8,-1.6 14,-2.2 20,-1.8', P.scorched, 0.16);
        b.flat('19,-1.4 19.9,-1.4 19.9,-.5 19,-.5', 0x000000);
        b.stroke('13,3 14.6,1.4 17,3.2', 0x4a0c0c, 0.8, 0.5);
      },
    },
    cloths: [
      cloak(P.soot, P.oxblood, 19, 3.6),
      skirt(P.soot, 'back', -1, 12, 2.3, -6),
      skirt(P.leather, 'front', 0.6, 11, 1.9, 0),
    ],
  },
);

/* ---- Heaven ---- */

/** A pilgrim in arms, with the candles of a vigil melted onto the helm. */
const pilgrim = foe(
  'pilgrim',
  { af: 12, ef: 72, ab: 40, eb: 70, wp: 56, two: 0, lean: 12, lf: 26, kf: 30, lb: -14, kb: 18 },
  {
    ...bones,
    ink: 0x070608,
    back: [0xffe2a8, 0.4],
    wear: [0.6, [0x1a1610, 0xf4ead0]],
    limbs: gaunt(WAN, P.sackcloth, P.pale),
    chest: vest(P.sackcloth, P.brass),
    hips2: girdle(P.sackcloth, P.leather),
    head: mask({
      box: [-3.6, -8.8, 3.8, 2.4],
      aura: [6, 0xffc860, 0.36, 0.2, -6.4],
      paint(b) {
        b.form('!-1.9,1.5 -2,-1.4 !-1.8,-3.7 .2,-4.3 !2.1,-3.7 !2.5,-1.4 !2,1.7 .3,2.1', P.pale, {
          shade: 0.9,
          lift: -0.5,
        });
        b.stroke('1.2,-3.9 1.5,-1.4 1.2,1.8', P.pale[5], 0.14, 0.7);
        // A cross of light and dark is all there is to see.
        b.stroke('.3,-1.6 1.5,-1.7 2.4,-1.5', 0x000000, 0.36, 1, 0.9);
        b.stroke('1.35,-2.6 1.4,-.9 1.3,1', 0x000000, 0.2, 1, 0.8);
        b.stroke('.8,-1.62 1.6,-1.66 2.2,-1.54', P.grace[3], 0.12, 0.8);
        b.trim('-1.9,-3.4 .2,-3.9 2.2,-3.4', P.brass, 0.14);
        b.trim('-1.85,1 .3,1.6 2,1.2', P.brass, 0.12);
        for (const [x, y, h] of [
          [-1.2, -3.9, 1.7],
          [-0.1, -4.1, 2.5],
          [0.9, -4, 1.4],
          [1.6, -3.7, 0.9],
        ]) {
          b.form(
            `!${x - 0.36},${y - h} !${x + 0.36},${y - h} !${x + 0.42},${y + 0.4} !${x + 0.1},${y + 1.4} !${x - 0.4},${y + 0.5}`,
            P.bone,
            { shade: 0.2, glint: 0.1 },
          );
          flame(b, x, y - h - 0.2, 0.7, P.grace);
        }
      },
    }),
    weapon: {
      box: [-4.6, -3, 16.4, 3],
      paint(b) {
        b.form('!-3.4,-.3 .8,-.3 !.8,.3 !-3.4,.3', P.leather, { shade: 0.2 });
        b.gem(-3.8, 0, 0.42, P.brass);
        blade(
          b,
          P.pale,
          '!1.2,-.72 8,-.6 !13.4,-.5 !15.4,.05 !13.2,.55 8,.62 !1.2,.72',
          '2,-.6 8,-.5 14.6,-.05',
        );
        b.stroke('1.8,.05 7,.05 12,.05', P.pale[1], 0.22, 0.8);
        b.form('!.7,-2.2 !1.3,-2.2 1.4,0 !1.3,2.2 !.7,2.2 .6,0', P.brass, { shade: 0.2 });
      },
    },
    cloths: [
      cloak(P.sackcloth, P.driftwood, 15, 2.4),
      skirt(P.sackcloth, 'back', -0.7, 12.4, 1.8, -5),
      skirt(P.sackcloth, 'front', 0.5, 12, 1.4, 0, P.brass[2]),
    ],
  },
);

/** An archer of the walls. The hood hides that there is nobody under it. */
const warden = foe(
  'warden',
  { af: 40, ef: 26, wp: -8, two: 0, lean: 4 },
  {
    ...ascended({ ...ASCENDED, plate: P.driftwood, hood: P.moss, cloth: P.moss }),
    halo: undefined,
    winged: undefined,
    grip: -8,
    head: mask({
      box: [-3.8, -7, 4, 3],
      paint(b) {
        hood(b, P.moss, P.brass, () => {
          b.form('!.2,-3.2 1.3,-3.4 2,-2.2 !1.9,-.4 1.2,1.1 .4,.4', P.pale, {
            shade: 0.5,
            lift: -0.8,
          });
          b.stroke('.9,-1.9 1.4,-2 1.9,-1.8', 0x000000, 0.3, 1, 0.5);
          b.stroke('1.2,-1.9 1.6,-1.9', P.grace[4], 0.13);
        });
      },
    }),
    weapon: armPart('bow', 0),
    string: 0xd8ccb0,
    cloths: [
      cloak(P.moss, P.driftwood, 21, 3.2),
      skirt(P.driftwood, 'back', -0.7, 11, 1.7, -5),
      skirt(P.moss, 'front', 0.6, 11, 1.2, 0, P.brass[2]),
    ],
  },
);

/** A statue of a king that stepped off its base. Gold was poured into its cracks. */
const colossus = foe(
  'colossus',
  { af: 22, ef: 34, ab: 26, eb: 44, wp: -56, two: 0, lean: 8, lf: 20, kf: 18, lb: -16, kb: 12 },
  {
    ...ascended({ ...ASCENDED, plate: STONE, trim: STONE, cloth: STONE, hood: STONE }),
    broad: 2.5,
    hips: 1.4,
    reach: [20.4, 3.6],
    halo: undefined,
    winged: undefined,
    wear: [1.4, [0x141416, 0xd8a848]],
    limbs: built(ascended({ ...ASCENDED, plate: STONE, trim: P.tarnish }).limbs, 1.45, 1),
    chest: ((c: Part): Part => ({
      box: [-5.6, -4, 5.6, 9.8],
      paint(b) {
        b.at(0, 0, 0, () => c.paint(b), 1.45, 1);
        for (const o of [
          '!-2.6,-.4 !-1.2,1 !-1.8,2.6 !-.2,4 !-.6,6',
          '!-1.2,1 !.8,1.6 !1.2,.4',
          '!-.2,4 !1.8,4.6',
        ]) {
          b.stroke(o, 0x1a1008, 0.34, 0.9);
          b.stroke(o, P.grace[2], 0.18);
          b.stroke(o, P.grace[4], 0.07);
        }
      },
    }))(ascended({ ...ASCENDED, plate: STONE, trim: STONE, hood: STONE }).chest),
    hips2: ((c: Part): Part => ({
      box: [-4, -4.4, 4, 2.8],
      paint: (b) => b.at(0, 0, 0, () => c.paint(b), 1.45, 1),
    }))(girdle(STONE, P.tarnish)),
    head: mask({
      box: [-4.4, -9, 4.4, 2.6],
      paint(b) {
        // Marble hair and a marble face, and half of it is gone.
        b.form('!-1.9,1.6 -2.6,-.6 -2.4,-3 -.8,-4.6 1,-4.4 !2,-3 .4,-1.4 !-.4,1.7', STONE, {
          shade: 0.8,
        });
        for (const o of ['-2.2,-.8 -1.9,-2.8 -.6,-4.1', '-1.6,1 -1.5,-1.6 -.4,-3.2'])
          b.stroke(o, STONE[0], 0.24, 0.6);
        b.form(
          '!-.5,-3.2 1.4,-3.8 2.2,-2.6 !2.1,-2 !2.9,-.6 !2.3,-.3 !2.3,.5 1.7,1.8 .5,1.9 !-.5,.2',
          STONE,
          {
            shade: 0.6,
            lift: 0.3,
          },
        );
        b.stroke('.7,-2 1.4,-2.3 2.1,-2', STONE[0], 0.24, 0.9);
        b.stroke('.9,-1.6 1.5,-1.4 2,-1.6', STONE[1], 0.16, 0.9);
        b.stroke('1.4,.6 1.9,.5 2.4,.6', STONE[0], 0.13, 0.9);
        for (const o of ['!.2,-3.4 !.9,-1.8 !.3,-.4 !1.1,1.7']) {
          b.stroke(o, 0x1a1008, 0.3, 0.9);
          b.stroke(o, P.grace[3], 0.14);
        }
        // Walls and towers of a city that he was king of.
        b.form(
          '!-2.5,-3.2 -2.5,-4.2 !-2.8,-6 !-1.9,-6 !-1.8,-5 !-.9,-5.2 !-1,-7.4 !.1,-7.5 !.2,-5.4 !1.1,-5.2 !1.2,-6.6 !2.1,-6.4 !2,-4 !2.3,-2.9 .2,-3.8',
          STONE,
          { shade: 0.5, lift: -0.2 },
        );
        b.flat('-.7,-6.4 -.3,-6.4 -.3,-5.7 -.7,-5.7', 0x0a0a0c);
      },
    }),
    weapon: {
      box: [-9, -5, 21.4, 5],
      paint(b) {
        b.form('!-8,-.6 6,-.7 !11,-.8 !11,.8 6,.7 !-8,.6', STONE, { shade: 0.3, lift: -0.4 });
        // The head of a column, still with its leaves.
        b.form(
          '!10,-1.8 !11.4,-2.2 !12,-3.6 !18.6,-3.9 !20.2,-3 !20.4,2.8 !19,3.8 !12,3.6 !11.4,2.2 !10,1.8',
          STONE,
          {
            shade: 1,
          },
        );
        for (const y of [-2.4, -0.9, 0.7, 2.2])
          b.stroke(`12.4,${y} 15,${y * 1.08} 18.4,${y * 1.1}`, STONE[0], 0.24, 0.7);
        b.trim('19.2,-3.4 19.4,0 19.2,3.2', P.tarnish, 0.24);
        b.trim('11.8,-3 11.9,0 11.8,3', P.tarnish, 0.2);
        b.stroke('!14,-3.6 !14.8,-1.4 !13.9,.4 !15.2,3.5', 0x1a1008, 0.34, 0.9);
        b.stroke('!14,-3.6 !14.8,-1.4 !13.9,.4 !15.2,3.5', P.grace[3], 0.16);
      },
    },
    cloths: [
      skirt(P.sackcloth, 'back', -1, 12, 2.2, -5),
      skirt(P.sackcloth, 'front', 0.6, 12, 1.8, 0, P.tarnish[2]),
    ],
  },
);

/** She weeps for the fallen until they get up again. */
const mourner = foe(
  'mourner',
  { af: 60, ef: 62, ab: 66, eb: 50, wp: 90, two: 0, lean: 8, head: 14 },
  {
    ...bones,
    broad: 1.1,
    hips: 0.5,
    ink: 0x070608,
    back: [0xffe2a8, 0.5],
    limbs: sleeved(P.shroud, WAN),
    chest: vest(P.shroud, P.pale),
    hips2: girdle(P.shroud, P.pale),
    head: mask({
      box: [-4.4, -8, 4.4, 3],
      clean: true,
      paint(b) {
        // A face under wet cloth.
        b.form(
          '!-1.6,1.8 -2.2,-.8 -1.9,-3.4 -.2,-4.7 1.5,-4.2 !2.2,-2.6 !2,-1.9 !2.6,-.8 !2,-.4 2,.5 1.4,1.7 .4,2.2',
          P.shroud,
          {
            shade: 0.8,
            lift: 0.6,
          },
        );
        b.stroke('.6,-2 1.3,-1.7 1.9,-2', P.shroud[0], 0.3, 0.75);
        b.stroke('1.2,.6 1.7,.5 2.1,.7', P.shroud[0], 0.16, 0.7);
        for (const o of [
          '-1.4,-3.6 -.4,-1 -.4,2',
          '.3,-4.4 .3,-1.6 .7,1.9',
          '1.3,-1.6 1.1,.2 1.3,1.6',
        ])
          b.stroke(o, P.shroud[1], 0.2, 0.5);
        // What she wept has run through it.
        b.stroke('1.2,-1.6 1.3,0 1.1,2', P.grace[2], 0.2, 0.8);
        b.stroke('1.2,-1.6 1.3,0 1.1,2', P.grace[4], 0.08);
        b.form(
          '!-2.1,-2.6 0,-4.2 !2.1,-3 !2,-3.7 !1.2,-4 !1,-5.6 !.4,-4.5 !-.4,-6.2 !-.8,-4.5 !-1.8,-5.2 !-1.7,-3.8 !-2.4,-3.3',
          P.tarnish,
          {
            shade: 0.3,
          },
        );
      },
    }),
    weapon: {
      box: [-2, -3.6, 9.4, 3.6],
      clean: true,
      aura: [6.4, 0xffd070, 0.4, 6, 0],
      paint(b) {
        b.stroke('0,0 2.4,.1 4.4,0', P.tarnish[3], 0.24, 1, 0.8);
        b.form('!4,-1.4 5,-1.7 !7.4,-1.4 !8.2,0 !7.4,1.4 5,1.7 !4,1.4', P.tarnish, { shade: 0.3 });
        b.flat('5,-1 7,-1 7.4,0 7,1 5,1', P.ember[1]);
        b.gem(6.1, 0, 0.7, P.grace);
        b.stroke('4.8,-1.6 5.4,0 4.8,1.6', P.tarnish[4], 0.16);
      },
    },
    cloths: [
      veil(P.shroud, -0.6, -3.2, 21, 2.6),
      skirt(P.shroud, 'back', -0.7, 17, 2.6, -5),
      skirt(P.shroud, 'front', 0.3, 15.8, 2.2, 1, P.pale[2]),
    ],
  },
);

export type FoeKind = 'grunt' | 'caster' | 'brute' | 'mourner';

/** Who shows a kind of foe on each side, and how much larger than a champion it is. */
export const FOE_DOLLS: Record<FoeKind, Record<Faction, Doll>> = {
  grunt: { hell: husk, heaven: pilgrim },
  caster: { hell: pyre, heaven: warden },
  brute: { hell: headsman, heaven: colossus },
  // Heaven alone has mourners.
  mourner: { hell: mourner, heaven: mourner },
};
export const FOE_SIZE: Record<FoeKind, number> = {
  grunt: 0.8,
  caster: 0.94,
  brute: 1.34,
  mourner: 1.06,
};
