import { dither, fbm } from './noise';
import { Pix, mix } from './pixels';

/**
 * Roman capitals written with a broad pen: strokes are thick going down and thin going across.
 * Coordinates run from 0 at the top of a letter to 10 at its foot.
 */
interface Letter {
  w: number;
  /** Straight strokes, as `x,y x,y ...`. */
  l?: string[];
  /** Curved strokes through the given points. */
  c?: string[];
  /** Stroke ends that carry a serif. */
  f?: string;
}

const RING = '4.4,.1 1.8,1.4 .9,5 1.8,8.6 4.4,9.9 7,8.6 7.9,5 7,1.4 4.4,.1';
const LETTERS: Record<string, Letter> = {
  A: { w: 8, l: ['.7,10 4,0', '4,0 7.3,10', '1.9,6.6 6.1,6.6'], f: '.7,10 7.3,10' },
  B: {
    w: 6.6,
    l: ['1.2,0 1.2,10'],
    c: ['1.2,0 3.6,0 5.1,2.3 3.6,4.7 1.2,4.7', '1.2,4.7 4,4.7 5.8,7.3 4,10 1.2,10'],
    f: '1.2,0 1.2,10',
  },
  C: { w: 8, l: ['7,.3 7,2.6'], c: ['7,2 5.4,.3 3.6,.4 1.6,2 .9,5 1.6,8 3.7,9.7 5.7,9.6 7.2,8'] },
  D: {
    w: 8.4,
    l: ['1.2,0 1.2,10'],
    c: ['1.2,0 4,0 6.6,1.6 7.5,5 6.6,8.4 4,10 1.2,10'],
    f: '1.2,0 1.2,10',
  },
  E: {
    w: 6.2,
    l: [
      '1.2,0 1.2,10',
      '1.2,0 5.3,0',
      '5.3,0 5.3,1.7',
      '1.2,4.8 4.4,4.8',
      '1.2,10 5.6,10',
      '5.6,10 5.6,8.2',
    ],
    f: '1.2,0 1.2,10',
  },
  F: {
    w: 5.9,
    l: ['1.2,0 1.2,10', '1.2,0 5.3,0', '5.3,0 5.3,1.7', '1.2,4.8 4.4,4.8'],
    f: '1.2,0 1.2,10',
  },
  G: {
    w: 8.4,
    l: ['7,.3 7,2.6', '7.2,9.8 7.2,5.8'],
    c: ['7,2 5.4,.3 3.6,.4 1.6,2 .9,5 1.6,8 3.7,9.7 5.7,9.7 7.2,8.8'],
    f: '7.2,5.8',
  },
  H: { w: 8.2, l: ['1.2,0 1.2,10', '7,0 7,10', '1.2,4.9 7,4.9'], f: '1.2,0 1.2,10 7,0 7,10' },
  I: { w: 2.6, l: ['1.3,0 1.3,10'], f: '1.3,0 1.3,10' },
  J: { w: 4, c: ['2.8,0 2.8,5 2.7,8.6 1.8,10.6 .3,11'], f: '2.8,0' },
  K: {
    w: 7.4,
    l: ['1.2,0 1.2,10', '6.2,0 1.2,5.6', '2.8,4 6.8,10'],
    f: '1.2,0 1.2,10 6.2,0 6.8,10',
  },
  L: { w: 5.9, l: ['1.2,0 1.2,10', '1.2,10 5.5,10', '5.5,10 5.5,8.1'], f: '1.2,0 1.2,10' },
  M: {
    w: 10,
    l: ['1.1,10 1.8,0', '1.8,0 5,8.8', '5,8.8 8.2,0', '8.2,0 8.9,10'],
    f: '1.1,10 8.9,10 1.6,0 8.4,0',
  },
  N: { w: 8.6, l: ['1.2,10 1.2,0', '1.2,0 7.4,10', '7.4,10 7.4,0'], f: '1.2,10 1,0 7.4,0' },
  O: { w: 8.8, c: [RING] },
  P: { w: 6.4, l: ['1.2,0 1.2,10'], c: ['1.2,0 4,0 5.7,2.6 4,5.2 1.2,5.2'], f: '1.2,0 1.2,10' },
  Q: { w: 8.8, c: [RING, '4.4,9.6 6.4,11 8.8,11.3'] },
  R: {
    w: 7.2,
    l: ['1.2,0 1.2,10', '3.4,5.2 6.7,10'],
    c: ['1.2,0 4,0 5.7,2.6 4,5.2 1.2,5.2'],
    f: '1.2,0 1.2,10 6.7,10',
  },
  S: {
    w: 6.2,
    l: ['5.3,.4 5.3,2.4', '.9,7.7 .9,9.7'],
    c: ['5.3,1.8 3.4,.2 1.4,1.1 1.2,3 3,4.7 4.9,6.3 5,8.6 3.1,9.9 .9,8.4'],
  },
  T: { w: 7.6, l: ['.6,0 7,0', '3.8,0 3.8,10', '.6,0 .6,1.7', '7,0 7,1.7'], f: '3.8,10' },
  U: { w: 8, c: ['1.2,0 1.2,3 1.3,7 2.4,9.4 4.1,9.9 5.8,9.4 6.8,7 6.9,3 6.9,0'], f: '1.2,0 6.9,0' },
  V: { w: 7.8, l: ['.7,0 4,10', '4,10 7.1,0'], f: '.7,0 7.1,0' },
  W: {
    w: 11,
    l: ['.7,0 3.4,10', '3.4,10 5.6,1', '5.6,1 7.9,10', '7.9,10 10.4,0'],
    f: '.7,0 10.4,0',
  },
  X: { w: 7.6, l: ['1,0 6.7,10', '6.5,0 .9,10'], f: '1,0 6.7,10 6.5,0 .9,10' },
  Y: { w: 7.4, l: ['.8,0 3.7,5.2', '6.6,0 3.7,5.2', '3.7,5.2 3.7,10'], f: '.8,0 6.6,0 3.7,10' },
  Z: { w: 6.8, l: ['.9,0 6,0', '6,0 .8,10', '.8,10 6.1,10', '.9,0 .9,1.7', '6.1,10 6.1,8.2'] },
  '0': { w: 6.8, c: ['3.4,.1 1.5,1.6 .9,5 1.5,8.4 3.4,9.9 5.3,8.4 5.9,5 5.3,1.6 3.4,.1'] },
  '1': { w: 4, l: ['2.2,0 2.2,10', '2.2,0 .8,1.4'], f: '2.2,10' },
  '2': {
    w: 6.4,
    l: ['.9,10 5.7,10', '5.7,10 5.7,8.4'],
    c: ['1,2.2 2.4,.2 4.4,.6 5.1,2.8 3.8,6 .9,10'],
  },
  '3': {
    w: 6.2,
    c: ['1,1.4 2.7,.1 4.6,1 4.6,3.4 2.4,4.7', '2.4,4.7 4.8,5.4 5.3,7.8 3.6,9.8 .9,9'],
  },
  '4': { w: 6.6, l: ['4.4,0 4.4,10', '4.4,0 .7,7', '.7,7 6,7'], f: '4.4,10' },
  '5': { w: 6.2, l: ['1.5,0 5.1,0', '1.5,0 1.3,4.4'], c: ['1.3,4.4 3.6,4 5.3,6.6 3.8,9.5 .9,9.4'] },
  '6': { w: 6.4, c: ['5,.4 2.4,2 .9,6 2,9.4 4.2,9.7 5.4,7.4 4.2,4.8 2,5 1,7'] },
  '7': { w: 6, l: ['.8,0 5.4,0', '5.4,0 2.2,10', '.8,0 .8,1.7'] },
  '8': {
    w: 6.4,
    c: ['3.2,.1 1.4,1.2 1.6,3.4 4.4,5.6 5.3,7.8 3.2,9.9 1.1,7.8 2,5.5 4.6,3.4 4.8,1.2 3.2,.1'],
  },
  '9': { w: 6.4, c: ['1.4,9.6 4,8 5.5,4 4.4,.6 2.2,.3 1,2.6 2.2,5.2 4.4,5 5.4,3'] },
  "'": { w: 2.2, l: ['1.1,0 1.1,2.2'] },
  '!': { w: 2.6, l: ['1.3,0 1.3,6.6', '1.3,9.6 1.3,9.9'] },
  '.': { w: 2.4, l: ['1.1,9.6 1.1,9.9'] },
  ',': { w: 2.4, l: ['1.2,9.4 .7,11.2'] },
  ':': { w: 2.6, l: ['1.3,3.6 1.3,3.9', '1.3,8.6 1.3,8.9'] },
  '-': { w: 4, l: ['.6,5.6 3.4,5.6'] },
  '?': { w: 5.4, l: ['2.5,9.6 2.5,9.9'], c: ['.8,1.8 2.4,.1 4.4,1.2 4.2,3.4 2.5,5.2 2.5,7'] },
};

