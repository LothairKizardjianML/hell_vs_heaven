import type { Tones } from '../../art/carve';
import type { Brush, Line } from '../brush';
import { P } from '../palette';
import { clipsOf, joint, wave, type P2 } from './clips';
import { sail } from './dragon';
import { HORN, dice, lock, seams, shank, strut, teeth } from './hide';
import { creature, type Piece, type Stage } from './stage';

interface Stone {
  dx: number;
  dy: number;
  pitch: number;
  /** Angle of the wings above level, how far they are open, and how much they beat. */
  wing: number;
  span: number;
  beat: number;
  /** Where the hands and the feet are, from the middle of the feet. */
  hx: number;
  hy: number;
  fx: number;
  fy: number;
  head: number;
  jaw: number;
  tail: number;
  /** Turned back into a statue. */
  dead: number;
}

const rest: Stone = {
  ...{ dx: 0, dy: 0, pitch: 18, wing: 34, span: 1, beat: 26 },
  ...{ hx: 15, hy: -14, fx: -6, fy: -4, head: 0, jaw: 4, tail: 0, dead: 0 },
};

const SLATE: Tones = [0x0b0c0f, 0x1c1f24, 0x33373d, 0x52575b, 0x868b8a, 0xcfd0c4];
const PALE: Tones = [0x1a1713, 0x3e382f, 0x686054, 0x938a78, 0xc0b8a0, 0xf0ead4];

/** Marks of the chisel, lichen, and lines that the rain has washed. */
const hewn =
  (t: Tones, seed: number, n = 26) =>
  (b: Brush, o: Line): void =>
    b.within(o, () => {
      for (let i = 0; i < n; i++) {
        const [x, y] = [-10 + dice(i, seed) * 24, -10 + dice(i, seed + 4) * 26];
        const l = 0.6 + dice(i, seed + 7) * 1.6;
        b.stroke(
          `${x},${y} ${x + l},${y + l * 0.6}`,
          dice(i, seed + 2) < 0.5 ? t[0] : t[4],
          0.18,
          0.4,
        );
        if (i % 5 === 0)
          b.flat(
            `${x - 0.9},${y} ${x},${y - 0.7} ${x + 1},${y + 0.1} ${x + 0.2},${y + 0.8}`,
            P.moss[3],
            0.4,
          );
        if (i % 4 === 0)
          b.stroke(`${x},${y} ${x + 0.2},${y + 3} ${x - 0.1},${y + 6}`, t[0], 0.5, 0.25);
      }
    });

const TRUNK =
  '-7,4.4 -7.6,-3 -1.6,-9.4 5,-16.6 12.6,-20.6 19.6,-17.6 20.6,-9.4 15.6,-2 8,1.4 2,6.6 -3.4,7';

