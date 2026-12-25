import { clipsOf, type Act, haunch, joint, sweep, tread, wave, type Beast, type P2 } from './pose';
import type { Slab, Tones } from '../carve';
import { limb } from '../paint';
import { T } from '../tones';

/** Angles in degrees: 0 looks straight ahead, less than 0 looks up. */
interface Dog {
  dx: number;
  dy: number;
  /** Turns the whole trunk about its hips. */
  pitch: number;
  /** Stride and lift of the feet, and how close the pairs run together. */
  long: number;
  high: number;
  pair: number;
  /** Forepaws: forward, and up. */
  paw: number;
  lift: number;
  hind: number;
  /** How far the hind feet are off the ground. */
  kick: number;
  /** Far, middle and near neck, their jaws, and how far each is stretched. */
  a0: number;
  a1: number;
  a2: number;
  j0: number;
  j1: number;
  j2: number;
  r0: number;
  r1: number;
  r2: number;
  /** Fire in the throats. */
  f0: number;
  f1: number;
  f2: number;
  tail: number;
}

const rest: Dog = {
  ...{ dx: 0, dy: 0, pitch: 0, long: 0, high: 0, pair: 0, paw: 0, lift: 0, hind: 0, kick: 0 },
  ...{ a0: -46, a1: -20, a2: 16, j0: 6, j1: 4, j2: 9, r0: 0, r1: 0, r2: 0 },
  ...{ f0: 0, f1: 0, f2: 0, tail: 0 },
};

/** Burnt darker than the coat of its hounds. */
const FUR: Tones = [0x0d0809, 0x1f1314, 0x382321, 0x573a31, 0x7f5a46, 0xb58a66];
/** Where the three necks leave the chest: far, middle, near. */
const NECKS: readonly P2[] = [
  [36, -12],
  [40, -8],
  [38, 1],
];
const EMBER = [0x8c2414, 0xd2561c, 0xf8a040, 0xffecb0] as const;

/** One of the three. Its skull has burnt through, as those of its litter have. */
function head(s: Slab, jaw: number, fire: number, kind: 0 | 1 | 2): void {
  // Neck ruff.
  for (const q of ['-9,-5 -3,-8.4 1,-4', '-10,0 -5,-9 0,-3', '-9,5 -5,9 0,3', '-6,7 -1,9.4 2,3'])
    s.carve(q, T.basalt, { as: 'ridge' });
  s.carve('-7,-3 ~-4,-7.6 3,-6.6 7,-4.6 6.4,3 ~0,7 -6,5', FUR, { as: 'round', rim: 3 });
  s.at(5, 0.8, jaw, () => {
    s.carve('-1,-1 11,.6 10.4,3 ~5,4.4 0,3.4', T.bone, { rim: 1 });
    s.carve('-1.4,0 3.4,2.6 2,5.4 -2.6,3.6', FUR, { as: 'round', rim: 1.4 });
    for (const x of [4, 5.8, 7.4]) s.carve([x, 1, x + 0.9, -1.4, x + 1.5, 1], T.bone, { top: 5 });
    s.carve('8.6,1 9.8,-3.2 10.6,1', T.bone, { as: 'ridge', top: 5 });
  });
  if (jaw > 12) {
    s.at(5, 0.2, jaw * 0.5, () => {
      s.fill('0,-1.6 9,-1 8,1.6 1,2', fire > 0.3 ? EMBER[2] : 0x5c140c);
      if (fire > 0.6) s.fill('1,-.8 8,-.4 7,.8 2,1', EMBER[3]);
    });
  }
  // Skull: brow, muzzle, and the teeth that never close.
  s.carve('1,-6 ~4,-8.4 8,-5.4 ~12,-3.6 17,-2.4 18.2,.2 15,1.4 7,1.6 2,.6 -.6,-2', T.bone, {
    as: 'round',
    rim: 2,
  });
  s.carve('8.6,-5 16,-2.4 9,-1.6', T.bone, { as: 'ridge', top: 5 });
  for (const x of [8, 10, 12, 14]) s.carve([x, 1, x + 0.7, 3.4, x + 1.5, 1], T.bone, { top: 5 });
  s.carve('15.4,.6 16.6,5 17.6,.4', T.bone, { as: 'ridge', top: 5 });
  s.fill('16.4,-2 17.8,-1.4 17,-.4', 0x1c0c0a);
  // Socket and what looks out of it.
  s.fill('5.4,-4.6 9,-3.8 8.4,-1.6 5.8,-1.8', 0x140608);
  s.dots('6.6,-3 7.1,-3 7.6,-2.8 7.1,-2.5', EMBER[2]);
  s.dots('7.1,-3', EMBER[3]);
  s.score('3,-6 4.4,-3.6 3.6,-1', T.bone[1]);
  // Ears. One of them each has lost something.
  if (kind !== 1) s.carve('-.6,-5 -7.6,-13 3.4,-7', FUR, { as: 'ridge' });
  else s.carve('-.6,-5 -5,-9 -3.4,-9.6 -3.6,-11 3.4,-7', FUR, { as: 'ridge' });
  s.carve('2,-6 -1,-13.6 5.4,-6.6', FUR, { as: 'ridge', lift: 1 });
  if (kind === 2) {
    // The oldest wears what is left of a crown.
    s.carve('0,-6.6 8,-6 8.6,-8 6.6,-9.6 6,-7.6 4,-11 2.6,-7.8 .4,-10.4', T.brass, {
      rim: 0.7,
      top: 5,
    });
  }
  if (kind === 1) s.score('9,-4.4 11.4,1', 0x4a1a12);
}

