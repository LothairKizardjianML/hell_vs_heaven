import { DENSITY, Pix, sprite, type Ramp, type Sprite } from './pixels';

/**
 * What spells leave in the world: beasts, traps, walls, bells and glass. Every picture faces right
 * and stands on its point, unless it says otherwise.
 */
const cache = new Map<string, Sprite>();
function once(key: string, make: () => Sprite): Sprite {
  let s = cache.get(key);
  if (!s) cache.set(key, (s = make()));
  return s;
}

const FIRE: Ramp = [0xc02a10, 0xff7a20, 0xffe070];
const COAL: Ramp = [0x1c1014, 0x3c2426, 0x7c463c];
const BONE: Ramp = [0x8c7860, 0xd4c4a0, 0xf8f0d8];
const IRON: Ramp = [0x2c2a32, 0x5c5a66, 0xa4a2ae];
const RUST: Ramp = [0x4a2418, 0x84422a, 0xc07048];
const FLESH: Ramp = [0x541820, 0x9c3c3c, 0xdc8474];
const TAR: Ramp = [0x0c080c, 0x20161c, 0x54404a];
const WOOD: Ramp = [0x3e2418, 0x7a4c2c, 0xb07e4c];
const GOLD: Ramp = [0x94561a, 0xe0a836, 0xfff0a8];
const GLASS: Ramp = [0x3a70b4, 0x74b4ec, 0xd8f0ff];
const ROSE: Ramp = [0xa83850, 0xe86c84, 0xffcccc];
const LEAF: Ramp = [0x2c6a4c, 0x5cb884, 0xc4f4d0];
const LIGHT: Ramp = [0xe0b048, 0xfff0b8, 0xffffff];
const CLOTH: Ramp = [0x948a74, 0xdcd2b6, 0xfffdf4];
const SKIN: Ramp = [0xa06c54, 0xe0ae8a, 0xffe0c6];
const LEAD = 0x2a2018;
const DARK = 0x120a10;

type G = CanvasRenderingContext2D;

/** A hound of cinders, or one with a skull for a head. Eight steps of a run, then a leap. */
export function hound(step: number, leaping: boolean, bony: boolean): Sprite {
  const i = leaping ? 8 : ((Math.floor(step) % 8) + 8) % 8;
  return once(`hound${i}${bony}`, () => {
    const p = new Pix(44, 34, DENSITY);
    const [x, y] = [20, 20];
    const a = (i / 8) * Math.PI * 2;
    const arch = leaping ? -1.5 : Math.sin(a) * 1.4;
    // Far legs first, a little darker.
    const leg = (hx: number, phase: number, c: Ramp): void => {
      const s = leaping ? (hx > 0 ? 6 : -7) : Math.cos(a + phase) * 5;
      const lift = leaping ? 3 : Math.max(0, Math.sin(a + phase)) * 3;
      p.limb(x + hx, y + 2, x + hx + s * 0.4, y + 6 - lift * 0.4, 1.7, 1.2, c);
      p.limb(x + hx + s * 0.4, y + 6 - lift * 0.4, x + hx + s, y + 10 - lift, 1.2, 0.8, c);
    };
    const far: Ramp = [0x140c10, 0x281820, 0x482c2c];
    leg(-6, 0.9, far);
    leg(6, 2.4, far);
    p.limb(x - 7, y + arch * 0.4, x + 1, y - 1 + arch, 3.4, 4, COAL);
    p.limb(x + 1, y - 1 + arch, x + 7, y - 1, 4, 3.6, COAL);
    // Ribs glow through.
    for (let k = 0; k < 4; k++)
      p.line(x - 3 + k * 2.4, y - 2 + arch, x - 3.6 + k * 2.4, y + 2, 0xf06a20);
    p.limb(x - 9, y - 1, x - 15, y - 5 + Math.sin(a * 2) * 1.5, 1.2, 0.4, COAL);
    leg(-7, 0, COAL);
    leg(7, 1.5, COAL);
    const [hx, hy] = [x + 11, y - 5 + arch * 0.6];
    p.limb(x + 7, y - 2, hx, hy, 2.8, 2.4, COAL);
    const head = bony ? BONE : COAL;
    p.ellipse(hx + 0.6, hy - 0.4, 3.4, 3, head);
    p.limb(hx + 1, hy - 0.6, hx + 7, hy + 0.2, 2, 1.1, head);
    p.limb(hx, hy + 2, hx + 5.4, hy + 3.6, 1.1, 0.6, head);
    if (!bony)
      p.poly(
        [
          [hx - 2, hy - 1.6],
          [hx - 4.4, hy - 6.4],
          [hx + 0.8, hy - 2.6],
        ],
        COAL,
      );
    for (const d of [2.6, 4.2, 5.8]) p.dot(hx + d, hy + 1.6, 0xfff4d4);
    p.ellipse(hx + 1.6, hy - 0.8, 0.9, 0.8, bony ? 0xff3a18 : 0xffd060);
    p.outline(DARK);
    return sprite(p, x, y + 11);
  });
}

