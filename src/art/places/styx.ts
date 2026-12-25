import { Slab, type Tones } from '../carve';
import {
  arcade,
  birds,
  cloud,
  dice,
  fog,
  hazed,
  limb,
  mirror,
  nibble,
  oval,
  sky,
  veil,
  water,
  weather,
} from '../paint';
import { spot } from '../light';
import { sheet, type Painter } from '../sheet';
import { mix } from '../pixels';
import { T } from '../tones';

/**
 * Styx Crossing. A black lake at the end of a rust-coloured day. An aqueduct that fed a drowned city
 * still walks across it, and a giant king of that city lies up to his mouth in the water. Someone
 * keeps candles burning in his open hand.
 */

const AIR = 0x4f594c;
const LAKE = 0x1c2826;
/** Where the lake meets the sky, and the waterline of the king. */
const FAR = -16;
const SHORE = 6;

/** The drowned king, waterline at (0, 0), looking to the left. */
function king(s: Slab, t: Tones): void {
  const dark = t[0];
  // Hair that has turned to stone waves, then the crown: a ring of small towers.
  s.carve(
    '-40,12 ~-60,-40 -50,-92 ~-30,-128 22,-130 ~70,-128 86,-88 ~100,-64 90,-44 ~108,-24 98,-6 104,12',
    t,
    {
      as: 'round',
      rim: 26,
      lift: -0.5,
    },
  );
  for (const q of [
    '30,-122 ~74,-100 72,-40 ~70,-10 80,12',
    '12,-120 ~52,-92 50,-36 ~48,-8 58,12',
    '50,-120 ~92,-92 88,-40 ~86,-14 94,8',
    '0,-114 ~34,-84 32,-30 ~30,-6 38,12',
  ]) {
    s.score(q, t[1]);
    s.at(1.5, 0, 0, () => s.score(q, t[4]));
  }
  // The face: brow, cheek, and a long broken nose.
  s.carve(
    '-62,12 -62,-6 -70,-14 -66,-24 -68,-34 ~-84,-40 -82,-48 -70,-70 -66,-88 ~-48,-108 -18,-108 ~8,-102 14,-70 ~20,-30 10,12',
    t,
    { as: 'round', rim: 16 },
  );
  s.carve('-72,-66 ~-52,-80 -28,-74 ~-10,-76 4,-66 ~-10,-66 -28,-64 ~-50,-68 -70,-58', t, {
    rim: 3,
    lift: 0.6,
  });
  // Eyes closed long ago, with the tracks of what ran out of them.
  s.fill('-66,-60 ~-56,-66 -46,-60 ~-52,-46 -64,-52', dark);
  s.carve('-65,-57 ~-56,-63 -47,-57 ~-55,-46 -65,-52', t, { as: 'round', rim: 4 });
  s.score('-65,-51 ~-55,-45 -47,-55', dark);
  s.fill('-24,-60 ~-10,-68 4,-60 ~-6,-44 -22,-50', dark);
  s.carve('-23,-57 ~-10,-65 3,-57 ~-9,-43 -22,-50', t, { as: 'round', rim: 5 });
  s.score('-22,-49 ~-9,-42 3,-56', dark);
  for (const [x, y, l] of [
    [-58, -46, 40],
    [-54, -46, 26],
    [-14, -44, 52],
    [-8, -44, 34],
    [-3, -46, 46],
  ])
    s.fill([x - 1.4, y, x + 1.4, y, x + 0.6 - 3, y + l, x - 1.6 - 3, y + l], t[1], 0.75);
  // Nose, nostril, and the furrow beside it.
  s.carve('-50,-62 -40,-62 -34,-26 ~-34,-16 -46,-16 -72,-18 -78,-30 ~-66,-40 -62,-52', t, {
    rim: 5,
    lift: 0.4,
  });
  s.fill('-62,-20 ~-54,-26 -48,-18', dark);
  s.score('-34,-24 ~-24,-10 -30,6', dark);
  // The upper lip. The lower one is under water.
  s.carve('-66,-6 ~-54,-14 -44,-9 ~-34,-12 -22,0 -26,8 -64,8', t, { rim: 3 });
  s.score('-64,0 ~-46,-3 -24,3', dark);
  // Beard.
  for (const [x, y, w] of [
    [-6, -6, 9],
    [6, -26, 9],
    [16, -10, 10],
    [-18, 4, 7],
  ])
    s.carve([x - w, 14, x - w * 0.7, y, x + w * 0.2, y - 12, x + w, y + 2, x + w * 1.2, 14], t, {
      as: 'round',
      rim: 5,
      lift: -0.2,
    });
  // The crown sits askew.
  s.at(4, -106, 7, () => {
    s.carve('-76,14 ~-50,-6 0,-8 ~56,-6 84,20 84,2 ~56,-22 0,-24 ~-54,-22 -78,-2', t, { rim: 3 });
    for (const [x, y, w, h, whole] of [
      [-66, -8, 10, 30, 1],
      [-40, -18, 11, 40, 1],
      [-10, -22, 12, 22, 0],
      [22, -22, 12, 52, 1],
      [52, -14, 11, 14, 0],
      [76, 0, 9, 30, 1],
    ]) {
      s.carve(
        whole
          ? [
              x - w,
              y + 4,
              x - w,
              y - h,
              x - w * 0.4,
              y - h,
              x - w * 0.4,
              y - h + 5,
              x + w * 0.3,
              y - h + 5,
              x + w * 0.3,
              y - h,
              x + w,
              y - h,
              x + w,
              y + 4,
            ]
          : [
              x - w,
              y + 4,
              x - w,
              y - h * 0.7,
              x - w * 0.2,
              y - h,
              x + w * 0.3,
              y - h * 0.5,
              x + w,
              y - h * 0.4,
              x + w,
              y + 4,
            ],
        t,
        { rim: 2.4 },
      );
      if (whole)
        s.fill(
          [
            x - 2.4,
            y - 4,
            x - 2.4,
            y - h * 0.5,
            x,
            y - h * 0.66,
            x + 2.4,
            y - h * 0.5,
            x + 2.4,
            y - 4,
          ],
          dark,
        );
    }
  });
  // Weeds hang where the water used to be.
  for (let i = 0; i < 22; i++) {
    const x = -60 + i * 7.4;
    s.score([x, -14 - dice(i, 2) * 10, x - 1, 2 + dice(i, 3) * 6], mix(t[1], 0x4a5a34, 0.5));
  }
  s.score('-20,-108 -14,-92 -22,-80 -14,-70', dark);
  s.score('60,-70 52,-56 62,-40 54,-20', dark);
}

