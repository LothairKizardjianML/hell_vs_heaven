import type { Slab, Tones } from '../carve';
import {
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
  sky,
  veil,
  weather,
} from '../paint';
import { spot } from '../light';
import { sheet, type Painter } from '../place';
import { T } from '../tones';

/**
 * The Ashen March. A titan lay down on the plain before there was a Hell to put it in. The first
 * garrison built its keep between the ribs, and gave the skull a gate. It snows ash.
 */

const AIR = 0x6a4a40;
const R = (v: number): number => Math.round(v * 2) / 2;
const LAMPS: [number, number][] = [];

/** One rib: a long hook of bone from the spine at (x, 0). */
function rib(
  s: Slab,
  x: number,
  base: number,
  high: number,
  reach: number,
  w: number,
  t: Tones,
  stump = 1,
): void {
  const n = 16;
  const out: number[] = [];
  const back: number[] = [];
  for (let i = 0; i <= n * stump; i++) {
    const u = i / n;
    const a = u * 2.5;
    const px = x + Math.sin(a) * reach * 0.55 + u * u * reach * 0.62;
    const py = base - Math.sin(Math.min(1.571, a * 0.9)) * high * (1 - Math.max(0, u - 0.6) * 0.62);
    const k = w * (1 - u * 0.62);
    const [nx, ny] = [Math.cos(a * 0.75), Math.sin(a * 0.75)];
    out.push(px - nx * k, py - ny * k);
    back.unshift(px + nx * k, py + ny * k);
  }
  // They were put in front one number at a time.
  const pts: number[] = [];
  for (let i = 0; i < back.length; i += 2) pts.push(back[i], back[i + 1]);
  s.carve([...out, ...pts], t, { as: 'round', rim: w * 0.7 });
}

function tower(
  s: Slab,
  x: number,
  y: number,
  w: number,
  h: number,
  t: Tones,
  top: 'roof' | 'open' | 'gone',
): void {
  s.carve([x - w, y, x - w * 0.86, y - h, x + w * 0.86, y - h, x + w, y], t, {
    rim: Math.min(3, w * 0.24),
  });
  s.carve(
    [
      x - w * 1.16,
      y - h + 4,
      x - w * 1.16,
      y - h - 4,
      x + w * 1.16,
      y - h - 4,
      x + w * 1.16,
      y - h + 4,
    ],
    t,
    { rim: 1.4, lift: 0.4 },
  );
  if (top === 'roof')
    s.carve([x - w * 1.2, y - h - 4, x, y - h - w * 3, x + w * 1.2, y - h - 4], t, {
      as: 'ridge',
      lift: -0.5,
    });
  else
    for (let i = 0; i < 4; i++)
      if (top === 'open' || dice(i, Math.round(x)) > 0.5)
        s.carve(
          [
            x - w * 1.16 + i * w * 0.66,
            y - h - 3,
            x - w * 1.16 + i * w * 0.66,
            y - h - 9,
            x - w * 0.8 + i * w * 0.66,
            y - h - 9,
            x - w * 0.8 + i * w * 0.66,
            y - h - 3,
          ],
          t,
          { rim: 0.8 },
        );
  for (let i = 0; i < h / 26; i++) {
    const [wx, wy] = [x + (dice(i, Math.round(x) + 1) - 0.4) * w * 0.8, y - 12 - i * 24];
    lancet(s, wx, wy, 3.4, 9, t[0]);
    if (dice(i, Math.round(x) + 2) > 0.62) LAMPS.push([wx, wy - 3]);
  }
}

