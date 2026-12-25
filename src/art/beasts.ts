import { DENSITY, Pix, dim, five, mix, type Ramp } from './pixels';
import type { Faction } from '../content/factions';

export type BeastAnim = 'move' | 'windup' | 'strike' | 'hurt';

const BONE: Ramp = [0x6c5a48, 0xb09c7c, 0xe8d8b4];
const EMBER: Ramp = [0x8c2410, 0xe86018, 0xffc860];
const GILT: Ramp = [0x6c4818, 0xb88838, 0xf4d480];

/** Hellhound and Sun Lion. Feet at (32, 38). */
export function drawCharger(faction: Faction, anim: BeastAnim, t: number): Pix {
  const p = new Pix(64, 48, DENSITY);
  const hell = faction === 'hell';
  // A starved hound of ash with fire between its ribs, or a lion of weathered marble.
  const fur: Ramp = hell ? [0x1a1216, 0x382a2e, 0x6c5652] : [0x645c50, 0xa89c86, 0xe8dcc0];
  const line = hell ? 0x0c0608 : 0x2a2630;
  const body = hell ? 'hair' : 'stone';
  const a = t * Math.PI * 2;
  const run = anim === 'strike';
  const crouch = anim === 'windup' ? 3 : 0;
  const amp = run ? 9 : anim === 'move' ? 4 : 1;
  const y = 24 + crouch - (run ? Math.abs(Math.sin(a)) * 2 : 0);
  const legsAt = (x: number, ph: number, c: Ramp, hind: boolean): void => {
    const s = Math.sin(a + ph) * amp;
    const lift = Math.max(0, Math.cos(a + ph)) * amp * 0.45;
    const knee = [x + s * 0.4 + (hind ? 1.6 : -1), y + 7] as const;
    const hock = [x + s * 0.8 - (hind ? 1.8 : -0.4), 33 - lift] as const;
    const foot = [x + s, 37 - lift] as const;
    p.grain = body;
    p.limb(x, y + 2, ...knee, hind ? 3 : 2.5, 1.5, c);
    p.limb(...knee, ...hock, 1.4, 0.9, c);
    p.limb(...hock, ...foot, 0.9, 1, c);
    p.limb(...foot, foot[0] + 2, foot[1] + 0.2, 1.1, 0.8, c);
    p.grain = 'smooth';
    for (const d of [0.8, 1.8, 2.8])
      p.line(foot[0] + d, foot[1] + 0.4, foot[0] + d + 0.6, foot[1] + 1, BONE[hell ? 2 : 0]);
  };
  legsAt(24, 2.6, dim(fur), true);
  legsAt(41, 0.6, dim(fur), false);
  // Tail
  const wag = Math.sin(a) * 2;
  p.grain = hell ? 'bone' : body;
  p.limb(21, y - 1, 15, y - 4 + wag * 0.5, 1.4, 0.9, fur);
  p.limb(15, y - 4 + wag * 0.5, 11, y - 10 + wag, 0.9, 0.5, fur);
  p.grain = 'hair';
  p.limb(12, y - 8 + wag, 10, y - 13 + wag, 1.6, 0.1, hell ? EMBER : GILT);
  // Body: deep chest, thin waist.
  p.grain = body;
  p.limb(24, y, 32, y - 0.6, 4.4, 3.8, fur);
  p.limb(32, y - 0.6, 41, y - 0.8, 4, 6, fur);
  if (hell)
    for (const i of [0, 1, 2, 3, 4]) {
      const x = 30 + i * 2.5;
      p.line(x, y - 3.4, x + 1.4, y + 2.6 + i * 0.3, fur[2]);
      p.line(x + 0.8, y - 2.4, x + 2.1, y + 2.4 + i * 0.3, i % 2 ? EMBER[1] : EMBER[0]);
    }
  else {
    // Kintsugi: old cracks filled with gold.
    p.line(27, y - 3, 30, y + 0.6, GILT[2]);
    p.line(30, y + 0.6, 28.6, y + 3, GILT[1]);
    p.line(34, y - 3.4, 36, y - 0.4, GILT[2]);
    p.line(36, y - 0.4, 40, y + 1, GILT[1]);
    p.line(36, y - 0.4, 35, y + 2.6, GILT[1]);
  }
  legsAt(26, 0, fur, true);
  legsAt(43, 3.6, fur, false);
  // Mane and head
  const hx = 47;
  const hy = y - 5 + (anim === 'windup' ? 2 : anim === 'hurt' ? -3 : 0);
  p.grain = 'hair';
  if (hell) {
    for (let i = 0; i < 9; i++) {
      const f = Math.sin(a * 2 + i * 1.7) * 1.4;
      p.limb(
        44 - i * 2.2,
        y - 4 + i * 0.3,
        41 - i * 2.6 + f,
        y - 11.5 + i * 0.8 - f,
        1.8,
        0.1,
        EMBER,
      );
    }
    p.grain = body;
    for (const [dx, h] of [
      [-3.6, 7.4],
      [-0.8, 7.8],
    ])
      p.limb(hx + dx, hy - 2, hx + dx - 2.4, hy - h, 1.5, 0.1, fur);
  } else {
    for (let i = 0; i < 15; i++) {
      const q = -2.9 + i * 0.4;
      const l = 8.6 + (i % 3) * 1.2 + Math.sin(a + i) * 0.4;
      p.limb(
        hx - 2,
        hy + 1,
        hx - 3 + Math.cos(q) * l,
        hy + 1.6 + Math.sin(q) * l,
        2.2,
        0.2,
        i % 2 ? GILT : dim(GILT, 0.8),
      );
    }
  }
  p.grain = body;
  p.ellipse(hx, hy, 4.4, 4.1, fur);
  p.limb(hx + 1.6, hy + 0.6, hx + 7.4, hy + 1.2, 2.5, 1.5, fur);
  p.limb(hx + 0.6, hy - 2.2, hx + 5, hy - 1, 0.9, 0.6, fur);
  const bite = anim === 'strike' || anim === 'windup';
  const jaw = bite ? 3 : 0.8;
  p.limb(hx + 1.4, hy + 2.2, hx + 6.6, hy + 2 + jaw, 1.3, 0.8, dim(fur, 0.85));
  if (bite) {
    p.poly(
      [
        [hx + 2.6, hy + 2.4],
        [hx + 8, hy + 2.4],
        [hx + 6.6, hy + 4.2],
      ],
      hell ? 0xb03010 : 0x3a1818,
    );
    for (const i of [0, 1, 2, 3]) {
      p.limb(hx + 4 + i * 1.3, hy + 2.2, hx + 4 + i * 1.3, hy + 3.2, 0.3, 0, BONE);
      if (i < 3) p.limb(hx + 4 + i * 1.2, hy + 4.6, hx + 4 + i * 1.2, hy + 3.8, 0.3, 0, BONE);
    }
  } else p.line(hx + 3, hy + 2.4, hx + 8, hy + 2.4, line);
  p.ellipse(hx + 8.4, hy + 0.4, 0.8, 0.6, line);
  p.ellipse(hx + 2.8, hy - 0.8, 0.9, 0.6, line);
  p.dot(hx + 3, hy - 0.8, hell ? 0xffd060 : 0x9ce0ff);
  p.dot(hx + 2.5, hy - 0.8, hell ? 0xff7a20 : 0x60b0e0);
  p.rim(hell ? 0xff7a30 : 0xffe4a8, 0.45);
  p.outline(line);
  return p;
}

