import type { Tones } from '../../art/carve';
import type { Line } from '../brush';
import { P } from '../palette';
import { clipsOf, TAU, wave, type P2 } from './clips';
import { eyeball, feather, iris } from './hide';
import { creature, type Piece, type Stage } from './stage';

export interface Rims {
  /** Lids: 0 shut, 1 open, more is staring. */
  open: number;
  /** Where the great eye looks, in units from its middle. */
  lx: number;
  ly: number;
  /** Wings: angle of the highest pair above level, how far they are spread, how much they beat. */
  wing: number;
  span: number;
  beat: number;
  /** How flat the two crossing rims lie. */
  tilt: number;
  /** How hard it burns. */
  glow: number;
  /** Turns the outer rim by whole parts of itself in one clip. */
  roll: number;
}

const rest: Rims = {
  ...{ open: 0.8, lx: 2, ly: 0, wing: 34, span: 1, beat: 12, tilt: 0.42, glow: 0.3, roll: 1 },
};

const MID = -30;
/** Eyes and spokes of the outer rim. A turn by one of them looks like none. */
const PARTS = 10;
const GILT: Tones = [0x1c1006, 0x4c2e10, 0x86592a, 0xc08c46, 0xeccb84, 0xfff6d4];
const PLUME: Tones = [0x211d1c, 0x5a534c, 0x91887a, 0xc2b8a2, 0xe8dfc8, 0xffffff];
const BLUE: Tones = [0x08101c, 0x1b3c5c, 0x34709c, 0x66b0d6, 0xbcecff, 0xffffff];
const RED: Tones = [0x1c0404, 0x5c1010, 0xa81c18, 0xe03c28, 0xff9a70, 0xffffff];

const circle = (r: number, from = 0, to = 1, n = 24): string[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (from + ((to - from) * i) / n) * TAU;
    return `${Math.cos(a) * r},${Math.sin(a) * r}`;
  });
/** A band between two circles, cut open where it starts. */
const hoopLine = (r0: number, r1: number, from = 0, to = 1): Line => {
  const mark = (o: string[]): string[] =>
    o.map((q, i) => (i === 0 || i === o.length - 1 ? `!${q}` : q));
  return [...mark(circle(r1, from, to)), ...mark(circle(r0, from, to).reverse())].join(' ');
};

/** The outer rim: beaten gold, with a prayer cut into it that nobody can read any more. */
const hoop: Piece = {
  box: [-33, -33, 33, 33],
  paint(b) {
    b.form(hoopLine(23.6, 30), GILT, { shade: 1.6, glint: 0.5, ink: 0 });
    for (const [r, w] of [
      [30, 0.5],
      [23.6, 0.5],
    ])
      b.stroke(circle(r).join(' '), GILT[0], w, 1, 1);
    b.trim(circle(29).join(' '), GILT, 0.7);
    b.trim(circle(24.6).join(' '), GILT, 0.7);
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [r0, r1] = [25.6 + (i % 3) * 0.5, 27.9 - (i % 4) * 0.4];
      const k = i % 5 === 0 ? 0.02 : -0.012;
      b.engrave(
        `${c * r0},${s * r0} ${Math.cos(a + k) * 26.8},${Math.sin(a + k) * 26.8} ${c * r1},${s * r1}`,
        GILT,
        0.3,
      );
    }
  },
};

/** One of the parts of the rim, that travel around it. Out is to the right. */
const stud: Piece = {
  box: [-5, -5, 10, 5],
  paint(b) {
    b.form('!2.6,-1.7 5,-.8 !8.6,0 5,.8 !2.6,1.7', GILT, { shade: 0.6, glint: 0.3, ink: 0.1 });
    b.form('-3.6,0 -2,-3.4 1,-3.8 3.4,-2 3.8,0 3.4,2 1,3.8 -2,3.4', GILT, {
      shade: 0.8,
      glint: 0.3,
      ink: 0.12,
    });
    b.stroke('-2.4,-2 0,-3 2.4,-2', GILT[0], 0.3, 0.7);
    b.stroke('-2.4,2 0,3 2.4,2', GILT[0], 0.3, 0.7);
  },
};

