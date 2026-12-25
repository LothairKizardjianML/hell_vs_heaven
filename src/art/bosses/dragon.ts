import { clipsOf, haunch, joint, sweep, tread, wave, type Beast, type P2 } from './pose';
import type { Slab, Tones } from '../carve';
import { limb } from '../paint';
import { T } from '../tones';

interface Wyrm {
  dx: number;
  dy: number;
  pitch: number;
  long: number;
  high: number;
  /** Where the skull sits on the neck, and where it looks. */
  hx: number;
  hy: number;
  head: number;
  jaw: number;
  fire: number;
  /** Wings: angle of the arm above level, how far they are open, how much they beat. */
  wing: number;
  span: number;
  beat: number;
  /** Tip of the tail, from the hips. */
  tx: number;
  ty: number;
  paw: number;
  lift: number;
  /** Feet drawn up under the body, in flight. */
  tuck: number;
}

const rest: Wyrm = {
  ...{ dx: 0, dy: 0, pitch: 0, long: 0, high: 0, hx: 50, hy: -64, head: 14, jaw: 4, fire: 0 },
  ...{ wing: 30, span: 0.28, beat: 0, tx: -66, ty: 30, paw: 0, lift: 0, tuck: 0 },
};

/** Lava that has cooled over something alive. */
const SCALE: Tones = [0x0c0809, 0x1b1112, 0x30201f, 0x4b322d, 0x745043, 0xb48a6a];
const BELLY: Tones = [0x1d120d, 0x3f2a1d, 0x6b4a30, 0x97714a, 0xc4a06e, 0xeed3a0];
const EMBER = [0x8c2414, 0xd2561c, 0xf8a040, 0xffecb0] as const;

function wing(s: Slab, at: P2, deg: number, open: number): void {
  const q = (deg * Math.PI) / 180;
  s.at(at[0], at[1], 0, () => {
    const elbow: P2 = [-Math.cos(q) * (18 + open * 12), -Math.sin(q) * 30 - 4];
    const bend = q + 0.5 - open * 0.3;
    const wrist: P2 = [
      elbow[0] - Math.cos(bend) * (6 + open * 26),
      elbow[1] - Math.sin(bend) * 26 * (0.5 + open * 0.5) - 2,
    ];
    const tips = [0, 1, 2, 3].map((i): P2 => {
      const b = bend - 0.7 - i * (0.24 + open * 0.24);
      const l = (72 - i * 9) * (0.62 + open * 0.38);
      return [wrist[0] - Math.cos(b) * l * (0.62 + open * 0.38), wrist[1] - Math.sin(b) * l];
    });
    const root: P2 = [-26, 10];
    const edge: number[] = [];
    [...tips, root].forEach((p, i, all) => {
      const next = all[i + 1];
      edge.push(...p);
      if (!next) return;
      const m: P2 = [(p[0] + next[0]) / 2, (p[1] + next[1]) / 2];
      edge.push(m[0] + (wrist[0] - m[0]) * 0.22, m[1] + (wrist[1] - m[1]) * 0.22);
    });
    s.carve([4, -2, ...elbow, ...wrist, ...edge], T.blood, { rim: 2.4, lift: -1, top: 3 });
    // Folds and old tears, sewn by nobody.
    tips.forEach((p, i) => {
      limb(s, ...wrist, ...p, 1.8, 0.6, SCALE, 1);
      const next = tips[i + 1] ?? root;
      const m: P2 = [(p[0] + next[0]) / 2, (p[1] + next[1]) / 2];
      s.score(
        [
          wrist[0] + (m[0] - wrist[0]) * 0.2,
          wrist[1] + (m[1] - wrist[1]) * 0.2,
          m[0] + (wrist[0] - m[0]) * 0.34,
          m[1] + (wrist[1] - m[1]) * 0.34,
        ],
        T.blood[1],
      );
      if (i % 2 === 0) {
        const [hx, hy] = [wrist[0] + (m[0] - wrist[0]) * 0.6, wrist[1] + (m[1] - wrist[1]) * 0.6];
        s.gouge([hx - 2, hy - 3, hx + 2, hy - 1, hx + 3, hy + 5, hx - 1, hy + 4]);
      }
    });
    haunch(s, [2, 0], elbow, 6, 3.4, SCALE, 2.4);
    haunch(s, elbow, wrist, 3.6, 2.6, SCALE, 1.7);
    s.carve(
      [wrist[0] - 2, wrist[1] + 2, wrist[0] + 2, wrist[1] - 10, wrist[0] + 3, wrist[1] + 2],
      T.horn,
      { as: 'ridge', top: 5 },
    );
  });
}

