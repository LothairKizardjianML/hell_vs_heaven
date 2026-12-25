import { Slab, type Cut, type Tones } from './carve';
import { dice, weather } from './paint';
import { grade, mix, shade, type Sprite } from './pixels';
import { T } from './tones';
import type { Faction } from '../content/factions';

/** What a room of the hunt offers: doors out, a chest, a stall, and what is left of the dead. */

const made = new Map<string, Sprite>();
function once(key: string, make: () => Slab): Sprite {
  let s = made.get(key);
  if (!s) made.set(key, (s = make().sprite()));
  return s;
}
const box = (s: Slab, x0: number, y0: number, x1: number, y1: number, t: Tones, cut?: Cut): void =>
  s.carve([x0, y0, x1, y0, x1, y1, x0, y1], t, cut);

const INK = { hell: 0x0b080b, heaven: 0x1c1920 };

/** Colours of what lies behind a door, from its edge to its heart. */
const BEYOND = {
  hell: [0x16080c, 0x3a0f12, 0x6c1c16, 0xa83a1a, 0xe07a30],
  heaven: [0x3c2f22, 0x7c6034, 0xb8903e, 0xe4c468, 0xfbeeb8],
};

const DOOR_FRAMES = 12;
/** A door that already stands open. What lies behind drifts upward in slow sheets. It stands on (0, 0). */
export function portal(side: Faction, t: number): Sprite {
  const i = ((Math.floor(t * 0.7) % DOOR_FRAMES) + DOOR_FRAMES) % DOOR_FRAMES;
  return once(`d${side}${i}`, () => {
    const s = new Slab(76, 86, 38, 82);
    const hell = side === 'hell';
    const c = BEYOND[side];
    const hole = hell
      ? '-15,0 -15,-40 ~-14,-52 0,-60 ~14,-52 15,-40 15,0'
      : '-15,0 -15,-38 ~-15,-56 0,-57 ~15,-56 15,-38 15,0';
    s.fill(hole, c[0]);
    // Sheets of light, each narrower and brighter, that rise and fold.
    const p = (i / DOOR_FRAMES) * Math.PI * 2;
    for (let k = 1; k < 5; k++) {
      const pts: number[] = [];
      const back: number[] = [];
      for (let q = 0; q <= 14; q++) {
        const y = -q * 4.1;
        const w =
          (15.5 - k * 3) * (1 - (q / 15) ** 3) * (0.86 + 0.14 * Math.sin(q * 1.1 + p + k * 2));
        const x = Math.sin(q * 0.55 - p + k * 1.4) * (1.2 + k * 0.7);
        pts.push(x - w, y);
        back.unshift(x + w, y);
      }
      s.fill([...pts, ...back], c[k], k === 4 ? 0.8 : 1);
    }
    for (let q = 0; q < 9; q++) {
      const y = -((dice(q, 530) * 56 + (i / DOOR_FRAMES) * 56) % 56);
      const x = (dice(q, 531) - 0.5) * 24;
      s.dots([x, y, x, y - 0.5], c[4]);
    }
    // A sill of light on the threshold.
    s.fill([-15, 0, 15, 0, 12, -2, -12, -2], c[4], 0.7);
    if (hell) hellFrame(s);
    else heavenFrame(s);
    s.ink(INK[side]);
    return s;
  });
}

/** Ribs of iron driven into black stone, under the skull of whatever guarded the door last. */
function hellFrame(s: Slab): void {
  const t = T.basalt;
  for (const f of [-1, 1])
    s.at(
      0,
      0,
      0,
      () => {
        s.carve('15,0 14.5,-20 15,-40 ~14,-51 3,-59 5,-66 ~20,-60 23,-44 22,-20 24,0', t, {
          rim: 2.6,
        });
        for (const y of [-9, -21, -32, -43]) s.score([14.6, y, 23, y - 1.5], t[0]);
        s.carve('13,1 13,-5 27,-6 28,1', t, { rim: 1.8, lift: 0.3 });
        // Iron ribs clasp it from outside.
        for (const [y, l] of [
          [-14, 13],
          [-29, 15],
          [-44, 12],
        ]) {
          s.carve([24, y, 27, y - 3, 26, y - l, 21, y - l - 5, 23, y - l + 1, 23, y - 3], T.iron, {
            as: 'ridge',
            lift: 0.6,
          });
          s.dots([24, y - 2, 24.5, y - 2], T.iron[5]);
        }
        s.carve('14,-61 ~26,-64 28,-74 ~34,-62 24,-54 ~19,-54 14,-61', T.horn, { as: 'ridge' });
      },
      f,
      1,
    );
  s.carve('-9,-62 ~-11,-76 0,-78 ~11,-76 9,-62 5,-58 4,-52 -4,-52 -5,-58', T.bone, {
    as: 'round',
    rim: 5,
  });
  for (const f of [-1, 1]) {
    s.fill([f * 1.5, -65, f * 6, -68, f * 7, -64, f * 3, -61.5], T.bone[0]);
    s.dots([f * 4, -64.5, f * 4 + 0.5, -64.5], 0xe07a30);
  }
  s.fill('0,-61 -1.4,-58 1.4,-58', T.bone[0]);
  for (const x of [-2.5, 0, 2.5]) s.score([x, -56, x, -52], T.bone[1]);
  s.score('3,-77 1,-73 4,-70', T.bone[1]);
}