/** Cinder Skull and Ophan. Centre at (32, 28). */
export function drawFlyer(faction: Faction, anim: BeastAnim, t: number): Pix {
  const p = new Pix(64, 56, DENSITY);
  const a = t * Math.PI * 2;
  const x = 32;
  const y = 28;
  if (faction === 'hell') {
    const len = anim === 'strike' ? 1.5 : 1;
    p.grain = 'hair';
    for (let i = 0; i < 11; i++) {
      const ang = -2.8 + i * 0.27;
      const f = Math.sin(a * 2 + i * 2.1) * 2;
      const l = (10.5 + f) * len;
      p.limb(
        x + Math.cos(ang) * 4 - 1,
        y + Math.sin(ang) * 4,
        x + Math.cos(ang) * l - (len > 1 ? 7 : 2),
        y + Math.sin(ang) * l - 2,
        2.3,
        0.1,
        i % 2 ? EMBER : dim(EMBER, 0.8),
      );
    }
    p.grain = 'skin';
    p.ellipse(x, y - 0.6, 7, 6, BONE);
    p.limb(x + 2, y + 2.4, x + 5.6, y + 3, 3, 2, BONE);
    const jaw = anim === 'windup' || anim === 'strike' ? 3.4 : 0.6;
    p.limb(x - 1, y + 5 + jaw, x + 6, y + 5.6 + jaw, 1.4, 1.1, dim(BONE, 0.85));
    p.ellipse(x + 1.4, y + 0.2, 2, 1.8, 0x140608);
    p.ellipse(x + 6, y + 0.4, 1.2, 1.6, 0x140608);
    p.poly(
      [
        [x + 4, y + 1.8],
        [x + 5, y + 3.4],
        [x + 3.4, y + 3.4],
      ],
      0x140608,
    );
    for (const ex of [x + 1.8, x + 6]) {
      p.ellipse(ex, y + 0.3, 0.8, 0.7, 0xff5a18);
      p.dot(ex + 0.2, y + 0.2, 0xfff0b0);
    }
    for (let i = 0; i < 6; i++) {
      p.line(x + 0.6 + i * 1.1, y + 4.8, x + 0.6 + i * 1.1, y + 6, BONE[2]);
      p.line(x + 1.1 + i * 1.1, y + 4.8, x + 1.1 + i * 1.1, y + 5.6, 0x241410);
      if (i < 5)
        p.line(x + 0.4 + i * 1.2, y + 4.4 + jaw, x + 0.4 + i * 1.2, y + 5.4 + jaw, BONE[2]);
    }
    // A crack with fire behind it.
    p.line(x - 4, y - 5, x - 2, y - 2.6, 0x281410);
    p.line(x - 2, y - 2.6, x - 3.4, y - 0.6, EMBER[1]);
    p.line(x - 2, y - 2.6, x - 0.4, y - 3, 0x281410);
    p.outline(0x140608);
  } else {
    // Rings within rings, wings worn to the quill, one great tired eye.
    const flap = Math.sin(a) * 6;
    const wing: Ramp = [0x74706c, 0xb0a898, 0xece2cc];
    p.grain = 'smooth';
    for (const s of [-1, 1])
      for (let i = 6; i >= 0; i--) {
        const tipX = x + s * (21 - i * 2.4);
        const tipY = y - 7 + flap * (1 - i * 0.13) + i * 2.6;
        const c = i % 2 ? wing : dim(wing, 0.84);
        p.limb(x + s * 6, y - 1 + i * 0.5, tipX, tipY, 1.4, 0.2, c);
        p.line(x + s * 7, y - 1 + i * 0.5, tipX, tipY, c[2]);
      }
    p.grain = 'steel';
    p.ellipse(x, y, 7.6, 7.6, GILT);
    for (let i = 0; i < 16; i++) {
      const q = (i / 16) * Math.PI * 2 + a * 0.25;
      p.line(
        x + Math.cos(q) * 6.4,
        y + Math.sin(q) * 6.4,
        x + Math.cos(q) * 7.6,
        y + Math.sin(q) * 7.6,
        GILT[0],
      );
    }
    p.grain = 'smooth';
    p.ellipse(x, y, 5.7, 5.3, [0xa09484, 0xdcd0b8, 0xf8f0dc]);
    const look = anim === 'strike' ? 2 : 1;
    for (const [dx, dy] of [
      [-5, -1],
      [-4.6, 1.4],
      [-3.6, -2.6],
    ])
      p.line(x + dx, y + dy, x + dx + 2, y + dy * 0.6, 0xa84a38);
    p.ellipse(x + look, y, 3, 3.1, [0x7a5010, 0xd09c30, 0xffe490]);
    p.ellipse(x + look + 0.2, y, 0.9, 2.3, 0x140e08);
    p.dot(x + look - 1, y - 1.4, 0xffffff);
    const lid = anim === 'windup' ? 3.4 : 1.4;
    p.grain = 'steel';
    p.poly(
      [
        [x - 6.2, y - 2],
        [x - 4, y - 5.4],
        [x + 4, y - 5.4],
        [x + 6.2, y - 2],
        [x + look, y - 5 + lid],
      ],
      dim(GILT, 0.9),
    );
    p.outline(0x221c1c);
    for (const [rx, ry, turn] of [
      [13, 4.4, a],
      [12, 11, -a * 0.5],
    ])
      for (let i = 0; i < 48; i++) {
        const q = (i / 48) * Math.PI * 2;
        const ex = Math.cos(q) * rx;
        const ey = Math.sin(q) * ry;
        const px = x + ex * Math.cos(turn * 0.3) - ey * Math.sin(turn * 0.3);
        const py = y + ex * Math.sin(turn * 0.3) + ey * Math.cos(turn * 0.3);
        if (!p.filled(Math.round(px * DENSITY), Math.round(py * DENSITY)) || Math.sin(q) > 0.3)
          p.dot(px, py, i % 6 === 0 ? 0xffffff : i % 2 ? GILT[2] : GILT[1]);
      }
  }
  return p;
}

