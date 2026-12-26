import type { Tones } from '../../art/carve';
import type { Brush, Line } from '../brush';
import { P } from '../palette';
import { clipsOf, joint, tread, wave, type P2 } from './clips';
import { HORN, dice, lock, scales, seams, shank, strut, teeth } from './hide';
import { creature, type Piece, type Stage } from './stage';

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

/** Lava that cooled over something alive. */
const SCALE: Tones = [0x070506, 0x151011, 0x282020, 0x423633, 0x79665a, 0xc8b094];
const BELLY: Tones = [0x100a08, 0x2a1d17, 0x4a372a, 0x705742, 0xa68a68, 0xe0c89c];
const SKIN: Tones = [0x0b0506, 0x1f0d0e, 0x3a1716, 0x5c2620, 0x96503a, 0xd89468];

const scaly =
  (size: number, seed: number) =>
  (b: Brush, o: Line): void =>
    scales(b, o, SCALE, size, seed);

const TRUNK =
  '-15,4 -13,-9 0,-16 16,-15 32,-19 47,-20.4 60,-15.6 67,-4 63,9 50,18.4 32,18 16,12 2,12 -9,13';

const trunk: Piece = {
  box: [-20, -44, 72, 26],
  paint(b) {
    // What was buried with it: a sword, two stones, and the earth itself.
    b.at(31, -18, 21, () => {
      b.form('!-1.1,6 !-.9,-15 !.9,-15 !1.1,6', P.pale, {
        shade: 0.6,
        glint: 0.2,
        lift: -0.6,
        ink: 0.1,
      });
      b.form('!-4.6,-14.6 0,-15.4 !4.6,-14.6 !4.4,-16.2 0,-17 !-4.4,-16.2', P.tarnish, {
        shade: 0.4,
        ink: 0.1,
      });
      b.form('!-.7,-16.4 !.7,-16.4 !.6,-21.6 !-.6,-21.6', P.leather, { shade: 0.3, ink: 0.08 });
      b.gem(0, -22.6, 1, P.tarnish);
    });
    b.at(3, -14, -14, () => {
      const stone = '!-5,4 !-5.2,-9 -4.4,-14.4 0,-16.4 4.4,-14.4 !5.2,-9 !5,4';
      b.form(stone, P.slate, { shade: 1.8, glint: 0.5, lift: -0.5, ink: 0.12 });
      b.engrave('0,-13 0,-4', P.slate, 0.7);
      b.engrave('-2.8,-10 2.8,-10', P.slate, 0.7);
      b.stroke('!-5,-6 !-2,-3 !-3,0 !0,3', P.slate[0], 0.4, 0.9);
    });
    b.at(17, -15, 12, () => {
      b.form('!-3.8,4 !-3.8,-7 !-1.4,-9.4 !.4,-7.6 !2,-11 !3.8,-8 !3.8,4', P.slate, {
        shade: 1.3,
        glint: 0.4,
        lift: -0.6,
        ink: 0.12,
      });
      b.engrave('-1.6,-4.6 1.8,-4.8', P.slate, 0.4);
      b.engrave('-1.6,-2.6 1.8,-2.8', P.slate, 0.4);
    });
    b.form(TRUNK, SCALE, { shade: 7, glint: 1.3, ink: 0.14 });
    scales(
      b,
      '-15,4 -13,-9 0,-16 16,-15 32,-19 47,-20 60,-15 67,-4 62,4 40,7 18,6 0,7',
      SCALE,
      3.4,
      3,
    );
    // Ridge upon ridge of muscle over the shoulder and the hip.
    for (const [o, w] of [
      ['44,-18 52,-10 53,0 48,11', 3],
      ['56,-13 60,-5 58,5', 2],
      ['-4,-13 3,-5 2,4 -3,10', 2.6],
      ['24,-15 27,-6 25,5', 1.8],
    ] as const) {
      b.stroke(o, SCALE[0], w, 0.5);
      b.at(-w * 0.55, 0, 0, () => b.stroke(o, SCALE[4], w * 0.24, 0.5));
    }
    // Plates of the belly.
    for (let i = 0; i < 10; i++) {
      const x = 2 + i * 6;
      const y = 11.4 + Math.sin((i / 9) * Math.PI) * 5.6;
      b.form(
        `!${x - 3},${y - 4.6} ${x + 1},${y - 5.6} !${x + 4.6},${y - 5} ${x + 5},${y - 1} !${x + 3},${y + 2.6} ${x - 1},${y + 2.4} !${x - 3.4},${y + 1}`,
        BELLY,
        { shade: 1.6, glint: 0.4, ink: 0.12 },
      );
    }
    b.glow(38, 8, 24, 0xff5a14, 0.34);
    seams(
      b,
      [
        '8,-13 13,-6 9,0 15,6',
        '13,-6 19,-5 21,-1',
        '28,-16 25,-8 31,-2 28,5',
        '46,-18 44,-9 51,-3 47,5',
        '51,-3 58,-2 61,2',
        '-8,-6 -4,0 -7,5',
      ],
      P.ember,
      0.6,
    );
    // Moss and grass, for it slept long.
    for (let i = 0; i < 34; i++) {
      const x = -10 + dice(i, 3) * 40;
      const y = -12.6 - Math.sin(((x + 10) / 40) * Math.PI) * 4 + dice(i, 8) * 1.6;
      b.stroke(
        `${x},${y + 1.4} ${x + 0.4},${y - 1} ${x + (dice(i, 5) - 0.6) * 4},${y - 2 - dice(i, 6) * 3.4}`,
        P.moss[i % 3 ? 2 : 4],
        0.4,
        0.85,
      );
    }
  },
};

