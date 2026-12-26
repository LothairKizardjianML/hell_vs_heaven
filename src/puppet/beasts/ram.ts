import type { Tones } from '../../art/carve';
import { toned, type Brush, type Line } from '../brush';
import { P } from '../palette';
import { clipsOf, joint, TAU, tread, wave, type P2 } from './clips';
import { dice, eyeball, iris, lock, seams, shank, strut } from './hide';
import { creature, type Piece, type Stage } from './stage';

interface Beastly {
  dx: number;
  dy: number;
  pitch: number;
  long: number;
  high: number;
  pair: number;
  /** Forelegs: forward, and up. */
  paw: number;
  lift: number;
  /** Where the head is held, and how it is bowed. */
  hx: number;
  hy: number;
  head: number;
  jaw: number;
  /** The halo: how far it is drawn, how high above the head, and whether its eyes are open. */
  halo: number;
  up: number;
  eyes: number;
}

const rest: Beastly = {
  ...{ dx: 0, dy: 0, pitch: 0, long: 0, high: 0, pair: 0, paw: 0, lift: 0 },
  ...{ hx: 31, hy: -45, head: 18, jaw: 0, halo: 1, up: 0, eyes: 0.4 },
};

/** Skin like a statue's that stood in the rain, and wool that has never been shorn. */
const SKIN: Tones = [0x171311, 0x3f372f, 0x6e6355, 0xa09480, 0xd0c5aa, 0xfff4da];
const FLEECE: Tones = [0x241c18, 0x584c40, 0x94866f, 0xc6b796, 0xeee0c0, 0xfffaea];
const GOLD: Tones = [0x3a2208, 0x8a5c1c, 0xc8923a, 0xf0c868, 0xffeeb0, 0xffffff];

const veined =
  (seed: number) =>
  (b: Brush, o: Line): void =>
    b.within(o, () => {
      for (let i = 0; i < 16; i++) {
        const [x, y] = [-8 + dice(i, seed) * 16, dice(i, seed + 2) * 16 - 2];
        b.stroke(
          `${x},${y} ${x + 0.8},${y + 2} ${x + 0.2},${y + 4}`,
          SKIN[i % 3 ? 1 : 4],
          0.18,
          0.35,
        );
      }
    });

const TRUNK =
  '-9,2 -8.4,-7 -1,-11.6 9,-10.4 19,-10.6 32,-14.4 42,-10 45,0 40,10.6 32,13 22,8.6 12,4.4 4,5 -3,8.4 -7,7';

const trunk: Piece = {
  box: [-12, -18, 48, 17],
  paint(b) {
    b.form(TRUNK, SKIN, { shade: 4.4, glint: 0.9, ink: 0.12 });
    veined(4)(b, TRUNK);
    b.within(TRUNK, () => {
      for (let i = 0; i < 7; i++) {
        const x = 14 + i * 3.4;
        const o = `${x},${-8 - i * 0.4} ${x + 2.4},-1 ${x + 0.6},${6 + i * 0.8}`;
        b.stroke(o, SKIN[0], 1.3, 0.6);
        b.at(-0.9, 0, 0, () => b.stroke(o, SKIN[4], 0.4, 0.6));
      }
    });
    // Old wounds, closed with gold.
    seams(b, ['-5,-7 -1,-2 -3,3 -1,6', '-1,-2 4,-1 6,-4', '4,-1 8,2'], GOLD, 0.5);
  },
};

