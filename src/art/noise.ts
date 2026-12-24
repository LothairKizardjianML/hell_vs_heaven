/** Repeatable value noise on a lattice that wraps every `period` cells. */
function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const wrapN = (v: number, n: number): number => ((v % n) + n) % n;
const smooth = (t: number): number => t * t * (3 - 2 * t);

export function noise(x: number, y: number, period: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smooth(x - x0);
  const fy = smooth(y - y0);
  const at = (i: number, j: number): number => hash(wrapN(i, period), wrapN(j, period), seed);
  const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
  const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
  return a + (b - a) * fy;
}

export function fbm(x: number, y: number, period: number, seed: number, octaves = 4): number {
  let v = 0;
  let amp = 0.5;
  let f = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * noise(x * f, y * f, period * f, seed + i * 17);
    amp *= 0.5;
    f *= 2;
  }
  return v / (1 - Math.pow(0.5, octaves));
}

/** Distances to the nearest and second nearest scattered points, wrapping. */
export function cells(
  x: number,
  y: number,
  period: number,
  seed: number,
): { near: number; gap: number; id: number } {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  let id = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const gx = wrapN(cx + i, period);
      const gy = wrapN(cy + j, period);
      const px = cx + i + hash(gx, gy, seed);
      const py = cy + j + hash(gx, gy, seed + 91);
      const d = Math.hypot(px - x, py - y);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = hash(gx, gy, seed + 7);
      } else if (d < d2) d2 = d;
    }
  return { near: d1, gap: d2 - d1, id };
}

/** 4x4 ordered dither threshold in [0, 1). */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const dither = (x: number, y: number): number => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