/** One length of its neck or its tail, heading right, laid over the one before. */
const ring = (fire: boolean): Piece => ({
  box: [-8, -17, 8, 12],
  paint(b) {
    b.form('!-1.6,-8.4 -5.4,-15.4 !-7.4,-16.4 0,-13 !2.8,-8.6', HORN, {
      shade: 0.8,
      glint: 0.3,
      ink: 0.1,
    });
    const o = '!3.4,-9 5,-3 5,4 !3.4,9.4 -1,9.6 !-4.6,8 -3.4,4 !-5.4,.6 -3.6,-3 !-4.8,-6.6 -1,-9.8';
    b.form(o, SCALE, { shade: 3, glint: 0.6, ink: 0.08 });
    scales(b, '3.4,-9 5,-3 5,5 -1,5 -4,2 -4,-6 -1,-9.8', SCALE, 2.8, 5);
    b.form('!4.4,4.6 !3.6,9.6 0,10 !-4.4,8.4 -3,6.4 !-3.4,4.4 1,5.4', BELLY, {
      shade: 1,
      glint: 0.3,
      ink: 0.1,
    });
    if (fire) seams(b, ['3.6,-4 1,-1.4 2.4,1.6 0,4'], P.ember, 0.4);
  },
});

const foot: Piece = {
  box: [-7.6, -7, 19, 4.6],
  paint(b) {
    for (const [x, l] of [
      [3.6, 6],
      [7, 6.4],
      [10, 6.6],
    ])
      b.form(
        `!${x - 1.4},-1.2 ${x + l * 0.6},-1 !${x + l},3 ${x + l * 0.4},1.6 !${x - 1},2.8`,
        HORN,
        { shade: 0.8, glint: 0.3, ink: 0.1 },
      );
    const o = '-5.4,-2 .6,-4.8 6,-3 11,-.4 !11.4,2.4 6,3.2 !-4.8,3.2 -6.2,1';
    b.form(o, SCALE, { shade: 1.8, glint: 0.4, ink: 0.1 });
    scales(b, o, SCALE, 1.9, 7);
    for (const x of [2.4, 6]) b.stroke(`${x},-2 ${x + 1.8},.4 ${x + 1.4},3`, SCALE[0], 0.5, 0.8);
  },
};

const jawPiece: Piece = {
  box: [-8, -6, 24, 12],
  paint(b) {
    b.flat('0,-2.4 18,-1 17,1 1,2', 0x240607);
    b.stroke('1,.6 8,-1 16,.2', P.oxblood[4], 1.6, 0.8);
    teeth(b, 1, 5, 18, 7, -3.2);
    for (const [x, y, l] of [
      [0, 5, 5],
      [5, 5.4, 4],
      [10, 4.8, 3],
    ])
      b.form(`!${x - 1.4},${y - 1} !${x - 3},${y + l} !${x + 1.6},${y - 0.6}`, HORN, {
        shade: 0.4,
        glint: 0.2,
        ink: 0.08,
      });
    const o = '!-6,-2 0,-.4 8,.6 16,.2 !21,1 !20.6,3 14,5.4 5,6.4 -2,6 !-6.4,3';
    b.form(o, SCALE, { shade: 2, glint: 0.4, ink: 0.12 });
    scales(b, o, SCALE, 2, 2);
  },
};