/** His hand, risen from the lake some way off, palm up. The wrist is at (0, 0). */
function palm(s: Slab, t: Tones): void {
  s.carve('-16,14 -18,-30 ~-20,-46 -30,-54 28,-56 ~20,-40 18,14', t, { as: 'round', rim: 10 });
  s.carve('-20,-22 20,-24 22,-12 -21,-10', t, { rim: 2.5, lift: 0.4 });
  for (const x of [-12, 0, 12])
    s.carve([x - 3, -20, x + 3, -20, x + 3, -13, x - 3, -13], t, { as: 'ridge' });
  // Fingers curl up behind the palm; one is broken off.
  for (const [x, y, u, v, w] of [
    [22, -56, 40, -92, 7],
    [8, -58, 16, -76, 7.6],
    [-8, -58, -8, -104, 7.4],
    [-22, -56, -30, -94, 6.6],
  ])
    limb(s, x, y, u, v, w, w * 0.72, t, 3.4);
  limb(s, 40, -92, 34, -108, 5, 3.4, t, 2.6);
  limb(s, -8, -104, -2, -120, 5.2, 3.6, t, 2.6);
  limb(s, -30, -94, -24, -108, 4.6, 3.2, t, 2.4);
  s.carve('-34,-50 ~-40,-66 -20,-66 ~10,-72 34,-64 ~40,-54 28,-46 ~0,-38 -34,-50', t, {
    as: 'round',
    rim: 8,
  });
  limb(s, -30, -52, -52, -66, 7, 5, t, 3);
  limb(s, -52, -66, -56, -80, 5, 3.6, t, 2.6);
  s.score('-20,-60 ~0,-52 24,-58', t[1]);
}

/** Candles in the palm, from the wrist. */
const CANDLES = [-24, -17, -11, -4, 2, 9, 15, 23].map(
  (x, i) => [x, -61 - dice(i, 5) * 4 + Math.abs(x) * 0.05] as const,
);