function draw(s: Slab, p: Dog, t: number): void {
  const beat = wave(t);
  const hip: P2 = [-21 + p.dx, -28 + p.dy];
  const rad = (p.pitch * Math.PI) / 180;
  const turn = (x: number, y: number): P2 => [
    hip[0] + x * Math.cos(rad) - y * Math.sin(rad),
    hip[1] + x * Math.sin(rad) + y * Math.cos(rad),
  ];
  const chest = turn(36, -3);

  const leg = (hind: boolean, far: boolean): void => {
    const root = hind ? hip : chest;
    const gap = hind ? 0.5 - p.pair * 0.06 : 0;
    const [fx, fy] = tread(t + gap + (far ? 0.5 - p.pair * 0.38 : 0), p.long, p.high);
    const foot: P2 = hind
      ? [-24 + p.dx * 0.6 + fx + p.hind + (far ? 7 : 0), -2.6 + fy - p.kick]
      : [15 + p.dx * 0.6 + fx + p.paw + (far ? 7 : 0), -2.6 + fy - p.lift];
    s.shaded(far ? -1 : 0, () => {
      if (hind) {
        const top: P2 = [root[0] + (far ? 5 : 0), root[1] + 4];
        const hock: P2 = [foot[0] - 5, foot[1] - 9];
        const knee = joint(top, hock, 11, 11, -1);
        haunch(s, top, knee, 8.4, 4, FUR, 3.4);
        haunch(s, knee, hock, 4, 2.3, FUR, 1.8);
        limb(s, ...hock, foot[0], foot[1], 2.2, 2, FUR, 1.2);
        s.carve(
          [hock[0] - 3, hock[1] - 2.4, hock[0] + 1, hock[1] - 2, hock[0], hock[1] + 2],
          T.bone,
          {
            as: 'ridge',
          },
        );
      } else {
        const top: P2 = [root[0] + (far ? 5 : 0), root[1] + 6];
        const elbow = joint(top, [foot[0], foot[1] - 2], 12.4, 14, 1);
        haunch(s, top, elbow, 7.6, 3.7, FUR, 3);
        haunch(s, elbow, [foot[0], foot[1] - 1], 3.6, 2.5, FUR, 1.7);
        s.score([elbow[0] + 1, elbow[1] + 2, foot[0] + 1, foot[1] - 4], FUR[4]);
      }
      // A paw as wide as a shield, with claws that scrape.
      const [x, y] = foot;
      s.carve(
        [
          ...[x - 3.4, y - 1.6, x + 1, y - 3, x + 5, y - 1.4, x + 7, y + 1],
          ...[x + 6.6, y + 2.6, x - 3.4, y + 2.6],
        ],
        FUR,
        { as: 'round', rim: 1.6 },
      );
      for (const c of [2.6, 4.8, 6.6])
        s.carve([x + c, y + 1, x + c + 3, y + 2.4, x + c, y + 2.6], T.bone, { top: 5, rim: 0.5 });
    });
  };

  // Tail: a scorched rope with a barb of chain.
  const wag = beat * 3 + p.tail;
  sweep(
    s,
    (u) => [hip[0] - 7 - u * 22, hip[1] - 3 - Math.sin(u * 2.6) * (7 + wag) + u * u * 9],
    7,
    2.8,
    1.1,
    FUR,
    (u, [x, y], w) => {
      if (u > 0.3)
        s.carve([x - 1, y - w, x - 4, y - w - 3.4, x + 1.6, y - w], T.basalt, { as: 'ridge' });
    },
  );
  leg(true, true);
  leg(false, true);

  // Neck and head, seen from the one farthest away.
  const neck = (i: 0 | 1 | 2): void => {
    const deg = [p.a0, p.a1, p.a2][i];
    const jaw = [p.j0, p.j1, p.j2][i];
    const out = [p.r0, p.r1, p.r2][i];
    const fire = [p.f0, p.f1, p.f2][i];
    const [rx, ry] = NECKS[i];
    const from = turn(rx, ry);
    const q = (deg * Math.PI) / 180;
    const long = 13 + out;
    const to: P2 = [from[0] + Math.cos(q) * long, from[1] + Math.sin(q) * long];
    const bow: P2 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - 3];
    s.shaded(i === 0 ? -1 : 0, () => {
      haunch(s, from, bow, 9, 7.4, FUR, 3.4);
      haunch(s, bow, to, 7.2, 6, FUR, 3);
      for (let k = 0; k < 4; k++) {
        const u = k / 3;
        const [x, y] = [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u];
        s.at(x, y - 6, deg * 0.6, () => s.carve('-3,2 3,2 -5.6,-5.6', T.basalt, { as: 'ridge' }));
      }
      // Each has its own collar. Only the middle one is still shut.
      s.at(bow[0], bow[1], deg, () => {
        s.carve('-1.6,-8 1.6,-8 1.8,8 -1.4,8', T.iron, { rim: 0.9 });
        for (const y of [-6, 0, 6])
          s.carve([-1, y - 1.6, 4, y, -1, y + 1.6], T.iron, { as: 'ridge', top: 5 });
      });
      s.at(to[0], to[1], deg * 0.45 + jaw * -0.18, () => head(s, jaw, fire, i));
    });
  };
  neck(0);

  // Trunk: haunch, a waist with nothing in it, a chest like a barrel.
  const L = (x: number, y: number): P2 => turn(x, y);
  s.carve(
    [
      ...[...L(-9, 2), ...L(-8, -6), ...L(-1, -9.6), ...L(9, -8.6), ...L(18, -9.4)],
      ...[...L(28, -14), ...L(38, -14), ...L(45, -8), ...L(46, 2), ...L(41, 11), ...L(32, 14.6)],
      ...[...L(23, 11), ...L(15, 5.4), ...L(7, 5), ...L(0, 9), ...L(-6, 8)],
    ],
    FUR,
    { as: 'round', rim: 6 },
  );
  // Fire between the ribs, brighter with every breath.
  const hot = Math.max(p.f0, p.f1, p.f2);
  for (let i = 0; i < 7; i++) {
    const x = 19 + i * 3.3;
    const top = -8 + Math.abs(i - 3) * 0.5;
    const end = 9.4 - (i === 0 ? 5 : i === 1 ? 2 : 0) - (i > 5 ? 2 : 0);
    const c = EMBER[Math.min(3, (i % 2 ? 1 : 0) + (hot > 0.5 ? 1 : 0))];
    s.score([...L(x, top), ...L(x + 2, 1), ...L(x + 0.6, end)], c);
    s.score([...L(x + 0.5, top), ...L(x + 2.5, 1), ...L(x + 1.1, end)], EMBER[hot > 0.5 ? 2 : 0]);
    s.score([...L(x + 1.2, top), ...L(x + 3.2, 1), ...L(x + 1.8, end)], FUR[1]);
  }
  // Burnt mane along the spine.
  for (let i = 0; i < 13; i++) {
    const u = i / 12;
    const [x, y] = L(-4 + u * 44, -8.4 - Math.max(0, u - 0.45) * 9);
    const l = 4 + u * 5 + (i % 2) * 1.6;
    s.at(x, y, p.pitch - 24, () =>
      s.carve([-2.4, 1.6, 2.6, 1.6, -3.6, -l], T.basalt, { as: 'ridge' }),
    );
  }
  // The chain it broke, still bolted to its shoulders.
  s.carve([...L(27, -13), ...L(31, -13.4), ...L(34, 13), ...L(30, 14)], T.iron, { rim: 1 });
  for (let i = 0; i < 5; i++) s.dots(L(29.4 + i * 0.7, -10 + i * 5), T.iron[5]);
  for (let i = 0; i < 6; i++) {
    const [x, y] = L(32 - i * 2.6, 14 + i * 1.4 + Math.sin(i + t * TAU2) * 0.8);
    s.carve([x - 1.6, y - 0.9, x + 1.6, y - 0.9, x + 1.6, y + 1.1, x - 1.6, y + 1.1], T.iron, {
      lift: i % 2 ? 1 : -1,
      rim: 0.5,
    });
  }
  leg(true, false);
  leg(false, false);
  neck(1);
  neck(2);
}
const TAU2 = Math.PI * 2;

