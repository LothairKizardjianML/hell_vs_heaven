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
  sky,
  veil,
  weather,
} from '../paint';
import { sheet, type Painter } from '../sheet';
import { mix } from '../pixels';
import { T } from '../tones';

/**
 * Belfry of the Last Hour. Above the roofs of a city of churches stands one wall of the greatest,
 * and in it a clock that was also a window. Half its glass is gone; the sun sets through the rest.
 * Its hands stopped a little before the hour, and the evening has not ended since.
 */

const AIR = 0xa8808a;
const R = (v: number): number => Math.round(v * 2) / 2;
const RAD = Math.PI / 180;

/** A spire with crockets, standing on (x, y). */
function spire(
  s: Slab,
  x: number,
  y: number,
  w: number,
  h: number,
  t: Tones,
  broken = false,
): void {
  s.carve([x - w, y, x - w, y - h * 0.46, x + w, y - h * 0.46, x + w, y], t, {
    rim: Math.min(2, w * 0.3),
  });
  s.carve(
    [
      x - w * 1.2,
      y - h * 0.44,
      x + w * 1.2,
      y - h * 0.44,
      x + w * 1.2,
      y - h * 0.48,
      x - w * 1.2,
      y - h * 0.48,
    ],
    t,
    { rim: 0.8, lift: 0.4 },
  );
  if (w > 3) lancet(s, x, y - h * 0.1, w * 0.9, h * 0.28, t[1]);
  if (broken) {
    s.carve(
      [
        x - w,
        y - h * 0.48,
        x - w * 0.7,
        y - h * 0.66,
        x - w * 0.2,
        y - h * 0.6,
        x + w * 0.2,
        y - h * 0.72,
        x + w * 0.7,
        y - h * 0.56,
        x + w,
        y - h * 0.48,
      ],
      t,
      { rim: 1.2 },
    );
    return;
  }
  for (const f of [-1, 1])
    s.carve(
      [
        x + f * w * 0.7,
        y - h * 0.48,
        x + f * w * 0.95,
        y - h * 0.62,
        x + f * w * 1.2,
        y - h * 0.48,
      ],
      t,
      { as: 'ridge', cast: false },
    );
  s.carve([x - w * 0.8, y - h * 0.48, x, y - h, x + w * 0.8, y - h * 0.48], t, { as: 'ridge' });
  if (w > 3.4)
    for (let q = 0.54; q < 0.94; q += 0.08) {
      const u = w * 0.8 * (1 - (q - 0.48) / 0.52);
      for (const f of [-1, 1])
        s.dots([x + f * (u + 0.5), y - h * q, x + f * (u + 1), y - h * q - 0.5], t[f > 0 ? 4 : 2]);
    }
}

/** A long roof with slates and a row of small gables. */
function roof(s: Slab, x0: number, x1: number, y: number, h: number, t: Tones, seed: number): void {
  s.carve([x0, y, x0 + h * 0.3, y - h, x1 - h * 0.3, y - h, x1, y], t, { rim: 2, lift: -0.3 });
  for (let r = 1; r < h / 5; r++)
    for (let x = x0 + 4; x < x1 - 4; x += 5)
      if (dice(Math.round(x), seed + r) > 0.52)
        s.score(
          [x, y - h + r * 5, x + 3.4, y - h + r * 5],
          t[dice(Math.round(x), r) > 0.7 ? 4 : 1],
        );
  for (let x = x0 + h * 0.3 + 3; x < x1 - h * 0.3; x += 5) s.line([x, y - h, x, y - h - 2.4], t[3]);
}

/** Where the great clock is, and how big. */
const CX = 58;
const CY = -84;
const BIG = 104;

const GLASS = [0xb85c54, 0xd88a58, 0x5a6c98, 0xe8b070, 0x8a5478, 0x6a8494];

