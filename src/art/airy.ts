import { fbm } from './noise';
import { makeCanvas, type Sprite } from './pixels';

let torn: HTMLCanvasElement | null = null;
/** Wisps that eat holes in smoke and flames. It repeats on every side. */
function wisps(): HTMLCanvasElement {
  if (torn) return torn;
  const n = 128;
  torn = makeCanvas(n, n);
  const g = torn.getContext('2d')!;
  const img = g.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const v = fbm((x / n) * 8, (y / n) * 8, 8, 41, 4);
      img.data[(y * n + x) * 4 + 3] = 255 * Math.max(0, Math.min(1, (v - 0.42) * 4));
    }
  g.putImageData(img, 0, 0);
  return torn;
}

/** A smaller copy, which turns soft when it is drawn large again. */
function small(img: HTMLCanvasElement, by: number): HTMLCanvasElement {
  const c = makeCanvas(
    Math.max(1, Math.ceil(img.width / by)),
    Math.max(1, Math.ceil(img.height / by)),
  );
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/**
 * Turns a picture made of flat shapes into fire, light or smoke: its shapes melt into each other,
 * wisps are torn out of it, and it glows past its edges. `soft` is how far things melt, in units.
 */
export function airy(s: Sprite, soft = 1, seed = 0): Sprite {
  const pad = Math.ceil(5 * soft * s.k);
  const wide = makeCanvas(s.img.width + pad * 2, s.img.height + pad * 2);
  const [w, h] = [wide.width, wide.height];
  wide.getContext('2d')!.drawImage(s.img, pad, pad);
  const near = small(wide, Math.max(1.5, 2.2 * soft * (s.k / 2)));
  const far = small(near, 3.4);
  const img = makeCanvas(w, h);
  const g = img.getContext('2d')!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.globalAlpha = 0.45;
  g.drawImage(far, 0, 0, w, h);
  g.globalAlpha = 0.8;
  g.drawImage(near, 0, 0, w, h);
  g.globalAlpha = 0.4;
  g.drawImage(wide, 0, 0);
  g.globalCompositeOperation = 'destination-out';
  g.globalAlpha = 0.5;
  const tear = g.createPattern(wisps(), 'repeat')!;
  const k = 0.5 * s.k * Math.max(0.5, soft);
  tear.setTransform(new DOMMatrix([k, 0, 0, k, seed * 23, -seed * 17]));
  g.fillStyle = tear;
  g.fillRect(0, 0, w, h);
  return { img, ox: s.ox + pad / s.k, oy: s.oy + pad / s.k, k: s.k };
}