/** A long tress of wool: several strands that wind around each other and end in a point. */
const tress = (l: number, w: number, seed: number, lift: number): Piece => ({
  box: [-w - l * 0.45, -w, w + 1.4, l + 0.6],
  clean: true,
  long: l,
  paint(b) {
    const tip = -l * 0.3;
    const o = `${-w},${-w * 0.3} 0,${-w * 0.9} ${w},${-w * 0.3} ${w * 0.86},${l * 0.3} ${w * 0.2},${l * 0.56} ${tip * 0.36 + w * 0.34},${l * 0.8} !${tip},${l} ${tip * 0.7 - w * 0.4},${l * 0.72} ${-w * 0.9},${l * 0.5} ${-w * 0.8},${l * 0.26}`;
    b.form(o, FLEECE, { shade: w * 0.55, glint: w * 0.16, ink: 0.08, lift });
    b.within(o, () => {
      for (let i = 0; i < 9; i++) {
        const u = -1 + (i / 8) * 2;
        const j = (dice(i, seed) - 0.5) * 0.5;
        b.stroke(
          `${w * u},${-w * 0.4} ${w * (u * 0.84 + 0.1)},${l * 0.28} ${w * (u * 0.7 - 0.34 + j)},${l * 0.54} ${tip * 0.5 + w * u * 0.3},${l * 0.8} ${tip},${l}`,
          toned(FLEECE, i % 3 === 1 ? 4.7 + lift : i % 2 ? 0 : 1),
          i % 3 === 1 ? 0.24 : 0.34,
          i % 3 === 1 ? 0.6 : 0.5,
        );
      }
    });
  },
});

/** A curl of wool, wound like a shell. */
const curl = (way: number): Piece => ({
  box: [-1.25, -1.25, 1.25, 1.25],
  clean: true,
  paint(b) {
    b.form('-1,0 -.72,-.76 0,-1.02 .74,-.7 1,0 .7,.74 0,1 -.74,.72', FLEECE, {
      shade: 0.4,
      glint: 0.12,
      ink: 0.05,
    });
    const wind = (q: number): Line =>
      Array.from({ length: 13 }, (_, i) => {
        const a = i * 0.72 + q;
        const r = 0.92 - i * 0.068;
        return `${way * Math.cos(a) * r},${Math.sin(a) * r}`;
      }).join(' ');
    b.stroke(wind(0), FLEECE[0], 0.16, 0.7);
    b.stroke(wind(0.3), FLEECE[5], 0.09, 0.8);
    b.stroke(wind(-0.6), FLEECE[1], 0.08, 0.6);
  },
});

/** A horn that winds outward from its root. Gold has been let into every third ring. */
const spiral = (size: number, turns: number): Piece => ({
  box: [-size * 1.7, -size * 0.7, size * 1.7, size * 2.7],
  paint(b) {
    const at = (u: number, k: number): [number, number] => {
      const a = -Math.PI * 0.5 - u * TAU * turns;
      const r = size * (1 - u * 0.62) + size * 0.42 * (1 - u * 0.86) * k;
      return [Math.cos(a) * r, Math.sin(a) * r + size];
    };
    const n = 22;
    const side = (k: number): string[] =>
      Array.from({ length: n + 1 }, (_, i) => at(i / n, k).join());
    const o = [...side(1), ...side(-1).reverse()]
      .map((q, i) => (i === 0 || i === n * 2 + 1 ? `!${q}` : q))
      .join(' ');
    b.form(o, P.horn, { shade: size * 0.2, glint: size * 0.05, ink: 0.12 });
    // The hollow that runs along its inner side.
    const groove = (k: number): Line =>
      Array.from({ length: n + 1 }, (_, i) => at(i / n, k).join()).join(' ');
    b.stroke(groove(-0.5), P.horn[0], size * 0.14, 0.45);
    b.stroke(groove(0.5), P.horn[5], size * 0.06, 0.5);
    const rings = Math.round(size * 2.6);
    for (let i = 1; i < rings; i++) {
      const u = (i / rings) ** 0.9;
      const [p, m, q] = [at(u - 0.008, 0.98), at(u + 0.012, 0), at(u - 0.008, -0.98)];
      const line = `${p} ${m} ${q}`;
      const gold = i % 4 === 2;
      b.stroke(line, gold ? GOLD[0] : P.horn[0], size * (gold ? 0.13 : 0.07), 0.9, 0.7);
      if (gold) b.stroke(line, GOLD[3], size * 0.07, 1, 0.8);
      else b.at(0.12, -0.12, 0, () => b.stroke(line, P.horn[5], size * 0.03, 0.5));
    }
  },
});

