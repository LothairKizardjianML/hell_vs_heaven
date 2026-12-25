import { drawArm } from './arms';
import { crescent, lick, lump, spike } from './bursts';
import { Slab, type Tones } from './carve';
import { Etch } from './etch';
import { DENSITY } from './pixels';
import { LIT, T } from './tones';
import type { Faction } from '../content/factions';
import type { SkillId } from '../content/skills';
import {
  FORGED_RELICS,
  type ForgedRelicId,
  type PassiveId,
  type RelicId,
} from '../content/upgrades';
import type { WeaponClass } from '../content/weapons';

/**
 * Pictures for spells, relics and signs, each 16 units square, carved like the things of the world.
 * They stand for objects one could hold, or for a single clear event.
 */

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

/** `p.s` is the slab to carve in. A picture may also use the older calls of `Pix`. */
type Draw = (p: Etch) => void;

const { hell: FIRE, heaven: HOLY } = LIT;
const SOUL: Tones = [0x1a1030, 0x3c2668, 0x6a4aa8, 0xa080dc, 0xd8c4f8, 0xffffff];
const GLASS: Tones = [0x101a30, 0x223c60, 0x3c6a94, 0x6ca0c0, 0xb0dce8, 0xffffff];
const INK = 0x0b080b;

/* ---- Things that several pictures share ---- */

const flame = (s: Slab, x: number, y: number, h: number, w: number, lean = 0, c = FIRE): void => {
  for (const [k, i] of [
    [1, 1],
    [0.84, 2],
    [0.64, 3],
    [0.42, 4],
    [0.22, 5],
  ])
    lick(s, x, y, h * k, w * (0.2 + k * 0.8), lean * k, c[i]);
};

const skull = (s: Slab, x: number, y: number, k: number, t: Tones, eye: number = INK): void =>
  s.at(
    x,
    y,
    0,
    () => {
      s.carve('-2.6,2 2.8,2 2.4,5 1,5.8 -1.4,5.8 -2.4,4.8', t, { rim: 1, lift: -0.6 });
      s.carve('-4.8,-.6 ~-5,-5 0,-5.2 ~5.2,-5 4.9,-.6 4,2.2 1.4,3 -1.2,3 -4,2.4', t, {
        as: 'round',
        rim: 2.8,
        top: 5,
      });
      s.fill('-3.4,-1 -1,-.4 -1.2,1.4 -3,1.6', INK);
      s.fill('3.6,-1 1.2,-.4 1.4,1.4 3.2,1.6', INK);
      s.fill('-.4,1.6 .6,1.6 1,2.8 -.8,2.8', INK);
      if (eye !== INK) s.dots('-2.2,.4 2.2,.4', eye);
      s.score('-1,3.6 -1,5.6', t[1]);
      s.score('1,3.6 1,5.6', t[1]);
    },
    k,
  );

const heart = (s: Slab, x: number, y: number, k: number, t: Tones): void =>
  s.at(
    x,
    y,
    0,
    () => {
      s.carve('0,6.4 ~-7,1 -5.8,-3 ~-4,-6 0,-3 ~4,-6 5.8,-3 ~7,1 0,6.4', t, {
        as: 'round',
        rim: 3,
        lift: 0.6,
        top: 5,
      });
      s.score('-1,-2.6 -.4,0 -1.4,2.4', t[1]);
    },
    k,
  );

/** A wing spread to one side, its longest feather on top. */
const wing = (s: Slab, x: number, y: number, dir: number, k: number, t: Tones): void =>
  s.at(
    x,
    y,
    0,
    () => {
      for (let i = 4; i >= 0; i--)
        s.at(0, i * 0.9, -34 + i * 23, () =>
          s.carve([0, -1, 4, -1.6, 9 - i * 1.1, -0.4, 4.6, 1.1, 0, 1], t, {
            as: 'ridge',
            lift: 0.5 - i * 0.15,
          }),
        );
      s.carve('-1,-1.4 2,-2.4 3.4,-.6 2,2 -.6,3', t, { as: 'round', rim: 1.4, top: 5 });
    },
    k * dir,
    k,
  );

/** A plain sword along x, its grip at (0, 0). */
const sword = (s: Slab, x: number, y: number, deg: number, long: number, t: Tones): void =>
  s.at(x, y, deg, () => {
    s.carve([1, -1, long - 2, -0.9, long, 0, long - 2, 0.9, 1, 1], t, { as: 'ridge', top: 5 });
    s.carve('-2.6,-.6 1,-.6 1,.6 -2.6,.6', T.leather, { rim: 0.5 });
    s.carve('.4,-2.4 1.5,-2.2 1.5,2.2 .4,2.4', T.brass, { rim: 0.5, top: 5 });
    s.carve('-3.8,0 -2.8,-.9 -2,0 -2.8,.9', T.brass, { as: 'ridge' });
  });

const greave = (s: Slab, t: Tones, trim: Tones): void => {
  s.carve('4,1 9.4,1.4 9,8.6 10.4,10.4 14.4,12 14.8,14.6 4.6,14.6 3.6,12 4.4,7', t, {
    as: 'round',
    rim: 2.2,
    top: 5,
  });
  s.carve('3.4,.6 9.8,1 9.6,3.2 3.8,2.8', trim, { rim: 0.8, top: 5 });
  s.score('4.4,9.4 7,10.4 10,10.2', t[1]);
  s.score('10.4,12.4 10.8,14.4', t[1]);
  s.score('12.4,12.6 12.6,14.4', t[1]);
};