/** All pieces, cut from one kind of stone. */
function carved(t: Tones, dead: boolean): Record<string, Piece> {
  const eye = (b: Brush): void => {
    if (dead) return;
    b.glow(6.4, -1.8, 3.4, 0xffa030, 0.8);
    b.gem(6.5, -1.9, 0.56, P.ember);
  };
  return {
    trunk: {
      box: [-10, -24, 24, 10],
      paint(b) {
        b.form(TRUNK, t, { shade: 3.4, glint: 0.7, ink: 0.12 });
        hewn(t, 3, 60)(b, TRUNK);
        // A belly with nothing in it, and ribs cut deep.
        b.flat('3,-2 8,-7 13,-6 12,-2.4 7,.6', t[0], 0.7);
        for (let i = 0; i < 5; i++) {
          const o = `${3.6 + i * 2.5},${-13.4 - i * 1.1} ${8 + i * 2.3},${-9 - i} ${8.6 + i * 1.8},${-4.4 - i * 1.2}`;
          b.stroke(o, t[0], 1.1, 0.8);
          b.at(-0.5, -0.4, 0, () => b.stroke(o, t[4], 0.3, 0.7));
        }
        for (let i = 0; i < 7; i++) {
          const u = i / 6;
          const [x, y] = [-6 + u * 17, -4 - u * 15.6 - Math.sin(u * 3) * 0.8];
          b.form(`!${x - 1.4},${y + 1.6} !${x - 2.4},${y - 2.6} !${x + 1.4},${y - 0.2}`, t, {
            shade: 0.5,
            glint: 0.3,
            ink: 0.1,
          });
        }
        for (const o of ['-5,-1 1,-7 8,-14.6', '14,-18 17,-13 16.4,-7'])
          b.stroke(o, P.moss[2], 0.9, 0.5);
        if (dead)
          seams(
            b,
            ['-4,0 1,-5 0,-9 5,-13 4,-16', '8,-4 10,-10 15,-12 14.6,-17', '1,-5 6,-4'],
            P.ember,
            0.5,
          );
      },
    },
    thigh: shank(t, 9, 5.6, 2.8, hewn(t, 5)),
    shin: shank(t, 9.4, 3, 1.7, hewn(t, 6)),
    hock: shank(t, 6, 1.8, 1.5, hewn(t, 7)),
    upper: shank(t, 11, 4.6, 2.3, hewn(t, 8)),
    fore: shank(t, 11, 2.6, 1.9, hewn(t, 9)),
    talon: {
      box: [-6, -3, 8.6, 5],
      paint(b) {
        for (const [x, y] of [
          [-4.8, 2.6],
          [6.6, 1.8],
          [5.4, 3.6],
        ])
          b.form(`!-.8,-1.4 ${x * 0.5},-1 !${x},${y} ${x * 0.45},${y * 0.5} !.8,1.6`, t, {
            shade: 0.6,
            glint: 0.3,
            ink: 0.1,
          });
        b.form('-1.6,-1.4 1.4,-1.8 2.4,.4 1,2 -1.4,1.8', t, { shade: 0.6, glint: 0.2, ink: 0.08 });
      },
    },
    hand: {
      box: [-4, -4.4, 11, 5],
      paint(b) {
        for (const y of [-2.6, -0.4, 1.8]) {
          b.form(`!1,${y - 0.9} 5,${y - 0.6} !9.6,${y + 2} 5,${y + 0.9} !1,${y + 1.1}`, t, {
            shade: 0.5,
            glint: 0.3,
            ink: 0.1,
          });
        }
        const o = '-2.4,-2.6 2,-3.2 3.6,-.4 2.8,2.8 -2,2.9 -3,0';
        b.form(o, t, { shade: 1, glint: 0.3, ink: 0.1 });
      },
    },
    neck: shank(t, 8, 5, 4.4, hewn(t, 2)),
    tail: strut(t, 5, 2.2, 1.7),
    hook: {
      box: [-9, -6, 3, 6],
      paint: (b) =>
        b.form('!2,-1.4 -2,-2 !-8,-5 -4.6,0 !-8,4.6 -2,2 !2,1.4', t, {
          shade: 0.8,
          glint: 0.3,
          ink: 0.1,
        }),
    },
    arm: shank(t, 15, 3.2, 1.9, hewn(t, 4)),
    wrist: strut(t, 15, 2, 1.5),
    finger: strut(t, 26, 1.2, 0.4),
    claw: lock(t, 7, 1.2, 0.2),
    jaw: {
      box: [-5, -4, 13, 7],
      paint(b) {
        teeth(b, 0.4, 4, 9, 4, -2.2, t);
        const o = '!-3.4,-1.4 2,-.2 7,-.2 !11,1.6 7,4 2,4.6 !-2.6,3.8';
        b.form(o, t, { shade: 1.1, glint: 0.3, ink: 0.1 });
        hewn(t, 3, 10)(b, o);
      },
    },
    head: {
      box: [-24, -17, 17, 9],
      paint(b) {
        const h = (o: Line): void =>
          b.form(o, dead ? t : HORN, { shade: 1, glint: 0.36, ink: 0.1 });
        h('!2,-5 -3,-10 -11,-12.4 !-20,-7 -12,-9 -5,-6.4 !-1,-2.6');
        h('!5.6,-5 1.6,-10.6 -5,-14 !-13,-13 -6,-11.4 0,-7.6 !3,-4');
        for (const [x, y] of [
          [-4, -8.4],
          [-7.4, -9.8],
          [-11, -10.4],
        ])
          b.stroke(`${x + 0.8},${y - 1.8} ${x},${y} ${x + 0.3},${y + 1.8}`, HORN[0], 0.4, 0.8);
        // Ears like a bat, torn.
        b.form('!-1,-2 -6,-4 !-11,-4.6 !-8,-2.4 !-10,-.4 -5,1 !-1,2', t, {
          shade: 0.7,
          glint: 0.3,
          ink: 0.1,
        });
        const face =
          '!-5.4,3 -5.4,-3 -1.4,-7 4,-6.8 8,-4.8 11.4,-3.4 !14.8,-.4 !13.4,3.4 !11.4,1.4 7,1.8 !3,3.4 -1,3.8';
        b.form(face, t, { shade: 1.8, glint: 0.5, ink: 0.1 });
        hewn(t, 6, 24)(b, face);
        b.form('!1,-6 6,-6 !10.6,-3.4 7,-2.8 !2.4,-3.4', t, {
          shade: 0.5,
          glint: 0.3,
          lift: 0.6,
          ink: 0.08,
        });
        b.flat('3.8,-3.2 7.2,-3 8.6,-1.8 7,-.4 4.4,-.8', 0x050506);
        eye(b);
        b.stroke('8.4,-.6 10,.4 9.6,1.6', t[0], 0.3, 0.8);
        b.flat('!11.6,-1.6 !13,-1 !12.4,-.2', 0x050506);
        teeth(b, 1.2, 5.6, 10.6, 5, 2.4, t);
        // What dripped from its mouth for six hundred years.
        b.stroke('11,1.6 10.8,3.6 11,6.6', P.moss[3], 0.6, 0.8);
      },
    },
  };
}