/** Half of a rim that crosses the great one. */
const half = (t: Tones, near: boolean): Piece => {
  const [from, to] = near ? [0, 0.5] : [0.5, 1];
  return {
    box: [-25, near ? -1 : -25, 25, near ? 25 : 1],
    paint(b) {
      b.form(hoopLine(19.4, 23.6, from, to), t, { shade: 1.2, glint: 0.4, ink: 0.14 });
      b.stroke(circle(22.6, from, to).join(' '), t[5], 0.4, 0.7, 1);
      b.stroke(circle(20.4, from, to).join(' '), t[0], 0.5, 0.6, 1);
      for (let i = 1; i < 24; i++) {
        const a = (from + (0.5 * i) / 24) * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        b.stroke(`${c * 20.6},${s * 20.6} ${c * 22.4},${s * 22.4}`, t[1], 0.4, 0.8);
      }
    },
  };
};

const tongue: Piece = {
  box: [-1, -4, 22, 4],
  clean: true,
  bare: true,
  paint(b) {
    b.flat('!0,-3 6,-2.8 12,-1.4 !21,.4 12,1.6 6,2.9 !0,3', GILT[3], 0.8);
    b.flat('!0,-2 6,-1.8 11,-.8 !18,.2 11,1 6,1.9 !0,2', GILT[4]);
    b.flat('!0,-1 6,-.9 !14,.1 6,1 !0,1', 0xffffff, 0.9);
  },
  aura: [4, 0xffd070, 0.5, 8, 0],
};

const great: Piece = {
  box: [-15, -15, 15, 15],
  clean: true,
  paint(b) {
    b.form(circle(13.6).slice(1).join(' '), GILT, { shade: 1.4, glint: 0.5, ink: 0.16 });
    b.trim(circle(12.9).join(' '), GILT, 0.6);
    const ball = circle(11.8).slice(1).join(' ');
    b.form(ball, P.bone, { shade: 3, glint: 0.4, lift: 0.7, ink: 0.2 });
    b.glow(1, -2, 10, 0xfff8ec, 0.7);
    // Veins, for it has not slept since the first day.
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + (i % 3) * 0.06;
      const r = 6.8 + (i % 4) * 0.8;
      const bend = i % 2 ? 0.12 : -0.1;
      b.stroke(
        `${Math.cos(a) * 11.6},${Math.sin(a) * 11.6} ${Math.cos(a + bend) * 9.4},${Math.sin(a + bend) * 9.4} ${Math.cos(a) * r},${Math.sin(a) * r}`,
        0xa03a2c,
        0.26,
        0.6,
      );
    }
    b.veil(ball, 0x2a1408, 0.75, [0, -3], [0, -12]);
    // It has wept gold for a long time.
    for (const o of ['-4,7 -4.4,9.6 -4.2,13', '3.6,7.4 3.4,10 3.8,14', '0,9 .2,11 0,12.6'])
      b.stroke(o, GILT[4], 0.8, 0.9);
  },
};

export const WHEEL: Record<string, Piece> = {
  hoop,
  stud,
  tongue,
  great,
  brassNear: half(P.brass, true),
  brassFar: half(P.brass, false),
  silverNear: half(P.pale, true),
  silverFar: half(P.pale, false),
  quill0: feather(PLUME, 44, 3, 1),
  quill1: feather(PLUME, 44, 2.7, 7),
  covert: feather(PLUME, 22, 2.7, 4),
  eye: eyeball(GILT),
  iris: iris(BLUE),
  red: iris(RED),
  lash: {
    box: [-1.6, -0.8, 1.6, 1.4],
    clean: true,
    paint(b) {
      b.form('!-1.4,0 0,-.7 !1.4,0 0,.9', GILT, { shade: 0.3, glint: 0.1, ink: 0.06 });
      b.stroke('-1.2,.05 0,.6 1.2,.05', GILT[0], 0.24, 1);
    },
  },
};

export function eye(
  s: Stage,
  x: number,
  y: number,
  r: number,
  p: Rims,
  lx: number,
  ly: number,
): void {
  if (p.open < 0.15) {
    s.put('lash', x, y, 0, r);
    return;
  }
  const h = Math.min(1.15, 0.3 + p.open * 0.7);
  s.put('eye', x, y, 0, r, r * h);
  s.put(
    p.open > 1 ? 'red' : 'iris',
    x + lx * r * 0.3,
    y + ly * r * 0.3,
    0,
    r * 0.58,
    r * Math.min(0.58, h * 0.9),
  );
}

