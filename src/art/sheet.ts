import type { Slab } from './carve';

/** One sheet of scenery. The further it is, the less it moves with the camera. */
export interface Sheet {
  /** Size in units, and where the middle of the view at rest lies from its top left corner. */
  w: number;
  h: number;
  ox: number;
  oy: number;
  /** Share of the camera's movement that it follows: 0 is the sky, 1 the ground. */
  depth: number;
  paint(s: Slab): void;
  /** Units it drifts to the left each second. Such a sheet repeats. */
  drift?: number;
  /** Repeats sideways, for places wider than any painting. */
  tile?: boolean;
  /** What moves on it, drawn over it in its own frame. */
  live?(g: CanvasRenderingContext2D, time: number): void;
}

/** A sheet `w` by `h` units, with (0, 0) at `ox`, `oy` from its corner. */
export function sheet(
  w: number,
  h: number,
  ox: number,
  oy: number,
  depth: number,
  paint: (s: Slab) => void,
  more: Pick<Sheet, 'drift' | 'tile' | 'live'> = {},
): Sheet {
  return { w, h, ox, oy, depth, paint, ...more };
}

/** A place is a list of sheets, from the sky forward. */
export type Painter = readonly Sheet[];