const headPiece: Piece = {
  box: [-34, -24, 27, 8],
  paint(b) {
    // A crown of horns, swept back. One of them is broken.
    const h = (o: Line, w = 0.5): void => b.form(o, HORN, { shade: 1.4, glint: w, ink: 0.12 });
    h('!-1,1 -9,1.4 !-15,5.6 -8,-1.8 !-1,-3');
    h('!-1,-2 -10,-3 !-20,1 -10,-6.6 !0,-6');
    h('!1,-6 -10,-9 -20,-15 !-31,-22.4 -18,-18 -8,-13 !5,-9.4');
    h('!5,-8.6 -2,-13.6 !-7,-17 !-6,-18.4 !-8,-20.4 0,-16.4 !8.6,-9.4');
    for (const [x, y] of [
      [-4, -9.4],
      [-8, -11.2],
      [-12, -13.2],
      [-16, -15.6],
    ])
      b.stroke(`${x + 1.4},${y - 2} ${x},${y} ${x + 0.6},${y + 2}`, HORN[0], 0.5, 0.8);
    const o =
      '!-9,3 -10,-3 -6,-8.4 1,-10.8 7,-9.6 11.6,-7.4 16,-6.8 !19.4,-8.4 22.4,-6 !24.6,-3 !23.8,.6 17,1 10,1.4 !4,4 -2,3.4';
    b.form(o, SCALE, { shade: 3, glint: 0.7, ink: 0.12 });
    scales(b, '-9,3 -10,-3 -6,-8.4 1,-10 5,-6 3,0 -2,3.4', SCALE, 2, 9);
    // Brow, cheek and the long bridge of the nose.
    b.form('!-1,-9 6,-9.4 !12.6,-5.6 8,-5.4 !3.4,-6.4', SCALE, {
      shade: 0.8,
      glint: 0.4,
      lift: 0.7,
      ink: 0.1,
    });
    b.stroke('11.6,-7 16,-6.2 21,-5.6', SCALE[5], 0.4, 0.7);
    b.stroke('9,-3 13,-1.4 18,-1.2 22,-1.8', SCALE[0], 0.7, 0.8);
    b.stroke('-6,-5 -1,-2 3,2.6', SCALE[0], 0.9, 0.7);
    b.flat('3.6,-5.6 6.6,-6 10,-4.4 8.4,-2.6 5,-2.8', 0x040203);
    b.glow(7, -4.2, 4, 0xff8a24, 0.7);
    b.gem(7.2, -4.3, 0.74, P.ember);
    b.stroke('7.3,-5.1 7.5,-4.3 7.2,-3.5', 0x000000, 0.3, 0.95);
    b.flat('!20.6,-4.6 !22.6,-4 !22,-2.4 !20.6,-3', 0x040203);
    seams(b, ['-7,-2 -4,-.4 -5,2', '13,-5 15,-3.4 17.6,-3.8'], P.ember, 0.3);
    teeth(b, 0.7, 7, 21, 8, 3.6);
    b.form('!20.6,.6 !22.2,6 !23.4,.2', P.bone, { shade: 0.4, glint: 0.2, ink: 0.08 });
  },
};

function wing(s: Stage, at: P2, deg: number, open: number, now: number): void {
  const q = (deg * Math.PI) / 180;
  s.at(at[0], at[1], 0, () => {
    const elbow: P2 = [-Math.cos(q) * (18 + open * 12), -Math.sin(q) * 30 - 4];
    const bend = q + 0.5 - open * 0.3;
    const wrist: P2 = [
      elbow[0] - Math.cos(bend) * (6 + open * 26),
      elbow[1] - Math.sin(bend) * 26 * (0.5 + open * 0.5) - 2,
    ];
    const tips = [0, 1, 2, 3].map((i): P2 => {
      const b = bend - 0.7 - i * (0.24 + open * 0.24) + Math.sin(now * 1.3 - i * 0.7) * 0.02;
      const l = (72 - i * 9) * (0.62 + open * 0.38);
      return [wrist[0] - Math.cos(b) * l * (0.62 + open * 0.38), wrist[1] - Math.sin(b) * l];
    });
    sail(s, [[2, -2], elbow, wrist], tips, [-26, 10], SKIN);
    tips.forEach((p) => s.bone('finger', wrist, p, 0.8));
    s.bone('wrist', elbow, wrist, 0.9);
    s.bone('arm', [2, 0], elbow, 1);
    s.put('hook', wrist[0], wrist[1], 176, 1);
  });
}

