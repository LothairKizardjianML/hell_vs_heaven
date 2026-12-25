import { Pix, type Ramp } from './pixels';
import { weaponIcon } from './rig';
import type { Faction } from '../content/factions';
import type { SkillId } from '../content/skills';
import {
  FORGED_RELICS,
  type ForgedRelicId,
  type PassiveId,
  type RelicId,
} from '../content/upgrades';
import type { WeaponClass } from '../content/weapons';

export type IconId =
  | SkillId
  | PassiveId
  | RelicId
  | 'elite'
  | 'rest'
  | 'shop'
  | 'boss'
  | 'skill'
  | 'passive'
  | 'weapon'
  | 'heal'
  | 'coins'
  | 'halocoin'
  | 'refill'
  | 'bag'
  | 'trophy';

const FIRE: Ramp = [0xc02a10, 0xff7a20, 0xffe070];
const GOLD: Ramp = [0xa8641c, 0xf0b63a, 0xfff0a0];
const LIGHT: Ramp = [0xe8b040, 0xfff0b0, 0xffffff];
const BONE: Ramp = [0x9a8468, 0xe4d4ac, 0xfffae0];
const STEEL: Ramp = [0x5a5f7a, 0x9aa3c0, 0xe6ecff];
const BLOOD: Ramp = [0x7a1018, 0xd42838, 0xff8088];
const SKY: Ramp = [0x2458b0, 0x4a9cf0, 0xb0e0ff];
const LEAF: Ramp = [0x2a7a50, 0x54c880, 0xb8ffc0];
const VIOLET: Ramp = [0x4a2090, 0x8a50e0, 0xd0a8ff];
const DARK = 0x140a18;

type Draw = (p: Pix) => void;

const heart = (p: Pix, x: number, y: number, c: Ramp): void => {
  p.ellipse(x - 2.5, y - 1, 3, 3, c);
  p.ellipse(x + 2.5, y - 1, 3, 3, c);
  p.poly(
    [
      [x - 5, y],
      [x + 5, y],
      [x, y + 6],
    ],
    c[1],
  );
  p.set(x - 3, y - 2, c[2]);
  p.set(x - 4, y - 1, c[2]);
};

const skull = (p: Pix, x: number, y: number, c: Ramp): void => {
  p.ellipse(x, y, 5, 4.6, c);
  p.rect(x - 2, y + 4, 5, 3, c[1]);
  p.rect(x - 3, y, 2, 2, DARK);
  p.rect(x + 2, y, 2, 2, DARK);
  p.set(x - 1, y + 6, DARK);
  p.set(x + 1, y + 6, DARK);
};

const boot = (p: Pix, c: Ramp): void => {
  p.limb(6, 2, 6, 10, 2, 2.2, c);
  p.limb(6, 11, 11, 12, 2, 1.6, c);
  p.line(4, 14, 13, 14, c[0]);
};