const face: Piece = {
  box: [-15, -31, 18, 24],
  paint(b) {
    // The seventh horn stands alone, straight up.
    b.at(3.4, -8, 15, () => {
      const o = '!-2.3,1 -1.5,-8 -.5,-16 !.5,-21 1,-14 1.7,-7 !2.3,1';
      b.form(o, GOLD, { shade: 1, glint: 0.3, lift: -0.8, ink: 0.12 });
      for (let i = 0; i < 9; i++) {
        const y = -0.6 - i * 2;
        const w = 2 - i * 0.18;
        b.stroke(`${-w},${y + 1} 0,${y + 0.5} ${w},${y - 0.7}`, GOLD[0], 0.36, 0.8, 0.5);
      }
    });
    // A long calm face, too much like that of a man.
    const o =
      '-8,-4.6 -5,-9.8 1,-10 5.6,-8.4 8.4,-4 12,1.8 14.8,6.2 !14.6,8.8 12.2,10.2 8.6,9.6 5,7.4 1.6,5 -3,5.4 -7.4,2.6';
    b.form(o, SKIN, { shade: 2.4, glint: 0.6, ink: 0.12 });
    b.stroke('3.6,-8 8,-2.6 13,5', SKIN[5], 0.7, 0.45);
    b.stroke('-4,-5 0,.6 5.6,4.8 10,7', SKIN[0], 1.1, 0.4);
    b.stroke('-1,-7.6 3,-5.6 6,-4.6', SKIN[0], 0.6, 0.6);
    b.stroke('8.8,8.4 11.4,8 13.8,7.8', SKIN[0], 0.4, 0.9);
    b.flat('12.4,5.4 13.8,5.7 13.6,6.7 12.6,6.4', SKIN[0]);
    for (const l of ['7,1 9,4 11.6,6.6', '-6,-2 -3,1 -2,4', '9.6,-1 11.6,2.6'])
      b.stroke(l, SKIN[1], 0.24, 0.6);
    // It has wept gold from each of its eyes.
    for (const l of ['4.8,-.8 5.4,2 5,5.6', '.6,.2 .8,2.6 .2,4.6', '7.8,2.8 8.8,5 8.6,7.8'])
      b.stroke(l, GOLD[3], 0.4, 0.8);
    seams(b, ['-6.6,-3 -3.4,-2.6 -2.4,-6 -.4,-8.8'], GOLD, 0.34);
    // Ear.
    b.form('!-3.6,-3.4 -9,-3 !-13.6,1 -9,2.6 !-3.4,1.4', SKIN, {
      shade: 1.1,
      glint: 0.3,
      ink: 0.1,
    });
    b.stroke('-4.4,-1 -8,-.6 -11.6,.8', SKIN[0], 0.9, 0.7);
    b.form('!-6.6,2 -7.4,4.4 -6.6,6.2 -5.8,4.4', GOLD, { shade: 0.4, glint: 0.2, ink: 0.08 });
    // Its beard is braided, with a bell in it.
    for (let i = 0; i < 4; i++) {
      const y = 10 + i * 2.2;
      const w = 1.7 - i * 0.16;
      b.form(`${7 - w},${y + 0.3} 7,${y - 0.9} ${7 + w},${y + 0.3} !7,${y + 2.4}`, FLEECE, {
        shade: 0.5,
        glint: 0.16,
        ink: 0.08,
      });
      b.stroke(`${7 - w * 0.6},${y} 7,${y + 1.7}`, FLEECE[0], 0.2, 0.6);
    }
    b.stroke('5.6,14.4 7,15 8.4,14.4', GOLD[3], 0.6, 1, 0.8);
    b.form('!5.8,18 7,17.2 !8.2,18 8.4,20 !9.2,21.8 7,22.4 !4.8,21.8 5.6,20', GOLD, {
      shade: 0.7,
      glint: 0.3,
      lift: -0.4,
      ink: 0.1,
    });
    b.gem(7, 22.6, 0.5, GOLD);
  },
};

