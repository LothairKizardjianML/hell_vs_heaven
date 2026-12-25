import type { Slab, Tones } from '../carve';
import {
  birds,
  cloud,
  courses,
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
import { T } from '../tones';

/**
 * Cloud Throne. A king as tall as a mountain fell asleep on his seat above the clouds and was never
 * woken. His people built on him: a chapel on his knee, stairs along his arm, lamps in his robe.
 * Nobody lights them all any more.
 */

const AIR = 0xb8b0a8;
const SHADE = 0x8088a0;

/** A window that someone still lights. */
const LAMPS: [number, number][] = [];
const lamp = (x: number, y: number): void => {
  LAMPS.push([x, y]);
};

/** The seat: a back like a cathedral front, split, one of its spires gone. */
function seat(s: Slab, t: Tones): void {
  s.carve(
    '-104,130 -108,-120 -96,-150 -70,-176 -36,-206 0,-226 34,-208 66,-182 78,-160 92,-154 100,-120 104,130',
    t,
    { rim: 5, lift: -0.6 },
  );
  // Rays cut into the stone behind his head.
  for (let i = -5; i <= 5; i++) {
    const a = (i * 14 * Math.PI) / 180;
    const [x, y] = [Math.sin(a), -Math.cos(a)];
    s.carve(
      [
        x * 52 - y * 3,
        -112 + y * 52 + x * 3,
        x * 104,
        -112 + y * 98,
        x * 52 + y * 3,
        -112 + y * 52 - x * 3,
      ],
      t,
      { as: 'ridge', lift: -0.2 },
    );
  }
  for (const [x, w, top, broken] of [
    [-104, 11, -222, 0],
    [-84, 6, -196, 0],
    [84, 6, -178, 1],
    [104, 11, -150, 1],
  ]) {
    s.carve([x - w, 130, x - w, top + 46, x + w, top + 46, x + w, 130], t, {
      rim: 2.4,
      lift: -0.3,
    });
    for (let y = top + 74; y < 90; y += 40) {
      s.carve([x - w - 2, y, x + w + 2, y, x + w, y + 5, x - w, y + 5], t, { rim: 1.2 });
      lancet(s, x, y + 32, w * 0.8, 20, t[1]);
    }
    s.carve(
      broken
        ? [
            x - w,
            top + 48,
            x - w * 0.6,
            top + 30,
            x,
            top + 40,
            x + w * 0.4,
            top + 26,
            x + w,
            top + 48,
          ]
        : [x - w - 2, top + 47, x, top, x + w + 2, top + 47],
      t,
      { as: broken ? 'bevel' : 'ridge', rim: 1.6 },
    );
  }
  // The arms of the throne, wide as a street.
  for (const f of [-1, 1]) {
    const x = (u: number): number => f * u;
    s.carve([x(74), 130, x(74), 4, x(150), 4, x(156), 12, x(154), 130], t, { rim: 3, lift: -0.2 });
    s.carve([x(68), -8, x(158), -8, x(162), 0, x(158), 8, x(68), 8], t, { rim: 2.4, lift: 0.3 });
    courses(s, Math.min(x(76), x(150)), 16, Math.max(x(76), x(150)), 120, 10, t[2], 7 + f, 0.3);
    for (const u of [90, 112, 134]) {
      lancet(s, x(u), 58, 11, 36, t[1]);
      lancet(s, x(u + 1.4), 58, 8, 32, t[0]);
    }
  }
  for (const [x, y] of [
    [-90, 48],
    [-134, 50],
    [113, 47],
  ])
    lamp(x, y);
}

/** The sleeper. His head has sunk to one side, one hand holds what is left of a sceptre. */
function sleeper(s: Slab, t: Tones, gold: Tones): void {
  const fold = (dark: string, lit = ''): void => {
    s.fill(dark, t[1]);
    if (lit) s.score(lit, t[4]);
  };
  // Lap and legs, under one heavy cloth.
  s.carve('-92,130 ~-100,60 -84,18 ~-70,-14 -40,-16 ~0,-24 40,-16 ~72,-12 84,20 ~98,70 90,130', t, {
    as: 'round',
    rim: 20,
    lift: -0.2,
  });
  s.carve('-90,130 ~-98,54 -80,22 ~-60,-2 -38,10 ~-22,24 -24,60 ~-20,100 -26,130', t, {
    as: 'round',
    rim: 16,
    lift: 0.3,
  });
  s.carve('90,130 ~96,64 82,24 ~64,0 42,12 ~26,26 28,62 ~22,100 28,130', t, {
    as: 'round',
    rim: 16,
    lift: 0.1,
  });
  fold('-22,130 ~-14,70 -30,18 ~-4,64 -8,130', '-9,130 ~-3,64 -29,18');
  fold('4,130 ~8,70 -6,16 ~18,64 14,130', '15,130 ~20,64 -5,16');
  fold('20,130 ~24,80 30,26 ~32,76 28,130');
  fold('-72,130 ~-76,80 -62,34 ~-64,84 -58,130', '-57,130 ~-63,84 -61,34');
  fold('-46,130 ~-50,92 -42,48 ~-38,90 -36,130', '-35,130 ~-37,90 -41,48');
  fold('50,130 ~46,88 56,44 ~58,90 60,130', '61,130 ~59,90 57,44');
  fold('72,130 ~72,94 74,58 ~82,96 80,130');
  // Body, bent under centuries of its own weight.
  s.carve('-50,-4 ~-62,-44 -58,-78 ~-40,-98 0,-98 ~40,-100 58,-76 ~62,-44 50,-2 ~0,16 -50,-4', t, {
    as: 'round',
    rim: 17,
  });
  fold('-40,-4 ~-48,-44 -26,-86 ~-36,-44 -26,0', '-25,0 ~-35,-44 -25,-86');
  fold('-10,4 ~-16,-34 -2,-70 ~-6,-34 4,5', '5,5 ~-5,-34 -1,-70');
  fold('22,2 ~22,-36 30,-80 ~38,-40 36,0', '37,0 ~39,-40 31,-80');
  // A collar of plates.
  for (let i = -4; i <= 4; i++) {
    const x = i * 10.5;
    const y = -84 + (1 - (i / 4.6) ** 2) * 13;
    s.carve([x - 6, y - 8, x + 6, y - 8, x + 5, y + 4, x, y + 10, x - 5, y + 4], gold, {
      as: 'ridge',
      lift: i % 2 ? -0.4 : 0.1,
    });
  }
  // Right arm along the rest; where the hand was, only the stump of the wrist.
  s.carve('46,-88 ~72,-88 82,-62 ~98,-34 92,-14 ~66,-4 56,-26 ~46,-54 46,-88', t, {
    as: 'round',
    rim: 12,
  });
  s.carve('70,-34 ~96,-32 122,-20 128,-14 121,-10 126,-4 ~92,2 72,-8', t, { as: 'round', rim: 8 });
  fold('60,-78 ~76,-56 76,-24 ~64,-48 54,-70', '55,-70 ~65,-48 77,-24');
  s.carve('121,-21 130,-19 126,-14 132,-10 125,-3 120,-4', t, { rim: 2, lift: -1 });
  // Left arm, still closed on the sceptre.
  s.carve('-46,-88 ~-74,-90 -84,-62 ~-100,-36 -94,-14 ~-70,-2 -58,-24 ~-46,-52 -46,-88', t, {
    as: 'round',
    rim: 12,
  });
  fold('-62,-80 ~-82,-56 -80,-22 ~-68,-48 -54,-72', '-53,-72 ~-67,-48 -79,-22');
  s.carve('-118,126 -114,-96 -109,-100 -106,-90 -110,126', gold, { rim: 1.6 });
  s.carve('-124,-94 -118,-112 -114,-104 -110,-118 -104,-96 -108,-88 -120,-86', gold, { rim: 1.8 });
  s.carve('-76,-34 ~-100,-32 -120,-24 ~-128,-14 -118,-6 ~-94,2 -74,-8', t, { as: 'round', rim: 8 });
  for (const y of [-22, -17, -12])
    s.carve([-123, y - 3, -106, y - 3, -104, y, -106, y + 2, -122, y + 2], t, {
      as: 'round',
      rim: 2.4,
    });
  // The head. Its face has been rained on for too long.
  s.at(4, -100, 13, () => {
    s.carve('-24,4 ~-34,-24 -26,-50 ~0,-66 26,-50 ~36,-22 24,6', t, {
      as: 'round',
      rim: 9,
      lift: -0.8,
    });
    s.carve('-20,2 ~-24,-26 -18,-46 ~0,-54 18,-46 ~24,-26 19,2 ~10,22 0,24 ~-12,20 -20,2', t, {
      as: 'round',
      rim: 9,
    });
    s.carve(
      '-20,-32 ~-10,-39 -2,-31 2,-31 ~10,-39 20,-32 ~10,-29 3,-26 -3,-26 ~-10,-29 -20,-32',
      t,
      { rim: 2, lift: 0.5 },
    );
    for (const f of [-1, 1]) {
      // Lids that sank long ago, and the hollows under them.
      s.fill([f * 4, -25, f * 10, -28, f * 18, -24, f * 15, -15, f * 7, -15], t[2]);
      s.carve([f * 4.5, -23, f * 10, -26, f * 17, -22, f * 15, -18, f * 10, -16, f * 6, -18], t, {
        as: 'round',
        rim: 3,
        lift: 0.2,
      });
      s.score([f * 5, -19, f * 10, -16, f * 16, -19], t[0]);
      s.score([f * 7, -14, f * 11, -12, f * 15, -14], t[1]);
      s.score([f * 13, -9, f * 11, 0, f * 13, 8], t[1]);
      s.score([f * 8, -15, f * 7, -4], t[2]);
    }
    s.carve('-3,-30 3,-30 5,-10 0,-6 -5,-10', t, { as: 'ridge', lift: 0.4 });
    // Beard, worn into icicles.
    for (const [x, l, w] of [
      [-15, 22, 5],
      [14, 26, 5],
      [-8, 36, 6],
      [8, 40, 6],
      [0, 48, 7],
    ])
      s.carve([x - w, -2, x + w, -2, x + w * 0.7, l * 0.55, x + 1, l, x - w * 0.8, l * 0.6], t, {
        as: 'ridge',
        lift: -0.2,
      });
    s.carve('-12,5 ~-6,-5 0,-3 ~6,-5 12,5 ~6,1 0,1 ~-6,1 -12,5', t, { rim: 1.6, lift: 0.6 });
    s.score('-4,4 0,3 4,4', t[0]);
    // Crown: tall thin blades, three of them snapped.
    s.carve('-27,-44 ~0,-58 27,-44 26,-53 ~0,-67 -26,-53', gold, { rim: 1.8 });
    for (const [x, h] of [
      [-23, 26],
      [-14, 11],
      [-5, 44],
      [5, 14],
      [14, 34],
      [23, 9],
    ]) {
      const y = -53 - (1 - (x / 27) ** 2) * 8;
      s.carve(
        h < 15
          ? [x - 3, y + 2, x - 3, y - h, x, y - h * 0.6, x + 3, y - h * 0.8, x + 3, y + 2]
          : [x - 3, y + 2, x, y - h, x + 3, y + 2],
        gold,
        { as: 'ridge' },
      );
    }
  });
  // Trees took root on his shoulders.
  for (const [x, y, h] of [
    [-56, -86, 15],
    [-48, -92, 10],
    [50, -90, 12],
    [62, -82, 18],
    [70, -74, 9],
  ]) {
    const [dark, lit] = [mix(0x55583f, AIR, 0.3), mix(0x8c8a5c, AIR, 0.3)];
    limb(s, x, y + 2, x + 0.6, y - h * 0.4, 0.8, 0.5, t);
    s.fill(
      [
        x - h * 0.2,
        y - h * 0.24,
        x - h * 0.13,
        y - h * 0.6,
        x + h * 0.14,
        y - h * 1.2,
        x + h * 0.24,
        y - h * 0.62,
        x + h * 0.2,
        y - h * 0.22,
      ],
      dark,
    );
    s.fill(
      [
        x + h * 0.06,
        y - h * 0.3,
        x + h * 0.04,
        y - h * 0.7,
        x + h * 0.14,
        y - h * 1.16,
        x + h * 0.22,
        y - h * 0.6,
        x + h * 0.17,
        y - h * 0.3,
      ],
      lit,
    );
  }
}

/** What his people built. */
function people(s: Slab, t: Tones, roof: Tones): void {
  // A chapel on his left knee, with houses that lean on it.
  const house = (x: number, y: number, w: number, h: number, up: number): void => {
    s.carve([x - w, y, x - w, y - h, x + w, y - h, x + w, y], t, { rim: 1.2 });
    s.carve([x - w - 1.4, y - h + 0.6, x, y - h - up, x + w + 1.4, y - h + 0.6], roof, {
      as: 'ridge',
    });
    s.fill([x - 1, y, x - 1, y - 4, x + 1, y - 4, x + 1, y], t[0]);
    if (h > 9) lamp(x, y - h * 0.62);
  };
  house(-74, 26, 5, 8, 6);
  house(-41, 12, 5, 9, 6);
  house(-60, 14, 7, 17, 13);
  s.carve('-63,-16 -63,-34 -57,-34 -57,-16', t, { rim: 1 });
  s.carve('-64.4,-33 -60,-52 -55.6,-33', roof, { as: 'ridge' });
  s.line('-60,-51 -60,-57', t[4]);
  s.line('-61.5,-55 -58.5,-55', t[4]);
  house(-50, 14, 4, 11, 7);
  // Stairs climb from the seat to his forearm.
  for (let i = 0; i < 15; i++)
    s.carve(
      [
        128 - i * 3,
        6 - i * 0.1 - 6 + i * -1.1,
        134 - i * 3,
        6 - i * 1.2 - 6,
        134 - i * 3,
        9 - i * 1.2,
        128 - i * 3,
        9 - i * 1.2,
      ],
      t,
      { rim: 0.6 },
    );
  house(142, -8, 5, 9, 7);
  house(152, -8, 4, 13, 9);
  house(134, -8, 4, 7, 5);
  // A rope bridge from knee to knee, with nobody on it.
  for (let i = 0; i <= 50; i++) {
    const u = i / 50;
    const x = -40 + u * 78;
    const y = 12 + Math.sin(u * Math.PI) * 12;
    s.dots([x, y - 4], t[1]);
    if (i % 2) s.line([x, y, x + 1, y], t[1]);
    if (i % 5 === 0) s.line([x, y - 4, x, y], t[1]);
  }
}

/** The upper side of a sea of clouds, as rows of heaped swells. */
function swells(
  s: Slab,
  y: number,
  tones: readonly number[],
  seed: number,
  size: number,
  wrap = false,
): void {
  const w = s.w / s.k;
  const n = Math.ceil(w / (size * 1.5));
  for (let i = 0; i < n; i++) {
    const x = ((i + dice(seed, i) * 0.8) / n) * w - s.ox;
    const at = y + (dice(seed + 1, i) - 0.4) * size * 0.5;
    const [cw, ch] = [size * (2.6 + dice(seed + 2, i) * 2), size * (0.7 + dice(seed + 3, i) * 0.7)];
    for (const o of wrap ? [-w, 0, w] : [0]) cloud(s, x + o, at, cw, ch, tones, seed + i, 1);
  }
}

export const throne: Painter = [
  sheet(960, 560, 480, 300, 0.02, (s) => {
    sky(
      s,
      [
        [-300, 0x76829a],
        [-200, 0x949aa8],
        [-110, 0xb8b4b0],
        [-40, 0xdcccac],
        [30, 0xf4e2b6],
        [260, 0xe8d4ac],
      ],
      4,
      31,
      11,
      (x) => (x - 170) * 0.09 + Math.abs(x - 170) * 0.06,
    );
    // The sun stands low behind his shoulder.
    halo(
      s,
      176,
      -96,
      250,
      150,
      [
        [0xfffae0, 0.9],
        [0xfff4d2, 0.72],
        [0xfdecc4, 0.6],
        [0xf8e4ba, 0.48],
        [0xf0dcb6, 0.36],
        [0xe8d4b4, 0.26],
        [0xe0ccb4, 0.16],
      ],
      5,
    );
    oval(s, 176, -96, 21, 21, 0xfffae8);
    shafts(
      s,
      176,
      -96,
      520,
      [
        [-74, -62, 0.13],
        [-55, -50, 0.16],
        [-38, -22, 0.12],
        [18, 26, 0.13],
        [40, 58, 0.12],
      ],
      0xfff4d4,
    );
    const high = [0x9aa0b0, 0xacaeb6, 0xc4c0bc, 0xdad0c0, 0xf0e4c8];
    cloud(s, -330, -176, 340, 44, high, 3, 1);
    cloud(s, -170, -236, 420, 50, high, 9, 1);
    cloud(s, 370, -190, 280, 40, high, 14, -1);
    for (let i = 0; i < 16; i++)
      oval(
        s,
        (dice(i, 81) - 0.5) * 900,
        -60 - dice(i, 82) * 190,
        40 + dice(i, 83) * 120,
        0.8 + dice(i, 84) * 1.4,
        0xf4e8cc,
        0.5,
      );
  }),
  // Other seats, far away, all empty.
  sheet(980, 360, 490, 230, 0.05, (s) => {
    const t = hazed(T.marble, 0xd0c8b8, 0.76);
    for (const [x, k] of [
      [-392, 0.44],
      [-286, 0.3],
      [312, 0.34],
      [424, 0.52],
    ])
      s.at(
        x,
        6,
        0,
        () => {
          s.carve('-60,160 -64,-90 -40,-130 0,-160 36,-132 62,-94 60,160', t, {
            rim: 5,
            lift: -0.4,
          });
          s.carve('-90,160 -92,20 -40,16 40,16 92,20 90,160', t, { rim: 5 });
          for (const f of [-1, 1])
            s.carve([f * 58, 20, f * 58, -120, f * 66, -160, f * 74, -120, f * 74, 20], t, {
              as: 'ridge',
            });
          for (const x0 of [-24, 0, 24]) lancet(s, x0, -10, 14, 70, t[2]);
        },
        k,
      );
    nibble(s, 23, 0.2);
    veil(s, -60, 50, 0xe6d6b6, 1, { steps: 7, seed: 85, only: true });
    swells(s, 58, [0xc2bcb8, 0xd8cfc0, 0xeadec4, 0xf8eed4], 40, 34);
  }),
  sheet(
    1000,
    480,
    500,
    290,
    0.1,
    (s) => {
      const t = hazed(T.marble, AIR, 0.34);
      const back = hazed(T.marble, mix(AIR, SHADE, 0.5), 0.56);
      LAMPS.length = 0;
      seat(s, back);
      sleeper(s, t, hazed(T.gilt, AIR, 0.4));
      people(s, hazed(T.limestone, AIR, 0.2), hazed(T.azure, AIR, 0.36));
      weather(s, -170, -230, 170, 130, 87, { much: 1, dark: 0x5c6078, light: 0xfff4dc, runs: 0.5 });
      nibble(s, 27, 0.14);
      for (const [x, y] of LAMPS)
        s.dots([x, y, x, y + 0.5, x + 0.5, y, x + 0.5, y + 0.5], 0xffd888);
      veil(s, -30, 110, 0xdccfb8, 0.95, { steps: 9, seed: 86, only: true, rough: 10 });
      swells(s, 104, [0xa0a4b2, 0xb2b1b4, 0xc8c2b8, 0xdcd1be, 0xf2e6ca], 60, 44);
    },
    {
      live(g, time) {
        // Smoke from the chapel, lamps, and the birds that live in his crown.
        for (let i = 0; i < 9; i++) {
          const q = (time * 0.11 + i / 9) % 1;
          g.globalAlpha = 0.34 * (1 - q);
          g.fillStyle = '#e8dcc4';
          g.fillRect(
            R(-60 + Math.sin(q * 5 + i) * 2 + q * 13),
            R(-58 - q * 40),
            R(1 + q * 3.4),
            R(0.5 + q * 1.6),
          );
        }
        LAMPS.forEach(([x, y], i) => {
          if (i % 4 === 3) return;
          g.globalAlpha = 0.24 + 0.08 * Math.sin(time * 3 + i * 2.1);
          g.fillStyle = '#ffd070';
          g.fillRect(R(x) - 1.5, R(y) - 1, 3.5, 3);
        });
        g.globalAlpha = 1;
        birds(
          g,
          [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = time * (0.1 + (i % 3) * 0.02) + i * 0.8;
            return [
              6 + Math.cos(a) * (60 + i * 13),
              -168 + Math.sin(a) * (14 + i * 3) + i * 4,
              1.5 + (i % 3) * 0.5,
              i,
            ] as const;
          }),
          time,
          '#5c607a',
        );
      },
    },
  ),
  sheet(
    1100,
    150,
    0,
    -60,
    0.15,
    (s) => {
      swells(s, 118, [0x969cae, 0xa8a9b0, 0xbfb9b4, 0xd6cbba, 0xeee2c8], 90, 40, true);
      s.fill([0, 122, 1100, 122, 1100, 230, 0, 230], 0x969cae);
      veil(s, 122, 210, 0x7c849c, 0.8, { steps: 6, seed: 88 });
    },
    { drift: 1.4 },
  ),
  // Ground beneath everything, in case the camera looks down.
  sheet(1100, 300, 550, -200, 0.15, (s) =>
    s.fill([-550, 200, 550, 200, 550, 500, -550, 500], 0x7c849c),
  ),
  sheet(1024, 130, 0, -56, 0.24, (s) => fog(s, 0xe4dac8, 7), { drift: 4 }),
  // Pillars of a hall that lost its roof, with banners the wind has eaten.
  sheet(
    1240,
    460,
    620,
    220,
    0.34,
    (s) => {
      const t = hazed(T.marble, SHADE, 0.42);
      const pillar = (x: number, w: number, top: number): void => {
        s.carve([x - w, 250, x - w, top, x + w * 0.2, top - 4, x + w, top + 9, x + w, 250], t, {
          as: 'round',
          rim: w * 0.9,
          lift: -0.8,
        });
        for (let u = -0.6; u < 0.8; u += 0.4) s.score([x + u * w, top, x + u * w, 250], t[1]);
        s.carve(
          [x - w - 4, top + 14, x + w + 4, top + 14, x + w + 1, top + 24, x - w - 1, top + 24],
          t,
          { rim: 2, lift: -0.6 },
        );
        s.carve(
          [x - w - 2, top + 60, x + w + 2, top + 60, x + w + 2, top + 64, x - w - 2, top + 64],
          T.gilt,
          { rim: 1.2, lift: -1 },
        );
      };
      pillar(-404, 17, -112);
      pillar(-492, 24, -196);
      pillar(424, 18, -58);
      pillar(520, 26, -170);
      // One lies where it fell.
      s.at(-300, 206, -9, () => {
        s.carve('-90,-15 60,-15 64,-6 58,2 66,15 -90,15', t, { as: 'round', rim: 12, lift: -0.8 });
        for (const y of [-8, 0, 8]) s.score([-88, y, 60, y], t[1]);
      });
      weather(s, -530, -200, 560, 220, 89, { much: 0.9, dark: 0x3c4058, light: 0xfff0d0 });
      nibble(s, 29, 0.24, 3);
      veil(s, 90, 230, 0x8c92a6, 0.96, { steps: 8, seed: 90, only: true });
    },
    {
      live(g, time) {
        // The banners.
        for (const [x, y, w, l, c0, c1, c2] of [
          [-398, -84, 26, 118, '#6a3438', '#8a4a48', '#4c262e'],
          [430, -30, 24, 96, '#46587c', '#6478a0', '#303e5c'],
        ] as const) {
          const f = x < 0 ? 1 : -1;
          for (let i = 0; i < l * 2; i++) {
            const v = i / (l * 2);
            const sway =
              (Math.sin(time * 1.3 - v * 5 + x) * 7 + Math.sin(time * 0.7 - v * 3) * 5) * v * v;
            const wide =
              w * (1 - v * 0.24) - (v > 0.82 ? (v - 0.82) * 5 * w * ((i >> 3) % 3) * 0.3 : 0);
            for (const [a, b, c] of [
              [0, 0.3, c0],
              [0.3, 0.5, c2],
              [0.5, 0.82, c1],
              [0.82, 1, c0],
            ] as const) {
              g.fillStyle = c;
              g.fillRect(
                R(x + f * wide * a + sway - (f < 0 ? wide * (b - a) : 0)),
                y + i / 2,
                R(wide * (b - a)) + 0.5,
                0.5,
              );
            }
          }
        }
      },
    },
  ),
  sheet(1024, 190, 0, -110, 0.44, (s) => fog(s, 0xb4b4bc, 17), { drift: 8 }),
];

const R = (v: number): number => Math.round(v * 2) / 2;
