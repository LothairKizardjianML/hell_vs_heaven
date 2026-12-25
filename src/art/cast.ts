import type { Cutout } from './background';
import { drawFigure } from './figure';
import { FOES } from './foes';
import { heroKit, type Body } from './heroes';
import { ANIMS, ANIM_FRAMES, LOOPING, PLANTED, type AnimId } from './poses';
import type { Faction } from '../content/factions';
import type { Weapon } from '../content/weapons';

/** The name of a figure, which is all that it takes to draw it somewhere else. */
export type LookId =
  | readonly ['hero', Faction, boolean, Weapon['cls'], Weapon['rarity']]
  | readonly ['foe', keyof typeof FOES, Faction];

const heroes = new Map<string, Body>();
const names = new Map<Body, LookId>();
for (const [kind, sides] of Object.entries(FOES))
  for (const [side, look] of Object.entries(sides))
    names.set(look, ['foe', kind as keyof typeof FOES, side as Faction]);

export const nameOf = (look: Body): LookId | undefined => names.get(look);

export function heroFor(faction: Faction, alt: boolean, weapon: Weapon): Body {
  const id: LookId = ['hero', faction, alt, weapon.cls, weapon.rarity];
  const key = id.join();
  let look = heroes.get(key);
  if (!look) {
    heroes.set(key, (look = heroKit(faction, alt, weapon)));
    names.set(look, id);
  }
  return look;
}

export function lookOf(id: LookId): Body {
  if (id[0] === 'foe') return FOES[id[1]][id[2]];
  return heroFor(id[1], id[2], { cls: id[3], rarity: id[4], affixes: [] });
}

/** Draws frame `i` of an animation, `size` times as large as life. */
export function cutFrame(look: Body, anim: AnimId, i: number, size: number): Cutout {
  const n = ANIM_FRAMES[anim];
  const t = LOOPING.has(anim) ? i / n : n === 1 ? 0 : i / (n - 1);
  const cut = drawFigure(look, ANIMS[anim](t, look.actor), PLANTED.has(anim), size).crop();
  // Its pixels stay as big as all others.
  return { ...cut, ox: cut.ox * size, oy: cut.oy * size, k: cut.k / size };
}
