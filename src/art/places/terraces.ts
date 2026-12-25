import type { Slab, Tones } from '../carve';
import {
  arcade,
  birds,
  cloud,
  dice,
  fog,
  halo,
  hazed,
  lancet,
  limb,
  nibble,
  oval,
  shafts,
  sky,
  veil,
  weather,
} from '../paint';
import { sheet, type Painter } from '../sheet';
import { mix } from '../pixels';
import { wing } from '../heroes';
import { T } from '../tones';

/**
 * The Golden Terraces. Gardens in steps, gone to seed, under a guardian who carries a city in its
 * arms like a child. Its head fell a long time ago and lies among the olive trees. It still holds on.
 */

const AIR = 0xc4b294;
const R = (v: number): number => Math.round(v * 2) / 2;

/** The guardian, standing behind the hill. Its belt is at (0, 0). */
function guardian(s: Slab, t: Tones, far: Tones, roof: Tones): void {
  const fold = (dark: string, lit = ''): void => {
    s.fill(dark, t[1]);
    if (lit) s.score(lit, t[4]);
  };
  s.at(30, -92, 4, () => wing(s, 0, 0, 0.62, 128, far, [2, 5]), -1, 1);
  s.at(-30, -92, -2, () => wing(s, 0, 0, 0.5, 140, far, [4]));
  s.carve('-50,140 ~-66,60 -38,0 -40,-10 40,-10 38,0 ~66,60 56,140', t, { as: 'round', rim: 18 });
  fold('-30,140 ~-38,60 -22,4 ~-24,60 -16,140', '-15,140 ~-23,60 -21,4');
  fold('-4,140 ~-8,60 2,4 ~8,60 8,140', '9,140 ~9,60 3,4');
  fold('24,140 ~20,70 20,8 ~34,66 38,140', '39,140 ~35,66 21,8');
  // Shoulders, and a mantle thrown over one of them.
  s.carve(
    '-34,-6 ~-40,-44 -48,-76 ~-50,-104 -28,-110 -12,-114 12,-114 30,-110 ~54,-104 50,-76 ~42,-44 36,-6 ~0,6 -34,-6',
    t,
    { as: 'round', rim: 14 },
  );
  fold('-28,-8 ~-34,-50 -10,-104 ~-20,-50 -18,-4', '-17,-4 ~-19,-50 -9,-104');
  fold('-10,-2 ~-14,-46 8,-100 ~-2,-46 0,0', '1,0 ~-1,-46 9,-100');
  fold('8,0 ~6,-40 26,-92 ~18,-44 18,-2');
  // Its right arm broke off at the elbow. It did not let go with the other.
  s.carve(
    '-30,-110 ~-62,-108 -62,-78 ~-64,-60 -58,-46 -52,-52 -47,-42 -41,-50 ~-36,-70 -30,-86',
    t,
    { as: 'round', rim: 11, lift: 0.2 },
  );
  // The neck ends in a clean break, and a tree has found it.
  s.carve('-12,-104 -12,-122 -5,-127 2,-120 8,-126 12,-118 12,-104', t, { rim: 2.4 });
  limb(s, 2, -120, 4, -136, 1.4, 0.9, far);
  for (const [x, y, r] of [
    [-3, -140, 7],
    [8, -142, 8],
    [3, -149, 7],
  ])
    oval(s, x, y, r, r * 0.7, mix(0x7c7a48, AIR, 0.24));
  for (const [x, y, r] of [
    [-2, -143, 4],
    [10, -146, 5],
    [4, -152, 4],
  ])
    oval(s, x, y, r, r * 0.6, mix(0xb4aa68, AIR, 0.24));
  // The city in its arms.
  const house = (x: number, y: number, w: number, h: number, top: number): void => {
    s.carve([x - w, y, x - w, y - h, x + w, y - h, x + w, y], t, { rim: 1 });
    if (top > 0)
      s.carve([x - w - 1, y - h, x, y - h - top, x + w + 1, y - h], roof, { as: 'ridge' });
    else {
      oval(s, x, y - h, w, -top, roof[2]);
      oval(s, x + w * 0.24, y - h - 0.6, w * 0.6, -top * 0.7, roof[4]);
      s.line([x, y - h + top, x, y - h + top - 5], t[4]);
    }
    for (let i = 0; i < (h * w) / 16; i++)
      s.dots(
        [
          x + (dice(i, Math.round(x)) - 0.5) * w * 1.4,
          y - 2 - dice(i, Math.round(y + x)) * (h - 3),
        ],
        t[0],
      );
  };
  s.carve('2,-34 98,-38 92,-22 70,-10 34,-10 8,-20', t, { rim: 3, lift: -0.6 });
  for (const [x, y, w, h, top] of [
    [15, -34, 5, 17, 8],
    [26, -34, 7, 34, 13],
    [43, -34, 11, 30, -10],
    [59, -35, 6, 46, 16],
    [71, -36, 7, 26, 11],
    [84, -37, 5, 33, 13],
    [92, -37, 4, 14, 7],
    [34, -32, 5, 12, 7],
    [52, -32, 5, 13, 7],
    [66, -33, 5, 11, 6],
    [79, -34, 5, 12, 7],
  ])
    house(x, y, w, h, top);
  s.carve('30,-110 ~66,-108 66,-78 ~70,-52 62,-40 50,-42 ~46,-62 38,-84', t, {
    as: 'round',
    rim: 11,
    lift: 0.1,
  });
  s.carve(
    '66,-50 ~102,-40 104,-24 ~100,-6 72,-4 ~34,2 2,-8 0,-20 ~34,-16 62,-20 ~66,-34 60,-46',
    t,
    { as: 'round', rim: 9, lift: 0.1 },
  );
  // The hand, with a finger gone and a wall slipping through.
  s.carve('6,-22 -8,-24 -12,-34 -6,-37 0,-30 10,-30', t, { as: 'round', rim: 3 });
  s.carve('6,-14 -12,-14 -18,-24 -12,-28 -5,-22 8,-22', t, { as: 'round', rim: 3 });
  s.carve('8,-6 -8,-5 -15,-12 -10,-17 -2,-13 8,-14', t, { as: 'round', rim: 3 });
  s.carve('-4,-2 1,-1 0,9 -5,6', t, { rim: 1 });
}