/** Pale marble with a sunburst that has lost some of its rays. */
function heavenFrame(s: Slab): void {
  const t = T.marble;
  for (const [a, l] of [
    [-64, 12],
    [-42, 16],
    [-21, 13],
    [0, 20],
    [21, 13],
    [42, 6],
    [64, 12],
  ])
    s.at(0, -60, a, () => s.carve([-1.6, 0, 0, -l, 1.6, 0], T.gilt, { as: 'ridge' }));
  for (const f of [-1, 1])
    s.at(
      0,
      0,
      0,
      () => {
        s.carve('15,0 15,-38 22,-38 23,0', t, { as: 'round', rim: 3 });
        for (const x of [17.4, 20]) s.score([x, -4, x - 0.2, -35], t[1]);
        s.carve('13,1 13,-4 26,-4 27,1', t, { rim: 1.6 });
        s.carve('13,-36 12.5,-41 26,-41 24,-36', t, { rim: 1.4, lift: 0.3 });
        s.carve('13,-41 25,-41 25,-43 13,-43', T.gilt, { rim: 0.8 });
        // Seven stones to the crown.
        for (let i = 0; i < 4; i++) {
          const at = (q: number, r: number): number[] => [
            Math.cos(q) * (15 + r),
            -42 - Math.sin(q) ** 0.9 * (15 + r),
          ];
          const [a, b] = [i * 0.42 + 0.02, i * 0.42 + (i === 3 ? 0.31 : 0.4)];
          s.carve([...at(a, 0), ...at(a, 8), ...at(b, 8), ...at(b, 0)], t, {
            rim: 1.6,
            lift: dice(i, 532 + f) - 0.6,
          });
        }
      },
      f,
      1,
    );
  s.carve('-5,-66 5,-66 3.6,-55 -3.6,-55', T.gilt, { rim: 1.6 });
  s.fill('0,-63.5 1.8,-60.5 0,-57.5 -1.8,-60.5', T.gilt[0]);
  // Ivy on the side where rain comes in.
  for (let i = 0; i < 20; i++) {
    const [x, y] = [-19 + (dice(i, 533) - 0.6) * 9, -2 - dice(i, 534) ** 1.5 * 34];
    s.fill([x - 1.6, y, x, y - 1.6, x + 1.6, y, x, y + 1.4], T.moss[2 + (i % 3)]);
  }
  weather(s, -27, -66, 27, 0, 535, { much: 0.5, dark: t[1], light: t[5] });
}

