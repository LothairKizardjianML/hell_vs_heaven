import { Slab, type Cut, type Tones } from './carve';
import { dice, nibble, weather } from './paint';
import type { Sprite } from './pixels';
import { T } from './tones';
import { TILE } from '../sim/tilemap';

/** The large things that make a stage special: a balance, and a bell in its arch. */

const made = new Map<string, Sprite>();
function once(key: string, make: () => Slab): Sprite {
  let s = made.get(key);
  if (!s) made.set(key, (s = make().sprite()));
  return s;
}

const INK = 0x0b090d;

const box = (s: Slab, x0: number, y0: number, x1: number, y1: number, t: Tones, cut?: Cut): void =>
  s.carve([x0, y0, x1, y0, x1, y1, x0, y1], t, cut);

/** An iron dish, beaten by hand, with a worn brass rim. Its top is level and `w` wide. */
export const panArt = (w: number): Sprite =>
  once(`pan${w}`, () => {
    const s = new Slab(w + 8, 30, 4, 4);
    const c = w / 2;
    s.carve(`3,3 ${w - 3},3 ~${w - 8},17 ${c + 14},20 ${c - 14},20 ~8,17 3,3`, T.iron, {
      as: 'round',
      rim: 10,
    });
    // Ribs meet under the dish, where a face looks down at those who are too light.
    for (const u of [-0.72, -0.42, 0.42, 0.72]) {
      s.score(`${c + u * c},4 ~${c + u * c * 0.9},13 ${c + u * 13},19`, T.iron[1]);
      s.score(
        `${c + u * c + 0.5},4 ~${c + u * c * 0.9 + 0.5},13 ${c + u * 13 + 0.5},19`,
        T.iron[4],
      );
    }
    s.carve([c - 8, 6, c + 8, 6, c + 9, 13, c + 4, 20, c, 23, c - 4, 20, c - 9, 13], T.brass, {
      as: 'round',
      rim: 5,
    });
    s.fill([c - 5.5, 11, c - 1.5, 11.5, c - 2, 13.5, c - 5, 13], T.brass[0]);
    s.fill([c + 5.5, 11, c + 1.5, 11.5, c + 2, 13.5, c + 5, 13], T.brass[0]);
    s.score([c - 3, 17.5, c, 16.8, c + 3, 17.5], T.brass[0]);
    box(s, -1, -0.5, w + 1, 3.6, T.brass, { rim: 1.2 });
    for (let x = 5; x < w; x += 9) {
      if (Math.abs(x - c) < 5) continue;
      s.dots([x, 1.5, x + 0.5, 1.5], T.brass[0]);
      s.dots([x, 1], T.brass[5]);
    }
    // Feet have polished it in places and bent it in others.
    for (let i = 0; i < 9; i++) {
      const x = 3 + dice(i, 511) * (w - 12);
      s.score([x, -0.5, x + 3 + dice(i, 512) * 6, -0.5], T.brass[i % 3 ? 5 : 2]);
    }
    weather(s, 0, 4, w, 20, 513, { much: 0.8, dark: INK, light: T.rust[3], runs: 0.6 });
    s.ink(INK);
    return s;
  });

/** The arm of the balance, thicker toward its middle, `half` units to either side. */
export const beamArt = (half: number): Sprite =>
  once(`beam${half}`, () => {
    const s = new Slab(half * 2 + 20, 34, half + 10, 17);
    for (const f of [-1, 1]) {
      s.at(
        0,
        0,
        0,
        () => {
          s.carve(
            `0,-6 ~${half * 0.4},-6 ${half * 0.72},-3 ${half - 6},-3.4 ${half - 6},2.6 ${half * 0.72},3 ~${half * 0.4},6 0,7`,
            T.iron,
            { rim: 2 },
          );
          // Judged names, cut along the arm.
          for (let i = 0; i < half / 6 - 6; i++) {
            const x = 24 + i * 6;
            const h = 1.2 + dice(i, 514) * 1.6;
            s.score([x, -h, x + dice(i, 515) * 2, h], T.iron[1]);
            if (i % 3) s.score([x + 2, 0, x + 3.5, dice(i, 516) * 2 - 1], T.iron[1]);
          }
          for (const x of [20, half * 0.52, half * 0.8])
            box(s, x - 2, -7, x + 2, 7.6, T.brass, { rim: 1.2 });
          // An eye of brass at the end, for the chains.
          s.carve(
            [
              half - 9,
              -5,
              half - 2,
              -8,
              half + 5,
              -5,
              half + 7,
              1,
              half + 4,
              7,
              half - 3,
              8,
              half - 9,
              5,
            ],
            T.brass,
            { as: 'round', rim: 3 },
          );
          s.gouge([half - 3, -2, half + 1, -2, half + 2, 1, half, 4, half - 4, 3, half - 5, 0]);
        },
        f,
        1,
      );
    }
    weather(s, -half, -7, half, 7, 517, { much: 0.7, dark: INK, light: T.rust[4] });
    s.ink(INK);
    return s;
  });