export const cerberus: Beast<Dog> = {
  frame: [176, 128, 78, 104],
  ink: 0x0a0708,
  back: [0xe87838, 0.5],
  rest,
  clips: clipsOf<Dog>(
    {
      idle: {
        n: 8,
        span: 1,
        loops: true,
        keys: [
          [0, {}],
          [0.5, { dy: 0.9, a0: -42, a1: -23, a2: 13, j2: 14 }],
          [1, {}],
        ],
      },
      walk: {
        n: 8,
        span: 1,
        loops: true,
        keys: [
          [0, { long: 9, high: 6, a1: -14 }],
          [0.5, { long: 9, high: 6, a1: -20, a2: 20, dy: -1.4, tail: 3 }],
          [1, { long: 9, high: 6, a1: -14 }],
        ],
      },
      hurt: {
        n: 2,
        span: 1,
        loops: true,
        keys: [
          [0, { pitch: -4, dx: -4, a0: -70, a1: -56, a2: -30, j0: 24, j1: 30, j2: 26, paw: 3 }],
          [1, { pitch: -5, dx: -5, a0: -64, a1: -50, a2: -26, j0: 20, j1: 26, j2: 30, paw: 3 }],
        ],
      },
    },
    {
      bites: {
        span: 44,
        n: 10,
        // Drawn back one behind the other, like arrows.
        warn: [
          [
            1,
            {
              dx: -6,
              dy: 4,
              pitch: 3,
              a0: -58,
              a1: -40,
              a2: -14,
              r0: -4,
              r1: -6,
              r2: -7,
              j0: 26,
              j1: 20,
              j2: 30,
              paw: 3,
            },
          ],
        ],
        hit: [
          [0.06, { dx: 0, a2: 8, r2: 12, j2: 4, a1: -44, r1: -6, j1: 28, a0: -58, j0: 26 }],
          [0.3, { dx: 2, a2: 18, r2: 2, a1: -40, r1: -7, j1: 34, a0: -58, j0: 28 }],
          [0.4, { dx: 5, a1: -4, r1: 18, j1: 4, a2: 24, a0: -60, r0: -6, j0: 34 }],
          [0.62, { dx: 6, a1: -14, r1: 4, a2: 22, a0: -56, r0: -6, j0: 38 }],
          [0.72, { dx: 10, a0: -6, r0: 30, j0: 4, a1: 0, a2: 26, pitch: 3 }],
          [1, { dx: 6, a0: -24, r0: 8 }],
        ],
      },
      pounce: {
        span: 34,
        warn: [
          [
            1,
            {
              dx: -9,
              dy: 8,
              pitch: 4,
              a0: -14,
              a1: 0,
              a2: 18,
              r0: -4,
              r1: -4,
              r2: -4,
              paw: 5,
              hind: -2,
              tail: 6,
            },
          ],
        ],
        hit: [
          [
            0.12,
            {
              dx: 2,
              dy: -4,
              pitch: -14,
              paw: 16,
              lift: 14,
              hind: -10,
              kick: 3,
              a0: -30,
              a1: -8,
              a2: 8,
              j0: 24,
              j1: 34,
              j2: 30,
              r1: 6,
            },
          ],
          [
            0.6,
            {
              dx: 4,
              dy: -4,
              pitch: 2,
              paw: 18,
              lift: 8,
              hind: -16,
              kick: 12,
              a0: -22,
              a1: 0,
              a2: 16,
              j0: 32,
              j1: 40,
              j2: 36,
              r1: 8,
              r2: 6,
            },
          ],
          [
            0.9,
            {
              dx: 6,
              dy: 5,
              pitch: 8,
              paw: 8,
              a0: -10,
              a1: 12,
              a2: 26,
              r0: 8,
              r1: 10,
              r2: 8,
              j0: 4,
              j1: 2,
              j2: 3,
            },
          ],
          [1, { dx: 4, dy: 4, pitch: 6, paw: 8, a1: 8, a2: 24 }],
        ],
      },
      ...Object.fromEntries(
        // One for each head that keeps its jaws shut: near, middle, far.
        ([0, 1, 2] as const).map((shut) => {
          const open = (out: number): Partial<Dog> => ({
            ...(shut === 0 ? { a2: 40, j2: 0, r2: -5 } : { a2: 12, j2: 40, r2: out, f2: 1 }),
            ...(shut === 1 ? { a1: 22, j1: 0, r1: -7 } : { a1: -26, j1: 40, r1: out, f1: 1 }),
            ...(shut === 2 ? { a0: 0, j0: 0, r0: -5 } : { a0: -62, j0: 40, r0: out + 4, f0: 1 }),
          });
          const drawn: Partial<Dog> = { ...open(-5), dx: -7, dy: 3, pitch: -4 };
          const act: Act<Dog> = {
            span: 12,
            n: 4,
            loops: true,
            warn: [
              [0.4, { ...drawn, f0: 0, f1: 0, f2: 0, j0: 8, j1: 8, j2: 8 }],
              [1, drawn],
            ],
            hit: [
              [0, { ...open(3), dx: 1 }],
              [0.5, { ...open(4), dx: 0, dy: 0.6 }],
              [1, { ...open(3), dx: 1 }],
            ],
          };
          return [`breath${shut}`, act];
        }),
      ),
      howl: {
        span: 30,
        warn: [[1, { dy: 3, pitch: 5, a0: 10, a1: 20, a2: 34, r1: -4 }]],
        hit: [
          [
            0.16,
            {
              pitch: -6,
              dy: 1,
              a0: -88,
              a1: -74,
              a2: -58,
              j0: 30,
              j1: 34,
              j2: 32,
              r0: 5,
              r1: 6,
              r2: 4,
              tail: -6,
            },
          ],
          [
            0.8,
            {
              pitch: -7,
              dy: 1,
              a0: -92,
              a1: -78,
              a2: -62,
              j0: 24,
              j1: 30,
              j2: 26,
              r0: 5,
              r1: 6,
              r2: 4,
              tail: -6,
            },
          ],
          [1, { a0: -60, a1: -40, a2: -20 }],
        ],
      },
      stamp: {
        span: 20,
        n: 6,
        loops: true,
        warn: [
          [
            1,
            {
              pitch: -26,
              dy: 4,
              paw: 8,
              lift: 26,
              a0: -30,
              a1: -6,
              a2: 14,
              j0: 16,
              j1: 20,
              j2: 18,
            },
          ],
        ],
        hit: [
          [0, { pitch: -20, dy: 4, paw: 8, lift: 20, a1: 0, a2: 20, j1: 24, j2: 20 }],
          [0.2, { pitch: 5, dy: 3, paw: 4, a0: -20, a1: 10, a2: 34, j1: 8 }],
          [0.55, { pitch: 3, dy: 2, paw: 4, a1: 4, a2: 26 }],
          [1, { pitch: -20, dy: 4, paw: 8, lift: 20, a1: 0, a2: 20, j1: 24, j2: 20 }],
        ],
      },
    },
  ),
  draw,
};
