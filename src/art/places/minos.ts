import type { Slab, Tones } from '../carve';
import { dice, fog, halo, hazed, limb, nibble, oval, sky, veil, weather } from '../paint';
import { spot } from '../light';
import { sheet, type Painter } from '../sheet';
import { mix } from '../pixels';
import { T } from '../tones';

/**
 * Scales of Minos. The pit goes down in circles, a gallery of cells on each, and the judge fills the
 * middle of it. He coils his tail once for every circle a soul must fall. He has not looked up from
 * his ledger in a thousand years.
 */

const AIR = 0x4c2826;
const R = (v: number): number => Math.round(v * 2) / 2;

/** One ring of the pit, seen from inside: a wall that curves away behind, with cells in it. */
interface Ring {
  /** Middle of its floor, half its width, how round it looks, and how high its wall is. */
  y: number;
  r: number;
  flat: number;
  high: number;
  cells: number;
}
const RINGS: readonly Ring[] = [
  { y: -168, r: 640, flat: 0.12, high: 58, cells: 38 },
  { y: -106, r: 560, flat: 0.11, high: 58, cells: 34 },
  { y: -48, r: 480, flat: 0.1, high: 54, cells: 30 },
  { y: 6, r: 402, flat: 0.09, high: 50, cells: 26 },
  { y: 56, r: 326, flat: 0.08, high: 46, cells: 22 },
];
/** Fires that burn in some cells. */
const FIRES: [x: number, y: number, size: number][] = [];

/** A point on the back wall of a ring: `a` runs from -1, far left, to 1. */
const wall = (q: Ring, a: number, up: number): [number, number] => {
  const t = (a * Math.PI) / 2;
  return [
    Math.sin(t) * q.r,
    q.y + Math.cos(t) * -q.r * q.flat + q.r * q.flat * 0.5 - up * (0.84 + 0.16 * Math.abs(a)),
  ];
};

function pit(s: Slab): void {
  FIRES.length = 0;
  RINGS.forEach((q, n) => {
    const t = hazed(T.rust, mix(AIR, 0x94442a, n * 0.1), 0.62 - n * 0.075);
    const step = 2 / q.cells;
    for (let i = 0; i < q.cells; i++) {
      const [a0, a1] = [-1 + i * step, -1 + (i + 1) * step];
      if (Math.abs((a0 + a1) / 2) > 0.84) continue;
      // The wall is brighter where it faces the furnace.
      const lift = -0.7 + (1 - Math.abs((a0 + a1) / 2)) * 0.7;
      s.carve(
        [...wall(q, a0, 0), ...wall(q, a0, q.high), ...wall(q, a1, q.high), ...wall(q, a1, 0)],
        t,
        { rim: 0.8, lift, cast: false },
      );
      const seed = n * 50 + i;
      const [b0, b1] = [a0 + step * 0.24, a1 - step * 0.24];
      const m = (b0 + b1) / 2;
      const tall = q.high * (0.62 + dice(seed, 1) * 0.06);
      const mouth = [
        ...wall(q, b0, 1),
        ...wall(q, b0, tall * 0.7),
        ...wall(q, m, tall),
        ...wall(q, b1, tall * 0.7),
        ...wall(q, b1, 1),
      ];
      s.fill(mouth, t[0]);
      const [mx, my] = wall(q, m, 1);
      const w = Math.abs(wall(q, b1, 0)[0] - wall(q, b0, 0)[0]);
      if (dice(seed, 2) > 0.66) {
        s.fill(
          [
            mx - w * 0.4,
            my,
            mx - w * 0.3,
            my - tall * 0.3,
            mx,
            my - tall * 0.55,
            mx + w * 0.3,
            my - tall * 0.3,
            mx + w * 0.4,
            my,
          ],
          0x9a3a1c,
        );
        FIRES.push([mx, my - 2, w]);
      }
      // Bars, some of them bent apart.
      if (dice(seed, 3) > 0.34)
        for (const f of [-0.25, 0, 0.25]) {
          const x = mx + f * w * (dice(seed, 4) > 0.8 ? 2 : 1);
          s.line([x, my, x + (dice(seed, 5) > 0.8 ? 2 : 0), my - tall * 0.8], t[2]);
        }
      if (dice(seed, 6) > 0.72) {
        // Someone's arms.
        for (const f of [-1, 1])
          limb(
            s,
            mx + f * 2,
            my - tall * 0.3,
            mx + f * 4 + dice(seed, 7) * 4,
            my - tall * 0.06,
            0.8,
            0.6,
            t,
            0.5,
          );
      }
      // A pilaster between two cells.
      const [px, py] = wall(q, a1, 0);
      s.carve([px - 2, py, px - 1.6, py - q.high, px + 1.6, py - q.high, px + 2, py], t, {
        rim: 0.8,
        lift: lift + 0.4,
        cast: false,
      });
    }
    // The walk along the ring: its edge has crumbled.
    for (let i = 0; i < 60; i++) {
      const [a0, a1] = [-0.86 + (i / 60) * 1.72, -0.86 + ((i + 1) / 60) * 1.72];
      const drop = 5 + dice(i, n + 9) * 5;
      s.carve(
        [
          ...wall(q, a0, 3),
          ...wall(q, a1, 3),
          wall(q, a1, 0)[0],
          wall(q, a1, 0)[1] + drop,
          wall(q, a0, 0)[0],
          wall(q, a0, 0)[1] + drop,
        ],
        t,
        { rim: 1, lift: 0.4, cast: false },
      );
    }
    veil(s, q.y - q.high, q.y + 26, mix(AIR, 0x8c402a, n * 0.09), 0.3, {
      steps: 3,
      seed: 140 + n,
      only: true,
    });
  });
}