/** The judge that holds the balance: a bull's skull in an iron collar, with a crown of nails. */
export const judgeArt = (): Sprite =>
  once('judge', () => {
    const s = new Slab(92, 86, 46, 44);
    for (const f of [-1, 1])
      s.at(
        0,
        0,
        0,
        () => {
          s.carve('8,-12 ~24,-16 30,-28 ~34,-38 28,-41 ~44,-34 40,-20 ~36,-6 10,-3', T.horn, {
            as: 'ridge',
          });
          for (const q of ['17,-14 19,-5', '24,-19 30,-9', '30,-27 38,-21']) s.score(q, T.horn[1]);
          // The collar.
          s.carve('6,20 20,14 24,20 ~18,32 0,35 0,26 ~4,26 6,20', T.iron, { rim: 2.4 });
          s.carve('22,15 30,12 25,21', T.iron, { as: 'ridge' });
          s.carve('15,27 21,33 12,31', T.iron, { as: 'ridge' });
        },
        f,
        1,
      );
    for (const [x, h, d] of [
      [-10, 12, -14],
      [-5, 17, -6],
      [0, 21, 0],
      [5, 15, 7],
      [10, 13, 13],
    ])
      s.at(x, -16, d, () =>
        s.carve([-1.4, 2, -1, -h, -2, -h - 1.5, 2, -h - 1.5, 1, -h, 1.4, 2], T.iron, { rim: 0.6 }),
      );
    // Skull, seen from the front: broad brow, long face.
    s.carve(
      '-15,-14 ~0,-20 15,-14 17,-4 ~16,3 11,6 9,20 ~6,29 0,30 ~-6,29 -9,20 -11,6 ~-16,3 -17,-4',
      T.bone,
      { as: 'round', rim: 7 },
    );
    s.carve('-16,-15 ~0,-21 16,-15 16,-10 ~0,-16 -16,-10', T.brass, { rim: 1.4 });
    for (const f of [-1, 1]) {
      s.fill([f * 4, -3, f * 12, -7, f * 14, -1, f * 10, 3, f * 5, 2], T.bone[0]);
      s.fill([f * 7, -1.5, f * 10, -3, f * 11, -0.5, f * 8, 1], 0xd2561c);
      s.dots([f * 9, -1.5, f * 9 + 0.5, -1.5, f * 9, -1], 0xffd890);
      s.fill([f * 1.5, 20, f * 5, 17, f * 6, 22, f * 3, 25], T.bone[0]);
    }
    s.score('0,-12 ~2,-4 -1,2 1,14', T.bone[1]);
    s.score('-7,8 -5,18', T.bone[4]);
    s.ink(INK);
    return s;
  });

/** Two links of a chain: one seen from the front, one from the side. */
export const linkArt = (): Sprite =>
  once('link', () => {
    const s = new Slab(6, 9, 3, 0.5);
    s.carve([-1.5, 0, 1.5, 0, 2, 1, 2, 3.4, 1.5, 4.4, -1.5, 4.4, -2, 3.4, -2, 1], T.iron, {
      rim: 0.7,
      lift: 1,
    });
    s.gouge([-0.5, 1.4, 0.5, 1.4, 0.5, 3, -0.5, 3]);
    s.fill([-0.5, 3.5, 0.5, 3.5, 0.5, 7, -0.5, 7], T.iron[3]);
    s.line([-0.5, 3.5, -0.5, 7], T.iron[4]);
    return s;
  });
/** Length of what `linkArt` draws. */
export const LINK = 6;

/** Drowned bronze. It is held by its yoke, so that it swings from there. */
export const bellArt = (asleep: boolean): Sprite =>
  once(`bell${asleep}`, () => {
    const s = new Slab(56, 60, 28, 5);
    s.lift = asleep ? -1 : 0;
    s.carve([-2, 36, 2, 36, 3, 42, 0, 45, -3, 42], T.iron, { as: 'round', rim: 2.4 });
    box(s, -1.6, -3, 1.6, 6, T.iron, { rim: 0.8 });
    s.carve('-9,1 9,1 10,3 8,6 -8,6 -10,3', T.iron, { rim: 1.2 });
    s.carve(
      '-8,5 ~0,2 8,5 ~11,9 11,16 ~12,28 20,35 21,39 -21,39 -20,35 ~-12,28 -11,16 ~-11,9 -8,5',
      T.brass,
      {
        as: 'round',
        rim: 9,
      },
    );
    // Bands, and a lip worn bright by the striker.
    for (const [y, w] of [
      [10, 10.6],
      [12, 10.8],
      [29, 14],
    ]) {
      s.score([-w, y, w, y], T.brass[1]);
      s.score([-w, y + 0.5, w * 0.7, y + 0.5], T.brass[4]);
    }
    s.carve('-20.5,34.5 20.5,34.5 22,39 -22,39', T.brass, { rim: 1.4, lift: 0.4 });
    // A pair of wings in relief, folded over a face.
    for (const f of [-1, 1])
      for (let i = 0; i < 4; i++) {
        s.fill(
          [
            f * 1,
            26 - i * 3,
            f * (9 - i * 0.6),
            17.5 - i * 1.2,
            f * (10 - i),
            20 - i * 1.4,
            f * 1.4,
            28 - i * 3,
          ],
          T.brass[i % 2 ? 4 : 2],
        );
        s.score([f * 1.4, 28 - i * 3, f * (10 - i), 20 - i * 1.4], T.brass[0]);
      }
    // Green has run down from the grooves, and a crack stops just short of the band.
    for (const [x, y, h] of [
      [-10, 13, 13],
      [-7, 13, 6],
      [-13, 30, 5],
      [6, 13, 9],
      [9.5, 13, 5],
      [13, 30, 4],
    ]) {
      s.fill([x, y, x + 1.6, y, x + 1, y + h, x + 0.4, y + h], T.verdigris[3], 0.62);
      s.line([x + 0.5, y, x + 0.5, y + h * 0.7], T.verdigris[4]);
    }
    s.score('12,39 10,35 12,32 10,29.5', T.brass[0]);
    s.ink(INK);
    return s;
  });

