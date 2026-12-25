import { MARKED, MARKS, SHEET } from './letters';
import { DENSITY, makeCanvas } from './pixels';
import { TITLE_PAD, hasTitle, title, titleWidth } from './titles';

/** Sizes here are in the pixels the letters are drawn in, half a unit each, until they leave the file. */
const PX = 0.5;
/** Screen pixels to one of those: corners are rounded off in between. */
const UPON = 2;
const SPACE = 4;
/** Room above and below the capitals in a drawn line, for its outline, accents and tails. */
const [UP, DOWN] = [2, 21];

/** From the top of one line to the next, in units. */
export const LINE = 11;

interface Glyph {
  w: number;
  px: [number, number][];
}

const glyphs = new Map<string, Glyph>();
const dotsOf = (rows: readonly string[], top: number, dx = 0): [number, number][] =>
  rows.flatMap((row, y) =>
    [...row].flatMap((c, x) => (c === '#' ? [[x + dx, y + top] as [number, number]] : [])),
  );

for (const block of SHEET.trim().split('\n\n')) {
  const [head, ...rows] = block.split('\n').map((l) => l.split(' '));
  const [top, ...names] = head;
  names.forEach((c, i) => {
    const px = dotsOf(
      rows.map((r) => r[i]),
      Number(top),
    );
    glyphs.set(c, { w: rows[0][i].length, px });
  });
}
for (const [c, [letter, mark]] of Object.entries(MARKED)) {
  const base = glyphs.get(letter)!;
  const [top, ...rows] = MARKS[mark];
  const dx = Math.round((base.w - rows[0].length) / 2);
  glyphs.set(c, { w: base.w, px: [...base.px, ...dotsOf(rows, top, dx)] });
}

const glyph = (c: string): Glyph =>
  glyphs.get(c) ?? glyphs.get(c.toUpperCase()) ?? glyphs.get('?')!;

/** Whether the typeface has a character, as it stands. */
export const hasGlyph = (c: string): boolean => glyphs.has(c);

const pixels = (text: string): number => {
  let w = 0;
  for (const c of text) w += (c === ' ' ? SPACE : glyph(c).w) + 1;
  return Math.max(0, w - 1);
};

/** Width of a line in units. */
export const measure = (text: string): number => pixels(text) * PX;

/** Splits text into lines no wider than `width`. */
export function wrap(text: string, width: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > width) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

const cache = new Map<string, HTMLCanvasElement>();
/** The outline: how far it reaches each way, darker below, and how strong it is there. */
const RIM: readonly (readonly [dx: number, dy: number, k: number])[] = [
  [-1, 0, 1],
  [1, 0, 1],
  [0, -1, 1],
  [0, 1, 1],
  [-2, 0, 0.7],
  [2, 0, 0.7],
  [0, -2, 0.7],
  [0, 2, 0.95],
  [-1, 2, 0.8],
  [1, 2, 0.8],
  [-1, -1, 0.8],
  [1, -1, 0.8],
  [0, 3, 0.7],
  [0, 4, 0.4],
];