const named = (tag: string, of: Record<string, Piece>): Record<string, Piece> =>
  Object.fromEntries(Object.entries(of).map(([k, v]) => [tag + k, v]));

function wing(s: Stage, k: string, at: P2, deg: number, open: number, t: Tones): void {
  s.at(at[0], at[1], 0, () => {
    const q = (-deg * Math.PI) / 180;
    const elbow: P2 = [-Math.cos(q) * 13 * open - 3, Math.sin(q) * 15 - 3];
    const a2 = q + 0.75 - open * 0.55;
    const wrist: P2 = [
      elbow[0] - Math.cos(a2) * 13 * open - 1,
      elbow[1] + Math.sin(a2) * 15 - 5 * open,
    ];
    const tips = [0, 1, 2, 3].map((i): P2 => {
      // Folded, they hang down along the arm.
      const b = Math.max(-1.62 + i * 0.05, a2 - 0.35 - i * (0.32 + open * 0.24));
      const l = (31 - i * 4) * (0.55 + open * 0.45);
      return [wrist[0] - Math.cos(b) * l * open - (1 - open) * 3, wrist[1] - Math.sin(b) * l];
    });
    sail(s, [[0, -3], elbow, wrist], tips, [0, 8], t);
    for (const p of tips) s.bone(`${k}finger`, wrist, p, 0.9);
    s.bone(`${k}wrist`, elbow, wrist);
    s.bone(`${k}arm`, [0, 0], elbow);
    s.put(`${k}claw`, wrist[0], wrist[1], 176, 0.9);
  });
}