function clock(s: Slab, t: Tones, gold: Tones): void {
  const at = (a: number, r: number): [number, number] => [
    CX + Math.sin(a * RAD) * r,
    CY - Math.cos(a * RAD) * r,
  ];
  const ring = (
    r0: number,
    r1: number,
    m: Tones,
    rim: number,
    n = 48,
    skip = (_: number) => false,
  ): void => {
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * 360, ((i + 1.03) / n) * 360];
      if (skip(a)) continue;
      s.carve([...at(a, r1), ...at(b, r1), ...at(b, r0), ...at(a, r0)], m, { rim, cast: false });
    }
  };
  // The upper right of it fell into the nave.
  const lost = (a: number): boolean => a > 22 && a < 82;
  // Glass: petals between the spokes, some still whole.
  for (let i = 0; i < 24; i++) {
    const [a, b] = [i * 15 + 1.4, i * 15 + 13.6];
    for (const [r0, r1, k] of [
      [24, 52, 0],
      [57, 84, 1],
    ]) {
      const key = i * 2 + k;
      if (lost(a) || dice(key, 151) > 0.66) continue;
      const m = (a + b) / 2;
      const c = GLASS[Math.floor(dice(key, 152) * GLASS.length)];
      const tip = dice(key, 153) > 0.72 ? r1 - 12 : r1;
      s.fill(
        [...at(a, r0), ...at(a, r1 - 7), ...at(m, tip), ...at(b, r1 - 7), ...at(b, r0)],
        c,
        0.86,
      );
      s.fill(
        [...at(m, r0), ...at(m, tip), ...at(b, r1 - 7), ...at(b, r0)],
        mix(c, 0xffe0a8, 0.4),
        0.7,
      );
      s.line([...at(m, r0), ...at(m, tip)], t[1]);
      for (const q of [0.35, 0.66])
        s.line([...at(a, r0 + (r1 - r0) * q), ...at(b, r0 + (r1 - r0) * q)], t[1]);
    }
  }
  // Tracery.
  for (let i = 0; i < 24; i++) {
    const a = i * 15;
    if (lost(a)) {
      if (i === 2) limb(s, ...at(a, 22), ...at(a, 40), 1.7, 1.3, t, 1);
      if (i === 5) limb(s, ...at(a, 90), ...at(a, 66), 1.7, 1.1, t, 1);
      continue;
    }
    limb(s, ...at(a, 20), ...at(a, 88), i % 2 ? 1.2 : 2, i % 2 ? 1.2 : 2, t, 1);
    for (const r of [52, 85]) {
      const [x, y] = at(a + 7.5, r);
      limb(s, ...at(a, r - 7), x, y, 1.1, 1.1, t, 0.8);
      limb(s, x, y, ...at(a + 15, r - 7), 1.1, 1.1, t, 0.8);
    }
  }
  ring(52, 57, t, 1.4, 48, lost);
  ring(18, 25, t, 1.6, 28);
  ring(86, 93, gold, 1.8, 60, (a) => a > 30 && a < 76);
  ring(92, BIG, t, 2.4, 60, (a) => a > 34 && a < 70);
  // The hours are small bells of stone, one of them missing for every one that was rung for the last time.
  for (let i = 0; i < 12; i++) {
    const a = i * 30;
    if (lost(a) || i === 7) continue;
    const [x, y] = at(a, 89.6);
    s.at(x, y, a, () =>
      s.carve('-4,6 -3.4,-2 ~0,-8 3.4,-2 4,6', gold, { as: 'round', rim: 2.4, lift: 0.4 }),
    );
  }
  // Its hands, long as bridges.
  s.at(CX, CY, -9, () => {
    s.carve('-3.4,12 -2.6,-60 -6,-66 0,-84 6,-66 2.6,-60 3.4,12 0,20', gold, { as: 'ridge' });
  });
  s.at(CX, CY, -32, () =>
    s.carve('-3.6,10 -3,-36 -8,-42 0,-58 8,-42 3,-36 3.6,10 0,17', gold, {
      as: 'ridge',
      lift: -0.3,
    }),
  );
  s.carve(Array.from({ length: 16 }, (_, i) => at(i * 22.5, 8)).flat(), gold, {
    as: 'round',
    rim: 4,
  });
}

