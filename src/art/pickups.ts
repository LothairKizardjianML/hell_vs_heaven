import { Slab, type Tones } from './carve';
import { drawArm } from './arms';
import type { Sprite } from './pixels';
import { T } from './tones';
import type { Faction } from '../content/factions';
import type { WeaponClass } from '../content/weapons';

/** Small things to pick up, and what falls from the dead. */

const made = new Map<string, Sprite>();
function once(key: string, make: () => Slab): Sprite {
  let s = made.get(key);
  if (!s) made.set(key, (s = make().sprite()));
  return s;
}

/** A soul that still burns: Hell's coin. */
const WISP: Tones = [0x1a1030, 0x3c2668, 0x6a4aa8, 0xa080dc, 0xd8c4f8, 0xffffff];
/** What a slain foe knew, in a splinter of glass. */
const SHARD: Record<Faction, Tones> = {
  hell: [0x20060e, 0x5c1022, 0xa82238, 0xe84c54, 0xffa49c, 0xffffff],
  heaven: [0x0c1c34, 0x1c4470, 0x3478b0, 0x68b4dc, 0xb4e4f4, 0xffffff],
};

/** Held by its middle. `t` counts eighths of a second. */
export function pickupArt(kind: 'xp' | 'coin' | 'heart', side: Faction, t: number): Sprite {
  const i = ((Math.floor(t) % 8) + 8) % 8;
  return once(`k${kind}${side}${i}`, () => {
    const s = new Slab(16, 20, 8, 11);
    if (kind === 'xp') {
      const c = SHARD[side];
      // It turns, so each side catches the light in its turn.
      const w = [3.4, 3, 2, 1, 2, 3, 3.4, 3.4][i];
      const edge = [-0.6, 0.6, 1.4, 0, -1.4, -1, -0.8, -0.7][i];
      s.fill([0, -5.5, w, -1, 0, 5, -w, -1], c[2]);
      s.fill([0, -5.5, w, -1, 0, 5, edge, -1], c[3]);
      s.fill([0, -5.5, edge, -1, -w, -1], c[4]);
      s.line([edge, -1, 0, 4], c[1]);
      if (i === 0 || i === 7) s.dots([-w + 1, -2, -w + 1.5, -2.5, -w + 1, -3], c[5]);
      s.ink(c[0]);
    } else if (kind === 'coin' && side === 'hell') {
      const sway = Math.sin((i / 8) * Math.PI * 2);
      const c = WISP;
      s.fill(
        `-3.4,2 ~-4.6,-2 ${-1.5 + sway * 0.6},-4.5 ${sway * 1.6},-9 ${1.4 + sway * 0.8},-5 ~4.6,-2 3.4,2 ~2.6,5 0,5 ~-2.6,5 -3.4,2`,
        c[2],
      );
      s.fill(`-2.6,2 ~-3.4,-1 ${sway * 0.8},-5.5 ~3.4,-1 2.6,2 ~1.6,4 0,4 ~-1.6,4 -2.6,2`, c[3]);
      s.fill('-1.8,2.4 ~-2,-1 0,-2 ~2,-1 1.8,2.4 0,3.4', c[4]);
      // A face, if you look long enough.
      s.fill([-1.6, 0, -0.6, 0, -0.6, 1.4, -1.6, 1.4], c[0]);
      s.fill([0.6, 0, 1.6, 0, 1.6, 1.4, 0.6, 1.4], c[0]);
      s.ink(c[0]);
    } else if (kind === 'coin') {
      // A small halo that somebody lost, spinning.
      const w = [4.6, 4.2, 3, 1.2, 1, 1.2, 3, 4.2][i];
      s.carve(ring(w, 4.6), T.gilt, { as: 'round', rim: 1.6 });
      if (w > 2) s.gouge(ring(w - 1.9, 2.4));
      if (i === 0) s.dots([-2.5, -3.5, -3, -3, -2, -3.5], 0xffffff);
      s.ink(T.gilt[0]);
    } else {
      // A heart in a cage of gold wire. It beats.
      const k = [1, 1.12, 1, 1.06, 1, 1, 1, 1][i];
      s.at(
        0,
        0,
        0,
        () => {
          s.carve('0,5.5 ~-6.4,0.6 -5.4,-3 ~-3.6,-6 0,-3 ~3.6,-6 5.4,-3 ~6.4,0.6 0,5.5', T.blood, {
            as: 'round',
            rim: 3,
            lift: 1.2,
          });
          s.score('-4.6,-1 ~0,1.6 4.6,-1', T.gilt[3]);
          s.score('0,-3 0,5', T.gilt[3]);
          s.dots([-3.5, -3, -3, -3.5, -2.5, -3.5], 0xffe0d0);
          s.carve([-1, -3.4, -0.8, -6.4, 0.8, -6.4, 1, -3.4], T.gilt, { rim: 0.6 });
        },
        k,
        k,
      );
      s.ink(T.blood[0]);
    }
    return s;
  });
}