/** Iron jaws: 0 is wide open, 1 shut. */
export function jaws(shut: number): Sprite {
  const k = Math.round(shut * 4) / 4;
  return once(`jaws${k}`, () => {
    const p = new Pix(40, 32, DENSITY);
    const [x, y] = [20, 24];
    p.limb(x - 12, y - 1, x + 12, y - 1, 1.4, 1.4, IRON);
    for (const s of [-1, 1]) {
      const a = (1 - k) * 1.25;
      const [tx, ty] = [x + s * (2 + Math.sin(a) * 11), y - 2 - Math.cos(a) * 13 - (1 - k) * 2];
      const [mx, my] = [x + s * (9 + (1 - k) * 4), y - 4 - k * 4];
      p.limb(x + s * 6, y - 2, mx, my, 1.4, 1.3, RUST);
      p.limb(mx, my, tx, ty, 1.3, 1, RUST);
      for (let i = 0; i < 4; i++) {
        const q = 0.15 + i * 0.27;
        const [bx, by] = [mx + (tx - mx) * q, my + (ty - my) * q];
        p.poly(
          [
            [bx - 0.9, by - 0.9],
            [bx + 0.9, by + 0.9],
            [bx - s * (2.6 + k), by - (1 - k) * 2.6],
          ],
          IRON[2],
        );
      }
    }
    p.ellipse(x, y - 1.6, 2.4, 1.2, IRON);
    p.outline(DARK);
    return sprite(p, x, y);
  });
}

/** Ribs that stand as a wall. `hurt` runs from 0 to 1 and takes bones out of it. */
export function boneWall(h: number, hurt: number, rise: number): Sprite {
  const [crack, up] = [Math.floor(hurt * 3), Math.round(Math.min(1, rise) * 5) / 5];
  return once(`bones${h}|${crack}|${up}`, () => {
    const p = new Pix(36, h + 14, DENSITY);
    const [x, y] = [18, h + 10];
    const bones: [number, number, number][] = [
      [-6, 0.72, -3],
      [6, 0.8, 3.4],
      [-2.4, 1, 1.4],
      [2.8, 0.92, -1.2],
    ];
    bones.forEach(([dx, k, lean], i) => {
      const top = y - h * k * up;
      const bend = lean * 1.5;
      if (i < crack) p.limb(x + dx, y, x + dx + lean * 0.4, y - h * 0.34 * up, 2, 0.8, BONE);
      else {
        p.limb(x + dx, y, x + dx + bend, (y + top) / 2, 2.2, 1.9, BONE);
        p.limb(x + dx + bend, (y + top) / 2, x + dx + lean * 0.4, top, 1.9, 0.5, BONE);
      }
    });
    for (let i = 0; i < 3 - Math.min(2, crack); i++) {
      const by = y - (h * (0.22 + i * 0.24) + 2) * up;
      p.limb(x - 8, by + 1.5 - i, x + 8, by - 1 + i, 1.2, 1.1, BONE);
    }
    if (crack < 2) {
      p.ellipse(x, y - h * 0.5 * up, 4, 3.7, BONE);
      p.rect(x - 1.6, y - h * 0.5 * up + 2.6, 3.4, 2, BONE[1]);
      p.ellipse(x - 1.6, y - h * 0.5 * up, 1.1, 1.2, DARK);
      p.ellipse(x + 1.7, y - h * 0.5 * up, 1.1, 1.2, DARK);
    }
    p.outline(DARK);
    return sprite(p, x, y);
  });
}

