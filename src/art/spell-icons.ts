import type { Pix, Ramp } from './pixels';
import type { SkillId } from '../content/skills';
import type { RelicId } from '../content/upgrades';
import type { RoomType } from '../sim/run';

/** Pictures of 16 by 16 for the spells, relics and doors that came with the wheel. */
type Draw = (p: Pix) => void;
type Pt = readonly [number, number];

const FIRE: Ramp = [0xc02a10, 0xff7a20, 0xffe070];
const GOLD: Ramp = [0xa8641c, 0xf0b63a, 0xfff0a0];
const LIGHT: Ramp = [0xe8b040, 0xfff0b0, 0xffffff];
const BONE: Ramp = [0x9a8468, 0xe4d4ac, 0xfffae0];
const IRON: Ramp = [0x3c3a44, 0x74727e, 0xb8b6c0];
const BLOOD: Ramp = [0x7a1018, 0xd42838, 0xff8088];
const FLESH: Ramp = [0x6a2028, 0xb04a48, 0xe89080];
const TAR: Ramp = [0x120c12, 0x2c2028, 0x6a5058];
const COAL: Ramp = [0x2a1218, 0x5c2a28, 0xa0503c];
const GLASS: Ramp = [0x2c5a9c, 0x6aa8e0, 0xd8f0ff];
const ROSE: Ramp = [0x8a2c40, 0xd8607a, 0xffc8c8];
const CLOTH: Ramp = [0x8c8068, 0xd8ccac, 0xfffcf0];
const SKIN: Ramp = [0xa8745c, 0xe8b894, 0xffe4cc];
const WOOD: Ramp = [0x4a2c1c, 0x8a5a34, 0xc08c58];
const DARK = 0x140a18;
const RED = 0xff3a20;

/* ---- Shapes that several pictures share ---- */

