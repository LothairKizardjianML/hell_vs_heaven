import { clipsOf, joint, tread, wave, type Act, type P2 } from './clips';
import { FUR, dice, fur, lock, seams, shank, teeth } from './hide';
import { creature, type Piece, type Stage } from './stage';
import { along, type Brush, type Line } from '../brush';
import { P } from '../palette';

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

/** Where the three necks leave the chest: far, middle, near. */
const NECKS: readonly P2[] = [
  [36, -12],
  [40, -8],
  [38, 1],
];

const hairy =
  (seed: number, n = 70) =>
  (b: Brush, o: Line): void =>
    fur(b, o, FUR, { n, deg: 96, long: 2.2, seed, spread: 40, w: 0.2 });

const TRUNK =
  '-9.4,2 -9,-5 -2.6,-9.6 7,-8 17,-9.4 27,-13.8 37,-14.6 44.4,-9.6 47,0 43.4,9.4 35.6,14.8 28,12.4 19.6,6 11.4,2.8 5,5.4 -.6,9.6 -6.4,8';

/** The body of a hound that starved and burned and got up again. */
export const trunk: Piece = {
  box: [-12, -18, 50, 18],
  paint(b) {
    b.form(TRUNK, FUR, { shade: 5, glint: 1, ink: 0.12 });
    b.glow(33, 2, 13, 0xff6a1c, 0.5);
    // Ribs, and the furnace between them.
    b.within(TRUNK, () => {
      for (let i = 0; i < 8; i++) {
        const x = 17.4 + i * 3.3;
        const [top, end] = [-8.6 - i * 0.3, 5.4 + Math.min(i, 5) * 1.5 - Math.max(0, i - 5) * 2];
        const o = `${x},${top} ${x + 2.7},${top * 0.2} ${x + 2.4},${end * 0.55} ${x - 0.6},${end}`;
        b.stroke(o, 0x000000, 1.7, 0.85);
        b.stroke(o, P.ember[1], 1, 0.9);
        b.stroke(o, P.ember[2], 0.56, 0.9);
        b.stroke(o, P.ember[4], 0.2, 0.8);
        b.at(-1.3, 0, 0, () => {
          b.stroke(o, FUR[3], 1, 0.8);
          b.stroke(o, FUR[5], 0.24, 0.6);
        });
      }
    });
    fur(b, '-9,2 -8,-6 -1,-9.4 9,-7 11,0 4,5 -1,9 -6,8', FUR, {
      n: 130,
      deg: 150,
      long: 3,
      seed: 3,
    });
    fur(b, '30,-14 40,-14 46,-6 46,6 38,14 34,4 36,-6', FUR, {
      n: 150,
      deg: 130,
      long: 3.4,
      seed: 5,
    });
    fur(b, TRUNK, FUR, { n: 120, deg: 168, long: 2.4, seed: 8, w: 0.16 });
    // The spine stands out like a row of knuckles.
    for (let i = 0; i < 11; i++) {
      const [x, y] = along('-6,-7.6 7,-6.8 17,-8 27,-12.2 36,-13', 3)[i + 1];
      b.stroke(`${x - 1.4},${y + 0.6} ${x},${y - 0.5} ${x + 1.4},${y + 0.5}`, FUR[4], 0.6, 0.7);
      b.stroke(`${x + 1.5},${y - 0.4} ${x + 1.3},${y + 1.6}`, FUR[0], 0.5, 0.8);
    }
    seams(b, ['-6,-2 -3,.6 -4,4 -1,6.6', '-3,.6 1,-.8 3,1', '39,3 42,5.4 40.6,8.6'], P.ember, 0.36);
    // Iron that it broke out of, still bolted on.
    b.form('!25.6,-13.4 !30,-14.4 34.4,0 !33.4,14.6 !29,13.6 30,0', P.scorched, {
      shade: 1.4,
      glint: 0.4,
      ink: 0.12,
    });
    for (const [x, y] of [
      [28.4, -11.4],
      [31.4, -4],
      [32, 3.6],
      [31.2, 11],
    ])
      b.gem(x, y, 0.55, P.scorched, P.scorched);
  },
};

