import { clipsOf, haunch, joint, wave, type Beast, type P2 } from './pose';
import type { Slab, Tones } from '../carve';
import { limb } from '../paint';
import { T } from '../tones';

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
const SLATE: Tones = [0x101116, 0x1f2229, 0x363b43, 0x565d63, 0x80878a, 0xb9bdb2];

/** One wing: an arm, three long fingers, and a web of stone that has lost pieces. */
function wing(s: Slab, at: P2, deg: number, open: number, t: Tones): void {
  s.at(at[0], at[1], 0, () => {
    const q = (-deg * Math.PI) / 180;
    const elbow: P2 = [-Math.cos(q) * 13 * open - 3, Math.sin(q) * 15 - 3];
    const a2 = q + 0.75 - open * 0.55;
    const wrist: P2 = [
      elbow[0] - Math.cos(a2) * 13 * open - 1,
      elbow[1] + Math.sin(a2) * 15 - 5 * open,
    ];
    const tips = [0, 1, 2, 3].map((i): P2 => {
      const b = a2 - 0.35 - i * (0.32 + open * 0.24);
      const l = (31 - i * 4) * (0.55 + open * 0.45);
      return [
        wrist[0] - Math.cos(b) * l * open - (1 - open) * 3,
        wrist[1] - Math.sin(b) * l * (open > 0.5 ? 1 : -1),
      ];
    });
    const root: P2 = [0, 8];
    // The web, hung between the fingers in scallops.
    const edge: number[] = [];
    [...tips, root].forEach((p, i, all) => {
      const next = all[i + 1];
      edge.push(...p);
      if (next)
        edge.push(
          (p[0] + next[0]) / 2 + (wrist[0] - (p[0] + next[0]) / 2) * 0.24,
          (p[1] + next[1]) / 2 + (wrist[1] - (p[1] + next[1]) / 2) * 0.24,
        );
    });
    s.carve([0, -3, ...elbow, ...wrist, ...edge], t, { as: 'bevel', rim: 1.6, lift: -1, top: 3 });
    tips.forEach((p, i) => {
      limb(s, ...wrist, ...p, 1.2, 0.5, t, 0.7);
      if (i < 3)
        s.score(
          [(wrist[0] + p[0]) / 2, (wrist[1] + p[1]) / 2 + 2, p[0] * 0.8, p[1] * 0.8 + 4],
          t[1],
        );
    });
    limb(s, 0, 0, ...elbow, 3.2, 2.2, t, 1.4);
    limb(s, ...elbow, ...wrist, 2.3, 1.7, t, 1.2);
    s.carve(
      [wrist[0] - 1, wrist[1] + 1, wrist[0] + 1, wrist[1] - 6, wrist[0] + 2, wrist[1] + 1],
      t,
      { as: 'ridge', top: 5 },
    );
    // A bite out of the masonry.
    const [hx, hy] = [(tips[1][0] + tips[2][0]) / 2, (tips[1][1] + tips[2][1]) / 2];
    s.gouge([hx - 1, hy - 2, hx + 4, hy - 1, hx + 5, hy + 3, hx, hy + 2]);
  });
}

