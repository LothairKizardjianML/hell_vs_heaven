import { SPELL_SLOTS, unionsOf, type Build, type Union } from './build';
import {
  BAG_SLOTS,
  RELIC_SLOTS,
  UNION_PRICE,
  buyUnion,
  equip,
  fuse,
  fusionsOf,
  sell,
  unequip,
  type Fusion,
  type Item,
} from './items';
import type { FusionId } from '../content/skills';
import type { Affix } from '../content/weapons';
import { B } from '../core/buttons';

/**
 * The open bag. The cursor moves over rows: spells, worn things, carried things, and a row for
 * each fusion that is possible, of spells first.
 */
export interface BagView {
  row: number;
  col: number;
  /** A carried relic that waits for a worn one to make way. */
  held: Item | null;
  /** The slot of a spell that waits to change places with another. */
  moving: number | null;
  t: number;
}

/** What lies under the cursor. */
export type Spot =
  | { kind: 'spell'; slot: number }
  | { kind: 'weapon' }
  | { kind: 'relic'; slot: number }
  | { kind: 'bag'; item: Item | null; spill: boolean }
  | { kind: 'union'; union: Union }
  | { kind: 'fusion'; fusion: Fusion };

/** Presses that opened the bag must not act inside it. */
const LOCK = 6;
/** The rows, from top to bottom. Fusions come after them. */
export const ROW = { spells: 0, worn: 1, bag: 2, forge: 3 } as const;
const WORN = 1 + RELIC_SLOTS;

export const openBag = (): BagView => ({ row: ROW.bag, col: 0, held: null, moving: null, t: 0 });

/** Everything that can be fused, in the order of its rows. */
export const forgeRows = (b: Build): Extract<Spot, { kind: 'union' | 'fusion' }>[] => [
  ...unionsOf(b).map((union) => ({ kind: 'union', union }) as const),
  ...fusionsOf(b).map((fusion) => ({ kind: 'fusion', fusion }) as const),
];

export function spotAt(v: BagView, b: Build): Spot {
  if (v.row === ROW.spells) return { kind: 'spell', slot: v.col };
  if (v.row === ROW.worn)
    return v.col === 0 ? { kind: 'weapon' } : { kind: 'relic', slot: v.col - 1 };
  if (v.row === ROW.bag)
    return v.col >= BAG_SLOTS
      ? { kind: 'bag', item: b.spill, spill: true }
      : { kind: 'bag', item: b.bag[v.col] ?? null, spill: false };
  return forgeRows(b)[v.row - ROW.forge];
}

function widthOf(row: number, b: Build): number {
  if (row === ROW.spells) return SPELL_SLOTS;
  if (row === ROW.worn) return WORN;
  return row === ROW.bag ? BAG_SLOTS + (b.spill ? 1 : 0) : 1;
}

type Outcome =
  'close' | 'done' | 'deny' | { made: Item; trait?: Affix } | { union: FusionId } | null;

/** Moves the cursor or acts on what is under it. Says what came of it. */
export function stepBag(v: BagView, b: Build, pressed: number): Outcome {
  if (++v.t < LOCK) return null;
  if (pressed & (B.Bag | B.Dash | B.Block)) {
    if (!v.held && v.moving === null) return 'close';
    v.held = null;
    v.moving = null;
    return null;
  }
  const rows = ROW.forge + forgeRows(b).length;
  const down = (pressed & B.Down ? 1 : 0) - (pressed & B.Up ? 1 : 0);
  // While something waits for a place, only the places it can take are left to choose from.
  if (v.held) v.row = ROW.worn;
  else if (v.moving !== null) v.row = ROW.spells;
  else v.row = (v.row + down + rows) % rows;
  const side = (pressed & B.Right ? 1 : 0) - (pressed & B.Left ? 1 : 0);
  const width = widthOf(v.row, b);
  v.col = (Math.min(v.col, width - 1) + side + width) % width;
  if (v.held && v.col === 0) v.col = side < 0 ? RELIC_SLOTS : 1;

  const spot = spotAt(v, b);
  if (pressed & B.Heavy) {
    if (spot.kind !== 'bag' || !spot.item) return 'deny';
    sell(b, spot.item);
    return 'done';
  }
  if (!(pressed & (B.Attack | B.Jump))) return null;
  switch (spot.kind) {
    case 'spell': {
      if (v.moving === null) {
        if (!b.skills[spot.slot]) return 'deny';
        v.moving = spot.slot;
        return null;
      }
      const other = v.moving;
      [b.skills[spot.slot], b.skills[other]] = [b.skills[other], b.skills[spot.slot]];
      v.moving = null;
      return 'done';
    }
    case 'weapon':
      return 'deny';
    case 'relic':
      if (v.held) {
        equip(b, v.held, spot.slot);
        v.held = null;
        return 'done';
      }
      return unequip(b, spot.slot) ? 'done' : 'deny';
    case 'bag':
      if (!spot.item) return 'deny';
      if (equip(b, spot.item)) return 'done';
      v.held = spot.item;
      v.row = ROW.worn;
      v.col = 1;
      return null;
    case 'union':
      if (b.coins < UNION_PRICE) return 'deny';
      buyUnion(b, spot.union);
      v.row = ROW.spells;
      return { union: spot.union.makes };
    case 'fusion':
      if (b.coins < spot.fusion.price) return 'deny';
      fuse(b, spot.fusion);
      v.row = ROW.worn;
      return { made: spot.fusion.makes, trait: spot.fusion.trait };
  }
}