/** Shaggy hair around a neck, which points to the right. */
export const ruff = (seed: number): Piece => ({
  box: [-9, -10.6, 5.4, 10.6],
  clean: true,
  paint(b) {
    const n = 8;
    const locks: string[] = [];
    for (let i = 0; i <= n; i++) {
      const y = -7.6 + (15.2 * i) / n;
      const back = -4.6 - dice(i, seed) * 3.6 - Math.sin((i / n) * Math.PI) * 0.6;
      locks.push(`!${back},${y * 1.18 + 0.8}`, `!${-1.6},${y + 1}`);
    }
    const o = `2.6,7.4 ${locks.slice().reverse().join(' ')} 2.4,-7.6 4,-3 4,3`;
    b.form(o, FUR, { shade: 1.6, glint: 0.4, ink: 0.1 });
    fur(b, o, FUR, { n: 90, deg: 180, long: 3.6, seed: seed + 2, spread: 30, w: 0.3 });
  },
});

export const paw: Piece = {
  box: [-5, -4.4, 11, 3.4],
  paint(b) {
    for (const x of [3, 5.2, 7.2])
      b.form(`!${x - 0.8},.2 ${x + 1},.1 !${x + 3},2.6 !${x - 0.4},2.5`, P.horn, {
        shade: 0.4,
        glint: 0.2,
        ink: 0.08,
      });
    b.form('-3.4,-1.4 .6,-3.2 4,-1.9 7,.4 !7.4,2.2 4,2.7 !-3.2,2.7 -3.8,.6', FUR, {
      shade: 1.2,
      glint: 0.3,
      ink: 0.1,
    });
    fur(b, '-3.4,-1.4 .6,-3.2 4,-1.9 7,.4 7.4,2.2 4,2.7 -3.2,2.7', FUR, {
      n: 40,
      deg: 40,
      long: 1.6,
      seed: 4,
      w: 0.18,
    });
    for (const x of [1.8, 4, 5.9])
      b.stroke(`${x},-.6 ${x + 0.9},.8 ${x + 0.6},2.4`, FUR[0], 0.34, 0.8);
  },
};