/** One line of text with room for its outline: two pixels to each side, and more below. */
function render(text: string, color: number, edge: number | null): HTMLCanvasElement {
  const key = `${text}|${color}|${edge}`;
  const known = cache.get(key);
  if (known) return known;
  if (cache.size > 500) cache.clear();
  const [w, h] = [pixels(text) + 4, UP + DOWN];
  const ink = new Float32Array(w * h);
  let left = 2;
  for (const c of text) {
    if (c === ' ') {
      left += SPACE + 1;
      continue;
    }
    const { w: wide, px } = glyph(c);
    for (const [gx, gy] of px) if (UP + gy >= 0 && UP + gy < h) ink[(UP + gy) * w + left + gx] = 1;
    left += wide + 1;
  }
  const [bw, bh] = [w * UPON, h * UPON];
  const at = (x: number, y: number): number =>
    x < 0 || y < 0 || x >= w || y >= h ? 0 : ink[y * w + x];
  // How much of a letter covers each pixel: between two drawn ones the edge runs smoothly.
  const cover = new Float32Array(bw * bh);
  for (let y = 0; y < bh; y++)
    for (let x = 0; x < bw; x++) {
      const [u, v] = [(x + 0.5) / UPON - 0.5, (y + 0.5) / UPON - 0.5];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [fx, fy] = [u - i, v - j];
      const c =
        (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) +
        (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
      cover[y * bw + x] = Math.max(0, Math.min(1, (c - 0.26) / 0.42));
    }
  const el = makeCanvas(bw, bh);
  const g = el.getContext('2d')!;
  const img = g.createImageData(bw, bh);
  const [r1, g1, b1] = [color >> 16, (color >> 8) & 255, color & 255];
  const [r0, g0, b0] = [(edge ?? 0) >> 16, ((edge ?? 0) >> 8) & 255, (edge ?? 0) & 255];
  for (let y = 0, i = 0; y < bh; y++)
    for (let x = 0; x < bw; x++, i++) {
      const a = cover[i];
      let e = 0;
      if (edge !== null && a < 1)
        for (const [dx, dy, k] of RIM) {
          const [px, py] = [x - dx, y - dy];
          if (px >= 0 && py >= 0 && px < bw && py < bh) e = Math.max(e, cover[py * bw + px] * k);
        }
      const all = a + e * (1 - a);
      if (all <= 0) continue;
      // Lit from above, like letters cut in metal.
      const lit = 1.06 - 0.2 * Math.max(0, Math.min(1, (y / UPON - UP) / 14));
      const mix = (hi: number, lo: number): number =>
        Math.min(255, (hi * lit * a + lo * e * (1 - a)) / all);
      img.data[i * 4] = mix(r1, r0);
      img.data[i * 4 + 1] = mix(g1, g0);
      img.data[i * 4 + 2] = mix(b1, b0);
      img.data[i * 4 + 3] = all * 255;
    }
  g.putImageData(img, 0, 0);
  cache.set(key, el);
  return el;
}

export interface TextStyle {
  color?: number;
  /** Outline colour, or null for none. */
  edge?: number | null;
  align?: 'left' | 'center' | 'right';
  /** 1 for reading. From 2 on, text is lettered in carved capitals 7 units tall for each step. */
  scale?: number;
  alpha?: number;
}

/** Keeps a place on the grid of pixels. */
const snap = (v: number): number => Math.round(v * DENSITY) / DENSITY;

/** Draws one line of text. `y` is the top of the capitals. */
export function text(
  g: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  style: TextStyle = {},
): void {
  const { color = 0xffffff, edge = 0x0c0908, align = 'left', scale = 1, alpha = 1 } = style;
  if (!str || alpha <= 0) return;
  const large = scale >= 1.5 && hasTitle(str);
  // Letters are cut anew for each size, in steps, and never stretched.
  const size = Math.round(scale * 2) * 3.5;
  const img = large ? title(str, size, color, edge) : render(str, color, edge);
  const k = large ? 1 : Math.max(1, Math.round(scale));
  const w = large ? titleWidth(str, size) : measure(str) * k;
  const [px, py] = large ? [TITLE_PAD, TITLE_PAD] : [2 * PX * k, UP * PX * k];
  const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const old = g.globalAlpha;
  g.globalAlpha = old * Math.min(1, alpha);
  const unit = large ? 1 / DENSITY : (PX / UPON) * k;
  g.drawImage(img, snap(left - px), snap(y - py), img.width * unit, img.height * unit);
  g.globalAlpha = old;
}

/** Room that a paragraph takes up at its usual size. */
export const tall = (str: string, width: number): number => wrap(str, width).length * LINE;

export function paragraph(
  g: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  width: number,
  style: TextStyle = {},
): number {
  const lines = wrap(str, width / (style.scale ?? 1));
  lines.forEach((l, i) => text(g, l, x, y + i * LINE * (style.scale ?? 1), style));
  return lines.length * LINE * (style.scale ?? 1);
}