/** A keg, seen from its side. It stands on its middle so that it can tumble. */
export function keg(lit: boolean): Sprite {
  return once(`keg${lit}`, () => {
    const p = new Pix(28, 28, DENSITY);
    const [x, y] = [14, 15];
    p.grain = 'wood';
    p.limb(x, y - 4.4, x, y + 4.4, 6, 6, WOOD);
    p.grain = 'smooth';
    p.rect(x - 6.5, y - 6, 13, 2, IRON[1]);
    p.rect(x - 6.5, y + 4.6, 13, 2, IRON[1]);
    p.rect(x - 6.5, y - 6, 13, 0.5, IRON[2]);
    p.rect(x - 6.5, y + 4.6, 13, 0.5, IRON[2]);
    p.ellipse(x, y, 2.6, 2.6, 0x1c1014);
    p.ellipse(x, y, 1.6, 1.6, lit ? 0xffa030 : 0xb8301c);
    p.limb(x + 1, y - 8, x + 3, y - 11, 0.7, 0.5, 0xc8b08c);
    p.outline(DARK);
    return sprite(p, x, y);
  });
}

export function cage(open: boolean): Sprite {
  return once(`cage${open}`, () => {
    const p = new Pix(48, 38, DENSITY);
    const [x, y] = [24, 33];
    p.rect(x - 13, y - 22, 26, 20, 0x100a0e);
    if (!open)
      for (const [ex, ey] of [
        [-7, -9],
        [0, -13],
        [6, -8],
      ]) {
        p.dot(x + ex, y + ey, 0xff5a20);
        p.dot(x + ex + 2, y + ey, 0xff5a20);
      }
    for (let i = 0; i <= 6; i++) {
      const bx = x - 13 + i * 4.33;
      if (open && i > 0 && i < 6) p.limb(bx, y - 22, bx + (i - 3) * 0.4, y - 16, 0.8, 0.5, IRON);
      else p.limb(bx, y - 23, bx, y - 2, 0.9, 0.9, IRON);
    }
    p.limb(x - 14, y - 23, x + 14, y - 23, 1.5, 1.5, RUST);
    p.limb(x - 14, y - 1.6, x + 14, y - 1.6, 1.6, 1.6, RUST);
    p.ring(x, y - 27, 2.6, 2.6, IRON[0], IRON[2]);
    p.outline(DARK);
    return sprite(p, x, y);
  });
}

export function fleshWall(t: number, biting: boolean, hurt: number): Sprite {
  const i = Math.floor(t * 1.4) % 4;
  const wound = Math.round(hurt * 3);
  return once(`flesh${i}${biting}${wound}`, () => {
    const p = new Pix(48, 62, DENSITY);
    const [x, y] = [22, 57];
    const swell = Math.sin((i / 4) * Math.PI * 2) * 0.9;
    p.grain = 'skin';
    p.limb(x, y - 6, x - 1, y - 24, 9.4 + swell, 8.6 - swell, FLESH);
    p.limb(x - 1, y - 24, x + 1, y - 42, 8.6 - swell, 6.4, FLESH);
    p.limb(x - 9, y - 1, x + 9, y - 1, 3, 3, FLESH);
    p.grain = 'smooth';
    for (const [vx, vy] of [
      [-6, -14],
      [-5, -34],
      [3, -46],
    ])
      p.limb(x + vx, y + vy, x + vx + 3, y + vy - 6, 0.7, 0.4, 0x7c2430);
    const gape = biting ? 6.4 : 2.6 + swell * 0.6;
    p.ellipse(x + 4, y - 24, 7, gape, 0x24060c);
    for (let k = 0; k < 5; k++) {
      const tx = x - 1.4 + k * 2.5;
      p.poly(
        [
          [tx, y - 24 - gape * 0.8],
          [tx + 2, y - 24 - gape * 0.8],
          [tx + 1.2, y - 21.4 - gape * 0.4],
        ],
        BONE[2],
      );
      p.poly(
        [
          [tx, y - 24 + gape * 0.8],
          [tx + 2, y - 24 + gape * 0.8],
          [tx + 1, y - 26.4 + gape * 0.4],
        ],
        BONE[2],
      );
    }
    for (const [ex, ey] of [
      [3, -39],
      [-3, -36],
      [5, -11],
    ].slice(wound > 2 ? 2 : 0)) {
      p.ellipse(x + ex, y + ey, 1.9, 1.7, 0xf0dcb0);
      p.ellipse(x + ex + 0.7, y + ey, 0.9, 1, 0x5a0c10);
    }
    p.outline(DARK);
    return sprite(p, x, y);
  });
}