const ring = (rx: number, ry: number): number[] =>
  Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2;
    return [Math.cos(a) * rx, Math.sin(a) * ry];
  }).flat();

/** A weapon stuck in the ground where its owner fell, held at the point where it enters. */
export const droppedWeapon = (cls: WeaponClass, rarity: number): Sprite =>
  once(`w${cls}${rarity}`, () => {
    const s = new Slab(80, 90, 40, 80);
    // A little askew, point down, as nobody lays a weapon down on a battlefield.
    s.at(3, -REACH[cls], 98, () => drawArm(s, cls, rarity));
    // What is underground does not show.
    s.gouge([-40, 0, 40, 0, 40, 10, -40, 10]);
    s.ink(0x0b080b);
    return s;
  });
/** How high the hand of a dropped weapon stands above the ground. */
const REACH: Record<WeaponClass, number> = {
  hellfang: 25,
  scythe: 26,
  maul: 27,
  claws: 15,
  blade: 25,
  lance: 30,
  censer: 24,
  bow: 14,
};

/** Someone who went unjudged: a hood, a hollow face, and hands that pray. Held by its middle. */
export function soulArt(t: number): Sprite {
  const i = ((Math.floor(t) % 8) + 8) % 8;
  return once(`soul${i}`, () => {
    const c: Tones = [0x101c34, 0x24446c, 0x4880a8, 0x84bcd8, 0xc4e8f4, 0xffffff];
    const s = new Slab(36, 50, 18, 18);
    const p = (i / 8) * Math.PI * 2;
    const sway = (k: number): number => Math.sin(p - k) * k * 0.9;
    // The robe frays into three tails that follow one another.
    for (const [x, l, w] of [
      [-6, 19, 3.4],
      [6, 20, 3.2],
      [0, 27, 4.2],
    ])
      s.carve(
        [
          x - w,
          4,
          x - w * 0.8 + sway(1),
          4 + l * 0.4,
          x + sway(2.4) - 0.3,
          4 + l,
          x + w * 0.7 + sway(1.2),
          4 + l * 0.44,
          x + w,
          4,
        ],
        c,
        { as: 'round', rim: 2.4, lift: -0.8 },
      );
    s.carve(
      [-6, 0, -9, 8, -6, 15 + sway(0.6), 0, 17, 6, 15 + sway(0.7), 9, 8, 6, 0, 3, -4, -3, -4],
      c,
      {
        as: 'round',
        rim: 4,
        lift: -0.4,
      },
    );
    // A hood that falls forward to a point, over a face with little left of it.
    s.carve('-6,3 ~-9,-7 -4,-13 1,-17 ~7,-13 7,-6 ~8,0 5,4 ~0,8 -6,3', c, { as: 'round', rim: 4 });
    s.fill('-4,1 ~-5.4,-7 0,-10.4 ~5.4,-7 4.6,1 ~2,6 0,6.4 ~-2,6 -4,1', c[0]);
    s.carve('-2.8,-1 ~-3,-6.4 0.4,-7.4 ~3.6,-6.4 3.4,-1 2,3.4 0.4,4.6 -1,3.4', c, {
      as: 'round',
      rim: 2,
      lift: -0.6,
      top: 4,
    });
    s.fill([-2.4, -3.4, -0.4, -2.6, -0.6, -0.4, -2, -0.6], c[0]);
    s.fill([3.2, -3.4, 1.2, -2.6, 1.4, -0.4, 2.8, -0.6], c[0]);
    s.fill([-0.2, 1.4, 1, 1.4, 0.8, 3, 0, 3], c[0]);
    // Its hands are bound.
    s.carve([-5, 10, -1, 6.5, 2, 6.5, 5.6, 10, 3, 12.5, -3, 12.5], c, {
      as: 'round',
      rim: 2,
      lift: 0.4,
    });
    for (const x of [-1.6, 0.2, 2]) s.score([x, 6.5, x - 0.4, 12.5], c[1]);
    return s;
  });
}