const ring = (x: number, y: number, rx: number, ry: number): number[] =>
  Array.from({ length: 32 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2;
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
  }).flat();

const coin = (s: Slab, x: number, y: number, r: number): void => {
  s.carve(ring(x, y, r, r * 0.94), T.gilt, { rim: 0.9, top: 5 });
  s.score([x, y - r * 0.45, x, y + r * 0.45], T.gilt[1]);
  s.score([x - r * 0.4, y - r * 0.1, x + r * 0.4, y - r * 0.1], T.gilt[1]);
};

const link = (s: Slab, x: number, y: number, deg: number, side: boolean): void =>
  s.at(x, y, deg, () => {
    if (side) s.carve('-2,-.7 2,-.7 2,.7 -2,.7', T.iron, { rim: 0.7, lift: 1 });
    else {
      s.carve('-2.4,-1 -1.4,-1.9 1.4,-1.9 2.4,-1 2.4,1 1.4,1.9 -1.4,1.9 -2.4,1', T.iron, {
        rim: 0.8,
        lift: 1,
      });
      s.gouge('-1.2,-.7 1.2,-.7 1.2,.7 -1.2,.7');
    }
  });

/** A gauntlet closed into a fist, knuckles to the right. */
const fist = (s: Slab, x: number, y: number, deg: number, k: number, t: Tones): void =>
  s.at(
    x,
    y,
    deg,
    () => {
      s.carve('-8.4,-2.2 -3,-3 -3,3 -8.4,2.6', t, { as: 'round', rim: 1.8, lift: 0.4 });
      // The cuff flares, with a brass lip.
      s.carve('-5.4,-3.2 -2.6,-4.6 -1.8,0 -2.6,4.6 -5.4,3.4', t, {
        as: 'round',
        rim: 2,
        lift: 0.6,
      });
      s.carve('-3.4,-4.4 -2.2,-4.8 -1.2,0 -2.2,4.8 -3.4,4.4 -2.6,0', T.brass, { rim: 0.6, top: 5 });
      s.carve('-2,-3.4 1.6,-4.4 3,-3 3,3 1.6,3.8 -2,3.2', t, { rim: 1.2, lift: 0.6 });
      [-3.2, -1.2, 0.8, 2.7].forEach((v, i) =>
        s.at([1.4, 2, 1.9, 1.2][i], v, 0, () =>
          s.carve('0,-1 ~2.6,-1.6 3.6,-.4 ~3.8,.9 2.4,1 0,.9', t, {
            as: 'round',
            rim: 1,
            lift: 1.2,
            top: 5,
          }),
        ),
      );
      s.carve('-2,.6 ~.6,-.4 2.6,1.4 ~3.6,2.6 2.6,3.4 ~1,3 -.4,3.4', t, {
        as: 'round',
        rim: 1.1,
        lift: 1.4,
        top: 5,
      });
    },
    k,
  );

