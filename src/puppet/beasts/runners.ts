import type { Tones } from '../../art/carve';
import type { Brush, Line } from '../brush';
import { P } from '../palette';
import { TAU, tread, type Clip, type P2 } from './clips';
import { HOUND, foreLeg, hindLeg, mane, wolfHead } from './cerberus';
import { dice, seams, shank, strut, teeth } from './hide';
import { creature, type Piece, type Stage } from './stage';

/** Those that lower their head and charge: the Hellhound, and the Sun Lion of Heaven. */
interface Runner {
  /** How far a foot swings, and how high. */
  long: number;
  high: number;
  /** 1 when it gallops: its feet move in pairs, and its back bends. */
  gallop: number;
  /** Crouched, and drawn back, before it leaps. */
  low: number;
  set: number;
  nod: number;
  jaw: number;
  fire: number;
}

const rest: Runner = { long: 0, high: 0, gallop: 0, low: 0, set: 0, nod: 0, jaw: 4, fire: 0.2 };
const run = { long: 18, high: 10, gallop: 1, nod: -8, jaw: 24, fire: 1 };

const clips: Record<string, Clip<Runner>> = {
  idle: { span: 1, loops: true, keys: [[0, {}]] },
  move: { span: 1, loops: true, keys: [[0, { long: 9, high: 5 }]] },
  windup: {
    span: 1,
    keys: [
      [0, {}],
      [1, { low: 7, set: -6, nod: 24, jaw: 12, fire: 0.8 }],
    ],
  },
  strike: { span: 1, loops: true, keys: [[0, run]] },
  hurt: { span: 1, loops: true, keys: [[0, { low: 3, nod: -30, jaw: 20, fire: 0 }]] },
};

/** They are drawn as large as Cerberus, and then made smaller. */
const SIZE = 0.46;

interface Body {
  hip: P2;
  chest: P2;
  pitch: number;
  beat: number;
  /** From the frame of the trunk. */
  on(x: number, y: number): P2;
  legs(far: boolean): void;
}

function body(s: Stage, p: Runner, t: number, now: number): Body {
  const beat = Math.sin(t * TAU) * p.gallop;
  const breath = Math.sin(now * 2.6) * (1 - p.gallop);
  const hip: P2 = [-20 + p.set, -28 + p.low * 0.4 - Math.max(0, beat) * 5 + breath * 0.3];
  const pitch = -3 + p.low * 1.6 + beat * 7;
  const q = (pitch * Math.PI) / 180;
  const on = (x: number, y: number): P2 => [
    hip[0] + x * Math.cos(q) - y * Math.sin(q),
    hip[1] + x * Math.sin(q) + y * Math.cos(q),
  ];
  const chest = on(35, -2);
  const legs = (far: boolean): void => {
    for (const hind of [true, false]) {
      const root = hind ? hip : chest;
      const pace = hind ? 0.25 : 0;
      const bound = hind ? 0.5 : 0;
      const phase = t + pace + (bound - pace) * p.gallop + (far ? 0.5 - 0.38 * p.gallop : 0);
      const [fx, fy] = tread(phase, p.long, p.high);
      const plant = p.low * (hind ? -0.4 : 1.1) - p.set * (hind ? 0.8 : 0.4);
      const foot: P2 = [
        root[0] + (hind ? -2 : 0) + fx + plant + (far ? 6 : 0),
        -2.6 + fy - Math.max(0, hind ? -beat : beat) * 1.4,
      ];
      s.far(() => {
        const top: P2 = [root[0] + (far ? 4 : 0), root[1] + (hind ? 2 : 4)];
        if (hind) hindLeg(s, top, foot);
        else foreLeg(s, top, foot);
      }, far);
    }
  };
  return { hip, chest, pitch, beat, on, legs };
}

