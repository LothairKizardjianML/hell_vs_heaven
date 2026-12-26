import type { Tones } from '../art/carve';
import { makeCanvas, mix } from '../art/pixels';
import url from './rock.webp';

export type G = CanvasRenderingContext2D;

/** Side of the picture of rock in pixels. It repeats on every side. */
const SIDE = 512;
let grain: Uint8ClampedArray | null = null;
const cut = new Map<string, HTMLCanvasElement>();

/** Reads the grain that all stone and wood is made of. The game waits for it before it starts. */
export async function loadRock(): Promise<void> {
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = makeCanvas(SIDE, SIDE);
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, SIDE, SIDE);
    grain = g.getImageData(0, 0, SIDE, SIDE).data;
    cut.clear();
  } catch {
    // Without it everything is made of a plainer stone.
  }
}

/** A sheet of some material: the grain of rock in its tones, from `lo` for hollows to `hi`. */
export function sheetOf(t: Tones, lo: number, hi: number): HTMLCanvasElement {
  const key = `${t.join()}|${lo}|${hi}`;
  let c = cut.get(key);
  if (c) return c;
  c = makeCanvas(SIDE, SIDE);
  const g = c.getContext('2d')!;
  const img = g.createImageData(SIDE, SIDE);
  const out = new Uint32Array(img.data.buffer);
  const ramp = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    const v = Math.max(0, Math.min(4.999, lo + ((hi - lo) * i) / 255));
    const k = Math.floor(v);
    const q = mix(t[k], t[k + 1], v - k);
    ramp[i] = (0xff000000 | ((q & 255) << 16) | (q & 0xff00) | (q >> 16)) >>> 0;
  }
  for (let i = 0; i < out.length; i++) out[i] = ramp[grain ? grain[i * 4] : 128];
  g.putImageData(img, 0, 0);
  cut.set(key, c);
  return c;
}

/** Fills with a material. Its grain is `size` units wide, and may be drawn out like that of wood. */
export function lay(
  g: G,
  c: HTMLCanvasElement,
  x: number,
  y: number,
  size = 150,
  long = 1,
): CanvasPattern {
  const p = g.createPattern(c, 'repeat')!;
  const k = size / SIDE;
  p.setTransform(new DOMMatrix([k * long, 0, 0, k, x, y]));
  return p;
}