/** The wall that holds the clock: a gable without a church. */
function front(s: Slab, t: Tones): void {
  s.carve(
    [
      CX - 142,
      150,
      CX - 142,
      -150,
      CX - 118,
      -196,
      CX - 60,
      -238,
      CX,
      -272,
      CX + 30,
      -252,
      CX + 44,
      -226,
      CX + 62,
      -222,
      CX + 80,
      -178,
      CX + 104,
      -166,
      CX + 112,
      -120,
      CX + 128,
      -104,
      CX + 142,
      -60,
      CX + 142,
      150,
    ],
    t,
    { rim: 4, lift: -0.4 },
  );
  courses(s, CX - 140, -190, CX + 140, 140, 10, t[1], 160, 0.34);
  const hole: number[] = [];
  for (let i = 0; i < 48; i++)
    hole.push(
      CX + Math.sin((i / 48) * 6.2832) * (BIG - 5),
      CY - Math.cos((i / 48) * 6.2832) * (BIG - 5),
    );
  s.gouge(hole);
  // Where the clock broke, the wall broke with it.
  s.gouge([
    CX + 40,
    CY - 70,
    CX + 46,
    CY - 150,
    CX + 84,
    CY - 170,
    CX + 116,
    CY - 62,
    CX + 96,
    CY - 34,
    CX + 74,
    CY - 40,
  ]);
  // Two rows of saints below it, most without heads.
  for (let i = -5; i <= 5; i++) {
    const x = CX + i * 24;
    lancet(s, x, 66, 15, 42, t[1]);
    s.carve([x - 5, 66, x - 4, 44, x - 5, 36, x, 31, x + 5, 36, x + 4, 46, x + 5, 66], t, {
      as: 'round',
      rim: 2.4,
    });
    if (dice(i, 161) > 0.46) oval(s, x + 0.6, 29, 2.6, 3, t[4]);
    s.score([x - 1, 42, x - 1.6, 66], t[1]);
  }
  s.carve([CX - 146, 68, CX + 146, 68, CX + 146, 76, CX - 146, 76], t, { rim: 2, lift: 0.4 });
  s.carve([CX - 146, 18, CX + 146, 18, CX + 146, 23, CX - 146, 23], t, { rim: 1.6, lift: 0.4 });
  for (const f of [-1, 1]) {
    s.carve(
      [
        CX + f * 142,
        150,
        CX + f * 142,
        f < 0 ? -172 : -40,
        CX + f * 160,
        f < 0 ? -164 : -30,
        CX + f * 166,
        150,
      ],
      t,
      { rim: 2.6, lift: -0.2 },
    );
    for (let y = f < 0 ? -130 : 0; y < 130; y += 44) {
      lancet(s, CX + f * 153, y + 34, 9, 28, t[1]);
      s.carve(
        [CX + f * 139, y + 38, CX + f * 169, y + 38, CX + f * 168, y + 43, CX + f * 140, y + 43],
        t,
        { rim: 1.2 },
      );
    }
  }
  spire(s, CX - 151, -166, 10, 96, t);
  spire(s, CX + 151, -34, 10, 60, t, true);
  // Flying buttresses hold up air on one side.
  for (const [y, l] of [
    [-104, 88],
    [-30, 104],
  ]) {
    s.carve(
      [
        CX - 164,
        y,
        CX - 164,
        y + 13,
        CX - 164 - l * 0.5,
        y + 26,
        CX - 164 - l,
        y + 66,
        CX - 164 - l,
        y + 48,
        CX - 164 - l * 0.5,
        y + 12,
      ],
      t,
      { rim: 1.8 },
    );
    s.carve([CX - 174 - l, 150, CX - 174 - l, y + 40, CX - 156 - l, y + 40, CX - 154 - l, 150], t, {
      rim: 2,
    });
    spire(s, CX - 165 - l, y + 42, 7, 56, t);
  }
}

const BELLS: readonly (readonly [number, number, number])[] = [
  [-300, -34, 1],
  [330, 4, 0.8],
];

