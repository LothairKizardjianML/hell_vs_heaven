import { unionsOf, unite, type Build, type Union } from './build';
import { FORGED_ARMS } from '../content/forge';
import { FORGED_RELICS, RELICS, type RelicId } from '../content/upgrades';
import {
  ARSENAL,
  RARITY_NAMES,
  ULTIMATE,
  WEAPON_SPECS,
  weaponName,
  weaponText,
  type Affix,
  type Weapon,
  type WeaponClass,
} from '../content/weapons';

/** Something that is worn or carried in the bag. */
export type Item = { kind: 'weapon'; weapon: Weapon } | { kind: 'relic'; id: RelicId };

/** Relics that work at once, and things that can be carried beside them. */
export const RELIC_SLOTS = 3;
export const BAG_SLOTS = 4;

/**
 * Coins for the first fusion, and what each ultimate thing already owned adds to that. About
 * one fusion a hunt, so that the best things stay rare and coins always have a use.
 */
const FORGE_PRICE = { first: 150, more: 200 } as const;

/** Coins to fuse two spells right away. Whoever waits for a card gets it for nothing. */
export const UNION_PRICE = 90;

/** Coins to melt a weapon into an ultimate one, and the most traits that one can hold. */
export const MELT_PRICE = 100;
export const MAX_TRAITS = 4;

/** Coins for something sold, by rarity. */
const WORTH = [10, 20, 35, 60, 100] as const;

export const rarityOf = (i: Item): number =>
  i.kind === 'weapon' ? i.weapon.rarity : RELICS[i.id].rarity;
export const worthOf = (i: Item): number => WORTH[rarityOf(i)];

export interface ItemText {
  title: string;
  tag: string;
  text: string;
  rarity: number;
}

export function describeItem(i: Item): ItemText {
  const rarity = rarityOf(i);
  if (i.kind === 'relic')
    return {
      title: RELICS[i.id].name,
      tag: `${RARITY_NAMES[rarity]} relic`,
      text: RELICS[i.id].text,
      rarity,
    };
  const { weapon: w } = i;
  const inside = rarity === ULTIMATE ? ` ${RELICS[FORGED_ARMS[w.cls].relic].text}` : '';
  return {
    title: weaponName(w),
    tag: `${RARITY_NAMES[rarity]} ${WEAPON_SPECS[w.cls].label.toLowerCase()}`,
    text: weaponText(w) + inside,
    rarity,
  };
}

/** Everything that acts like a relic: those worn, their parts, and one inside a forged weapon. */
export function powersOf(b: Build): RelicId[] {
  const out = b.relics.flatMap((id) => [id, ...(RELICS[id].of ?? [])]);
  if (b.weapon.rarity === ULTIMATE) out.push(FORGED_ARMS[b.weapon.cls].relic);
  return [...new Set(out)];
}

/** Everything a character has, worn things first. */
export const itemsOf = (b: Build): Item[] => [
  { kind: 'weapon', weapon: b.weapon },
  ...b.relics.map((id): Item => ({ kind: 'relic', id })),
  ...b.bag,
  ...(b.spill ? [b.spill] : []),
];

/** Relics that would be no use to find: owned already, by themselves or as a part. */
export const ownedRelics = (b: Build): Set<RelicId> =>
  new Set([
    ...powersOf(b),
    ...itemsOf(b).flatMap((i) => (i.kind === 'relic' ? [i.id, ...(RELICS[i.id].of ?? [])] : [])),
  ]);

/** Puts something in the bag. What does not fit has to be dealt with at once. */
function stow(b: Build, i: Item): void {
  if (b.bag.length < BAG_SLOTS) b.bag.push(i);
  else {
    if (b.spill) sell(b, b.spill);
    b.spill = i;
  }
}

/**
 * Takes a new item: relics go to a free slot, and a weapon to hand unless a rarer one is there.
 * The rest goes to the bag.
 */
