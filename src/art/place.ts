import { Slab } from './carve';
import { DENSITY } from './pixels';
import type { GroundId } from './masonry';
import { belfry } from './places/belfry';
import { causeway } from './places/causeway';
import { cloister } from './places/cloister';
import { foundry } from './places/foundry';
import { gate } from './places/gate';
import { march } from './places/march';
import { minos } from './places/minos';
import { styx } from './places/styx';
import { terraces } from './places/terraces';
import { throne } from './places/throne';
import type { Faction } from '../content/factions';
import type { StageSpec } from '../content/stages';

/** One sheet of scenery. The further it is, the less it moves with the camera. */
export interface Plane {
  img: HTMLCanvasElement;
  /** Where its top left corner lies, from the middle of the view at rest, in units. */
  x: number;
  y: number;
  /** Share of the camera's movement that it follows: 0 is the sky, 1 the ground. */
  depth: number;
  /** Units it drifts to the left each second. Such a sheet repeats. */
  drift?: number;
  /** Repeats sideways, for places wider than any painting. */
  tile?: boolean;
  /** What moves on it, drawn over it in its own frame. */
  live?(g: CanvasRenderingContext2D, time: number): void;
}

/** Paints a sheet `w` by `h` units, with (0, 0) at `ox`, `oy` from its corner. */
export function sheet(
  w: number,
  h: number,
  ox: number,
  oy: number,
  depth: number,
  paint: (s: Slab) => void,
  more: Partial<Plane> = {},
): () => Plane {
  return () => {
    const s = new Slab(w, h, ox, oy);
    paint(s);
    return { img: s.canvas(), x: -ox, y: -oy, depth, ...more };
  };
}

/** A place is a list of sheets still to paint, from the sky forward. */
export type Painter = readonly (() => Plane)[];

/** Every place has a sky and a ground of its own. */
export type PlaceId = GroundId;
const PLACES: Record<PlaceId, Painter> = {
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

const STAGES: Record<string, PlaceId> = {
  purgatory: 'gate',
  styx: 'styx',
  throne: 'throne',
  causeway: 'causeway',
  scales: 'minos',
  belfry: 'belfry',
};
/** The place a stage of the arena is set in. One without its own borrows from its side. */
export const placeOf = (stage: StageSpec): PlaceId =>
  STAGES[stage.id] ?? { hell: 'styx', heaven: 'throne', purgatory: 'gate' }[stage.theme];

/** Where a room of the hunt lies. Most are out in the open, the great ones under a roof. */
export function huntPlace(side: Faction, type: string, room: number): PlaceId {
  const inside = type === 'boss' || type === 'elite' || type === 'shop' || room % 4 === 3;
  if (side === 'hell') return inside ? 'foundry' : 'march';
  return inside ? 'cloister' : 'terraces';
}

/** Painted places, the last used at the end. Big pictures: only a few are kept. */
const painted = new Map<PlaceId, Plane[]>();
const KEEP = 3;

/** Paints the next sheet of a place. Says whether it is finished. */
export function paintPlace(id: PlaceId): boolean {
  const list: Painter = PLACES[id];
  let done = painted.get(id);
  if (!done) painted.set(id, (done = []));
  if (done.length < list.length) done.push(list[done.length]());
  return done.length === list.length;
}

function planes(id: PlaceId): Plane[] {
  while (!paintPlace(id));
  const p = painted.get(id)!;
  painted.delete(id);
  painted.set(id, p);
  while (painted.size > KEEP) painted.delete(painted.keys().next().value!);
  return p;
}

const snap = (v: number): number => Math.round(v * DENSITY) / DENSITY;

/**
 * Draws a place behind a view `w` by `h` units. (dx, dy) is how far the camera has gone from where
 * the picture was composed for.
 */
export function drawPlace(
  g: CanvasRenderingContext2D,
  id: PlaceId,
  dx: number,
  dy: number,
  w: number,
  h: number,
  time: number,
): void {
  for (const p of planes(id)) {
    const pw = p.img.width / DENSITY;
    const ph = p.img.height / DENSITY;
    let x = snap(w / 2 + p.x - dx * p.depth - (p.drift ?? 0) * time);
    const y = snap(h / 2 + p.y - dy * p.depth);
    if (p.tile || p.drift) {
      x = ((x % pw) + pw) % pw;
      if (x > 0) x -= pw;
      x = snap(x);
    }
    for (; x < w; x += pw) {
      // Only the part in view, one pixel of art for one of the picture.
      const x0 = Math.max(0, x);
      const y0 = Math.max(0, y);
      const cw = Math.min(w, x + pw) - x0;
      const ch = Math.min(h, y + ph) - y0;
      if (cw > 0 && ch > 0)
        g.drawImage(
          p.img,
          (x0 - x) * DENSITY,
          (y0 - y) * DENSITY,
          cw * DENSITY,
          ch * DENSITY,
          x0,
          y0,
          cw,
          ch,
        );
      if (p.live) {
        g.save();
        g.translate(x - p.x, y - p.y);
        p.live(g, time);
        g.restore();
      }
      if (!p.tile && !p.drift) break;
    }
  }
}