const chin: Piece = {
  box: [-4, -3, 11, 6.6],
  paint(b) {
    b.flat('0,-.4 8,1 7.4,2.6 .6,1.6', 0x3a1416);
    b.form('!-2.6,-.8 2,.8 8,1.5 !9,2.4 7.6,4 3,4.6 !-2.4,2.8', SKIN, {
      shade: 1,
      glint: 0.3,
      ink: 0.1,
    });
  },
};

const hoof: Piece = {
  box: [-4.6, -6, 6.4, 3.6],
  paint(b) {
    b.form('!-2.2,-1.6 0,-2.2 !2.2,-1.8 3.6,.4 !4.8,2.5 1,2.6 !-3,2.5 -2.8,.4', GOLD, {
      shade: 0.9,
      glint: 0.3,
      lift: -0.9,
      ink: 0.1,
    });
    b.stroke('.8,-1.6 1.2,.4 1.8,2.5', GOLD[0], 0.4, 0.9);
    for (const [x, l] of [
      [-1.8, 3.4],
      [0.2, 3.8],
      [1.8, 3],
    ])
      b.form(
        `!${x - 1.1},-4.6 ${x},-5.2 !${x + 1.1},-4.6 ${x + 0.6},${-4 + l * 0.5} !${x - 0.9},${-4 + l}`,
        FLEECE,
        { shade: 0.5, glint: 0.16, ink: 0.08 },
      );
  },
};

/** Half of the halo, as if one stood right below it. */
const band = (near: boolean): Piece => ({
  box: [-17, near ? -1 : -17, 17, near ? 17 : 1],
  clean: true,
  paint(b) {
    const arc = (r: number): string[] =>
      Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * Math.PI * (near ? 1 : -1);
        return `${Math.cos(a) * r},${Math.sin(a) * r}`;
      });
    const o = [...arc(16), ...arc(14).reverse()]
      .map((q, i) => (i % 13 === 0 || i % 13 === 12 ? `!${q}` : q))
      .join(' ');
    b.form(o, GOLD, { shade: 0.4, glint: 0.2, ink: 0.1 });
    b.stroke(arc(15).join(' '), GOLD[5], 0.5, 0.8, 1);
  },
});

/** Wool lies in shadow under the belly, and in the light on its back. */
const TONES = [-1.5, -0.9, -0.4, 0.1, 0.5] as const;

const PIECES: Record<string, Piece> = {
  trunk,
  face,
  chin,
  hoof,
  near: band(true),
  over: band(false),
  thorn: lock(GOLD, 4, 0.6, 0.1),
  ...Object.fromEntries(
    TONES.flatMap((lift, k) =>
      [2.7, 2.4, 2.9].map((w, i) => [`tress${k}${i}`, tress(12, w, 1 + i * 6, lift)]),
    ),
  ),
  curl0: curl(1),
  curl1: curl(-1),
  horn0: spiral(9.4, 1.04),
  horn1: spiral(6.2, 0.94),
  horn2: spiral(4.2, 0.8),
  thigh: shank(SKIN, 10, 8.4, 3.4, veined(1), 0.36),
  shin: shank(SKIN, 11, 3.4, 1.8, veined(2)),
  upper: shank(SKIN, 13, 7, 2.9, veined(3), 0.34),
  cannon: strut(SKIN, 13, 2.2, 1.7),
  neck: shank(SKIN, 22, 11.4, 7.4, veined(5)),
  tail: strut(SKIN, 9, 1.8, 1.3),
  eye: eyeball(GOLD),
  iris: iris([0x08101c, 0x1b3c5c, 0x3a78a4, 0x74bcdc, 0xc8f4ff, 0xffffff]),
  lash: {
    box: [-1.4, -0.6, 1.4, 1.4],
    clean: true,
    paint(b) {
      b.stroke('-1,0 0,.62 1,0', SKIN[0], 0.34, 1);
      for (const x of [-0.6, 0, 0.6]) b.stroke(`${x},.4 ${x * 1.2},1.1`, SKIN[0], 0.14, 0.9);
    },
  },
};

