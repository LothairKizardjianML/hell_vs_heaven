import { dim, five, mix, shade, type Pix, type Ramp } from './pixels';
import { BONE, type Look } from './rig';

type Pt = readonly [number, number];

/** A horn along a curve, ringed, from thick to a point. Points are measured from (x, y). */
function horn(p: Pix, x: number, y: number, pts: readonly Pt[], r: number, c: Ramp): void {
  p.grain = 'bone';
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    p.limb(x + a[0], y + a[1], x + b[0], y + b[1], r * (1 - i / n) + 0.1, r * (1 - (i + 1) / n), c);
  }
}

/** A glowing eye with a hot middle. */
function eye(p: Pix, x: number, y: number, c: number, r = 0.6): void {
  p.ellipse(x, y, r, r * 0.7, c);
  p.dot(x + 0.25, y, mix(c, 0xffffff, 0.65));
}

/** Draws a head facing right, with its middle at (x, y). */
export function drawHead(p: Pix, look: Look, x: number, y: number): void {
  const { skin, hair, trim, cloth } = look;
  const r = look.headR;
  const at = (...pts: Pt[]): [number, number][] => pts.map(([a, b]) => [x + a, y + b]);
  const line = (a: number, b: number, c: number, d: number, col: number): void =>
    p.line(x + a, y + b, x + c, y + d, col);
  const limb = (
    a: number,
    b: number,
    c: number,
    d: number,
    r0: number,
    r1: number,
    m: Ramp | number,
  ): void => p.limb(x + a, y + b, x + c, y + d, r0, r1, m);
  const dots = (c: number, ...pts: Pt[]): void => {
    for (const [a, b] of pts) p.dot(x + a, y + b, c);
  };
  const black = 0x0a0608;

  switch (look.head) {
    case 'horned': {
      // A closed helm, dented, with a burning slit. One of its horns is broken.
      const iron = hair;
      horn(
        p,
        x,
        y,
        [
          [1.5, -4],
          [5, -6],
          [6.4, -8.4],
          [5.8, -11],
        ],
        1.2,
        dim(iron, 0.7),
      );
      p.grain = 'steel';
      p.ellipse(x - 0.6, y - 1, 4.7, 4.8, iron);
      // Neck guard, in three lames.
      limb(-3.6, 1.6, -3.2, 4.6, 2, 1.8, dim(iron, 0.85));
      for (const k of [2.4, 3.8, 5.2]) line(-5.4, k, -1.6, k + 0.4, black);
      // The face plate comes to a ridge.
      p.poly(at([-0.6, -4.8], [3.4, -4.2], [5.4, -0.8], [4.4, 3.6], [1.6, 6], [-1.4, 3.6]), iron);
      line(3.4, -4.4, 4.2, -1, iron[2]);
      line(4, 0.8, 1.9, 5.8, iron[2]);
      line(-1.2, -4, -1.6, 3.6, five(iron)[0]);
      limb(-0.8, -0.6, 4.9, -0.5, 0.55, 0.45, black);
      eye(p, x + 1.4, y - 0.6, look.eye, 0.75);
      eye(p, x + 4, y - 0.55, look.eye, 0.55);
      dots(
        black,
        [0.4, 1.8],
        [1.4, 1.8],
        [2.4, 1.8],
        [0.9, 2.8],
        [1.9, 2.8],
        [2.9, 2.8],
        [1.4, 3.8],
      );
      // A band of bronze with studs.
      limb(-5, -2.2, 4.4, -2.4, 0.45, 0.4, trim);
      dots(trim[2], [-3.6, -2.4], [-1.6, -2.4], [0.4, -2.5], [2.4, -2.5]);
      limb(-1.8, -5.6, 1.4, -5.2, 0.4, 0.3, trim);
      // Dents that never got hammered out.
      line(-3.4, -4, -2.2, -3.2, iron[0]);
      line(-2.6, 0.2, -1.8, 1.4, iron[0]);
      horn(
        p,
        x,
        y,
        [
          [-2, -3.4],
          [-5.4, -4.8],
          [-7.8, -7.6],
          [-8, -10.8],
          [-6.2, -13.4],
        ],
        1.8,
        iron,
      );
      break;
    }
    case 'winged': {
      // A tall helm with a pointed visor, gilded, with wings of metal at the temple.
      const steel = hair;
      p.grain = 'steel';
      limb(-3, 1.4, -2.6, 4.8, 2, 1.7, dim(steel, 0.85));
      for (const k of [2.6, 4]) line(-4.8, k, -1.2, k + 0.4, steel[0]);
      p.ellipse(x - 0.4, y - 1.2, 4.5, 5, steel);
      p.poly(at([0.4, -5.6], [3.4, -3.6], [6.6, 1], [3.6, 4.4], [0.6, 5.6], [-0.8, 2]), steel);
      line(1.6, -5.4, 6, 1, steel[2]);
      line(6, 1.2, 1.2, 5.4, steel[0]);
      // Eye slit, breathing cuts, and a gilded edge along the visor.
      limb(0.2, -0.9, 4.4, 0, 0.5, 0.35, 0x14121c);
      eye(p, x + 1.8, y - 0.6, look.eye, 0.6);
      eye(p, x + 3.6, y - 0.2, look.eye, 0.45);
      for (const i of [0, 1, 2]) line(1.6 + i * 1.1, 1.8, 1.3 + i * 0.9, 3.6 - i * 0.4, 0x2a2834);
      line(0.4, -5.4, -0.6, 2, trim[2]);
      line(-0.1, -5.4, -1.1, 2, trim[0]);
      limb(-4.4, -2.8, 0, -3.2, 0.4, 0.4, trim);
      // A low crest.
      limb(-3.6, -5.2, 0.8, -6.4, 0.5, 0.8, trim);
      limb(0.8, -6.4, 2.6, -8, 0.6, 0.1, trim);
      p.grain = 'smooth';
      for (const [i, len] of [
        [0, 9],
        [1, 8.4],
        [2, 7],
        [3, 5.4],
      ]) {
        const a = 0.62 - i * 0.24;
        limb(
          -1.4,
          -0.8 + i * 0.7,
          -1.4 - Math.cos(a) * len,
          -0.8 + i * 0.7 - Math.sin(a) * len,
          0.95,
          0.1,
          trim,
        );
      }
      p.ellipse(x - 1.4, y - 0.2, 1.1, 1.1, trim);
      p.dot(x - 1.4, y - 0.3, 0x9cd0ff);
      break;
    }
    case 'demon': {
      // Gaunt, with sunken eyes under a crown of horns, and a mane like smoke.
      horn(
        p,
        x,
        y,
        [
          [3, -4],
          [6.4, -6],
          [8, -9.4],
          [7, -13],
        ],
        1.5,
        dim(BONE, 0.66),
      );
      p.grain = 'hair';
      for (const [bx, by, t] of [
        [-8.6, -4.4, 2],
        [-10, -1, 2],
        [-10.4, 2.8, 1.9],
        [-8.8, 6.4, 1.8],
        [-6.4, 9.4, 1.6],
      ])
        limb(-2, -1, bx, by, t, 0.1, hair);
      p.grain = 'skin';
      p.ellipse(x - 0.4, y - 1.2, 5.4, 5, skin);
      p.poly(at([-2, 0], [5.4, -1.6], [6, 1.6], [4.4, 5.6], [2.4, 7], [-0.6, 4.6]), skin);
      // Brow, nose, cheek.
      limb(-0.4, -2.2, 5.8, -1.6, 0.9, 0.7, skin);
      p.ellipse(x + 1.8, y + 0.1, 1.3, 1, black);
      p.ellipse(x + 5, y + 0.2, 0.9, 0.9, black);
      eye(p, x + 2, y + 0.1, look.eye, 0.8);
      eye(p, x + 5, y + 0.2, look.eye, 0.6);
      line(3.6, 0.6, 4.4, 2.4, skin[2]);
      line(0, 2.4, 1.4, 4.2, skin[0]);
      limb(1.4, 4, 5, 3.8, 0.5, 0.3, black);
      for (const i of [0, 1, 2, 3]) line(1.8 + i, 3.7, 1.8 + i, 4.5, BONE[2]);
      horn(
        p,
        x,
        y,
        [
          [-1.6, -4.2],
          [-5, -6.4],
          [-7.4, -9.6],
          [-6.8, -13.4],
          [-3.6, -15.6],
        ],
        2,
        BONE,
      );
      break;
    }
    case 'archer':
    case 'angel': {
      // A calm face half hidden by a tarnished mask, long hair behind.
      const sway = (Math.round(x * 2) % 2) * 0.4;
      p.grain = 'hair';
      for (const [bx, by, t] of [
        [-8.6 - sway, 9.6, 2],
        [-6.6 - sway, 11, 2],
        [-4.6, 9.4, 2.1],
      ]) {
        limb(-3, -1, -4.6, 4, 3, t, dim(hair, 0.88));
        limb(-4.6, 4, bx, by, t, 0.1, dim(hair, 0.88));
      }
      p.grain = 'smooth';
      p.poly(at([-1.6, -3], [4.4, -2.6], [5, 0.6], [4.4, 3.4], [2.2, 5.4], [-0.6, 3.4]), skin);
      limb(4.8, 0.4, 5.6, 1.6, 0.4, 0.4, skin);
      p.ellipse(x + 2, y, 0.9, 0.6, shade(skin[0], 0.5));
      p.ellipse(x + 4.3, y, 0.6, 0.6, shade(skin[0], 0.5));
      p.dot(x + 2.2, y, look.eye);
      p.dot(x + 4.4, y, look.eye);
      line(2.4, 3.2, 4.2, 3, shade(skin[0], 0.7));
      // Tears of gold that never dried.
      line(2, 0.9, 1.8, 3, trim[1]);
      line(4.3, 0.8, 4.2, 2.4, trim[1]);
      p.grain = 'hair';
      p.ellipse(x - 1.2, y - 2.6, 5, 3.9, hair);
      limb(-1.6, -3, -2, 3.6, 2.2, 1, hair);
      limb(1.6, -4.6, 4.6, -2.4, 1.3, 0.4, hair);
      p.grain = 'steel';
      limb(-5.6, -2.4, 4.8, -2.8, 0.55, 0.5, trim);
      for (const i of [-4, -1.6, 0.8, 3.2]) {
        const tall = look.head === 'angel' ? 4.4 - Math.abs(i - 0.8) * 0.4 : 1.8;
        limb(i, -3, i - 0.2, -3.4 - tall, 0.5, 0.05, trim);
      }
      p.dot(x + 0.8, y - 2.8, 0x9cd0ff);
      if (look.head === 'archer') {
        p.grain = 'cloth';
        limb(-4.4, 4.6, 2, 5.2, 1.7, 1.2, cloth);
      }
      break;
    }
    case 'imp': {
      // A starved thing: long skull, torn ears, too many teeth.
      p.grain = 'skin';
      p.poly(at([-1, -1.4], [-6, -4.6], [-11, -5.4], [-7.4, -2.2], [-3.4, 2.6]), dim(skin, 0.78));
      line(-9.4, -4.8, -3, -0.4, skin[0]);
      p.ellipse(x - 0.6, y - 0.6, r * 0.98, r * 0.82, skin);
      limb(0, 1.6, 4.6, 2.6, 2.6, 1.6, skin);
      limb(-0.4, -2.2, 4.4, -1, 0.8, 0.6, skin);
      p.ellipse(x + 2, y - 0.2, 1.2, 0.9, black);
      p.ellipse(x + 4.6, y + 0.2, 0.7, 0.7, black);
      eye(p, x + 2.2, y - 0.1, look.eye, 0.7);
      eye(p, x + 4.6, y + 0.2, look.eye, 0.45);
      limb(0.4, 3.2, 5.8, 3, 0.6, 0.4, 0x1a0608);
      for (const i of [0, 1, 2, 3, 4]) line(0.9 + i * 1.1, 2.8, 0.9 + i * 1.1, 3.5, BONE[2]);
      for (const i of [0, 1, 2]) line(-3.6 + i * 1.3, -4 - i * 0.4, -2.8 + i * 1.2, -1.8, skin[0]);
      horn(
        p,
        x,
        y,
        [
          [-1.6, -4],
          [-2.8, -6],
          [-1.8, -8.4],
        ],
        1,
        BONE,
      );
      horn(
        p,
        x,
        y,
        [
          [1.6, -4],
          [3.4, -5.6],
          [4.8, -8],
        ],
        1,
        BONE,
      );
      break;
    }
    case 'zealot': {
      // A bucket helm with a cross-shaped slit and a worn red crest.
      p.grain = 'hair';
      for (const [bx, by] of [
        [-6.6, -5.4],
        [-7.6, -2.6],
        [-7.4, 0.4],
      ])
        limb(-1, -r - 0.6, bx, by, 1.4, 0.1, hair);
      p.grain = 'steel';
      p.poly(
        at([-4, -3.6], [-1.4, -5], [2.6, -4.8], [4.8, -3], [4.8, 3.6], [2.4, 5], [-3.4, 4.4]),
        trim,
      );
      line(-4, -3, 4.8, -2.6, trim[2]);
      line(-3.6, 3.4, 4.6, 3.2, trim[0]);
      limb(0, -0.6, 4.6, -0.6, 0.4, 0.4, look.line);
      limb(2.9, -2, 2.9, 3, 0.35, 0.35, look.line);
      p.dot(x + 1.5, y - 0.6, look.eye);
      p.dot(x + 4.1, y - 0.6, look.eye);
      for (const j of [1, 2, 3]) dots(look.line, [1.2, j], [4.3, j]);
      line(-2.6, -2.2, -1.6, 0.6, trim[0]);
      dots(trim[2], [-3.4, -1], [-3.4, 1], [-3.2, 2.6]);
      break;
    }
    case 'cultist': {
      // A deep hood. Nothing in it but two embers.
      p.grain = 'cloth';
      limb(-3, 1, -7.4, 6, 3, 0.6, dim(cloth, 0.8));
      p.poly(
        at(
          [-6, 5.6],
          [-6.6, -1],
          [-5, -5.4],
          [-8.4, -9.4],
          [-1, -8],
          [3.4, -5.4],
          [5.6, -1.4],
          [5, 4.4],
          [1, 6],
        ),
        cloth,
      );
      line(-7.6, -8.8, -3, -5, cloth[2]);
      line(-5, -4, -5.4, 4, cloth[0]);
      line(-2.6, -6, -3, 4.6, cloth[0]);
      p.ellipse(x + 2.4, y + 0.4, 2.8, 4, 0x0c060c);
      line(0, -3.2, -0.4, 3.6, trim[1]);
      line(0, -3.2, 3.2, -4.2, trim[1]);
      line(3.2, -4.2, 5.2, -1, trim[1]);
      eye(p, x + 2, y - 0.2, look.eye, 0.6);
      eye(p, x + 4.1, y - 0.1, look.eye, 0.5);
      for (const i of [0, 1, 2, 3, 4]) limb(-4 + i * 2, 5.4, -4 + i * 2, 6.6, 0.5, 0.1, trim);
      break;
    }
    case 'veiled': {
      // No face, only where one presses against the cloth. Gold has run down from the eyes.
      p.grain = 'cloth';
      limb(-2.6, -1, -6.4, 11, 2.8, 1.6, dim(hair, 0.72));
      limb(-5, 6, -9.4, 18, 1.5, 0.2, dim(hair, 0.62));
      p.poly(
        at(
          [-4.6, -2.4],
          [-2, -5],
          [2.2, -5],
          [4.4, -2],
          [4.6, 3.6],
          [5, 9],
          [2.8, 8],
          [0.8, 11],
          [-1.6, 8.8],
          [-3.8, 11.4],
          [-5.2, 7.4],
        ),
        hair,
      );
      line(-2.8, -3.6, -3.8, 8, hair[0]);
      line(-1.2, 4.4, -1.6, 8.4, hair[0]);
      p.grain = 'smooth';
      p.ellipse(x + 1.7, y + 0.4, 2.8, 3.8, [hair[1], hair[2], hair[2]]);
      line(0.2, 0.4, 1.8, 0, hair[0]);
      line(2.9, 0, 4, 0.4, hair[0]);
      p.dot(x + 2.4, y + 2.8, hair[0]);
      line(1, 0.8, 0.8, 5, trim[1]);
      line(3.4, 0.8, 3.7, 3.8, trim[1]);
      // A circlet of thin spikes.
      p.grain = 'steel';
      limb(-4.4, -3.6, 4.4, -3.6, 0.6, 0.6, trim);
      for (const [i, h] of [
        [-4, 3.4],
        [-2, 5.4],
        [0.2, 8],
        [2.4, 5.4],
        [4.2, 3.4],
      ])
        limb(i, -4, i * 1.3, -4 - h, 0.45, 0.1, trim);
      break;
    }
    case 'ogre': {
      // All jaw: tusks, a split lip, old scars, and eyes lost under the brow.
      horn(
        p,
        x,
        y,
        [
          [-3, -4],
          [-7, -6],
          [-9, -9.6],
          [-7.4, -13.6],
        ],
        2.2,
        dim(BONE, 0.72),
      );
      p.grain = 'skin';
      p.ellipse(x - 1, y - 1, r, r * 0.9, skin);
      p.ellipse(x + 2.4, y + 3.4, r * 0.98, r * 0.62, skin);
      limb(-1, -3, 7.4, -3.2, 1.7, 1.3, skin);
      for (const i of [0, 1, 2]) line(0 + i * 2.2, -4 + i * 0.1, 1.2 + i * 2.2, -3, skin[0]);
      limb(0.4, -1.3, 7.2, -1.1, 0.7, 0.6, 0x140a08);
      eye(p, x + 2, y - 1.2, look.eye, 0.7);
      eye(p, x + 6, y - 1.1, look.eye, 0.6);
      limb(4.2, 0, 4.8, 1.4, 1.1, 1.2, skin);
      dots(0x140a08, [4.2, 1.9], [5.4, 1.9]);
      limb(-1.4, 4, 8.2, 3.6, 0.5, 0.4, look.line);
      for (const i of [1.8, 3.2, 4.6]) line(i, 3.6, i, 4.6, BONE[2]);
      horn(
        p,
        x,
        y,
        [
          [0.6, 5],
          [-0.2, 2.6],
          [0.4, -0.2],
        ],
        1.1,
        BONE,
      );
      horn(
        p,
        x,
        y,
        [
          [7, 5],
          [8, 2.6],
          [7.4, -0.2],
        ],
        1.1,
        BONE,
      );
      line(-4.4, -4.6, -1.8, 1.4, skin[0]);
      line(-3.6, -4.8, -1, 1.2, skin[2]);
      for (const [a, b] of [
        [-4, -2.6],
        [-3.3, -1],
        [-2.6, 0.6],
      ])
        line(a - 0.6, b + 0.4, a + 1, b - 0.4, skin[0]);
      horn(
        p,
        x,
        y,
        [
          [3, -5],
          [7, -6.6],
          [10, -9.8],
          [9.4, -14],
        ],
        2.2,
        BONE,
      );
      break;
    }
    case 'golem': {
      // A keystone for a head, with a lit slit, runes, and moss in the cracks.
      p.grain = 'stone';
      p.poly(at([-6.8, -5], [7, -5], [6, 6], [-5, 6]), skin);
      limb(-6.2, -4, -5, 5.4, 0.5, 0.5, skin[0]);
      limb(6.4, -4, 5.4, 5, 0.4, 0.4, skin[2]);
      p.grain = 'steel';
      limb(-7.6, -6.6, 7.6, -6.6, 1.3, 1.3, trim);
      for (let i = -7; i <= 7; i += 2) line(i, -7.4, i + 1, -5.8, trim[0]);
      p.poly(at([-2, -8], [1, -13.6], [4, -8]), trim);
      line(1, -13, 1, -8.4, trim[2]);
      limb(-0.8, -1.2, 6, -1.2, 1.6, 1.6, 0x181c30);
      limb(0.8, -1.2, 5, -1.2, 0.6, 0.6, look.eye);
      limb(2, -1.2, 3.8, -1.2, 0.3, 0.3, 0xffffff);
      line(2.4, 1.6, 2, 5.6, skin[0]);
      line(2.4, 1.6, 4.4, 3.4, skin[0]);
      for (const j of [-2.4, -0.4, 1.6]) {
        line(-4.4, j, -2.8, j + 0.6, look.eye);
        line(-3.6, j - 0.4, -3.6, j + 1.2, mix(look.eye, skin[0], 0.5));
      }
      dots(0x6c7040, [-4.6, 4.6], [-3.8, 5], [-4.2, 4], [4.6, 4.6]);
      break;
    }
    case 'archfiend': {
      const mane: Ramp = [0x5a140c, 0xc84814, 0xffb040];
      horn(
        p,
        x,
        y,
        [
          [5, -7],
          [9.4, -9],
          [13, -13.4],
          [13.4, -20],
        ],
        2.5,
        dim(BONE, 0.62),
      );
      // A burning mane, longest at the neck.
      p.grain = 'hair';
      for (const [bx, by, t] of [
        [-8, -11, 2.4],
        [-12, -8.4, 2.6],
        [-14.6, -4.4, 2.8],
        [-15.4, 0.6, 2.8],
        [-14, 5.6, 2.8],
        [-11, 10, 2.6],
      ])
        limb(-3, -1, bx + (Math.round(y) % 2) * 0.6, by, t, 0.1, mane);
      p.grain = 'skin';
      p.ellipse(x, y, r, r * 0.95, skin);
      p.ellipse(x + 4, y + 4.6, r * 0.7, r * 0.54, skin);
      limb(-1, -3.4, 9.4, -2.6, 1.8, 1.4, skin);
      for (const i of [0, 1, 2, 3]) line(-0.6 + i * 2.6, -5, 0.6 + i * 2.6, -3, skin[0]);
      p.poly(at([0.8, -1.8], [5.4, 0.2], [2, 1.2]), black);
      p.poly(at([6.8, 0.2], [11, -1.8], [9.4, 1.2]), black);
      eye(p, x + 3, y - 0.1, look.eye, 0.9);
      eye(p, x + 9, y - 0.1, look.eye, 0.8);
      dots(black, [6, 2.4], [7.8, 2.4], [5.6, 2.2], [8.2, 2.2]);
      line(6, 0.8, 6.4, 2, skin[2]);
      line(-1, 1.6, 2.4, 4, skin[0]);
      line(10.6, 1.6, 9.4, 4, skin[0]);
      limb(0.2, 5.8, 11, 5.4, 1.2, 1, 0x200406);
      for (let i = 0; i < 7; i++) {
        p.limb(x + 0.8 + i * 1.6, y + 4.4, x + 0.8 + i * 1.6, y + 5.8, 0.5, 0.05, BONE);
        if (i % 2) p.limb(x + 1.4 + i * 1.5, y + 7, x + 1.4 + i * 1.5, y + 5.6, 0.45, 0.05, BONE);
      }
      horn(
        p,
        x,
        y,
        [
          [1.6, 8],
          [0.8, 5.4],
          [1.8, 2.8],
        ],
        1.1,
        BONE,
      );
      horn(
        p,
        x,
        y,
        [
          [9.8, 8],
          [10.8, 5.4],
          [10, 2.8],
        ],
        1.1,
        BONE,
      );
      p.grain = 'hair';
      for (const i of [0, 1, 2, 3])
        limb(2 + i * 1.8, 8.8, 3 + i * 1.2, 13 + (i % 3) * 2, 1.3, 0.1, mane);
      horn(
        p,
        x,
        y,
        [
          [-2, -6],
          [-7, -8.4],
          [-11.4, -12.6],
          [-12, -18.4],
          [-8.4, -23],
        ],
        3.2,
        BONE,
      );
      break;
    }
    case 'justicar': {
      // A great winged helm with a stern gilded mask.
      p.grain = 'smooth';
      for (const [i, len] of [
        [0, 17],
        [1, 16],
        [2, 14],
        [3, 11.6],
        [4, 9],
      ]) {
        const a = 0.95 - i * 0.24;
        limb(
          -4,
          -2 + i,
          -4 - Math.cos(a) * len,
          -2 + i - Math.sin(a) * len,
          1.5,
          0.2,
          i % 2 ? look.wing : dim(look.wing, 0.88),
        );
      }
      p.grain = 'steel';
      p.ellipse(x, y - 0.6, r, r, trim);
      p.poly(at([-6, -5], [6.6, -5.4], [9.4, 0.6], [7, 6], [3.4, 9.4], [-2, 7.6], [-6.6, 2]), trim);
      line(4.6, -5, 5.6, 9, trim[2]);
      line(5.2, -5, 6.2, 8, trim[0]);
      limb(0.8, -0.8, 8.8, -0.4, 0.8, 0.7, look.line);
      limb(5.4, 0, 5.2, 7.6, 0.45, 0.3, look.line);
      eye(p, x + 3, y - 0.8, look.eye, 0.8);
      eye(p, x + 7.4, y - 0.5, look.eye, 0.65);
      for (const j of [2.4, 3.8, 5.2]) {
        line(1.6, j, 4, j + 0.4, look.line);
        line(6.4, j + 0.4, 8 - (j - 2.4) * 0.4, j, look.line);
      }
      limb(-6, -3.6, 7.6, -3.8, 0.7, 0.7, dim(trim, 0.8));
      for (let i = -5; i <= 7; i += 2) p.dot(x + i, y - 3.8, trim[2]);
      p.grain = 'smooth';
      for (const [i, len] of [
        [0, 7],
        [1, 10],
        [2, 12],
        [3, 9],
      ])
        limb(1 + i * 1.6, -6, 0.4 + i * 1.9, -6 - len, 1.1, 0.1, i % 2 ? look.wing : trim);
      break;
    }
  }
}