const flame = (p: Pix, x: number, y: number, h: number, c: Ramp = FIRE): void => {
  p.limb(x, y, x + 0.6, y - h, h * 0.3, 0.3, c);
  p.limb(x, y, x, y - h * 0.45, h * 0.14, 0.2, c[2]);
};
const skull = (p: Pix, x: number, y: number, r: number, c: Ramp = BONE, eye = DARK): void => {
  p.ellipse(x, y, r, r * 0.9, c);
  p.rect(x - r * 0.4, y + r * 0.7, r * 0.8 + 1, r * 0.5, c[1]);
  p.ellipse(x - r * 0.42, y + r * 0.12, r * 0.26, r * 0.3, eye);
  p.ellipse(x + r * 0.42, y + r * 0.12, r * 0.26, r * 0.3, eye);
};
/** A dog's head in profile, jaws open to the right. */
const dog = (p: Pix, x: number, y: number, s: number, c: Ramp, eye = 0xffe070): void => {
  p.limb(x - 3 * s, y + 3 * s, x, y, 2.6 * s, 2.4 * s, c);
  p.limb(x, y - 0.6 * s, x + 5 * s, y - 0.2 * s, 1.7 * s, 0.9 * s, c);
  p.limb(x, y + 1.6 * s, x + 4 * s, y + 3 * s, 1.1 * s, 0.6 * s, c);
  p.poly(
    [
      [x - 2 * s, y - 1 * s],
      [x - 2.6 * s, y - 5 * s],
      [x + 0.6 * s, y - 2 * s],
    ],
    c,
  );
  p.dot(x + 1.2 * s, y - 0.8 * s, eye);
  for (const d of [2.4, 3.8]) p.dot(x + d * s, y + 1 * s, 0xfffae0);
};
const teeth = (p: Pix, y: number, dir: number, from = 2, to = 14): void => {
  for (let x = from; x < to; x += 3)
    p.poly(
      [
        [x, y],
        [x + 2.4, y],
        [x + 1.2, y + dir * 3.4],
      ],
      IRON[2],
    );
};
const chain = (p: Pix, a: Pt, b: Pt): void => {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.6));
  for (let i = 0; i <= n; i++) {
    const [x, y] = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
    p.ring(x, y, 1.5, i % 2 ? 0.9 : 1.5, IRON[0], IRON[2]);
  }
};
const bell = (p: Pix, x: number, y: number, s: number, c: Ramp = GOLD): void => {
  p.limb(x, y - 2 * s, x, y + 1.6 * s, 1.8 * s, 3 * s, c);
  p.rect(x - 4 * s, y + 3 * s, 8 * s + 0.5, 1.2 * s, c[0]);
  p.ellipse(x, y + 5 * s, 1.1 * s, 1.1 * s, c[1]);
  p.dot(x, y - 4.4 * s, c[2]);
};
const spark = (p: Pix, x: number, y: number, r: number, c: Ramp = LIGHT): void => {
  for (const [dx, dy] of [
    [r, 0],
    [0, r],
  ])
    p.poly(
      [
        [x - dx - dy * 0.24, y - dy - dx * 0.24],
        [x + dy * 0.24, y + dx * 0.24],
        [x + dx, y + dy],
        [x - dy * 0.24, y - dx * 0.24],
      ],
      c[1],
    );
  p.line(x - r, y, x + r, y, c[1]);
  p.line(x, y - r, x, y + r, c[1]);
  p.ellipse(x, y, r * 0.36, r * 0.36, c[2]);
};
const halo = (p: Pix, x: number, y: number, rx: number, ry: number): void => {
  p.ring(x, y, rx, ry, GOLD[0], GOLD[2]);
  p.ring(x, y, rx - 0.6, ry - 0.6, GOLD[1], GOLD[2]);
};
const wing = (p: Pix, x: number, y: number, dir: number, s: number, c: Ramp = CLOTH): void => {
  for (let i = 0; i < 4; i++)
    p.limb(x, y + i * s, x + dir * (6 - i) * s, y - (4 - i * 2.2) * s, 1.2 * s, 0.5 * s, c);
};
const pane = (p: Pix, x: number, y: number, w: number, h: number): void => {
  p.rect(x, y, w, h, 0x3a2c20);
  const t = [GLASS, ROSE, GOLD, GLASS];
  for (let j = 0; j < 4; j++)
    p.poly(
      [
        [x + 0.8, y + 0.8 + (j * h) / 4],
        [x + w - 1, y + 0.8 + (j * h) / 4],
        [x + w - 1, y + ((j + 1) * h) / 4 - 0.6],
        [x + 0.8, y + ((j + 1) * h) / 4 - 0.6],
      ],
      t[j],
    );
  p.line(x + w / 2, y, x + w / 2, y + h - 1, 0x3a2c20);
};
const beam = (p: Pix, x: number, y: number, w: number, h: number): void => {
  p.rect(x - w / 2, y, w, h, 0xf8d880);
  p.rect(x - w / 4, y, w / 2, h, 0xffffff);
};
const cherubFace = (p: Pix, x: number, y: number, s: number): void => {
  wing(p, x - 2 * s, y, -1, s * 0.8);
  wing(p, x + 2 * s, y, 1, s * 0.8);
  p.ellipse(x, y, 2.8 * s, 2.7 * s, SKIN);
  p.limb(x - 1.6 * s, y - 2 * s, x + 1.6 * s, y - 2 * s, 1 * s, 1 * s, GOLD);
  p.dot(x - 1 * s, y + 0.2 * s, DARK);
  p.dot(x + 1 * s, y + 0.2 * s, DARK);
};
const robe = (p: Pix, x: number, y: number, s: number, c: Ramp, face: number | null): void => {
  p.poly(
    [
      [x, y - 5 * s],
      [x + 3 * s, y - 1 * s],
      [x + 4.6 * s, y + 6 * s],
      [x - 4.6 * s, y + 6 * s],
      [x - 3 * s, y - 1 * s],
    ],
    c,
  );
  p.ellipse(x, y - 2.4 * s, 2.4 * s, 2.8 * s, c);
  p.ellipse(x, y - 2 * s, 1.5 * s, 1.9 * s, face ?? DARK);
};
const kegOf = (p: Pix, x: number, y: number, s: number): void => {
  p.limb(x - 1.4 * s, y, x + 1.4 * s, y, 4 * s, 4 * s, WOOD);
  p.rect(x - 5 * s, y - 2.6 * s, 10 * s, 1.2 * s, IRON[0]);
  p.rect(x - 5 * s, y + 1.8 * s, 10 * s, 1.2 * s, IRON[0]);
};
const drop = (p: Pix, x: number, y: number, s: number, c: Ramp = BLOOD): void => {
  p.poly(
    [
      [x - 1.7 * s, y],
      [x + 1.7 * s, y],
      [x, y - 3.6 * s],
    ],
    c,
  );
  p.ellipse(x, y + 0.6 * s, 1.9 * s, 1.9 * s, c);
};
const palmOf = (p: Pix, x: number, y: number, s: number, c: Ramp = SKIN): void => {
  for (let i = 0; i < 4; i++)
    p.limb(
      x - 2.4 * s + i * 1.6 * s,
      y,
      x - 3 * s + i * 2 * s,
      y - (4.6 - Math.abs(i - 1.4)) * s,
      0.8 * s,
      0.6 * s,
      c,
    );
  p.limb(x + 2.4 * s, y + 2 * s, x + 4.6 * s, y - 0.6 * s, 0.9 * s, 0.6 * s, c);
  p.ellipse(x, y + 1.6 * s, 3 * s, 2.8 * s, c);
};
const chest = (p: Pix): void => {
  p.limb(3, 8, 13, 8, 2.6, 2.6, FLESH);
  p.poly(
    [
      [2, 7],
      [14, 7],
      [11, 15],
      [5, 15],
    ],
    FLESH,
  );
  p.line(8, 7, 8, 13, FLESH[0]);
};
const quake = (p: Pix, y = 14): void => p.rect(0, y, 16, 16 - y, 0x5a2a30);
const swallow = (p: Pix, c: Ramp): void => {
  p.ellipse(8, 13, 7, 2.4, c);
};