/** A coffer nobody came back for. It stands on (0, 0). */
export function chestArt(side: Faction, open: boolean): Sprite {
  return once(`c${side}${open}`, () => {
    const s = new Slab(52, 50, 26, 46);
    const hell = side === 'hell';
    const [body, trim] = hell ? [T.wood, T.iron] : [T.marble, T.gilt];
    if (open) {
      // The lid leans back, and light stands up from inside.
      s.carve('-17,-19 -19,-33 ~0,-40 19,-33 17,-19', body, { rim: 2.4, lift: -1.4 });
      s.carve('-14,-20 -15.5,-31 ~0,-36.5 15.5,-31 14,-20', body, { rim: 1.6, lift: -2.4 });
      for (const x of [-11, 9]) box(s, x, -35, x + 2.4, -19, trim, { rim: 0.8, lift: -0.8 });
      const c = hell ? [0xa83a1a, 0xf0a048, 0xfff0c0] : [0xc4943a, 0xf6dc8c, 0xffffff];
      s.fill('-16,-18 ~0,-25 16,-18', c[0]);
      s.fill('-13,-18 ~0,-23 13,-18', c[1]);
      s.fill('-8,-18 ~0,-21 8,-18', c[2]);
    }
    s.carve('-18,-18 18,-18 16.5,0 -16.5,0', body, { rim: 2 });
    if (hell) for (const y of [-12.5, -6.5]) s.score([-17, y, 17, y], body[0]);
    else {
      // Mourners in relief.
      for (const x of [-9.5, 0, 9.5]) {
        s.fill([x - 3.4, -3, x - 3.4, -11, x, -14.5, x + 3.4, -11, x + 3.4, -3], body[1]);
        s.carve([x - 2, -3, x - 1.6, -9, x, -11.5, x + 1.8, -9, x + 2.2, -3], body, {
          as: 'round',
          rim: 1.6,
        });
      }
    }
    if (!open) {
      s.carve('-19,-17 ~-19,-31 0,-32 ~19,-31 19,-17', body, { as: 'round', rim: 8 });
      if (hell) for (const y of [-21.5, -26]) s.score([-17.5, y, 17.5, y], body[1]);
      else s.score('-17,-20 ~-16,-28 0,-29 ~16,-28 17,-20', body[1]);
      for (const x of [-12, 9.6])
        s.carve([x, -17, x + (x < 0 ? 0.6 : -0.6), -30, x + 2.8, -30.6, x + 2.8, -17], trim, {
          rim: 0.9,
        });
    }
    s.carve('-19.5,-16 19.5,-16 19.5,-19 -19.5,-19', trim, { rim: 1 });
    s.carve('-18,1 18,1 18,-2 -18,-2', trim, { rim: 1 });
    for (const x of [-17.6, 14.6])
      s.carve([x, 0, x - 0.4, -17, x + 3, -17, x + 3, 0], trim, { rim: 0.9 });
    for (const x of [-16, 16]) for (const y of [-14, -9, -4]) s.dots([x, y, x + 0.5, y], trim[5]);
    if (!open) {
      // The lock: a mouth that wants a key, or a seal with one eye.
      s.carve(
        hell
          ? '-4.6,-22 4.6,-22 5.4,-14 0,-9 -5.4,-14'
          : '-4.4,-21 0,-24 4.4,-21 5.4,-16 0,-10.5 -5.4,-16',
        hell ? T.brass : T.gilt,
        { as: 'round', rim: 3 },
      );
      s.fill('-1.2,-18 1.2,-18 1.8,-16 0.7,-15 1.2,-12.5 -1.2,-12.5 -0.7,-15 -1.8,-16', T.brass[0]);
    }
    weather(s, -19, -32, 19, 0, hell ? 536 : 537, {
      much: 0.7,
      dark: body[0],
      light: body[5],
      runs: 0.3,
    });
    s.ink(INK[side]);
    return s;
  });
}

/** A place to sell from: a tomb with a cloth over it in Hell, an altar step in Heaven. */
export function stallArt(side: Faction, color: number): Sprite {
  return once(`s${side}${color}`, () => {
    const s = new Slab(44, 30, 22, 26);
    const hell = side === 'hell';
    const t = hell ? T.basalt : T.marble;
    s.carve('-14,0 -13,-13 13,-13 14,0', t, { rim: 2, lift: -0.2 });
    s.carve('-17,1 -17,-3 17,-3 17,1', t, { rim: 1.4 });
    s.carve('-17,-12 -17,-17 17,-17 17,-12', t, { rim: 1.6, lift: 0.4 });
    // The cloth wears the colour of what lies on it.
    const shade = (k: number): number =>
      [16, 8, 0].reduce(
        (v, b) => v | (Math.min(255, Math.round(((color >> b) & 255) * k)) << b),
        0,
      );
    const cloth: Tones = [shade(0.14), shade(0.24), shade(0.38), shade(0.54), shade(0.74), color];
    s.carve(
      '-12,-17.6 12,-17.6 12,-13 13,-4 9,-6.5 6,-2.5 2.5,-6 -1,-2 -5,-6 -8.5,-3 -13,-6 -12,-13',
      cloth,
      { rim: 1.4, cast: true },
    );
    for (const [x, u] of [
      [-7, -8],
      [-1.5, -1],
      [4, 5.5],
      [9, 10],
    ])
      s.score([x, -15, u, -5], cloth[1]);
    s.score([-12, -17.5, 12, -17.5], cloth[5]);
    s.ink(INK[side]);
    return s;
  });
}