/** The judge, from the waist up. The edge of his desk is at (0, 0). */
function judge(s: Slab, t: Tones, gold: Tones): void {
  const fold = (dark: string, lit = ''): void => {
    s.fill(dark, t[1]);
    if (lit) s.score(lit, t[4]);
  };
  // Horns first: they rise behind his head like the ribs of a ship.
  for (const f of [-1, 1])
    s.at(
      0,
      0,
      0,
      () => {
        s.carve(
          '16,-150 ~44,-152 62,-176 ~80,-204 66,-246 ~102,-214 94,-172 ~82,-136 24,-128',
          hazed(T.horn, AIR, 0.2),
          { as: 'ridge' },
        );
        for (const q of [
          '34,-150 36,-130',
          '50,-158 60,-138',
          '62,-172 80,-156',
          '70,-190 93,-180',
          '74,-208 94,-204',
        ])
          s.score(q, t[0]);
      },
      f,
      1,
    );
  // Shoulders under a robe of office.
  s.carve(
    '-128,20 ~-134,-60 -104,-96 ~-70,-126 -20,-126 20,-126 ~70,-126 104,-96 ~134,-60 128,20',
    t,
    { as: 'round', rim: 24 },
  );
  fold('-92,20 ~-98,-40 -74,-92 ~-84,-40 -78,20', '-77,20 ~-83,-40 -73,-92');
  fold('-50,20 ~-54,-40 -40,-100 ~-44,-40 -36,20', '-35,20 ~-43,-40 -39,-100');
  fold('36,20 ~42,-40 40,-100 ~54,-40 50,20', '51,20 ~55,-40 41,-100');
  fold('78,20 ~84,-40 74,-92 ~98,-40 92,20', '93,20 ~99,-40 75,-92');
  // A stole, sewn with the seals of cases closed.
  for (const f of [-1, 1]) {
    s.carve([f * 10, -118, f * 26, -122, f * 30, 20, f * 12, 20], gold, { rim: 2.4, lift: -0.8 });
    for (let y = -102; y < 10; y += 18) {
      s.carve([f * 15, y, f * 26, y - 1, f * 27, y + 9, f * 16, y + 10], gold, {
        as: 'ridge',
        lift: 0.2,
      });
    }
  }
  // Fur, or what is left of it.
  for (let i = -8; i <= 8; i++) {
    const x = i * 12;
    const y = -112 + (i / 8) ** 2 * 26;
    s.carve(
      [
        x - 9,
        y - 9,
        x + 8,
        y - 10,
        x + 6 + dice(i, 11) * 4,
        y + 6,
        x,
        y + 13 + dice(i, 12) * 6,
        x - 7,
        y + 6,
      ],
      hazed(T.ash, AIR, 0.24),
      { as: 'ridge' },
    );
  }
  // Head bent over the ledger: brow, a bull's muzzle, a beard in rings.
  s.carve(
    '-30,-122 ~-42,-150 -26,-170 ~0,-182 26,-170 ~42,-150 30,-122 ~24,-104 0,-100 ~-24,-104 -30,-122',
    t,
    { as: 'round', rim: 13 },
  );
  s.carve(
    '-32,-146 ~-14,-160 -4,-146 4,-146 ~14,-160 32,-146 ~18,-142 5,-138 -5,-138 ~-18,-142 -32,-146',
    t,
    { rim: 3, lift: 0.6 },
  );
  for (const f of [-1, 1]) {
    s.fill([f * 7, -137, f * 14, -142, f * 24, -138, f * 18, -131, f * 9, -132], t[0]);
    s.carve([f * 30, -140, f * 52, -146, f * 58, -138, f * 44, -130, f * 31, -132], t, {
      as: 'ridge',
      lift: -0.4,
    });
  }
  s.carve('-10,-140 10,-140 15,-116 ~12,-106 0,-104 ~-12,-106 -15,-116', t, {
    as: 'round',
    rim: 6,
    lift: 0.4,
  });
  for (const f of [-1, 1]) s.fill([f * 4, -115, f * 10, -118, f * 10, -112, f * 5, -110], t[0]);
  for (let r = 0; r < 4; r++)
    for (let i = -2; i <= 2; i++) {
      const w = 7.4 - r * 1.1;
      s.carve(
        [
          i * w - w * 0.5,
          -104 + r * 13,
          i * w + w * 0.5,
          -104 + r * 13,
          i * w + w * 0.45,
          -92 + r * 13,
          i * w,
          -89 + r * 13,
          i * w - w * 0.45,
          -92 + r * 13,
        ],
        t,
        { as: 'round', rim: 2.4, lift: (i + r) % 2 ? -0.4 : 0 },
      );
    }
  s.carve('-16,-60 16,-60 14,-55 -14,-55', gold, { rim: 1.2 });
  // His crown is a gate of iron, shut.
  s.carve('-30,-166 ~0,-184 30,-166 32,-176 ~0,-194 -32,-176', gold, { rim: 2, lift: -0.4 });
  for (let i = -3; i <= 3; i++)
    s.carve(
      [
        i * 8.6 - 2,
        -180 - (3 - Math.abs(i)) * 2,
        i * 8.6,
        -204 - (3 - Math.abs(i)) * 5,
        i * 8.6 + 2,
        -180 - (3 - Math.abs(i)) * 2,
      ],
      gold,
      { as: 'ridge', lift: -0.4 },
    );
  // Arms along the desk; one hand holds a quill, the other the page.
  for (const f of [-1, 1]) {
    s.carve(
      [
        f * 104,
        -92,
        f * 132,
        -70,
        f * 146,
        -30,
        f * 138,
        6,
        f * 108,
        14,
        f * 100,
        -20,
        f * 92,
        -60,
      ],
      t,
      { as: 'round', rim: 16 },
    );
    s.carve(
      [f * 140, -4, f * 132, 16, f * 90, 14, f * 52, 8, f * 48, -4, f * 60, -14, f * 104, -18],
      t,
      { as: 'round', rim: 9, lift: 0.1 },
    );
    s.carve([f * 62, -16, f * 74, -18, f * 76, 12, f * 64, 12], gold, { rim: 2, lift: -0.4 });
    s.carve([f * 62, -14, f * 44, -16, f * 32, -6, f * 34, 4, f * 46, 10, f * 62, 8], t, {
      as: 'round',
      rim: 6,
      lift: 0.3,
    });
    for (const y of [-8, -2, 4]) s.score([f * 34, y, f * 48, y - 2], t[0]);
  }
  s.carve('34,-8 40,-60 47,-80 48,-58 42,-6', hazed(T.bone, AIR, 0.24), { as: 'ridge' });
}