/** Magma Slime and Cloudling. Feet at (24, 34). `squash` is -1 flat to 1 tall. */
export function drawHopper(faction: Faction, squash: number, t: number): Pix {
  const p = new Pix(48, 40, DENSITY);
  const hell = faction === 'hell';
  const rx = 10 - squash * 2.4;
  const ry = 8 + squash * 3;
  const x = 24;
  const y = 34 - ry;
  const a = t * Math.PI * 2;
  if (hell) {
    // Molten rock under a crust that keeps breaking.
    const rock: Ramp = [0x181014, 0x3a2a2c, 0x745a50];
    p.grain = 'stone';
    p.ellipse(x, y, rx, ry, EMBER);
    for (const [q, d, w] of [
      [-2.9, 0.74, 3],
      [-2.3, 0.7, 3.2],
      [-1.7, 0.68, 3.4],
      [-1.05, 0.7, 3],
      [-0.4, 0.76, 2.4],
      [2.7, 0.7, 3],
      [2.1, 0.74, 2.8],
      [-2, 0.2, 2.6],
    ])
      p.ellipse(x + Math.cos(q) * rx * d, y + Math.sin(q) * ry * d, w, w * 0.8, rock);
    p.grain = 'bone';
    for (const [dx, h] of [
      [-4, 4],
      [-1, 5.4],
      [2.4, 3.6],
    ])
      p.limb(
        x + dx,
        y - ry * 0.8,
        x + dx - 1.4 + Math.sin(a + dx) * 0.4,
        y - ry - h,
        1.3,
        0.1,
        rock,
      );
    p.grain = 'smooth';
    for (const [ex, w] of [
      [x + 3, 1.5],
      [x + 7, 1.1],
    ]) {
      p.ellipse(ex, y + 0.6, w, 1.2, 0x180608);
      p.ellipse(ex + 0.2, y + 0.6, w * 0.5, 0.5, 0xffe890);
    }
    p.limb(x + 2, y + 4, x + 7.4, y + 3.6, 0.9, 0.6, 0x3a0a08);
    for (const i of [0, 1, 2, 3])
      p.line(x + 2.6 + i * 1.3, y + 3.4, x + 2.6 + i * 1.3, y + 4.2, rock[2]);
    p.rim(0xff7a30, 0.4);
    p.outline(0x0e0608);
  } else {
    // Candle wax that wept until it stood up. It wears a broken halo.
    const wax: Ramp = [0x807460, 0xc4b698, 0xf2e8cc];
    p.grain = 'cloth';
    p.ellipse(x, y + ry * 0.25, rx, ry * 0.75, wax);
    p.ellipse(x + 0.6, y - ry * 0.2, rx * 0.68, ry * 0.8, wax);
    for (let i = 0; i < 8; i++) {
      const dx = -rx * 0.8 + (i / 7) * rx * 1.6;
      const len = ry * (0.5 + ((i * 37) % 10) / 22);
      p.limb(
        x + dx * 0.8,
        y - ry * 0.1,
        x + dx,
        y - ry * 0.1 + len,
        1,
        1.2,
        i % 2 ? wax : dim(wax, 0.9),
      );
    }
    p.grain = 'smooth';
    for (const [ex, w] of [
      [x + 2.4, 1.4],
      [x + 6, 1],
    ]) {
      p.ellipse(ex, y - 0.6, w, 1.9, 0x1c1614);
      p.dot(ex + 0.2, y, 0xffd070);
      p.line(ex, y + 1.4, ex - 0.2, y + 5, GILT[1]);
    }
    p.ellipse(x + 4.4, y + 3.6, 0.9, 1.3, 0x1c1614);
    p.limb(x, y - ry * 0.95, x + 0.4, y - ry - 1.4, 0.4, 0.3, 0x30241c);
    const f = Math.sin(a * 2) * 0.6;
    p.limb(
      x + 0.4,
      y - ry - 1.6,
      x + 0.4 + f,
      y - ry - 4.6,
      1.1,
      0.1,
      [0xe09830, 0xffe080, 0xfffbe0],
    );
    p.rim(0xffe4a8, 0.45);
    p.outline(mix(five(GILT)[0], 0x140e10, 0.6));
    for (let i = 0; i < 40; i++) {
      const q = (i / 40) * Math.PI * 2;
      if (q > 5.2 && q < 5.9) continue;
      p.dot(
        x + Math.cos(q) * 7,
        y - ry - 2.4 + Math.sin(q) * 1.8,
        Math.sin(q) > 0 ? GILT[1] : GILT[2],
      );
    }
  }
  return p;
}