/** The ferryman stands at the back of a barge too long for one passenger. */
const barge = ((): (() => HTMLCanvasElement) => {
  let img: HTMLCanvasElement | null = null;
  return () => {
    if (img) return img;
    const s = new Slab(76, 56, 38, 46);
    const t = hazed(T.wood, 0x3c4438, 0.3);
    const c = hazed(T.basalt, 0x3c4438, 0.2);
    s.carve(
      '-34,-6 ~-30,-2 -18,0 18,0 ~28,-2 33,-10 34,-16 30,-9 ~22,-5 14,-4 -18,-4 ~-28,-6 -33,-12',
      t,
      { rim: 1.4 },
    );
    s.carve('30,-10 34,-24 36,-24 34,-10', t, { as: 'ridge' });
    // Three who paid, one who will not look up.
    for (const [x, h] of [
      [-12, 9],
      [-4, 11],
      [5, 8],
    ])
      s.carve([x - 3.4, -3, x - 2.6, -h * 0.7, x, -h - 2, x + 2.4, -h * 0.7, x + 3.4, -3], c, {
        as: 'round',
        rim: 2,
      });
    s.carve('-27,-5 -25.6,-18 -25,-23 -21.6,-26 -18.4,-23 -18,-16 -16,-5', c, {
      as: 'round',
      rim: 2.6,
    });
    s.dots('-19.4,-22 -19.4,-21.5', 0xd89a50);
    s.line('-30,4 -14,-40', t[4]);
    s.line('-29.5,4 -13.5,-40', t[2]);
    s.line('35,-24 37,-20', t[4]);
    s.fill('35.6,-20 38,-20 38,-16 35.6,-16', 0xffb850);
    mirror(s, 0.5, 8, LAKE, { seed: 4, keep: 0.7 });
    return (img = s.canvas());
  };
})();

const R = (v: number): number => Math.round(v * 2) / 2;