export function gainItem(b: Build, i: Item): void {
  // A second one of the same relic would do nothing, so it is worth its coins.
  if (i.kind === 'relic' && ownedRelics(b).has(i.id)) {
    b.coins += worthOf(i);
    return;
  }
  if (i.kind === 'weapon' && i.weapon.rarity >= b.weapon.rarity) {
    const old = b.weapon;
    b.weapon = i.weapon;
    stow(b, { kind: 'weapon', weapon: old });
  } else if (i.kind === 'relic' && b.relics.length < RELIC_SLOTS) b.relics.push(i.id);
  else stow(b, i);
}

/** Whatever did not fit moves up as soon as there is room. */
function settle(b: Build): void {
  if (!b.spill || b.bag.length >= BAG_SLOTS) return;
  b.bag.push(b.spill);
  b.spill = null;
}

const isIn = (b: Build, i: Item): boolean => b.spill === i || b.bag.includes(i);

function takeOut(b: Build, i: Item): void {
  if (b.spill === i) b.spill = null;
  else b.bag = b.bag.filter((o) => o !== i);
}

/** Sells something from the bag. */
export function sell(b: Build, i: Item): void {
  if (!isIn(b, i)) return;
  takeOut(b, i);
  b.coins += worthOf(i);
  settle(b);
}

/**
 * Puts on something from the bag. A relic needs a free slot, or the place of a worn one to
 * take. Returns false if it needs to be told which.
 */
export function equip(b: Build, i: Item, slot = b.relics.length): boolean {
  if (!isIn(b, i)) return false;
  if (i.kind === 'relic' && slot >= RELIC_SLOTS) return false;
  let old: Item | null = null;
  if (i.kind === 'weapon') {
    old = { kind: 'weapon', weapon: b.weapon };
    b.weapon = i.weapon;
  } else {
    if (slot < b.relics.length) old = { kind: 'relic', id: b.relics[slot] };
    b.relics[Math.min(slot, b.relics.length)] = i.id;
  }
  // What was worn takes the very place of what replaces it.
  if (old && b.spill === i) b.spill = old;
  else if (old) b.bag[b.bag.indexOf(i)] = old;
  else takeOut(b, i);
  settle(b);
  return true;
}

/** Puts a worn relic back in the bag. */
export function unequip(b: Build, slot: number): boolean {
  if (slot >= b.relics.length || b.bag.length >= BAG_SLOTS) return false;
  b.bag.push({ kind: 'relic', id: b.relics.splice(slot, 1)[0] });
  return true;
}

/** A union of two things that are both at hand. */
export interface Fusion {
  a: Item;
  b: Item;
  makes: Item;
  price: number;
  /** What the ultimate weapon in hand takes from another one that is melted into it. */
  trait?: Affix;
}

/** Coins a player pays for the next ultimate thing. */
export const forgePrice = (b: Build): number =>
  FORGE_PRICE.first + FORGE_PRICE.more * itemsOf(b).filter((i) => rarityOf(i) === ULTIMATE).length;

/** Traits that the weapon in hand could still take from another one. */
export function meltable(b: Build, from: Weapon): Affix[] {
  const { rarity, affixes } = b.weapon;
  if (rarity !== ULTIMATE || affixes.length >= MAX_TRAITS || from.rarity === ULTIMATE) return [];
  return from.affixes.filter((a) => !affixes.includes(a));
}

/** Each trait that can be had by melting something from the bag, at the least loss. */
function meltsOf(b: Build): Fusion[] {
  const out = new Map<Affix, Fusion>();
  for (const i of [...b.bag, ...(b.spill ? [b.spill] : [])].sort((x, y) => worthOf(x) - worthOf(y)))
    if (i.kind === 'weapon')
      for (const trait of meltable(b, i.weapon))
        if (!out.has(trait))
          out.set(trait, {
            a: { kind: 'weapon', weapon: b.weapon },
            b: i,
            makes: {
              kind: 'weapon',
              weapon: { ...b.weapon, affixes: [...b.weapon.affixes, trait] },
            },
            price: MELT_PRICE,
            trait,
          });
  return [...out.values()];
}

