import type { Tones } from '../../art/carve';
import { P } from '../palette';
import { TAU, type Clip, type P2 } from './clips';
import { seams, teeth } from './hide';
import { creature, type Piece, type Stage } from './stage';
import { WHEEL, eye, lid, type Rims } from './wheel';

/** Those that hang in the air and dive: the Cinder Skull, and the Ophan of Heaven. */
interface Flyer {
  jaw: number;
  tilt: number;
  /** 1 when it falls on somebody. */
  dive: number;
  /** How hard it burns, or stares. */
  glow: number;
  open: number;
}

const rest: Flyer = { jaw: 8, tilt: 0, dive: 0, glow: 0.3, open: 0.8 };
const clips: Record<string, Clip<Flyer>> = {
  move: { span: 1, loops: true, keys: [[0, {}]] },
  windup: {
    span: 1,
    keys: [
      [0, {}],
      [1, { jaw: 36, tilt: -18, glow: 1, open: 1.1 }],
    ],
  },
  strike: { span: 1, loops: true, keys: [[0, { jaw: 28, tilt: 6, dive: 1, glow: 1, open: 1.05 }]] },
  hurt: { span: 1, loops: true, keys: [[0, { jaw: 18, tilt: 26, glow: 0.1, open: 0.3 }]] },
};
/** The middle of their body. */
const MID = -8;

const CHAR: Tones = [0x080506, 0x241712, 0x4e3828, 0x866a4c, 0xc4a478, 0xf6e4b8];

const lick = (t: Tones): Piece => ({
  box: [-3, -5, 20, 5],
  clean: true,
  bare: true,
  paint(b) {
    b.flat('!-2,-3 4,-3.8 9,-1.4 13,-2 !18,.6 12,1.4 8,3 3,3.4 !-2,3', t[1], 0.85);
    b.flat('!-2,-2.2 4,-2.6 8,-.8 !14,.4 8,1.8 3,2.4 !-2,2.2', t[2], 0.95);
    b.flat('!-2,-1.4 3,-1.6 !10,.2 4,1.4 !-2,1.4', t[3]);
    b.flat('!-2,-.7 !6,.1 !-2,.8', t[5]);
  },
  aura: [4, t[2], 0.5, 6, 0],
});

const SKULL =
  '-7.4,-1.4 -7.6,-6 -4,-9.4 1,-9.8 5.6,-8 7.8,-4.4 !8.2,-2 !7.4,-.8 8.4,1 !7.6,3.2 4.6,3.4 1.8,3.2 !-.8,4.4 -3.6,3.4 -5.6,1.4';

const skullPieces: Record<string, Piece> = {
  lick: lick(P.ember),
  spine: {
    box: [-2.6, -2.6, 2.6, 2.6],
    paint(b) {
      b.form('!-1.9,-2.2 0,-.9 !1.9,-2.2 1.2,0 !1.9,1.8 0,1 !-1.9,1.8 -1.2,0', CHAR, {
        shade: 0.6,
        glint: 0.2,
        ink: 0.1,
      });
      b.glow(0, 0, 1.4, 0xff7a24, 0.6);
    },
  },
  skull: {
    box: [-10, -12, 11, 7],
    paint(b) {
      b.form(SKULL, CHAR, { shade: 2.4, glint: 0.6, ink: 0.12 });
      b.glow(5, -1, 9, 0xff7a24, 0.4);
      b.form('!.6,-5.2 4,-6 !8.2,-4.2 5,-4 !1.4,-3.8', CHAR, {
        shade: 0.5,
        glint: 0.3,
        lift: 0.4,
        ink: 0.08,
      });
      for (const o of [
        '1.4,-4 4,-4.2 5,-2.2 3.6,-.2 1.6,-.8 .8,-2.4',
        '6.2,-3.8 7.8,-3.6 8,-1.8 7,-.8 6,-1.6',
      ])
        b.flat(o, 0x0a0304);
      b.glow(3, -2.2, 2.6, 0xffa030, 1);
      b.glow(7, -2.4, 1.6, 0xffa030, 1);
      b.gem(3.1, -2.1, 0.5, P.ember);
      b.gem(7, -2.3, 0.36, P.ember);
      b.flat('!5.4,-.2 !6.4,-.4 !6.8,1.4 !5.2,1.4', 0x0a0304);
      b.stroke('-1,-1 1,.8 3.4,1.2', CHAR[0], 0.4, 0.8);
      b.stroke('-4,-3 -2,-1 -2.4,2', CHAR[0], 0.7, 0.4);
      // It died of this one.
      b.flat('!-4.4,-7.6 !-2.4,-9 !-1.2,-6 !-2.6,-4.8', 0x0a0304);
      seams(
        b,
        ['-2.4,-5 -.8,-3.4 -2,-1 -.6,1', '-1.4,-6.4 1,-7 3,-6.6', '-4,-6 -6,-4 -5.6,-2'],
        P.ember,
        0.26,
      );
      teeth(b, 3, 2, 7.4, 6, 1.7);
    },
  },
  jaw: {
    box: [-3, -3, 9.4, 6.6],
    paint(b) {
      teeth(b, 1.7, 2.2, 6.8, 5, -1.7);
      b.form('!-1.4,-1.4 .4,-.6 1.4,1.4 4,2 !7.6,1.6 !8,3.4 5.6,5 2,4.8 -.6,3', CHAR, {
        shade: 0.9,
        glint: 0.26,
        ink: 0.1,
      });
    },
  },
};

