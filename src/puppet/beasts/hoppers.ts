import type { Tones } from '../../art/carve';
import { P } from '../palette';
import { wave, type Clip } from './clips';
import { dice, lock, seams, strut, teeth } from './hide';
import { creature, type Piece, type Stage } from './stage';

/** Those without bones of their own, that hop: the heap from the tar pits, and the breath of a censer. */
interface Hopper {
  /** From -1, flat, to 1, tall. */
  squash: number;
  glow: number;
  tilt: number;
}

const rest: Hopper = { squash: 0, glow: 0.3, tilt: 0 };
const clips: Record<string, Clip<Hopper>> = {
  idle: {
    span: 1,
    loops: true,
    keys: [
      [0, { squash: -0.26 }],
      [0.5, { squash: 0.26 }],
      [1, { squash: -0.26 }],
    ],
  },
  windup: {
    span: 1,
    keys: [
      [0, {}],
      [1, { squash: -1, glow: 1, tilt: 8 }],
    ],
  },
  rise: { span: 1, loops: true, keys: [[0, { squash: 1, glow: 0.8, tilt: -14 }]] },
  fall: { span: 1, loops: true, keys: [[0, { squash: 0.5, glow: 0.6, tilt: 12 }]] },
  hurt: { span: 1, loops: true, keys: [[0, { squash: -0.6, glow: 0, tilt: 24 }]] },
};

/** How wide on each side, and how high, when nothing presses on them. */
const WIDE = 10.6;
const HIGH = 13;
const TAR: Tones = [0x050405, 0x120d0d, 0x221818, 0x3a2a26, 0x745646, 0xc89a78];

const HEAP =
  '!-12.4,1 -11,-2.4 -10.6,-6 -8,-8.4 -7,-11.4 -3.6,-12 -1,-14 2.6,-13 5,-11.4 8,-10 9,-6.6 11,-3.6 !12.4,1 7,.6 3,1.4 -2,.7 -7,1.4';

const heapPieces: Record<string, Piece> = {
  heap: {
    box: [-14, -16, 14, 4],
    paint(b) {
      b.form(HEAP, TAR, { shade: 3.4, glint: 0.8, ink: 0.12 });
      b.glow(1, -2, 11, 0xff5a14, 0.5);
      b.within(HEAP, () => {
        // Ribs and arms of those who sank in it.
        for (let i = 0; i < 4; i++) {
          const o = `${-8.6 + i * 1.7},${-6.4 - i * 0.7} ${-6.6 + i * 1.6},${-4.4 - i * 0.4} ${-7.4 + i * 1.6},${-1.6}`;
          b.stroke(o, 0x000000, 1, 0.8);
          b.stroke(o, P.bone[2], 0.6, 1);
          b.stroke(o, P.bone[4], 0.2, 0.8);
        }
        for (let i = 0; i < 26; i++) {
          const [x, y] = [-11 + dice(i, 2) * 22, -13 + dice(i, 5) * 12];
          b.stroke(`${x},${y} ${x + 0.6},${y + 2} ${x},${y + 4}`, TAR[i % 3 ? 0 : 4], 0.5, 0.35);
        }
      });
      seams(
        b,
        [
          '-9,-6 -6,-8.6 -2,-8 1,-11 4,-10',
          '-2,-8 -1,-5 -3,-2',
          '6,-9 7.4,-5.6 5,-3 7,-.4',
          '7.4,-5.6 10,-4',
          '-10,-2 -7,-.6 -3,-1.4',
        ],
        P.ember,
        0.5,
      );
    },
  },
  arm: {
    box: [-2, -3, 13, 5],
    paint(b) {
      b.form('!0,-1 4,-1.2 8,-.6 !8,.6 4,.6 !0,1', TAR, { shade: 0.5, glint: 0.2, ink: 0.1 });
      for (const [x, y] of [
        [11.6, -1.4],
        [12, 0.6],
        [11, 2.4],
      ])
        b.stroke(`7.4,${y * 0.2} 9.6,${y * 0.4 - 0.4} ${x},${y + 0.8}`, P.bone[2], 0.7, 1, 0.3);
    },
  },
  drip: lock(TAR, 4, 0.9, 0),
  skull: {
    box: [-6, -7, 7, 7],
    paint(b) {
      const o =
        '-4.6,-.6 -4.4,-4 -1.4,-5.8 2,-5.4 4.6,-3.4 !5,-1 !4.4,.2 !4.8,1.8 2.6,2.4 !2,4 -.6,4 !-1,2 -3.4,1.4';
      b.form(o, P.bone, { shade: 1.6, glint: 0.4, lift: -1, ink: 0.12 });
      b.flat('-.4,-2.6 1.6,-2.8 2.2,-1.2 1,0 -.4,-.4', 0x0a0304);
      b.flat('3,-2.4 4.4,-2.2 4.4,-1 3.4,-.4', 0x0a0304);
      b.glow(0.9, -1.4, 2, 0xffa030, 1);
      b.glow(3.8, -1.4, 1.4, 0xffa030, 1);
      b.flat('!2.2,.2 !3,0 !3.2,1.2 !2.2,1.2', 0x0a0304);
      teeth(b, 2, -0.6, 4, 5, 1.4);
      // Tar runs over it.
      b.form(
        '!-4.8,-.4 -5,-4.2 -1.4,-6.4 1.8,-5.8 .6,-4.6 1,-3 -.8,-3.8 -1.4,-1.4 -2.6,-2.4 -3,.8',
        TAR,
        { shade: 0.6, glint: 0.3, ink: 0.08 },
      );
    },
  },
};