/** A wolf's skull, bare to the ears, with the hide burnt back around it. */
export const wolfHead = (kind: 0 | 1 | 2): Piece => ({
  box: [-12, -16.4, 20.6, 9],
  paint(b) {
    const ear = (o: string, inner: string): void => {
      b.form(o, FUR, { shade: 0.9, glint: 0.3, ink: 0.1 });
      b.flat(inner, FUR[0], 0.8);
    };
    ear(
      kind === 1
        ? '!-2.6,-4 -6.4,-8 !-7.4,-10 !-5.4,-9.6 !-5.6,-11.6 -1,-8 !2,-5'
        : '!-2.6,-4 -6.6,-9 !-9.4,-14.6 -2.6,-11 !2,-5.4',
      '-3,-5.6 -6,-9 -7,-11.6 -2.6,-8.6',
    );
    // Cheeks and brow of hair.
    const cheek =
      '!2.6,-7 -2.4,-8.4 -6.4,-5.4 !-9.6,-3.4 !-7.4,-1.6 !-10.4,1.6 !-7,2 !-8.6,5.8 !-4.6,4.6 !-4.4,8 !-.6,4.4 3.6,3.4 6,0';
    b.form(cheek, FUR, { shade: 2, glint: 0.5, ink: 0.1 });
    fur(b, cheek, FUR, { n: 110, deg: 172, long: 3.4, seed: kind + 3, spread: 50, w: 0.26 });
    // Skull.
    const bone =
      '!-1.4,-4.6 .8,-7.4 4.4,-7.6 8,-5.6 12,-4.2 16.6,-3.2 !18.8,-1.4 !18.4,.6 !15.4,1.2 11,.9 7,1.9 !3.4,2.8 1.4,.6 !2,-1.6';
    b.form(bone, P.bone, { shade: 2, glint: 0.5, lift: -0.9, ink: 0.1 });
    b.veil(bone, 0x120604, 0.8, [9, -2], [-2, -1]);
    b.flat('4.2,-5 6.6,-5.2 9.2,-4 8.8,-2 6.4,-1.4 4.4,-2.6', 0x050303);
    b.glow(6.8, -3.2, 3.4, 0xff7a24, 0.8);
    b.gem(7, -3.2, 0.62, P.ember);
    b.flat('!16.8,-2.6 !18.4,-1.9 !17.4,-.7 !16.2,-1.2', 0x050303);
    b.stroke('8.8,-5.4 12,-3.9 16.4,-3', P.bone[5], 0.24, 0.8);
    b.stroke('9.4,-1.6 12,-1.4 15.6,-1.4', P.bone[0], 0.3, 0.8);
    b.stroke('2.6,-6.6 3.8,-4.4 3,-2', P.bone[0], 0.3, 0.8);
    for (const o of ['10,-4.4 11,-3 10.4,-1.8', '13,-3.6 13.8,-2.6'])
      b.stroke(o, P.bone[0], 0.16, 0.8);
    teeth(b, 0.7, 8, 14.4, 6, 1.9);
    b.form('!14.8,.5 !16,5.4 !17,.4', P.bone, { shade: 0.3, glint: 0.14, ink: 0.06 });
    b.form('!5.8,1.6 !6.4,3.6 !7.6,1.4', P.bone, { shade: 0.2, glint: 0.1, ink: 0.06 });
    ear(
      kind === 0
        ? '!0,-6 -1.8,-10 !-2.6,-12.4 1.6,-10.4 !4.6,-6.8'
        : '!0,-6 -2,-11 !-2.6,-16 2.6,-11.6 !4.6,-6.8',
      '1,-6.8 -.4,-10 -.8,-12 2,-9.8',
    );
    if (kind === 1) {
      // Something once laid its face open.
      b.stroke('9.4,-6.4 10.8,-3 12.6,1', 0x000000, 0.7, 0.8);
      b.stroke('9.4,-6.4 10.8,-3 12.6,1', P.ember[2], 0.26, 0.9);
    }
    if (kind === 2)
      // The oldest wears what is left of a crown.
      b.form(
        '!-1.6,-5.4 3.6,-7 !9,-5 !9.4,-7.4 !7.4,-6.8 !7.2,-10.4 !5.2,-7.8 !3.8,-12 !2.2,-8.2 !-.4,-11 !-.4,-7.6 !-2.8,-8.4',
        P.tarnish,
        { shade: 0.7, glint: 0.3, ink: 0.1 },
      );
  },
});

export const wolfJaw: Piece = {
  box: [-4, -4.6, 13, 6.6],
  paint(b) {
    b.flat('0,-1.8 9.4,-1 9,1 1,1.6', 0x2a0806);
    teeth(b, 0.6, 3.4, 8.6, 5, -1.8);
    b.form('!8.6,1.2 !9.8,-3.6 !11,1', P.bone, { shade: 0.3, glint: 0.14, ink: 0.06 });
    b.form('!-1.4,-1 1.6,-.2 6,.4 10.6,.4 !11.6,1.6 !10.4,3.2 5,3.4 1,3.6 !-1.6,2.4', P.bone, {
      shade: 1,
      glint: 0.26,
      lift: -1,
      ink: 0.1,
    });
    const chin = '!-2.8,-1 1,.8 4.6,1.8 !5.4,3.4 !2.6,4 !2.6,6 !0,4.4 !-2.4,5.4 !-3.2,2';
    b.form(chin, FUR, { shade: 0.9, glint: 0.3, ink: 0.1 });
    fur(b, chin, FUR, { n: 34, deg: 130, long: 2, seed: 6 });
  },
};

export const collar: Piece = {
  box: [-5, -12.6, 5, 12.6],
  paint(b) {
    for (const y of [-9, -4.6, 0, 4.6, 9])
      b.form(`!-.8,${y - 1.2} !4.6,${y} !-.8,${y + 1.2}`, P.scorched, {
        shade: 0.4,
        glint: 0.2,
        ink: 0.08,
      });
    b.form('!-1.8,-9.4 0,-9.9 !1.8,-9.4 2.4,0 !1.8,9.4 0,9.9 !-1.8,9.4 -1.3,0', P.scorched, {
      shade: 0.9,
      glint: 0.4,
      ink: 0.12,
    });
    b.stroke('-.9,-8.8 -.4,0 -.9,8.8', P.scorched[4], 0.22, 0.7);
  },
};

