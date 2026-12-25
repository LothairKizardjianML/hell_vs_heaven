import { Slab } from '../carve';
import type { GroundId } from '../masonry';
import type { Painter } from '../sheet';
import { belfry } from './belfry';
import { causeway } from './causeway';
import { cloister } from './cloister';
import { foundry } from './foundry';
import { gate } from './gate';
import { march } from './march';
import { minos } from './minos';
import { styx } from './styx';
import { terraces } from './terraces';
import { throne } from './throne';

/** Every place has a sky and a ground of its own. */
export type PlaceId = GroundId;
export const PLACES: Record<PlaceId, Painter> = {
  gate,
  styx,
  throne,
  causeway,
  minos,
  belfry,
  march,
  foundry,
  terraces,
  cloister,
};

/** Paints one sheet of a place. Needs no page, so that it can be done in the background. */
export function paintSheet(id: PlaceId, i: number): Slab {
  const { w, h, ox, oy, paint } = PLACES[id][i];
  const s = new Slab(w, h, ox, oy);
  paint(s);
  return s;
}