/** A hill cut into steps, with walls, stairs and olive trees. */
function steps(
  s: Slab,
  x0: number,
  x1: number,
  y: number,
  rows: number,
  high: number,
  t: Tones,
  green: readonly [number, number],
  seed: number,
): void {
  for (let r = 0; r < rows; r++) {
    const inset = (rows - 1 - r) * (x1 - x0) * 0.055;
    const [a, b] = [x0 + inset * (1 + dice(seed, r)), x1 - inset * (1 + dice(seed + 1, r))];
    const top = y - (rows - r) * high;
    s.carve([a, top + high + 3, a + 4, top, b - 4, top, b, top + high + 3], t, {
      rim: 1.8,
      cast: false,
    });
    s.fill([a + 4, top, b - 4, top, b - 7, top - 2.4, a + 7, top - 2.4], green[1]);
    for (let x = a + 8; x < b - 8; x += 3)
      if (dice(Math.round(x), seed + r) > 0.5)
        s.line([x, top + 1, x, top + 3 + dice(Math.round(x), r) * high * 0.6], green[0]);
    for (let i = 0; i < (b - a) / 46; i++) {
      const x = a + 14 + dice(i, seed + r + 4) * (b - a - 28);
      const h = 6 + dice(i, seed + r + 5) * 7;
      if (dice(i, seed + r + 6) > 0.5) {
        s.fill(
          [
            x - h * 0.2,
            top - 1,
            x - h * 0.16,
            top - h * 0.7,
            x + h * 0.06,
            top - h * 1.7,
            x + h * 0.24,
            top - h * 0.7,
            x + h * 0.2,
            top - 1,
          ],
          green[0],
        );
        s.line([x + h * 0.12, top - 2, x + h * 0.12, top - h * 1.2], green[1]);
      } else {
        s.line([x, top, x + 0.5, top - h * 0.6], t[1]);
        oval(s, x, top - h * 0.8, h * 0.6, h * 0.36, green[0]);
        oval(s, x + h * 0.14, top - h * 0.94, h * 0.38, h * 0.2, green[1]);
      }
    }
  }
}