export const link: Piece = {
  box: [-2.6, -1.8, 2.6, 1.8],
  paint(b) {
    b.stroke('-1.8,0 -1.2,-1 1.2,-1 1.8,0', P.scorched[4], 0.66, 1, 0.9);
    b.stroke('-1.8,0 -1.2,1 1.2,1 1.8,0', P.scorched[2], 0.66, 1, 0.9);
  },
};

/** What all hounds of the pit are made of. */
export const HOUND: Record<string, Piece> = {
  trunk,
  thigh: shank(FUR, 11, 7.6, 3.1, hairy(1, 120), 0.36),
  shin: shank(FUR, 11, 3.4, 1.7, hairy(2, 50)),
  hock: shank(FUR, 10, 1.9, 1.6, hairy(3, 24)),
  upper: shank(FUR, 12.4, 6.4, 2.8, hairy(4, 110)),
  fore: shank(FUR, 13, 2.8, 1.9, hairy(5, 50)),
  paw,
  neck: shank(FUR, 13, 8, 6, hairy(6, 90)),
  ruff0: ruff(2),
  ruff1: ruff(11),
  tail: lock(FUR, 7, 2, 0.24),
  tuft0: lock(P.soot, 8.6, 1.7, 0.4),
  tuft1: lock(FUR, 7, 1.5, 0.5),
  collar,
  link,
  jaw: wolfJaw,
};

/** Three joints of a hind leg, from the hip to the paw. */
export function hindLeg(s: Stage, top: P2, foot: P2, k = 1): void {
  const hock: P2 = [foot[0] - 5 * k, foot[1] - 9.4 * k];
  const knee = joint(top, hock, 11 * k, 11 * k, -1);
  s.bone('hock', hock, [foot[0], foot[1] - 0.6 * k], k);
  s.bone('shin', knee, hock, k);
  s.bone('thigh', top, knee, k);
  s.put('paw', foot[0], foot[1], 0, k * 0.9);
}
export function foreLeg(s: Stage, top: P2, foot: P2, k = 1): void {
  const elbow = joint(top, [foot[0], foot[1] - 2 * k], 12.4 * k, 13 * k, 1);
  s.bone('fore', elbow, [foot[0], foot[1] - 1.4 * k], k);
  s.bone('upper', top, elbow, k);
  s.put('paw', foot[0], foot[1], 0, k);
}

/** A mane that never stops moving, as if in the draught of a fire. */
export function mane(
  s: Stage,
  at: (u: number) => P2,
  n: number,
  now: number,
  lean: number,
  long: (u: number) => number,
): void {
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const [x, y] = at(u);
    const sway = Math.sin(now * 2.3 + i * 0.8) * 7;
    s.put(
      i % 2 ? 'tuft0' : 'tuft1',
      x,
      y,
      118 + lean + sway + dice(i, 3) * 24,
      0.9,
      long(u) * (0.8 + dice(i, 7) * 0.5),
    );
  }
}