/** His tail, as thick as a tower, wound around the seat of judgment. */
function tail(s: Slab, t: Tones): void {
  const coil = (y: number, r: number, w: number, from: number, to: number): void => {
    const n = 26;
    for (let i = 0; i < n; i++) {
      const at = (u: number): [number, number] => {
        const a = from + (to - from) * u;
        return [Math.cos(a) * r, y + Math.sin(a) * r * 0.16];
      };
      const [p, q] = [at(i / n), at((i + 1.1) / n)];
      const f = Math.sign(q[0] - p[0]);
      s.carve([p[0], p[1] - w, q[0], q[1] - w, q[0], q[1] + w, p[0], p[1] + w], t, {
        rim: w * 0.55,
        as: 'round',
        cast: false,
      });
      s.carve([p[0], p[1] - w * 0.86, q[0] - f, q[1] - w * 1.4, q[0], q[1] - w * 0.7], t, {
        as: 'ridge',
        lift: 0.4,
        cast: false,
      });
      s.score([p[0], p[1] - w * 0.8, p[0] + f * 3, p[1], p[0], p[1] + w * 0.8], t[1]);
    }
  };
  coil(116, 188, 17, 0.1, Math.PI - 0.1);
  coil(82, 176, 15, 0.1, Math.PI - 0.1);
  coil(50, 162, 13, 0.1, Math.PI - 0.1);
}

