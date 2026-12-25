import type { Build } from './build';
import {
  BAG_SLOTS,
  RELIC_SLOTS,
  equip,
  fuse,
  fusionsOf,
  sell,
  unequip,
  type Fusion,
  type Item,
} from './items';
import type { Affix } from '../content/weapons';
import { B } from '../core/buttons';

/**
 * The open bag. The cursor moves over rows: worn things, carried things, and a row for each
 * fusion that is possible.
 */
export interface BagView {
  row: number;
  col: number;
  /** A carried relic that waits for a worn one to make way. */
  held: Item | null;
  t: number;
}

/** What lies under the cursor. */
export type Spot =
  | { kind: 'weapon' }
  | { kind: 'relic'; slot: number }
  | { kind: 'bag'; item: Item | null; spill: boolean }
  | { kind: 'fusion'; fusion: Fusion };

/** Presses that opened the bag must not act inside it. */
const LOCK = 6;
const WORN = 1 + RELIC_SLOTS;

export const openBag = (): BagView => ({ row: 1, col: 0, held: null, t: 0 });

export function spotAt(v: BagView, b: Build): Spot {
  if (v.row === 0) return v.col === 0 ? { kind: 'weapon' } : { kind: 'relic', slot: v.col - 1 };
  if (v.row === 1)
    return v.col >= BAG_SLOTS
      ? { kind: 'bag', item: b.spill, spill: true }
      : { kind: 'bag', item: b.bag[v.col] ?? null, spill: false };
  return { kind: 'fusion', fusion: fusionsOf(b)[v.row - 2] };
}

const widthOf = (row: number, b: Build): number =>
  row === 0 ? WORN : row === 1 ? BAG_SLOTS + (b.spill ? 1 : 0) : 1;

type Outcome = 'close' | 'done' | 'deny' | { made: Item; trait?: Affix } | null;

/** Moves the cursor or acts on what is under it. Says what came of it. */
export function stepBag(v: BagView, b: Build, pressed: number): Outcome {
  if (++v.t < LOCK) return null;
  if (pressed & (B.Bag | B.Dash | B.Block)) {
    if (!v.held) return 'close';
    v.held = null;
    return null;
  }
  const rows = 2 + fusionsOf(b).length;
  const down = (pressed & B.Down ? 1 : 0) - (pressed & B.Up ? 1 : 0);
  // While a relic waits for a place, only worn relics can be chosen.
  if (v.held) v.row = 0;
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
      v.row = 0;
      v.col = 1;
      return null;
    case 'fusion':
      if (b.coins < spot.fusion.price) return 'deny';
      fuse(b, spot.fusion);
      v.row = 0;
      return { made: spot.fusion.makes, trait: spot.fusion.trait };
  }
}