/** Whoever minds the shop: a hood, a pack twice their size, and a lantern. Faces left, stands on (0, 0). */
export function merchantArt(side: Faction, t: number): Sprite {
  const i = Math.floor(t * 2) % 4;
  const breath = [0, 0.5, 1, 0.5][i];
  return once(`m${side}${breath}`, () => {
    const s = new Slab(60, 66, 28, 62);
    const hell = side === 'hell';
    const coat = hell ? T.wool : T.linen;
    const pack = hell ? T.leather : T.wood;
    const y = breath;
    // The pack, with all that hangs from it.
    s.carve([4, -4, 6, -42 + y, 12, -50 + y, 24, -48 + y, 28, -36 + y, 27, -8, 20, -2], pack, {
      as: 'round',
      rim: 7,
    });
    for (const q of [-38, -26, -14]) s.score([6, q + y, 28, q + 2 + y], pack[0]);
    s.at(8, -49 + y, 4, () =>
      s.carve([-2, 0, -2, -5, 18, -5, 18, 0], T.wool, { as: 'round', rim: 2.4 }),
    );
    s.at(26, -46 + y, 16, () =>
      s.carve([-1, 4, -1, -12, 0, -15, 1, -12, 1, 4], T.silver, { as: 'ridge' }),
    );
    s.at(21, -48 + y, -8, () =>
      s.carve([-0.8, 4, -0.8, -10, 0.8, -10, 0.8, 4], T.wood, { rim: 0.6 }),
    );
    s.carve([22, -20 + y, 26, -20 + y, 27, -14 + y, 24, -11 + y, 21, -14 + y], T.brass, {
      as: 'round',
      rim: 2,
    });
    s.carve([9, -12 + y, 14, -13 + y, 15, -7 + y, 10, -6 + y], T.bone, { as: 'round', rim: 2 });
    // A coat down to the ground, and the hood.
    s.carve(
      [
        -12,
        0,
        -11,
        -18,
        -7,
        -34 + y,
        2,
        -39 + y,
        10,
        -34 + y,
        13,
        -16,
        14,
        0,
        8,
        -1,
        4,
        0.5,
        -2,
        -1,
        -7,
        0.5,
      ],
      coat,
      { as: 'round', rim: 6 },
    );
    for (const [a, b] of [
      ['-6,0 ~-8,-16 -3,-30 ~-4,-14 -2,0', '-1.5,0 ~-3.5,-14 -2.5,-28'],
      ['4,0 ~3,-14 5,-28 ~8,-14 8,0', '8.5,0 ~8.5,-14 5.5,-26'],
    ]) {
      s.fill(a, coat[1]);
      s.score(b, coat[4]);
    }
    s.carve(
      [
        -12,
        -30 + y,
        -13,
        -40 + y,
        -8,
        -49 + y,
        0,
        -51 + y,
        7,
        -45 + y,
        8,
        -34 + y,
        0,
        -29 + y,
        -7,
        -28 + y,
      ],
      coat,
      { as: 'round', rim: 4, lift: 0.3 },
    );
    s.fill(
      [-11.5, -32 + y, -12, -40 + y, -8, -45 + y, -3, -42 + y, -3, -34 + y, -7, -30 + y],
      coat[0],
    );
    // Only the eyes, or a mask of gold.
    if (hell) s.dots([-9.5, -38 + y, -9, -38 + y, -6, -38 + y, -5.5, -38 + y], 0xf0a048);
    else {
      s.carve(
        [-10.5, -33 + y, -11, -40 + y, -7, -42 + y, -4, -39 + y, -5, -33 + y, -8, -31 + y],
        T.gilt,
        { as: 'round', rim: 2 },
      );
      s.dots([-9.5, -38 + y, -9, -38 + y, -6.5, -38 + y], T.gilt[0]);
    }
    // An arm out of the sleeve, and the lantern.
    s.carve(
      [
        -4,
        -30 + y,
        -10,
        -26 + y,
        -17,
        -27 + y,
        -19,
        -24 + y,
        -15,
        -20 + y,
        -6,
        -19 + y,
        0,
        -23 + y,
      ],
      coat,
      { as: 'round', rim: 3, lift: 0.4 },
    );
    s.carve([-17, -27 + y, -21, -27 + y, -21, -24 + y, -18, -23.5 + y], hell ? T.char : T.pale, {
      rim: 1,
    });
    s.line([-20, -24 + y, -20, -20 + y], T.iron[4]);
    s.carve([-23, -19 + y, -20, -21 + y, -17, -19 + y], T.iron, { rim: 0.8, lift: 0.6 });
    s.fill([-22.5, -19 + y, -17.5, -19 + y, -18, -12 + y, -22, -12 + y], 0xf0a048);
    s.fill([-21.5, -17 + y, -18.5, -17 + y, -19, -12 + y, -21, -12 + y], 0xfff0c0);
    for (const x of [-22.5, -20, -17.5]) s.line([x, -19 + y, x, -12 + y], T.iron[1]);
    s.carve([-23, -12 + y, -17, -12 + y, -17.5, -10 + y, -22.5, -10 + y], T.iron, {
      rim: 0.8,
      lift: 0.6,
    });
    s.ink(INK[side]);
    return s;
  });
}

