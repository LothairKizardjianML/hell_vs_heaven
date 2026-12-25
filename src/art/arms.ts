import type { Slab, Tones } from './carve';
import { T } from './tones';
import type { WeaponClass } from '../content/weapons';

/**
 * The eight weapons of the champions, drawn along x with the grip at (0, 0). Each has its own story
 * of wear, and its make changes with its rarity: plain, engraved, fiery or gilded, then forged anew.
 */

/** Angle at which each one is carried, where the far hand holds it, and whether there are two. */
export const HOLD: Record<WeaponClass, { grip?: number; pair?: boolean }> = {
  hellfang: { grip: -3.4 },
  scythe: { grip: -8 },
  maul: { grip: -5 },
  claws: { pair: true },
  blade: { grip: -3 },
  lance: { grip: -8 },
  censer: { grip: -3 },
  bow: { grip: -9.5 },
};

/** What each step of rarity is made of: body, fittings, and the light that lives in it. */
interface Make {
  body: Tones;
  fit: Tones;
  /** Colour of runes, gems and embers, or null for plain steel. */
  glow: number | null;
  edge: number;
}
const HELL_MAKES: readonly Make[] = [
  { body: T.iron, fit: T.rust, glow: null, edge: 0xd8c4ac },
  { body: T.iron, fit: T.brass, glow: 0x6fb4e8, edge: 0xe8d8c0 },
  { body: T.wine, fit: T.brass, glow: 0xc98cff, edge: 0xf0c8d0 },
  { body: T.rust, fit: T.gilt, glow: 0xffb040, edge: 0xffd890 },
  { body: T.basalt, fit: T.molten, glow: 0xff7a28, edge: 0xffc060 },
];
const HEAVEN_MAKES: readonly Make[] = [
  { body: T.silver, fit: T.brass, glow: null, edge: 0xfff8e4 },
  { body: T.silver, fit: T.gilt, glow: 0x78c0f4, edge: 0xfff8e4 },
  { body: T.silver, fit: T.gilt, glow: 0xd09cff, edge: 0xfff0ff },
  { body: T.gilt, fit: T.silver, glow: 0xffd060, edge: 0xfffbe0 },
  { body: T.star, fit: T.gilt, glow: 0xa8f0ff, edge: 0xffffff },
];

/** A lit stone set in metal. */
function gem(s: Slab, x: number, y: number, m: Make): void {
  if (m.glow === null) return;
  s.dots([x, y, x + 0.5, y], m.glow);
  s.dots([x, y - 0.5], 0xffffff);
}

/** Signs cut into a blade, one for each pair of points. */
function runes(s: Slab, m: Make, from: number, to: number, y: number, step: number): void {
  if (m.glow === null) return;
  for (let x = from, i = 0; x < to; x += step, i++)
    s.score(i % 2 ? [x, y - 0.5, x + 0.8, y + 0.5] : [x, y + 0.5, x + 0.8, y - 0.5], m.glow);
}