/** Its skull at (0, 0), the jaws ahead of it. */
function skull(s: Slab, jaw: number, fire: number): void {
  // Horns swept back, one of them broken.
  for (const [x, y, q, l] of [
    [-3, -7, -24, 25],
    [-1, -3, 4, 17],
  ])
    s.at(x, y, q, () => {
      s.carve([2, -3, -l * 0.5, -5, -l, -9.6, -l * 0.62, -1.4, 2, 3], T.horn, { rim: 1.6, top: 5 });
      for (let k = 4; k < l * 0.6; k += 3.4) s.score([-k, -5, -k + 1, 1], T.horn[1]);
    });
  s.at(3, 3, jaw, () => {
    s.carve('-5,-2 ~6,0 20,.4 21,2.6 ~12,6.4 0,6.4 -6,3', SCALE, { as: 'round', rim: 2 });
    s.carve('0,4.4 8,5.6 4,10 -3,6', T.horn, { as: 'ridge' });
    for (const x of [6, 9, 12, 15, 17.4])
      s.carve([x, 0.8, x + 1, -2.6, x + 2, 0.8], T.bone, { as: 'ridge', top: 5 });
  });
  if (jaw > 10)
    s.at(3, 1, jaw * 0.5, () => {
      s.fill('0,-2.4 18,-1.6 17,2 0,3.4', fire > 0.3 ? EMBER[1] : 0x3a0e0c);
      if (fire > 0.3) s.fill('2,-1.4 16,-.8 15,1 2,2', EMBER[2]);
      if (fire > 0.7) s.fill('4,-.8 15,-.4 14,.4 4,1', EMBER[3]);
    });
  s.carve('-8,-6 ~-2,-11 6,-9.6 ~12,-7.6 21,-6 24,-3.4 23,.8 ~14,1.4 6,2.4 -3,4 -9,2', SCALE, {
    as: 'round',
    rim: 3,
  });
  s.carve('1,-9.4 11,-8 17,-5.6 8,-5 0,-6', SCALE, { as: 'ridge', top: 5 });
  s.carve('17,-6 20,-9 22.6,-5', T.horn, { as: 'ridge' });
  for (const x of [8, 11, 14, 17, 20])
    s.carve([x, 0.6, x + 1, 4.4, x + 2.1, 0.4], T.bone, { as: 'ridge', top: 5 });
  s.fill('21,-3.4 22.6,-2.8 21.8,-1.8', 0x0c0606);
  if (fire > 0.3) s.dots('21.6,-2.8 22.1,-2.6', EMBER[2]);
  s.fill('4,-6 9.6,-4.6 8.6,-2.6 4.6,-3', 0x0c0606);
  s.dots('6,-4.4 6.5,-4.4 7,-4.2 7.5,-4', EMBER[2]);
  s.dots('6.5,-4 7,-3.8', EMBER[3]);
  s.score('-6,-4 -1,-2 2,2', SCALE[1]);
  s.score('10,-3 13,-1.4 18,-1.6', SCALE[1]);
  // Cheek spikes.
  for (const y of [-2, 1.6])
    s.carve([-4, y - 1.4, -13, y + 1, -4, y + 1.8], T.horn, { as: 'ridge', top: 5 });
}