/** A slender arch of broken stone. `h` is how high its crown stands above the ground. */
export const archArt = (half: number, h: number): Sprite =>
  once(`arch${half}|${h}`, () => {
    const s = new Slab(half * 2 + 60, h + 40, half + 30, h + 38);
    const t = T.limestone;
    s.lift = -0.7;
    const spring = -h + half * 0.78;
    const at = (q: number, r: number): [number, number] => [
      -Math.cos(q * Math.PI) * (half + r),
      spring - Math.sin(q * Math.PI) ** 0.86 * (half * 0.74 + r),
    ];
    // Spires on either side. One of them has lost its point.
    for (const f of [-1, 1]) {
      const x = f * half;
      s.carve(
        f < 0
          ? [x - 5, spring, x - 4, spring - 24, x, spring - 46, x + 4, spring - 24, x + 5, spring]
          : [
              x - 5,
              spring,
              x - 4,
              spring - 22,
              x - 1,
              spring - 27,
              x + 1,
              spring - 23,
              x + 4,
              spring - 26,
              x + 5,
              spring,
            ],
        t,
        { as: 'ridge', lift: -0.4 },
      );
      s.score([x - 4, spring - 14, x + 4, spring - 14], t[0]);
    }
    // Voussoirs, one by one, each a little out of line by now.
    const n = 13;
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i + 0.06) / n, (i + 0.94) / n];
      const slip = (dice(i, 518) - 0.5) * 1.6;
      const key = i === (n - 1) / 2;
      const out = (key ? 13 : 9) + slip;
      s.carve([...at(a, slip - 1), ...at(a, out), ...at(b, out), ...at(b, slip - 1)], t, {
        rim: 1.8,
        lift: dice(i, 519) - 0.5 + (key ? 0.6 : 0),
      });
    }
    for (const f of [-1, 1]) {
      const x = f * half;
      const w = 7;
      // Pillars of drums, chipped where the wind comes from.
      let y = -7;
      for (let i = 0; y > spring + 8; i++) {
        const tall = Math.min(11 + dice(i, 520 + f) * 9, y - spring - 6);
        const dx = (dice(i, 521 + f) - 0.5) * 1.4;
        s.carve(
          [
            x - w + dx,
            y,
            x - w + dx + 0.6,
            y - tall + 0.4,
            x + w + dx,
            y - tall + 0.4,
            x + w + dx,
            y,
          ],
          t,
          { as: 'round', rim: 5, lift: (dice(i, 522 + f) - 0.5) * 0.8 },
        );
        y -= tall;
      }
      s.carve([x - 12, 0, x - 11, -4, x - 9, -8, x + 9, -8, x + 11, -4, x + 12, 0], t, { rim: 2 });
      s.carve([x - 9, spring + 8, x - 12, spring + 1, x + 12, spring + 1, x + 9, spring + 8], t, {
        rim: 2,
      });
      box(s, x - 12, spring - 1.5, x + 12, spring + 1.5, T.brass, { rim: 0.9, lift: 0.4 });
      // Ivy went up only one of them.
      if (f > 0)
        for (let i = 0; i < 46; i++) {
          const v = dice(i, 523) ** 1.3;
          const [u, r] = [x + (dice(i, 524) - 0.5) * 17 * (1 - v * 0.5), 1.6 + dice(i, 525) * 1.4];
          const q = -2 - v * (h - half);
          s.fill([u - r, q, u, q - r, u + r, q, u, q + r], T.moss[2 + (i % 3)]);
        }
    }
    weather(s, -half - 14, -h - 8, half + 14, 0, 526, {
      much: 0.7,
      dark: t[0],
      light: t[5],
      runs: 0.4,
    });
    nibble(s, 527, 0.12);
    s.ink(0x141218);
    return s;
  });

/** Where the bell hangs from, measured from the ground up. */
export const archHeight = (floorRow: number, bellY: number): number =>
  Math.round(floorRow * TILE - bellY + 44);