function layHound(s: Stage, p: Runner, t: number, now: number): void {
  const b = body(s, p, t, now);
  const tail = (u: number): P2 => [
    b.hip[0] - 6 - u * (24 + p.gallop * 4),
    b.hip[1] -
      4 -
      Math.sin(u * 2.6) * (5 + p.gallop * 4) +
      u * u * (12 - p.gallop * 9) +
      Math.sin(now * 5 - u * 5) * u * 2,
  ];
  for (let i = 7; i >= 0; i--) s.bone('tail', tail(i / 8), tail((i + 1.8) / 8), 1.1 - i * 0.08);
  b.legs(true);
  s.put('trunk', b.hip[0], b.hip[1], b.pitch, 1, 1 + Math.sin(now * 2.6) * 0.014);
  s.glow(...b.on(32, 1), 15, 0xff6a1c, 0.16 + p.fire * 0.4);
  mane(
    s,
    (u) => b.on(-4 + u * 46, -7.6 - Math.max(0, u - 0.4) * 9),
    14,
    now,
    b.pitch - p.gallop * 14,
    (u) => 0.6 + u * 0.7,
  );
  // A length of the chain it broke.
  for (let i = 0; i < 8; i++) {
    const u = i / 7;
    const [x, y] = b.on(
      38 - u * (15 + p.gallop * 12),
      13 + u * (12 - p.gallop * 9) + Math.sin(now * 6 + i) * u * 2,
    );
    s.put('link', x, y, (i % 2 ? 20 : -14) + 100 - p.gallop * 70, 1.1);
  }
  b.legs(false);
  const from = b.on(40, -7);
  const deg = -24 + p.nod * 0.7 + b.beat * 6 + Math.sin(now * 2) * 1.4;
  const q = (deg * Math.PI) / 180;
  const to: P2 = [from[0] + Math.cos(q) * 13, from[1] + Math.sin(q) * 13];
  s.bone('neck', [from[0] - Math.cos(q) * 5, from[1] - Math.sin(q) * 5], to, 1);
  for (let k = 0; k < 4; k++) {
    const u = (k + 0.2) / 4;
    s.put(
      k % 2 ? 'ruff1' : 'ruff0',
      from[0] + (to[0] - from[0]) * u,
      from[1] + (to[1] - from[1]) * u,
      deg + Math.sin(now * 3 + k) * 3,
      1.06,
    );
  }
  s.put('collar', (from[0] + to[0]) / 2 + 3, (from[1] + to[1]) / 2 - 1, deg, 0.9);
  s.at(
    to[0],
    to[1],
    p.nod * 0.7 - p.jaw * 0.2 + b.beat * 5,
    () => {
      s.put('jaw', 5, 0.8, p.jaw);
      if (p.fire > 0.3) s.glow(9, 1, 11, 0xff8a24, p.fire * 0.7);
      s.put('head');
    },
    1.12,
  );
}

export const hound = creature<Runner>({
  id: 'hound',
  ink: 0x040303,
  back: [0xe87838, 0.45],
  line: 0.12,
  reach: 44,
  middle: 14,
  rest,
  clips,
  pieces: { ...HOUND, head: wolfHead(1) },
  draw: (s, p, t, now) => s.at(0, 0, 0, () => layHound(s, p, t, now), SIZE),
});

/** A lion that somebody carved to guard a gate, and the gold with which it was mended. */
const STONE: Tones = [0x15130f, 0x3c372e, 0x6b6355, 0x9c927c, 0xcdc3a8, 0xfff6da];
const GOLD: Tones = [0x3a2208, 0x8a5c1c, 0xc8923a, 0xf0c868, 0xffeeb0, 0xffffff];
const RAY: Tones = [0x20120a, 0x56320e, 0x98642a, 0xd29c48, 0xf6dc94, 0xfffbe4];

const weathered =
  (seed: number, n = 24) =>
  (b: Brush, o: Line): void =>
    b.within(o, () => {
      for (let i = 0; i < n; i++) {
        const [x, y] = [-10 + dice(i, seed) * 54, -14 + dice(i, seed + 4) * 28];
        const l = 0.8 + dice(i, seed + 7) * 2;
        b.stroke(
          `${x},${y} ${x + l},${y + l * 0.7}`,
          STONE[dice(i, seed + 2) < 0.5 ? 0 : 5],
          0.24,
          0.4,
        );
        if (i % 4 === 0)
          b.stroke(`${x},${y} ${x + 0.3},${y + 3} ${x},${y + 7}`, STONE[0], 0.7, 0.22);
      }
    });

const LION =
  '-9,2 -8.6,-6 -2,-9.8 8,-8.4 18,-9.2 28,-13 38,-14 45,-9 47,0 43,9.4 35,13.6 26,10 16,5.4 7,4 0,8.4 -6,7.6';