function wing(
  s: Stage,
  side: number,
  y: number,
  deg: number,
  long: number,
  p: Rims,
  now: number,
): void {
  s.at(
    side * 10,
    y,
    0,
    () => {
      const n = 10;
      const stir = (i: number): number => Math.sin(now * 2 - i * 0.5) * 1.2;
      // Quills from the longest at the top down to the shoulder, each laid over the next.
      for (let i = n - 1; i >= 0; i--) {
        const a = -deg + (i / n) * (23 + p.span * 49) + stir(i);
        const l = long * (1 - (i / n) ** 1.6 * 0.62) * (0.72 + p.span * 0.28);
        s.put(`quill${i % 2}`, 3 + i * 0.4, i * 0.9, a, l / 44, 0.72 + l / 160);
      }
      for (let i = 6; i >= 0; i--)
        s.put(
          'covert',
          1,
          i * 1.1,
          -deg + i * 8 + stir(i) * 0.5,
          (long * (0.54 - i * 0.045)) / 22,
          0.9,
        );
      // Eyes among the feathers.
      const q = (-deg * Math.PI) / 180 + 0.18;
      for (const [u, k] of [
        [0.3, 1.1],
        [0.5, 0.9],
        [0.68, 0.7],
      ])
        eye(s, Math.cos(q) * long * u, Math.sin(q) * long * u + 1, 2.1 * k, p, 0.6, 0);
    },
    side,
    1,
  );
}

/** The lids of the great eye: two leaves of cut metal, that never quite open. */
export function lid(s: Stage, side: number, shut: number): void {
  const n = 12;
  const at = (i: number, cut: number): P2 => {
    const a = (i / n) * Math.PI;
    return [Math.cos(a) * 12.6, side * Math.max(0, Math.sin(a) * 12.2 - cut)];
  };
  const edge = Array.from({ length: n + 1 }, (_, i) => at(i, 0));
  const lip = Array.from({ length: n + 1 }, (_, i) => at(n - i, shut));
  s.web({
    edge: [...edge, ...lip],
    folds: [1, 3, 5, 7, 9, 11].map((i) => [at(i, 0), [0, 0]] as const),
    tones: GILT,
    from: [0, side * 2],
  });
}

function draw(s: Stage, p: Rims, t: number, now: number): void {
  const flap = wave(t) * p.beat;
  const turn = t * p.roll;
  const red = p.glow > 0.6;
  s.at(0, MID + Math.sin(now * 1.3) * 0.8, 0, () => {
    const pairs = [
      [-6, p.wing + flap, 44],
      [0, p.wing - 30 + flap * 0.7, 36],
      [7, p.wing - 62 + flap * 0.5, 30],
    ] as const;
    s.glow(0, 0, 56, red ? 0xff7040 : 0xffd890, 0.08 + p.glow * 0.16);
    s.far(() => pairs.forEach(([y, a, l]) => wing(s, 1, y, a, l, p, now)));
    for (const [y, a, l] of pairs) wing(s, -1, y, a, l, p, now);
    // Tongues of cold fire around the hub.
    const burn = 0.6 + p.glow * 0.8;
    for (let i = 0; i < 14; i++) {
      const l = (0.86 + (i % 2) * 0.2 + Math.sin((t + i * 0.3) * TAU) * 0.07) * burn;
      const a = ((i + turn) / 14) * TAU;
      s.put('tongue', Math.cos(a) * 5, Math.sin(a) * 5, (a * 180) / Math.PI, l, 0.8 + p.glow * 0.3);
    }
    const crossing = (near: boolean): void => {
      for (const [name, deg, r, way] of [
        ['brass', 0, 1, 1],
        ['silver', 64, 0.92, -1],
      ] as const)
        s.at(0, 0, deg, () => {
          s.put(name + (near ? 'Near' : 'Far'), 0, 0, 0, r, r * p.tilt);
          for (let i = 0; i < 8; i++) {
            const a = ((i + way * turn * 0.8) / 8) * TAU;
            const [x, y] = [Math.cos(a) * 21.5 * r, Math.sin(a) * 21.5 * r * p.tilt];
            if (Math.sin(a) > 0 === near) s.at(x, y, -deg, () => eye(s, 0, 0, 1.8, p, 0.4, 0));
          }
        });
    };
    s.far(() => crossing(false));
    s.put('hoop');
    for (let i = 0; i < PARTS; i++) {
      const a = ((i + turn) / PARTS) * TAU;
      const [x, y] = [Math.cos(a) * 26.8, Math.sin(a) * 26.8];
      s.put('stud', x, y, (a * 180) / Math.PI);
      // Each looks where the great one looks.
      eye(s, x, y, 2.3, p, p.lx / 3, p.ly / 3);
    }
    s.put('great');
    if (p.open > 0.12) {
      const wide = p.open > 1 ? 5 : 6.6;
      s.put(red ? 'red' : 'iris', p.lx + Math.sin(now * 0.9) * 0.4, p.ly, 0, wide);
      s.glow(p.lx, p.ly, 13, red ? 0xff5030 : 0x9cdcff, 0.2 + p.glow * 0.4);
    }
    const shut = 11.4 * (1 - Math.min(1, p.open)) + 1.4;
    lid(s, -1, shut);
    lid(s, 1, shut);
    crossing(true);
  });
}

