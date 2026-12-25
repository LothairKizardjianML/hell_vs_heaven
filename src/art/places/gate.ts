import type { Slab, Tones } from '../carve';
import {
  birds,
  cloud,
  courses,
  dice,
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
import { sheet, type Painter } from '../place';
import { mix } from '../pixels';
import { T } from '../tones';

/**
 * Purgatory Gate. One door stands alone in the fog, tall as a mountain and ajar. One leaf is iron,
 * the other pale stone. The dead climb toward the light in the gap, each with a lantern.
 */

const AIR = 0x8d7f86;
const EMBER = 0xa06a58;
const CREAM = 0xc8b492;

/** Half the width of the opening, where its arch begins, and its crown. */
const HALF = 118;
const SPRING = -128;
const CROWN = -222;
/** Half the width of the gap. */
const GAP = 13;

/** Outline of one leaf from the gap outward. `side` is -1 for the left. */
function leafTop(x: number): number {
  const u = Math.min(1, x / HALF);
  return SPRING - (SPRING - CROWN) * (1 - u ** 1.9);
}

/** A robed figure in relief, standing on (x, y). */
function saint(s: Slab, x: number, y: number, h: number, t: Tones, seed: number): void {
  const w = h * 0.2;
  const lean = (dice(seed) - 0.5) * w * 0.5;
  s.carve(
    [
      x - w,
      y,
      x - w * 0.8,
      y - h * 0.5,
      x - w * 0.95,
      y - h * 0.68,
      x - w * 0.4 + lean,
      y - h * 0.82,
      x + w * 0.5 + lean,
      y - h * 0.82,
      x + w * 0.95,
      y - h * 0.66,
      x + w * 0.7,
      y - h * 0.4,
      x + w,
      y,
    ],
    t,
    { rim: 1 },
  );
  if (dice(seed, 2) > 0.24) oval(s, x + lean * 1.4, y - h * 0.9, w * 0.42, h * 0.085, t[3]);
  s.score([x - w * 0.2, y - h * 0.62, x - w * 0.35, y], t[1]);
  s.score([x + w * 0.35, y - h * 0.5, x + w * 0.3, y], t[1]);
}

/** A small bare body: hip at (x, y), turned by `deg`, arms and legs thrown about. */
function soul(s: Slab, x: number, y: number, h: number, deg: number, t: Tones, seed: number): void {
  s.at(x, y, deg, () => {
    const q = (i: number): number => dice(seed, i) - 0.5;
    limb(s, 0, 0, h * (0.12 + q(1) * 0.3), h * 0.46, h * 0.07, h * 0.03, t);
    limb(s, 0, 0, h * (-0.14 + q(2) * 0.3), h * 0.44, h * 0.07, h * 0.03, t);
    limb(
      s,
      0,
      -h * 0.32,
      h * (0.3 + q(3) * 0.2),
      -h * (0.42 + q(4) * 0.5),
      h * 0.045,
      h * 0.025,
      t,
    );
    limb(
      s,
      0,
      -h * 0.32,
      -h * (0.3 + q(5) * 0.2),
      -h * (0.4 + q(6) * 0.5),
      h * 0.045,
      h * 0.025,
      t,
    );
    limb(s, 0, h * 0.02, 0, -h * 0.36, h * 0.07, h * 0.1, t);
    oval(s, h * 0.02, -h * 0.47, h * 0.065, h * 0.085, t[4]);
  });
}

/** What the panels tell. Each stands on (0, 0), about 40 wide and as high as `h`. */
type Relief = (s: Slab, h: number, t: Tones) => void;

const wings = (s: Slab, h: number, up: number, t: Tones): void => {
  for (const f of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const a = (up + i * 22) * (Math.PI / 180);
      const l = h * (0.52 - i * 0.07);
      limb(
        s,
        f * 2,
        -h * 0.68,
        f * (2 + Math.cos(a) * l),
        -h * 0.68 - Math.sin(a) * l + i * 3,
        2,
        0.8,
        t,
      );
    }
};

const FALL: Relief = (s, h, t) => {
  for (const [x, y, r, k] of [
    [-10, 0.84, 160, 1],
    [6, 0.66, 70, 2],
    [-6, 0.42, 215, 3],
    [12, 0.3, 120, 4],
    [-13, 0.16, 20, 5],
  ])
    soul(s, x, -h * y, h * 0.36, r, t, k);
};
const HANDS: Relief = (s, h, t) => {
  for (let i = 0; i < 9; i++) {
    const x = -17 + i * 4.2;
    const top = -h * (0.34 + dice(i, 8) * 0.42);
    const lean = (dice(i, 9) - 0.5) * 7;
    limb(s, x, 0, x + lean, top, 1.8, 1.1, t);
    for (const f of [-1.6, -0.5, 0.6, 1.8])
      s.line([x + lean, top, x + lean + f * 1.4, top - 4 + Math.abs(f)], t[4]);
  }
};
const MAW: Relief = (s, h, t) => {
  s.carve(
    [-19, 0, -19, -h * 0.5, ...[-14, -h * 0.86, 0, -h * 0.95, 14, -h * 0.86], 19, -h * 0.5, 19, 0],
    t,
    { rim: 3 },
  );
  s.fill([-13, 0, -12, -h * 0.4, 0, -h * 0.52, 12, -h * 0.4, 13, 0], t[0]);
  for (let i = 0; i < 5; i++) {
    const x = -10 + i * 5;
    s.carve(
      [x - 2, -h * 0.44 - (i % 4 ? 2 : 0), x + 2, -h * 0.44 - (i % 4 ? 2 : 0), x, -h * 0.26],
      t,
      { as: 'ridge', lift: 1 },
    );
  }
  for (const f of [-1, 1]) {
    oval(s, f * 7, -h * 0.68, 2.6, 1.8, t[0]);
    s.dots([f * 7, -h * 0.68], 0xd07840);
  }
  soul(s, 0, -h * 0.14, h * 0.24, 0, t, 5);
};
const JUDGE: Relief = (s, h, t) => {
  s.carve([-15, 0, -14, -h * 0.4, -9, -h * 0.62, 9, -h * 0.62, 14, -h * 0.4, 15, 0], t, { rim: 2 });
  s.carve([-9, 0, -8, -h * 0.3, 8, -h * 0.3, 9, 0], t, { rim: 1.5 });
  for (const f of [-1, 1]) {
    limb(s, f * 4, -h * 0.8, f * 12, -h * 0.98, 1.8, 0.4, t);
    limb(s, f * 10, -h * 0.5, f * 13, -h * 0.22, 2, 1.4, t);
  }
  oval(s, 0, -h * 0.74, 4.4, 5, t[3]);
  s.dots([-1.6, -h * 0.75, 1.4, -h * 0.75], t[0]);
  for (const x of [-6, -2, 2, 6]) s.score([x, -h * 0.28, x * 1.2, 0], t[1]);
};
const HUNG: Relief = (s, h, t) => {
  for (const [x, k] of [
    [-11, 0.9],
    [1, 1],
    [13, 0.82],
  ]) {
    s.line([x - 3, -h, x - 2.4, -h * 0.72 * k], t[4]);
    s.line([x + 3, -h, x + 2.4, -h * 0.72 * k], t[4]);
    limb(s, x - 2.4, -h * 0.74 * k, x, -h * 0.52 * k, 0.9, 1.2, t);
    limb(s, x + 2.4, -h * 0.74 * k, x, -h * 0.52 * k, 0.9, 1.2, t);
    limb(s, x, -h * 0.54 * k, x + 0.6, -h * 0.28 * k, 2.4, 1.6, t);
    limb(s, x - 0.6, -h * 0.28 * k, x - 1.2, -h * 0.02 * k, 1.3, 0.7, t);
    limb(s, x + 1, -h * 0.28 * k, x + 2, -h * 0.04 * k, 1.3, 0.7, t);
    oval(s, x + 1, -h * 0.6 * k, 1.6, 2, t[4]);
  }
};
const HERALD: Relief = (s, h, t) => {
  wings(s, h, 18, t);
  saint(s, 0, 0, h * 0.94, t, 12);
  limb(s, 1, -h * 0.76, 15, -h * 0.98, 0.7, 1, t);
  s.carve([14, -h * 0.94, 19, -h * 1.06, 20, -h * 0.94], t, { as: 'ridge' });
};
const GUIDE: Relief = (s, h, t) => {
  saint(s, -6, 0, h * 0.94, t, 14);
  saint(s, 9, 0, h * 0.5, t, 15);
  limb(s, -3, -h * 0.62, 7, -h * 0.36, 1.3, 0.9, t);
  s.line([-15, 0, -13, -h], t[4]);
  s.line([-15.5, 0, -13.5, -h], t[2]);
};
const CHOIR: Relief = (s, h, t) => {
  for (const [r, n] of [
    [0.98, 5],
    [0.76, 6],
    [0.52, 5],
  ])
    for (let i = 0; i < n; i++)
      saint(s, (i - (n - 1) / 2) * 6.6, 0, h * r - dice(i, n) * 4, t, i * 3 + n);
};
const GUARD: Relief = (s, h, t) => {
  for (const f of [-1, 1])
    s.carve(
      [f * 3, -h * 0.74, f * 11, -h * 0.98, f * 14, -h * 0.6, f * 9, -h * 0.06, f * 4, -h * 0.2],
      t,
      { as: 'ridge', lift: -0.6 },
    );
  saint(s, 0, 0, h * 0.9, t, 12);
  limb(s, 0, -h * 0.56, 0, -1, 1.2, 0.5, t);
  s.line([-4, -h * 0.52, 4, -h * 0.52], t[5]);
};
const TREE: Relief = (s, h, t) => {
  const grow = (x: number, y: number, a: number, l: number, w: number, n: number): void => {
    const [x1, y1] = [x + Math.sin(a) * l, y - Math.cos(a) * l];
    limb(s, x, y, x1, y1, w, w * 0.6, t);
    if (!n) return oval(s, x1, y1, 2.6, 2, t[4]);
    for (const q of [-0.62, 0.1, 0.7]) grow(x1, y1, a + q, l * 0.66, w * 0.6, n - 1);
  };
  grow(0, 0, 0.04, h * 0.42, 2.6, 3);
};

const IRON_PANELS: readonly Relief[] = [HANDS, FALL, MAW, HUNG, JUDGE, HANDS, FALL, HUNG];
const STONE_PANELS: readonly Relief[] = [GUIDE, CHOIR, HERALD, TREE, GUARD, HERALD, CHOIR, GUIDE];

function leaf(s: Slab, side: -1 | 1, t: Tones): void {
  const x = (u: number): number => side * u;
  const outline: number[] = [x(GAP), 40];
  for (let u = GAP; u <= HALF; u += 5) outline.push(x(u), leafTop(u) + 3);
  outline.push(x(HALF), 40);
  s.carve(outline, t, { rim: 2.5, lift: -1 });
  // Three rows of panels, two in each. The upper ones are cut by the arch.
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 2; c++) {
      const u0 = GAP + 9 + c * 49;
      const u1 = u0 + 41;
      const y1 = 26 - r * 58;
      const y0 = Math.max(y1 - 50, leafTop(u1) + 11);
      if (y1 - y0 < 16) continue;
      const seed = r * 7 + c + (side > 0 ? 40 : 0);
      s.fill([x(u0), y0, x(u1), y0, x(u1), y1, x(u0), y1], t[1]);
      s.line([x(u0), y1, x(u1), y1], t[4]);
      s.line([x(side > 0 ? u1 : u0), y0, x(side > 0 ? u1 : u0), y1], t[3]);
      s.line([x(u0), y0, x(u1), y0], t[0]);
      const mid = (u0 + u1) / 2;
      if (seed === 9 || seed === 44) {
        // Someone tore this one out.
        s.score([x(u0 + 6), y0 + 6, x(mid), y0 + 20, x(u0 + 14), y1 - 8, x(u1 - 6), y1 - 2], t[3]);
        continue;
      }
      const tall = Math.min(44, y1 - y0 - 4);
      s.at(x(mid), y1, 0, () => (side < 0 ? IRON_PANELS : STONE_PANELS)[r * 2 + c](s, tall, t));
    }
  if (side < 0) {
    // Iron: straps held by rivets, and runs of rust.
    for (const y of [-26, -84, -142])
      for (let u = GAP + 3; u < HALF - 2; u += 6)
        if (y > leafTop(u) + 5) s.dots([x(u), y - 3, x(u) + 0.5, y - 3], t[4]);
    for (let i = 0; i < 26; i++) {
      const u = GAP + 6 + dice(i, 3) * (HALF - GAP - 10);
      const y = leafTop(u) + 14 + dice(i, 5) * 150;
      s.score([x(u), y, x(u), y + 8 + dice(i, 7) * 26], mix(t[2], 0x9a5a40, 0.5));
    }
  } else {
    // Stone: it has cracked from the top, and moss holds on in the joints.
    s.score('70,-176 64,-150 72,-132 60,-104 66,-86 58,-70', t[0]);
    s.score('64,-150 52,-142 46,-128', t[0]);
    s.score('70.6,-176 64.6,-150 72.6,-132 60.6,-104 66.6,-86', t[4]);
  }
  weather(s, side < 0 ? -HALF : GAP, CROWN, side < 0 ? -GAP : HALF, 44, 60 + side, {
    much: 0.8,
    runs: side < 0 ? 0.6 : 0.3,
  });
  // A ring to pull it by, big enough for a giant.
  const [rx, ry] = [x(GAP + 15), -28];
  for (let a = 0; a < 360; a += 8) {
    const q = (a * Math.PI) / 180;
    s.dots([rx + Math.cos(q) * 7, ry + 7 + Math.sin(q) * 8], t[a > 180 ? 4 : 1]);
    s.dots([rx + Math.cos(q) * 6.5, ry + 7 + Math.sin(q) * 7.5], t[a > 180 ? 5 : 3]);
  }
  s.carve([rx - 3, ry - 3, rx + 3, ry - 3, rx + 2, ry + 2, rx - 2, ry + 2], t, { as: 'ridge' });
}