function drawSkull(s: Stage, p: Flyer, _: number, now: number): void {
  const bob = Math.sin(now * 3) * 0.5;
  s.at(0, MID + bob, 0, () => {
    s.glow(0, 0, 24, 0xff6a1c, 0.3 + p.glow * 0.3);
    // Fire streams away from it, further when it dives.
    for (let layer = 0; layer < 2; layer++)
      for (let i = 0; i < 9; i++) {
        const deg = 172 + i * 13 - p.dive * (i * 5 + 4) + Math.sin(now * 7 + i * 1.9) * 8;
        const a = (deg * Math.PI) / 180;
        const l =
          (0.62 + 0.3 * Math.sin(now * 9 + i * 2.3) + p.dive * 0.5 + p.glow * 0.14) *
          (layer ? 0.66 : 1);
        s.put('lick', Math.cos(a) * 4, Math.sin(a) * 4 - 1, deg, l, layer ? 0.8 : 1);
      }
    // What is left of its neck trails behind it.
    for (let i = 5; i >= 0; i--) {
      const u = i / 5;
      const sway = Math.sin(now * 4 - i * 0.7) * u * 2.4;
      const [x, y] = [-3 - u * (6 + p.dive * 9), 4 + u * (12 - p.dive * 9) + sway * p.dive];
      s.put('spine', x + sway * (1 - p.dive), y, 24 + p.dive * 56 + sway * 6, 1 - u * 0.44);
    }
    s.at(0.4, 0, p.tilt + Math.sin(now * 2.2) * 3, () => {
      s.put('jaw', -1.4, 3, p.jaw + Math.sin(now * 5) * 3);
      if (p.glow > 0.4) s.glow(4, 4, 8, 0xff8a24, p.glow * 0.4);
      s.put('skull');
    });
  });
}

export const cinderSkull = creature<Flyer>({
  id: 'cinderSkull',
  ink: 0x080404,
  back: [0xff9a48, 0.5],
  reach: 40,
  middle: 10,
  rest,
  clips,
  pieces: skullPieces,
  draw: drawSkull,
});

/** Drawn as large as the great wheel, and then made smaller. */
const SIZE = 0.32;

function drawOphan(s: Stage, p: Flyer, _: number, now: number): void {
  const looks: Rims = {
    open: p.open,
    lx: 2,
    ly: 0,
    wing: 0,
    span: 1,
    beat: 0,
    tilt: 0.4,
    glow: p.glow,
    roll: 0,
  };
  s.at(
    0,
    MID + Math.sin(now * 2.2) * 0.6,
    p.tilt * 0.4,
    () => {
      s.glow(0, 0, 60, p.glow > 0.6 ? 0xff7040 : 0xffd890, 0.14 + p.glow * 0.16);
      const wing = (side: number): void =>
        s.at(
          side * 9,
          -4,
          0,
          () => {
            const beat = Math.sin(now * 8) * (9 + p.dive * 5);
            for (let i = 5; i >= 0; i--)
              s.put(
                `quill${i % 2}`,
                4,
                i * 2,
                -34 - p.dive * 26 + i * 17 + beat * (1 - i * 0.1),
                1.06 - i * 0.1,
                1.5,
              );
            for (let i = 3; i >= 0; i--)
              s.put('covert', 4, i * 2, -30 - p.dive * 26 + i * 18 + beat, 1.1 - i * 0.1, 1.5);
          },
          side,
          1,
        );
      s.far(() => wing(1));
      wing(-1);
      const turn = now * (0.5 + p.dive * 2);
      const cross = (near: boolean): void =>
        s.at(0, 0, -24, () =>
          s.put(
            near ? 'brassNear' : 'brassFar',
            0,
            0,
            0,
            1.36,
            1.36 * (0.36 + Math.sin(now * 1.4) * 0.08),
          ),
        );
      s.far(() => cross(false));
      s.put('hoop');
      for (let i = 0; i < 8; i++) {
        const a = ((i + turn) / 8) * TAU;
        const at: P2 = [Math.cos(a) * 26.8, Math.sin(a) * 26.8];
        s.put('stud', ...at, (a * 180) / Math.PI, 1.2);
        eye(s, ...at, 3, looks, 0.5, 0);
      }
      s.at(
        0,
        0,
        0,
        () => {
          s.put('great');
          s.put(p.glow > 0.6 ? 'red' : 'iris', 2.4 + Math.sin(now) * 0.6, 0, 0, 6.4);
          const shut = 11.4 * (1 - Math.min(1, p.open)) + 1.4;
          lid(s, -1, shut);
          lid(s, 1, shut);
        },
        1.16,
      );
      cross(true);
    },
    SIZE,
  );
}

export const ophan = creature<Flyer>({
  id: 'ophan',
  ink: 0x0c0807,
  back: [0xffe2a0, 0.4],
  line: 0.26,
  reach: 34,
  middle: 10,
  rest,
  clips,
  pieces: WHEEL,
  draw: drawOphan,
});