/** A skull as big as a house, or the head of a howler. It stands on its middle. */
export function greatSkull(): Sprite {
  return once('greatskull', () => {
    const p = new Pix(52, 52, DENSITY);
    const [x, y] = [26, 25];
    p.grain = 'bone';
    p.ellipse(x, y - 2, 17, 15.4, BONE);
    p.limb(x + 3, y + 10, x + 9, y + 12, 5, 4, BONE);
    p.grain = 'smooth';
    p.ellipse(x + 1, y + 1, 4.4, 5, 0x1a0a0c);
    p.ellipse(x + 11.6, y + 1, 3.4, 4.6, 0x1a0a0c);
    p.ellipse(x + 1.4, y + 2, 2, 2.2, 0xff5a20);
    p.ellipse(x + 11.6, y + 2, 1.6, 2, 0xff5a20);
    p.poly(
      [
        [x + 6.6, y + 4],
        [x + 8.6, y + 8.6],
        [x + 5, y + 8.6],
      ],
      0x1a0a0c,
    );
    for (let i = 0; i < 5; i++) p.line(x + i * 2.6, y + 11, x + i * 2.6, y + 15, 0x3a2820);
    p.line(x - 10, y - 12, x - 4, y - 5, 0x5a4838);
    p.line(x - 4, y - 5, x - 7, y, 0x5a4838);
    p.outline(DARK);
    return sprite(p, x, y);
  });
}

/** A lancet of stained glass on a chain. */
export function lancet(h: number, hurt: number): Sprite {
  const cracks = Math.floor(hurt * 3);
  return once(`pane${h}|${cracks}`, () => {
    const p = new Pix(30, h + 12, DENSITY);
    const [x, y] = [15, h + 8];
    const tones = [GLASS, ROSE, GOLD, LEAF, GLASS, ROSE];
    p.limb(x, y - 6, x, y - h + 6, 7.4, 7.4, LEAD);
    p.rect(x - 7.4, y - 7, 14.8, 7, LEAD);
    const n = 6;
    for (let j = 0; j < n; j++) {
      const top = y - 2 - ((j + 1) * (h - 4)) / n;
      const low = y - 3 - (j * (h - 4)) / n;
      const half = j === n - 1 ? 3.6 : 6.4;
      p.poly(
        [
          [x - half, low],
          [x - 0.6, low],
          [x - 0.6, top + 1],
          [x - (j === n - 1 ? 1 : half), top + (j % 2 ? 2.4 : 1)],
        ],
        tones[j],
      );
      p.poly(
        [
          [x + 0.6, low],
          [x + half, low],
          [x + (j === n - 1 ? 1 : half), top + (j % 2 ? 1 : 2.4)],
          [x + 0.6, top + 1],
        ],
        tones[(j + 2) % tones.length],
      );
    }
    p.line(x - 4.6, y - 6, x - 4.6, y - h + 12, 0xf4fbff);
    for (let i = 0; i < cracks; i++) {
      const cy = y - h * (0.35 + i * 0.24);
      p.line(x - 4, cy, x + 1, cy - 4, 0xffffff);
      p.line(x + 1, cy - 4, x + 4, cy + 3, 0xffffff);
    }
    p.outline(LEAD);
    return sprite(p, x, y);
  });
}

/** A bell. It hangs from its point. */
export function bellArt(size: number): Sprite {
  return once(`bell${size}`, () => {
    const s = size;
    const p = new Pix(30 * s, 32 * s, DENSITY);
    const [x, y] = [15 * s, 5 * s];
    p.ring(x, y - 1 * s, 1.8 * s, 1.8 * s, GOLD[0], GOLD[2]);
    p.ellipse(x, y + 19 * s, 2.2 * s, 2.2 * s, GOLD);
    p.limb(x, y + 5 * s, x, y + 11 * s, 4.4 * s, 6.4 * s, GOLD);
    p.limb(x, y + 11 * s, x, y + 14 * s, 6.4 * s, 7.6 * s, GOLD);
    p.rect(x - 8.4 * s, y + 15 * s, 16.8 * s, 2.2 * s, GOLD[1]);
    p.rect(x - 8.4 * s, y + 16.4 * s, 16.8 * s, 1 * s, GOLD[0]);
    p.rect(x - 5.6 * s, y + 9 * s, 11.2 * s, 0.7 * s, GOLD[0]);
    p.limb(x - 3 * s, y + 5 * s, x - 4.4 * s, y + 13 * s, 0.7 * s, 0.7 * s, 0xfffbe0);
    p.outline(0x3a2410);
    return sprite(p, x, y);
  });
}