export const minos: Painter = [
  // There is no sky here. Far up, a coin of daylight that nobody will see from closer.
  sheet(960, 560, 480, 300, 0.02, (s) => {
    sky(
      s,
      [
        [-300, 0x1a0d11],
        [-200, 0x2c1416],
        [-90, 0x4a201c],
        [20, 0x5e2a20],
        [120, 0x7c3822],
        [260, 0x4a1e18],
      ],
      4,
      51,
      12,
      (x) => Math.abs(x) * 0.1,
    );
    halo(
      s,
      0,
      60,
      420,
      210,
      [
        [0xb0582c, 0.45],
        [0x984a28, 0.38],
        [0x844026, 0.3],
        [0x8a3e26, 0.24],
        [0x743424, 0.14],
      ],
      6,
    );
  }),
  sheet(
    1320,
    480,
    660,
    270,
    0.06,
    (s) => {
      pit(s);
      weather(s, -600, -240, 600, 130, 141, {
        much: 0.5,
        dark: 0x1a0a0c,
        light: 0xd89868,
        runs: 0.5,
      });
      nibble(s, 41, 0.16);
      veil(s, 20, 190, 0x84402a, 0.9, { steps: 7, seed: 142, only: true });
    },
    {
      live(g, time) {
        FIRES.forEach(([x, y, w], i) => {
          const f = Math.sin(time * 7 + i * 2.7) + Math.sin(time * 4.3 + i);
          spot(g, x, y - w * 0.4, Math.round(w), 0xff7a30, 0.4 + 0.07 * f);
          g.fillStyle = '#ff8a38';
          g.fillRect(R(x - w * 0.18), R(y - w * 0.3), R(w * 0.36), R(w * 0.3));
          g.fillStyle = '#ffd888';
          g.fillRect(R(x - 0.5), R(y - w * 0.36 - f * 0.6), 1, R(w * 0.3));
        });
        g.globalAlpha = 1;
        // Now and then a soul is sent down.
        for (let i = 0; i < 5; i++) {
          const span = 9 + i * 2.6;
          const q = ((time + i * 4.1) % span) / 3.4;
          if (q > 1) continue;
          const x = (i % 2 ? 1 : -1) * (190 + i * 27);
          const y = -250 + q * q * 470;
          g.fillStyle = '#2a1012';
          for (let k = 0; k < 7; k++)
            g.fillRect(R(x + Math.sin(q * 16 + k * 0.6) * 1.6), R(y + k), 1.5 - (k % 3) * 0.5, 1);
          g.fillRect(R(x - 3 + Math.sin(q * 20) * 2), R(y + 2), 6, 0.5);
        }
      },
    },
  ),
  sheet(1000, 300, 500, -70, 0.07, (s) => {
    veil(s, 80, 250, 0x9c4826, 0.95, { steps: 8, seed: 143, rough: 12 });
    veil(s, 190, 360, 0xe08838, 0.5, { steps: 5, seed: 144, rough: 12 });
  }),
  sheet(
    800,
    460,
    400,
    270,
    0.11,
    (s) => {
      const t = hazed(T.char, AIR, 0.24);
      s.at(0, 26, 0, () => {
        judge(s, t, hazed(T.brass, AIR, 0.28));
        // The desk: a sarcophagus, and the ledger on it, as wide as a square.
        s.carve('-176,10 176,10 184,24 -184,24', hazed(T.basalt, AIR, 0.2), {
          rim: 2.6,
          lift: 0.4,
        });
        s.carve('-170,24 170,24 160,120 -160,120', hazed(T.basalt, AIR, 0.26), { rim: 4 });
        for (let i = -4; i <= 4; i++) {
          s.carve(
            [i * 34 - 12, 116, i * 34 - 12, 44, i * 34, 32, i * 34 + 12, 44, i * 34 + 12, 116],
            hazed(T.basalt, AIR, 0.26),
            { rim: 2, lift: -0.8 },
          );
          limb(s, i * 34, 58, i * 34, 100, 5, 3.6, t);
          oval(s, i * 34, 52, 4, 5, t[3]);
        }
        s.carve('-62,10 -56,-4 ~-28,-10 0,-2 ~28,-10 56,-4 62,10', hazed(T.linen, AIR, 0.3), {
          rim: 2,
        });
        s.score('0,-2 0,10', t[1]);
        for (let i = 0; i < 5; i++)
          for (const f of [-1, 1])
            s.score([f * 8, -2 + i * 2.2, f * (46 + dice(i, f + 20) * 6), -5 + i * 2.6], t[2]);
        // Candles have run down over the edge.
        for (const [x, h] of [
          [-154, 15],
          [-145, 24],
          [-136, 11],
          [140, 20],
          [150, 12],
          [159, 27],
        ]) {
          s.carve(
            [x - 3, 10, x - 2.6, 10 - h, x + 2.6, 10 - h, x + 3, 10],
            hazed(T.linen, AIR, 0.24),
            { rim: 1.2 },
          );
          s.carve(
            [x - 3, 10, x + 3, 10, x + 2, 24 + dice(x, 21) * 12, x - 1, 20],
            hazed(T.linen, AIR, 0.3),
            { rim: 1, lift: -0.4 },
          );
        }
      });
      tail(s, hazed(T.char, AIR, 0.16));
      weather(s, -190, -230, 190, 150, 145, {
        much: 0.9,
        dark: 0x140608,
        light: 0xe0a070,
        runs: 0.4,
      });
      nibble(s, 43, 0.12);
      veil(s, 30, 190, 0x84402a, 0.94, { steps: 9, seed: 146, only: true, rough: 10 });
    },
    {
      live(g, time) {
        for (const [x, h] of [
          [-154, 15],
          [-145, 24],
          [-136, 11],
          [140, 20],
          [150, 12],
          [159, 27],
        ]) {
          const f = Math.sin(time * 8 + x) + Math.sin(time * 5 + x * 2);
          const y = 36 - h;
          spot(g, x, y - 3, 13, 0xffa048, 0.36 + 0.07 * f);
          g.fillStyle = '#ffa048';
          g.fillRect(x - 1, y - 3, 2, 3);
          g.fillStyle = '#fff0b8';
          g.fillRect(x - 0.5, y - 4 - (f > 0.7 ? 1 : 0), 1, 3);
        }
        // His eyes move along the line he is reading.
        const read = (time * 0.12) % 1;
        const dim = read > 0.94 ? 0 : 1;
        g.fillStyle = '#ff9a40';
        if (dim)
          for (const f of [-15, 13]) {
            const x = R(f - 2 + read * 5);
            g.fillRect(x, -109.5, 2.5, 1);
            g.fillStyle = '#ffe0a0';
            g.fillRect(x + 0.5, -109.5, 1, 0.5);
            g.fillStyle = '#ff9a40';
          }
      },
    },
  ),
  sheet(1024, 150, 0, -50, 0.18, (s) => fog(s, 0x70362a, 7), { drift: 2 }),
  // Chains come down from out of sight, with cages, hooks, and a bell.
  sheet(1240, 560, 620, 330, 0.32, (s) => {
    const t = hazed(T.iron, 0x2c1213, 0.36);
    const chain = (x: number, y1: number, k: number): void => {
      for (let y = -330, i = 0; y < y1; y += 5.4 * k, i++) {
        if (i % 2)
          s.fill(
            [x - 0.8 * k, y, x + 0.8 * k, y, x + 0.8 * k, y + 6 * k, x - 0.8 * k, y + 6 * k],
            t[2],
          );
        else {
          s.carve(
            [
              x - 2.6 * k,
              y + k,
              x,
              y - 0.6 * k,
              x + 2.6 * k,
              y + k,
              x + 2.6 * k,
              y + 5.4 * k,
              x,
              y + 7 * k,
              x - 2.6 * k,
              y + 5.4 * k,
            ],
            t,
            { rim: 1, cast: false },
          );
          s.gouge([
            x - 1.1 * k,
            y + 1.6 * k,
            x + 1.1 * k,
            y + 1.6 * k,
            x + 1.1 * k,
            y + 4.8 * k,
            x - 1.1 * k,
            y + 4.8 * k,
          ]);
        }
      }
    };
    const cage = (x: number, y: number, k: number): void => {
      chain(x, y, k);
      s.at(
        x,
        y,
        0,
        () => {
          s.carve('-12,10 0,0 12,10 13,14 -13,14', t, { rim: 1.6 });
          limb(s, -2, 46, 3, 26, 4.6, 5, t, 2);
          oval(s, 6, 20, 4, 4.6, t[3]);
          limb(s, 1, 28, 12, 40, 1.6, 1.2, t);
          for (const u of [-11, -5.5, 0, 5.5, 11])
            s.carve([u - 0.8, 13, u + 0.8, 13, u + 0.8, 54, u - 0.8, 54], t, { rim: 0.6 });
          s.carve('-14,32 14,32 14,35 -14,35', t, { rim: 1 });
          s.carve('-14,53 14,53 11,60 -11,60', t, { rim: 1.6 });
        },
        k,
      );
    };
    cage(-344, -96, 1.1);
    cage(-458, -10, 1.6);
    cage(392, -40, 1.3);
    chain(-392, 60, 1.2);
    s.carve(
      '-394,64 -390,64 -388,76 ~-380,92 -394,94 ~-406,90 -404,78 -400,80 ~-400,88 -394,88 ~-388,86 -392,76',
      t,
      { rim: 1.2 },
    );
    chain(330, -130, 0.9);
    chain(486, 40, 1.7);
    s.carve('466,84 ~468,52 486,46 ~504,52 506,84 512,92 460,92', t, { as: 'round', rim: 8 });
    chain(-560, 140, 2);
    chain(566, 160, 2);
    // Teeth of rock at the bottom of the view.
    for (const [x, w, top] of [
      [-540, 60, 60],
      [-440, 44, 112],
      [-352, 26, 150],
      [368, 28, 140],
      [452, 46, 104],
      [548, 60, 50],
    ])
      s.carve(
        [x - w, 230, x - w * 0.6, top + 50, x - w * 0.1, top, x + w * 0.24, top + 34, x + w, 230],
        hazed(T.basalt, 0x2c1213, 0.3),
        { as: 'ridge', lift: -0.4 },
      );
    nibble(s, 47, 0.14);
    veil(s, 90, 230, 0x3a1614, 0.9, { steps: 6, seed: 147, only: true });
  }),
  sheet(1024, 190, 0, -120, 0.42, (s) => fog(s, 0x4c1e1a, 17), { drift: 5 }),
];
