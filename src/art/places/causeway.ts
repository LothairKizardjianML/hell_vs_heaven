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
  sky,
  veil,
  weather,
} from '../paint';
import { spot } from '../light';
import { sheet, type Painter } from '../sheet';
import { T } from '../tones';

/**
 * Broken Causeway. A road on arches as high as hills crosses a gulf that has no bottom. Wardens of
 * stone hold it up on their backs; one has already let go. It has rained for longer than anyone
 * remembers.
 */

const AIR = 0x66727a;
const R = (v: number): number => Math.round(v * 2) / 2;

/** A warden: a giant to the waist, bent, its arms and neck under the road. Its shoulders are at (0, 0). */
function warden(s: Slab, t: Tones, standing: boolean): void {
  const fold = (dark: string, lit = ''): void => {
    s.fill(dark, t[1]);
    if (lit) s.score(lit, t[4]);
  };
  // A robe that turns into the pier.
  s.carve('-34,30 ~-44,110 -40,190 -46,330 46,330 40,190 ~46,110 34,30', t, {
    as: 'round',
    rim: 16,
  });
  fold('-24,330 ~-30,180 -22,70 ~-18,180 -14,330', '-13,330 ~-17,180 -21,70');
  fold('0,330 ~-8,190 2,80 ~8,190 10,330', '11,330 ~9,190 3,80');
  fold('24,330 ~18,200 24,90 ~32,200 34,330');
  s.carve('-40,120 ~0,136 40,118 40,128 ~0,147 -40,131', t, { rim: 2.4, lift: 0.3 });
  s.carve('-32,64 ~-46,20 -30,-4 ~0,-14 32,-4 ~46,20 30,66 ~0,82 -32,64', t, {
    as: 'round',
    rim: 14,
  });
  fold('-4,72 ~-12,40 -2,10 ~2,40 6,72', '7,72 ~3,40 -1,10');
  if (standing) {
    // Arms raised to the load.
    for (const f of [-1, 1]) {
      s.carve([f * 24, 22, f * 34, -8, f * 48, -12, f * 60, -4, f * 56, 16, f * 40, 30], t, {
        as: 'round',
        rim: 8,
      });
      s.carve([f * 44, 6, f * 46, -34, f * 50, -46, f * 62, -46, f * 64, -30, f * 60, 4], t, {
        as: 'round',
        rim: 7,
      });
      s.carve([f * 42, -44, f * 40, -52, f * 68, -52, f * 66, -42], t, { rim: 2.4 });
    }
    s.carve('-13,4 ~-22,-20 -12,-34 ~0,-42 14,-34 ~24,-18 12,4 ~0,16 -13,4', t, {
      as: 'round',
      rim: 8,
      lift: -0.4,
    });
    s.fill('-9,-14 ~-2,-22 6,-15 ~12,-4 4,4 ~-6,6 -9,-14', t[0]);
    s.carve('-26,-34 26,-34 30,-52 -30,-52', t, { rim: 3 });
  } else {
    // This one's arms have come off, and its head hangs.
    s.carve('-30,24 -44,8 -40,-6 -30,-2 -24,-10', t, { rim: 3 });
    s.carve('28,26 40,16 46,2 38,-4 30,-10', t, { rim: 3 });
    s.carve('-6,20 ~-20,2 -8,-16 ~8,-26 20,-12 ~32,4 20,22 ~6,34 -6,20', t, {
      as: 'round',
      rim: 8,
    });
    s.fill('2,8 ~8,-2 17,2 ~22,14 14,20 ~4,22 2,8', t[0]);
  }
}