export const styx: Painter = [
  sheet(960, 420, 480, 300, 0.02, (s) => {
    sky(
      s,
      [
        [-300, 0x12191b],
        [-200, 0x1c2828],
        [-110, 0x2e3d38],
        [-60, 0x4a5346],
        [-30, 0x8a6a48],
        [-14, 0xd09456],
        [120, 0xd09456],
      ],
      4,
      21,
      9,
      (x) => ((x - 60) / 26) ** 2 * 0.12 - 4,
    );
    const low = [0x1a2525, 0x212e2d, 0x2a3936, 0x35463f];
    cloud(s, -300, -190, 420, 70, low, 3, 1);
    cloud(s, 250, -214, 460, 80, low, 8, -1);
    cloud(s, 60, -140, 360, 46, low, 15, 1);
    cloud(s, -380, -96, 280, 36, low, 19, 1);
    cloud(s, 400, -104, 300, 40, low, 27, -1);
    // The last light lies along the undersides, in long strokes.
    for (let i = 0; i < 34; i++) {
      const x = 60 + (dice(i, 1) - 0.5) * 820;
      const y = -30 - dice(i, 2) ** 1.6 * 74;
      const l = 24 + dice(i, 3) * 90;
      oval(s, x, y, l, 0.7 + dice(i, 4) * 1.6, dice(i, 5) > 0.45 ? 0xa86c44 : 0x2c3632, 0.75);
    }
    for (let i = 0; i < 9; i++)
      oval(
        s,
        60 + (dice(i, 6) - 0.5) * 380,
        -20 - dice(i, 7) * 12,
        26 + dice(i, 8) * 60,
        1,
        0xf0bc74,
        0.8,
      );
  }),
  // The far shore: what stood on the hills of the drowned city.
  sheet(980, 130, 490, 110, 0.035, (s) => {
    const c = 0x5e5a48;
    const hills: number[] = [-490, 0];
    for (let x = -490; x <= 490; x += 7)
      hills.push(
        x,
        FAR -
          5 -
          Math.max(0, 13 + Math.sin(x / 71) * 9 + Math.sin(x / 23 + 2) * 4) *
            (Math.abs(x - 60) > 120 ? 1 : 0.35),
      );
    s.fill([...hills, 490, 0], c);
    for (let i = 0; i < 40; i++) {
      const x = -470 + dice(i, 31) * 940;
      if (Math.abs(x - 60) < 90) continue;
      const w = 2 + dice(i, 32) * 5;
      const h = 9 + dice(i, 33) ** 2 * 40;
      const y = FAR - 8;
      s.fill(
        [
          x - w,
          y,
          x - w,
          y - h,
          x - w * 0.2,
          y - h - (dice(i, 34) > 0.5 ? w * 2 : 0),
          x + w * 0.5,
          y - h * 0.86,
          x + w,
          y - h * 0.9,
          x + w,
          y,
        ],
        c,
      );
    }
  }),
  // The lake.
  sheet(1000, 330, 500, 24, 0.05, (s) => {
    water(
      s,
      FAR,
      [
        [FAR, 0xb88450],
        [FAR + 7, 0x86684a],
        [FAR + 20, 0x4e5446],
        [FAR + 48, 0x2c3a35],
        [FAR + 110, 0x1a2525],
        [FAR + 300, 0x0d1315],
      ],
      6,
    );
    for (let i = 0; i < 70; i++) {
      const q = dice(i, 41) ** 1.5;
      const y = FAR + 3 + q * 70;
      const x = 60 + (dice(i, 42) - 0.5) * (150 + q * 420);
      const l = 5 + q * 26 * dice(i, 43) + 4;
      s.fill(
        [x - l, y, x + l, y, x + l * 0.7, y + 0.5 + q, x - l * 0.8, y + 0.5 + q],
        mix(0xe8b070, 0x6a6a50, q),
        0.7,
      );
    }
  }),
  // The aqueduct, from the left edge into the light. Its water still falls out where it broke.
  sheet(
    1000,
    330,
    500,
    240,
    0.075,
    (s) => {
      arcade(
        s,
        {
          vx: 96,
          vy: FAR + 1,
          x0: -520,
          k: 0.34,
          bays: 17,
          tiers: [
            [-12, 62, 92, 112, 0.7],
            [112, 146, 166, 184, 0.62],
          ],
          gone: { 3: 1, 4: 0, 9: 1, 10: 1 },
          thick: 26,
        },
        T.slate,
        0x86745a,
        [0.42, 0.9],
        12,
      );
      weather(s, -500, -230, 40, 0, 51, { much: 0.7, dark: 0x1a2020, light: 0xc0a880, runs: 0.5 });
      nibble(s, 13, 0.26);
      mirror(s, FAR + 7, 60, 0x4e5446, { seed: 7 });
    },
    {
      live(g, time) {
        birds(
          g,
          [0, 1, 2, 3, 4].map((i) => {
            const a = time * 0.07 + i * 0.5;
            return [
              60 + Math.cos(a) * (90 + i * 22),
              -96 + Math.sin(a * 1.4) * 22 + i * 7,
              2 + (i % 2) * 0.5,
              i,
            ] as const;
          }),
          time,
          '#1c2422',
        );
        // Water keeps running out of the broken channel.
        for (let i = 0; i < 16; i++) {
          const q = (time * 0.5 + i / 16) % 1;
          g.fillStyle = i % 3 ? '#8a8a72' : '#c8b48c';
          g.globalAlpha = 0.65 * (1 - q * 0.6);
          g.fillRect(R(-232 + q * 5 + (i % 4) * 1.5), R(-104 + q * q * 92), 0.5, R(4 + q * 7));
        }
        g.globalAlpha = 1;
      },
    },
  ),
  // The king, his hand, and the ferry between them.
  sheet(
    1060,
    420,
    530,
    200,
    0.13,
    (s) => {
      const t = hazed(T.slate, AIR, 0.3);
      s.at(206, SHORE, -7, () => king(s, t));
      s.at(-214, SHORE + 8, 6, () => palm(s, t), 0.92);
      for (const [x, y] of CANDLES) {
        const [px, py] = [
          -214 + (x * 0.995 - y * 0.105) * 0.92,
          SHORE + 8 + (x * 0.105 + y * 0.995) * 0.92,
        ];
        s.fill([px - 1, py, px + 1, py, px + 1, py - 4, px - 1, py - 4], 0xc8b48c);
      }
      weather(s, 110, -170, 320, 10, 53, {
        much: 1.1,
        dark: 0x141c1c,
        light: 0xb8b494,
        runs: 0.55,
      });
      weather(s, -290, -120, -150, 10, 54, {
        much: 1,
        dark: 0x141c1c,
        light: 0xb8b494,
        runs: 0.55,
      });
      nibble(s, 17, 0.16);
      s.gouge([-530, SHORE + 3, 530, SHORE + 3, 530, 230, -530, 230]);
      mirror(s, SHORE + 3, 84, LAKE, { seed: 9 });
      // Light from the candles warms the fingers.
      veil(s, -30, 60, 0x4a5448, 0.34, { steps: 4, seed: 55, only: true });
    },
    {
      live(g, time) {
        CANDLES.forEach(([x, y], i) => {
          const px = R(-214 + (x * 0.995 - y * 0.105) * 0.92);
          const py = R(SHORE + 8 + (x * 0.105 + y * 0.995) * 0.92 - 4);
          const f = Math.sin(time * 9 + i * 2.3) + Math.sin(time * 5.3 + i);
          spot(g, px, py - 1, 7, 0xffa848, 0.34 + 0.07 * f);
          g.fillStyle = '#ffa848';
          g.fillRect(px - 0.5, py - 2, 1.5, 2);
          g.fillStyle = '#fff0c0';
          g.fillRect(px, py - 2.5 - (f > 0.6 ? 0.5 : 0), 0.5, 2);
        });
        // Pale lights pass under the surface. They were people.
        for (let i = 0; i < 26; i++) {
          const side = i % 2 ? 1 : -1;
          const q = dice(i, 61);
          const x = side * (70 + q * 330) + Math.sin(time * 0.13 + i) * 26;
          const y = 14 + dice(i, 62) * 130;
          const a = 0.5 + 0.5 * Math.sin(time * 0.6 + i * 1.7);
          const l = 2 + dice(i, 63) * 4 + y * 0.03;
          g.fillStyle = '#8fc0a4';
          g.globalAlpha = 0.1 * a;
          g.fillRect(R(x - l * 1.8), R(y - 0.5), R(l * 3.6), 2);
          g.globalAlpha = 0.4 * a;
          g.fillRect(R(x - l), R(y), R(l * 2), 0.5);
        }
        g.globalAlpha = 1;
        const x = R(-20 + Math.sin(time * 0.045) * 118);
        const back = Math.cos(time * 0.045) < 0;
        g.save();
        g.translate(x, R(SHORE - 5 + Math.sin(time * 0.9) * 0.5));
        if (back) g.scale(-1, 1);
        g.drawImage(barge(), -38, -46, 76, 56);
        spot(g, 37, -18, 9, 0xffa848, 0.5 + 0.1 * Math.sin(time * 7));
        g.restore();
      },
    },
  ),
  sheet(1024, 120, 0, 40, 0.17, (s) => fog(s, 0x6a6e58, 7), { drift: 2.6 }),
  // Near the eye: a mooring that nobody uses, and reeds.
  sheet(1240, 420, 620, 190, 0.34, (s) => {
    const t = hazed(T.basalt, 0x28322e, 0.3);
    const post = (x: number, top: number, w: number, lean: number): void => {
      s.at(x, 230, lean, () => {
        s.carve(
          [-w, 0, -w, top - 230, -w * 0.3, top - 236, w * 0.6, top - 232, w, top - 222, w, 0],
          t,
          { as: 'round', rim: w * 0.8 },
        );
        for (const y of [30, 38, 46]) s.score([-w, top - 230 + y, w, top - 232 + y], t[0]);
      });
    };
    post(-352, 6, 9, -4);
    post(-396, -52, 12, 3);
    post(-470, -16, 10, -7);
    s.carve('-500,2 -340,24 -338,32 -500,11', t, { rim: 2 });
    // A drowned tree, with things tied to its branches.
    const grow = (x: number, y: number, a: number, l: number, w: number, n: number): void => {
      const [u, v] = [x + Math.sin(a) * l, y - Math.cos(a) * l];
      limb(s, x, y, u, v, w, w * 0.62, t, w * 0.5);
      if (!n) return;
      grow(u, v, a - 0.34 - dice(n, Math.round(x)) * 0.4, l * 0.72, w * 0.6, n - 1);
      grow(u, v, a + 0.3 + dice(n, Math.round(y)) * 0.42, l * 0.66, w * 0.55, n - 1);
    };
    grow(420, 240, -0.06, 150, 15, 5);
    for (const [x, y, l] of [
      [386, -2, 34],
      [352, -20, 26],
      [452, -30, 40],
      [492, 0, 30],
    ]) {
      s.line([x, y, x, y + l], t[3]);
      s.carve([x - 3, y + l, x + 3, y + l, x + 4, y + l + 9, x, y + l + 14, x - 4, y + l + 8], t, {
        as: 'round',
        rim: 2,
      });
    }
    for (let i = 0; i < 90; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (300 + dice(i, 71) * 300);
      const top = 120 - dice(i, 72) * 62;
      const lean = (dice(i, 73) - 0.5) * 24;
      limb(s, x, 232, x + lean, top, 1.3, 0.4, t, 0.6);
      if (i % 5 === 0) limb(s, x + lean, top, x + lean * 1.1, top + 11, 1.6, 1.4, t);
    }
    nibble(s, 19, 0.2);
    veil(s, 60, 230, 0x141b1b, 0.9, { steps: 6, seed: 57, only: true });
  }),
  sheet(1024, 170, 0, -96, 0.44, (s) => fog(s, 0x2c3834, 17), { drift: 6 }),
];