/** The frame: two piers, an arch, a gallery of witnesses, and what is left of its spires. */
function frame(s: Slab): void {
  const t = hazed(T.limestone, AIR, 0.42);
  const pier = (side: -1 | 1): void => {
    const x = (u: number): number => side * u;
    s.carve([x(112), 44, x(112), -150, x(178), -150, x(184), 44], t, { rim: 2.5, lift: -0.6 });
    for (const [a, b, y, tall] of [
      [120, 132, -148, 190],
      [140, 152, -148, 186],
      [160, 172, -148, 180],
    ]) {
      s.carve([x(a), y + tall, x(a), y, x(b), y, x(b), y + tall], t, { rim: 1.6 });
      for (const q of [0.3, 0.66])
        s.carve(
          [
            x(a - 1.5),
            y + tall * q,
            x(b + 1.5),
            y + tall * q,
            x(b + 1),
            y + tall * q + 5,
            x(a - 1),
            y + tall * q + 5,
          ],
          t,
          { rim: 1 },
        );
    }
    for (const [u, y] of [
      [136, -52],
      [156, -48],
      [136, 14],
      [156, 16],
    ]) {
      lancet(s, x(u), y, 7, 36, t[0]);
      saint(s, x(u), y, 26, t, u + side * 3);
    }
    courses(s, x(side > 0 ? 112 : 184), -140, x(side > 0 ? 184 : 112), 40, 9, t[1], 5 + side, 0.36);
    // Buttress leaning on it from outside.
    s.carve([x(182), 46, x(180), -96, x(196), -84, x(214), 46], t, { rim: 2.5, lift: -1 });
    s.carve([x(178), -96, x(198), -84, x(196), -100, x(180), -112], t, { rim: 1.4 });
  };
  pier(-1);
  pier(1);
  // The arch, ring within ring.
  for (const [out, tone, lift] of [
    [26, 2.4, -0.4],
    [17, 1.6, 0],
    [8, 1.6, -1],
  ]) {
    const p: number[] = [];
    const ring = (o: number, back: boolean): void => {
      const pts: number[] = [];
      for (let i = -24; i <= 24; i++) {
        const u = i / 24;
        const r = HALF + o;
        pts.push(u * r, SPRING - (SPRING - CROWN + o) * (1 - Math.abs(u) ** 1.9));
      }
      if (back) for (let i = pts.length - 2; i >= 0; i -= 2) p.push(pts[i], pts[i + 1]);
      else p.push(...pts);
    };
    ring(out, false);
    ring(out - 9.5, true);
    s.carve(p, t, { rim: tone, lift });
  }
}