function draw(s: Stage, p: Dog, t: number, now: number): void {
  const breath = Math.sin(now * 2.4);
  const hip: P2 = [-21 + p.dx, -28 + p.dy];
  const rad = (p.pitch * Math.PI) / 180;
  const L = (x: number, y: number): P2 => [
    hip[0] + x * Math.cos(rad) - y * Math.sin(rad),
    hip[1] + x * Math.sin(rad) + y * Math.cos(rad),
  ];
  const chest = L(36, -3);
  const leg = (hind: boolean, far: boolean): void => {
    const root = hind ? hip : chest;
    const gap = hind ? 0.5 - p.pair * 0.06 : 0;
    const [fx, fy] = tread(t + gap + (far ? 0.5 - p.pair * 0.38 : 0), p.long, p.high);
    const foot: P2 = hind
      ? [-24 + p.dx * 0.6 + fx + p.hind + (far ? 7 : 0), -2.6 + fy - p.kick]
      : [15 + p.dx * 0.6 + fx + p.paw + (far ? 7 : 0), -2.6 + fy - p.lift];
    s.far(() => {
      const top: P2 = [root[0] + (far ? 5 : 0), root[1] + (hind ? 2 : 4)];
      if (hind) hindLeg(s, top, foot);
      else foreLeg(s, top, foot);
    }, far);
  };

  // Tail: a scorched rope that never hangs still.
  const wag = wave(t) * 2 + breath * 2 + p.tail;
  const tail = (u: number): P2 => [
    hip[0] - 6 - u * 24,
    hip[1] - 4 - Math.sin(u * 2.6) * (6 + wag) + u * u * 11 + Math.sin(now * 3 - u * 5) * u * 1.6,
  ];
  for (let i = 8; i >= 0; i--) {
    const [a, b] = [tail(i / 9), tail((i + 1.8) / 9)];
    s.bone('tail', a, b, 1.15 - i * 0.07);
  }
  leg(true, true);
  leg(false, true);

  const neck = (i: 0 | 1 | 2): void => {
    const deg = [p.a0, p.a1, p.a2][i] + Math.sin(now * 1.9 + i * 2.1) * 1.6;
    const jaw = [p.j0, p.j1, p.j2][i];
    const fire = [p.f0, p.f1, p.f2][i];
    const from = L(...NECKS[i]);
    const q = (deg * Math.PI) / 180;
    const long = 13 + [p.r0, p.r1, p.r2][i];
    const to: P2 = [from[0] + Math.cos(q) * long, from[1] + Math.sin(q) * long];
    s.far(() => {
      s.bone('neck', [from[0] - Math.cos(q) * 4, from[1] - Math.sin(q) * 4], to, 1);
      // The mane is as long as the neck is stretched.
      const n = Math.max(3, Math.round(long / 4.2));
      for (let k = 0; k < n; k++) {
        const u = (k + 0.2) / n;
        const [x, y] = [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u];
        s.put(
          k % 2 ? 'ruff1' : 'ruff0',
          x,
          y,
          deg + Math.sin(now * 2.6 + k + i) * 3,
          1.06 - u * 0.12,
        );
      }
      const mid: P2 = [(from[0] + to[0]) / 2 + 1, (from[1] + to[1]) / 2];
      s.put('collar', mid[0], mid[1], deg, 0.86);
      s.at(to[0], to[1], deg * 0.45 - jaw * 0.18, () => {
        s.put('jaw', 5, 0.8, jaw);
        if (fire > 0.1) s.glow(9, 1, 9 + fire * 5, 0xff8a24, fire);
        s.put(`head${i}`);
      });
    }, i === 0);
  };
  neck(0);
  s.put('trunk', hip[0], hip[1], p.pitch, 1, 1 + breath * 0.012);
  const hot = Math.max(p.f0, p.f1, p.f2);
  s.glow(...L(33, 1), 15, 0xff6a1c, 0.16 + breath * 0.04 + hot * 0.4);
  mane(
    s,
    (u) => L(-4 + u * 45, -7.6 - Math.max(0, u - 0.4) * 9),
    15,
    now,
    p.pitch,
    (u) => 0.55 + u * 0.6,
  );
  // The chain that it dragged out of the gate.
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const [x, y] = L(31 - u * 17, 13 + Math.sin(u * Math.PI) * 6.4 - u * 7);
    s.put('link', x, y + Math.sin(now * 2.2 + i) * 0.3, (i % 2 ? 14 : -12) + 24 - u * 60, 0.9);
  }
  leg(true, false);
  leg(false, false);
  neck(1);
  neck(2);
}

export const cerberus = creature<Dog>({
  id: 'cerberus',
  reach: 122,
  middle: 36,
  line: 0.12,
  ink: 0x040303,
  back: [0xe87838, 0.4],
  pieces: { ...HOUND, head0: wolfHead(0), head1: wolfHead(1), head2: wolfHead(2) },
  rest,
  clips: clipsOf<Dog>(
    {
      idle: {
        span: 1,
        loops: true,
        keys: [
          [0, {}],
          [0.5, { dy: 0.9, a0: -42, a1: -23, a2: 13, j2: 14 }],
          [1, {}],
        ],
      },
      walk: {
        span: 1,
        loops: true,
        keys: [
          [0, { long: 9, high: 6, a1: -14 }],
          [0.5, { long: 9, high: 6, a1: -20, a2: 20, dy: -1.4, tail: 3 }],
          [1, { long: 9, high: 6, a1: -14 }],
        ],
      },
      hurt: {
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
});