/** The skull, on its side, jaw in the ash, looking left. Its teeth meet the ground at (0, 0). */
function skull(s: Slab, t: Tones, stone: Tones): void {
  // Horns first: one still whole, one sawn off for its bone.
  s.carve('46,-104 ~86,-128 90,-170 ~92,-196 72,-214 ~128,-196 122,-142 ~116,-100 74,-76', t, {
    as: 'ridge',
    lift: -0.3,
  });
  for (const q of ['62,-116 84,-88', '80,-134 108,-108', '88,-156 120,-140', '88,-178 118,-176'])
    s.score(q, t[1]);
  s.carve('-2,-112 ~4,-136 -12,-150 6,-160 ~32,-142 34,-112', t, {
    as: 'round',
    rim: 8,
    lift: -0.5,
  });
  s.carve('-14,-149 5,-161 9,-155 -9,-143', stone, { rim: 1.2, lift: 0.4 });
  // The braincase, then a long muzzle.
  s.carve('-34,-96 ~-10,-124 34,-118 ~84,-108 88,-60 ~88,-24 58,-14 ~30,-6 6,-20', t, {
    as: 'round',
    rim: 24,
  });
  s.carve(
    '-120,-20 ~-118,-42 -92,-52 ~-62,-70 -46,-96 ~-18,-112 6,-92 ~28,-60 14,-26 ~-10,-14 -40,-10 -112,-4',
    t,
    { as: 'round', rim: 15 },
  );
  // Brow, eye, temple, nostril.
  s.fill('-44,-70 ~-26,-88 -4,-74 ~8,-58 -4,-40 ~-22,-30 -40,-40 ~-52,-54 -44,-70', t[0]);
  s.carve('-54,-74 ~-34,-100 -6,-90 ~10,-80 12,-60 ~-2,-82 -22,-82 ~-40,-80 -50,-62', t, {
    rim: 4,
    lift: 0.5,
  });
  s.carve(
    '-46,-38 -46,-58 -40,-58 -40,-63 -34,-63 -34,-58 -26,-58 -26,-64 -20,-64 -20,-58 -10,-58 -10,-63 -4,-63 -2,-42 ~-22,-29 -46,-38',
    stone,
    { rim: 1.4 },
  );
  lancet(s, -25, -35, 12, 19, 0xf0a04c);
  lancet(s, -25, -35, 7, 14, 0xffe0a0);
  LAMPS.push([-25, -42]);
  s.fill('34,-62 ~50,-72 62,-56 ~60,-38 44,-36 ~30,-44 34,-62', t[1]);
  s.fill('-108,-36 ~-98,-46 -86,-42 ~-90,-28 -106,-26', t[0]);
  s.score('-84,-50 ~-70,-36 -58,-16', t[1]);
  // The cheekbone, the teeth, and a jaw half sunk in ash.
  s.carve('-44,-26 ~-10,-34 28,-26 ~52,-24 66,-34 72,-24 ~52,-10 24,-12 ~-12,-18 -42,-14', t, {
    rim: 4,
    lift: 0.4,
  });
  s.carve('-112,14 ~-60,2 0,6 ~50,2 66,-20 76,-16 ~66,14 20,18 -112,24', t, {
    as: 'round',
    rim: 7,
    lift: -0.3,
  });
  for (let i = 0; i < 11; i++) {
    if (i === 4 || i === 7) continue;
    const x = -110 + i * 11;
    const l = i < 2 ? 25 : 13 + dice(i, 211) * 5;
    s.carve([x - 5, -10, x + 5, -11, x + 3, -10 + l * 0.6, x, -10 + l, x - 4, -10 + l * 0.6], t, {
      as: 'ridge',
      lift: 0.3,
    });
  }
  s.score('30,-117 ~38,-92 24,-80 ~16,-70 26,-58', t[0]);
  s.score('60,-108 56,-92 68,-80 60,-66', t[0]);
  // A stair up to the gate, and huts under the cheek.
  for (let i = 0; i < 14; i++) {
    const [x, y] = [-44 - i * 3.4, -36 + i * 3.7];
    s.carve([x, y, x + 6, y, x + 6, y + 5, x, y + 5], stone, { rim: 0.6, cast: false });
  }
}