/** The gallery above, whose middle statue has no face. */
function gallery(s: Slab): void {
  const t = hazed(T.limestone, AIR, 0.5);
  s.carve('-184,-150 -170,-206 -120,-236 -40,-262 40,-262 120,-236 170,-206 184,-150', t, {
    rim: 3,
    lift: -1,
  });
  s.carve('-178,-150 -178,-158 -112,-158 -112,-150', t, { rim: 1.4 });
  s.carve('112,-150 112,-158 178,-158 178,-150', t, { rim: 1.4 });
  for (let i = -4; i <= 4; i++) {
    if (i === 0) continue;
    const x = i * 17;
    const y = -240 + Math.abs(i) * Math.abs(i) * 1.6;
    lancet(s, x, y + 12, 11, 34, t[1]);
    if (i !== 3) saint(s, x, y + 12, 27, t, i + 9);
  }
  lancet(s, 0, -226, 18, 50, t[1]);
  saint(s, 0, -226, 42, t, 4);
  // Spires. The right one fell long ago.
  for (const [x, w, top] of [
    [-168, 13, -300],
    [-146, 8, -252],
    [150, 8, -246],
    [168, 13, -214],
  ]) {
    s.carve([x - w, -150, x - w, top + 60, x + w, top + 60, x + w, -150], t, {
      rim: 2,
      lift: -0.5,
    });
    if (x === 168)
      s.carve(
        [x - w, top + 62, x - w + 4, top + 44, x, top + 52, x + 5, top + 36, x + w, top + 60],
        t,
        { rim: 1.4 },
      );
    else s.carve([x - w - 1, top + 61, x, top, x + w + 1, top + 61], t, { as: 'ridge' });
    lancet(s, x, top + 100, w * 0.7, 26, t[1]);
  }
}