/** A small winged head. It hovers on its middle. */
export function cherub(t: number, singing: boolean): Sprite {
  const i = Math.floor(t) % 4;
  return once(`cherub${i}${singing}`, () => {
    const p = new Pix(36, 28, DENSITY);
    const [x, y] = [18, 15];
    const flap = [0, 2.6, 4, 1.4][i];
    for (const s of [-1, 1])
      for (let k = 0; k < 4; k++)
        p.limb(
          x + s * 3,
          y + 1 + k * 0.8,
          x + s * (13 - k * 2),
          y - 6 + k * 2.6 + flap,
          1.7,
          0.5,
          CLOTH,
        );
    p.ellipse(x, y, 5, 4.8, SKIN);
    for (const [cx, cy] of [
      [-3.4, -3.6],
      [0, -4.8],
      [3.4, -3.6],
      [-4.8, -0.8],
      [4.8, -0.8],
    ])
      p.ellipse(x + cx, y + cy, 1.8, 1.7, GOLD);
    p.dot(x - 1.6, y + 0.4, DARK);
    p.dot(x + 2, y + 0.4, DARK);
    if (singing) p.ellipse(x + 0.4, y + 2.8, 1, 1.1, 0x6a1c1c);
    else p.dot(x + 0.4, y + 2.6, 0xa04838);
    p.ring(x, y - 8, 3.6, 1.2, GOLD[1], GOLD[2]);
    p.outline(0x4a3420);
    return sprite(p, x, y);
  });
}

/** A round window. It turns about its middle. */
export function rosette(hurt: number): Sprite {
  const cracks = Math.floor(hurt * 3);
  return once(`rose${cracks}`, () => {
    const p = new Pix(48, 48, DENSITY);
    const c = 24;
    p.ellipse(c, c, 19, 19, [0x5a4c3c, 0x9c8c74, 0xe0d4b8]);
    p.ellipse(c, c, 16.6, 16.6, LEAD);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      p.limb(
        c + Math.cos(a) * 6.6,
        c + Math.sin(a) * 6.6,
        c + Math.cos(a) * 13.6,
        c + Math.sin(a) * 13.6,
        1,
        2.4,
        [GLASS, ROSE, GOLD][i % 3],
      );
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.26;
      p.ellipse(c + Math.cos(a) * 4.4, c + Math.sin(a) * 4.4, 1.5, 1.5, LEAF);
    }
    p.ellipse(c, c, 2.8, 2.8, LIGHT);
    for (let i = 0; i < cracks; i++)
      p.line(c - 12 + i * 9, c - 10, c - 4 + i * 7, c + 9 - i * 3, 0xffffff);
    p.outline(LEAD);
    return sprite(p, c, c);
  });
}

/** A hand mirror without a hand. It stands on its middle. */
export function mirrorDisc(): Sprite {
  return once('moon', () => {
    const p = new Pix(32, 36, DENSITY);
    const [x, y] = [16, 18];
    p.ellipse(x, y, 10.6, 12.6, GOLD);
    p.ellipse(x, y, 8.4, 10.4, GLASS);
    p.ellipse(x + 2.4, y + 2, 5.6, 7.6, [0x4a86c4, 0x8cc4f0, 0xe4f6ff]);
    p.limb(x - 4, y - 5, x + 1, y - 8, 0.9, 0.6, 0xffffff);
    p.limb(x - 5, y - 1, x - 2, y - 4, 0.6, 0.4, 0xffffff);
    p.outline(0x3a2410);
    return sprite(p, x, y);
  });
}

/* ---- What is thrown ---- */

export type Thrown = 'sickle' | 'shard' | 'bone' | 'pitch' | 'pot' | 'trap';