export const march: Painter = [
  sheet(960, 560, 480, 300, 0.02, (s) => {
    sky(
      s,
      [
        [-300, 0x1a1316],
        [-190, 0x2c1e1e],
        [-110, 0x4a2e28],
        [-50, 0x74442f],
        [0, 0xa8663c],
        [34, 0xc88a50],
        [260, 0x6a4638],
      ],
      4,
      71,
      13,
      (x) => (x + 120) * 0.08,
    );
    halo(
      s,
      -190,
      8,
      330,
      70,
      [
        [0xf4c078, 0.8],
        [0xe4a462, 0.6],
        [0xcc8a52, 0.46],
        [0xb07448, 0.34],
        [0x986040, 0.2],
      ],
      9,
      0.5,
    );
    const smoke = [0x201718, 0x2c1f1f, 0x3c2a28, 0x523830];
    const lit = [0x3a2624, 0x543430, 0x744638, 0x9a6244];
    cloud(s, -260, -190, 460, 80, smoke, 3, -1);
    cloud(s, 220, -200, 520, 90, smoke, 9, -1);
    cloud(s, 380, -120, 360, 50, lit, 13, -1);
    cloud(s, -40, -126, 300, 34, lit, 21, -1);
    cloud(s, -400, -96, 280, 36, lit, 27, 1);
  }),
  // Walls that failed, one behind the other, each with its fires.
  sheet(1000, 220, 500, 130, 0.05, (s) => {
    const t = hazed(T.basalt, 0x8a5a42, 0.62);
    const hills: number[] = [-500, 90];
    for (let x = -500; x <= 500; x += 10)
      hills.push(
        x,
        24 - Math.max(0, Math.sin(x / 83) * 13 + Math.sin(x / 29 + 1) * 5) - Math.abs(x) * 0.03,
      );
    s.carve([...hills, 500, 90], t, { rim: 3, lift: 0.3 });
    for (let i = 0; i < 24; i++) {
      const x = -480 + (i + dice(i, 212)) * 40;
      const h = 14 + dice(i, 213) * 34;
      const w = 3 + dice(i, 214) * 5;
      const y = 30 - Math.max(0, Math.sin(x / 83) * 13);
      s.carve(
        [
          x - w,
          y,
          x - w,
          y - h,
          x - w * 0.2,
          y - h - dice(i, 215) * 12,
          x + w * 0.4,
          y - h + 4,
          x + w,
          y - h + 2,
          x + w,
          y,
        ],
        t,
        { rim: 1.2 },
      );
      s.carve([x, y, x, y - 8, x + 40, y - 7 + dice(i, 216) * 4, x + 40, y], t, { rim: 1 });
    }
    // Smoke stands over them without wind.
    for (const [x, h] of [
      [-330, 110],
      [-60, 84],
      [250, 120],
    ])
      for (let i = 0; i < 16; i++) {
        const q = i / 16;
        oval(
          s,
          x + Math.sin(q * 5) * 7 + q * 24,
          10 - q * h,
          3 + q * 13,
          4 + q * 5,
          0x4a302a,
          0.34 * (1 - q * 0.7),
        );
      }
    veil(s, -10, 60, 0xa8744e, 0.9, { steps: 6, seed: 217, only: true });
  }),
  sheet(1000, 300, 500, -40, 0.06, (s) => {
    sky(
      s,
      [
        [40, 0xa8744e],
        [70, 0x7c5442],
        [120, 0x583c34],
        [340, 0x34262a],
      ],
      4,
      72,
      10,
    );
  }),
  // The titan.
  sheet(
    1200,
    460,
    600,
    270,
    0.12,
    (s) => {
      const t = hazed(T.bone, AIR, 0.44);
      const far = hazed(T.bone, AIR, 0.68);
      const stone = hazed(T.basalt, AIR, 0.3);
      LAMPS.length = 0;
      const ribs = [-330, -272, -214, -156, -98, -40];
      ribs.forEach((x, i) => rib(s, x + 34, 60, 176 - Math.abs(i - 2) * 12, 112, 6.4, far));
      // The keep: walls first, then towers of all ages.
      s.carve(
        '-350,70 -346,10 -300,6 -296,-14 -230,-12 -226,8 -120,4 -116,-18 -60,-16 -56,12 -20,14 -14,70',
        stone,
        { rim: 2.4 },
      );
      tower(s, -306, 60, 15, 92, stone, 'open');
      tower(s, -252, 60, 11, 134, stone, 'roof');
      tower(s, -206, 60, 19, 168, stone, 'roof');
      tower(s, -160, 60, 12, 112, stone, 'gone');
      tower(s, -112, 60, 16, 138, stone, 'open');
      tower(s, -66, 60, 10, 92, stone, 'roof');
      s.carve('-252,-40 -206,-46 -206,-38 -252,-32', stone, { rim: 1.2 });
      s.carve('-160,-20 -112,-30 -112,-22 -160,-12', stone, { rim: 1.2 });
      // Spine, sunk in the ground.
      for (let i = 0; i < 26; i++) {
        const x = -372 + i * 17;
        const y = 60 - Math.sin((i / 25) * Math.PI) * 9;
        s.carve(
          [
            x - 9,
            y + 16,
            x - 10,
            y - 2,
            x - 3,
            y - 8,
            x - 1,
            y - 19 - (i % 3) * 3,
            x + 3,
            y - 8,
            x + 8,
            y - 2,
            x + 8,
            y + 16,
          ],
          t,
          { rim: 2.6 },
        );
      }
      ribs.forEach((x, i) =>
        rib(s, x, 66, 196 - Math.abs(i - 2) * 14, 124, 8.4, t, i === 4 ? 0.5 : i === 1 ? 0.8 : 1),
      );
      // The hand it reached out with.
      for (const [x, h, a] of [
        [372, 40, -0.3],
        [388, 62, -0.12],
        [406, 70, 0.04],
        [424, 58, 0.2],
      ]) {
        const [u, v] = [x + Math.sin(a) * h, 70 - Math.cos(a) * h];
        limb(s, x, 74, u, v, 6, 4, t, 3);
        limb(s, u, v, u - h * 0.42, v - h * 0.36, 4.4, 2.6, t, 2);
        limb(s, u - h * 0.42, v - h * 0.36, u - h * 0.62, v + 3, 3, 1, t, 1.6);
      }
      s.at(196, 60, 3, () => skull(s, t, stone));
      weather(s, -400, -160, 440, 70, 218, { much: 1, dark: 0x2a1a18, light: 0xe8b888, runs: 0.4 });
      nibble(s, 61, 0.14);
      s.rim(0xf0b070, 0.36);
      veil(s, 6, 92, 0x7c5442, 0.96, { steps: 7, seed: 219, only: true, rough: 8 });
    },
    {
      live(g, time) {
        LAMPS.forEach(([x, y], i) => {
          // The skull is drawn turned and moved.
          const [px, py] =
            i === LAMPS.length - 1
              ? [196 + x * 0.9986 - y * 0.0523, 60 + x * 0.0523 + y * 0.9986]
              : [x, y];
          spot(
            g,
            px,
            py,
            i === LAMPS.length - 1 ? 15 : 6,
            0xff9a40,
            0.42 + 0.08 * Math.sin(time * 5 + i * 2),
          );
          g.fillStyle = '#ffd890';
          g.fillRect(R(px) - 0.5, R(py) - 0.5, 1, 1.5);
        });
        // Banners on the towers.
        for (const [x, y] of [
          [-206, -168],
          [-112, -96],
          [-306, -50],
        ])
          for (let i = 0; i < 26; i++) {
            g.fillStyle = i % 9 < 5 ? '#7c2c26' : '#5a201f';
            g.fillRect(
              R(x + i * 0.5),
              R(y - 6 + Math.sin(time * 3 - i * 0.24) * i * 0.07),
              0.5,
              R(7 - i * 0.18),
            );
          }
        birds(
          g,
          [0, 1, 2, 3, 4, 5].map((i) => {
            const a = time * (0.12 + i * 0.008) + i;
            return [
              -150 + Math.cos(a) * (70 + i * 18),
              -150 + Math.sin(a) * 20 + i * 5,
              2 + (i % 2) * 0.5,
              i,
            ] as const;
          }),
          time,
          '#2a1a1a',
        );
      },
    },
  ),
  sheet(1024, 130, 0, 10, 0.18, (s) => fog(s, 0x8a5e48, 7), { drift: 2.6 }),
  // Spears of an army that never came back for them.
  sheet(1500, 420, 750, 200, 0.32, (s) => {
    const t = hazed(T.basalt, 0x3a2826, 0.3);
    const cloth = hazed(T.blood, 0x3a2826, 0.3);
    for (let i = 0; i < 46; i++) {
      const x = -730 + (i + dice(i, 220)) * 32;
      if (Math.abs(x) < 90) continue;
      const lean = (dice(i, 221) - 0.5) * 30;
      const top = 70 - dice(i, 222) * 90;
      limb(s, x, 210, x + lean, top, 1.5, 1, t, 0.7);
      if (i % 4 === 0)
        s.carve([x + lean - 3, top + 2, x + lean + 1, top - 15, x + lean + 4, top + 2], t, {
          as: 'ridge',
        });
      else if (i % 4 === 1) {
        s.carve(
          [
            x + lean,
            top + 3,
            x + lean + 24,
            top + 6,
            x + lean + 18,
            top + 14,
            x + lean + 26,
            top + 24,
            x + lean + 12,
            top + 22,
            x + lean + 9,
            top + 38,
            x + lean + 1,
            top + 30,
          ],
          cloth,
          { rim: 1.6 },
        );
      } else if (i % 4 === 2) {
        // A helm left on the point.
        s.carve(
          [
            x + lean - 6,
            top + 7,
            x + lean - 6,
            top,
            x + lean,
            top - 6,
            x + lean + 6,
            top,
            x + lean + 7,
            top + 9,
            x + lean + 1,
            top + 5,
          ],
          t,
          { as: 'round', rim: 2 },
        );
      }
    }
    for (const [x, w, h] of [
      [-560, 90, 60],
      [-300, 60, 34],
      [330, 74, 44],
      [600, 100, 70],
    ])
      s.carve(
        [
          x - w,
          220,
          x - w * 0.7,
          150 - h * 0.3,
          x - w * 0.2,
          150 - h,
          x + w * 0.3,
          150 - h * 0.7,
          x + w,
          220,
        ],
        t,
        { rim: 5, lift: -0.4 },
      );
    nibble(s, 67, 0.2);
    veil(s, 60, 220, 0x2c1e20, 0.92, { steps: 6, seed: 223, only: true });
  }),
  sheet(1, 1, 0, 0, 0, () => {}, {
    live(g, time) {
      // Ash falls slowly, and some of it still glows.
      for (let i = 0; i < 70; i++) {
        const v = 9 + dice(i, 224) * 15;
        const y = ((dice(i, 225) * 500 + time * v) % 500) - 250;
        const x =
          ((((dice(i, 226) * 960 + time * (7 + dice(i, 227) * 12)) % 960) + 960) % 960) -
          480 +
          Math.sin(time * 0.8 + i) * 5;
        const hot = i % 9 === 0;
        g.globalAlpha = hot ? 0.8 : 0.22 + dice(i, 228) * 0.34;
        g.fillStyle = hot ? '#ff9a48' : '#c0a894';
        g.fillRect(R(x), R(y), dice(i, 229) > 0.7 ? 1 : 0.5, 0.5);
      }
      g.globalAlpha = 1;
    },
  }),
];