/** A colossus on its knees, hooded, its wrists chained to the door. It faces right. */
function penitent(s: Slab, x: number, y: number, flip: 1 | -1, t: Tones): void {
  /** A fold: a long shadow with light on the cloth beside it. */
  const fold = (dark: string, lit: string): void => {
    s.fill(dark, t[1]);
    s.score(lit, t[4]);
  };
  const draw = (): void => {
    // The robe has pooled around the knees and grown into the ground.
    s.carve(
      '-78,8 ~-84,-14 -62,-26 ~-60,-46 -36,-56 ~0,-66 26,-50 ~52,-44 58,-20 ~74,-10 72,8',
      t,
      { as: 'round', rim: 13, lift: -0.4, fall: [0, 1, 0.03] },
    );
    fold('-60,4 ~-56,-22 -34,-42 ~-46,-20 -48,4', '-47,4 ~-45,-20 -33,-42');
    fold('-34,6 ~-30,-22 -14,-46 ~-20,-20 -20,6', '-19,6 ~-19,-20 -13,-46');
    fold('-4,6 ~-8,-20 4,-48 ~2,-22 8,6', '9,6 ~3,-22 5,-48');
    fold('26,6 ~22,-14 20,-40 ~32,-16 38,6', '39,6 ~33,-16 21,-40');
    fold('52,6 ~48,-8 42,-26 ~56,-8 58,6', '');
    // A back bent by centuries.
    s.carve(
      '-44,-36 ~-62,-74 -48,-108 ~-34,-138 -4,-140 ~20,-138 26,-112 ~30,-84 24,-66 ~30,-52 36,-42 ~0,-26 -44,-36',
      t,
      { as: 'round', rim: 15 },
    );
    fold('-44,-42 ~-54,-76 -36,-116 ~-44,-76 -34,-40', '-33,-40 ~-43,-76 -35,-114');
    fold('-24,-38 ~-34,-72 -16,-112 ~-24,-70 -12,-36', '-11,-36 ~-23,-70 -15,-110');
    fold('4,-38 ~-6,-60 6,-88 ~4,-60 16,-40', '17,-40 ~5,-60 7,-86');
    // Birds have nested on the shoulder, and grass came after them.
    for (let i = 0; i < 9; i++)
      s.line(
        [-40 + i * 3, -120 - i * 1.7, -41 + i * 3 + dice(i) * 3, -124 - i * 1.7 - dice(i, 1) * 5],
        mix(t[2], 0x6a6a48, 0.4),
      );
    // The cowl.
    s.carve(
      '-18,-116 ~-20,-146 0,-160 ~14,-172 32,-162 ~46,-152 44,-132 ~42,-112 26,-108 ~4,-100 -18,-116',
      t,
      { as: 'round', rim: 11 },
    );
    fold('-12,-116 ~-10,-140 4,-154 ~-2,-134 0,-112', '1,-112 ~-1,-134 5,-153');
    s.fill('25,-153 ~42,-152 42,-134 ~40,-116 30,-112 ~18,-130 25,-153', t[0]);
    // What little is left of a face.
    s.carve('30,-136 37,-140 40,-131 36,-128 37,-122 31,-117 28,-126', t, { rim: 2, lift: -2 });
    s.score('25,-153 ~18,-130 30,-112', t[4]);
    // The sleeve hangs from an arm that has forgotten how to fall.
    s.carve('2,-114 ~34,-112 56,-92 60,-80 ~56,-56 40,-44 ~40,-66 26,-74 ~6,-80 2,-114', t, {
      as: 'round',
      rim: 9,
    });
    fold('24,-98 ~46,-86 46,-56 ~40,-76 18,-86', '25,-99 ~48,-87 47,-57');
    s.carve('54,-90 72,-86 76,-77 58,-76', t, { rim: 3 });
    s.carve('70,-90 ~82,-92 89,-83 88,-76 ~80,-69 71,-73', t, { as: 'round', rim: 4 });
    for (const q of ['80,-88 88,-83', '80,-84 89,-80', '79,-80 87,-76']) s.score(q, t[1]);
    s.carve('64,-91 71,-91 72,-71 66,-71', T.rust, { rim: 1.4, lift: -0.6 });
    // It lost pieces along the way.
    s.score('-30,-134 -26,-120 -32,-106 -24,-92', t[0]);
    s.score('-29,-134 -25,-120 -31,-106', t[4]);
    s.score('12,-162 16,-150 11,-142', t[0]);
  };
  s.at(x, y, 0, draw, flip, 1);
}