function draw(s: Stage, p: Beastly, t: number, now: number): void {
  const breath = Math.sin(now * 1.8);
  const hip: P2 = [-19 + p.dx, -31 + p.dy];
  const q = (p.pitch * Math.PI) / 180;
  const L = (x: number, y: number): P2 => [
    hip[0] + x * Math.cos(q) - y * Math.sin(q),
    hip[1] + x * Math.sin(q) + y * Math.cos(q),
  ];
  const chest = L(34, -1);
  const leg = (hind: boolean, far: boolean): void => {
    const root = hind ? hip : chest;
    const [fx, fy] = tread(t + (hind ? 0.5 : 0) + (far ? 0.5 - p.pair * 0.38 : 0), p.long, p.high);
    const foot: P2 = [
      (hind ? -22 : 14) +
        p.dx * 0.5 +
        fx +
        (far ? 6 : 0) +
        (hind ? 0 : p.paw + (far ? p.lift * 0.16 : 0)),
      -2.6 + fy - (hind ? 0 : p.lift * (far ? 0.82 : 1)),
    ];
    s.far(() => {
      const top: P2 = [root[0] + (far ? 4 : 0), root[1] + 6];
      if (hind) {
        const hock: P2 = [foot[0] - 4, foot[1] - 11];
        const knee = joint(top, hock, 10, 11, -1);
        s.bone('cannon', hock, foot);
        s.bone('shin', knee, hock);
        s.bone('thigh', top, knee);
      } else {
        const knee = joint(top, foot, 13, 14, p.lift > 6 ? 1 : 0.4);
        s.bone('cannon', knee, foot);
        s.bone('upper', top, knee);
      }
      s.put('hoof', ...foot, hind ? 0 : -Math.min(40, p.lift * 1.2));
    }, far);
  };
  leg(true, true);
  leg(false, true);

  // A lion's tail, tufted.
  const wag = wave(t) * 3 + breath * 1.4;
  const mid: P2 = [hip[0] - 16, hip[1] - 5 + wag * 0.4];
  const tail: P2 = [hip[0] - 20, hip[1] + 5 + wag];
  s.put('tress20', ...tail, 14 + wag * 3, 0.8, 0.9);
  s.put('tress11', ...tail, -10 + wag * 3, 0.8, 0.8);
  s.bone('tail', mid, tail);
  s.bone('tail', [hip[0] - 7, hip[1] - 4], mid, 1.1);

  // The fleece hangs in tresses, row over row, and never lies still.
  const wool = (x: number, y: number, l: number, i: number, tone: number): void => {
    const sway = Math.sin(now * 1.5 + x * 0.12 + i) * 4 + p.long * 1.1 + wave(t) * 2;
    s.put(
      `tress${tone}${i % 3}`,
      x,
      y,
      sway + (dice(i, 5) - 0.5) * 12,
      1,
      (l * (0.8 + dice(i, 9) * 0.45)) / 12,
    );
  };
  const at: P2 = [p.hx + p.dx, p.hy + p.dy + breath * 0.5];
  s.bone('neck', L(31, -5), [at[0] - 4, at[1] + 1]);
  s.put('trunk', hip[0], hip[1], p.pitch, 1, 1 + breath * 0.01);
  // It covers all of the legs but what they walk on.
  leg(true, false);
  leg(false, false);
  const rows = [
    [6, -5, 39, 3.3, 14],
    [1.6, -8, 41, 3.4, 13],
    [-3, -8, 42, 3.6, 12],
    [-7.4, -6, 41, 3.6, 10],
    [-10.6, -2, 39, 3.8, 8],
  ] as const;
  rows.forEach(([y, from, to, step, l], row) => {
    for (let x = from, i = Math.round(y + 12); x <= to; x += step, i++) {
      // Its shoulders stand higher than its back, and that sinks toward the tail.
      const spine = Math.exp(-(((x - 31) / 9) ** 2)) * 5 - Math.max(0, 3 - x) * 0.4;
      wool(...L(x, y - spine * (0.3 + row * 0.18)), l * (x < 2 ? 0.8 : 1), i, row);
    }
  });
  // Up the neck, like the mane of a lion.
  const root = L(37, -8);
  for (let r = 0; r < 3; r++)
    for (let i = 5; i >= 0; i--) {
      const u = i / 5;
      wool(
        root[0] + (at[0] - 8 - root[0]) * u + 7 - r * 6,
        root[1] + (at[1] + 1 - root[1]) * u + 9 - r * 6,
        14 - u * 3 + r,
        i * 2 + r,
        1 + r * 1.5 - (r % 2) * 0.5,
      );
    }
  s.at(at[0], at[1], p.head, () => {
    const halo = (near: boolean): void => {
      if (p.halo < 0.05) return;
      s.at(-6, -17 - p.up - breath * 0.5, -p.head * 0.5, () => {
        s.put(near ? 'near' : 'over', 0, 0, 0, p.halo, p.halo * 0.34);
        // Not a ring but a wheel of thorns, tilted toward whoever kneels.
        for (let i = 0; i < 16; i++) {
          const a = ((i + now * 0.5) / 16) * TAU;
          const [c, d] = [Math.cos(a), Math.sin(a)];
          if (d > 0 === near)
            s.put(
              'thorn',
              c * 15.4 * p.halo,
              d * 5.2 * p.halo,
              (Math.atan2(-c, d * 0.5) * 180) / Math.PI,
            );
        }
      });
    };
    if (p.halo > 0.05) s.glow(-6, -17 - p.up, 24 * p.halo, 0xffd070, 0.3);
    halo(false);
    s.far(() => {
      s.put('horn0', -1, -8, 26, 0.8);
      s.put('horn1', 2, -8, 64, 0.8);
    });
    s.put('chin', 5, 7, p.jaw);
    s.put('face');
    // Seven eyes, never all looking at the same thing.
    for (const [x, y, r] of [
      [4.8, -2.4, 1.7],
      [1.2, -5, 1.15],
      [0.4, -1, 1.15],
      [7.8, 1.6, 1.05],
      [3.8, 2.2, 0.95],
    ]) {
      if (p.eyes < 0.2) {
        s.put('lash', x, y, 0, r);
        continue;
      }
      const h = 0.35 + p.eyes * 0.65;
      s.put('eye', x, y, 0, r, r * h);
      const look = Math.sin(now * 0.7 + x * 3) * 0.24;
      s.put('iris', x + r * (0.2 + look), y, 0, r * 0.62, r * Math.min(0.62, h * 0.8));
      if (p.eyes > 0.8) s.glow(x, y, r * 3.4, 0xa8f0ff, 0.5);
    }
    s.put('curl0', -1, -9.4, 0, 3.2);
    s.put('curl1', 2.4, -10, 0, 2.4);
    s.put('horn0', -5, -9, 2);
    s.put('horn1', -1, -8.6, 44);
    s.put('horn2', 1.6, -8, 82);
    halo(true);
  });
}