/** Everything that can be made of what is at hand, ultimate things first. */
export function fusionsOf(b: Build): Fusion[] {
  const items = itemsOf(b);
  const price = forgePrice(b);
  const relic = (id: RelicId): Item | undefined =>
    items.find((i) => i.kind === 'relic' && i.id === id);
  const out: Fusion[] = [];
  for (const i of items) {
    if (i.kind !== 'weapon' || i.weapon.rarity === ULTIMATE) continue;
    const other = relic(FORGED_ARMS[i.weapon.cls].relic);
    if (other)
      out.push({
        a: i,
        b: other,
        makes: { kind: 'weapon', weapon: { ...i.weapon, rarity: ULTIMATE } },
        price,
      });
  }
  for (const r of FORGED_RELICS) {
    const [x, y] = r.of!.map(relic);
    if (x && y) out.push({ a: x, b: y, makes: { kind: 'relic', id: r.id }, price });
  }
  return [...out, ...meltsOf(b)];
}

/** Pays for a fusion: turns two things into one that cannot be had otherwise, and puts it on. */
export function fuse(b: Build, f: Fusion): void {
  b.coins -= f.price;
  const drop = (i: Item): void => {
    if (i.kind === 'relic' && b.relics.includes(i.id))
      b.relics = b.relics.filter((r) => r !== i.id);
    else takeOut(b, i);
  };
  drop(f.b);
  if (f.makes.kind === 'relic') {
    drop(f.a);
    if (b.relics.length < RELIC_SLOTS) b.relics.push(f.makes.id);
    else b.bag.push(f.makes);
  } else {
    // The weapon in hand is not in the bag, so only a carried one leaves a gap to fill.
    if (isIn(b, f.a)) {
      drop(f.a);
      stow(b, { kind: 'weapon', weapon: b.weapon });
    }
    b.weapon = f.makes.weapon;
  }
  settle(b);
}

/** What something could be forged with, and into what. */
export function forgeHints(
  i: Item,
  side: Build['faction'],
): { needs: RelicId | WeaponClass; makes: string }[] {
  if (i.kind === 'weapon')
    return i.weapon.rarity === ULTIMATE
      ? []
      : [{ needs: FORGED_ARMS[i.weapon.cls].relic, makes: FORGED_ARMS[i.weapon.cls].name }];
  const out: { needs: RelicId | WeaponClass; makes: string }[] = [];
  for (const cls of ARSENAL[side])
    if (FORGED_ARMS[cls].relic === i.id) out.push({ needs: cls, makes: FORGED_ARMS[cls].name });
  for (const r of FORGED_RELICS)
    if (r.of!.includes(i.id)) out.push({ needs: r.of!.find((o) => o !== i.id)!, makes: r.name });
  return out;
}

/** Pays to have two spells fused without waiting for a card. */
export function buyUnion(b: Build, u: Union): void {
  b.coins -= UNION_PRICE;
  unite(b, u);
}

/** Whether something could be carried away without leaving anything behind. */
export const hasRoom = (b: Build, i: Item): boolean =>
  b.bag.length < BAG_SLOTS ||
  (i.kind === 'relic' && (b.relics.length < RELIC_SLOTS || ownedRelics(b).has(i.id)));

/**
 * How a computer player looks after its things: forges what it can pay for and wears the best.
 */
export function tidy(b: Build): void {
  for (let [u] = unionsOf(b); u && b.coins >= UNION_PRICE; [u] = unionsOf(b)) buyUnion(b, u);
  const next = (): Fusion | undefined => fusionsOf(b).find((f) => f.price <= b.coins);
  for (let f = next(); f; f = next()) fuse(b, f);
  for (const i of [...b.bag, ...(b.spill ? [b.spill] : [])]) {
    if (i.kind === 'weapon') {
      if (i.weapon.rarity > b.weapon.rarity) equip(b, i);
    } else if (!equip(b, i)) {
      const worst = b.relics.reduce(
        (w, id, k) => (RELICS[id].rarity < RELICS[b.relics[w]].rarity ? k : w),
        0,
      );
      if (rarityOf(i) > RELICS[b.relics[worst]].rarity) equip(b, i, worst);
    }
  }
  if (!b.spill) return;
  // Parts with whatever is worth least.
  const least = [...b.bag, b.spill].reduce((x, y) => (worthOf(y) < worthOf(x) ? y : x));
  sell(b, least);
}