const DRAW: Record<WeaponClass, (s: Slab, m: Make, rank: number) => void> = {
  /** A cleaver as long as its owner, notched by use, its spine grown over with teeth. */
  hellfang(s, m, rank) {
    s.carve('-6.4,-.7 2,-.8 2,.8 -6.4,.7', T.leather, { rim: 0.6 });
    for (const x of [-5.4, -4, -2.6, -1.2]) s.score([x, 0.6, x + 0.8, -0.8], T.leather[4]);
    s.carve('-8.4,-1 -7,-1.6 -6,-.8 -6,.8 -7.2,1.4 -8.2,.8', m.fit, { as: 'ridge' });
    const teeth: readonly (readonly [number, number])[] =
      rank >= 4
        ? [
            [8, 3.2],
            [12, 3.8],
            [16, 3.4],
            [20, 2.8],
          ]
        : [
            [9, 2.2],
            [14.5, 2.8],
            [19, 2],
          ];
    for (const [x, h] of teeth)
      s.carve([x - 1.4, 1.6, x + 1.8, 1.6, x + 2.8, 2 + h], T.bone, { as: 'ridge', lift: -1 });
    s.carve('3,-1.6 7,-2.6 16,-3 22,-3.4 26.5,-2.2 23.4,.6 20,1.9 11,2.2 5,1.9 3,1.5', m.body, {
      rim: 1.1,
    });
    // The edge is bright from the whetstone, and bitten.
    s.line('5,-2 7,-2.6 16,-3 22,-3.4 26,-2.3', m.edge);
    s.score('5,.2 12,-.2 20,-.8', m.body[1]);
    s.score('5,.7 12,.3 20,-.3', m.body[4]);
    s.gouge('11.4,-3.6 12.4,-2.2 13.2,-3.6');
    s.gouge('18.6,-3.8 19.3,-2.7 20,-3.8');
    runes(s, m, 6, 19, 0.9, 2.2);
    s.carve('1.6,-3.8 3,-4.4 3.8,-1.4 3.8,1.6 4.6,4 3,4.6 1.8,2 1.6,-1', m.fit, { as: 'ridge' });
    gem(s, 2.6, 0, m);
  },
  /** A field scythe on a crooked branch, wrapped where the hands go. */
  scythe(s, m) {
    s.carve(
      '-15.5,1.2 ~-8,-1.4 0,-.7 ~10,.4 23.4,-2.2 23.8,-.8 ~10,1.9 0,.7 ~-8,.1 -15,2.2',
      T.wood,
      { rim: 0.6 },
    );
    for (const x of [-9, -8, -1.4, -0.4, 0.6]) s.score([x, 1, x + 0.6, -1.4], T.linen[3]);
    s.score('9,-.2 12,-.4 14,-.4', T.wood[1]);
    s.carve('-17,1.2 -15,.8 -14.4,2.4 -16.4,2.8', m.fit, { as: 'ridge' });
    // The blade hangs forward like a beak, ground thin by years of harvest.
    s.carve(
      '21.6,-3.6 25.6,-3.6 ~30.6,1.4 28.4,9 ~26.4,14.6 19.4,17.8 ~24.2,12 24.8,7.4 ~25.2,2.4 22,.4',
      m.body,
      { as: 'ridge' },
    );
    s.line('24.7,1.8 ~25.4,4.4 24.8,7.4 ~24.2,12 19.4,17.8', m.edge);
    s.score('27.4,2.6 28,6 26.6,10.4', m.body[1]);
    if (m.glow !== null) s.dots('26.6,3 27,5 26.8,7 26,9.2 25,11.2', m.glow);
    s.carve('21,-4.6 23.4,-5.6 26.2,-4.4 26.4,-2.4 24.6,-.6 21.6,-.6', m.fit, { as: 'ridge' });
    // A ram's skull keeps the blade on its haft.
    s.carve('22,-3.6 ~23.6,-5.4 25.4,-3.8 25,-1.6 23.6,-.4 22.4,-1.4', T.bone, { rim: 0.7 });
    s.dots('23.4,-2.8 24.4,-2.8', m.glow ?? T.bone[0]);
  },
  /** The skull of something larger than a man, bolted to a post. */
  maul(s, m, rank) {
    s.carve('-8,-.8 14,-1.1 14,1.1 -8,.8', T.wood, { rim: 0.6 });
    for (const x of [-6.6, -5.4, -4.2, 0, 1.2]) s.score([x, 0.8, x + 0.8, -1], T.leather[4]);
    s.carve('-9.6,-1.3 -7.8,-1.5 -7.6,1.5 -9.6,1.3', m.fit, { rim: 0.6 });
    s.carve('15,6 17,5 20,7 19,11.4 16.6,13.6 17,9.8', T.horn, { as: 'ridge' });
    s.carve('14.6,-5.4 17,-5 20,-7.2 18.6,-11.4 15.8,-13 16.8,-9.4', T.horn, { as: 'ridge' });
    s.carve(
      '12.6,-4 ~14,-7.4 18.6,-7.2 ~24.6,-6.4 25.4,-2.6 27,-.6 26.8,2.6 25,4 ~23.4,7.4 18,7 ~13.6,7 12.6,3.6',
      T.bone,
      { as: 'round', rim: 2.6 },
    );
    s.carve('18.4,-4.8 22,-4.4 22.6,-1.6 19.4,-1.4', [
      T.bone[0],
      T.bone[0],
      T.bone[0],
      T.bone[0],
      T.bone[1],
      T.bone[1],
    ]);
    s.carve('18.4,4.8 22,4.4 22.6,1.6 19.4,1.4', [
      T.bone[0],
      T.bone[0],
      T.bone[0],
      T.bone[0],
      T.bone[1],
      T.bone[1],
    ]);
    s.dots('20.6,-3 20.6,3', m.glow ?? 0xc8481a);
    if (rank >= 2) s.dots('21.1,-3 21.1,3 20.1,-3 20.1,3', m.glow!);
    for (const y of [-2.4, -0.8, 0.8, 2.4]) s.score([25, y, 27, y * 0.9], T.bone[1]);
    s.score('14,-2 16.4,-1.4 17,.6', T.bone[1]);
    // An iron band, driven on crooked.
    s.carve('12,-4.8 14,-5.4 14.8,5 12.8,5.6', m.fit, { rim: 0.6 });
    s.dots('13.2,-3.4 13.6,3.4', m.fit[5]);
    gem(s, 13.3, 0, m);
  },
  /** Three hooked blades strapped over the knuckles. */
  claws(s, m) {
    for (const [y, l] of [
      [-2.2, 11],
      [0, 12.6],
      [2.2, 10.4],
    ])
      s.carve(
        [
          1,
          y - 0.8,
          l * 0.6,
          y * 1.35 - 1.1,
          l,
          y * 1.6 + 0.9,
          l * 0.6,
          y * 1.35 + 0.5,
          1,
          y + 0.8,
        ],
        m.body,
        { as: 'ridge', lift: 1, top: 5 },
      );
    for (const y of [-2.2, 0]) s.line([4, y * 1.2 - 0.9, 8, y * 1.45 - 0.9], m.edge);
    s.carve('-2.2,-2.6 1.6,-3 3,-1.6 3,2.2 1.4,3 -2.2,2.4', m.fit, { rim: 0.8 });
    s.dots('1.4,-1.8 1.8,0 1.4,1.8', m.fit[5]);
    gem(s, 0, -0.2, m);
  },
  /** A knight's sword, its gilding rubbed off where the thumb rests. */
  blade(s, m, rank) {
    s.carve('-5.4,-.7 1.6,-.7 1.6,.7 -5.4,.7', T.leather, { rim: 0.5 });
    for (const x of [-4.4, -3, -1.6, -0.2]) s.score([x, 0.6, x + 0.6, -0.7], m.fit[3]);
    s.carve('-7.4,0 -6.4,-1.3 -5.2,0 -6.4,1.3', m.fit, { as: 'ridge', top: 5 });
    s.carve('3,-1.5 22,-1.3 26.6,0 22,1.3 3,1.5', m.body, { as: 'ridge', top: 5 });
    s.line('3,-1.4 22,-1.2 26,0', m.edge);
    s.score('4,.1 19,.1', m.body[2]);
    if (rank > 0) runes(s, m, 5, 17, 0, 2);
    s.gouge('14.6,1.8 15.3,.9 16,1.8');
    // Wings of the guard. One has lost its tip.
    s.carve('1.6,-1 2.8,-1.2 3.4,-3.4 4.8,-4.8 3,-4.8 1.6,-3.2', m.fit, { as: 'ridge', top: 5 });
    s.carve('1.6,1 2.8,1.2 3.2,2.8 3.4,3.8 2,3.4 1.4,2.4', m.fit, { as: 'ridge' });
    s.carve('1.2,-1.4 3,-1.6 3.6,0 3,1.6 1.2,1.4', m.fit, { rim: 0.6, top: 5 });
    gem(s, 2.1, 0, m);
  },
  /** A long spear with a rag of an old banner below its head. */
  lance(s, m, rank) {
    s.carve('-17,-.6 26,-.7 26,.7 -17,.6', T.wood, { rim: 0.5, lift: 0.4 });
    s.carve('-19.4,0 -17,-1 -16.4,0 -17,1', m.fit, { as: 'ridge' });
    for (const x of [-9, -8, 0, 1]) s.score([x, 0.6, x + 0.5, -0.7], T.leather[1]);
    s.carve('22,-1.4 26,-1.4 26,1.4 22,1.4', m.fit, { rim: 0.6 });
    s.carve('19.4,.5 21.8,.5 21,4 19.8,6.8 18.6,4.4 17,6.2 17.4,2.6', T.azure, { lift: -1 });
    // Two small wings, then the leaf of the blade.
    s.carve('25,-1 27,-1.2 26.2,-4.2 24,-5.4 24.6,-3', m.fit, { as: 'ridge', top: 5 });
    s.carve('25,1 27,1.2 26.2,4.2 24,5.4 24.6,3', m.fit, { as: 'ridge' });
    s.carve('26,-1.2 28.6,-2.6 31.4,-2.2 39,0 31.4,2.2 28.6,2.6 26,1.2', m.body, {
      as: 'ridge',
      top: 5,
    });
    s.line('28.6,-2.4 31.4,-2 38.6,0', m.edge);
    if (rank > 0) runes(s, m, 28, 34, 0, 1.8);
    gem(s, 24, 0, m);
  },
  /** A pierced bowl on a chain, still burning. */
  censer(s, m) {
    s.carve('-5,-.8 4,-.8 4,.8 -5,.8', T.wood, { rim: 0.5 });
    s.carve('3.4,-1.2 5.4,-1 5.4,1 3.4,1.2', m.fit, { rim: 0.5 });
    s.carve('-6.6,0 -5.4,-1.2 -4.4,0 -5.4,1.2', m.fit, { as: 'ridge' });
    for (let x = 6; x < 15; x += 2) {
      s.line([x, -0.5, x + 1, -0.5], m.fit[4]);
      s.line([x, 0.3, x + 1, 0.3], m.fit[2]);
      s.dots([x + 1.6, 0], m.fit[3]);
    }
    s.carve('15,-.8 17,-2.2 18.4,-4 18.4,4 17,2.2 15,.8', m.fit, { as: 'ridge', top: 5 });
    s.carve('18.4,-4.8 ~20.6,-5.8 23,-5 ~26,-3.4 26.2,0 ~26,3.4 23,5 ~20.6,5.8 18.4,4.8', m.body, {
      as: 'round',
      rim: 2.4,
      top: 5,
    });
    s.score('20.4,-5.4 20.4,5.4', m.body[1]);
    // Holes in the bowl let the light out.
    const hot = m.glow ?? 0xffe08a;
    for (const y of [-3, -1, 1, 3]) {
      s.dots([22, y, 22.5, y, 24, y * 0.8], hot);
      s.dots([22, y - 0.5], 0xfffbe4);
    }
    s.carve('26,-1 28.6,0 26,1', m.fit, { as: 'ridge' });
  },
  /** A tall bow of horn and brass. The string is drawn by whoever holds it. */
  bow(s, m) {
    s.carve('-.4,-2 1.8,-1.6 1.8,1.6 -.4,2', T.leather, { rim: 0.6 });
    for (const y of [-1, 1]) {
      s.carve(
        [
          0,
          y * 1.6,
          2,
          y * 1.6,
          3.2,
          y * 5,
          1.6,
          y * 9.4,
          -2.6,
          y * 13,
          -3.6,
          y * 14.6,
          -3.4,
          y * 12.2,
          0.2,
          y * 8.6,
          1.2,
          y * 5,
        ],
        m.body,
        { rim: 0.6, top: 5 },
      );
      s.carve([0.4, y * 3, 2.6, y * 2.6, 3.4, y * 4.6, 1.4, y * 4.8], m.fit, { rim: 0.5, top: 5 });
      s.dots([-3, y * 13.2, -3, y * 12.6], m.fit[4]);
    }
    gem(s, 0.8, 0, m);
  },
};

/** Draws a weapon in the frame of the hand that holds it. */
export function drawArm(s: Slab, cls: WeaponClass, rarity: number): void {
  const hell = cls === 'hellfang' || cls === 'scythe' || cls === 'maul' || cls === 'claws';
  DRAW[cls](s, (hell ? HELL_MAKES : HEAVEN_MAKES)[rarity], rarity);
}