type Pt = [number, number];
const points = (s: string): Pt[] => s.split(' ').map((p) => p.split(',').map(Number) as Pt);

/** Fills in a smooth line through a few points. */
function curve(p: Pt[]): Pt[] {
  const out: Pt[] = [];
  const closed = p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1];
  const n = p.length;
  for (let i = 0; i < n - 1; i++) {
    const a = p[i - 1] ?? (closed ? p[n - 2] : p[0]);
    const d = p[i + 2] ?? (closed ? p[1] : p[n - 1]);
    for (let k = 0; k < 12; k++) {
      const t = k / 12;
      out.push(
        [0, 1].map((j) => {
          const [q, r, s, u] = [a[j], p[i][j], p[i + 1][j], d[j]];
          const cubic = -q + 3 * r - 3 * s + u;
          return (
            0.5 * (2 * r + (s - q) * t + (2 * q - 5 * r + 4 * s - u) * t * t + cubic * t * t * t)
          );
        }) as Pt,
      );
    }
  }
  out.push(p[n - 1]);
  return out;
}

export const hasSerif = (str: string): boolean =>
  [...str.toUpperCase()].every((c) => c === ' ' || c in LETTERS);

/** Slope of the pen's edge. */
const NIB = 0.16;
const GAP = 1.6;
const SPACE = 4.4;