const lionPieces: Record<string, Piece> = {
  trunk: {
    box: [-12, -17, 50, 17],
    paint(b) {
      b.form(LION, STONE, { shade: 4.6, glint: 1, ink: 0.12 });
      for (const o of [
        '32,-12 36,-4 34,6 30,11',
        '-1,-9 4,-2 2,6',
        '22,-9.6 25,-2 23,5',
        '17,-8.6 19.6,-2 18,3.6',
      ]) {
        b.stroke(o, STONE[0], 1.8, 0.5);
        b.at(-1, 0, 0, () => b.stroke(o, STONE[4], 0.5, 0.6));
      }
      weathered(3, 60)(b, LION);
      seams(
        b,
        [
          '-6,-6 -2,-2 -4,2 -2,6',
          '-2,-2 3,-3 6,-1',
          '12,-8 14,-3 11,1 13,4',
          '14,-3 19,-1',
          '40,-12 39,-5 43,-1 41,5',
        ],
        GOLD,
        0.6,
      );
    },
  },
  thigh: shank(STONE, 11, 8, 3.4, weathered(1), 0.36),
  shin: shank(STONE, 11, 3.6, 2.1, weathered(2)),
  hock: shank(STONE, 10, 2.2, 1.9, weathered(5)),
  upper: shank(STONE, 12.4, 7, 3.2, weathered(4)),
  fore: shank(STONE, 13, 3.2, 2.4, weathered(6)),
  paw: {
    box: [-6, -5, 11, 3.6],
    paint(b) {
      for (const x of [3, 5.4, 7.6])
        b.form(`!${x - 0.8},.4 ${x + 1},.3 !${x + 2.6},2.7 !${x - 0.4},2.6`, RAY, {
          shade: 0.4,
          glint: 0.2,
          ink: 0.08,
        });
      const o = '-4,-1.6 .6,-3.8 5,-2.2 7.8,.4 !8,2.4 4,2.8 !-3.8,2.8 -4.6,.6';
      b.form(o, STONE, { shade: 1.4, glint: 0.4, ink: 0.1 });
      for (const x of [2, 4.6])
        b.stroke(`${x},-1 ${x + 1.2},.8 ${x + 0.8},2.6`, STONE[0], 0.4, 0.8);
    },
  },
  neck: shank(STONE, 13, 9, 7),
  tail: strut(STONE, 8, 1.7, 1.4),
  /** One ray of its mane, cut in metal. It points to the front. */
  ray: {
    box: [-1, -4, 21, 4],
    paint(b) {
      b.form('!0,-2 7,-3 13,-1.8 !20,.6 13,1.6 7,2.6 !0,2', RAY, {
        shade: 1,
        glint: 0.4,
        ink: 0.12,
      });
      b.stroke('1,0 9,-.3 19,.5', RAY[0], 0.4, 0.7);
      b.stroke('1,-.7 9,-1.1 18,.1', RAY[5], 0.34, 0.7);
      for (const x of [4, 7, 10, 13]) b.engrave(`${x},1.4 ${x + 1.4},.4`, RAY, 0.24);
    },
  },
  boss: {
    box: [-10, -10, 10, 10],
    paint(b) {
      b.form('-9,0 -6.4,-6.4 0,-9 6.4,-6.4 9,0 6.4,6.4 0,9 -6.4,6.4', RAY, {
        shade: 1.4,
        glint: 0.5,
        ink: 0.14,
      });
      b.engrave('-7,0 -5,-5 0,-7 5,-5 7,0', RAY, 0.4);
    },
  },
  head: {
    box: [-9, -13, 20, 9],
    paint(b) {
      b.form('!-2,-6 -4.6,-9 -2.6,-11.4 .4,-9.6 !2,-7', STONE, {
        shade: 0.9,
        glint: 0.3,
        ink: 0.1,
      });
      const o =
        '-6,3 -6.6,-4 -2,-8.4 4,-8.4 8.4,-6 12.6,-4.4 !16.4,-3 !17,.4 15.6,2.8 !13,3.4 8.4,2.8 4,4.6 -1.6,5.4';
      b.form(o, STONE, { shade: 2, glint: 0.6, ink: 0.12 });
      weathered(8, 20)(b, o);
      // A heavy brow, and lines that the chisel left around the muzzle.
      b.form('!0,-7.4 5,-7.6 !10,-4.6 6.4,-4.4 !2,-4.8', STONE, {
        shade: 0.6,
        glint: 0.4,
        lift: 0.7,
        ink: 0.1,
      });
      b.flat('4.2,-4.4 7.6,-4.2 9,-3 7.2,-1.8 4.6,-2.4', 0x0c0a08);
      b.glow(6.8, -3.1, 3.4, 0x8ff0ff, 0.9);
      b.gem(6.9, -3.2, 0.6, P.jade);
      b.stroke('9.4,-4.4 11,-1.6 10,1.4 8,2.6', STONE[0], 0.5, 0.7);
      b.stroke('11.4,-2.4 13.6,-.4 16.4,.6', STONE[0], 0.34, 0.8);
      b.flat('!15.4,-2.9 !16.6,-2 !15.6,-1.2 !14.6,-2', STONE[0]);
      for (const [x, y] of [
        [12, 1],
        [13, 1.9],
        [11.4, 2.2],
      ])
        b.gem(x, y, 0.22, STONE);
      seams(b, ['-1,-8 1,-4.6 -.6,-1 1.6,3.4', '1,-4.6 3.4,-5.4'], GOLD, 0.44);
      teeth(b, 2.6, 9, 14, 4, 1.4);
      b.form('!13.6,2.6 !14.6,6.4 !15.6,2.6', P.bone, { shade: 0.3, glint: 0.14, ink: 0.06 });
    },
  },
  jaw: {
    box: [-4, -4, 13, 7],
    paint(b) {
      b.flat('0,-1 9,-.4 8.4,1.4 1,1.6', 0x30100c);
      teeth(b, 0.6, 5, 8.6, 3, -1.8);
      b.form('!-2.6,-1 2,-.2 7,.2 !10,.8 9.6,3 5,4.4 1,4.6 !-2.4,3', STONE, {
        shade: 1.2,
        glint: 0.3,
        ink: 0.1,
      });
      b.form('!3,3.4 6,3.8 !9,2.8 !8,6.4 5.6,5', STONE, { shade: 0.6, glint: 0.2, ink: 0.08 });
    },
  },
  tuft: {
    box: [-9, -5, 3, 5],
    paint: (b) =>
      b.form('!2,-1 -1,-3 !-5,-4.4 !-4,-1.6 !-8.4,-.4 !-4.4,1 !-6,4 -1,2.8 !2,1', RAY, {
        shade: 0.8,
        glint: 0.3,
        ink: 0.1,
      }),
  },
};