function draw(s: Slab, p: Wyrm, t: number): void {
  const breath = wave(t);
  const flap = breath * p.beat;
  const hip: P2 = [-32 + p.dx, -34 + p.dy];
  const q = (p.pitch * Math.PI) / 180;
  const L = (x: number, y: number): P2 => [
    hip[0] + x * Math.cos(q) - y * Math.sin(q),
    hip[1] + x * Math.sin(q) + y * Math.cos(q),
  ];
  const chest = L(52, -3);
  const wingAt = L(43, -17);
  s.shaded(-1, () => wing(s, [wingAt[0] + 9, wingAt[1]], p.wing + flap + 6, p.span));

  const leg = (hind: boolean, far: boolean): void => {
    const root = hind ? hip : chest;
    const [fx, fy] = tread(t + (hind ? 0.5 : 0) + (far ? 0.5 : 0), p.long, p.high);
    const x0 = (hind ? -36 : 21) + (far ? 11 : 0);
    const foot: P2 = [
      x0 + p.dx * 0.5 + fx + (hind ? -p.tuck * 12 : p.paw - p.tuck * 6),
      -3 + fy - (hind ? 0 : p.lift) - p.tuck * 13,
    ];
    s.shaded(far ? -1 : 0, () => {
      const top: P2 = [root[0] + (far ? 7 : 0), root[1] + 6];
      if (hind) {
        const hock: P2 = [foot[0] - 6, foot[1] - 10];
        const knee = joint(top, hock, 15, 14, -1);
        haunch(s, top, knee, 13, 6, SCALE, 5);
        haunch(s, knee, hock, 6, 3.6, SCALE, 2.6);
        limb(s, ...hock, ...foot, 3.4, 3, SCALE, 1.7);
      } else {
        const elbow = joint(top, foot, 16, 16, 1);
        haunch(s, top, elbow, 11, 5.4, SCALE, 4);
        haunch(s, elbow, foot, 5.4, 3.6, SCALE, 2.6);
        s.carve(
          [elbow[0] - 2, elbow[1] - 3, elbow[0] - 11, elbow[1] - 5, elbow[0] - 2, elbow[1] + 3],
          T.horn,
          { as: 'ridge' },
        );
      }
      const [x, y] = foot;
      s.carve(
        [
          x - 5,
          y - 2.4,
          x + 1,
          y - 4.4,
          x + 8,
          y - 2,
          x + 11,
          y + 1.6,
          x + 10,
          y + 3,
          x - 5,
          y + 3,
        ],
        SCALE,
        { as: 'round', rim: 2.2 },
      );
      for (const c of [3.6, 7, 10])
        s.carve([x + c, y, x + c + 5.4, y + 3, x + c, y + 3], T.horn, { as: 'ridge', top: 5 });
    });
  };

  // Tail: it drags a length of the grave with it.
  const base = L(-8, 0);
  const tip: P2 = [hip[0] + p.tx, hip[1] + p.ty];
  const tail = (u: number): P2 => {
    const v = 1 - u;
    const c: P2 = [base[0] - 30, base[1] + 22 + breath * 1.4];
    return [
      v * v * base[0] + 2 * u * v * c[0] + u * u * tip[0],
      v * v * base[1] + 2 * u * v * c[1] + u * u * tip[1],
    ];
  };
  sweep(s, tail, 11, 12, 1.8, SCALE, (u, [x, y], w, deg) => {
    s.at(x, y, deg - 180, () =>
      s.carve([-2.4, -w * 0.9, 2.6, -w * 0.9, -3, -w - 5 + u * 2], T.horn, { as: 'ridge' }),
    );
    if (Math.round(u * 11) % 3 === 1) s.score([x - 1, y - w * 0.4, x + 1.6, y + w * 0.5], EMBER[0]);
  });
  s.at(tip[0], tip[1], 0, () =>
    s.carve('3,-2 -5,-7 -12,-3 -7,0 -12,4 -4,5 3,2', T.horn, { as: 'ridge', top: 5 }),
  );

  leg(true, true);
  leg(false, true);
  // Neck: from the chest up into an S, the skull at the end of it.
  const from = L(58, -9);
  const to: P2 = [p.hx + p.dx, p.hy + p.dy];
  const neckAt = (u: number): P2 => {
    const v = 1 - u;
    const a: P2 = [from[0] + 17, from[1] + 2];
    const b: P2 = [to[0] - 22, to[1] - 3];
    const [k0, k1, k2, k3] = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
    return [
      k0 * from[0] + k1 * a[0] + k2 * b[0] + k3 * (to[0] - 4),
      k0 * from[1] + k1 * a[1] + k2 * b[1] + k3 * to[1],
    ];
  };

  // Trunk.
  s.carve(
    [
      ...[...L(-14, 4), ...L(-12, -9), ...L(0, -16), ...L(16, -15), ...L(32, -19)],
      ...[...L(47, -20), ...L(60, -15), ...L(66, -4), ...L(62, 9), ...L(50, 18)],
      ...[...L(32, 19), ...L(16, 14), ...L(2, 13), ...L(-9, 12)],
    ],
    SCALE,
    { as: 'round', rim: 8 },
  );
  // Belly plates, and the fire that shows between them.
  for (let i = 0; i < 8; i++) {
    const x = 6 + i * 6.6;
    const y = 12 + Math.sin((i / 7) * Math.PI) * 5;
    s.carve(
      [...L(x - 3, y - 4), ...L(x + 4, y - 5), ...L(x + 5, y + 1), ...L(x - 2, y + 2)],
      BELLY,
      { rim: 1.2 },
    );
    s.score([...L(x + 4.4, y - 5), ...L(x + 5.4, y + 1)], EMBER[p.fire > 0.3 ? 2 : 1]);
  }
  // Rows of scales, then cracks down to what burns below.
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 9 - r; i++) {
      const [x, y] = L(2 + i * 6.4 + r * 3, -10 + r * 6.4 - (i > 4 ? 2 : 0));
      s.score([x - 2.4, y - 1, x, y + 1.6, x + 2.6, y - 1], SCALE[(i + r) % 3 ? 1 : 4]);
    }
  for (const l of [
    [8, -12, 12, -5, 9, 1, 14, 7],
    [27, -15, 25, -8, 30, -2, 28, 6],
    [46, -17, 44, -9, 50, -4, 47, 5],
  ]) {
    const o: number[] = [];
    for (let i = 0; i < l.length; i += 2) o.push(...L(l[i], l[i + 1]));
    s.score(o, EMBER[p.fire > 0.3 ? 2 : 1]);
    s.score(
      o.map((v, i) => (i % 2 ? v : v + 0.5)),
      EMBER[p.fire > 0.3 ? 3 : 0],
    );
  }
  // What lay on it while it slept: earth, moss, two gravestones and a sword.
  s.carve(
    [
      ...L(-8, -11),
      ...L(0, -18),
      ...L(14, -17.6),
      ...L(24, -19),
      ...L(28, -15),
      ...L(12, -13),
      ...L(0, -12),
    ],
    T.moss,
    { rim: 1.2 },
  );
  s.at(...L(3, -16), p.pitch - 13, () => {
    s.carve('-4.6,2 -4.6,-9 ~-4.4,-14 0,-14.4 ~4.4,-14 4.6,-9 4.6,2', T.basalt, { rim: 1.3 });
    s.score('0,-11 0,-4', T.basalt[5]);
    s.score('-2.4,-8.6 2.4,-8.6', T.basalt[5]);
  });
  s.at(...L(17, -16), p.pitch + 10, () =>
    s.carve('-3.4,2 -3.4,-7 0,-10.6 2,-8 3.4,-8.6 3.4,2', T.basalt, { rim: 1.1 }),
  );
  s.at(...L(30, -18), p.pitch + 19, () => {
    s.carve('-1,3 -1,-13 1,-13 1,3', T.iron, { as: 'ridge', top: 5 });
    s.carve('-4.4,-13 4.4,-13 4.4,-14.6 -4.4,-14.6', T.brass, { rim: 0.6 });
    s.carve('-.8,-14.6 -.8,-20 .8,-20 .8,-14.6', T.leather, { rim: 0.5 });
    s.carve('-1.4,-20 0,-22 1.4,-20', T.brass, { top: 5 });
  });

  sweep(s, neckAt, 9, 12.6, 7, SCALE, (u, [x, y], w, deg) => {
    s.at(x, y, deg, () => {
      s.carve([-3, w * 0.35, 3, w * 0.35, 3, w * 0.95, -3, w * 0.95], BELLY, { rim: 1 });
      s.carve([-2.8, -w * 0.9, 3, -w * 0.9, -4.6, -w - 6.4 + u * 2], T.horn, {
        as: 'ridge',
        top: 5,
      });
    });
    if (p.fire > 0.3) s.score([x - 2, y - 1, x, y + 2, x + 2, y], EMBER[2]);
  });
  s.at(to[0], to[1], p.head, () => skull(s, p.jaw, p.fire));
  leg(true, false);
  leg(false, false);
  wing(s, wingAt, p.wing + flap, p.span);
}

