import { fbm } from '../art/noise';
import { makeCanvas } from '../art/pixels';

const fogs = new Map<number, HTMLCanvasElement>();
/** Width and height of a bank of fog, in units. It repeats sideways. */
export const FOG = { w: 900, h: 170 } as const;

/** A bank of fog in one colour, thick in the middle and torn above and below. */
export function fog(color: number): HTMLCanvasElement {
  let c = fogs.get(color);
  if (c) return c;
  const [w, h] = [450, 85];
  c = makeCanvas(w, h);
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    const band = Math.sin(Math.PI * v) ** 1.4;
    for (let x = 0; x < w; x++) {
      const n = fbm((x / w) * 6, v * 2.4, 6, 77, 5);
      const i = (y * w + x) * 4;
      img.data[i] = (color >> 16) & 255;
      img.data[i + 1] = (color >> 8) & 255;
      img.data[i + 2] = color & 255;
      img.data[i + 3] = 255 * Math.max(0, Math.min(1, (n - 0.3) * 2.2)) * band;
    }
  }
  g.putImageData(img, 0, 0);
  fogs.set(color, c);
  return c;
}