const DRAW = {
  bag: (p) => {
    p.limb(8, 9, 8, 11, 4.6, 5, [0x3c2418, 0x70482c, 0xa87848]);
    p.limb(5, 4, 11, 4, 1.4, 1.4, [0x3c2418, 0x70482c, 0xa87848]);
    p.line(4, 6, 12, 6, 0xe0b060);
    p.set(8, 7, 0xffe0a0);
    p.line(8, 8, 8, 10, 0xe0b060);
  },
  firebolt: (p) => {
    p.limb(10, 6, 2, 13, 3.6, 0.4, FIRE);
    p.ellipse(10, 6, 4, 4, FIRE);
    p.ellipse(11, 5, 1.8, 1.8, 0xfff6c0);
  },
  rush: (p) => {
    for (const y of [3, 8, 13]) p.limb(1, y, 7, y, 0.4, 1, FIRE);
    p.poly(
      [
        [7, 2],
        [15, 8],
        [7, 14],
        [10, 8],
      ],
      FIRE,
    );
  },
  meteor: (p) => {
    for (const d of [0, 3, 6])
      p.limb(6 + d, 8 - d * 0.2, 11 + d * 0.7, 0.5 + d * 0.3, 1.6, 0.3, FIRE);
    p.ellipse(5.5, 10.5, 4.6, 4.4, [0x2a1218, 0x5c2a28, 0xa0503c]);
    p.line(3, 10, 6, 12, 0xffa040);
    p.line(6, 8, 8, 11, 0xffa040);
  },
  chain: (p) => {
    for (let i = 0; i < 4; i++) p.ring(3 + i * 2.7, 13 - i * 2.7, 1.8, 1.8, STEEL[1], STEEL[2]);
    p.limb(12, 4, 14, 1, 1, 0.6, STEEL);
    p.limb(12, 4, 9, 2, 1, 0.5, STEEL);
  },
  eruption: (p) => {
    for (const [x, h] of [
      [3, 6],
      [8, 13],
      [13, 8],
    ])
      p.limb(x, 14, x, 15 - h, 2, 0.5, FIRE);
    p.rect(0, 14, 16, 2, 0x5a2a30);
  },
  bloodpact: (p) => {
    p.ellipse(8, 10, 4.6, 4.6, BLOOD);
    p.poly(
      [
        [4, 8],
        [12, 8],
        [8, 0],
      ],
      BLOOD,
    );
    p.set(6, 9, 0xffc0c8);
    p.set(6, 10, 0xffc0c8);
  },
  lance: (p) => {
    p.limb(1, 14, 11, 4, 0.9, 1.3, LIGHT);
    p.poly(
      [
        [9, 2],
        [15, 0],
        [13, 6],
      ],
      LIGHT,
    );
    p.line(2, 9, 5, 6, 0xffe070);
    p.line(7, 14, 10, 11, 0xffe070);
  },
  ascend: (p) => {
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        p.limb(8 + s, 9 + i, 8 + s * (7 - i), 4 + i * 3, 1.5, 0.6, [0x90a0d0, 0xdce6fa, 0xffffff]);
    p.poly(
      [
        [8, 0],
        [12, 5],
        [4, 5],
      ],
      GOLD,
    );
    p.rect(7, 5, 3, 9, GOLD[1]);
  },
  judgment: (p) => {
    p.rect(5, 0, 7, 14, 0xffe890);
    p.rect(7, 0, 3, 14, 0xffffff);
    p.ellipse(8, 13, 7, 2, LIGHT);
  },
  halo: (p) => {
    p.ring(8, 8, 6, 4, GOLD[1], GOLD[2]);
    p.ring(8, 8, 5, 3, GOLD[0], GOLD[1]);
    p.set(3, 3, 0xffffff);
    p.set(13, 12, 0xffffff);
  },
  aegis: (p) => {
    p.poly(
      [
        [2, 2],
        [8, 0],
        [14, 2],
        [13, 9],
        [8, 15],
        [3, 9],
      ],
      GOLD,
    );
    p.poly(
      [
        [4, 4],
        [8, 2],
        [12, 4],
        [11, 8],
        [8, 12],
        [5, 8],
      ],
      SKY,
    );
    p.rect(7, 4, 2, 6, 0xffffff);
    p.rect(5, 6, 6, 2, 0xffffff);
  },
  sanctuary: (p) => {
    p.ellipse(8, 12, 7, 3, LIGHT);
    p.ring(8, 12, 5, 1.8, GOLD[0], GOLD[0]);
    p.rect(7, 1, 2, 8, LEAF[1]);
    p.rect(4, 4, 8, 2, LEAF[1]);
    p.set(7, 1, LEAF[2]);
  },

  might: (p) => {
    p.limb(3, 13, 5, 7, 2.6, 2.4, BLOOD);
    p.limb(5, 7, 11, 5, 2.4, 2.2, BLOOD);
    p.ellipse(11, 4.5, 3.4, 3, BLOOD);
  },
  vigor: (p) => heart(p, 8, 7, BLOOD),
  swift: (p) => {
    boot(p, LEAF);
    for (const y of [4, 7]) p.line(9, y, 14, y - 2, 0xffffff);
  },
  precision: (p) => {
    p.ring(8, 8, 5.5, 5.5, 0xff7060, 0xff7060);
    p.rect(7, 0, 2, 5, 0xffffff);
    p.rect(7, 11, 2, 5, 0xffffff);
    p.rect(0, 7, 5, 2, 0xffffff);
    p.rect(11, 7, 5, 2, 0xffffff);
    p.rect(7, 7, 2, 2, 0xffe060);
  },
  leech: (p) => {
    heart(p, 6, 6, BLOOD);
    p.ellipse(12, 11, 2.4, 2.8, BLOOD);
    p.line(12, 6, 12, 8, BLOOD[1]);
  },
  haste: (p) => {
    p.ellipse(8, 8, 6.4, 6.4, GOLD);
    p.ellipse(8, 8, 4.8, 4.8, 0xf4f0ff);
    p.line(8, 8, 8, 4, DARK);
    p.line(8, 8, 11, 9, DARK);
  },
  wings: (p) => {
    for (let i = 0; i < 4; i++)
      p.limb(13 - i, 4 + i * 2.4, 2 + i * 2.4, 2 + i * 3.4, 1.8, 0.7, SKY);
  },
  guard: (p) => {
    p.poly(
      [
        [2, 2],
        [14, 2],
        [13, 9],
        [8, 15],
        [3, 9],
      ],
      STEEL,
    );
    p.line(8, 3, 8, 13, STEEL[0]);
    p.line(4, 6, 12, 6, STEEL[0]);
  },
  brand: (p) => {
    p.limb(8, 13, 8, 5, 4.6, 1, FIRE);
    p.limb(5, 10, 3, 4, 2, 0.4, FIRE);
    p.limb(11, 10, 13, 5, 2, 0.4, FIRE);
    p.ellipse(8, 12, 2, 2.4, 0xfff6c0);
  },
  force: (p) => {
    p.poly(
      [
        [8, 0],
        [10, 5],
        [16, 4],
        [11, 8],
        [15, 14],
        [8, 11],
        [2, 15],
        [4, 9],
        [0, 5],
        [6, 5],
      ],
      GOLD,
    );
    p.ellipse(8, 8, 2, 2, 0xffffff);
  },
  dashing: (p) => {
    for (const [x, c] of [
      [1, 0x4a3a7a],
      [5, 0x8a70c8],
      [9, 0xe0d0ff],
    ] as const)
      p.poly(
        [
          [x, 2],
          [x + 3, 2],
          [x + 6, 8],
          [x + 3, 14],
          [x, 14],
          [x + 3, 8],
        ],
        c,
      );
  },
  fortune: (p) => {
    for (const [x, y] of [
      [5, 11],
      [11, 11],
      [8, 6],
    ] as const) {
      p.ellipse(x, y, 3.6, 3.4, GOLD);
      p.rect(x, y - 1, 1, 3, GOLD[0]);
    }
  },

  ember: (p) => {
    heart(p, 8, 8, [0x5a1418, 0xa82a20, 0xff8040]);
    p.line(8, 5, 6, 8, 0xffe070);
    p.line(6, 8, 9, 9, 0xffe070);
    p.line(9, 9, 8, 13, 0xffe070);
    p.limb(8, 3, 9, 0, 1.2, 0.3, FIRE);
  },
  horn: (p) => {
    p.limb(3, 13, 6, 6, 3, 2.2, BONE);
    p.limb(6, 6, 13, 2, 2.2, 0.4, BONE);
    p.line(2, 11, 6, 13, GOLD[1]);
    p.line(4, 7, 8, 8, BLOOD[1]);
  },
  fang: (p) => {
    p.poly(
      [
        [4, 1],
        [12, 1],
        [10, 8],
        [8, 15],
        [6, 8],
      ],
      BONE,
    );
    p.ellipse(8, 14, 1.4, 1.6, BLOOD);
  },
  hourglass: (p) => {
    p.poly(
      [
        [3, 2],
        [13, 2],
        [8, 8],
      ],
      SKY,
    );
    p.poly(
      [
        [8, 8],
        [13, 14],
        [3, 14],
      ],
      SKY,
    );
    p.poly(
      [
        [5, 12],
        [11, 12],
        [13, 14],
        [3, 14],
      ],
      GOLD[1],
    );
    p.rect(2, 0, 12, 2, GOLD[1]);
    p.rect(2, 14, 12, 2, GOLD[1]);
    p.line(5, 3, 7, 6, 0xffffff);
  },
  bell: (p) => {
    p.poly(
      [
        [5, 3],
        [11, 3],
        [13, 11],
        [3, 11],
      ],
      GOLD,
    );
    p.rect(2, 11, 12, 2, GOLD[0]);
    p.ellipse(8, 14, 1.4, 1.4, STEEL);
    p.poly(
      [
        [9, 3],
        [6, 7],
        [8, 7],
        [7, 11],
        [11, 6],
        [9, 6],
      ],
      0x60d0ff,
    );
  },
  boots: (p) => {
    boot(p, [0x5a2a30, 0xa04a38, 0xe08850]);
    p.limb(12, 15, 15, 11, 1, 0.3, FIRE);
    p.limb(3, 15, 1, 11, 1, 0.3, FIRE);
  },
  mirror: (p) => {
    p.poly(
      [
        [8, 0],
        [13, 6],
        [10, 15],
        [4, 12],
        [3, 5],
      ],
      SKY,
    );
    p.line(6, 4, 9, 9, 0xffffff);
    p.line(8, 3, 11, 7, 0xffffff);
  },
  echo: (p) => {
    for (const [d, c] of [
      [0, 0x5a4a9a],
      [3, 0x9a80e0],
      [6, 0xffffff],
    ] as const)
      p.limb(3 + d, 13 - d * 0.3, 8 + d, 2, 1.2, 0.5, c);
  },
  thorns: (p) => {
    p.ring(8, 9, 6, 3.4, 0x6a4a2a, 0xa87a48);
    p.ring(8, 9, 5, 2.6, 0x4a3018, 0x8a5c34);
    for (const [x, y, u, v] of [
      [3, 7, 1, 3],
      [6, 6, 5, 2],
      [10, 6, 11, 2],
      [13, 7, 15, 4],
      [4, 12, 3, 15],
      [9, 13, 9, 16],
    ])
      p.line(x, y, u, v, 0xc89a60);
  },
  trophy: (p) => {
    for (const s of [-1, 1]) {
      p.limb(8 + s * 4, 7, 8 + s * 7, 4, 1.5, 1.1, GOLD);
      p.limb(8 + s * 7, 4, 8 + s * 6, 0.5, 1.1, 0.4, GOLD);
    }
    skull(p, 8, 8, GOLD);
  },
  feather: (p) => {
    p.limb(4, 13, 11, 3, 2.6, 1.4, [0x90a0d0, 0xdce6fa, 0xffffff]);
    p.line(2, 15, 12, 2, 0x7888b8);
  },
  titan: (p) => {
    p.limb(4, 12, 12, 4, 1.8, 1.8, BONE);
    for (const [x, y] of [
      [3, 11],
      [5, 13],
      [11, 3],
      [13, 5],
    ])
      p.ellipse(x, y, 2.2, 2.2, BONE);
  },
  glass: (p) => {
    p.poly(
      [
        [8, 0],
        [12, 4],
        [10, 8],
        [12, 15],
        [4, 15],
        [6, 8],
        [4, 4],
      ],
      VIOLET,
    );
    p.line(7, 3, 7, 13, 0xffffff);
    p.set(9, 5, 0xffffff);
  },

  elite: (p) => skull(p, 8, 6, BLOOD),
  boss: (p) => {
    skull(p, 8, 8, BONE);
    p.limb(4, 5, 1, 0, 1.4, 0.4, GOLD);
    p.limb(12, 5, 15, 0, 1.4, 0.4, GOLD);
  },
  rest: (p) => {
    p.limb(4, 13, 12, 13, 1.4, 1.4, [0x3c2018, 0x7a4830, 0xb07848]);
    p.limb(8, 11, 8, 3, 3.6, 0.6, FIRE);
    p.ellipse(8, 10, 1.6, 2, 0xfff6c0);
  },
  shop: (p) => {
    p.ellipse(8, 10, 6, 5, [0x5a3a20, 0x9a6a38, 0xd0a060]);
    p.rect(6, 3, 5, 3, 0x9a6a38);
    p.line(5, 6, 11, 6, GOLD[1]);
    p.ellipse(8, 10, 2.4, 2.4, GOLD);
  },
  skill: (p) => {
    p.poly(
      [
        [8, 0],
        [10, 6],
        [16, 8],
        [10, 10],
        [8, 16],
        [6, 10],
        [0, 8],
        [6, 6],
      ],
      VIOLET,
    );
    p.ellipse(8, 8, 2, 2, 0xffffff);
  },
  passive: (p) => {
    p.rect(6, 1, 4, 14, GOLD[1]);
    p.rect(2, 4, 12, 4, GOLD[1]);
    p.rect(6, 1, 1, 14, GOLD[2]);
    p.rect(2, 4, 12, 1, GOLD[2]);
  },
  weapon: (p) => {
    p.limb(3, 2, 12, 11, 0.8, 1.2, STEEL);
    p.limb(13, 2, 4, 11, 0.8, 1.2, STEEL);
    p.limb(2, 13, 4, 11, 1, 1, GOLD);
    p.limb(14, 13, 12, 11, 1, 1, GOLD);
  },
  heal: (p) => {
    p.poly(
      [
        [6, 4],
        [10, 4],
        [13, 10],
        [11, 15],
        [5, 15],
        [3, 10],
      ],
      BLOOD,
    );
    p.rect(6, 1, 4, 3, 0xd8c0a0);
    p.rect(7, 8, 2, 5, 0xffffff);
    p.rect(6, 9, 5, 2, 0xffffff);
  },
  coins: (p) => {
    p.limb(8, 11, 8, 4, 4, 1, [0x5a28a0, 0xa060f0, 0xe0c0ff]);
    p.set(6, 11, 0xffffff);
    p.set(10, 11, 0xffffff);
  },
  refill: (p) => {
    // Two arrows that chase each other round.
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      if (i % 20 > 14) continue;
      const c = i < 20 ? GOLD : STEEL;
      p.set(Math.round(7.5 + Math.cos(a) * 5.6), Math.round(7.5 + Math.sin(a) * 5.6), c[1]);
      p.set(Math.round(7.5 + Math.cos(a) * 4.6), Math.round(7.5 + Math.sin(a) * 4.6), c[2]);
    }
    p.poly(
      [
        [0, 9],
        [6, 9],
        [2, 4],
      ],
      GOLD[2],
    );
    p.poly(
      [
        [15, 6],
        [9, 6],
        [13, 11],
      ],
      STEEL[2],
    );
  },
  halocoin: (p) => {
    p.ring(8, 8, 5.5, 3.4, GOLD[1], GOLD[2]);
    p.ring(8, 9, 5.5, 3.4, GOLD[0], GOLD[1]);
  },
} as Record<Exclude<IconId, ForgedRelicId>, Draw> as Record<IconId, Draw>;