function layLion(s: Stage, p: Runner, t: number, now: number): void {
  const b = body(s, p, t, now);
  const wag = Math.sin(now * 2.4) * 3;
  const a: P2 = [b.hip[0] - 6, b.hip[1] - 4];
  const m: P2 = [a[0] - 9 - p.gallop * 3, a[1] + 1 - p.gallop * 3 + wag * 0.4];
  const e: P2 = [m[0] - 6 - p.gallop * 3, m[1] - 5 + p.gallop * 4 + wag];
  s.put('tuft', e[0], e[1], 30 - p.gallop * 30 + wag * 3);
  s.bone('tail', m, e, 0.9);
  s.bone('tail', a, m, 1.1);
  b.legs(true);
  const from = b.on(38, -7);
  const deg = -28 + p.nod * 0.7 + b.beat * 6 + Math.sin(now * 2) * 1.2;
  const q = (deg * Math.PI) / 180;
  const to: P2 = [from[0] + Math.cos(q) * 13, from[1] + Math.sin(q) * 13];
  const tilt = p.nod * 0.8 - p.jaw * 0.16 + b.beat * 5;
  s.bone('neck', [from[0] - Math.cos(q) * 6, from[1] - Math.sin(q) * 6], to, 1);
  s.put('trunk', b.hip[0], b.hip[1], b.pitch, 1, 1 + Math.sin(now * 2.2) * 0.01);
  b.legs(false);
  s.at(
    to[0],
    to[1],
    tilt,
    () => {
      s.glow(0, -1, 30, 0xffd070, 0.18 + p.fire * 0.24);
      // Its mane is a sun: two wheels of rays that turn against each other.
      const turn = now * 9;
      for (let i = 0; i < 13; i++)
        s.put('ray', 0, -1, i * (360 / 13) + turn, 1.12 + (i % 2) * 0.16, 1);
      for (let i = 0; i < 11; i++) s.put('ray', 0, -1, i * (360 / 11) - turn, 0.8, 0.86);
      s.put('boss', 0, -1);
      s.put('jaw', 5, 2.4, p.jaw);
      s.put('head');
    },
    1.06,
  );
}

export const lion = creature<Runner>({
  id: 'lion',
  ink: 0x0c0a07,
  back: [0xffe2a0, 0.4],
  line: 0.12,
  reach: 44,
  middle: 14,
  rest,
  clips,
  pieces: lionPieces,
  draw: (s, p, t, now) => s.at(0, 0, 0, () => layLion(s, p, t, now), SIZE),
});