/** The twelve oldest spells keep the pictures they had. */
type Old =
  | 'firebolt'
  | 'rush'
  | 'meteor'
  | 'chain'
  | 'eruption'
  | 'bloodpact'
  | 'lance'
  | 'ascend'
  | 'judgment'
  | 'halo'
  | 'aegis'
  | 'sanctuary';
type NewRelic = 'spurs' | 'wing' | 'heart' | 'plate' | 'die' | 'purse' | 'smoke' | 'quill';
type Door = Exclude<RoomType, 'rest' | 'shop' | 'boss'>;

export const SPELL_ICONS: Record<Exclude<SkillId, Old> | (NewRelic & RelicId) | Door, Draw> = {
  /* ---- Hell ---- */
  hound: (p) => dog(p, 7, 7, 1.3, COAL),
  jaws: (p) => {
    p.ring(8, 9, 7, 5, IRON[0], IRON[1]);
    p.ring(8, 9, 6.2, 4.2, IRON[1], IRON[2]);
    teeth(p, 5, 1);
    teeth(p, 13, -1, 3, 13);
    p.rect(6.5, 8, 3, 2, 0xb03028);
  },
  pitch: (p) => {
    p.limb(9, 5, 5, 8, 3.4, 3, IRON);
    p.limb(4, 9, 3, 13, 1.6, 2.2, TAR);
    p.ellipse(8, 13.4, 7, 2, TAR);
    p.ellipse(10, 12.8, 2, 0.6, 0x8a7078);
  },
  breath: (p) => {
    p.limb(2, 9, 6, 8, 2.4, 1, COAL);
    p.limb(6, 8, 14, 4, 1, 3.4, FIRE);
    p.limb(6, 9, 14, 11, 1, 3.2, FIRE);
    p.limb(7, 8.4, 13, 8, 0.6, 2, FIRE[2]);
  },
  bones: (p) => {
    for (const [x, h] of [
      [2.5, 9],
      [6, 13],
      [10, 12],
      [13.5, 8],
    ]) {
      p.limb(x, 14, x + 0.4, 15 - h, 1.6, 0.6, BONE);
      p.line(x - 1, 12, x + 1, 12, BONE[0]);
    }
    p.limb(1, 10, 15, 8, 0.8, 0.8, BONE);
    quake(p);
  },
  spite: (p) => {
    chest(p);
    p.poly(
      [
        [8, 5.5],
        [10, 9.5],
        [8, 14],
        [6, 9.5],
      ],
      FIRE,
    );
    p.line(8, 7, 8, 12, 0xfff6c0);
  },
  keg: (p) => {
    kegOf(p, 8, 10, 1.1);
    p.line(9, 5, 12, 2, 0xc8b08c);
    p.ellipse(12.6, 1.8, 1.8, 1.8, FIRE);
  },
  howler: (p) => {
    for (const y of [4, 8, 12]) p.limb(0, y + 1, 6, y, 0.4, 1.6, FIRE);
    dog(p, 8, 7, 1.1, BONE, RED);
    p.ellipse(7.4, 6, 1.2, 1.3, RED);
  },
  kennel: (p) => {
    dog(p, 8, 8, 0.8, COAL, RED);
    for (let x = 2; x <= 14; x += 3) p.limb(x, 2, x, 14, 0.6, 0.6, IRON);
    p.limb(1, 2, 15, 2, 0.9, 0.9, IRON);
    p.limb(1, 14, 15, 14, 0.9, 0.9, IRON);
  },
  gibbet: (p) => {
    p.limb(2, 1, 13, 1, 1, 1, WOOD);
    p.limb(2, 1, 2, 15, 1, 1, WOOD);
    chain(p, [11, 2], [11, 6]);
    p.ring(11, 10, 3.6, 4.4, IRON[0], IRON[2]);
    skull(p, 11, 10, 2.2);
  },
  haul: (p) => {
    p.poly(
      [
        [8, 9],
        [15, 9],
        [11.5, 15],
      ],
      FIRE,
    );
    p.rect(10, 4, 3, 5, FIRE[1]);
    chain(p, [1, 1], [11, 8]);
    p.limb(1, 5, 5, 8, 0.4, 0.9, FIRE);
  },
  blackroad: (p) => {
    p.poly(
      [
        [0, 15],
        [16, 15],
        [11, 6],
        [6, 6],
      ],
      TAR,
    );
    flame(p, 3, 13, 5);
    flame(p, 13, 13, 5);
    flame(p, 8, 14, 8);
    p.limb(5, 3, 12, 3, 0.4, 1.4, FIRE);
  },
  wildfire: (p) => {
    p.limb(1, 8, 9, 6, 1, 3, TAR);
    for (const [x, y, h] of [
      [10, 8, 8],
      [13, 12, 7],
      [6, 12, 6],
    ])
      flame(p, x, y, h);
    p.ellipse(8, 14, 7, 1.4, TAR);
  },
  fumarole: (p) => {
    p.poly(
      [
        [1, 15],
        [15, 15],
        [10, 8],
        [6, 8],
      ],
      COAL,
    );
    p.limb(8, 9, 8, 2, 1.4, 3.2, FIRE);
    p.limb(8, 9, 8, 3, 0.6, 1.6, FIRE[2]);
    for (const [x, y] of [
      [2, 4],
      [14, 5],
    ])
      p.ellipse(x, y, 1.4, 1.4, COAL);
  },
  ossuary: (p) => {
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const y = 13 - i * 4;
        p.limb(8 + s, y, 8 + s * 6, y - 3, 0.9, 0.8, BONE);
        p.limb(8 + s * 6, y - 3, 8 + s * 4, y - 6, 0.8, 0.4, BONE);
      }
    p.limb(8, 14, 8, 2, 1.2, 0.9, BONE);
    quake(p);
  },
  fleshwall: (p) => {
    p.limb(8, 14, 8, 4, 6, 5, FLESH);
    p.ellipse(8, 8, 4.4, 4, 0x3a0c14);
    teeth(p, 5, 1, 4, 11);
    teeth(p, 11.4, -1, 4, 11);
    p.dot(4, 2, 0xffe070);
    p.dot(11, 2, 0xffe070);
  },
  blooddebt: (p) => {
    p.limb(8, 1, 8, 14, 0.6, 0.6, IRON);
    p.limb(2, 4, 14, 2.6, 0.6, 0.6, IRON);
    p.line(2, 4, 2, 9, IRON[1]);
    p.line(14, 3, 14, 6, IRON[1]);
    drop(p, 2.6, 11, 1.2);
    p.ellipse(13.4, 7.6, 2.4, 1.2, GOLD);
    p.rect(5, 14, 7, 1.6, IRON[1]);
  },
  deadman: (p) => {
    kegOf(p, 8, 11, 0.95);
    skull(p, 8, 5, 3.6);
    p.line(11, 2, 13.4, 0.6, 0xc8b08c);
    p.ellipse(14, 1.4, 1.5, 1.5, FIRE);
  },
  powderstar: (p) => {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      p.limb(8, 8, 8 + Math.cos(a) * 7, 8 + Math.sin(a) * 7, 1.6, 0.4, FIRE);
      p.ellipse(8 + Math.cos(a) * 6, 8 + Math.sin(a) * 6, 1.7, 1.7, WOOD);
    }
    p.ellipse(8, 8, 3.6, 3.6, TAR);
    p.ellipse(8, 8, 1.4, 1.4, 0xffc060);
  },
  golgotha: (p) => {
    flame(p, 3, 9, 8);
    flame(p, 13, 9, 8);
    flame(p, 8, 8, 8);
    skull(p, 8, 8.4, 6, BONE, RED);
    quake(p, 15);
  },

  /* ---- Heaven ---- */
  pane: (p) => pane(p, 4, 1, 8, 14),
  angelus: (p) => {
    p.line(8, 0, 8, 3, GOLD[0]);
    bell(p, 8, 7.4, 1.15);
  },
  palm: (p) => {
    palmOf(p, 7.6, 9, 1.2, CLOTH);
    spark(p, 7.6, 10.6, 2.6, GOLD);
  },
  sunray: (p) => {
    p.poly(
      [
        [4, 10],
        [16, 0],
        [16, 6],
        [7, 13],
      ],
      LIGHT,
    );
    p.ellipse(4, 12, 4, 4, GOLD);
    p.ellipse(4, 12, 2, 2, 0xffffff);
  },
  stars: (p) => {
    const at: Pt[] = [
      [3, 12],
      [7, 4],
      [13, 9],
    ];
    at.forEach(([x, y], i) => p.line(x, y, at[(i + 1) % 3][0], at[(i + 1) % 3][1], 0xf0d890));
    for (const [x, y] of at) spark(p, x, y, 2.8);
  },
  likeness: (p) => {
    robe(p, 11, 8, 0.9, [0x9a8c68, 0xe0cc90, 0xfff4cc], 0xfff0c0);
    robe(p, 5.6, 9, 1.05, CLOTH, 0xa8745c);
  },
  cherub: (p) => cherubFace(p, 8, 8, 1.35),
  rosewindow: (p) => {
    p.ellipse(8, 8, 7.4, 7.4, 0x4a3a28);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      p.ellipse(8 + Math.cos(a) * 4.8, 8 + Math.sin(a) * 4.8, 1.7, 1.7, [GLASS, ROSE][i % 2]);
    }
    p.ellipse(8, 8, 2.4, 2.4, LIGHT);
  },
  chapel: (p) => {
    pane(p, 0.5, 3, 4, 12);
    pane(p, 11.5, 3, 4, 12);
    p.ellipse(8, 14, 6, 1.6, LIGHT);
    p.limb(8, 4, 8, 12, 0.8, 0.8, GOLD);
    p.limb(5.6, 6.6, 10.4, 6.6, 0.8, 0.8, GOLD);
  },
  evensong: (p) => {
    bell(p, 8, 5, 0.95);
    swallow(p, LIGHT);
    p.ring(8, 13, 7, 2.4, GOLD[0], GOLD[1]);
  },
  heldnote: (p) => {
    bell(p, 5, 5, 0.8);
    p.limb(12.4, 12, 12.4, 3, 0.5, 0.5, GOLD);
    p.limb(12.4, 3, 15, 6, 0.6, 0.4, GOLD);
    p.ellipse(11, 12.6, 2.2, 1.7, GOLD);
    for (const y of [11, 13.4]) p.line(1, y, 7, y - 1, 0xfff0a0);
  },
  rapture: (p) => {
    beam(p, 8, 0, 6, 15);
    wing(p, 6, 8, -1, 1);
    wing(p, 10, 8, 1, 1);
    palmOf(p, 8, 10, 0.8, SKIN);
  },
  wrathday: (p) => {
    beam(p, 2.6, 2, 3, 13);
    beam(p, 13.4, 2, 3, 13);
    beam(p, 8, 0, 4, 9);
    p.poly(
      [
        [4, 9],
        [12, 9],
        [8, 15.6],
      ],
      GOLD,
    );
  },
  noon: (p) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      p.limb(8, 5, 8 + Math.cos(a) * 7, 5 + Math.sin(a) * 6, 1, 0.3, GOLD);
    }
    beam(p, 8, 6, 5, 10);
    p.ellipse(8, 5, 3.6, 3.6, LIGHT);
  },
  zodiac: (p) => {
    const at = Array.from({ length: 5 }, (_, i): Pt => {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      return [8 + Math.cos(a) * 6.4, 8.4 + Math.sin(a) * 6.4];
    });
    at.forEach(([x, y], i) => p.line(x, y, at[(i + 2) % 5][0], at[(i + 2) % 5][1], 0xf0d070));
    for (const [x, y] of at) p.ellipse(x, y, 1.4, 1.4, LIGHT);
  },
  orrery: (p) => {
    halo(p, 8, 8, 7.2, 3.4);
    p.ring(8, 8, 3.4, 7, GOLD[0], GOLD[1]);
    spark(p, 8, 8, 3.6);
    p.ellipse(14, 6, 1.6, 1.6, GOLD);
  },
  mirrormoon: (p) => {
    p.ellipse(7, 8, 6.6, 6.6, GLASS);
    p.ellipse(10.4, 6.4, 5, 5, DARK);
    p.line(3, 6, 6, 3, 0xffffff);
    halo(p, 11, 11, 4, 2.4);
  },
  emptyrobe: (p) => {
    robe(p, 8, 8.6, 1.3, CLOTH, null);
    halo(p, 8, 1.8, 3.4, 1.2);
  },
  secondself: (p) => {
    robe(p, 4.6, 9, 0.95, CLOTH, 0xa8745c);
    robe(p, 11.4, 9, 0.95, LIGHT, 0xfff6d8);
    p.line(8, 1, 8, 15, 0xf0c860);
  },
  smallchoir: (p) => {
    cherubFace(p, 8, 4, 0.7);
    cherubFace(p, 4, 11, 0.7);
    cherubFace(p, 12, 11, 0.7);
  },

  /* ---- Relics ---- */
  spurs: (p) => {
    p.limb(3, 3, 5, 11, 1, 1, IRON);
    p.limb(5, 11, 10, 11, 1, 0.8, IRON);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      p.limb(11.6, 10, 11.6 + Math.cos(a) * 4, 10 + Math.sin(a) * 4, 0.8, 0.3, GOLD);
    }
  },
  wing: (p) => {
    wing(p, 3, 7, 1, 1.8, [0x5a5048, 0x9c8c78, 0xd8c8ac]);
    p.limb(3, 7, 2, 13, 1, 0.5, BLOOD);
  },
  heart: (p) => {
    p.ellipse(5.6, 6, 4, 4, FLESH);
    p.ellipse(10.4, 6, 4, 4, FLESH);
    p.poly(
      [
        [1.8, 7],
        [14.2, 7],
        [8, 15.4],
      ],
      FLESH,
    );
    p.limb(8, 4, 9, 0, 1.2, 1, BLOOD);
    p.line(5, 9, 11, 9, 0x3a1014);
    for (const x of [6, 8, 10]) p.line(x, 8, x, 10, 0xd8c8a0);
  },
  plate: (p) => {
    p.poly(
      [
        [2, 2],
        [14, 2],
        [13, 10],
        [8, 15],
        [3, 10],
      ],
      BONE,
    );
    for (const y of [5, 8, 11]) p.line(4, y, 12, y, BONE[0]);
    p.line(8, 3, 8, 14, BONE[0]);
  },
  die: (p) => {
    p.poly(
      [
        [8, 1],
        [14, 4.5],
        [8, 8],
        [2, 4.5],
      ],
      0xfff4d8,
    );
    p.poly(
      [
        [2, 5],
        [7.6, 8.4],
        [7.6, 15],
        [2, 11.4],
      ],
      0xc8b48c,
    );
    p.poly(
      [
        [14, 5],
        [8.4, 8.4],
        [8.4, 15],
        [14, 11.4],
      ],
      0x968260,
    );
    for (const [x, y] of [
      [8, 4.5],
      [4, 8.6],
      [5.6, 12],
      [10, 9.6],
      [12, 11],
      [10.4, 12.4],
    ])
      p.ellipse(x, y, 0.8, 0.8, 0x7a1018);
  },
  purse: (p) => {
    p.limb(8, 10, 8, 11, 5, 5, WOOD);
    p.limb(5, 4, 11, 4, 1.2, 1.2, WOOD);
    p.line(4.6, 5.6, 11.4, 5.6, 0xd8b060);
    p.ellipse(8, 11, 2.2, 2.2, GOLD);
  },
  smoke: (p) => {
    p.limb(8, 13, 8, 10, 3.6, 3, GLASS);
    p.rect(6.8, 5.6, 2.6, 3, GLASS[1]);
    for (const [x, y, r] of [
      [8, 4, 2],
      [5, 2.4, 1.7],
      [11, 2, 2],
    ])
      p.ellipse(x, y, r, r, [0x4a4450, 0x86808c, 0xc4c0c8]);
    p.ellipse(8, 12.6, 2.4, 1.6, 0x5a5464);
  },
  quill: (p) => {
    p.limb(3, 14, 13, 1, 0.5, 0.5, 0x8a8494);
    for (let i = 0; i < 6; i++)
      p.limb(
        6 + i * 1.3,
        10 - i * 1.7,
        9.4 + i,
        9.6 - i * 1.7,
        0.8,
        0.4,
        [0x18141c, 0x3a3444, 0x7a7288],
      );
    p.ellipse(3.4, 14, 2.4, 1.2, 0x18141c);
  },

  /* ---- Doors ---- */
  spell: (p) => {
    p.poly(
      [
        [1, 3],
        [7.6, 4.4],
        [7.6, 14],
        [1, 12.4],
      ],
      BONE,
    );
    p.poly(
      [
        [15, 3],
        [8.4, 4.4],
        [8.4, 14],
        [15, 12.4],
      ],
      BONE,
    );
    for (const y of [6, 8, 10]) {
      p.line(2.4, y, 6, y + 0.6, BONE[0]);
      p.line(10, y + 0.6, 13.6, y, BONE[0]);
    }
    spark(p, 8, 4, 3.4);
  },
  altar: (p) => {
    p.rect(2, 9, 12, 2, 0xb8ac98);
    p.rect(3.6, 11, 9, 4, 0x7c7264);
    p.rect(1, 14.4, 14, 1.6, 0x968a78);
    flame(p, 8, 9, 7);
    for (const x of [3.6, 12.4]) {
      p.rect(x - 0.5, 6, 1.4, 3, 0xf0e4c4);
      p.dot(x, 5, 0xffc050);
    }
  },
  arms: (p) => {
    skull(p, 8, 5, 3.6, BLOOD);
    p.limb(1, 15, 13, 8, 0.8, 0.5, IRON);
    p.limb(15, 15, 3, 8, 0.8, 0.5, IRON);
    p.line(2, 11.6, 5, 15, GOLD[1]);
    p.line(14, 11.6, 11, 15, GOLD[1]);
  },
  relic: (p) => {
    skull(p, 8, 5, 3.6, BLOOD);
    chain(p, [4, 9], [8, 12]);
    chain(p, [12, 9], [8, 12]);
    p.ellipse(8, 13.4, 2.4, 2.4, GOLD);
    p.dot(8, 13.4, 0xff4a3a);
  },
  horde: (p) => {
    skull(p, 8, 4, 3.2, BLOOD);
    skull(p, 3.6, 10.6, 3, BLOOD);
    skull(p, 12.4, 10.6, 3, BLOOD);
  },
};
