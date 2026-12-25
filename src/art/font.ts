import { MARKED, MARKS, SHEET } from './letters';
import { DENSITY, makeCanvas } from './pixels';
import { TITLE_PAD, hasTitle, title, titleWidth } from './titles';

/** Sizes here are in pixels, half a unit each, until they leave the file. */
const PX = 1 / DENSITY;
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
const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** One line of text with room for its outline: one pixel all around, and a second one below. */
function render(text: string, color: number, edge: number | null): HTMLCanvasElement {
  const key = `${text}|${color}|${edge}`;
  const known = cache.get(key);
  if (known) return known;
  if (cache.size > 900) cache.clear();
  const el = makeCanvas(pixels(text) + 2, UP + DOWN);
  const g = el.getContext('2d')!;
  const lay = (dx: number, dy: number): void => {
    let x = 1 + dx;
    for (const c of text) {
      if (c === ' ') {
        x += SPACE + 1;
        continue;
      }
      const { w, px } = glyph(c);
      for (const [gx, gy] of px) g.fillRect(x + gx, UP + gy + dy, 1, 1);
      x += w + 1;
    }
  };
  if (edge !== null) {
    g.fillStyle = css(edge);
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [1, 1],
      [-1, 1],
      [0, 2],
    ])
      lay(dx, dy);
  }
  g.fillStyle = css(color);
  lay(0, 0);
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
  const [px, py] = large ? [TITLE_PAD, TITLE_PAD] : [PX * k, UP * PX * k];
  const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const old = g.globalAlpha;
  g.globalAlpha = old * Math.min(1, alpha);
  g.drawImage(img, snap(left - px), snap(y - py), img.width * PX * k, img.height * PX * k);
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