function draw(s: Slab, p: Stone, t: number): void {
  const stone = p.dead > 0.5;
  const rock: Tones = stone ? T.limestone : SLATE;
  const flap = p.beat * wave(t);
  const hip: P2 = [-7 + p.dx, -15 + p.dy];
  const q = (p.pitch * Math.PI) / 180;
  const turn = (x: number, y: number): P2 => [
    hip[0] + x * Math.cos(q) - y * Math.sin(q),
    hip[1] + x * Math.sin(q) + y * Math.cos(q),
  ];
  const chest = turn(12, -13);
  s.shaded(-1, () => wing(s, [chest[0] + 2, chest[1] - 3], p.wing + flap + 8, p.span, rock));

  // Tail with a mason's hook at its end.
  const tail: number[] = [];
  for (let i = 0; i <= 6; i++) {
    const u = i / 6;
    tail.push(
      hip[0] - 4 - u * 19,
      hip[1] + 4 + Math.sin(u * 3 + p.tail * 0.1) * (5 + p.tail) + u * 4,
    );
  }
  for (let i = 2; i < tail.length; i += 2)
    limb(
      s,
      tail[i - 2],
      tail[i - 1],
      tail[i],
      tail[i + 1],
      2.8 - i * 0.16,
      2.5 - i * 0.16,
      rock,
      1.2,
    );
  const [tx, ty] = [tail[12], tail[13]];
  s.carve([tx + 1, ty - 1, tx - 6, ty - 4, tx - 4, ty, tx - 6, ty + 3.6, tx + 1, ty + 1], rock, {
    as: 'ridge',
    top: 5,
  });

  const leg = (far: boolean): void => {
    const top: P2 = [hip[0] + (far ? 4 : 0), hip[1] + 2];
    const foot: P2 = [p.fx + p.dx + (far ? 9 : 0), p.fy + (far ? -1 : 0)];
    const hock: P2 = [foot[0] - 3.6, foot[1] - 5];
    const knee = joint(top, hock, 9, 9.4, -1);
    s.shaded(far ? -1 : 0, () => {
      haunch(s, top, knee, 6, 3.4, rock, 2.4);
      haunch(s, knee, hock, 3.3, 2.1, rock, 1.5);
      limb(s, ...hock, ...foot, 2, 1.8, rock, 1);
      for (const [x, y] of [
        [5, 1.6],
        [4, 3.2],
        [-3.4, 2.6],
      ])
        s.carve(
          [
            foot[0] - 1,
            foot[1] - 1.4,
            foot[0] + 1.6,
            foot[1] - 1.6,
            foot[0] + x,
            foot[1] + y,
            foot[0],
            foot[1] + 1.6,
          ],
          rock,
          { as: 'ridge', top: 5 },
        );
    });
  };
  const arm = (far: boolean): void => {
    const top: P2 = [chest[0] + (far ? 5 : -1), chest[1] + 1];
    const hand: P2 = [p.hx + p.dx + (far ? 5 : 0), p.hy + (far ? -3 : 0)];
    const elbow = joint(top, hand, 11, 11, 1);
    s.shaded(far ? -1 : 0, () => {
      haunch(s, top, elbow, 5, 2.8, rock, 2);
      haunch(s, elbow, hand, 2.8, 2.4, rock, 1.5);
      const deg = (Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]) * 180) / Math.PI;
      s.at(hand[0], hand[1], deg, () => {
        s.carve('-2,-3 2.6,-2.6 3.4,0 2.6,2.8 -2,2.8', rock, { as: 'round', rim: 1.4 });
        for (const y of [-2.2, -0.2, 1.8])
          s.carve([1.6, y - 0.8, 8.4, y + 1.4, 1.6, y + 1.2], rock, { as: 'ridge', top: 5 });
      });
    });
  };
  arm(true);
  leg(true);
  // Trunk: carved ribs over a hollow belly.
  s.carve(
    [
      ...[...turn(-6, 4), ...turn(-6.6, -3), ...turn(-1, -9), ...turn(6, -17), ...turn(13, -20)],
      ...[...turn(19, -17), ...turn(20, -9), ...turn(15, -2), ...turn(7, 1), ...turn(2, 6)],
    ],
    rock,
    { as: 'round', rim: 4 },
  );
  for (let i = 0; i < 4; i++)
    s.score(
      [
        ...turn(5 + i * 2.6, -14 - i),
        ...turn(9 + i * 2.6, -8 - i * 0.8),
        ...turn(8 + i * 2.4, -4 - i),
      ],
      rock[1],
    );
  s.score([...turn(-3, -6), ...turn(3, -12), ...turn(9, -18)], rock[5]);
  // A gutter runs down its back, and rain has painted it.
  s.score([...turn(-5, -3), ...turn(0, -8.6), ...turn(7, -16)], T.moss[2]);
  for (const [x, y] of [
    [-3, 0],
    [0, -5],
    [4, -11],
    [12, -18],
  ])
    s.carve(
      [...turn(x - 2, y), ...turn(x, y - 1.6), ...turn(x + 2.6, y - 0.4), ...turn(x + 1, y + 1.4)],
      T.moss,
      { rim: 0.6, top: 4, cast: false },
    );
  leg(false);
  wing(s, [chest[0] - 3, chest[1] - 3], p.wing + flap, p.span, rock);

  // Head: a beaked waterspout with the horns of a goat.
  const neck = turn(19, -17);
  s.at(neck[0], neck[1], p.head, () => {
    haunch(s, [-5, 5], [3, -1], 5.4, 5, rock, 2.2);
    for (const far of [true, false])
      s.shaded(far ? -1 : 0, () => {
        const x = far ? 3.4 : 0;
        s.carve(
          [
            x - 2,
            -4,
            x - 7,
            -9,
            x - 13.6,
            -10,
            x - 17,
            -6.6,
            x - 15,
            -7.6,
            x - 11,
            -7,
            x - 6,
            -4,
            x - 2,
            -0.6,
          ],
          T.horn,
          { rim: 1.1, top: 5 },
        );
        for (const k of [5, 8, 11]) s.score([x - k, -8.4, x - k + 0.6, -5], T.horn[1]);
        s.carve([x - 1, -3, x - 8, -1.6, x - 1, 1.6], rock, { as: 'ridge' });
      });
    s.at(2, 2, p.jaw, () => {
      s.carve('-3,-1 9,0 10.6,2 ~5,4.6 -2,4', rock, { as: 'round', rim: 1.4 });
      for (const x of [4, 6, 8])
        s.carve([x, 0.6, x + 0.8, -1.8, x + 1.6, 0.6], rock, { as: 'ridge', top: 5 });
    });
    if (p.jaw > 14) s.fill('3,1.4 10,2.4 8,5.6 3,5', 0x14100f);
    s.carve('-5,-3 ~-1,-7.4 5,-6 9,-4 ~14,-2.4 13.6,2.6 11,1.6 4,2.4 -3,3', rock, {
      as: 'round',
      rim: 2.4,
    });
    s.carve('2,-6 10,-4 6,-2.4 1.4,-3', rock, { as: 'ridge', top: 5 });
    s.fill('4.4,-3 8,-2.4 7,-.6 4.6,-.8', 0x0c0b0d);
    if (!stone) {
      s.dots('5.6,-2 6.1,-2 6.6,-1.8', 0xffb040);
      s.dots('6.1,-1.6', 0xfff0c0);
    }
    s.score('11.6,-1.4 12.6,-1', rock[0]);
    // What dripped from its mouth for six hundred years.
    s.score('11,1.6 10.6,4', T.moss[3]);
  });
  arm(false);
  if (stone) {
    // Cracks tell where to strike.
    for (const l of [
      [-4, 0, 1, -5, 0, -9, 5, -13],
      [8, -4, 10, -10, 15, -12],
    ]) {
      const o: number[] = [];
      for (let i = 0; i < l.length; i += 2) o.push(...turn(l[i], l[i + 1]));
      s.score(o, T.limestone[0]);
      s.score(
        o.map((v, i) => (i % 2 ? v : v + 0.5)),
        0xf07a28,
      );
    }
  }
}

const crouch: Partial<Stone> = {
  ...{ dy: 4, pitch: 6, wing: 58, span: 0.62, beat: 0, hx: 9, hy: -3, fx: -5, fy: -2.6 },
  ...{ head: 10, jaw: 2, tail: 3 },
};
const beat = (more: Partial<Stone>): Stone => ({ ...rest, ...more });

export const gargoyle: Beast<Stone> = {
  frame: [160, 128, 84, 90],
  ink: 0x0b0a0d,
  back: [0xe87838, 0.45],
  rest,
  clips: clipsOf<Stone>(
    {
      idle: {
        n: 8,
        span: 1,
        loops: true,
        keys: [
          [0, {}],
          [0.5, { dy: -1.6, fy: -6, hy: -16 }],
          [1, {}],
        ],
      },
      walk: {
        n: 8,
        span: 1,
        loops: true,
        keys: [
          [0, { pitch: 30, fx: -14, fy: -7, hx: 10 }],
          [1, { pitch: 30, fx: -14, fy: -7, hx: 10 }],
        ],
      },
      hurt: {
        n: 2,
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
        n: 10,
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
        n: 4,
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
        n: 6,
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
        n: 4,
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
        n: 6,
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
};