export const causeway: Painter = [
  sheet(960, 560, 480, 300, 0.02, (s) => {
    sky(
      s,
      [
        [-300, 0x232a35],
        [-190, 0x323c48],
        [-100, 0x4a5660],
        [-30, 0x6c7678],
        [30, 0x8c8c80],
        [90, 0x707a7c],
        [260, 0x465058],
      ],
      4,
      41,
      14,
      (x) => x * 0.1,
    );
    // One break in the storm, far to the left.
    halo(
      s,
      -226,
      -50,
      300,
      56,
      [
        [0xfce4b4, 1],
        [0xf4cc94, 0.95],
        [0xdeae7e, 0.85],
        [0xb8937a, 0.7],
        [0x94867c, 0.55],
        [0x7c7c7e, 0.4],
      ],
      5,
      0.6,
    );
    const dark = [0x262e3a, 0x2f3843, 0x39444e, 0x46525a];
    const mid = [0x343e49, 0x404b55, 0x4e5a61, 0x5f6a6e, 0x767d78];
    cloud(s, -300, -200, 480, 96, dark, 3, 1);
    cloud(s, 120, -216, 560, 110, dark, 8, 1);
    cloud(s, 420, -150, 380, 80, dark, 12, 1);
    cloud(s, -60, -128, 360, 56, mid, 17, -1);
    cloud(s, 260, -92, 360, 50, mid, 25, -1);
    cloud(s, -430, -110, 260, 50, mid, 31, 1);
    for (let i = 0; i < 26; i++) {
      // Rain, seen from miles away.
      const x = -80 + dice(i, 91) * 540;
      const w = 14 + dice(i, 92) * 34;
      s.fill(
        [x, -110, x + w, -110, x + w - 46, 70, x - 46, 70],
        dice(i, 93) > 0.4 ? 0x3c4650 : 0x808a8a,
        0.13,
      );
    }
  }),
  // The far wall of the gulf, with a city cut into it and waterfalls that never reach the bottom.
  sheet(980, 420, 490, 190, 0.045, (s) => {
    const t = hazed(T.slate, 0x737e82, 0.78);
    const cliff: number[] = [-490, 230];
    for (let x = -490; x <= 490; x += 14)
      cliff.push(
        x,
        6 -
          Math.max(0, Math.sin(x / 97 + 1) * 26 + Math.sin(x / 31) * 9) -
          (x > 120 ? (x - 120) * 0.16 : 0) +
          dice(x, 3) * 7,
      );
    s.carve([...cliff, 490, 230], t, { rim: 5, lift: -0.3 });
    for (let i = 0; i < 50; i++) {
      const x = -470 + dice(i, 94) * 940;
      const y = 12 + dice(i, 95) * 60;
      s.score([x, y, x + (dice(i, 96) - 0.5) * 9, y + 20 + dice(i, 97) * 60], t[1]);
    }
    for (let i = 0; i < 44; i++) {
      const x = 170 + dice(i, 98) * 270;
      const y = 26 + dice(i, 99) * 56 - (x - 120) * 0.14;
      const w = 2.4 + dice(i, 100) * 4;
      const h = 8 + dice(i, 101) * 20;
      s.carve([x - w, y, x - w, y - h, x + w, y - h, x + w, y], t, { rim: 1, cast: false });
      if (i % 3)
        s.carve([x - w - 0.8, y - h, x, y - h - w * 2, x + w + 0.8, y - h], t, {
          as: 'ridge',
          lift: -0.6,
          cast: false,
        });
      if (i % 2) s.dots([x, y - h * 0.6, x, y - h * 0.6 + 0.5], 0xf0c888);
    }
    for (const [x, y] of [
      [-380, 6],
      [-140, 0],
      [96, 2],
    ])
      s.fill([x, y, x + 5, y, x + 8, 200, x - 3, 200], 0xb0b8b4, 0.6);
    nibble(s, 31, 0.24);
    veil(s, 30, 150, 0x828c8c, 1, { steps: 8, seed: 102, only: true });
  }),
  sheet(1000, 300, 500, -60, 0.05, (s) => veil(s, 70, 330, 0x59646a, 1, { steps: 7, seed: 103 })),
  // An older road crosses under this one.
  sheet(1000, 420, 500, 190, 0.08, (s) => {
    arcade(
      s,
      {
        vx: -150,
        vy: -6,
        x0: 520,
        k: 0.26,
        bays: 18,
        tiers: [[-230, 34, 62, 86, 0.72]],
        gone: { 7: 0, 8: 0 },
        thick: 24,
      },
      T.slate,
      0x7c878a,
      [0.46, 0.94],
      17,
    );
    weather(s, -160, -110, 500, 160, 104, {
      much: 0.7,
      dark: 0x262e38,
      light: 0xc4c4b4,
      runs: 0.6,
    });
    nibble(s, 33, 0.24);
    veil(s, 10, 190, 0x747f84, 1, { steps: 9, seed: 105, only: true, rough: 10 });
  }),
  sheet(1024, 140, 0, -10, 0.1, (s) => fog(s, 0x8a9494, 5), { drift: 3 }),
  // The road that broke, and those who carry it.
  sheet(
    1080,
    520,
    540,
    210,
    0.15,
    (s) => {
      const t = hazed(T.slate, AIR, 0.2);
      const road = (x0: number, x1: number, y: number): void => {
        s.carve([x0, y - 14, x1, y - 14, x1, y + 4, x0, y + 4], t, { rim: 2, lift: -0.2 });
        s.carve([x0 - 3, y - 18, x1 + 3, y - 18, x1 + 3, y - 12, x0 - 3, y - 12], t, {
          rim: 1.6,
          lift: 0.4,
        });
        for (let x = x0 + 7; x < x1 - 4; x += 13) {
          if (dice(Math.round(x), 106) > 0.78) continue;
          s.carve([x - 1.6, y - 18, x - 1.6, y - 27, x + 1.6, y - 27, x + 1.6, y - 18], t, {
            rim: 0.9,
          });
          if (dice(Math.round(x), 107) > 0.24)
            s.carve([x - 3, y - 30, x + 13, y - 30, x + 13, y - 27, x - 3, y - 27], t, {
              rim: 0.9,
              lift: 0.4,
            });
        }
      };
      s.at(-262, 20, 0, () => warden(s, t, true));
      s.at(268, 34, 5, () => warden(s, t, false));
      s.at(-470, 20, 0, () => warden(s, t, true));
      s.at(470, 20, 0, () => warden(s, t, true));
      // Arches between them, then the road.
      for (const [a, b] of [[-430, -302]] as const) {
        const m = (a + b) / 2;
        s.carve(
          [a, 40, a, -20, b, -20, b, 40, ...[b - 8, 6, m + 30, -8, m, -11, m - 30, -8, a + 8, 6]],
          t,
          { rim: 2.4, lift: -0.4 },
        );
      }
      road(-540, -196, -14);
      s.carve('-196,-32 -180,-30 -186,-22 -174,-16 -188,-8 -196,-10', t, { rim: 2 });
      road(322, 540, -14);
      s.at(300, -10, 17, () => {
        s.carve('-54,-10 24,-14 22,4 -46,4 -40,-2', t, { rim: 2, lift: -0.2 });
        s.carve('-50,-15 26,-19 26,-12 -52,-8', t, { rim: 1.4, lift: 0.4 });
      });
      // Blocks that have been about to fall for a hundred years, held by old chains.
      for (const [x, y, w, r] of [
        [-150, 4, 9, 14],
        [-128, -14, 5, 40],
        [214, 8, 8, -18],
        [192, -8, 5, 22],
      ])
        s.at(x, y, r, () =>
          s.carve([-w, -w * 0.7, w * 0.8, -w * 0.8, w, w * 0.6, -w * 0.7, w * 0.8], t, {
            rim: 1.8,
          }),
        );
      const chain = (x0: number, y0: number, x1: number, y1: number, sag: number): void => {
        const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 3);
        for (let i = 0; i < n; i++) {
          const u = i / n;
          const [x, y] = [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag];
          s.fill(
            i % 2
              ? [x - 1.4, y - 0.5, x + 1.4, y - 0.5, x + 1.4, y + 0.5, x - 1.4, y + 0.5]
              : [x - 1, y - 1, x + 1, y - 1, x + 1, y + 1, x - 1, y + 1],
            t[i % 2 ? 3 : 1],
          );
        }
      };
      chain(-184, -22, 246, -26, 62);
      chain(-186, -14, -150, 2, 6);
      chain(-184, -22, -128, -16, 10);
      chain(214, 4, 262, -22, 8);
      // A toll house at the end of the road, its lamp still lit.
      s.carve('-250,-32 -250,-74 -222,-74 -222,-32', t, { rim: 1.8 });
      s.carve('-255,-73 -236,-98 -217,-73', t, { as: 'ridge' });
      lancet(s, -236, -32, 9, 20, t[0]);
      s.fill('-239,-58 -239,-66 -233,-66 -233,-58', 0xf4c078);
      s.line('-236,-66 -236,-58', t[1]);
      s.line('-239,-62 -233,-62', t[1]);
      // A cart that did not make it.
      s.at(352, -32, -6, () => {
        s.carve('-13,-4 11,-6 13,-13 -14,-12', t, { rim: 1.2, lift: -0.6 });
        for (const x of [-7, 7]) {
          oval(s, x, -3, 4.4, 4.4, t[1]);
          oval(s, x, -3, 2.8, 2.8, t[3]);
        }
        limb(s, 12, -8, 27, 0, 0.9, 0.7, t);
      });
      weather(s, -540, -60, 540, 260, 108, {
        much: 0.9,
        dark: 0x1c232c,
        light: 0xc8ccc0,
        runs: 0.6,
      });
      nibble(s, 37, 0.18);
      // The break in the storm lights whatever faces it.
      s.rim(0xe8b880, 0.5);
      veil(s, 50, 240, 0x66727a, 1, { steps: 10, seed: 109, only: true, rough: 10 });
    },
    {
      live(g, time) {
        spot(
          g,
          -236,
          -62,
          17,
          0xffc070,
          0.5 + 0.08 * Math.sin(time * 4.1) + 0.05 * Math.sin(time * 11),
        );
        // Water runs off the broken ends.
        for (let i = 0; i < 26; i++) {
          const q = (time * 0.7 + i / 26) % 1;
          const [x, y] = i % 2 ? [-178, -18] : [252, -6];
          g.globalAlpha = 0.6 * (1 - q);
          g.fillStyle = i % 3 ? '#8c9a9c' : '#c4ccc4';
          g.fillRect(
            R(x + (i % 5) * 1.5 + q * (i % 2 ? 5 : -5)),
            R(y + q * q * 190),
            0.5,
            R(4 + q * 10),
          );
        }
        g.globalAlpha = 1;
        birds(
          g,
          [0, 1, 2, 3, 4].map((i) => {
            const a = time * 0.11 + i * 0.7;
            return [
              40 + Math.cos(a) * (150 + i * 20),
              -92 + Math.sin(a * 1.2) * 24 + i * 6,
              2.5,
              i,
            ] as const;
          }),
          time,
          '#262e38',
        );
      },
    },
  ),
  sheet(1024, 190, 0, -70, 0.22, (s) => fog(s, 0x7a868a, 9), { drift: 6 }),
  // Railings of the nearest stretch, statues of travellers, a gallows for those who did not pay.
  sheet(1240, 460, 620, 200, 0.34, (s) => {
    const t = hazed(T.slate, 0x2c343e, 0.4);
    const statue = (x: number, y: number, k: number): void =>
      s.at(
        x,
        y,
        0,
        () => {
          s.carve('-20,140 -20,40 -24,36 -24,28 24,28 24,36 20,40 20,140', t, {
            rim: 3,
            lift: -0.6,
          });
          s.carve('-15,28 ~-20,-20 -13,-44 ~-6,-60 8,-56 ~20,-40 16,-10 18,28', t, {
            as: 'round',
            rim: 9,
            lift: -0.4,
          });
          s.fill('2,-48 ~10,-50 11,-40 ~8,-32 3,-34', t[0]);
          s.score('-6,-40 ~-10,0 -8,28', t[0]);
          s.score('6,-24 ~4,0 8,28', t[0]);
          limb(s, 12, -22, 26, -34, 4, 2.6, t, 2);
          s.line('27,60 25,-70', t[3]);
          s.line('27.5,60 25.5,-70', t[1]);
        },
        k,
      );
    statue(-404, 60, 1.15);
    statue(-520, 20, 1.5);
    statue(486, 40, -1.4);
    limb(s, 392, 260, 388, -40, 5, 4, t, 2);
    limb(s, 392, -34, 322, -44, 3.4, 2.6, t, 1.6);
    limb(s, 389, -4, 360, -38, 2.4, 2, t, 1.4);
    s.line('330,-42 330,8', t[3]);
    for (let i = 0; i < 16; i++)
      s.fill(
        [
          330 + Math.cos(i / 2.5) * 7 - 1,
          16 + Math.sin(i / 2.5) * 9 - 1,
          331 + Math.cos(i / 2.5) * 7,
          17 + Math.sin(i / 2.5) * 9,
        ],
        t[3],
      );
    nibble(s, 39, 0.2);
    veil(s, 40, 230, 0x4a555c, 0.96, { steps: 8, seed: 110, only: true });
  }),
  sheet(1024, 190, 0, -100, 0.44, (s) => fog(s, 0x5c686e, 19), {
    drift: 11,
  }),
  // The rain itself, close and slanted.
  sheet(1, 1, 0, 0, 0, () => {}, {
    live(g, time) {
      g.fillStyle = '#b4c0c2';
      for (let i = 0; i < 120; i++) {
        const speed = 330 + dice(i, 111) * 160;
        const l = 7 + dice(i, 112) * 9;
        const y = ((dice(i, 113) * 600 + time * speed) % 600) - 300;
        const x = ((((dice(i, 114) * 1000 - time * speed * 0.24) % 1000) + 1000) % 1000) - 500;
        g.globalAlpha = 0.1 + dice(i, 115) * 0.16;
        for (let k = 0; k < 4; k++)
          g.fillRect(R(x - (k * l) / 16), R(y + (k * l) / 4), 0.5, R(l / 4) + 0.5);
      }
      g.globalAlpha = 1;
    },
  }),
];
