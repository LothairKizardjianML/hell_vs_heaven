import { Pix } from './pixels';
import { SERIF_PAD, hasSerif, serif, serifWidth } from './serif';

/**
 * A 5x7 typeface. Each character is one row of five pixels written as a base-32
 * digit, top to bottom. Letters that hang below the line have up to nine rows.
 */
const GLYPHS: Record<string, string> = {
  A: 'EHHVHHH',
  B: 'UHHUHHU',
  C: 'EHGGGHE',
  D: 'UHHHHHU',
  E: 'VGGUGGV',
  F: 'VGGUGGG',
  G: 'EHGNHHE',
  H: 'HHHVHHH',
  I: 'S88888S',
  J: '72222IC',
  K: 'HIKOKIH',
  L: 'GGGGGGV',
  M: 'HRLLHHH',
  N: 'HPLJHHH',
  O: 'EHHHHHE',
  P: 'UHHUGGG',
  Q: 'EHHHLID',
  R: 'UHHUKIH',
  S: 'FGGE11U',
  T: 'V444444',
  U: 'HHHHHHE',
  V: 'HHHHHA4',
  W: 'HHHLLLA',
  X: 'HHA4AHH',
  Y: 'HHA4444',
  Z: 'V1248GV',
  a: '00E1FHF',
  b: 'GGUHHHU',
  c: '00EGGGE',
  d: '11FHHHF',
  e: '00EHVGE',
  f: '68S8888',
  g: '00FHHHF1E',
  h: 'GGUHHHH',
  i: 'G0GGGGG',
  j: '8088888G',
  k: 'GGIKOKI',
  l: 'GGGGGG8',
  m: '00QLLLL',
  n: '00UHHHH',
  o: '00EHHHE',
  p: '00UHHHUGG',
  q: '00FHHHF11',
  r: '00MOGGG',
  s: '00FGE1U',
  t: '88S8884',
  u: '00HHHHF',
  v: '00HHHA4',
  w: '00HHLLA',
  x: '00HA4AH',
  y: '00HHHHF1E',
  z: '00V248V',
  '0': 'EHJLPHE',
  '1': '4C4444E',
  '2': 'EH1248V',
  '3': 'V2421HE',
  '4': '26AIV22',
  '5': 'VGU11HE',
  '6': '68GUHHE',
  '7': 'V124888',
  '8': 'EHHEHHE',
  '9': 'EHHF12C',
  '.': '000000G',
  ',': '0000008G',
  '!': 'GGGGG0G',
  '?': 'EH12404',
  ':': '00G00G0',
  ';': '0080088G',
  "'": 'GG00000',
  '"': 'KK00000',
  '-': '000S000',
  '+': '044V440',
  '/': '11248GG',
  '%': 'PQ248BJ',
  '(': '8GGGGG8',
  ')': 'G88888G',
  '[': 'OGGGGGO',
  ']': 'O88888O',
  '=': '00S0S00',
  '*': '0LEVEL0',
  '#': 'AAVAVAA',
  '&': 'CIK8LID',
  '<': '248G842',
  '>': 'G84248G',
  '←': '048V840',
  '→': '042V240',
  '↑': '4EL4444',
  '↓': '4444LE4',
  '×': '00K8K00',
  '\\': 'GG84211',
  '^': '4AH0000',
  $: '4FKE5U4',
  '²': 'O8GO000',
  '`': 'G840000',
  '@': 'EHNLNGE',
  _: '000000V',
  '{': 'C88G88C',
  '}': 'O88488O',
  '|': 'GGGGGGG',
  '~': '009M000',
  // Letters and signs that have a key of their own on keyboards outside America.
  '§': 'EGEHE1E',
  '£': '698S88V',
  µ: '00HHHJTGG',
  '°': 'CIIC000',
  é: '24EHVGE',
  è: '84EHVGE',
  à: '84E1FHF',
  ù: '84HHHHF',
  ò: '84EHHHE',
  ç: '00EGGGE4C',
  ü: 'A0HHHHF',
  ö: 'A0EHHHE',
  ä: 'A0E1FHF',
  å: '4AE1FHF',
  ø: '00EJLPE',
  æ: '00Q5FKF',
  ñ: '9MUHHHH',
  ß: 'CIISHHM',
};

const SPACE = 3;
export const LINE = 10;
const rowsOf = (c: string): number[] => [...GLYPHS[c]].map((d) => parseInt(d, 32));

interface Glyph {
  w: number;
  px: [number, number][];
}

const glyphs = new Map<string, Glyph>();
for (const c of Object.keys(GLYPHS)) {
  const px: [number, number][] = [];
  rowsOf(c).forEach((bits, y) => {
    for (let x = 0; x < 5; x++) if (bits & (16 >> x)) px.push([x, y]);
  });
  glyphs.set(c, { w: Math.max(...px.map((p) => p[0])) + 1, px });
}

const glyph = (c: string): Glyph =>
  glyphs.get(c) ?? glyphs.get(c.toUpperCase()) ?? glyphs.get('?')!;

/** Whether the typeface has a character, as it stands. */
export const hasGlyph = (c: string): boolean => glyphs.has(c);

export function measure(text: string): number {
  let w = 0;
  for (const c of text) w += (c === ' ' ? SPACE : glyph(c).w) + 1;
  return Math.max(0, w - 1);
}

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

function render(text: string, color: number, edge: number | null): HTMLCanvasElement {
  const key = `${text}|${color}|${edge}`;
  const known = cache.get(key);
  if (known) return known;
  if (cache.size > 900) cache.clear();
  const p = new Pix(measure(text) + 2, 11);
  let x = 1;
  for (const c of text) {
    if (c === ' ') {
      x += SPACE + 1;
      continue;
    }
    const g = glyph(c);
    for (const [gx, gy] of g.px) p.set(x + gx, 1 + gy, color);
    x += g.w + 1;
  }
  if (edge !== null) p.outline(edge);
  const el = p.canvas();
  cache.set(key, el);
  return el;
}

export interface TextStyle {
  color?: number;
  /** Outline colour, or null for none. */
  edge?: number | null;
  align?: 'left' | 'center' | 'right';
  scale?: number;
  alpha?: number;
}

/** Draws one line of text. `y` is the top of the capitals. */
export function text(
  g: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  style: TextStyle = {},
): void {
  const { color = 0xffffff, edge = 0x0c0908, align = 'left', scale = 1, alpha = 1 } = style;
  if (!str) return;
  if (scale >= 2 && hasSerif(str)) {
    // Large text is lettered. Odd sizes, met while a word grows, stretch the nearest whole one.
    const size = Math.round(scale) * 7;
    const k = scale / Math.round(scale);
    const img = serif(str, size, color, edge);
    const w = serifWidth(str, size) * k;
    const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    const old = g.globalAlpha;
    g.globalAlpha = old * alpha;
    g.drawImage(
      img,
      Math.round(left - SERIF_PAD * k),
      Math.round(y - SERIF_PAD * k),
      img.width * k,
      img.height * k,
    );
    g.globalAlpha = old;
    return;
  }
  const img = render(str, color, edge);
  const w = measure(str) * scale;
  const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const old = g.globalAlpha;
  g.globalAlpha = old * alpha;
  g.drawImage(
    img,
    Math.round(left) - scale,
    Math.round(y) - scale,
    img.width * scale,
    img.height * scale,
  );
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
