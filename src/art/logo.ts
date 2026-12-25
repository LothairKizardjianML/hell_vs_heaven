import { Slab } from './carve';
import { dice } from './paint';
import type { Sprite } from './pixels';
import { cutLetter, metal, titleWidth } from './titles';
import type { Faction } from '../content/factions';

/** The name of a side as it stands in the title, 48 units tall. */
export interface Logo {
  art: Sprite;
  /** Width of its letters, without what grows out of them. */
  w: number;
}

const SIZE = 48;
const U = SIZE / 10;
const PAD = 40;
const made: Partial<Record<Faction, Logo>> = {};

export const logo = (side: Faction): Logo => (made[side] ??= side === 'hell' ? hell() : heaven());

function letters(s: Slab, word: string, tones: ReturnType<typeof metal>): void {
  [...word].forEach((c, i) => {
    const x = Math.round(titleWidth(`${word.slice(0, i)}I`, SIZE) - titleWidth('I', SIZE));
    s.at(x, 0, 0, () => cutLetter(s, c, U, tones, i + word.length));
  });
}

/** Iron from the pit: horned, thorned, and still glowing where it cracked. */
function hell(): Logo {
  const w = titleWidth('HELL', SIZE);
  const s = new Slab(w + PAD * 2, SIZE + PAD * 2, PAD, PAD);
  const iron = metal(0xc05a38);
  const ridge = { as: 'ridge', top: 5, cast: false } as const;
  // Two horns rise from the first letter, the second one broken.
  s.carve('4,1 ~-3,-6 -12,-7 ~-21,-10 -19,-23 ~-15,-13 -6,-13 ~6,-12 12,1', iron, ridge);
  s.carve('32,1 ~37,-7 44,-8 ~48,-9 49,-12 51,-9 54,-11 ~53,-3 41,1', iron, ridge);
  // The last letter ends in a barbed tail.
  s.carve(
    `${w - 9},43 ~${w - 1},48 ${w + 8},43 ~${w + 15},39 ${w + 14},31 ${w + 9},33 ${w + 17},22 ${w + 22},35 ${w + 18},32 ~${w + 20},44 ${w + 8},49 ~${w - 5},53 ${w - 16},48`,
    iron,
    ridge,
  );
  letters(s, 'HELL', iron);
  // What dripped from the letters before they set.
  for (const [x, y, l] of [
    [7, 48, 11],
    [12, 48, 5],
    [63, 48, 7],
    [107, 48, 14],
    [112, 48, 6],
  ])
    s.carve(
      [x - 1.8, y - 1, x + 1.8, y - 1, x + 0.7, y + l * 0.6, x, y + l, x - 0.7, y + l * 0.6],
      iron,
      ridge,
    );
  for (const crack of [
    '8,18 10,22 7.5,27 10,31',
    '37,8 39,13 36.5,17 39,20 38,24',
    '55,26 58,30 55.5,35',
    '95,12 98,17 95,21 97,27 95,30',
    '133,22 136,26 133.5,31 135,36',
  ]) {
    s.score(crack, 0xff8a30);
    s.score(
      crack.replace(/(\d+(?:\.\d+)?),/g, (_, x) => `${Number(x) + 0.5},`),
      0xffd880,
    );
  }
  s.ink(0x140608);
  s.ink(0x0a0506);
  return { art: s.sprite(), w };
}

/** Old gold from an altar: a wing on the first letter, a sun behind the third, and gaps. */
function heaven(): Logo {
  const w = titleWidth('HEAVEN', SIZE);
  const s = new Slab(w + PAD * 2, SIZE + PAD * 2, PAD, PAD);
  const gold = metal(0xe0b458);
  const pale = metal(0xb89a68);
  const ridge = { as: 'ridge', top: 5, cast: false } as const;
  const sun = titleWidth('HE', SIZE) + 22;
  for (let i = -5; i <= 5; i++) {
    if (i === 3) continue;
    const long = (i % 2 ? 15 : 22) - Math.abs(i) * 1.1 + dice(i + 9, 951) * 2;
    s.at(sun, 9, i * 17, () => s.carve([-1.7, -9, 0, -9 - long, 1.7, -9, 0, -7], pale, ridge));
  }
  // Feathers sweep back from the first letter, each under the one before it.
  for (const f of [
    '6,30 ~-14,31 -23,21 ~-13,24 -6,21 ~2,20 8,22',
    '6,21 ~-16,21 -29,8 ~-17,13 -8,11 ~2,10 8,13',
    '6,12 ~-15,9 -31,-9 ~-17,0 -9,-1 ~3,0 9,4',
  ])
    s.carve(f, pale, ridge);
  letters(s, 'HEAVEN', gold);
  // The last stroke goes on as the point of a lance.
  s.carve(`${w - 13},47 ${w - 6},47 ${w - 8},54 ${w - 9.5},68 ${w - 11},54`, gold, ridge);
  s.ink(0x1c1206);
  s.ink(0x0a0706);
  return { art: s.sprite(), w };
}