/** Skin between the fingers of a wing: it sags, and its hem is in rags. */
export function sail(
  s: Stage,
  arm: readonly P2[],
  tips: readonly P2[],
  root: P2,
  tones: Tones,
): void {
  const wrist = arm[arm.length - 1];
  const edge: P2[] = [...arm];
  const folds: [P2, P2][] = [];
  [...tips, root].forEach((p, i, all) => {
    const next = all[i + 1];
    edge.push(p);
    if (!next) return;
    const pull = (u: number, k: number): P2 => {
      const [x, y] = [p[0] + (next[0] - p[0]) * u, p[1] + (next[1] - p[1]) * u];
      return [x + (wrist[0] - x) * k, y + (wrist[1] - y) * k];
    };
    // Every second notch is a tear.
    for (let k = 1; k < 8; k++) {
      const u = k / 8;
      const sag = Math.sin(u * Math.PI) * 0.24;
      edge.push(pull(u, sag + (k % 2 ? 0.03 : -0.02) + dice(i * 9 + k, 4) * 0.07));
    }
    folds.push([pull(0.5, 0.9), pull(0.42, 0.26)], [pull(0.7, 0.8), pull(0.74, 0.22)]);
  });
  s.web({ edge, folds, tones, from: wrist });
}

const WING = {
  finger: strut(SCALE, 50, 1.9, 0.5),
  wrist: strut(SCALE, 26, 3.2, 2.4),
  arm: shank(SCALE, 30, 5.4, 2.8, scaly(2.4, 4)),
  hook: lock(HORN, 11, 1.8, 0.2),
};