function drawHeap(s: Stage, p: Hopper, _: number, now: number): void {
  const w = (WIDE - p.squash * 2.6) / WIDE;
  const h = (HIGH + p.squash * 4.4) / HIGH;
  const wob = Math.sin(now * 4);
  s.glow(0, -5, 20, 0xff6a1c, 0.12 + p.glow * 0.3);
  const up = Math.max(0, p.squash);
  s.far(() => s.put('arm', 5 * w, -9 * h, -52 + wob * 6 - p.squash * 18, 0.94));
  for (const [x, l] of [
    [-8, 0.7],
    [-2, 1],
    [3.4, 0.8],
    [8, 0.9],
  ])
    s.put('drip', x * w, 0, 0, 1, l * (0.2 + up * 1.6));
  s.put('heap', 0, 0, wob * 0.6, w, h);
  s.at(2.6 * w, -5.6 * h, p.tilt + wob * 3, () => s.put('skull'));
  s.put('arm', -5 * w, -8 * h, 196 - wob * 7 + p.squash * 14, 0.8);
}

export const heap = creature<Hopper>({
  id: 'heap',
  ink: 0x060304,
  back: [0xff9a48, 0.36],
  reach: 30,
  middle: 9,
  rest,
  clips,
  pieces: heapPieces,
  draw: drawHeap,
});

const SMOKE: Tones = [0x2c2a34, 0x565260, 0x8a8488, 0xbcb2a8, 0xe8dcc6, 0xfffbee];
const GOLD: Tones = [0x3a2208, 0x8a5c1c, 0xc8923a, 0xf0c868, 0xffeeb0, 0xffffff];

const incensePieces: Record<string, Piece> = {
  /** A billow, one unit wide on each side, with no edge to it. */
  puff: {
    box: [-1.3, -1.3, 1.3, 1.3],
    clean: true,
    bare: true,
    paint(b) {
      const ball = (x: number, y: number, r: number, c: number, a: number): void => {
        const w = b.g.createRadialGradient(x, y, 0, x, y, r);
        const hex = `#${c.toString(16).padStart(6, '0')}`;
        w.addColorStop(0, hex);
        w.addColorStop(0.5, `${hex}d0`);
        w.addColorStop(1, `${hex}00`);
        b.g.globalAlpha = a;
        b.g.fillStyle = w;
        b.g.fillRect(-1.3, -1.3, 2.6, 2.6);
        b.g.globalAlpha = 1;
      };
      ball(0, 0.1, 1.24, SMOKE[0], 1);
      ball(0.02, 0, 1.12, SMOKE[1], 1);
      ball(0.06, -0.1, 1.02, SMOKE[2], 0.95);
      ball(0.14, -0.26, 0.78, SMOKE[3], 0.9);
      ball(0.24, -0.42, 0.5, SMOKE[4], 0.85);
      for (const [o, a] of [
        ['-.7,.2 -.4,-.4 .1,-.5 .3,-.2 .1,.1', 0.4],
        ['.8,-.1 .5,.4 0,.5 -.3,.4', 0.3],
      ] as const)
        b.stroke(o, SMOKE[5], 0.07, a);
    },
  },
  wisp: {
    box: [-2, -1, 2, 9],
    clean: true,
    bare: true,
    paint(b) {
      b.stroke('0,-.4 1,2 -.8,5 .4,8.4', SMOKE[2], 1.5, 0.5);
      b.stroke('.2,-.4 1.2,2 -.5,5 .5,8', SMOKE[4], 0.6, 0.5);
    },
  },
  mask: {
    box: [-6, -9, 7, 8],
    paint(b) {
      const o = '-4.4,-1.6 -3.8,-5.4 -.4,-7 3.4,-6 5,-2.6 4.6,1.4 2.4,4.8 .8,5.8 -1.4,4.4 -3.6,1.8';
      b.form(o, P.sackcloth, { shade: 1.6, glint: 0.4, lift: 0.4, ink: 0.12 });
      b.stroke('1.4,-3 1.9,-.6 2.2,.6', P.sackcloth[1], 0.4, 0.7);
      // Its eyes are open, and there is nobody behind them.
      b.flat('-2,-2.2 -.4,-2.4 .5,-1.4 -.6,-.6 -1.8,-1', 0x08070a);
      b.flat('2.4,-2.2 3.8,-2.4 4.3,-1.6 3.6,-.8 2.5,-1.2', 0x08070a);
      b.flat('.9,2 2,1.8 2.5,2.7 1.7,3.6 .9,3', 0x08070a);
      for (const l of ['-.9,-.6 -1.2,1.4 -.8,3.6', '3.4,-.8 3.5,1 3,3'])
        b.stroke(l, GOLD[3], 0.34, 0.9);
      seams(b, ['0,-7 .9,-4.8 0,-3.4 .8,-2.6', '.9,-4.8 2.6,-4.4'], GOLD, 0.3);
      b.stroke('-3.4,-3 -1.6,-3.9 .2,-3.2', P.sackcloth[1], 0.3, 0.7);
      b.stroke('2.2,-3.2 3.4,-3.8 4.4,-3', P.sackcloth[1], 0.26, 0.7);
      b.glow(0, -4, 5, 0xfff4d8, 0.5);
    },
  },
  halo: {
    box: [-8, -3.4, 8, 3.4],
    clean: true,
    paint(b) {
      b.stroke('-6,0 -4.4,-1.6 0,-2.2 4.4,-1.6 6,0', GOLD[2], 0.6, 0.9, 1);
      b.stroke('-6,0 -4.4,1.6 0,2.2 4.4,1.6 6,0', GOLD[3], 0.8, 1, 1);
      b.stroke('-5.6,.2 -4,1.6 0,2.1 4,1.6 5.6,.2', GOLD[5], 0.26, 0.9, 1);
    },
  },
  chain: strut(GOLD, 6, 0.3, 0.3),
  censer: {
    box: [-4, -3, 4, 6],
    paint(b) {
      b.form('!-2.4,1 0,-1.8 !2.4,1', GOLD, { shade: 0.5, glint: 0.2, lift: -0.8, ink: 0.1 });
      b.form('!-2.8,1 !2.8,1 2,3.6 0,4.6 -2,3.6', GOLD, {
        shade: 0.8,
        glint: 0.3,
        lift: -0.8,
        ink: 0.1,
      });
      for (const x of [-1.2, 0, 1.2])
        b.flat(`${x - 0.3},-.4 ${x + 0.3},-.4 ${x + 0.3},.6 ${x - 0.3},.6`, 0xffb050);
      b.engrave('-2.2,2 0,2.6 2.2,2', GOLD, 0.2);
    },
  },
};

