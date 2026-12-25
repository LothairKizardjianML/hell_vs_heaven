import { Slab, type Tones } from './carve';
import { drape, edges, folds } from './cloth';
import { dice, hazed, limb, oval } from './paint';
import { T } from './tones';

/**
 * Things left standing on the ground. Each tells something: who fought here, who waits, who still
 * comes to light a candle. They stand on (0, 0), and are a little paler than the fighters.
 */

export interface Prop {
  /** Half its width and its height, in units. */
  half: number;
  tall: number;
  draw(s: Slab, seed: number): void;
  /** Where a fire or a candle burns, and how strong it is. */
  fire?: readonly (readonly [x: number, y: number, size: number])[];
}

const flat = (t: Tones, k = 0.16, air = 0x5a5058): Tones => hazed(t, air, k);
const IRON = flat(T.iron, 0.2);
const WOOD = flat(T.wood);
const BONE = flat(T.bone, 0.3);
const STONE = flat(T.limestone, 0.28);
const MARBLE = flat(T.marble, 0.3);
const STEEL = flat(T.silver, 0.35);
const RED = flat(T.blood);
const BLUE = flat(T.azure);
const BRASS = flat(T.brass, 0.2);
const WAX: Tones = flat(T.linen, 0.15);

const skull = (s: Slab, x: number, y: number, r = 2.4): void => {
  s.carve(
    [
      x - r,
      y - r * 0.4,
      x - r * 0.7,
      y - r * 1.3,
      x + r * 0.2,
      y - r * 1.6,
      x + r,
      y - r * 1.1,
      x + r * 1.1,
      y - r * 0.3,
      x + r * 0.8,
      y + r * 0.2,
      x + r * 0.7,
      y + r * 0.8,
      x - r * 0.1,
      y + r * 0.8,
      x - r * 0.2,
      y + r * 0.2,
    ],
    BONE,
    { rim: 0.7 },
  );
  s.dots([x + r * 0.1, y - r * 0.5, x + r * 0.7, y - r * 0.5], BONE[0]);
};
const sword = (s: Slab, x: number, deg: number, h: number, t = STEEL): void =>
  s.at(x, 0.5, deg, () => {
    s.carve([-1, 0, -0.8, -h, 0.8, -h, 1, 0], t, { as: 'ridge' });
    s.carve([-3.4, -h, 3.4, -h, 2.6, -h - 1.3, -2.6, -h - 1.3], BRASS, { rim: 0.5 });
    s.line([0, -h - 1, 0, -h - 5], T.leather[3]);
    s.line([0.5, -h - 1, 0.5, -h - 5], T.leather[1]);
    s.carve([-1, -h - 5, 1.2, -h - 5, 1, -h - 6.8, -0.8, -h - 6.8], BRASS, { rim: 0.5 });
  });
const candle = (s: Slab, x: number, y: number, h: number): void => {
  s.carve([x - 1, y, x - 0.8, y - h, x + 0.8, y - h, x + 1.2, y], WAX, { rim: 0.5 });
  s.line([x + 0.8, y - h, x + 1.2, y - h * 0.4], WAX[5]);
};
const heap = (s: Slab, w: number, h: number, t: Tones, seed: number): void => {
  for (let i = 0; i < 9; i++) {
    const x = (dice(seed, i) - 0.5) * w * 1.6;
    const y = -dice(seed, i + 9) * h * (1 - Math.abs(x) / w);
    const r = 1.4 + dice(seed, i + 20) * 2;
    s.carve(
      [
        x - r * 1.3,
        y,
        x - r,
        y - r,
        x + r * 0.4,
        y - r * 1.3,
        x + r * 1.3,
        y - r * 0.4,
        x + r,
        y + 0.5,
      ],
      t,
      { rim: 0.6, lift: -1 },
    );
  }
};