function draw(s: Stage, p: Wyrm, t: number, now: number): void {
  const breath = Math.sin(now * 1.5);
  const flap = wave(t) * p.beat + breath * 1.6;
  const hip: P2 = [-32 + p.dx, -34 + p.dy];
  const q = (p.pitch * Math.PI) / 180;
  const L = (x: number, y: number): P2 => [
    hip[0] + x * Math.cos(q) - y * Math.sin(q),
    hip[1] + x * Math.sin(q) + y * Math.cos(q),
  ];
  const chest = L(52, -3);
  const wingAt = L(43, -17);
  s.far(() => wing(s, [wingAt[0] + 9, wingAt[1]], p.wing + flap + 6, p.span, now));

  const leg = (hind: boolean, far: boolean): void => {
    const root = hind ? hip : chest;
    const [fx, fy] = tread(t + (hind ? 0.5 : 0) + (far ? 0.5 : 0), p.long, p.high);
    const x0 = (hind ? -36 : 21) + (far ? 11 : 0);
    const end: P2 = [
      x0 + p.dx * 0.5 + fx + (hind ? -p.tuck * 12 : p.paw - p.tuck * 6),
      -3 + fy - (hind ? 0 : p.lift) - p.tuck * 13,
    ];
    s.far(() => {
      const top: P2 = [root[0] + (far ? 7 : 0), root[1] + 2];
      if (hind) {
        const hock: P2 = [end[0] - 6, end[1] - 11];
        const knee = joint(top, hock, 17, 15, -1);
        s.bone('hock', hock, end, 1);
        s.bone('shin', knee, hock, 1);
        s.bone('thigh', top, knee, 1);
      } else {
        const elbow = joint(top, end, 18, 17, 1);
        s.bone('fore', elbow, end, 1);
        s.put('hook', elbow[0] - 1, elbow[1], 70, 0.9);
        s.bone('upper', top, elbow, 1);
      }
      s.put('foot', end[0], end[1], p.tuck * 40);
    }, far);
  };

  // Tail: it drags a length of the grave with it.
  const base = L(-6, 0);
  const tip: P2 = [hip[0] + p.tx, hip[1] + p.ty];
  const tail = (u: number): P2 => {
    const v = 1 - u;
    const c: P2 = [base[0] - 30, base[1] + 22 + breath * 1.4];
    const sway = Math.sin(now * 1.7 - u * 4) * u * 1.8;
    return [
      v * v * base[0] + 2 * u * v * c[0] + u * u * tip[0],
      v * v * base[1] + 2 * u * v * c[1] + u * u * tip[1] + sway,
    ];
  };
  const back = (u: number): P2 => tail(1 - u);
  s.put('barb', ...tail(1), 0, 1);
  s.row('ring', back, 19, (u) => 0.2 + u * 1.12);
  leg(true, true);
  leg(false, true);
  s.put('trunk', hip[0], hip[1], p.pitch, 1, 1 + breath * 0.01);

  // Neck: from the chest up into an S, the skull at the end of it.
  const from = L(56, -7);
  const to: P2 = [p.hx + p.dx, p.hy + p.dy + breath * 0.7];
  const neck = (u: number): P2 => {
    const v = 1 - u;
    const a: P2 = [from[0] + 17, from[1] + 2];
    const b: P2 = [to[0] - 22, to[1] - 3];
    const [k0, k1, k2, k3] = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
    return [
      k0 * from[0] + k1 * a[0] + k2 * b[0] + k3 * (to[0] - 4),
      k0 * from[1] + k1 * a[1] + k2 * b[1] + k3 * to[1],
    ];
  };
  s.row(p.fire > 0.3 ? 'hot' : 'ring', neck, 15, (u) => 1.42 - u * 0.62);
  s.at(to[0], to[1], p.head, () => {
    s.put('jaw', 3, 3, p.jaw);
    if (p.fire > 0.1) s.glow(14, 1, 16 + p.fire * 10, 0xff8a24, p.fire);
    s.put('head');
  });
  if (p.fire > 0.1) s.glow(...neck(0.6), 22, 0xff5a14, p.fire * 0.5);
  leg(true, false);
  leg(false, false);
  wing(s, wingAt, p.wing + flap, p.span, now);
}

const PIECES: Record<string, Piece> = {
  ...WING,
  trunk,
  ring: ring(false),
  hot: ring(true),
  foot,
  jaw: jawPiece,
  head: headPiece,
  thigh: shank(SCALE, 17, 12, 5, scaly(3, 1), 0.36),
  shin: shank(SCALE, 15, 5.4, 3, scaly(2.4, 2)),
  hock: shank(SCALE, 11, 3.2, 3, scaly(2, 3)),
  upper: shank(SCALE, 18, 10.4, 4.6, scaly(2.8, 5), 0.34),
  fore: shank(SCALE, 17, 5, 3.4, scaly(2.2, 6)),
  barb: {
    box: [-16, -10, 6, 9],
    paint(b) {
      b.form('!4,-1.6 -3,-4 !-9,-9 -8,-4 !-15,-3 -8,-.4 !-13,5 -6,2.6 !-3,7 -1,2 !4,1.6', HORN, {
        shade: 1.2,
        glint: 0.4,
        ink: 0.12,
      });
    },
  },
};

const air: Partial<Wyrm> = {
  ...{ tuck: 1, pitch: -8, wing: 28, span: 1, beat: 34, hx: 60, hy: -60, head: 10 },
  ...{ tx: -78, ty: 10, dy: -4 },
};

export const dragon = creature<Wyrm>({
  id: 'dragon',
  reach: 178,
  middle: 70,
  line: 0.12,
  ink: 0x050304,
  back: [0xf08038, 0.4],
  pieces: PIECES,
  rest,
  clips: clipsOf<Wyrm>(
    {
      idle: {
        span: 1,
        loops: true,
        keys: [
          [0, {}],
          [0.5, { dy: 1.2, hy: -62, head: 17, wing: 33, ty: 28 }],
          [1, {}],
        ],
      },
      walk: {
        span: 1,
        loops: true,
        keys: [
          [0, { long: 10, high: 6 }],
          [0.5, { long: 10, high: 6, hx: 53, hy: -62, dy: 1 }],
          [1, { long: 10, high: 6 }],
        ],
      },
      hurt: {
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
});