const DRAW = {
  /* ---- Spells of Hell ---- */
  firebolt: ({ s }) => {
    for (const [d, h, w] of [
      [212, 11, 2],
      [240, 10, 2],
      [226, 14.5, 3.6],
    ])
      s.at(10.4, 5.6, d, () => flame(s, 0, 0, h, w));
    [1, 2, 3, 4, 5].forEach((i) =>
      lump(s, 10.4 + i * 0.12, 5.6 - i * 0.12, [4.6, 4, 3.2, 2.2, 1.2][i - 1], FIRE[i], 3),
    );
  },
  rush: ({ s }) => {
    for (const [y, l] of [
      [4, 9],
      [8, 12],
      [12, 8],
    ])
      s.at(8, y, -90, () => flame(s, 0, 0, l, 1.8, 1));
    fist(s, 10, 8, 0, 1, T.iron);
  },
  meteor: ({ s }) => {
    for (const [x, y, d, h] of [
      [7.6, 6, 30, 8],
      [10.4, 9, 62, 7],
      [9, 7, 45, 11],
    ])
      s.at(x, y, d, () => flame(s, 0, 0, h, 2.6));
    s.carve('1,9.6 3,6 6.6,5.2 10,6.8 11,10.4 9,14 5,15.2 2,13.4', T.basalt, {
      rim: 2,
      lift: 0.8,
    });
    s.score('3,9 5.4,10 6,12.6 8.6,13', FIRE[4]);
    s.score('5.4,10 7.6,8.4 8,6.6', FIRE[4]);
    s.score('6,10.4 6.4,12.4', FIRE[5]);
  },
  chain: ({ s }) => {
    for (let i = 0; i < 4; i++) link(s, 2.4 + i * 2.6, 13.6 - i * 2.6, -45, i % 2 === 1);
    s.carve(
      '9.6,6.6 10.8,4.4 ~11.4,.6 15.4,1.6 14,3 ~12.8,2.6 13,4.6 ~14.6,9 9.6,10.4 ~12.2,8 11,7.2',
      T.iron,
      {
        as: 'ridge',
        lift: 1.4,
        top: 5,
      },
    );
    s.dots('10,10 10.5,9.5', FIRE[3]);
  },
  eruption: ({ s }) => {
    flame(s, 3.4, 13, 7, 2, -1);
    flame(s, 12.6, 13, 9, 2.2, 1);
    flame(s, 8, 13.4, 13, 3.2, 0.4);
    s.carve('0,12.6 3,11.8 5.4,13.4 8,12.6 10.6,13.6 13,12 16,12.8 15,15.6 1,15.6', T.basalt, {
      rim: 1,
      lift: 0.6,
    });
    s.score('5.4,13.6 6.4,15.4', FIRE[3]);
    s.score('10.6,13.8 9.4,15.4', FIRE[3]);
  },
  bloodpact: ({ s }) => {
    sword(s, 8, 1.8, 90, 9.4, T.iron);
    s.carve('8,8.4 ~11.4,12 10.4,14 ~8,16.4 5.6,14 ~4.6,12 8,8.4', T.blood, {
      as: 'round',
      rim: 2,
      lift: 1,
      top: 5,
    });
    s.fill('6.6,12.4 7.4,11.4 7.4,13.4 6.8,13.8', 0xf4b49c);
    s.dots('4,14.5 12.5,11.5 3.5,12', T.blood[4]);
  },

  /* ---- Spells of Heaven ---- */
  lance: ({ s }) =>
    s.at(8, 8, -45, () => {
      s.fill('-11,0 -4,-2.6 4,-1.8 4,1.8 -4,2.6', HOLY[2]);
      s.fill('-8,0 -2,-1.5 4,-1.1 4,1.1 -2,1.5', HOLY[4]);
      s.carve('-9,-.5 4,-.7 4,.7 -9,.5', T.gilt, { rim: 0.5, top: 5 });
      s.carve('3,-1 5,-3.2 10.6,0 5,3.2 3,1', T.star, { as: 'ridge', top: 5, lift: 0.6 });
      s.carve('1.6,-3 3,-3.4 3.6,3.4 2.2,3', T.gilt, { rim: 0.6, top: 5 });
    }),
  ascend: ({ s }) => {
    s.fill('5.6,16 6.8,1 9.2,1 10.4,16', HOLY[2]);
    s.fill('6.8,16 7.4,0 8.6,0 9.2,16', HOLY[4]);
    wing(s, 7, 7.6, -1, 0.82, T.feather);
    wing(s, 9, 7.6, 1, 0.82, T.feather);
    s.carve('8,2.6 10,6 9,11 8,13 7,11 6,6', T.gilt, { as: 'ridge', top: 5 });
  },
  judgment: ({ s }) => {
    s.fill('2.6,14 4.6,0 11.4,0 13.4,14', HOLY[2]);
    s.fill('4.4,14 5.8,0 10.2,0 11.6,14', HOLY[3]);
    s.fill('6,14 6.8,0 9.2,0 10,14', HOLY[5]);
    sword(s, 8, 3.6, 90, 10.6, T.silver);
    for (const [a, l] of [
      [-2.9, 6],
      [-2.4, 5],
      [-0.7, 5],
      [-0.2, 6],
    ])
      spike(s, 8, 14.6, a, 1.6, l, 0.8, HOLY[5]);
    s.carve('1.6,14.2 14.4,14.2 13.4,15.8 2.6,15.8', T.marble, { rim: 0.7 });
  },
  halo: ({ s }) => {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      s.at(8 + Math.cos(a) * 5.8, 8 + Math.sin(a) * 5.2, (a * 180) / Math.PI, () =>
        s.carve([-0.8, -1, i % 2 ? 1.6 : 2.6, 0, -0.8, 1], T.gilt, { as: 'ridge', top: 5 }),
      );
    }
    s.carve(ring(8, 8, 6.2, 5.6), T.gilt, { as: 'round', rim: 1.8, top: 5, lift: 0.5 });
    s.gouge(ring(8, 8, 3.9, 3.4));
    s.dots('4.5,4.5 5,4 4,5', 0xffffff);
  },
  aegis: ({ s }) => {
    s.carve('2,1.8 8,.4 14,1.8 14,8 ~12.6,13 8,15.6 ~3.4,13 2,8', T.gilt, { rim: 1, top: 5 });
    s.carve('3.6,3.2 8,2 12.4,3.2 12.4,8 ~11.2,11.8 8,13.6 ~4.8,11.8 3.6,8', T.azure, {
      as: 'round',
      rim: 3,
      lift: 0.4,
    });
    for (let i = 0; i < 8; i++)
      spike(s, 8, 7.2, (i / 8) * Math.PI * 2, 1.6, i % 2 ? 3.4 : 4.6, 0.7, HOLY[4]);
    s.carve(ring(8, 7.2, 1.9, 1.9), T.gilt, { as: 'round', rim: 1.2, top: 5, lift: 0.6 });
  },
  sanctuary: ({ s }) => {
    for (const [x, y, h] of [
      [3.6, 8.4, 5],
      [12.4, 9.4, 4],
      [8, 5.6, 8],
    ]) {
      s.carve([x - 1.5, y, x + 1.5, y, x + 1.7, y + h, x - 1.7, y + h], T.linen, {
        as: 'round',
        rim: 1.2,
      });
      s.carve(
        [x - 1.8, y + h * 0.2, x - 0.6, y - 0.2, x - 0.4, y + h * 0.6, x - 1.2, y + h * 0.7],
        T.linen,
        { lift: 0.8 },
      );
      flame(s, x, y, 5.4, 1.4, x < 8 ? -0.4 : 0.4, HOLY);
    }
    s.carve('1,13 15,13 15.6,15.6 .4,15.6', T.marble, { rim: 0.8 });
  },

  /* ---- Blessings ---- */
  might: ({ s }) => {
    fist(s, 7.6, 7, -62, 1.12, T.rust);
    crescent(s, 8, 8, 8, -0.6, 0.7, 1.4, FIRE[4]);
  },
  vigor: ({ s }) => heart(s, 8, 8, 1.16, T.blood),
  swift: ({ s }) => {
    wing(s, 5, 4.6, -1, 0.58, T.feather);
    greave(s, T.leather, T.brass);
  },
  precision: ({ s }) => {
    s.carve(ring(8, 8, 7, 7), T.straw, { rim: 1 });
    s.carve(ring(8, 8, 4.8, 4.8), T.blood, { rim: 0.8, lift: 0.6 });
    s.carve(ring(8, 8, 2.4, 2.4), T.linen, { rim: 0.8 });
    s.at(8, 8, -42, () => {
      s.carve('0,-.5 9,-.5 9,.5 0,.5', T.wood, { rim: 0.4, lift: 0.8 });
      s.carve('6,-2 9.6,-2.2 8.6,0 9.6,2.2 6,2', T.feather, { rim: 0.6 });
    });
  },
  leech: ({ s }) => {
    s.carve('1.6,2 14.4,2 13.4,6 ~8,4 2.6,6', T.blood, { as: 'round', rim: 1.8, lift: 0.6 });
    s.carve('3.4,4.6 6.4,4.4 5,11.4', T.bone, { as: 'ridge', top: 5 });
    s.carve('9.6,4.4 12.6,4.6 11,11.4', T.bone, { as: 'ridge', top: 5 });
    s.carve('5,10.6 ~7,13 6.2,14.4 ~5,15.8 3.8,14.4 ~3,13 5,10.6', T.blood, {
      as: 'round',
      rim: 1.2,
      lift: 1.2,
    });
    s.dots('11,12 11,13.5', T.blood[4]);
  },
  haste: ({ s }) => {
    s.carve(ring(8, 8.4, 7, 6.8), T.brass, { rim: 1.2, top: 5 });
    s.carve(ring(8, 8.4, 5.2, 5), T.linen, { rim: 0.6, lift: 0.2 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      s.dots([8 + Math.cos(a) * 4.2, 8.4 + Math.sin(a) * 4], T.brass[1]);
    }
    s.carve('7.4,8.8 8,4 8.6,8.8', T.iron, { as: 'ridge' });
    s.carve('7.8,7.8 11.4,9.6 7.8,9.2', T.iron, { as: 'ridge' });
    s.carve('6.8,0 9.2,0 9,2.2 7,2.2', T.brass, { rim: 0.6 });
  },
  wings: ({ s }) => wing(s, 2.6, 7, 1, 1.24, T.feather),
  guard: ({ s }) => {
    s.carve('2.4,1.4 13.6,1.4 13.4,8 ~12,12.6 8,15.4 ~4,12.6 2.6,8', T.iron, {
      rim: 1.2,
      lift: 0.8,
      top: 5,
    });
    s.carve('7.2,2 8.8,2 8.6,14 7.4,14', T.brass, { rim: 0.6 });
    s.carve('3,5.4 13,5.4 13,7 3,7', T.brass, { rim: 0.6 });
    s.dots('4,3 12,3 4.5,9.5 11.5,9.5', T.brass[5]);
    s.score('10,8 11.6,10.6', T.iron[1]);
  },
  brand: ({ s }) => {
    s.at(4, 13, -52, () => {
      s.carve('-4,-.8 1,-.8 1,.8 -4,.8', T.wood, { rim: 0.6 });
      s.carve('1,-.6 10,-.6 10,.6 1,.6', T.iron, { rim: 0.5, lift: 1 });
    });
    flame(s, 11, 7, 7, 2.6, 0.8);
    s.carve('7.4,4.4 14,6.6 13.4,8.6 6.8,6.4', T.molten, { rim: 0.7, lift: 1, top: 5 });
    s.carve('9,2 10.8,2.6 9.4,9.4 7.6,8.8', T.molten, { rim: 0.7, lift: 1, top: 5 });
  },
  force: ({ s }) => {
    for (let i = 0; i < 9; i++)
      spike(s, 9.4, 7, (i / 9) * Math.PI * 2 + 0.2, 2, i % 2 ? 6 : 8.4, 1.6, FIRE[i % 2 ? 3 : 4]);
    lump(s, 9.4, 7, 3.6, FIRE[5], 4);
    s.at(3, 13, -46, () => {
      s.carve('-3,-.8 5,-.8 5,.8 -3,.8', T.wood, { rim: 0.6 });
      s.carve('4,-3 8.6,-3.4 9.2,0 8.6,3.4 4,3', T.iron, { rim: 1, lift: 1, top: 5 });
    });
  },
  dashing: ({ s }) => {
    for (const [x, l] of [
      [0.6, -2],
      [5, -0.8],
      [9.4, 0.6],
    ])
      s.carve([x, 2.4, x + 2.6, 1.6, x + 6, 8, x + 2.6, 14.4, x, 13.6, x + 2.6, 8], T.azure, {
        as: 'ridge',
        lift: l,
        top: 5,
      });
  },
  fortune: ({ s }) => {
    coin(s, 4.8, 11.4, 3.8);
    coin(s, 11.4, 11, 3.8);
    coin(s, 8, 5.4, 4);
  },

  /* ---- Relics ---- */
  ember: ({ s }) => {
    flame(s, 8.6, 6, 6.6, 2.2, 0.6);
    heart(s, 8, 9, 1, T.char);
    s.score('6.4,5.6 5.4,8.4 8.4,9.4 7.6,13.4', FIRE[4]);
    s.score('8.4,9.4 11,8', FIRE[3]);
    s.score('6,8 8,9.4', FIRE[5]);
  },
  horn: ({ s }) => {
    s.carve('.8,12 ~4,7.4 7,4.6 ~10.4,1.6 15.4,1.6 ~11.6,4 10.4,7 ~8.6,12 4,15.4', T.horn, {
      as: 'round',
      rim: 2.4,
      top: 5,
    });
    s.carve('.4,11.4 3,9.4 6.8,13.8 4.4,15.8', T.brass, { rim: 0.8, top: 5 });
    s.carve('6,5.4 7.6,3.8 11,7 9.8,9', T.brass, { rim: 0.6 });
    s.line('2,14.4 ~10,16 14,9 13.4,3.4', T.blood[3]);
  },
  fang: ({ s }) => {
    s.line('2,.6 ~4,4 8,3.6 ~12,4 14,.6', T.leather[4]);
    s.carve('5,4 11.4,4 ~11.6,10 6.4,15.6 ~7.6,10 5,4', T.bone, {
      as: 'round',
      rim: 2.2,
      top: 5,
    });
    s.carve('4.6,2.8 11.8,2.8 11.4,5.6 5,5.6', T.brass, { rim: 0.8, top: 5 });
    s.carve('7,12.6 8.6,12 6.4,15.8', T.blood, { lift: 1 });
  },
  hourglass: ({ s }) => {
    s.carve('3.6,2 12.4,2 ~12,6 8.8,8 ~12,10 12.4,14 3.6,14 ~4,10 7.2,8 ~4,6 3.6,2', GLASS, {
      as: 'round',
      rim: 1.6,
      lift: -0.4,
    });
    s.fill('5,4.6 11,4.6 8.4,7.4 7.6,7.4', T.straw[4]);
    s.fill('4.8,13.6 11.2,13.6 8,10.4', T.straw[4]);
    s.line('8,7 8,11', T.straw[5]);
    s.carve('2.4,.4 13.6,.4 13.6,2.4 2.4,2.4', T.brass, { rim: 0.7, top: 5 });
    s.carve('2.4,13.6 13.6,13.6 13.6,15.6 2.4,15.6', T.brass, { rim: 0.7, top: 5 });
    for (const x of [3, 12.4]) s.carve([x, 2.4, x + 0.8, 2.4, x + 0.8, 13.6, x, 13.6], T.wood);
  },
  bell: ({ s }) => {
    s.carve(ring(8, 14, 1.5, 1.5), T.iron, { as: 'round', rim: 1, lift: 1 });
    s.carve('6,3 10,3 ~12,7 12.6,11 14.4,13 1.6,13 3.4,11 ~4,7 6,3', T.verdigris, {
      as: 'round',
      rim: 2.6,
      top: 5,
    });
    s.carve('2,11.4 14,11.4 14.4,13.2 1.6,13.2', T.brass, { rim: 0.7 });
    s.carve('6.6,.4 9.4,.4 9.6,3.2 6.4,3.2', T.brass, { rim: 0.7 });
    s.fill('10.4,3 7.4,7.6 9,7.8 7.2,12 11.4,6.8 9.6,6.6', 0xc4e8f4);
    s.fill('10,4 8.4,7 9.8,7.2 8.4,10 10.6,7.2 9.2,7', 0xffffff);
  },
  boots: ({ s }) => {
    flame(s, 3, 15, 7, 1.8, -1.4);
    flame(s, 13.4, 14, 6, 1.8, 1.4);
    greave(s, T.iron, T.rust);
    flame(s, 7, 15.6, 4, 1.4);
    flame(s, 11, 15.6, 3.4, 1.2);
  },
  mirror: ({ s }) => {
    s.carve('7,.4 12.8,4.4 11.6,9 13,12 8,15.8 3.4,12.4 4.4,8.6 2.6,5', T.brass, {
      rim: 1,
      top: 5,
    });
    s.carve('7.2,2 11.2,5 10.2,9 11.2,11.6 8,14 5,11.6 5.8,8.6 4.4,5.4', GLASS, {
      as: 'ridge',
      top: 5,
    });
    s.line('8.6,3.4 6.8,8 9,10.6 7.6,13.4', T.star[0]);
    s.line('6.8,8 4.8,6.4', T.star[0]);
  },
  echo: ({ s }) => {
    for (const [x, l] of [
      [2.4, -2.4],
      [5.4, -1.2],
    ])
      s.at(x, 13.6, -66, () =>
        s.carve('0,-1.1 10,-1 12.4,0 10,1 0,1.1', SOUL, { as: 'ridge', lift: l }),
      );
    sword(s, 8.6, 13, -66, 13, T.silver);
  },
  thorns: ({ s }) => {
    for (const [x, y, d] of [
      [2, 9, 200],
      [4, 5.6, 245],
      [8, 4.4, 275],
      [12, 5.6, 300],
      [14, 9, 340],
      [4, 13, 130],
      [8, 14, 85],
      [12, 13, 45],
    ])
      s.at(x, y, d, () => s.carve('-1,-.9 3.2,0 -1,.9', T.wood, { as: 'ridge', lift: 0.8 }));
    s.carve(ring(8, 9.2, 6.8, 5), T.wood, { as: 'round', rim: 1.4 });
    s.gouge(ring(8, 9.2, 4.6, 2.9));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      s.score(
        [
          8 + Math.cos(a) * 7,
          9.2 + Math.sin(a) * 5,
          8 + Math.cos(a + 0.4) * 4.6,
          9.2 + Math.sin(a + 0.4) * 3,
        ],
        T.wood[1],
      );
    }
    s.dots('5,14.5 5,15.5 11.5,14.5', T.blood[4]);
  },
  feather: ({ s }) =>
    s.at(8, 8, -56, () => {
      s.carve('-5,.4 ~-2,-4.4 4,-3.6 ~8,-3 9.4,0 ~6,2 3,3 ~-2,3.8 -5,.4', T.feather, {
        rim: 1.6,
        top: 5,
      });
      s.gouge('-.6,-4.4 .8,-1.6 1.6,-4.4');
      s.gouge('3,3.8 3.4,1.4 5,3.4');
      s.line('-9.4,.8 8,0', T.gilt[4]);
      for (let x = -3; x < 7; x += 2) {
        s.score([x, 0, x + 1.6, -3.4], T.feather[2]);
        s.score([x, 0.6, x + 1.6, 3], T.feather[1]);
      }
    }),
  titan: ({ s }) =>
    s.at(8, 8, -45, () => {
      s.carve(
        '-5,-1.4 5,-1.3 6,-3.6 ~8.4,-4 8.6,-1.4 ~9.6,0 8.6,1.4 ~8.4,4 6,3.4 5,1.3 -5,1.4 -6,3.6 ~-8.4,4 -8.6,1.4 ~-9.6,0 -8.6,-1.4 ~-8.4,-4 -6,-3.4',
        T.bone,
        { as: 'round', rim: 1.8, top: 5 },
      );
      s.carve('-1.4,-2 1.6,-1.9 1.8,1.9 -1.2,2', T.brass, { rim: 0.6, top: 5 });
      s.score('3,-1 4.4,.6', T.bone[1]);
    }),
  glass: ({ s }) =>
    s.at(3.4, 12.8, -48, () => {
      s.carve('2,-2 8,-2.2 14,0 9,1.8 2,1.6', GLASS, { as: 'ridge', top: 5, lift: 0.5 });
      s.line('4,-.6 11,-.2', 0xffffff);
      s.gouge('9.4,2.4 10,.8 11,2');
      s.carve('-3,-.9 1.6,-.9 1.6,.9 -3,.9', T.wine, { rim: 0.6, lift: 0.8 });
      s.carve('1,-3 2.4,-2.8 2.4,2.8 1,3', T.silver, { rim: 0.6, top: 5 });
    }),

  /* ---- Signs ---- */
  elite: ({ s }) => {
    s.carve('4.6,6 2,5.6 .6,1 3.6,3.4 6.4,3.6', T.horn, { as: 'ridge', top: 5 });
    s.carve('11.4,6 14,5.6 15.4,1 12.4,3.4 9.6,3.6', T.horn, { as: 'ridge', top: 5 });
    skull(s, 8, 8.8, 1.06, T.rust, FIRE[4]);
  },
  boss: ({ s }) => {
    skull(s, 8, 9.6, 1.06, T.bone, FIRE[4]);
    s.carve('2.6,6.6 1.8,1.6 5,4 8,.2 11,4 14.2,1.6 13.4,6.6 ~8,5 2.6,6.6', T.gilt, {
      rim: 0.8,
      top: 5,
    });
    s.dots('8,3.5 8,4 4.5,5 11.5,5', T.blood[4]);
  },
  rest: ({ s }) => {
    s.at(8, 13, 14, () => s.carve('-6.6,-1 6.6,-1.2 6.6,1 -6.6,1', T.wood, { rim: 0.8 }));
    flame(s, 8, 12.6, 12, 3.6, 0.6);
    flame(s, 5, 12.6, 6.6, 1.8, -0.8);
    s.at(8, 13, -14, () =>
      s.carve('-6.6,-1 6.6,-1.2 6.6,1.2 -6.6,1', T.wood, { rim: 0.8, lift: 0.4 }),
    );
  },
  shop: ({ s }) => {
    s.carve('5,4 11,4 ~15.4,8 14,13 ~12,15.6 8,15.4 ~4,15.6 2,13 ~.6,8 5,4', T.leather, {
      as: 'round',
      rim: 3,
      lift: 0.4,
    });
    s.carve('4,1 6.4,2 8,.8 9.8,2 12,1 10.8,4.4 5.2,4.4', T.leather, { rim: 0.8, lift: 0.8 });
    s.carve('4.6,3.8 11.4,3.8 11.2,5.2 4.8,5.2', T.brass, { rim: 0.6, top: 5 });
    coin(s, 8, 10.4, 3);
  },
  skill: ({ s }) => {
    s.carve('.8,4 7.4,3 8,4 8.6,3 15.2,4 15.2,14.4 8.6,13.6 8,14.6 7.4,13.6 .8,14.4', T.leather, {
      rim: 0.8,
    });
    s.carve('1.6,3 7.6,2.4 7.6,12.6 1.6,13.2', T.linen, { rim: 0.8, fall: [1, 0, 0.12] });
    s.carve('14.4,3 8.4,2.4 8.4,12.6 14.4,13.2', T.linen, { rim: 0.8 });
    for (const y of [5, 7, 9, 11]) {
      s.score([2.8, y + 0.2, 6.4, y - 0.1], T.linen[2]);
      s.score([9.6, y - 0.1, y === 7 ? 11.6 : 13.2, y + 0.2], T.linen[2]);
    }
    flame(s, 8, 9.4, 9, 2.2, 0.4, SOUL);
  },
  passive: ({ s }) => {
    flame(s, 8, 5.4, 5.4, 2, 0.3, HOLY);
    s.carve(
      '2.4,4 13.6,4 ~13,9.4 9,10.4 9,13 12,14.4 12,15.6 4,15.6 4,14.4 7,13 7,10.4 ~3,9.4 2.4,4',
      T.gilt,
      {
        as: 'round',
        rim: 1.8,
        top: 5,
      },
    );
    s.score('3.2,6.4 8,7.4 12.8,6.4', T.gilt[1]);
    s.dots('8,8.5 5.5,8 10.5,8', T.blood[4]);
  },
  weapon: ({ s }) => {
    sword(s, 13, 12.6, -135, 16, T.iron);
    sword(s, 3, 12.6, -45, 16, T.silver);
  },
  heal: ({ s }) => {
    s.carve(
      '6,4 10,4 10,6 ~14.6,8.6 13.6,12.6 ~12,15.8 8,15.6 ~4,15.8 2.4,12.6 ~1.4,8.6 6,6',
      GLASS,
      {
        as: 'round',
        rim: 2,
        lift: -0.4,
        top: 5,
      },
    );
    s.carve('3,10 ~8,11.4 13,10 ~14,12 12,13.8 ~8,15.4 4,13.8 ~2,12 3,10', T.blood, {
      as: 'round',
      rim: 1.8,
      lift: 1.2,
    });
    s.carve('5.6,3.6 10.4,3.6 10.4,5.2 5.6,5.2', T.brass, { rim: 0.6, top: 5 });
    s.carve('6.4,.6 9.6,.6 9.4,3.8 6.6,3.8', T.wood, { rim: 0.6 });
    s.fill('4.4,9 5.4,7.6 5.8,8 5,9.6', 0xffffff);
  },
  coins: ({ s }) => {
    s.fill(
      '2.4,11 ~1,6 5.4,3.4 ~8,2 8.6,0 ~11,3 11.4,5 ~15,8 13.4,11.6 ~12,15.6 8,15.6 ~4,15.6 2.4,11',
      SOUL[2],
    );
    s.fill(
      '3.6,11 ~2.6,7.4 6.4,5 ~8.4,3.6 9,2.6 ~10,5 10.6,6 ~13.6,8.4 12.4,11.4 ~11,14.6 8,14.6 ~4.8,14.6 3.6,11',
      SOUL[3],
    );
    s.fill('5,11 ~4.6,8 8,6 ~11.6,8 11,11.4 ~10,13.6 8,13.6 ~5.8,13.6 5,11', SOUL[4]);
    s.fill('5.2,8.6 7.4,10 7,11.6 5.4,10.8', SOUL[0]);
    s.fill('10.8,8.6 8.6,10 9,11.6 10.6,10.8', SOUL[0]);
    s.fill('7.6,12.2 8.6,12.2 8.8,14 7.4,14', SOUL[1]);
  },
  halocoin: ({ s }) => {
    s.carve(ring(8, 9, 6.6, 5.4), T.gilt, { as: 'round', rim: 1.8, top: 5, lift: 0.3 });
    s.gouge(ring(8, 9, 3.6, 2.7));
    s.dots('4,5.5 4.5,5 3.5,6', 0xffffff);
    s.dots('13,3 13.5,3 12.5,3 13,2.5 13,3.5', HOLY[5]);
  },
  refill: ({ s }) => {
    // Fresh goods on an old scale: one pan falls, the other rises.
    s.carve('7.2,2 8.8,2 9,14 7,14', T.brass, { rim: 0.6 });
    s.carve('4,14 12,14 13,15.6 3,15.6', T.brass, { rim: 0.6, top: 5 });
    s.carve('1.4,5.4 14.4,2 14.8,3.4 1.8,6.8', T.brass, { rim: 0.6, top: 5 });
    s.carve('6.8,.6 9.2,.6 9.4,3 6.6,3', T.gilt, { as: 'ridge', top: 5 });
    s.line('2,6 .5,11 4.5,11 2,6', T.brass[4]);
    s.line('14,3 12,7.5 15.5,7.5 14,3', T.brass[4]);
    s.carve('-.2,10.6 5.4,10.6 ~4.6,13.4 2.6,13.4 ~.4,13.4 -.2,10.6', T.brass, {
      as: 'round',
      rim: 1.4,
      top: 5,
    });
    s.carve('11,7 16.2,7 ~15.6,9.6 13.6,9.6 ~11.6,9.6 11,7', T.brass, {
      as: 'round',
      rim: 1.4,
      top: 5,
    });
    lump(s, 2.6, 9.8, 1.7, SOUL[3], 2);
    lump(s, 2.8, 9.4, 0.9, SOUL[5], 2);
  },
  bag: ({ s }) => {
    // A pilgrim's satchel, a blanket rolled on top.
    s.line('2.6,7 ~4,-1 13.6,.4', T.leather[4]);
    s.line('2.6,7.5 ~4.5,0 13.6,.9', T.leather[2]);
    s.carve('2.4,6.4 13.4,5.6 ~15.4,10 14,14.6 ~8,16 2,14.8 ~.8,10 2.4,6.4', T.leather, {
      as: 'round',
      rim: 2.4,
      lift: 0.3,
    });
    s.carve('1.8,6 14,5.2 ~14.6,8.6 11.6,10.6 ~7,12.6 4.4,10.8 ~1.6,9 1.8,6', T.leather, {
      rim: 0.9,
      lift: 0.9,
    });
    s.carve(
      '.8,4.8 ~.6,2.6 2.6,2.6 13.4,2 ~15.4,2 15.2,4.2 ~15.2,6 13.4,6 2.6,6.8 ~.8,7 .8,4.8',
      T.wine,
      {
        as: 'round',
        rim: 1.6,
        lift: 1,
      },
    );
    for (const x of [3.6, 11])
      s.carve([x, 2.2, x + 1.2, 2.1, x + 1.4, 6.6, x + 0.2, 6.7], T.leather, { rim: 0.5 });
    s.carve('7.2,8.8 9,8.7 9.2,12.4 7.4,12.6', T.brass, { rim: 0.6, top: 5 });
  },
  trophy: ({ s }) => {
    s.carve('4.6,7 1.8,6.4 .4,.8 3.6,3.8 6.4,4', T.gilt, { as: 'ridge', top: 5 });
    s.carve('11.4,7 14.2,6.4 15.6,.8 12.4,3.8 9.6,4', T.gilt, { as: 'ridge', top: 5 });
    skull(s, 8, 9.2, 1.04, T.gilt);
  },
} as Record<Exclude<IconId, ForgedRelicId>, Draw> as Record<IconId, Draw>;