export const ram = creature<Beastly>({
  id: 'ram',
  reach: 88,
  middle: 46,
  line: 0.12,
  ink: 0x0c0908,
  back: [0xffe6a8, 0.4],
  pieces: PIECES,
  rest,
  clips: clipsOf<Beastly>(
    {
      idle: {
        span: 1,
        loops: true,
        keys: [
          [0, {}],
          [0.5, { dy: 0.7, hy: -43.6, up: 1.4 }],
          [1, {}],
        ],
      },
      walk: {
        span: 1,
        loops: true,
        keys: [
          [0, { long: 9, high: 6 }],
          [0.5, { long: 9, high: 6, hy: -43, hx: 33, dy: -1, up: 1 }],
          [1, { long: 9, high: 6 }],
        ],
      },
      hurt: {
        span: 1,
        loops: true,
        keys: [
          [0, { pitch: 5, dy: 4, hx: 30, hy: -27, head: 44, jaw: 14, eyes: 0, up: -4, paw: 4 }],
          [1, { pitch: 5, dy: 4, hx: 29, hy: -26, head: 38, jaw: 10, eyes: 0, up: -3, paw: 4 }],
        ],
      },
    },
    {
      charge: {
        span: 20,
        loops: true,
        // It digs the ground with one hoof.
        warn: [
          [0.35, { dx: -4, hx: 27, hy: -30, head: 40, paw: 6, lift: 8 }],
          [0.6, { dx: -6, hx: 28, hy: -26, head: 46, paw: -3 }],
          [1, { dx: -9, dy: 4, pitch: 5, hx: 30, hy: -23, head: 52, paw: 4, eyes: 1 }],
        ],
        hit: [
          [0, { long: 15, high: 9, pair: 1, pitch: 5, hx: 36, hy: -25, head: 50, eyes: 1, up: -3 }],
          [
            0.5,
            {
              long: 15,
              high: 9,
              pair: 1,
              pitch: -3,
              dy: -3,
              hx: 38,
              hy: -28,
              head: 46,
              eyes: 1,
              up: -3,
            },
          ],
          [1, { long: 15, high: 9, pair: 1, pitch: 5, hx: 36, hy: -25, head: 50, eyes: 1, up: -3 }],
        ],
      },
      rear: {
        span: 50,
        warn: [
          [1, { pitch: -42, dy: 3, dx: -4, paw: 6, lift: 34, hx: 10, hy: -78, head: -6, eyes: 1 }],
        ],
        hit: [
          [0.1, { pitch: 7, dy: 3, paw: 5, hx: 34, hy: -31, head: 40, eyes: 1 }],
          [0.6, { pitch: 5, dy: 2, paw: 5, hx: 34, hy: -34, head: 34, eyes: 1 }],
          [1, {}],
        ],
      },
      halo: {
        span: 40,
        warn: [[1, { hx: 24, hy: -52, head: -16, halo: 1.35, up: 7, eyes: 0 }]],
        hit: [
          [0.08, { hx: 38, hy: -36, head: 44, halo: 0, eyes: 1 }],
          [0.8, { hx: 35, hy: -40, head: 26, halo: 0 }],
          [1, { halo: 0.3 }],
        ],
      },
      seals: {
        span: 34,
        loops: true,
        warn: [[1, { hx: 25, hy: -56, head: -34, jaw: 22, up: 3, eyes: 0 }]],
        hit: [
          [0, { hx: 25, hy: -56, head: -34, jaw: 24, up: 4, eyes: 1 }],
          [0.5, { hx: 26, hy: -55, head: -31, jaw: 18, up: 6, halo: 1.12, eyes: 1 }],
          [1, { hx: 25, hy: -56, head: -34, jaw: 24, up: 4, eyes: 1 }],
        ],
      },
      graze: {
        span: 40,
        loops: true,
        warn: [[1, { hx: 33, hy: -20, head: 62, eyes: 0, paw: 3, pitch: 4 }]],
        hit: [
          [0, { hx: 33, hy: -18, head: 62, eyes: 0, paw: 3, pitch: 4, halo: 1.15, up: 2 }],
          [
            0.5,
            { hx: 34, hy: -16, head: 68, eyes: 0, paw: 3, pitch: 4, halo: 1.25, up: 3, jaw: 8 },
          ],
          [1, { hx: 33, hy: -18, head: 62, eyes: 0, paw: 3, pitch: 4, halo: 1.15, up: 2 }],
        ],
      },
    },
  ),
  draw,
});
