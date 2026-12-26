import type { Tones } from '../../art/carve';
import { P } from '../palette';
import { type Clip, type P2 } from './clips';
import { HORN, dice, lock, seams } from './hide';
import { creature, type Piece, type Stage } from './stage';

/** Grave Maw: a throat as wide as a coffin that lives under graves. It stands out of the ground at (0, 0). */
interface Maw {
  bend: number;
  open: number;
  nod: number;
  /** How it writhes. */
  coil: number;
}

const rest: Maw = { bend: 0, open: 14, nod: 8, coil: 1 };
const clips: Record<string, Clip<Maw>> = {
  move: { span: 1, loops: true, keys: [[0, {}]] },
  windup: {
    span: 1,
    keys: [
      [0, {}],
      [1, { bend: -6, open: 28, nod: 0, coil: 2.4 }],
    ],
  },
  strike: { span: 1, loops: true, keys: [[0, { bend: 6, open: 46, nod: 24 }]] },
  hurt: { span: 1, loops: true, keys: [[0, { bend: -8, open: 34, nod: -8, coil: 3 }]] },
};

const HIDE: Tones = [0x0a0607, 0x22161a, 0x40292c, 0x664340, 0xa2735f, 0xe6b890];
const FLESH: Tones = [0x16040a, 0x3c0c14, 0x741c22, 0xae3630, 0xe07058, 0xffc4a0];

const pieces: Record<string, Piece> = {
  /** One ring of hide, swallowed by the one above. */
  ring: {
    box: [-11.4, -6.6, 11.4, 6.4],
    paint(b) {
      const o =
        '!-7.4,-5.6 0,-4.4 !7.4,-5.6 9,-2.4 9.4,1.6 !8.2,4.8 4,5.8 0,6.1 -4,5.8 !-8.2,4.8 -9.4,1.6 -9,-2.4';
      b.form(o, HIDE, { shade: 2.4, glint: 0.6, ink: 0.12 });
      b.within(o, () => {
        for (let i = 0; i < 22; i++) {
          const x = -9 + i * 0.86;
          b.stroke(
            `${x * 0.92},-5 ${x},0 ${x * 0.96},6`,
            HIDE[i % 4 === 1 ? 4 : 0],
            0.36,
            i % 4 === 1 ? 0.35 : 0.4,
          );
        }
        // Round from side to side.
        b.veil(o, 0x000000, 0.8, [3, 0], [-9.6, 0]);
        b.veil(o, 0x000000, 0.4, [6, 0], [10, 0]);
        b.stroke('-9,3.4 -4,4.7 0,5 4,4.7 9,3.4', HIDE[4], 0.5, 0.4);
        for (let i = 0; i < 6; i++) {
          const [x, y] = [-7 + dice(i, 4) * 14, -3 + dice(i, 8) * 6];
          b.gem(x, y, 0.3 + dice(i, 2) * 0.3, FLESH);
        }
      });
    },
  },
  spike: lock(HORN, 5.4, 1.3, 0.25),
  lid: {
    box: [-6, -15, 6, 15],
    paint(b) {
      const o = '!-2.4,-13.4 !2.2,-13.4 !4.4,-7 !2.8,13.4 !-3,13.4 !-4.4,-7';
      b.form(o, P.driftwood, { shade: 1.2, glint: 0.4, lift: -1, ink: 0.14 });
      b.within(o, () => {
        for (const x of [-2.6, -0.8, 1.2, 2.8])
          b.stroke(`${x},-13 ${x + 0.2},0 ${x - 0.1},13`, P.driftwood[0], 0.3, 0.8);
        for (let i = 0; i < 14; i++) {
          const [x, y] = [-3.6 + dice(i, 3) * 7, -12 + dice(i, 6) * 22];
          b.stroke(`${x},${y} ${x + 0.2},${y + 3}`, P.driftwood[i % 2 ? 4 : 1], 0.16, 0.5);
        }
      });
      b.trim('0,-10 0,3', P.tarnish, 0.9);
      b.trim('-2.8,-6 2.8,-6', P.tarnish, 0.9);
      for (const [x, y] of [
        [-2, -12.4],
        [1.8, -12.4],
        [-2.4, 12.4],
        [2.2, 12.4],
      ])
        b.gem(x, y, 0.4, P.scorched);
      b.form('!-3.4,6 !-1,8 !-2.4,11 !-4,12', FLESH, { shade: 0.5, glint: 0.2, ink: 0.08 });
    },
  },
  throat: {
    box: [-8, -7, 8, 6],
    paint(b) {
      b.form('-7,0 -5,-4.4 0,-5.8 5,-4.4 7,0 5,3.8 0,4.8 -5,3.8', FLESH, {
        shade: 1.6,
        glint: 0.3,
        ink: 0.12,
      });
      b.flat('-4.4,-.4 -3,-3 0,-3.8 3,-3 4.4,-.4 3,1.8 0,2.6 -3,1.8', 0x120206);
      b.glow(0, -0.8, 4.6, 0xff8a24, 1);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        b.form(
          `!${c * 5 - s * 0.6},${s * 3.6 + c * 0.6 - 0.4} !${c * 2.8},${s * 2 - 0.5} !${c * 5 + s * 0.6},${s * 3.6 - c * 0.6 - 0.4}`,
          P.bone,
          { shade: 0.2, glint: 0.1, ink: 0.06 },
        );
      }
    },
  },
  /** One of four jaws. It points up, and is wet on its right side. */
  jaw: {
    box: [-9, -26, 9, 5],
    paint(b) {
      b.form('!-.8,-18 .6,-21.4 !2.6,-25 2.4,-21 !2,-17', HORN, {
        shade: 0.5,
        glint: 0.3,
        ink: 0.1,
      });
      const o = '!-5,3 -7.4,-3 -6.6,-9 -3.4,-14.6 -.8,-18.6 !1.6,-20.4 2,-14 3.8,-8.6 5.2,-3 !4,3';
      b.form(o, HIDE, { shade: 2.2, glint: 0.5, ink: 0.12 });
      b.form('!1.2,-17.6 1.8,-12 3.4,-7 4.4,-2 !3.6,2 .8,1.4 -.8,-3 .2,-10', FLESH, {
        shade: 1.2,
        glint: 0.3,
        ink: 0.1,
      });
      for (const y of [-13, -10, -7, -4, -1])
        b.stroke(
          `${0.2 + (y + 13) * 0.05},${y} ${2},${y + 0.9} ${3.4 + (y + 13) * 0.06},${y + 0.6}`,
          FLESH[1],
          0.4,
          0.7,
        );
      for (const [x, y, l] of [
        [1.6, -16, 4],
        [2.1, -13, 4.6],
        [2.9, -10, 4.8],
        [3.7, -7, 4.6],
        [4.4, -4, 4],
        [4.6, -1.2, 3.2],
      ])
        b.form(
          `!${x - 0.6},${y - 0.9} ${x + l * 0.5},${y - 0.8} !${x + l},${y + 0.5} ${x + l * 0.4},${y + 0.6} !${x - 0.4},${y + 0.9}`,
          P.bone,
          { shade: 0.3, glint: 0.16, ink: 0.08 },
        );
      b.stroke('-5,1 -6,-5 -3,-13 0,-18', HIDE[5], 0.4, 0.4);
      seams(b, ['-4.6,-2 -3,-5 -4.4,-8 -2.6,-11'], P.ember, 0.3);
    },
  },
};