const PUFFS = [
  [-0.72, 0.3, 0.46],
  [0.78, 0.28, 0.44],
  [-0.42, 0.62, 0.54],
  [0.5, 0.58, 0.52],
  [0.06, 0.8, 0.54],
  [-0.3, 0.2, 0.6],
  [0.34, 0.2, 0.6],
  [0, 0.44, 0.7],
] as const;

function drawIncense(s: Stage, p: Hopper, _: number, now: number): void {
  const w = WIDE - p.squash * 2.6;
  const h = HIGH + p.squash * 4.4;
  const wob = wave(now * 0.4);
  for (let i = 0; i < 6; i++) {
    const x = -w * 0.8 + i * w * 0.32;
    s.put(
      'wisp',
      x,
      -4,
      Math.sin(now * 2 + i * 1.7) * 14 + p.squash * 4,
      1,
      0.55 + Math.max(0, p.squash) * 0.8,
    );
  }
  PUFFS.forEach(([u, v, r], i) => {
    const br = Math.sin(now * 1.8 + i * 1.3);
    s.put(
      'puff',
      u * w + br * 0.4,
      -v * h + Math.cos(now * 1.4 + i) * 0.5,
      br * 8,
      r * w * (1.1 + br * 0.04),
      r * h * 0.8,
    );
  });
  s.glow(1, -h * 0.5, 14, 0xffe0a0, 0.14 + p.glow * 0.4);
  // The censer it came out of still hangs from it.
  const swing = Math.sin(now * 2.1) * 12 + p.tilt;
  s.at(-w * 0.52, -h * 0.3, swing, () => {
    s.put('chain', 0, 0, 0, 1, 0.7);
    s.put('censer', 0, 5, 0, 0.72);
  });
  s.at(2.4, -h * 0.5, p.tilt * 0.6 - 4 + wob * 5, () => s.put('mask'));
  s.glow(1.4 + wob * 0.4, -h - 4.4, 10, 0xffd070, 0.3);
  s.put('halo', 1.4 + wob * 0.4, -h - 4.4 + Math.sin(now * 2.4) * 0.6, -6 + wob * 4);
}

export const incense = creature<Hopper>({
  id: 'incense',
  ink: 0x1c1a20,
  back: [0xffe2a0, 0.3],
  line: 0.05,
  reach: 30,
  middle: 11,
  rest,
  clips,
  pieces: incensePieces,
  draw: drawIncense,
});