/** Points right, on its middle. */
export function thrown(kind: Thrown, n = 0): Sprite {
  const i = n % 3;
  return once(`thrown${kind}${i}`, () => {
    const p = new Pix(32, 32, DENSITY);
    const c = 16;
    switch (kind) {
      case 'sickle': {
        const BLOOD: Ramp = [0x5c0a14, 0xb81c2c, 0xff7c80];
        for (let k = 0; k <= 14; k++) {
          const a = -1.25 + (k / 14) * 2.5;
          const r = 1 + Math.sin((k / 14) * Math.PI) * 2.4;
          p.ellipse(c - 5 + Math.cos(a) * 10, c + Math.sin(a) * 11, r, r, BLOOD);
        }
        break;
      }
      case 'shard':
        p.poly(
          [
            [c - 7, c - 1.6],
            [c + 8, c],
            [c - 4, c + 2.8],
          ],
          [GLASS, ROSE, GOLD][i],
        );
        p.line(c - 4, c - 0.6, c + 5, c, 0xffffff);
        break;
      case 'bone':
        p.limb(c - 6, c, c + 6, c, 1.2, 1.2, BONE);
        for (const s of [-1, 1])
          for (const d of [-1, 1]) p.ellipse(c + s * 6.6, c + d * 1.4, 1.7, 1.6, BONE);
        break;
      case 'pitch':
        p.limb(c - 6, c, c + 3, c, 1, 3.4, TAR);
        p.ellipse(c + 3, c, 4, 3.6, FIRE);
        p.ellipse(c + 4, c - 0.4, 2, 1.7, 0xfff0a0);
        break;
      case 'pot':
        p.limb(c, c - 3, c, c + 3, 3, 5.6, RUST);
        p.rect(c - 3.4, c - 7, 7, 1.8, RUST[2]);
        p.ellipse(c, c - 6.4, 2.6, 0.9, TAR[1]);
        p.limb(c + 3, c - 5, c + 5, c, 1, 0.7, TAR);
        break;
      case 'trap':
        p.ring(c, c, 7.6, 3.6, RUST[0], RUST[2]);
        for (let k = 0; k < 6; k++) p.rect(c - 7 + k * 2.6, c - 3.6, 1, 2.6, IRON[2]);
        break;
    }
    if (kind !== 'pitch') p.outline(kind === 'shard' ? LEAD : DARK);
    return sprite(p, c, c);
  });
}

/* ---- What lies on the floor ---- */

/** A pool that clings to the floor, wide or narrow, and drips at its ends. */
export function pool(g: G, x: number, y: number, w: number, time: number, hot: number): void {
  const left = Math.round(x - w / 2);
  const step = 2;
  for (let i = 0; i < w; i += step) {
    const edge = Math.min(1, i / 8, (w - i) / 8);
    const wave = Math.sin(i * 0.31 + time * 1.7) + Math.sin(i * 0.13 - time);
    const h = (3 + wave * 0.6) * edge;
    g.fillStyle = '#0c080c';
    g.fillRect(left + i, y - h, step, h + 1);
    g.fillStyle =
      hot > 0 ? `rgba(255, ${110 + 60 * Math.sin(i + time * 9)}, 30, ${hot})` : '#8c7486';
    g.fillRect(left + i, y - h, step, 0.7);
    if (hot <= 0 && Math.sin(i * 0.5 + time * 0.8) > 0.86) {
      g.fillStyle = '#d4bccc';
      g.fillRect(left + i, y - h + 0.6, step, 0.5);
    }
  }
}

/** The lips of a vent, with a glow between them. */
export function ventArt(): Sprite {
  return once('vent', () => {
    const p = new Pix(60, 20, DENSITY);
    const [x, y] = [30, 17];
    p.grain = 'stone';
    for (const s of [-1, 1]) {
      p.limb(x + s * 22, y, x + s * 9, y - 5, 1.6, 3.4, [0x241418, 0x4c3030, 0x8c5c4c]);
      p.limb(x + s * 14, y, x + s * 7, y - 2, 2.4, 2, [0x241418, 0x4c3030, 0x8c5c4c]);
    }
    p.grain = 'smooth';
    p.ellipse(x, y - 1, 7, 2, FIRE);
    p.ellipse(x, y - 1, 4, 1, 0xfff0a0);
    return sprite(p, x, y);
  });
}