/** Where someone fell: their blade in the ground, their cloak over it. A small fire stands before it. */
export function graveArt(side: Faction): Sprite {
  return once(`g${side}`, () => {
    const s = new Slab(36, 40, 18, 36);
    const cloth = side === 'hell' ? T.blood : T.azure;
    s.at(0, 0, 8, () => {
      s.carve('-1.8,1 -1.8,-20 1.8,-20 1.8,1', side === 'hell' ? T.iron : T.silver, {
        as: 'ridge',
        lift: 0.4,
      });
      s.carve('-7,-20 -6,-23 6,-23 7,-20', side === 'hell' ? T.brass : T.gilt, { rim: 0.9 });
      s.carve('-1.2,-23 -1.2,-30 1.2,-30 1.2,-23', T.leather, { rim: 0.7 });
      s.carve('0,-34 2.4,-31.6 0,-29.4 -2.4,-31.6', side === 'hell' ? T.brass : T.gilt, {
        as: 'ridge',
      });
    });
    s.carve('-3,-24 5,-25 8,-19 7,-10 10,-3 6,-5 4,0 1,-5 -2,-2 -1,-12', cloth, {
      rim: 2,
      lift: -0.2,
    });
    s.score('3,-22 4,-12 3,-5', cloth[1]);
    s.carve('-12,1 -9,-3 -4,-4 2,-3 9,-4 13,1', side === 'hell' ? T.basalt : T.limestone, {
      rim: 1.6,
    });
    s.ink(INK[side]);
    return s;
  });
}

/**
 * The colours of an elite, torn by older wars, on a pole that stands on (0, 0) and flies backward.
 * `t` counts tenths of a second.
 */
export function standard(color: number, tall: number, t: number): Sprite {
  const i = ((Math.floor(t) % 8) + 8) % 8;
  return once(`standard${color}|${tall}|${i}`, () => {
    const s = new Slab(40, tall + 24, 30, tall + 16);
    const c = dyed(color);
    const wave = (x: number): number => Math.sin((i / 8) * Math.PI * 2 + x * 0.42) * x * 0.09;
    const top: number[] = [];
    const low: number[] = [];
    // It hangs from the pole, and its far edge is in ribbons.
    for (let x = 0; x <= 20; x += 2.5) {
      top.push(-x, -tall + 2 + wave(x) + x * 0.06);
      low.unshift(-x, -tall + 15 + wave(x + 2) - x * 0.2 + (x > 8 && (x / 2.5) % 2 ? -4 : 0));
    }
    s.carve([...top, ...low], c, { rim: 1, fall: [-1, 0.3, 0.05] });
    for (const x of [5, 10, 14])
      s.score([-x, -tall + 2.5 + wave(x), -x - 1, -tall + 13 + wave(x + 2)], c[2]);
    // An eye without a lid, in thread that has lost its gold.
    s.score(
      [-4, -tall + 8 + wave(5), -7, -tall + 5.5 + wave(7), -10, -tall + 8 + wave(10)],
      T.gilt[4],
    );
    s.score(
      [-4, -tall + 8 + wave(5), -7, -tall + 10 + wave(7), -10, -tall + 8 + wave(10)],
      T.gilt[3],
    );
    s.dots([-7, -tall + 7.5 + wave(7), -7, -tall + 8 + wave(7)], T.gilt[5]);
    s.carve([-0.8, 0, -0.6, -tall, 0.6, -tall, 0.8, 0], T.wood, { rim: 0.6 });
    s.carve([-1.2, -tall + 0.4, 0, -tall - 6, 1.2, -tall + 0.4], T.iron, {
      as: 'ridge',
      lift: 1,
      top: 5,
    });
    s.ink(0x0b080b);
    return s;
  });
}

/** Old cloth in any colour. */
const dyed = (c: number): Tones => {
  const base = mix(grade(c), 0x4a3a34, 0.3);
  return [
    shade(base, 0.16),
    shade(base, 0.34),
    shade(base, 0.56),
    shade(base, 0.82),
    mix(base, 0xf0e0c0, 0.22),
    mix(base, 0xfff4d8, 0.55),
  ];
};