export const PROPS = {
  /** An iron basket of coals. */
  brazier: {
    half: 8,
    tall: 26,
    fire: [[0, -19, 1]],
    draw(s) {
      for (const f of [-1, 1]) limb(s, f * 1.6, -13, f * 6, 0, 0.8, 0.6, IRON);
      limb(s, 0, -13, 0.6, 0, 0.8, 0.6, IRON);
      s.line([-4, -5, 4, -5], IRON[3]);
      s.carve('-6.6,-19 6.6,-19 5.4,-14 2.6,-11.6 -2.6,-11.6 -5.4,-14', IRON, { rim: 0.9 });
      s.line('-6.6,-19 6.6,-19', T.rust[5]);
      for (const x of [-3.6, 0, 3.6]) s.score([x, -19, x * 0.7, -12], IRON[1]);
      for (const x of [-4, -2, 1, 3]) s.dots([x, -19.5, x + 1, -20], 0xe86a28);
    },
  },
  /** A cage on a post, still occupied. */
  gibbet: {
    half: 14,
    tall: 62,
    draw(s) {
      limb(s, -8, 0, -7, -60, 1.6, 1.1, WOOD);
      limb(s, -8, -56, 9, -58, 1, 0.9, WOOD);
      s.line('-7,-46 1,-56', WOOD[3]);
      s.carve('-12,0 -10,-4 -5,-4 -3,0', WOOD, { rim: 0.8 });
      for (let y = -57; y < -46; y += 2) s.dots([6, y, 6, y + 0.5], IRON[4]);
      s.carve('2,-46 6,-49 10,-46 10,-44 2,-44', IRON, { rim: 0.6 });
      skull(s, 5.4, -38, 2);
      limb(s, 5.4, -36, 6.4, -28, 1.2, 1, BONE);
      for (const y of [-34, -32, -30]) s.line([4, y, 8, y - 0.5], BONE[4]);
      limb(s, 6, -28, 3.6, -20, 0.7, 0.5, BONE);
      limb(s, 6.4, -28, 9, -15, 0.7, 0.5, BONE);
      for (const x of [2, 4.6, 7.4, 10]) s.line([x, -45, x, -22], IRON[x > 8 ? 4 : 2]);
      s.carve('1.4,-23 10.6,-23 10,-21 2,-21', IRON, { rim: 0.5 });
      s.line('1.6,-34 10.6,-34', IRON[3]);
    },
  },
  /** Three swords where their owners fell. A helm hangs on one. */
  swords: {
    half: 15,
    tall: 34,
    draw(s) {
      sword(s, -8, -13, 14);
      sword(s, 8, 9, 12, IRON);
      sword(s, 0, 2, 22);
      s.carve('-2.6,-27 -2.2,-31.6 1,-33 4,-31 4.4,-27 2.6,-25.6 -1,-25.6', IRON, {
        as: 'round',
        rim: 2,
      });
      s.line('1,-28.6 4,-28.6', 0x0a080c);
      heap(s, 11, 2, STONE, 4);
    },
  },
  /** A tree that burned standing. Crows like it. */
  deadTree: {
    half: 26,
    tall: 66,
    draw(s, seed) {
      const t = WOOD;
      const grow = (x: number, y: number, a: number, l: number, w: number, n: number): void => {
        const x1 = x + Math.sin(a) * l;
        const y1 = y - Math.cos(a) * l;
        limb(s, x, y, x1, y1, w, w * 0.62, t, 0.8);
        if (n === 0 || w < 0.45) return;
        grow(x1, y1, a + 0.35 + dice(seed, n * 7) * 0.4, l * 0.72, w * 0.62, n - 1);
        grow(x1, y1, a - 0.5 - dice(seed, n * 5 + 1) * 0.5, l * 0.64, w * 0.52, n - 1);
      };
      for (const x of [-7, -3, 4, 8]) limb(s, 0, -4, x, 0.5, 1.8, 0.4, t);
      grow(0, 0, -0.1, 19, 3.6, 4);
      s.gouge([-1.5, -13, 0.5, -15, 1, -9, -0.5, -7]);
      s.fill([-1.5, -13, 0.5, -15, 1, -9, -0.5, -7], 0x120e10);
    },
  },
  /** Bones swept into a corner, and one candle for all of them. */
  bones: {
    half: 11,
    tall: 14,
    fire: [[7, -7.6, 0.24]],
    draw(s, seed) {
      for (let i = 0; i < 7; i++) {
        const x = -8 + i * 2.1;
        const a = dice(seed, i) * 180;
        s.at(x, -1.4 - dice(seed, i + 9) * 3, a, () => limb(s, -3.4, 0, 3.4, 0, 0.6, 0.6, BONE));
      }
      skull(s, -5, -3.4, 2.3);
      skull(s, 0.6, -5.2, 2.6);
      skull(s, 3.6, -2.4, 2.1);
      candle(s, 7, 0, 6);
    },
  },
  /** A standard on a leaning pole, mostly holes by now. */
  banner: {
    half: 15,
    tall: 62,
    draw(s) {
      s.at(0, 0, 5, () => {
        limb(s, 0, 0.5, 0, -58, 0.9, 0.7, WOOD, 0.6);
        s.carve('-1.4,-57 0,-62 1.4,-57 0,-55.6', IRON, { as: 'ridge' });
        limb(s, -10, -53, 1, -53, 0.6, 0.6, WOOD, 0.5);
        drape(
          s,
          edges({
            x: -5,
            y: -52.6,
            len: 34,
            angle: 4,
            curl: 10,
            wave: 5,
            phase: 0.3,
            wide: [9.6, 10],
          }),
          RED,
          folds(
            [0, 0.2, 2, 0.8],
            [0.2, 0.42, 3, 1],
            [0.42, 0.56, 1, 0.62],
            [0.56, 0.8, 3, 0.9],
            [0.8, 1, 2, 0.7],
          ),
        );
        s.gouge('-8,-36 -5,-38 -5.6,-32 -7,-30');
        s.gouge('-3,-28 -1.6,-30 -2,-25');
      });
      heap(s, 7, 2, STONE, 8);
    },
  },
  /** A knight who knelt to rest and never rose. */
  kneeler: {
    half: 11,
    tall: 24,
    draw(s) {
      sword(s, 7, 4, 15);
      s.carve('-8,0 -7,-5 -2,-7 4,-5.6 6.4,-2 6,0', IRON, { rim: 1 });
      s.carve('-6,-6 -6.6,-13 -3,-17 2,-16 4.6,-11 2,-6', IRON, { rim: 1.4 });
      limb(s, -1, -14, 6, -13, 1.4, 1, IRON);
      s.carve('-1,-16 0,-20.6 3.4,-21.4 5.4,-18.6 4.6,-15.6 1.6,-14.8', IRON, { rim: 1.2 });
      s.line('3,-18 5,-17.6', 0x08060a);
      drape(
        s,
        edges({ x: -5, y: -15, len: 15, angle: 10, curl: 18, wide: [4, 8] }),
        RED,
        folds([0, 0.3, 1, 0.9], [0.3, 0.6, 2, 1], [0.6, 1, 1, 0.94]),
      );
      // Ash has settled on whatever faces the sky.
      s.score('-6,-13.6 -3,-17', T.ash[5]);
      s.score('0,-20.6 3.4,-21.4', T.ash[5]);
    },
  },
  /** A cart that got no further. */
  cart: {
    half: 19,
    tall: 22,
    draw(s, seed) {
      s.at(0, 0, 9, () => {
        s.carve('-17,-7 12,-9 12,-15 -17,-13', WOOD, { rim: 0.8 });
        for (const x of [-12, -6, 0, 6]) s.score([x, -14.4, x, -7.4], WOOD[1]);
        limb(s, 12, -10, 21, -4, 0.8, 0.5, WOOD, 0.5);
        for (const [x, r] of [[-9, 6]] as const) {
          for (let a = 0; a < 360; a += 6) {
            const q = (a * Math.PI) / 180;
            s.dots(
              [
                x + Math.cos(q) * r,
                -5 + Math.sin(q) * r,
                x + Math.cos(q) * (r - 0.5),
                -5 + Math.sin(q) * (r - 0.5),
              ],
              WOOD[a > 180 && a < 330 ? 5 : 3],
            );
          }
          for (let a = 0; a < 180; a += 45) {
            const q = (a * Math.PI) / 180;
            s.line(
              [
                x - Math.cos(q) * r,
                -5 - Math.sin(q) * r,
                x + Math.cos(q) * r,
                -5 + Math.sin(q) * r,
              ],
              WOOD[3],
            );
          }
        }
      });
      skull(s, 2, -15, 2);
      heap(s, 8, 1.5, BONE, seed + 3);
    },
  },
  /** An anvil with work left on it. */
  anvil: {
    half: 10,
    tall: 14,
    draw(s) {
      s.carve('-5,0 -4,-5 4,-5 5,0', WOOD, { rim: 0.8 });
      s.carve('-3,-5 -2,-8 2.4,-8 3.4,-5', IRON, { rim: 0.8 });
      s.carve('-9,-11.4 -4,-12.4 6,-12.4 6,-9.6 3,-8 -3,-8 -5,-9.6', IRON, { rim: 0.8, top: 5 });
      s.line('-4,-12.4 6,-12.4', T.iron[5]);
      s.at(1, -12.8, 14, () => s.carve('-8,-.6 7,-.8 9,0 7,.6 -8,.6', STEEL, { as: 'ridge' }));
    },
  },
  /** A column, whole. */
  column: {
    half: 9,
    tall: 62,
    draw(s, seed) {
      const t = seed % 2 ? MARBLE : STONE;
      s.carve('-8,0 -8,-3 8,-3 8,0', t, { rim: 0.8 });
      s.carve('-6.6,-3 -6,-6 6,-6 6.6,-3', t, { rim: 0.8 });
      s.carve('-5,-6 -4.4,-52 4.4,-52 5,-6', t, { as: 'round', rim: 3.4 });
      for (const x of [-3.2, -1.4, 0.6, 2.6]) s.score([x, -7, x * 0.9, -51], t[2]);
      for (const y of [-20, -37]) s.score([-5, y, 5, y], t[1]);
      s.carve('-5,-52 -8,-56 -8.6,-59 8.6,-59 8,-56 5,-52', t, { rim: 1 });
      s.carve('-9,-59 -9,-62 9,-62 9,-59', t, { rim: 0.8 });
      for (const f of [-1, 1]) oval(s, f * 7, -56.6, 1.8, 1.8, t[4]);
      for (const f of [-1, 1]) s.dots([f * 7, -56.6], t[1]);
      s.score('2,-46 -1,-38 1,-30 -2,-24', t[1]);
    },
  },
  /** A column that is not. */
  stump: {
    half: 15,
    tall: 26,
    draw(s, seed) {
      const t = seed % 2 ? MARBLE : STONE;
      s.carve('-8,0 -8,-3 8,-3 8,0', t, { rim: 0.8 });
      s.carve('-5,-3 -4.8,-22 -3,-20 -1,-25 1.4,-19 3,-21 4.8,-15 5,-3', t, {
        as: 'round',
        rim: 3.4,
      });
      for (const x of [-3.2, -1.4, 0.6, 2.6]) s.score([x, -4, x * 0.96, -20], t[2]);
      s.at(12, -4.4, 12, () => {
        s.carve('-6,-4 5,-4.4 6,0 5,4.4 -6,4', t, { as: 'round', rim: 3 });
        for (const y of [-2.2, 0, 2.2]) s.score([-5, y, 5, y], t[2]);
      });
    },
  },
  /** Candles that pilgrims light. There are more wicks than flames. */
  candles: {
    half: 9,
    tall: 14,
    fire: [
      [-3, -10.6, 0.26],
      [2.4, -8.4, 0.22],
      [6, -5.6, 0.2],
    ],
    draw(s) {
      s.carve('-9,0 -7,-2 7,-2 9,0', STONE, { rim: 0.6 });
      for (const [x, h] of [
        [-6, 3.6],
        [-3, 7.4],
        [-0.2, 4],
        [2.4, 5.2],
        [4.4, 2],
        [6, 2.4],
      ])
        candle(s, x, -1.6, h);
      s.score('-8,-1.6 7,-1.6', WAX[4]);
    },
  },
  /** An angel without a head. Someone still brings it flowers. */
  statue: {
    half: 15,
    tall: 58,
    draw(s) {
      const t = MARBLE;
      s.carve('-10,0 -10,-9 10,-9 10,0', t, { rim: 1 });
      s.carve('-8.6,-9 -8,-12 8,-12 8.6,-9', t, { rim: 0.8 });
      s.score('-7,-5 -2,-5', t[1]);
      s.score('1,-5 6,-5', t[1]);
      for (const f of [-1, 1])
        for (let i = 0; i < 5; i++)
          if (!(f > 0 && i > 2))
            s.carve(
              [
                f * 3,
                -42 + i,
                f * (13 - i * 1.6),
                -56 + i * 5,
                f * (14 - i * 1.8),
                -47 + i * 6.4,
                f * 3,
                -34 + i * 3,
              ],
              t,
              { as: 'ridge', lift: -1 },
            );
      s.carve('-6,-12 -5.4,-26 -4,-36 -4.6,-42 -2,-45 3,-45 5,-41 4,-34 5.6,-24 6.4,-12', t, {
        as: 'round',
        rim: 3.4,
      });
      for (const q of ['-3,-34 -4,-13', '0,-32 -.6,-13', '2.4,-34 3.2,-13']) s.score(q, t[1]);
      limb(s, 3, -41, 9, -33, 1.6, 1.2, t);
      limb(s, 9, -33, 13, -37, 1.2, 0.8, t);
      s.carve('-1.4,-45 1.6,-45 1,-47.4 -.6,-46.6', t, { rim: 0.5 });
      for (const [x, c] of [
        [-6, 0xc86858],
        [-4, 0xe8b070],
        [-2.6, 0xd8d0b0],
      ]) {
        s.line([x, 0, x + 0.6, -3.4], T.moss[3]);
        s.dots([x + 0.6, -4, x + 1, -3.6], c);
      }
    },
  },
  /** Two urns. What was in the small one has taken root. */
  urns: {
    half: 11,
    tall: 26,
    draw(s, seed) {
      const t = seed % 2 ? STONE : flat(T.rust, 0.2);
      s.carve(
        '-7.4,0 -4,0 ~0,-6 -.8,-11 ~-1.6,-14 -3.4,-15 -3,-17 -8.4,-17 -8,-15 ~-9.8,-14 -10.6,-11 ~-11,-6 -7.4,0',
        t,
        { as: 'round', rim: 3 },
      );
      s.score('-10.4,-10 -1,-10', t[4]);
      s.score('-10.4,-9 -1,-9', t[1]);
      s.at(5, -3.6, 78, () =>
        s.carve('-2,5 2,5 ~4,0 3,-4 1.6,-6 -1.6,-6 -3,-4 ~-4,0 -2,5', t, { as: 'round', rim: 2 }),
      );
      for (let i = 0; i < 6; i++) {
        const x = 8 + i * 0.9;
        const h = 6 + dice(seed, i) * 9;
        s.line([x - 2, -3, x, -h * 0.6, x + (dice(i, seed) - 0.3) * 4, -h], T.moss[i % 2 ? 3 : 4]);
        s.dots([x + (dice(i, seed) - 0.3) * 4, -h - 0.5], i % 2 ? 0xf0d888 : 0xe8a878);
      }
    },
  },
  /** A book left open on a stand. Nobody dared close it. */
  lectern: {
    half: 9,
    tall: 26,
    draw(s) {
      s.carve('-6,0 -5,-2 5,-2 6,0', BRASS, { rim: 0.6 });
      limb(s, 0, -2, 0, -16, 1, 0.8, BRASS, 0.6);
      s.carve('-2,-9 2,-9 1.4,-6.4 -1.4,-6.4', BRASS, { as: 'ridge' });
      s.at(0, -18, -14, () => {
        s.carve('-8,2 8,2 7,0 -7,0', BRASS, { rim: 0.6 });
        s.carve('-7.6,0 -7,-2.4 -3.4,-3 0,-1.6 0,.4', WAX, { rim: 0.7 });
        s.carve('0,.4 0,-1.6 3.4,-3.2 7.4,-2.4 7.6,0', WAX, { rim: 0.7, lift: 1, top: 5 });
        for (const x of [2, 3.4, 4.8]) s.score([x, -1.6, x + 1, -1.7], WAX[2]);
        s.carve('4,-3 6,-5.6 8.6,-6 7,-3', WAX, { as: 'ridge' });
      });
      s.line('-2,-17 -2.6,-11', T.blood[4]);
    },
  },
  /** An old olive, gold on the side of the sun. */
  olive: {
    half: 27,
    tall: 60,
    draw(s, seed) {
      const t = WOOD;
      for (const x of [-8, -3, 5, 9]) limb(s, 0, -4, x, 0.5, 2, 0.5, t);
      limb(s, -1, 0, -3, -14, 4.4, 3, t, 1.4);
      limb(s, -3, -13, -11, -30, 2.6, 1.2, t);
      limb(s, -2, -14, 7, -31, 2.8, 1.2, t);
      limb(s, 2, -20, 1, -40, 1.8, 0.8, t);
      const leaf: Tones = [0x1c1e18, 0x343622, 0x565432, 0x867a44, 0xbca45c, 0xecd48c];
      const puffs: [number, number, number][] = [
        [-14, -34, 9],
        [-4, -44, 11],
        [9, -38, 10],
        [16, -31, 7],
        [2, -33, 8],
      ];
      for (const [k, q] of [
        [1, 1.06],
        [2, 0.92],
        [3, 0.7],
        [4, 0.42],
      ])
        for (const [x, y, r] of puffs)
          for (let i = 0; i < 16; i++) {
            const a = dice(seed + k, i + x) * 6.28;
            const d = Math.sqrt(dice(seed + k + 5, i + y)) * r * q;
            const lx = x + Math.cos(a) * d + (k - 1) * 0.8;
            const ly = y + Math.sin(a) * d * 0.8 - (k - 1) * 1.3;
            s.fill([lx - 2, ly, lx, ly - 1.4, lx + 2, ly - 0.4, lx + 0.6, ly + 1.2], leaf[k]);
          }
    },
  },
  /** A marker of piled stones, with a lantern for whoever comes next. */
  cairn: {
    half: 9,
    tall: 28,
    fire: [[6, -15.4, 0.24]],
    draw(s) {
      for (const [x, y, w, h] of [
        [0, 0, 8, 5],
        [-1, -5, 6.4, 4],
        [0.6, -9, 5, 3.4],
        [-0.4, -12.4, 3.6, 3],
        [0.4, -15.4, 2.4, 2.4],
      ])
        s.carve(
          [
            x - w,
            y,
            x - w * 0.9,
            y - h * 0.8,
            x - w * 0.3,
            y - h,
            x + w * 0.6,
            y - h,
            x + w,
            y - h * 0.4,
            x + w * 0.8,
            y,
          ],
          STONE,
          { rim: 1.1 },
        );
      limb(s, 2, -14, 3, -26, 0.6, 0.5, WOOD, 0.5);
      limb(s, 3, -25.6, 7, -25, 0.5, 0.4, WOOD, 0.5);
      s.line('6,-25 6,-20', IRON[3]);
      s.carve('4,-20 6,-21.6 8,-20 8,-13.4 4,-13.4', IRON, { rim: 0.5 });
      s.fill('4.8,-19 7.2,-19 7.2,-14.2 4.8,-14.2', 0xffd080);
    },
  },
  /** Graves of people who had names. */
  graves: {
    half: 17,
    tall: 22,
    draw(s) {
      s.at(-10, 0, -6, () => {
        s.carve('-5,1 -5,-13 -3,-16.6 0,-18 3,-16.6 5,-13 5,1', STONE, { rim: 1.2 });
        for (const y of [-12, -9.6, -7.2]) s.score([-3, y, 2.6, y], STONE[1]);
      });
      s.at(3, 0, 8, () => {
        s.carve(
          '-1.4,1 -1.4,-12 -5.4,-12 -5.4,-15 -1.4,-15 -1.4,-20 1.4,-20 1.4,-15 5.4,-15 5.4,-12 1.4,-12 1.4,1',
          STONE,
          { rim: 0.8 },
        );
      });
      s.at(13, 0, 15, () => s.carve('-4,1 -4,-8 -1,-7 0,-10 3,-6 4,-7 4,1', STONE, { rim: 1 }));
      for (let i = 0; i < 9; i++)
        s.line(
          [-15 + i * 3.6, 0, -15.6 + i * 3.6 + dice(i) * 2, -2 - dice(i, 1) * 3],
          T.moss[i % 2 ? 2 : 3],
        );
    },
  },
  /** A staff, a hat and a bundle, set down by someone who meant to come back. */
  bundle: {
    half: 9,
    tall: 34,
    draw(s) {
      limb(s, -4, 0.5, 1, -33, 0.8, 0.6, WOOD, 0.5);
      s.carve('-1.6,-32 1,-35 3.6,-33 3,-30 .4,-29.6', WOOD, { rim: 0.6 });
      s.carve('-6,-25 ~-2,-30 3,-27 7,-24 -6.4,-23.4', flat(T.straw, 0.2), { rim: 0.8 });
      s.carve('0,0 -1,-5 2,-8.6 6,-8 8.6,-4 8,0', flat(T.leather), { as: 'round', rim: 2.4 });
      s.score('1,-7 7.6,-3', T.linen[3]);
      s.score('6.6,-7 2,-1', T.linen[3]);
    },
  },
  /** A banner of Heaven, in better repair. */
  pennant: {
    half: 13,
    tall: 60,
    draw(s) {
      limb(s, 0, 0.5, 0, -56, 0.9, 0.7, BRASS, 0.6);
      s.carve('-3,-55 0,-61 3,-55 0,-57', BRASS, { as: 'ridge' });
      limb(s, -11, -52, 1.4, -52, 0.6, 0.6, BRASS, 0.5);
      drape(
        s,
        edges({
          x: -5.4,
          y: -51.6,
          len: 30,
          angle: 2,
          curl: 8,
          wave: 6,
          phase: 0.6,
          wide: [10.4, 10],
        }),
        BLUE,
        folds(
          [0, 0.24, 2, 0.94],
          [0.24, 0.5, 3, 1],
          [0.5, 0.62, 1, 0.9],
          [0.62, 0.86, 3, 0.98],
          [0.86, 1, 2, 0.92],
        ),
      );
      s.score('-10,-48 -1,-48', T.gilt[3]);
      for (const r of [0, 60, 120]) {
        const q = (r * Math.PI) / 180;
        s.score(
          [
            -5.6 - Math.cos(q) * 3,
            -38 - Math.sin(q) * 3,
            -5.6 + Math.cos(q) * 3,
            -38 + Math.sin(q) * 3,
          ],
          T.gilt[4],
        );
      }
    },
  },
  /** A lamp on a crook, still lit. */
  lamp: {
    half: 7,
    tall: 36,
    fire: [[5, -20.6, 0.34]],
    draw(s) {
      s.carve('-4,0 -3,-2 3,-2 4,0', BRASS, { rim: 0.6 });
      limb(s, 0, -2, 0, -30, 0.8, 0.6, BRASS, 0.5);
      s.line('0,-30 1,-33 3,-34 5,-32.6 5,-29', BRASS[4]);
      s.carve('2.4,-28 5,-30.6 7.6,-28', BRASS, { as: 'ridge' });
      s.fill('3,-28 7,-28 6.4,-19 3.6,-19', 0xffe4a0);
      s.line('3,-28 3.6,-19', BRASS[2]);
      s.line('7,-28 6.4,-19', BRASS[2]);
      s.line('5,-28 5,-25', BRASS[2]);
      s.carve('3,-19 7,-19 6,-17 4,-17', BRASS, { rim: 0.5 });
    },
  },
  /** A bench of stone, cracked through. */
  bench: {
    half: 13,
    tall: 10,
    draw(s) {
      for (const f of [-1, 1])
        s.carve([f * 9 - 2.4, 0, f * 9 - 1.8, -5, f * 9 + 1.8, -5, f * 9 + 2.4, 0], STONE, {
          rim: 0.8,
        });
      s.carve('-13,-5 -13,-8.4 0,-8.4 1,-7 2,-8.2 13,-8.4 13,-5 2,-4.4 0,-4.6', STONE, {
        rim: 0.8,
      });
      s.score('0,-8.4 1.4,-5', STONE[0]);
    },
  },
} satisfies Record<string, Prop>;

export type PropId = keyof typeof PROPS;

/** What stands in each place. Those named twice are twice as common. */
export const FURNITURE = {
  gate: ['cairn', 'graves', 'candles', 'bundle', 'graves'],
  styx: ['graves', 'bundle', 'bones', 'gibbet'],
  throne: ['column', 'stump', 'candles', 'statue'],
  causeway: ['cart', 'swords', 'cairn', 'banner'],
  minos: ['brazier', 'gibbet', 'bones', 'kneeler'],
  belfry: ['candles', 'stump', 'lectern', 'statue'],
  march: ['deadTree', 'swords', 'kneeler', 'banner', 'cart', 'bones', 'gibbet', 'swords'],
  foundry: ['anvil', 'brazier', 'bones', 'swords', 'gibbet', 'brazier'],
  terraces: ['olive', 'column', 'stump', 'urns', 'bench', 'statue', 'urns', 'lamp'],
  cloister: ['candles', 'lectern', 'statue', 'column', 'pennant', 'urns', 'lamp'],
} satisfies Record<string, readonly PropId[]>;