const N = 7;

function draw(s: Stage, p: Maw, _: number, now: number): void {
  const at = (i: number): P2 => {
    const u = i / N;
    return [
      p.bend * u * u * 1.6 +
        Math.sin(u * 4 + now * 3 * Math.min(1.6, p.coil)) * (0.6 + p.coil * 0.5) * u,
      14 - u * 41,
    ];
  };
  for (let i = 0; i < N; i++) {
    const [x, y] = at(i + 0.6);
    const [x1] = at(i + 1.4);
    const r = 0.94 + Math.sin(i * 0.9 - now * 4) * 0.06 * p.coil;
    const lean = (x1 - x) * 5;
    for (const f of [-1, 1])
      if ((i + (f > 0 ? 1 : 0)) % 2)
        s.at(
          x + f * 7.6 * r,
          y - 1,
          lean,
          () => s.put('spike', 0, 0, -f * (112 + Math.sin(now * 3 + i) * 6)),
          f,
          1,
        );
    s.put('ring', x, y, lean, r, 1);
  }
  // The lid of someone's coffin has grown into its back.
  const [bx, by] = at(4);
  s.put('lid', bx - 6.6, by - 1, 6 + p.bend);
  const [hx, hy] = at(N);
  // Four jaws around a throat that glows.
  s.at(hx, hy, p.bend * 2 + p.nod, () => {
    const gape = p.open + Math.sin(now * 3.4) * 5;
    const jaw = (deg: number, side: number): void =>
      s.at(0, 0, 0, () => s.put('jaw', 0, 2, -deg), side, 1);
    s.far(() => {
      jaw(gape * 0.55, 1);
      jaw(gape * 0.5, -1);
    });
    s.put('throat', 0, -1);
    s.glow(0, -6, 12, 0xff7a24, 0.3 + p.open * 0.008);
    jaw(gape, 1);
    jaw(gape * 1.06, -1);
  });
}

export const maw = creature<Maw>({
  id: 'maw',
  ink: 0x070405,
  back: [0xe87838, 0.4],
  line: 0.12,
  reach: 46,
  middle: 20,
  rest,
  clips,
  pieces,
  draw,
});