/** Links of a chain that sags between two points. */
function chain(
  s: Slab,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  sag: number,
  t: Tones,
): void {
  const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 4.6);
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = x0 + (x1 - x0) * u;
    const y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag;
    if (i % 2) s.fill([x - 2.6, y - 1, x + 2.6, y - 1, x + 2.6, y + 1, x - 2.6, y + 1], t[3]);
    else {
      s.fill([x - 3, y - 2, x + 3, y - 2, x + 3, y + 2, x - 3, y + 2], t[2]);
      s.line([x - 2.5, y - 2, x + 2.5, y - 2], t[4]);
      s.gouge([x - 1.4, y - 0.6, x + 1.4, y - 0.6, x + 1.4, y + 0.7, x - 1.4, y + 0.7]);
    }
  }
}

/** Where the pilgrims' lanterns are, along two paths that meet at the foot of the gap. */
const LANTERNS: readonly (readonly [number, number])[] = Array.from({ length: 46 }, (_, i) => {
  const u = (i + 0.5) / 46;
  const side = i % 2 ? 1 : -1;
  return [
    side * (4 + u ** 1.25 * 300 + (dice(i, 4) - 0.5) * 9),
    45 + u ** 0.8 * 62 + (dice(i, 6) - 0.5) * 3 + Math.sin(u * 9) * 3 * u,
  ] as const;
});