/**
 * Grave Maw: a starved thing whose ribs have become its jaws. The ground is at (32, 66), and `windup`
 * shows no more than the claws that break through first.
 */
export function drawDigger(anim: BeastAnim, t: number): Pix {
  const p = new Pix(64, 72, DENSITY);
  const flesh: Ramp = [0x1e1618, 0x4a3836, 0x8c7062];
  const claw: Ramp = [0x4c3c30, 0x9a8464, 0xe0cca0];
  const a = t * Math.PI * 2;
  const ground = 66;

  /** A hand as wide as a spade, `turn` in degrees from straight up. */
  const hand = (x: number, y: number, turn: number, side: number, c: Ramp): void => {
    p.grain = 'skin';
    p.ellipse(x, y, 2.6, 2.3, c);
    p.grain = 'bone';
    for (const i of [-1.5, -0.5, 0.5, 1.5]) {
      const q = ((turn + i * 24) * Math.PI) / 180;
      const [dx, dy] = [Math.sin(q), -Math.cos(q)];
      const mx = x + dx * 5;
      const my = y + dy * 5;
      p.limb(x + dx * 1.6, y + dy * 1.6, mx, my, 1.1, 0.9, claw);
      p.limb(mx, my, mx + dx * 2 + side * 2.4, my + dy * 2 + 1.6, 0.9, 0.1, claw);
    }
  };

  if (anim === 'windup') {
    // Two hands feel for the edge of the grave.
    for (const s of [-1, 1]) {
      const grip = Math.sin(a + s) * 1.2;
      p.grain = 'skin';
      p.limb(32 + s * 5, ground + 3, 32 + s * 8, ground - 7 - grip, 2.4, 1.7, flesh);
      hand(32 + s * 8.4, ground - 9 - grip, s * 34, s, flesh);
    }
    p.rim(0xff7a30, 0.45);
    p.outline(0x0e0608);
    return p;
  }

  const strike = anim === 'strike';
  const breath = Math.sin(a) * 0.8;
  const tall = strike ? 45 : anim === 'hurt' ? 33 : 31 + breath;
  const lean = strike ? 1 : anim === 'hurt' ? -6 : 5;
  const [cx, cy] = [32 + lean * 0.5, ground - tall * 0.52];
  const [nx, ny] = [32 + lean, ground - tall * 0.84];
  const [hx, hy] = [nx + lean * 0.5 + 1, ny - 4.6];
  const arm = (s: number, c: Ramp): void => {
    const [sx, sy] = [nx + s * 6 - 1, ny + 4];
    const [ex, ey] = strike ? [sx + s * 8, sy - 5] : [sx + s * 8, sy + 5];
    const [wx, wy] = strike ? [sx + s * 7, sy - 15] : [sx + s * 9.6, ground - 3.4 - breath * 0.4];
    p.grain = 'skin';
    p.limb(sx, sy, ex, ey, 2.7, 1.9, c);
    p.limb(ex, ey, wx, wy, 2, 1.6, c);
    // A spur of bone at the elbow.
    p.grain = 'bone';
    p.limb(ex, ey, ex + s * 3.4, ey - 3, 1.1, 0.1, BONE);
    hand(wx, wy, strike ? s * 14 : s * 118, s, c);
  };

  arm(-1, dim(flesh));
  // Torn cloth of the shroud it was buried in.
  p.grain = 'cloth';
  const shroud: Ramp = [0x2a2020, 0x54423a, 0x8a7460];
  for (const i of [0, 1, 2, 3, 4])
    p.limb(25 + i * 3.4, cy + 7, 22 + i * 4.6, ground + 2 - (i % 2) * 3, 2.2, 1.2, shroud);
  p.grain = 'skin';
  p.limb(32, ground + 4, cx, cy, 5, 7.2, flesh);
  p.limb(cx, cy, nx, ny + 2, 7.4, 4.6, flesh);

  // The maw: a chest split from throat to belly, with fire at the bottom of it.
  const gape = strike ? 5.4 : 2.4 + breath * 0.5;
  const [mx, my] = [cx + 2, cy - 1.4];
  p.grain = 'smooth';
  p.ellipse(mx, my, gape + 1.6, 8.6, 0x16060a);
  p.ellipse(mx, my + 2.4, gape, 5, 0x5c140c);
  p.ellipse(mx, my + 3.6, gape * 0.66, 3.2, 0xc8481a);
  p.ellipse(mx, my + 4.2, gape * 0.36, 1.7, 0xffc860);
  p.grain = 'bone';
  for (let i = 0; i < 5; i++) {
    const y = my - 6.6 + i * 3.1;
    const w = gape + 2.4 - Math.abs(i - 2) * 0.7;
    for (const s of [-1, 1]) {
      p.limb(mx + s * (w + 2), y - 1.6, mx + s * w, y + 0.2, 1, 0.9, BONE);
      p.limb(mx + s * w, y + 0.2, mx + s * (w - 3.2), y + 1.8, 0.9, 0.1, BONE);
    }
  }

  // A skull with nothing left to see with, and one horn broken.
  p.grain = 'bone';
  p.limb(hx - 2, hy - 2.4, hx - 7, hy - 6, 1.5, 1.1, dim(BONE, 0.7));
  p.limb(hx - 7, hy - 6, hx - 7.4, hy - 11, 1.1, 0.1, dim(BONE, 0.7));
  p.limb(hx + 1, hy - 3, hx + 2.6, hy - 6, 1.4, 1, dim(BONE, 0.78));
  p.grain = 'skin';
  p.ellipse(hx, hy, 4.4, 3.9, BONE);
  p.limb(hx + 1, hy + 1.4, hx + 4.8, hy + 2, 2, 1.3, BONE);
  const jaw = strike || anim === 'hurt' ? 3 : 1;
  p.limb(hx, hy + 3.4 + jaw * 0.4, hx + 4.6, hy + 3.6 + jaw, 1.1, 0.8, dim(BONE, 0.84));
  p.ellipse(hx + 2, hy - 0.4, 1.3, 1, 0x140608);
  p.line(hx - 3, hy - 2.4, hx - 0.6, hy - 0.8, 0x3a2418);
  for (const i of [0, 1, 2]) p.dot(hx + 2 + i * 1.2, hy + 3.2, 0x241410);
  p.dot(hx + 2.2, hy - 0.4, 0xff7a20);

  arm(1, flesh);
  p.rim(0xff7a30, 0.45);
  p.outline(0x0e0608);
  return p;
}

/** Broken earth around whatever comes out of it. The ground is at (24, 14). */
export function drawMound(wide: number): Pix {
  const p = new Pix(48, 18, DENSITY);
  const earth: Ramp = [0x1c1416, 0x40302c, 0x70584a];
  p.grain = 'stone';
  for (let i = 0; i < 9; i++) {
    const k = (i / 8) * 2 - 1;
    const r = 1.4 + (1 - k * k) * 1.4 + ((i * 7) % 3) * 0.4;
    p.ellipse(24 + k * wide, 14.4 - r * 0.5, r * 1.25, r, i % 2 ? earth : dim(earth, 0.85));
  }
  p.grain = 'smooth';
  for (const s of [-1, 0.2, 0.9])
    p.line(24 + s * wide * 0.6, 14, 24 + s * wide * 0.8, 11.6, EMBER[1]);
  p.outline(0x0e0608);
  return p;
}