export function serifWidth(str: string, size: number): number {
  let w = -GAP;
  for (const c of str.toUpperCase()) w += (c === ' ' ? SPACE : LETTERS[c].w) + GAP;
  return Math.max(0, Math.ceil((w * size) / 10));
}

/** Room left around the letters in the picture. */
export const SERIF_PAD = 6;
const cache = new Map<string, HTMLCanvasElement>();

/** A line of capitals `size` pixels tall, worn like cut metal. `edge` null leaves out the outline. */
export function serif(
  str: string,
  size: number,
  color: number,
  edge: number | null = 0x0c0908,
): HTMLCanvasElement {
  const key = `${str}|${size}|${color}|${edge}`;
  const known = cache.get(key);
  if (known) return known;
  if (cache.size > 200) cache.clear();
  const u = size / 10;
  const p = new Pix(serifWidth(str, size) + SERIF_PAD * 2, Math.ceil(size * 1.15) + SERIF_PAD * 2);
  const wide = size * 0.13;
  const thin = Math.max(0.5, size * 0.016);
  const tone = (x: number, y: number): number => {
    const k = (y - SERIF_PAD) / size + (dither(x, y) - 0.5) * 0.16;
    const wear = size > 20 ? (fbm(x / 7, y / 7, 512, 9) - 0.5) * 0.7 : 0;
    const v = Math.max(0, Math.min(1, k + wear));
    return v < 0.4 ? mix(color, 0xfff8e0, 0.5 - v) : mix(color, 0x2c1a10, (v - 0.4) * 0.7);
  };
  let left = SERIF_PAD;
  const dot = (x: number, y: number, r: number): void => {
    const r2 = Math.max(0.6, r) ** 2;
    for (let j = Math.floor(y - r); j <= y + r; j++)
      for (let i = Math.floor(x - r); i <= x + r; i++) {
        // Strokes pass over most points many times, and a point's colour never changes.
        if ((i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2 > r2 || p.filled(i, j)) continue;
        p.set(i, j, tone(i, j));
      }
  };
  /** Drags the pen, which is held at a slight angle, along a line. */
  const stroke = (line: Pt[]): void => {
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1];
      const [bx, by] = line[i];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * u * 2));
      for (let s = 0; s <= steps; s++) {
        const k = s / steps;
        const x = left + (ax + (bx - ax) * k) * u;
        const y = SERIF_PAD + (ay + (by - ay) * k) * u;
        // The nib is a short flat edge, so strokes end square and swell in curves.
        for (let q = -wide / 2; q <= wide / 2; q += 0.5) dot(x + q, y - q * NIB, thin);
      }
    }
  };
  for (const c of str.toUpperCase()) {
    const m = LETTERS[c];
    if (!m) {
      left += (SPACE + GAP) * u;
      continue;
    }
    for (const s of m.l ?? []) stroke(points(s));
    for (const s of m.c ?? []) stroke(curve(points(s)));
    if (m.f)
      for (const [x, y] of points(m.f)) {
        const half = Math.max(2, size * 0.13);
        const yy = Math.round(SERIF_PAD + y * u + (y > 5 ? -0.5 : 0));
        for (let i = -half; i <= half; i++) {
          const px = Math.round(left + x * u + i);
          p.set(px, yy, tone(px, yy));
          // The foot swells where it meets the stem.
          if (size > 24 && Math.abs(i) < half * 0.7) {
            const inner = yy + (y > 5 ? -1 : 1);
            p.set(px, inner, tone(px, inner));
          }
        }
      }
    left += (m.w + GAP) * u;
  }
  if (edge !== null) p.outline(edge);
  const el = p.canvas();
  cache.set(key, el);
  return el;
}