function draw(s: Stage, p: Stone, t: number, now: number): void {
  const dead = p.dead > 0.5;
  const k = dead ? 'dead.' : '';
  const rock = dead ? PALE : SLATE;
  const breath = dead ? 0 : Math.sin(now * 2);
  const flap = p.beat * wave(t);
  const hip: P2 = [-7 + p.dx, -15 + p.dy];
  const q = (p.pitch * Math.PI) / 180;
  const turn = (x: number, y: number): P2 => [
    hip[0] + x * Math.cos(q) - y * Math.sin(q),
    hip[1] + x * Math.sin(q) + y * Math.cos(q),
  ];
  const chest = turn(12, -13);
  s.far(() => wing(s, k, [chest[0] + 2, chest[1] - 3], p.wing + flap + 8, p.span, rock));

  // Tail with a mason's hook at its end.
  const tail = (u: number): P2 => [
    hip[0] - 4 - u * 19,
    hip[1] +
      3 +
      Math.sin(u * 3 + p.tail * 0.1) * (5 + p.tail) +
      u * 4 +
      (dead ? 0 : Math.sin(now * 2.4 - u * 4) * u * 1.6),
  ];
  s.put(`${k}hook`, ...tail(1), -12, 0.9);
  for (let i = 5; i >= 0; i--) s.bone(`${k}tail`, tail(i / 6), tail((i + 1) / 6), 1.2 - i * 0.12);

  const leg = (far: boolean): void => {
    const top: P2 = [hip[0] + (far ? 4 : 0), hip[1] + 1];
    const foot: P2 = [p.fx + p.dx + (far ? 9 : 0), p.fy + (far ? -1 : 0)];
    const hock: P2 = [foot[0] - 3.6, foot[1] - 5];
    const knee = joint(top, hock, 9, 9.4, -1);
    s.far(() => {
      s.bone(`${k}hock`, hock, foot);
      s.bone(`${k}shin`, knee, hock);
      s.bone(`${k}thigh`, top, knee);
      s.put(`${k}talon`, ...foot);
    }, far);
  };
  const arm = (far: boolean): void => {
    const top: P2 = [chest[0] + (far ? 5 : -1), chest[1] + 1];
    const hand: P2 = [p.hx + p.dx + (far ? 5 : 0), p.hy + (far ? -3 : 0)];
    const elbow = joint(top, hand, 11, 11, 1);
    s.far(() => {
      s.bone(`${k}fore`, elbow, hand);
      s.bone(`${k}upper`, top, elbow);
      s.put(
        `${k}hand`,
        ...hand,
        (Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]) * 180) / Math.PI,
      );
    }, far);
  };
  arm(true);
  leg(true);
  s.put(`${k}trunk`, hip[0], hip[1], p.pitch, 1, 1 + breath * 0.012);
  leg(false);
  wing(s, k, [chest[0] - 3, chest[1] - 3], p.wing + flap, p.span, rock);
  const neck = turn(19, -17);
  s.at(neck[0], neck[1], p.head + breath, () => {
    s.bone(`${k}neck`, [-6, 6], [2, 0]);
    s.put(`${k}jaw`, 2, 2, p.jaw);
    s.put(`${k}head`);
  });
  arm(false);
}

const PIECES: Record<string, Piece> = {
  ...carved(SLATE, false),
  ...named('dead.', carved(PALE, true)),
};

const crouch: Partial<Stone> = {
  ...{ dy: 4, pitch: 6, wing: 58, span: 0.62, beat: 0, hx: 9, hy: -3, fx: -5, fy: -2.6 },
  ...{ head: 10, jaw: 2, tail: 3 },
};
const beat = (more: Partial<Stone>): Stone => ({ ...rest, ...more });

