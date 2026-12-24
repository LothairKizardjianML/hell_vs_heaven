import { wordPixels } from './font';
import { dither, fbm, noise } from './noise';
import { Pix, mix } from './pixels';
import type { Faction } from '../content/factions';

type Mask = { w: number; h: number; on: (x: number, y: number) => boolean };

/** Doubles a shape while rounding its corners (the Scale2x rule). */
function twice(m: Mask): Mask {
  const w = m.w * 2;
  const h = m.h * 2;
  const bits = new Uint8Array(w * h);
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++) {
      const p = m.on(x, y);
      const a = m.on(x, y - 1);
      const b = m.on(x + 1, y);
      const c = m.on(x - 1, y);
      const d = m.on(x, y + 1);
      const put = (i: number, j: number, v: boolean): void => {
        bits[(y * 2 + j) * w + x * 2 + i] = v ? 1 : 0;
      };
      put(0, 0, c === a && c !== d && a !== b ? a : p);
      put(1, 0, a === b && a !== c && b !== d ? b : p);
      put(0, 1, d === c && d !== b && c !== a ? c : p);
      put(1, 1, b === d && b !== a && d !== c ? d : p);
    }
  return { w, h, on: (x, y) => x >= 0 && y >= 0 && x < w && y < h && bits[y * w + x] === 1 };
}

const cache = new Map<string, HTMLCanvasElement>();

/** A word in the title lettering: burning for Hell, gilded for Heaven. */
export function logo(word: string, side: Faction, doublings = 3): HTMLCanvasElement {
  const key = word + side + doublings;
  const known = cache.get(key);
  if (known) return known;
  let m: Mask = wordPixels(word);
  for (let i = 0; i < doublings; i++) m = twice(m);
  const pad = 14;
  const p = new Pix(m.w + pad * 2, m.h + pad * 2);
  const tones =
    side === 'hell'
      ? [0xfff0a0, 0xffc040, 0xff8428, 0xe8401c, 0xa01c1c, 0x5c1020]
      : [0xffffff, 0xfff6d0, 0xffe48a, 0xf6c044, 0xd8902c, 0xa8641c];

  if (side === 'hell')
    for (let x = 0; x < m.w; x++) {
      // Flames rise from every upper edge.
      for (let y = 0; y < m.h; y++) {
        if (!m.on(x, y) || m.on(x, y - 1)) continue;
        const h = Math.pow(noise(x / 3.2, y, 4096, 6), 2) * 13;
        for (let j = 1; j < h; j++)
          if (!m.on(x, y - j))
            p.set(
              x + pad,
              y + pad - j,
              j < h * 0.35 ? 0xffc040 : j < h * 0.7 ? 0xff7a20 : 0xc02a10,
            );
      }
    }
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++) {
      if (!m.on(x, y)) continue;
      const v =
        (y / m.h) * 4.6 + (dither(x, y) - 0.5) * 0.9 + (fbm(x / 9, y / 9, 512, 4) - 0.5) * 1.6;
      let c = tones[Math.max(0, Math.min(5, Math.round(v)))];
      if (!m.on(x - 1, y - 1) || !m.on(x, y - 1)) c = mix(c, 0xffffff, 0.65);
      else if (!m.on(x + 1, y + 1) || !m.on(x, y + 1))
        c = mix(c, side === 'hell' ? 0x300810 : 0x7a4010, 0.55);
      if (side === 'hell' && Math.abs(fbm(x / 14, y / 14, 512, 12) - 0.5) < 0.012) c = 0x3a0c14;
      p.set(x + pad, y + pad, c);
    }
  p.outline(side === 'hell' ? 0x20060c : 0x4a2c10);
  p.outline(side === 'hell' ? 0x20060c : 0x4a2c10);
  const el = p.canvas();
  cache.set(key, el);
  return el;
}