export const gate: Painter = [
  // Sky: dusk without a sun. Whatever shines is behind the door.
  sheet(960, 560, 480, 300, 0.02, (s) => {
    sky(
      s,
      [
        [-300, 0x4a424e],
        [-190, 0x625664],
        [-90, 0x84727a],
        [0, 0xa89088],
        [70, 0x9c8886],
        [260, 0x6e6268],
      ],
      4,
      11,
      12,
      (x) => Math.abs(x) * 0.16 - 26,
    );
    // Light gathers behind the arch.
    for (const [r, c, a] of [
      [330, 0xb89a88, 0.3],
      [268, 0xc8a88c, 0.36],
      [214, 0xd8b88e, 0.4],
    ] as const)
      oval(s, 0, -120, r, r * 0.86, c, a);
    const dusk = [0x6a5a68, 0x7c6a74, 0x927c80, 0xb09488];
    const glow = [0x8a727a, 0xa88a86, 0xccaa90, 0xeed0a0];
    cloud(s, -330, -190, 330, 60, dusk, 3, 1);
    cloud(s, 350, -210, 360, 66, dusk, 9, -1);
    cloud(s, -230, -120, 260, 44, glow, 21, 1);
    cloud(s, 262, -112, 300, 48, glow, 33, -1);
    cloud(s, -420, -84, 260, 40, glow, 41, 1);
    cloud(s, 420, -60, 240, 34, glow, 43, -1);
    veil(s, -70, 60, 0xa48e8a, 0.9, { steps: 7, seed: 5 });
  }),
  // What else once stood here, almost gone in the haze.
  sheet(980, 420, 490, 260, 0.05, (s) => {
    const t = hazed(T.limestone, 0x9a868a, 0.8);
    for (const [x, w, top, broken] of [
      [-420, 26, -150, 0],
      [-372, 14, -96, 1],
      [-316, 20, -186, 1],
      [-262, 11, -70, 0],
      [286, 13, -110, 1],
      [330, 24, -168, 0],
      [382, 15, -84, 1],
      [436, 28, -206, 1],
    ]) {
      s.carve(
        broken
          ? [
              x - w,
              90,
              x - w,
              top + 14,
              x - w * 0.4,
              top + 4,
              x,
              top + 16,
              x + w * 0.5,
              top,
              x + w,
              top + 22,
              x + w,
              90,
            ]
          : [
              x - w,
              90,
              x - w,
              top + 40,
              x - w * 0.3,
              top + 34,
              x,
              top,
              x + w * 0.3,
              top + 34,
              x + w,
              top + 40,
              x + w,
              90,
            ],
        t,
        { rim: 2.5, lift: -0.5 },
      );
      for (let y = top + 56; y < 20; y += 34)
        lancet(s, x + (dice(x, y) - 0.5) * w, y, w * 0.34, 16, t[1]);
    }
    // A bridge between two of them, broken in the middle.
    s.carve(
      '-420,-60 -372,-62 -330,-58 -326,-50 -338,-50 ~-352,-30 -372,-24 ~-392,-32 -400,-48 -420,-48',
      t,
      { rim: 1.5 },
    );
    s.carve(
      '330,-70 382,-72 420,-66 430,-56 436,-54 436,-46 ~420,-34 404,-48 ~382,-20 356,-48 330,-56',
      t,
      { rim: 1.5 },
    );
    weather(s, -460, -210, 470, 40, 93, { much: 0.5 });
    nibble(s, 3, 0.25);
    veil(s, -110, 50, 0xa48e8a, 1, { steps: 8, seed: 15, only: true });
  }),
  // The door.
  sheet(1000, 440, 500, 310, 0.1, (s) => {
    gallery(s);
    // The gap comes first, so that light bleeds over the edges of both leaves.
    s.fill([-HALF, 44, -HALF, SPRING, 0, CROWN, HALF, SPRING, HALF, 44], 0xffe9b4);
    leaf(s, -1, hazed(T.iron, 0x7c6468, 0.4));
    leaf(s, 1, hazed(T.marble, AIR, 0.36));
    frame(s);
    s.fill([-GAP, 44, -GAP, CROWN + 8, 0, CROWN, GAP, CROWN + 8, GAP, 44], 0xffe2a0);
    s.fill([-GAP + 4, 44, -3, CROWN + 6, 3, CROWN + 6, GAP - 4, 44], 0xfff6d8);
    s.line([-GAP, 44, -GAP, CROWN + 9], 0xd89a60);
    s.line([GAP, 44, GAP, CROWN + 9], 0xfffbe8);
    // Light on the edges that face it.
    for (const [d, a] of [
      [5, 0.5],
      [11, 0.26],
      [20, 0.16],
      [34, 0.1],
    ]) {
      s.fill(
        [-GAP - d, 44, -GAP - d, leafTop(GAP + d) + 2, -GAP, CROWN + 8, -GAP, 44],
        0xffc880,
        a,
      );
      s.fill([GAP + d, 44, GAP + d, leafTop(GAP + d) + 2, GAP, CROWN + 8, GAP, 44], 0xffe8b0, a);
    }
    weather(s, -190, CROWN - 40, -112, 44, 71, { much: 1.1 });
    weather(s, 112, CROWN - 40, 190, 44, 73, { much: 1.1 });
    weather(s, -112, -262, 112, -150, 75, { much: 0.8 });
    const hell = hazed(T.basalt, mix(AIR, EMBER, 0.4), 0.44);
    const heaven = hazed(T.marble, mix(AIR, CREAM, 0.4), 0.4);
    penitent(s, -262, 50, 1, hell);
    penitent(s, 262, 50, -1, heaven);
    weather(s, -350, -120, -170, 60, 77);
    weather(s, 170, -120, 350, 60, 79);
    nibble(s, 5, 0.16);
    chain(s, -174, -30, -30, -20, 20, hazed(T.iron, AIR, 0.3));
    chain(s, 174, -30, 30, -20, 20, hazed(T.brass, AIR, 0.3));
    veil(s, -70, 74, 0xa8928c, 0.94, { steps: 9, seed: 25, only: true, rough: 9 });
  }),
  // Light falls out of the gap over the fog, and the dead walk up it.
  sheet(
    1040,
    330,
    520,
    60,
    0.14,
    (s) => {
      veil(s, 20, 60, 0xa8928c, 1, { steps: 6, seed: 35, rough: 6 });
      veil(s, 90, 260, 0x5a5058, 0.85, { steps: 7, seed: 36, rough: 12 });
      shafts(
        s,
        0,
        -40,
        300,
        [
          [-46, 46, 0.16],
          [-32, 32, 0.2],
          [-17, 17, 0.24],
          [-7, 7, 0.34],
        ],
        0xffe0a4,
      );
      // Broad steps, worn hollow in the middle.
      for (let i = 0; i < 11; i++) {
        const y = 42 + i * i * 0.62 + i * 3;
        const w = 40 + i * 21;
        const c = mix(0xcfb294, 0x7a6a6a, i / 11);
        s.fill([-w, y, w, y, w + 7, y + 3 + i * 0.5, -w - 7, y + 3 + i * 0.5], c, 0.75);
        s.line([-w, y, -w * 0.3, y + 0.6, w * 0.3, y + 0.6, w, y], mix(0xf0d4a8, 0xa08a80, i / 11));
      }
      LANTERNS.forEach(([x, y], i) => {
        const h = 4 + ((y - 45) / 62) * 6;
        const c = mix(0x8a706c, 0x3a3038, Math.min(1, (y - 40) / 50));
        s.fill(
          [
            x - h * 0.24,
            y,
            x - h * 0.17,
            y - h * 0.7,
            x,
            y - h,
            x + h * 0.17,
            y - h * 0.7,
            x + h * 0.24,
            y,
          ],
          c,
        );
        if (i % 3) s.line([x, y - h * 0.6, x + (x > 0 ? -1 : 1) * h * 0.4, y - h * 0.62], c);
      });
    },
    {
      live(g, time) {
        LANTERNS.forEach(([x, y], i) => {
          if (i % 3 === 0) return;
          const h = 4 + ((y - 45) / 62) * 6;
          const lx = Math.round((x + (x > 0 ? -1 : 1) * h * 0.45) * 2) / 2;
          const ly = Math.round((y - h * 0.5 + Math.sin(time * 1.6 + i) * 0.4) * 2) / 2;
          g.globalAlpha = 0.22 + 0.1 * Math.sin(time * 5 + i * 2);
          g.fillStyle = '#ffb860';
          g.fillRect(lx - 1.5, ly - 1.5, 3.5, 3.5);
          g.fillRect(lx - 2.5, ly - 0.5, 5.5, 1.5);
          g.globalAlpha = 1;
          g.fillStyle = '#ffe6a8';
          g.fillRect(lx, ly, 0.5 + (h > 7 ? 0.5 : 0), 1);
        });
        const far = [0, 1, 2, 3, 4, 5, 6].map((i) => {
          const a = time * 0.09 + i * 0.3 + (i % 3);
          return [
            Math.cos(a) * (120 + i * 16),
            -150 + Math.sin(a * 1.3) * 34 + i * 5,
            2 + (i % 2),
            i,
          ] as const;
        });
        birds(g, far, time, '#4a3e48');
      },
    },
  ),
  // Fog that crawls between here and there.
  sheet(1024, 150, 0, -20, 0.2, (s) => fogBank(s, 0xb29c94, 7), { drift: 2.2 }),
  // Near things, dark, to either side.
  sheet(1200, 420, 600, 200, 0.34, (s) => {
    const t = hazed(T.basalt, 0x6a5a60, 0.36);
    const ruin = (x: number, w: number, top: number, seed: number): void => {
      s.carve(
        [
          x - w,
          230,
          x - w,
          top + 18,
          x - w * 0.5,
          top + 6,
          x - w * 0.1,
          top + 12,
          x + w * 0.4,
          top,
          x + w,
          top + 26,
          x + w,
          230,
        ],
        t,
        { rim: 3, lift: -1 },
      );
      courses(s, x - w, top + 26, x + w, 200, 9, t[0], seed, 0.5);
      s.carve(
        [x - w - 4, top + 46, x + w + 4, top + 46, x + w + 2, top + 53, x - w - 2, top + 53],
        t,
        { rim: 1.5, lift: -0.5 },
      );
    };
    ruin(-388, 25, -74, 3);
    ruin(-470, 34, -130, 5);
    ruin(410, 22, -46, 7);
    ruin(486, 36, -118, 9);
    // An arch that no longer carries anything.
    s.carve('-448,-70 ~-430,-104 -392,-106 -380,-98 ~-416,-86 -432,-52', t, { rim: 2, lift: -0.6 });
    // A hand of stone, reaching out of the fog.
    s.carve(
      '316,240 312,64 304,44 296,20 302,14 312,34 314,6 321,4 324,32 328,0 335,0 336,34 344,10 350,14 346,44 352,58 362,48 368,54 354,78 350,240',
      t,
      { rim: 3 },
    );
    for (const q of ['313,44 317,62', '324,42 327,60', '336,42 337,60', '306,84 348,80'])
      s.score(q, t[1]);
    weather(s, -520, -130, 540, 120, 91, { much: 1.2 });
    nibble(s, 9, 0.3, 3);
    veil(s, 20, 150, 0x6e6066, 0.96, { steps: 8, seed: 45, rough: 9, only: true });
  }),
  sheet(1024, 170, 0, -86, 0.42, (s) => fogBank(s, 0x7c6e74, 17), { drift: 5 }),
];

/** A strip of torn fog that repeats. */
function fogBank(s: Slab, color: number, seed: number): void {
  const w = s.w / s.k;
  const h = s.h / s.k;
  for (const [n, a, r] of [
    [9, 0.28, 1],
    [11, 0.26, 0.7],
    [13, 0.24, 0.45],
  ])
    for (let i = 0; i < n; i++) {
      const x = ((i + dice(seed, i)) / n) * w;
      const y = h * (0.5 + (dice(seed + 3, i) - 0.5) * 0.34) - s.oy;
      const rx = (w / n) * (0.7 + dice(seed + 5, i) * 0.7);
      for (const o of [-w, 0, w])
        oval(s, x + o - s.ox, y, rx, h * 0.17 * r * (0.6 + dice(seed + 7, i)), color, a);
    }
}