/** A forged relic shows both of its halves, joined along a molten seam. */
function forged(a: IconId, b: IconId): Draw {
  return (p) => {
    const [one, two] = [a, b].map((id) => {
      const q = new Pix(16, 16);
      DRAW[id](q);
      return q;
    });
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) p.d[y * 16 + x] = (x + y < 15 ? one : two).d[y * 16 + x];
    for (let i = 1; i < 15; i++) {
      p.set(i, 15 - i, i % 3 ? 0xffc060 : 0xffffff);
      if (i > 2 && i < 13) p.set(i + 1, 15 - i, 0xff5a30);
    }
  };
}
for (const { id, of } of FORGED_RELICS) if (of) DRAW[id] = forged(...of);

const cache = new Map<string, HTMLCanvasElement>();

export function icon(id: IconId): HTMLCanvasElement {
  let el = cache.get(id);
  if (!el) {
    const p = new Pix(18, 18);
    const inner = new Pix(16, 16);
    DRAW[id](inner);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) p.d[(y + 1) * 18 + x + 1] = inner.d[y * 16 + x];
    p.outline(DARK);
    el = p.canvas();
    cache.set(id, el);
  }
  return el;
}

export function weaponArt(cls: WeaponClass, faction: Faction, rarity: number): HTMLCanvasElement {
  const key = `w${cls}${faction}${rarity}`;
  let el = cache.get(key);
  if (!el) {
    el = weaponIcon(cls, faction, rarity).canvas();
    cache.set(key, el);
  }
  return el;
}