export const gargoyle = creature<Stone>({
  id: 'gargoyle',
  reach: 86,
  middle: 34,
  line: 0.12,
  ink: 0x060608,
  back: [0xe87838, 0.36],
  pieces: PIECES,
  rest,
  clips: clipsOf<Stone>(
    {
      idle: {
        span: 1,
        loops: true,
        keys: [
          [0, {}],
          [0.5, { dy: -1.6, fy: -6, hy: -16 }],
          [1, {}],
        ],
      },
      walk: {
        span: 1,
        loops: true,
        keys: [
          [0, { pitch: 30, fx: -14, fy: -7, hx: 10 }],
          [1, { pitch: 30, fx: -14, fy: -7, hx: 10 }],
        ],
      },
      hurt: {
        span: 1,
        loops: true,
        keys: [
          [
            0,
            { pitch: -14, wing: 60, beat: 12, head: -24, jaw: 30, hx: 16, hy: -26, fx: 2, fy: -4 },
          ],
          [
            1,
            { pitch: -14, wing: 60, beat: 12, head: -30, jaw: 26, hx: 16, hy: -26, fx: 2, fy: -4 },
          ],
        ],
      },
    },
    {
      perch: {
        span: 150,
        warn: [[1, { pitch: 4, wing: 62, beat: 0, head: -10, hx: 12, hy: -8, fx: -2 }]],
        hit: [
          [0.3, { ...crouch, wing: 50, span: 0.9 }],
          [0.4, { ...crouch, dead: 1 }],
          [0.9, { ...crouch, dead: 1 }],
          [1, { pitch: 0, wing: 66, beat: 0, head: -24, jaw: 34, hx: 18, hy: -26 }],
        ],
      },
      plunge: {
        span: 24,
        warn: [
          [0.6, { pitch: -10, wing: 66, head: 30, hx: 14, hy: -22 }],
          [
            1,
            { pitch: 40, wing: 84, span: 0.7, beat: 0, head: 34, hx: 14, hy: -4, fx: -14, fy: -14 },
          ],
        ],
        hit: [
          [
            0,
            {
              pitch: 58,
              dx: -2,
              wing: 88,
              span: 0.42,
              beat: 0,
              head: 12,
              jaw: 24,
              hx: 13,
              hy: 0,
              fx: -18,
              fy: -24,
            },
          ],
          [
            1,
            {
              pitch: 60,
              dx: -2,
              wing: 86,
              span: 0.4,
              beat: 0,
              head: 14,
              jaw: 26,
              hx: 13,
              hy: 1,
              fx: -18,
              fy: -25,
            },
          ],
        ],
      },
      rubble: {
        span: 18,
        loops: true,
        warn: [[1, { pitch: -30, wing: 58, head: -34, jaw: 20, hx: 13, hy: -44, fx: -6, fy: -2 }]],
        hit: [
          [0, { pitch: -34, head: -30, jaw: 12, hx: 14, hy: -46, fx: -8, fy: -2 }],
          [0.5, { pitch: -28, head: -34, jaw: 22, hx: 18, hy: -38, fx: -8, fy: -2 }],
          [1, { pitch: -34, head: -30, jaw: 12, hx: 14, hy: -46, fx: -8, fy: -2 }],
        ],
      },
      swoop: {
        span: 16,
        loops: true,
        warn: [
          [1, { pitch: -16, wing: 70, beat: 0, head: 16, jaw: 16, hx: 2, hy: -24, fx: 0, fy: -4 }],
        ],
        hit: [
          [
            0,
            {
              pitch: 44,
              dy: -2,
              wing: 14,
              beat: 5,
              head: -34,
              jaw: 28,
              hx: 25,
              hy: -8,
              fx: -24,
              fy: -12,
            },
          ],
          [
            1,
            {
              pitch: 44,
              dy: -2,
              wing: 14,
              beat: 5,
              head: -34,
              jaw: 28,
              hx: 25,
              hy: -8,
              fx: -24,
              fy: -12,
            },
          ],
        ],
      },
      gale: {
        span: 14,
        loops: true,
        warn: [
          [
            1,
            { pitch: -18, wing: 78, span: 1.1, beat: 0, head: 6, jaw: 14, hx: 8, hy: -14, fx: 3 },
          ],
        ],
        hit: [
          [
            0,
            beat({
              pitch: -10,
              wing: 26,
              span: 1.1,
              beat: 52,
              head: 0,
              jaw: 30,
              hx: 8,
              hy: -12,
              fx: 4,
            }),
          ],
          [
            1,
            beat({
              pitch: -10,
              wing: 26,
              span: 1.1,
              beat: 52,
              head: 0,
              jaw: 30,
              hx: 8,
              hy: -12,
              fx: 4,
            }),
          ],
        ],
      },
    },
  ),
  draw,
});