export const belfry: Painter = [
  sheet(960, 560, 480, 300, 0.02, (s) => {
    sky(
      s,
      [
        [-300, 0x4e4468],
        [-200, 0x6e5478],
        [-110, 0x9a6a7c],
        [-40, 0xcc8a74],
        [20, 0xeab47c],
        [80, 0xf4cc90],
        [260, 0xb88480],
      ],
      4,
      61,
      12,
      (x) => Math.abs(x - 40) ** 1.2 * 0.11,
    );
    halo(
      s,
      44,
      -46,
      300,
      170,
      [
        [0xfff0c4, 0.95],
        [0xffe2a8, 0.8],
        [0xfcd094, 0.6],
        [0xf4bc86, 0.44],
        [0xe8a67e, 0.3],
        [0xd8947c, 0.18],
      ],
      7,
    );
    oval(s, 44, -46, 30, 30, 0xfff8dc);
    const warm = [0x7a566e, 0x986676, 0xc07e78, 0xe09c7c, 0xf8c490];
    const high = [0x5a4a6c, 0x6e5676, 0x8a647c, 0xac7680, 0xd49684];
    cloud(s, -330, -206, 360, 52, high, 3, 1);
    cloud(s, 330, -226, 420, 60, high, 8, -1);
    cloud(s, -260, -104, 320, 40, warm, 12, 1);
    cloud(s, 344, -96, 320, 44, warm, 17, -1);
    cloud(s, -420, -40, 260, 30, warm, 24, 1);
    cloud(s, 440, -34, 240, 28, warm, 29, -1);
  }),
  // A whole city of churches, tower behind tower.
  sheet(980, 300, 490, 200, 0.05, (s) => {
    for (const [row, base, k, tone] of [
      [0, 40, 0.7, 0.82],
      [1, 62, 0.9, 0.7],
      [2, 88, 1.15, 0.58],
    ]) {
      const t = hazed(T.dusk, mix(0xd89c84, 0xa8788a, row / 3), tone);
      for (let i = 0; i < 26; i++) {
        const x = -480 + (i + dice(i, 170 + row)) * 38;
        const h = (40 + dice(i, 174 + row) ** 2 * 120) * k;
        if (dice(i, 178 + row) > 0.42)
          spire(s, x, base, (3 + dice(i, 182 + row) * 5) * k, h, t, dice(i, 186 + row) > 0.86);
        else {
          s.carve(
            [
              x - 16 * k,
              base,
              x - 16 * k,
              base - h * 0.3,
              x,
              base - h * 0.3 - 13 * k,
              x + 16 * k,
              base - h * 0.3,
              x + 16 * k,
              base,
            ],
            t,
            { rim: 1.4 },
          );
          oval(s, x, base - h * 0.3 + 1, 3.6 * k, 3.6 * k, t[1]);
          s.dots([x, base - h * 0.14], 0xffe0a0);
        }
      }
      veil(s, base - 60, base + 20, mix(0xe8b48c, 0xb88088, row / 3), 0.75, {
        steps: 6,
        seed: 190 + row,
        only: true,
      });
    }
    s.fill([-490, 80, 490, 80, 490, 100, -490, 100], 0xb88088);
  }),
  sheet(1000, 300, 500, -70, 0.05, (s) =>
    s.fill([-500, 70, 500, 70, 500, 370, -500, 370], 0xa87884),
  ),
  sheet(
    1000,
    460,
    500,
    290,
    0.1,
    (s) => {
      const t = hazed(T.limestone, AIR, 0.34);
      front(s, t);
      clock(s, t, hazed(T.gilt, AIR, 0.3));
      weather(s, CX - 290, -280, CX + 175, 150, 191, {
        much: 0.9,
        dark: 0x4a3448,
        light: 0xffe0b0,
        runs: 0.45,
      });
      nibble(s, 53, 0.12);
      // It stands against the light, so its edges burn.
      s.rim(0xffe4a8, 0.6, 1);
      veil(s, 0, 160, 0xb48086, 0.96, { steps: 8, seed: 192, only: true, rough: 10 });
    },
    {
      live(g, time) {
        // Light falls through what glass is left, and dust turns in it.
        for (let i = 0; i < 6; i++) {
          g.globalAlpha = 0.05 + 0.02 * Math.sin(time * 0.5 + i * 1.9);
          g.fillStyle = i % 2 ? '#ffe2a0' : '#ffc080';
          const x = CX - 70 + i * 26;
          g.beginPath();
          g.moveTo(x - 6, CY + 20);
          g.lineTo(x + 7, CY + 20);
          g.lineTo(x - 50 + i * 26, 170);
          g.lineTo(x - 92 + i * 26, 170);
          g.fill();
        }
        g.globalAlpha = 1;
        birds(
          g,
          Array.from({ length: 14 }, (_, i) => {
            const a = time * (0.16 + (i % 4) * 0.012) + i * 0.33;
            return [
              CX + 40 + Math.cos(a) * (110 + (i % 5) * 16),
              CY - 60 + Math.sin(a) * (34 + (i % 3) * 9) + (i % 4) * 6,
              1.5 + (i % 3) * 0.5,
              i,
            ] as const;
          }),
          time,
          '#4c3450',
        );
      },
    },
  ),
  sheet(1024, 140, 0, -60, 0.14, (s) => fog(s, 0xc08c8a, 7), { drift: 2 }),
  // Roofs close by.
  sheet(
    1120,
    420,
    560,
    190,
    0.2,
    (s) => {
      const t = hazed(T.dusk, 0x7e5a70, 0.42);
      const slate = hazed(T.azure, 0x7e5a70, 0.44);
      roof(s, -560, -250, 150, 74, slate, 200);
      roof(s, 268, 560, 160, 66, slate, 204);
      s.carve('-250,230 -250,96 -188,60 -126,96 -126,230', t, { rim: 3, lift: -0.4 });
      oval(s, -188, 104, 15, 15, t[1]);
      for (let i = 0; i < 8; i++)
        s.line([-188, 104, -188 + Math.cos(i * 0.785) * 15, 104 + Math.sin(i * 0.785) * 15], t[3]);
      s.carve('140,230 140,112 206,72 272,112 272,230', t, { rim: 3, lift: -0.4 });
      lancet(s, 206, 160, 22, 50, t[1]);
      // Open bell towers.
      for (const [x, y, k] of BELLS)
        s.at(
          x,
          y,
          0,
          () => {
            s.carve('-40,260 -40,-40 40,-40 40,260', t, { rim: 3, lift: -0.3 });
            s.gouge('-24,52 -24,-6 ~-22,-30 0,-34 ~22,-30 24,-6 24,52');
            s.carve('-46,-38 46,-38 44,-48 -44,-48', t, { rim: 2, lift: 0.4 });
            s.carve('-46,52 46,52 44,62 -44,62', t, { rim: 2, lift: 0.4 });
            s.carve('-40,-47 0,-128 40,-47', slate, { as: 'ridge' });
            for (const f of [-1, 1]) spire(s, f * 40, -44, 5, 40, t);
            s.line('0,-127 0,-146', t[4]);
            s.line('-5,-138 5,-138', t[4]);
            lancet(s, -14, 120, 14, 40, t[1]);
            lancet(s, 14, 120, 14, 40, t[1]);
          },
          k,
        );
      weather(s, -560, -150, 560, 230, 201, { much: 0.7, dark: 0x3a2840, light: 0xffd8b0 });
      nibble(s, 57, 0.14);
      s.rim(0xffc890, 0.4, 1);
      veil(s, 60, 230, 0x805a72, 0.94, { steps: 8, seed: 202, only: true });
    },
    {
      live(g, time) {
        BELLS.forEach(([x, y, k], i) => {
          const a = Math.sin(time * 1.15 + i * 2) * 0.24;
          g.save();
          g.translate(x, y - 26 * k);
          for (let r = 0; r < 26 * k; r++) {
            const w =
              (r < 5 * k ? 4 + r * 1.4 : 11 + ((r - 5 * k) / k) * 0.26 + (r > 22 * k ? 2.6 : 0)) *
              k;
            const ox = R(a * (r + 6));
            g.fillStyle = '#4e3a34';
            g.fillRect(ox - R(w), R(r + 5), R(w * 2), 1);
            g.fillStyle = '#8c6440';
            g.fillRect(ox + R(w * 0.1), R(r + 5), R(w * 0.7), 1);
            g.fillStyle = '#e0ac68';
            g.fillRect(ox + R(w * 0.5), R(r + 5), R(w * 0.22), 1);
          }
          g.fillStyle = '#3a2a2c';
          g.fillRect(R(a * 40 * k) - 2, R(31 * k), 4, 4);
          g.restore();
        });
      },
    },
  ),
  // The edge of our own roof: gargoyles, a broken rail, cloths hung out for a feast long over.
  sheet(
    1240,
    460,
    620,
    210,
    0.34,
    (s) => {
      const t = hazed(T.dusk, 0x4a3650, 0.4);
      const beast = (x: number, y: number, k: number): void =>
        s.at(
          x,
          y,
          0,
          () => {
            s.carve(
              '-60,60 -56,6 ~-40,-20 -14,-18 ~4,-16 16,-4 ~30,-10 38,-2 44,-8 46,2 60,8 56,14 ~40,18 28,14 ~10,30 -10,26 -20,60',
              t,
              { as: 'round', rim: 9 },
            );
            s.carve('-40,-14 -58,-52 -44,-40 -34,-54 -26,-38 -14,-44 -16,-16', t, {
              as: 'ridge',
              lift: -0.3,
            });
            s.fill('38,2 43,0 43,4 39,5', t[0]);
            s.score('56,12 ~44,14 34,10', t[0]);
            limb(s, -4, 20, 10, 36, 6, 4, t, 2);
            s.carve('6,32 20,34 22,40 6,40', t, { rim: 1.6 });
          },
          k,
        );
      beast(-398, 40, 1.1);
      beast(430, 66, -1);
      s.carve('-620,230 -620,96 -420,96 -416,110 -424,230', t, { rim: 4, lift: -0.6 });
      s.carve('620,230 620,108 446,108 440,122 450,230', t, { rim: 4, lift: -0.6 });
      spire(s, -522, 100, 17, 220, t);
      spire(s, 548, 112, 19, 200, t, true);
      for (let i = 0; i < 7; i++)
        if (i !== 3)
          s.carve([-606 + i * 14, 97, -604 + i * 14, 70, -598 + i * 14, 70, -596 + i * 14, 97], t, {
            rim: 1.6,
          });
      nibble(s, 59, 0.16);
      s.rim(0xffb880, 0.34, 1);
      veil(s, 110, 230, 0x5c4058, 0.92, { steps: 6, seed: 203, only: true });
    },
    {
      live(g, time) {
        // A line of pennants between the two roofs' ends.
        for (const [x0, y0, x1, y1] of [
          [-522, -110, -700, -60],
          [-522, -110, -330, 20],
          [540, -20, 360, 40],
        ])
          for (let i = 0; i < 11; i++) {
            const u = (i + 0.5) / 11;
            const x = x0 + (x1 - x0) * u;
            const y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 26;
            g.fillStyle = '#4a3650';
            g.fillRect(R(x - 9), R(y), 18, 0.5);
            if (dice(i, Math.round(x0)) > 0.8) continue;
            g.fillStyle = ['#8a4450', '#54608a', '#b08850'][i % 3];
            for (let r = 0; r < 22; r++) {
              const w = 8 * (1 - r / 22);
              const sway = Math.sin(time * 2.2 + i * 0.8 - r * 0.16) * r * 0.24 + r * 0.14;
              g.fillRect(R(x - w / 2 + sway), R(y + r * 0.5), R(w), 0.5);
            }
          }
      },
    },
  ),
  sheet(1024, 190, 0, -116, 0.44, (s) => fog(s, 0x8a6478, 17), { drift: 5 }),
];