const air: Partial<Wyrm> = {
  ...{ tuck: 1, pitch: -8, wing: 28, span: 1, beat: 34, hx: 60, hy: -60, head: 10 },
  ...{ tx: -78, ty: 10, dy: -4 },
};

export const dragon: Beast<Wyrm> = {
  frame: [340, 220, 150, 172],
  ink: 0x0a0607,
  back: [0xf08038, 0.45],
  rest,
  clips: clipsOf<Wyrm>(
    {
      idle: {
        n: 8,
        span: 1,
        loops: true,
        keys: [
          [0, {}],
          [0.5, { dy: 1.2, hy: -62, head: 17, wing: 33, ty: 28 }],
          [1, {}],
        ],
      },
      walk: {
        n: 8,
        span: 1,
        loops: true,
        keys: [
          [0, { long: 10, high: 6 }],
          [0.5, { long: 10, high: 6, hx: 53, hy: -62, dy: 1 }],
          [1, { long: 10, high: 6 }],
        ],
      },
      hurt: {
        n: 2,
        span: 1,
        loops: true,
        keys: [
          [
            0,
            {
              pitch: -6,
              dx: -4,
              hx: 40,
              hy: -78,
              head: -36,
              jaw: 26,
              wing: 44,
              span: 0.5,
              paw: 5,
              lift: 5,
            },
          ],
          [
            1,
            {
              pitch: -6,
              dx: -5,
              hx: 38,
              hy: -79,
              head: -42,
              jaw: 22,
              wing: 46,
              span: 0.5,
              paw: 5,
              lift: 6,
            },
          ],
        ],
      },
    },
    {
      sweep: {
        span: 64,
        n: 10,
        warn: [
          [0.5, { hx: 34, hy: -72, head: -20, jaw: 10, fire: 1, dx: -5, wing: 40, span: 0.4 }],
          [1, { hx: 47, hy: -65, head: 42, jaw: 30, fire: 1, dx: -3, wing: 42, span: 0.45 }],
        ],
        hit: [
          [0, { hx: 50, hy: -66, head: 42, jaw: 34, fire: 1, wing: 42, span: 0.45 }],
          [1, { hx: 50, hy: -62, head: -62, jaw: 34, fire: 1, wing: 42, span: 0.45 }],
        ],
      },
      tail: {
        span: 30,
        n: 8,
        warn: [[1, { dx: 4, pitch: 3, tx: -46, ty: -26, hx: 44, hy: -58, head: 30 }]],
        hit: [
          [0.12, { tx: -94, ty: 31, dx: -3, hx: 54 }],
          [0.38, { tx: -90, ty: 30, dx: -4, hx: 40, hy: -74, head: 0 }],
          [0.5, { tx: -70, ty: 28, hx: 58, hy: -34, head: 26, pitch: 7, dy: 5 }],
          [0.7, { tx: -60, ty: 24, hx: 62, hy: -26, head: 14, pitch: 9, dy: 6 }],
          [1, { tx: -62, ty: 28, hx: 56, hy: -44 }],
        ],
      },
      flight: {
        span: 26,
        n: 8,
        loops: true,
        warn: [[1, { dy: 9, wing: 74, span: 0.9, hx: 50, hy: -58, head: -16, tx: -70, ty: 20 }]],
        hit: [
          [0, air],
          [1, air],
        ],
      },
      lunge: {
        span: 22,
        warn: [[1, { dx: -9, hx: 20, hy: -60, head: 16, jaw: 14, dy: 3, wing: 40 }]],
        hit: [
          [0.18, { dx: 8, hx: 112, hy: -31, head: 4, jaw: 2, pitch: 5, dy: 3 }],
          [0.45, { dx: 8, hx: 108, hy: -32, head: 8, jaw: 0, pitch: 5, dy: 3 }],
          [1, { dx: 2, hx: 68, hy: -50 }],
        ],
      },
      magma: {
        span: 10,
        n: 4,
        loops: true,
        warn: [[1, { hx: 34, hy: -74, head: -8, jaw: 6, fire: 1, dx: -4 }]],
        hit: [
          [0, { hx: 38, hy: -74, head: -34, jaw: 12, fire: 1 }],
          [0.4, { hx: 52, hy: -68, head: -30, jaw: 36, fire: 1 }],
          [1, { hx: 38, hy: -74, head: -34, jaw: 12, fire: 1 }],
        ],
      },
      bury: {
        span: 34,
        n: 6,
        warn: [
          [
            1,
            {
              pitch: 14,
              dy: 14,
              hx: 58,
              hy: -16,
              head: 48,
              wing: 16,
              span: 0.2,
              paw: 5,
              tx: -60,
              ty: -4,
            },
          ],
        ],
        hit: [
          [
            0,
            {
              pitch: -34,
              tuck: 0.6,
              hx: 34,
              hy: -92,
              head: -56,
              jaw: 38,
              fire: 1,
              wing: 50,
              span: 0.8,
            },
          ],
          [
            0.6,
            {
              pitch: -18,
              tuck: 0.5,
              hx: 44,
              hy: -82,
              head: -30,
              jaw: 30,
              fire: 1,
              wing: 40,
              span: 0.9,
            },
          ],
          [1, { pitch: 4, dy: 4, hx: 56, hy: -52, head: 14, jaw: 10, wing: 30, span: 0.5 }],
        ],
      },
    },
  ),
  draw,
};