const spin = (more: Partial<Rims>): [number, Partial<Rims>][] => [
  [0, more],
  [1, more],
];

export const wheel = creature<Rims>({
  id: 'wheel',
  reach: 74,
  middle: 30,
  line: 0.12,
  ink: 0x0c0807,
  back: [0xffe6a8, 0.4],
  pieces: WHEEL,
  rest,
  clips: clipsOf<Rims>(
    {
      idle: { span: 1, loops: true, keys: spin({}) },
      walk: { span: 1, loops: true, keys: spin({ lx: 3.4 }) },
      hurt: {
        span: 1,
        loops: true,
        keys: [
          [0, { open: 0.2, wing: -10, beat: 0, tilt: 0.7, span: 0.6 }],
          [1, { open: 0.3, wing: -14, beat: 0, tilt: 0.8, span: 0.6 }],
        ],
      },
    },
    {
      gaze: {
        span: 20,
        loops: true,
        warn: [
          [0.4, { open: 0, wing: 10, beat: 0 }],
          [1, { open: 1.05, lx: 0, glow: 1, wing: 56, beat: 0, tilt: 0.2 }],
        ],
        hit: spin({ open: 1.05, lx: 0, glow: 1, wing: 50, beat: 4, tilt: 0.25 }),
      },
      roll: {
        span: 12,
        loops: true,
        // It wraps itself in its wings.
        warn: [[1, { open: 0.4, wing: -58, span: 0.1, beat: 0, tilt: 0.9, lx: 0 }]],
        hit: spin({ open: 0.4, wing: -58, span: 0.1, beat: 0, tilt: 0.95, lx: 4, roll: 3 }),
      },
      watch: {
        span: 26,
        loops: true,
        warn: [[1, { open: 0, wing: 20, beat: 0, span: 0.7, glow: 0.6 }]],
        hit: spin({ open: 0, wing: 24, beat: 5, span: 0.7, glow: 0.6 }),
      },
      plumes: {
        span: 15,
        loops: true,
        warn: [[1, { wing: 84, span: 0.45, beat: 0, open: 0.6 }]],
        hit: [
          [0, { wing: 74, span: 0.6, beat: 0 }],
          [0.3, { wing: 6, span: 1.15, beat: 0 }],
          [1, { wing: 74, span: 0.6, beat: 0 }],
        ],
      },
      behold: {
        span: 20,
        warn: [
          [0.3, { open: 0, wing: -30, span: 0.3, beat: 0, lx: 0 }],
          [0.75, { open: 0, wing: 10, span: 0.7, beat: 0, lx: 0, glow: 0.7 }],
          [1, { open: 0.5, wing: 40, span: 1, beat: 0, lx: 0, glow: 1 }],
        ],
        hit: [
          [0, { open: 1.15, wing: 62, span: 1.2, beat: 0, lx: 0, glow: 1.3, tilt: 0.1 }],
          [1, { open: 1, wing: 50, span: 1, beat: 0, lx: 0, glow: 0.7 }],
        ],
      },
    },
  ),
  draw,
});
