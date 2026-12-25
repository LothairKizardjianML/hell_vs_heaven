export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Moves `v` toward `target` by at most `step`. */
export const approach = (v: number, target: number, step: number): number =>
  v < target ? Math.min(v + step, target) : Math.max(v - step, target);

export const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);
export const easeInOut = (t: number): number => t * t * (3 - 2 * t);

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Overlap test for boxes given by top-left corner and size. */
export const overlaps = (a: Box, b: Box): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Whether a line from (x0, y0) to (x1, y1) passes through a box, or within `pad` of it. */
export function crosses(b: Box, x0: number, y0: number, x1: number, y1: number, pad = 0): boolean {
  let from = 0;
  let to = 1;
  const cut = (start: number, way: number, lo: number, hi: number): boolean => {
    if (way === 0) return start >= lo && start <= hi;
    const [a, c] = [(lo - start) / way, (hi - start) / way];
    from = Math.max(from, Math.min(a, c));
    to = Math.min(to, Math.max(a, c));
    return from <= to;
  };
  return (
    cut(x0, x1 - x0, b.x - pad, b.x + b.w + pad) && cut(y0, y1 - y0, b.y - pad, b.y + b.h + pad)
  );
}

/** The box around a line. */
export const lineBox = (x0: number, y0: number, x1: number, y1: number): Box => ({
  x: Math.min(x0, x1) - 1,
  y: Math.min(y0, y1) - 1,
  w: Math.abs(x1 - x0) + 2,
  h: Math.abs(y1 - y0) + 2,
});