/** A forged relic shows both of its halves, joined along a molten seam. */
function forged(a: IconId, b: IconId): Draw {
  return ({ s }) => {
    const [one, two] = [a, b].map((id) => {
      const q = new Etch(SIZE, SIZE, s.k);
      q.s.at(1, 1, 0, () => DRAW[id](q));
      return q.s;
    });
    const n = s.w;
    // The seam runs like a real weld, never straight.
    const bend = (y: number): number => n - y + [0, 1, 2, 1, 0, -1, -2, -1][(y >> 1) % 8];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const v = (x < bend(y) ? one : two).d[y * n + x];
        if (v) s.put(x, y, v);
      }
    for (let y = 2; y < n - 2; y++) {
      const x = bend(y);
      if (!s.has(x, y) || !s.has(x - 1, y) || !s.has(x + 1, y)) continue;
      seam(s, x - 1, y, FIRE[3]);
      seam(s, x + 1, y, FIRE[4]);
      seam(s, x, y, y % 5 ? FIRE[5] : 0xffffff);
      // Beads of metal that ran.
      if (y % 7 === 0)
        for (const d of [1, 2]) if (s.has(x + 1, y + d)) seam(s, x + 1, y + d, FIRE[2]);
    }
  };
}
const seam = (s: Slab, x: number, y: number, c: number): void =>
  s.put(x, y, ((255 << 24) | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0);
for (const { id, of } of FORGED_RELICS) if (of) DRAW[id] = forged(...of);

/** Units to a side, with room for the dark line around the picture. */
export const SIZE = 18;
const cache = new Map<string, HTMLCanvasElement>();

/**
 * A picture of `SIZE` units, carved `zoom` times as large. Draw it with a size of `SIZE * zoom`: its
 * pixels are then as big as all others.
 */
export function icon(id: IconId, zoom = 1): HTMLCanvasElement {
  const key = `${id}${zoom}`;
  let el = cache.get(key);
  if (!el) {
    const p = new Etch(SIZE, SIZE, DENSITY * zoom);
    if (FORGED_RELICS.some((f) => f.id === id)) DRAW[id](p);
    else p.s.at(1, 1, 0, () => DRAW[id](p));
    p.s.ink(INK);
    cache.set(key, (el = p.s.canvas()));
  }
  return el;
}

/** Units to a side of a weapon's picture. */
export const ARM_SIZE = 28;
/** Middle of each weapon along its own length, and how much of its size is kept. */
const FIT: Record<WeaponClass, readonly [middle: number, scale: number, turn: number]> = {
  hellfang: [9.6, 0.92, -45],
  scythe: [7, 0.66, -58],
  maul: [9, 0.84, -45],
  claws: [5, 1.36, -45],
  blade: [9.8, 0.92, -45],
  lance: [11, 0.6, -45],
  censer: [11, 0.86, -45],
  bow: [0, 0.98, -28],
};

/** A weapon laid across a square of `ARM_SIZE` units, carved `zoom` times as large. */
export function weaponArt(
  cls: WeaponClass,
  _side: Faction,
  rarity: number,
  zoom = 1,
): HTMLCanvasElement {
  const key = `w${cls}${rarity}|${zoom}`;
  let el = cache.get(key);
  if (!el) {
    const s = new Slab(ARM_SIZE, ARM_SIZE, ARM_SIZE / 2, ARM_SIZE / 2, DENSITY * zoom);
    const [mid, k, turn] = FIT[cls];
    s.at(0, 0, turn, () => s.at(-mid * k, 0, 0, () => drawArm(s, cls, rarity), k));
    if (cls === 'bow') s.at(0, 0, turn, () => s.line([-3.4, -14, -3.4, 14], T.linen[4]));
    s.ink(INK);
    cache.set(key, (el = s.canvas()));
  }
  return el;
}