export const terraces: Painter = [
  sheet(960, 560, 480, 300, 0.02, (s) => {
    sky(
      s,
      [
        [-300, 0x7890a4],
        [-190, 0x98a8ac],
        [-100, 0xc0bca8],
        [-30, 0xe6d2a4],
        [40, 0xf6e2ae],
        [260, 0xd8c094],
      ],
      4,
      91,
      12,
      (x) => (x + 200) * -0.08,
    );
    halo(
      s,
      -270,
      -60,
      330,
      180,
      [
        [0xfffae4, 0.95],
        [0xfff0c8, 0.76],
        [0xfce6b8, 0.58],
        [0xf4dcb0, 0.42],
        [0xe8d2ae, 0.28],
        [0xdccbb0, 0.16],
      ],
      13,
    );
    oval(s, -270, -60, 25, 25, 0xfffcf0);
    const high = [0xa0a8aa, 0xb8b8b0, 0xd2cab4, 0xeadcba, 0xfaeed0];
    cloud(s, 300, -170, 420, 60, high, 3, -1);
    cloud(s, -90, -216, 460, 50, high, 9, -1);
    cloud(s, 420, -90, 300, 40, high, 15, -1);
    cloud(s, 60, -110, 260, 26, high, 23, -1);
    shafts(
      s,
      -270,
      -60,
      620,
      [
        [46, 54, 0.12],
        [60, 63, 0.14],
        [68, 80, 0.1],
        [22, 30, 0.1],
      ],
      0xfff4d0,
    );
  }),
  sheet(1000, 300, 500, 150, 0.05, (s) => {
    const t = hazed(T.limestone, 0xdccaa0, 0.76);
    steps(s, -560, -120, 60, 5, 15, t, [0xb8b084, 0xd0c494], 260);
    steps(s, 60, 560, 64, 6, 14, t, [0xb8b084, 0xd0c494], 264);
    for (const [x, y, h] of [
      [-380, -14, 44],
      [-300, -14, 30],
      [260, -18, 52],
      [300, -18, 34],
      [380, -14, 40],
    ]) {
      s.carve([x - 7, y, x - 7, y - h, x + 7, y - h, x + 7, y], t, { rim: 1.4 });
      s.carve([x - 9, y - h, x, y - h - 13, x + 9, y - h], t, { as: 'ridge' });
      lancet(s, x, y - h * 0.5, 4, 10, t[1]);
    }
    s.fill('-500,60 500,60 500,150 -500,150', 0xd8c498);
    veil(s, 0, 80, 0xe8d6a8, 0.86, { steps: 6, seed: 265, only: true });
  }),
  sheet(
    1100,
    480,
    550,
    300,
    0.09,
    (s) => {
      s.at(96, -8, 0, () =>
        guardian(
          s,
          hazed(T.marble, AIR, 0.38),
          hazed(T.feather, mix(AIR, 0x9aa8b4, 0.4), 0.66),
          hazed(T.verdigris, AIR, 0.34),
        ),
      );
      weather(s, -160, -260, 340, 130, 266, {
        much: 0.9,
        dark: 0x5c5a60,
        light: 0xfff6dc,
        runs: 0.5,
      });
      nibble(s, 83, 0.12);
      s.rim(0xfff4cc, 0.5);
      veil(s, 10, 110, 0xe0cca0, 1, { steps: 8, seed: 267, only: true, rough: 9 });
    },
    {
      live(g, time) {
        birds(
          g,
          Array.from({ length: 9 }, (_, i) => {
            const a = time * (0.12 + (i % 3) * 0.015) + i * 0.6;
            return [
              96 + Math.cos(a) * (90 + i * 15),
              -120 + Math.sin(a) * 26 + i * 4,
              1.5 + (i % 3) * 0.5,
              i,
            ] as const;
          }),
          time,
          '#7c7468',
        );
      },
    },
  ),
  sheet(1200, 330, 600, 140, 0.14, (s) => {
    const t = hazed(T.limestone, AIR, 0.42);
    const green = [mix(0x6c6c3c, AIR, 0.34), mix(0xa89c58, AIR, 0.3)] as const;
    arcade(
      s,
      {
        vx: 150,
        vy: 50,
        x0: -600,
        k: 0.3,
        bays: 12,
        tiers: [[-40, 54, 80, 98, 0.7]],
        gone: { 5: 0, 6: 0 },
        thick: 20,
      },
      T.limestone,
      0xd4c096,
      [0.44, 0.86],
      268,
    );
    steps(s, -640, -60, 118, 4, 19, t, green, 270);
    steps(s, 200, 660, 124, 5, 19, t, green, 274);
    // The guardian's head lies here. Children used to climb it.
    const m = hazed(T.marble, AIR, 0.26);
    s.at(-116, 88, -24, () => {
      s.carve('-38,30 ~-52,-8 -36,-38 ~-8,-58 28,-44 ~52,-24 46,10 ~36,34 10,36', m, {
        as: 'round',
        rim: 14,
      });
      s.carve('-30,28 -34,0 -40,-8 -34,-16 ~-34,-34 -10,-36 ~6,-34 6,-10 ~4,20 -8,34', m, {
        as: 'round',
        rim: 8,
      });
      s.carve('-34,-16 ~-24,-24 -10,-18 ~0,-22 6,-16 ~-4,-13 -14,-13 ~-24,-16 -34,-11', m, {
        rim: 1.6,
        lift: 0.4,
      });
      s.fill('-30,-11 ~-24,-15 -17,-10 ~-22,-4 -30,-7', m[1]);
      s.fill('-10,-11 ~-3,-15 4,-10 ~-2,-4 -9,-7', m[1]);
      s.carve('-22,-12 -16,-12 -15,2 -24,4 -28,0', m, { as: 'ridge', lift: 0.3 });
      s.carve('-28,12 ~-20,7 -10,11 ~-18,15 -28,12', m, { rim: 1.2, lift: 0.3 });
      for (const q of [
        '14,-46 ~30,-20 22,10 ~20,24 28,32',
        '26,-42 ~42,-18 34,10 ~32,22 38,26',
        '2,-48 ~18,-26 12,0',
      ]) {
        s.score(q, m[1]);
        s.at(1, 0, 0, () => s.score(q, m[4]));
      }
      s.carve('-32,-30 ~-4,-46 34,-38 32,-31 ~-2,-38 -33,-23', hazed(T.gilt, AIR, 0.3), {
        rim: 1.6,
      });
    });
    for (let i = 0; i < 24; i++)
      s.line(
        [-166 + i * 4, 122, -167 + i * 4 + dice(i, 1) * 3, 112 - dice(i, 2) * 8],
        green[i % 2],
      );
    // A pergola, and a well.
    for (let i = 0; i < 6; i++)
      s.carve([262 + i * 26, 48, 262 + i * 26, 6, 267 + i * 26, 6, 267 + i * 26, 48], t, {
        rim: 1.2,
      });
    s.carve('252,6 404,6 404,1 252,1', t, { rim: 1.2, lift: 0.4 });
    for (let i = 0; i < 40; i++)
      oval(s, 254 + dice(i, 275) * 148, 0 - dice(i, 276) * 5, 4, 2.4, green[i % 2]);
    s.fill('-600,116 600,116 600,190 -600,190', mix(0x8c8450, AIR, 0.4));
    weather(s, -600, -60, 600, 120, 277, { much: 0.7, dark: 0x5a5040, light: 0xfff0c8 });
    nibble(s, 89, 0.14);
    veil(s, 70, 180, 0xd0ba8c, 0.96, { steps: 7, seed: 278, only: true });
  }),
  sheet(1024, 120, 0, -14, 0.2, (s) => fog(s, 0xe8d8b0, 7), { drift: 2.4 }),
  // Close by: columns without a roof, wheat, statues in ivy.
  sheet(1500, 460, 750, 240, 0.32, (s) => {
    const t = hazed(T.limestone, 0x84745c, 0.42);
    const ivy = [0x5a5634, 0x7c7644];
    const column = (x: number, w: number, top: number, cap: boolean): void => {
      s.carve(
        [
          x - w,
          230,
          x - w * 0.9,
          top,
          x + w * 0.2,
          top - 3,
          x + w * 0.9,
          top + (cap ? 0 : 9),
          x + w,
          230,
        ],
        t,
        { as: 'round', rim: w * 0.9, lift: -0.3 },
      );
      for (let u = -0.6; u < 0.8; u += 0.4) s.score([x + u * w, top, x + u * w, 230], t[1]);
      if (cap) {
        s.carve([x - w - 6, top - 8, x + w + 6, top - 8, x + w, top + 5, x - w, top + 5], t, {
          rim: 2,
        });
        s.carve(
          [x - w - 9, top - 15, x + w + 9, top - 15, x + w + 9, top - 8, x - w - 9, top - 8],
          t,
          { rim: 1.8, lift: 0.4 },
        );
      }
      for (let i = 0; i < 26; i++) {
        const y = 150 - dice(i, Math.round(x)) ** 1.4 * 190;
        oval(s, x + (dice(i, 279) - 0.6) * w * 1.6, y, 5, 3.4, ivy[i % 2]);
      }
    };
    column(-600, 17, -150, true);
    column(-506, 17, -150, true);
    s.carve('-632,-166 -474,-166 -470,-180 -634,-180', t, { rim: 2.4 });
    column(-330, 15, -34, false);
    column(372, 15, -10, false);
    column(520, 18, -160, true);
    column(620, 18, -160, true);
    s.carve('486,-176 700,-176 700,-191 482,-191', t, { rim: 2.4 });
    const wheat = hazed(T.straw, 0x84745c, 0.3);
    for (let i = 0; i < 90; i++) {
      // Tufts, each a fan of a few blades.
      const x = -740 + (i + dice(i, 280)) * 16.5;
      const h = 26 + dice(i, 281) * 34;
      for (let k = 0; k < 6; k++) {
        const a = (k - 2.2) * 0.17 + (dice(i, k + 282) - 0.5) * 0.12;
        const l = h * (0.7 + dice(k, i) * 0.4);
        s.fill(
          [
            x - 2 + k,
            210,
            x + Math.sin(a) * l * 0.6 + k,
            210 - l * 1.4,
            x + Math.sin(a) * l * 1.5 + k,
            214 - l * 2.1,
            x + Math.sin(a) * l * 0.6 + k + 2,
            210 - l * 1.3,
            x + 1.4 + k,
            210,
          ],
          wheat[2 + (k % 3)],
        );
      }
    }
    nibble(s, 97, 0.16);
    s.rim(0xffecb8, 0.34);
    veil(s, 90, 230, 0x9c8a64, 0.9, { steps: 6, seed: 283, only: true });
  }),
  sheet(1, 1, 0, 0, 0, () => {}, {
    live(g, time) {
      for (let i = 0; i < 44; i++) {
        const v = 12 + dice(i, 284) * 16;
        const y = ((dice(i, 285) * 480 + time * v) % 480) - 240;
        const x =
          ((((dice(i, 286) * 960 + time * (20 + dice(i, 287) * 18)) % 960) + 960) % 960) - 480;
        const flip = Math.sin(time * 4 + i * 2) > 0;
        g.globalAlpha = 0.6;
        g.fillStyle = ['#fff4d0', '#e8c070', '#f0d8b0'][i % 3];
        g.fillRect(R(x + Math.sin(time * 1.3 + i) * 9), R(y), flip ? 1.5 : 0.5, flip ? 0.5 : 1);
      }
      g.globalAlpha = 1;
    },
  }),
];
