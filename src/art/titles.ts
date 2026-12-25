import { Slab, shape, type Tones } from './carve';
import { dice } from './paint';
import { mix } from './pixels';

/**
 * Capitals for titles, cut like an inscription: each stroke slopes up to a crest, so that it has a
 * lit side and a dark one. Every letter is a few outlines on a square 10 units tall.
 */
interface Letter {
  w: number;
  cuts: string[];
}

/** An upright stroke with its feet. The four numbers are how far the feet reach out. */
function stem(x: number, feet = [1, 1, 1, 1], y0 = 0, y1 = 10): string {
  const s = 0.82;
  const end = (y: number, d: number, l: number, r: number): string[] => {
    const left = l
      ? `${x - s},${y + d * 1.7} ~${x - s - 0.05},${y + d * 0.5} ${x - s - l},${y + d * 0.35} ${x - s - l},${y}`
      : `${x - s},${y}`;
    const right = r
      ? `${x + s + r},${y} ${x + s + r},${y + d * 0.35} ~${x + s + 0.05},${y + d * 0.5} ${x + s},${y + d * 1.7}`
      : `${x + s},${y}`;
    return [left, right];
  };
  const [tl, tr] = end(y0, 1, feet[0], feet[1]);
  const [bl, br] = end(y1, -1, feet[2], feet[3]);
  const back = (q: string): string => q.split(' ').reverse().join(' ');
  return `${tl} ${tr} ${x + s * 0.88},${(y0 + y1) / 2} ${back(br)} ${back(bl)} ${x - s * 0.88},${(y0 + y1) / 2}`;
}

/** A leaning stroke, cut level at both ends. */
const lean = (x0: number, y0: number, x1: number, y1: number, w: number): string =>
  `${x0 - w / 2},${y0} ${x0 + w / 2},${y0} ${x1 + w / 2},${y1} ${x1 - w / 2},${y1}`;

/** The foot of a leaning stroke, or its head when `d` is 1. */
const foot = (x: number, l = 1.5, r = 1.5, y = 10, d = -1): string =>
  `${x - l},${y} ${x + r},${y} ${x + r},${y + d * 0.35} ~${x + 0.5},${y + d * 0.5} ${x + 0.35},${y + d * 1.3} ${x - 0.35},${y + d * 1.3} ~${x - 0.5},${y + d * 0.5} ${x - l},${y + d * 0.35}`;
const head = (x: number, l = 1.5, r = 1.5): string => foot(x, l, r, 0, 1);

const THICK = 1.85;
const THIN = 0.8;
const bar = (x0: number, x1: number, y: number): string =>
  `${x0},${y - 0.3} ${x1},${y - 0.3} ${x1},${y + 0.3} ${x0},${y + 0.3}`;
const gem = (x: number, y: number): string =>
  `${x},${y - 1.05} ${x + 0.95},${y} ${x},${y + 1.05} ${x - 0.95},${y}`;

const TOP_ARM = '2.4,0 6.6,0 6.9,2.4 6.5,2.4 ~6.2,.7 5,.6 2.4,.6';
const LOW_ARM = '2.4,9.4 5.2,9.4 ~6.6,9.3 7,7.4 7.4,7.4 7,10 2.4,10';
const MID_ARM = '2.4,4.55 4.7,4.55 5.1,3.5 5.5,3.5 5.5,6.2 5.1,6.2 4.7,5.15 2.4,5.15';
const BOWL =
  '2.4,0 4.2,0 ~7.2,.1 7.2,2.8 ~7.2,5.5 4.1,5.65 2.4,5.65 2.4,5.05 3.9,5.05 ~5.4,4.9 5.4,2.8 ~5.4,.7 3.9,.6 2.4,.6';
const RING = [
  '5,-.2 ~.6,-.2 .6,5 ~.6,10.2 5,10.2 5,9.6 ~2.5,9.6 2.5,5 ~2.5,.4 5,.4',
  '5,-.2 ~9.4,-.2 9.4,5 ~9.4,10.2 5,10.2 5,9.6 ~7.5,9.6 7.5,5 ~7.5,.4 5,.4',
];
const SIX = [
  '6,-.1 6.1,.4 ~2.3,1.7 2.3,6.2 ~2.3,9.5 3.8,9.5 3.8,10.1 ~.5,10 .5,6 ~.6,1 6,-.1',
  '3.8,10.1 ~7,10 7,6.9 ~7,3.8 4.2,3.7 ~2.9,3.7 2,4.9 2.2,5.6 ~2.7,4.4 3.6,4.4 ~5.2,4.5 5.2,7 ~5.2,9.4 3.8,9.5',
];
/** An outline turned upside down in a letter of some width. */
const turned = (o: string, w: number): string =>
  o
    .split(' ')
    .map((q) => {
      const [x, y] = q.replace('~', '').split(',').map(Number);
      return `${q[0] === '~' ? '~' : ''}${w - x},${10 - y}`;
    })
    .join(' ');

const LETTERS: Record<string, Letter> = {
  A: {
    w: 9.6,
    cuts: [
      foot(1.4, 1.2, 1.3),
      foot(8, 1.6, 1.4),
      lean(4.5, 0, 1.4, 10, THIN),
      bar(2.6, 6.6, 6.7),
      lean(4.5, -0.3, 8, 10, THICK),
    ],
  },
  B: {
    w: 8,
    cuts: [
      '2.4,0 4.1,0 ~6.6,.1 6.6,2.5 ~6.6,4.9 3.8,5 2.4,5 2.4,4.4 3.6,4.4 ~4.9,4.3 4.9,2.5 ~4.9,.7 3.8,.6 2.4,.6',
      '2.4,4.5 4.2,4.5 ~7.4,4.7 7.4,7.3 ~7.4,10 4.2,10 2.4,10 2.4,9.4 3.9,9.4 ~5.6,9.3 5.6,7.3 ~5.6,5.2 3.9,5.1 2.4,5.1',
      stem(1.9, [1, 0, 1, 0]),
    ],
  },
  C: {
    w: 9,
    cuts: [
      '8.3,3 7.9,3 ~7.2,.6 5.2,.45 ~2.6,.6 2.6,5 ~2.6,9.4 5.4,9.5 ~7.3,9.4 8.2,7.5 8.6,7.7 ~7.6,10.2 5.1,10.2 ~.7,10.1 .7,5 ~.7,-.2 5.1,-.2 ~6.8,-.2 7.6,.5 7.9,-.2 8.3,-.2',
    ],
  },
  D: {
    w: 9.8,
    cuts: [
      '2.4,0 4.4,0 ~9.2,.2 9.2,5 ~9.2,9.8 4.4,10 2.4,10 2.4,9.4 4.2,9.4 ~7.3,9.2 7.3,5 ~7.3,.8 4.2,.6 2.4,.6',
      stem(1.9, [1, 0, 1, 0]),
    ],
  },
  E: { w: 7.9, cuts: [TOP_ARM, MID_ARM, LOW_ARM, stem(1.9, [1, 0, 1, 0])] },
  F: { w: 7.3, cuts: [TOP_ARM, MID_ARM, stem(1.9, [1, 0, 1, 1.1])] },
  G: {
    w: 9.9,
    cuts: [
      '8.3,3 7.9,3 ~7.2,.6 5.2,.45 ~2.6,.6 2.6,5 ~2.6,9.4 5.4,9.5 ~6.6,9.5 7.4,8.8 7.8,9.4 ~6.6,10.2 5.1,10.2 ~.7,10.1 .7,5 ~.7,-.2 5.1,-.2 ~6.8,-.2 7.6,.5 7.9,-.2 8.3,-.2',
      stem(8, [1, 0.9, 0, 0], 5.6, 9.7),
    ],
  },
  H: { w: 10, cuts: [bar(2.4, 7.6, 4.9), stem(1.9), stem(8.1)] },
  I: { w: 3.8, cuts: [stem(1.9)] },
  J: {
    w: 4.4,
    cuts: [
      '.6,0 4.3,0 4.3,.35 ~3.3,.5 3.3,1.7 3.3,8.4 ~3.2,11.6 .3,12 .1,11.5 ~1.6,10.7 1.6,8.4 1.6,1.7 ~1.6,.5 .6,.35',
    ],
  },
  K: {
    w: 9.1,
    cuts: [
      head(7.2, 1.4, 1.3),
      foot(8.1, 1.6, 1.2),
      lean(7.2, 0, 2.5, 5.7, 0.95),
      stem(1.9),
      lean(4.1, 3.7, 8.1, 10, 2),
    ],
  },
  L: { w: 7.5, cuts: [LOW_ARM, stem(1.9, [1, 1, 1, 0])] },
  M: {
    w: 12,
    cuts: [
      foot(1.5, 1.2, 1.3),
      head(2.2, 1.6, 0.4),
      lean(2.1, 0, 1.5, 10, THIN),
      lean(9.5, 0, 6.1, 9.9, THIN),
      stem(10.1, [0, 1, 1, 1]),
      lean(2.4, 0, 6, 10.1, THICK),
    ],
  },
  N: {
    w: 10.2,
    cuts: [
      foot(1.9, 1.3, 1.3),
      head(1.6, 1.4, 0.4),
      head(8.5, 1.3, 1.3),
      lean(1.9, 0, 1.9, 10, THIN),
      lean(8.5, 0, 8.5, 10, THIN),
      lean(1.9, 0, 8.1, 10.2, 1.95),
    ],
  },
  O: { w: 10, cuts: RING },
  P: { w: 7.6, cuts: [BOWL, stem(1.9, [1, 0, 1, 1])] },
  Q: {
    w: 10,
    cuts: [...RING, '4.4,9.6 ~7,9.6 8,11.2 ~9,12.2 10.7,12 ~8.7,13.2 7,12 ~5.6,10.8 4.2,10.4'],
  },
  R: {
    w: 8.8,
    cuts: [
      BOWL,
      stem(1.9, [1, 0, 1, 1]),
      '3.6,5.2 5.5,5.1 ~7.4,8.9 9,9.6 9,10 7,10 ~5.4,9 3.6,5.6',
    ],
  },
  S: {
    w: 7.7,
    cuts: [
      '6.3,2.8 5.9,2.8 ~5.3,.5 3.6,.4 ~2.1,.5 2.1,1.8 ~2.2,2.9 4.3,3.9 ~7.2,5.2 7.1,7.4 ~6.9,10.2 3.8,10.2 ~2.2,10.2 1.4,9.5 1.1,10.2 .7,10.2 .6,6.9 1,6.9 ~1.6,9.5 3.7,9.6 ~5.3,9.5 5.3,8.1 ~5.2,6.9 3.2,5.9 ~.5,4.6 .6,2.6 ~.8,-.2 3.6,-.2 ~4.9,-.2 5.6,.4 5.9,-.2 6.3,-.2',
    ],
  },
  T: {
    w: 8.8,
    cuts: [
      '.3,0 8.5,0 8.8,2.6 8.4,2.6 ~8,.7 6.6,.6 2.2,.6 ~.8,.7 .4,2.6 0,2.6',
      stem(4.4, [0, 0, 1, 1]),
    ],
  },
  U: {
    w: 9.5,
    cuts: [
      '.1,0 3.7,0 3.7,.35 ~2.8,.5 2.8,1.6 2.8,6.6 ~2.8,9.4 5,9.4 ~7.3,9.4 7.3,6.4 7.3,1.6 ~7.3,.5 6.3,.35 6.3,0 9.4,0 9.4,.35 ~8.2,.5 8.1,1.6 8.1,6.6 ~8,10.2 4.6,10.2 ~1,10.2 1,6.6 1,1.6 ~1,.5 .1,.35',
    ],
  },
  V: {
    w: 9.4,
    cuts: [
      head(1.7, 1.5, 1.6),
      head(7.9, 1.3, 1.3),
      lean(7.9, 0, 5, 10.1, THIN),
      lean(1.7, 0, 4.9, 10.2, THICK),
    ],
  },
  W: {
    w: 14,
    cuts: [
      head(1.7, 1.5, 1.6),
      head(12.5, 1.3, 1.3),
      lean(7, 0, 4.7, 10.1, THIN),
      lean(12.5, 0, 9.8, 10.1, THIN),
      lean(1.7, 0, 4.5, 10.2, THICK),
      lean(6.9, 0, 9.6, 10.2, THICK),
    ],
  },
  X: {
    w: 9.2,
    cuts: [
      head(1.8, 1.5, 1.6),
      head(7.3, 1.3, 1.3),
      foot(1.6, 1.3, 1.3),
      foot(7.5, 1.6, 1.5),
      lean(7.3, 0, 1.6, 10, 0.9),
      lean(1.8, 0, 7.5, 10, 2),
    ],
  },
  Y: {
    w: 9.2,
    cuts: [
      head(1.7, 1.5, 1.6),
      head(7.7, 1.3, 1.3),
      lean(7.7, 0, 4.9, 5.8, 0.9),
      stem(4.7, [0, 0, 1, 1], 5, 10),
      lean(1.7, 0, 4.6, 5.8, THICK),
    ],
  },
  Z: {
    w: 8,
    cuts: [
      '.9,0 7.3,0 7.3,.6 2.6,.6 ~1.3,.7 .9,2.6 .5,2.6',
      '7,10 .6,10 .6,9.4 5.4,9.4 ~6.7,9.3 7.1,7.4 7.5,7.4',
      lean(6.4, 0.3, 1.6, 9.7, 2),
    ],
  },
  '0': {
    w: 7.4,
    cuts: [
      '3.7,-.1 ~.5,0 .5,5 ~.5,10 3.7,10.1 3.7,9.5 ~2.2,9.4 2.2,5 ~2.2,.6 3.7,.5',
      '3.7,-.1 ~6.9,0 6.9,5 ~6.9,10 3.7,10.1 3.7,9.5 ~5.2,9.4 5.2,5 ~5.2,.6 3.7,.5',
    ],
  },
  '1': {
    w: 5.2,
    cuts: [
      '2.1,0 3.5,-.2 3.5,1.2 ~1.8,1.9 .9,2.1 .7,1.6 ~1.8,.9 2.1,0',
      stem(2.7, [0, 0, 1.1, 1.1]),
    ],
  },
  '2': {
    w: 7.4,
    cuts: [
      '.7,2.8 ~.9,-.1 3.6,-.1 ~6.6,0 6.6,2.8 ~6.5,5 2.7,8.5 5.4,8.5 ~6.3,8.4 6.6,7.2 7,7.2 6.5,10 .5,10 .5,9.4 ~4.8,5.4 4.8,2.9 ~4.7,.7 3.3,.7 ~1.7,.9 1.3,3',
    ],
  },
  '3': {
    w: 7.2,
    cuts: [
      '.8,2.1 ~1.4,-.1 3.7,-.1 ~6.1,0 6.1,2.2 ~6,3.9 4.3,4.5 ~6.8,5.1 6.8,7.2 ~6.6,10.1 3.2,10.1 ~1.2,10.1 .4,9 .8,8.4 ~1.8,9.4 3.2,9.4 ~4.9,9.3 4.9,7.3 ~4.9,5.2 2.6,5.05 2.6,4.35 ~4.3,4.1 4.3,2.4 ~4.2,.7 3.1,.7 ~1.9,.8 1.3,2.4',
    ],
  },
  '4': { w: 7.4, cuts: [lean(5, 0, 0.9, 6.9, 0.9), bar(0.5, 7.1, 6.9), stem(5.1, [0, 0, 1, 1])] },
  '5': {
    w: 7.2,
    cuts: [
      '1.5,0 6.2,0 5.9,1.4 2.1,1.4 1.9,3.6 ~2.7,3.2 3.5,3.2 ~6.8,3.4 6.8,6.6 ~6.7,10.1 3,10.1 ~1.1,10.1 .4,9.1 .9,8.4 ~1.8,9.4 3,9.4 ~4.9,9.3 4.9,6.7 ~4.9,4.4 3,4.4 ~1.9,4.4 1.3,4.9 1,4.6',
    ],
  },
  '6': { w: 7.4, cuts: SIX },
  '7': {
    w: 7.3,
    cuts: ['.6,0 7,0 7,.5 ~4.1,4.6 3.7,10 1.8,10 ~2.6,5.2 5.2,1.4 2.1,1.4 ~1.3,1.5 1,2.9 .5,2.9'],
  },
  '8': {
    w: 7.5,
    cuts: [
      '3.7,-.1 ~1,0 1,2.4 ~1,4.2 3.9,5 3.9,4.3 ~2.6,3.6 2.6,2.3 ~2.6,.6 3.7,.5',
      '3.7,-.1 ~6.5,0 6.5,2.3 ~6.5,4 3.7,5 3.7,4.3 ~4.9,3.6 4.9,2.3 ~4.9,.6 3.7,.5',
      '3.7,4.3 ~.5,5 .5,7.4 ~.5,10.1 3.7,10.1 3.7,9.5 ~2.2,9.4 2.2,7.4 ~2.2,5.7 3.7,5',
      '3.7,4.3 ~7.1,5.2 7.1,7.4 ~7.1,10.1 3.7,10.1 3.7,9.5 ~5.3,9.4 5.3,7.4 ~5.3,5.9 3.7,5',
    ],
  },
  '9': { w: 7.4, cuts: SIX.map((o) => turned(o, 7.4)) },
  "'": { w: 2.4, cuts: ['.4,0 2,0 ~1.8,2 1.2,3.4 ~.6,2 .4,0'] },
  '!': { w: 3.2, cuts: ['.6,0 2.6,0 ~2.5,3.4 1.9,6.9 1.3,6.9 ~.7,3.4 .6,0', gem(1.6, 9)] },
  '.': { w: 2.6, cuts: [gem(1.3, 9)] },
  ',': { w: 2.6, cuts: ['1.3,8 2.3,9.1 ~2,11 .7,12 .5,11.6 ~1.2,10.6 1,9.9 .4,9'] },
  ':': { w: 2.8, cuts: [gem(1.4, 3.6), gem(1.4, 8.4)] },
  '-': { w: 4.4, cuts: ['.4,5.3 1,4.8 3.8,4.8 4.2,5.3 3.8,5.8 1,5.8'] },
  '+': { w: 6.6, cuts: [bar(0.5, 6.1, 5.6), lean(3.3, 2.8, 3.3, 8.4, 0.8)] },
  '/': { w: 5.6, cuts: [lean(5, -0.4, 0.7, 10.4, 0.85)] },
  '?': {
    w: 6.4,
    cuts: [
      '.6,2.8 ~.9,-.1 3.3,-.1 ~6,0 6,2.5 ~6,4.2 4.1,5.2 ~3.3,5.8 3.3,7 2.6,7 ~2.3,5.4 3.3,4.6 ~4.3,3.8 4.3,2.5 ~4.2,.7 3,.7 ~1.6,.9 1.2,3',
      gem(2.95, 9),
    ],
  },
  '%': {
    w: 10.4,
    cuts: [
      lean(8, 0, 2.4, 10, 0.8),
      '2.6,-.1 ~.4,0 .4,2.4 ~.4,4.8 2.6,4.9 2.6,4.3 ~1.6,4.2 1.6,2.4 ~1.6,.6 2.6,.5',
      '2.6,-.1 ~4.8,0 4.8,2.4 ~4.8,4.8 2.6,4.9 2.6,4.3 ~3.6,4.2 3.6,2.4 ~3.6,.6 2.6,.5',
      '7.8,5.1 ~5.6,5.2 5.6,7.6 ~5.6,10 7.8,10.1 7.8,9.5 ~6.8,9.4 6.8,7.6 ~6.8,5.8 7.8,5.7',
      '7.8,5.1 ~10,5.2 10,7.6 ~10,10 7.8,10.1 7.8,9.5 ~8.8,9.4 8.8,7.6 ~8.8,5.8 7.8,5.7',
    ],
  },
  '←': {
    w: 10,
    cuts: [
      '.2,5 ~3.4,4 5,1.6 ~4.4,3.8 4.7,4.6 9.8,4.75 9.8,5.25 4.7,5.4 ~4.4,6.2 5,8.4 ~3.4,6 .2,5',
    ],
  },
  '→': {
    w: 10,
    cuts: [
      '9.8,5 ~6.6,4 5,1.6 ~5.6,3.8 5.3,4.6 .2,4.75 .2,5.25 5.3,5.4 ~5.6,6.2 5,8.4 ~6.6,6 9.8,5',
    ],
  },
};

const GAP = 0.55;
const SPACE = 4;
/** Small letters are set as smaller capitals on the same line. */
const SMALL = 0.8;

const isSmall = (c: string): boolean => c >= 'a' && c <= 'z';
const ratio = (c: string): number => (isSmall(c) ? SMALL : 1);

export const hasTitle = (str: string): boolean =>
  [...str].every((c) => c === ' ' || c.toUpperCase() in LETTERS);

/** Width of one character with the gap after it, on the square of 10. */
const advance = (c: string): number =>
  ((c === ' ' ? SPACE : LETTERS[c.toUpperCase()].w) + GAP) * ratio(c);

export function titleWidth(str: string, size: number): number {
  let w = 0;
  for (const c of str) w += advance(c);
  return Math.max(0, (w * size) / 10);
}

/** Six tones of a metal that has some colour in the light. */
export const metal = (c: number): Tones => [
  mix(c, 0x100a10, 0.9),
  mix(c, 0x180c14, 0.72),
  mix(c, 0x26121a, 0.5),
  mix(c, 0x40201c, 0.16),
  mix(c, 0xfff0d0, 0.24),
  mix(c, 0xfffaf0, 0.72),
];

/** Room left around the letters in the picture, in units. */
export const TITLE_PAD = 4;
const cache = new Map<string, HTMLCanvasElement>();

/** Cuts one letter with its corner at (0, 0) of the slab as it stands, `u` units to a tenth. */
export function cutLetter(s: Slab, c: string, u: number, tones: Tones, seed = 0): void {
  const m = LETTERS[c.toUpperCase()];
  if (!m) return;
  const put = (o: string): number[] => shape(o).map((v) => v * u);
  for (const o of m.cuts) s.carve(put(o), tones, { as: 'ridge', top: 5, cast: false });
  if (u < 3) return;
  // Large letters have lived: nicks along their edges, and scratches from being cleaned.
  const d = (i: number): number => dice(seed * 7 + i, 811);
  for (let i = 0; i < 3; i++) {
    const o = shape(m.cuts[m.cuts.length - 1]);
    const at = Math.floor(d(i + 9) * (o.length / 2)) * 2;
    const [x, y, r] = [o[at] * u, o[at + 1] * u, (0.22 + d(i + 18) * 0.3) * u];
    s.gouge([x - r, y - r * 0.3, x + r * 0.2, y - r, x + r, y + r * 0.4, x - r * 0.1, y + r * 0.8]);
  }
  for (let i = 0; i < 4; i++) {
    const [x, y] = [d(i + 30) * m.w * u, (0.15 + d(i + 40) * 0.7) * 10 * u];
    const l = (0.4 + d(i + 50)) * u;
    s.score([x, y, x + l, y + l * 0.3], tones[i % 2 ? 2 : 4]);
  }
}

/** A line of capitals `size` units tall. `edge` null leaves out the outline. */
export function title(
  str: string,
  size: number,
  color: number,
  edge: number | null = 0x0c0908,
): HTMLCanvasElement {
  const key = `${str}|${size}|${color}|${edge}`;
  const known = cache.get(key);
  if (known) return known;
  if (cache.size > 300) cache.clear();
  const u = size / 10;
  const tones = metal(color);
  const s = new Slab(
    titleWidth(str, size) + TITLE_PAD * 2,
    size * 1.3 + TITLE_PAD * 2,
    TITLE_PAD,
    TITLE_PAD,
  );
  let x = 0;
  [...str].forEach((c, i) => {
    const k = ratio(c);
    if (c !== ' ')
      // Whole pixels keep the stems of all letters equally sharp.
      s.at(Math.round(x * u * 2) / 2, size * (1 - k), 0, () =>
        cutLetter(s, c, u * k, tones, i + 1),
      );
    x += advance(c);
  });
  if (edge !== null) s.ink(edge);
  const el = s.canvas();
  cache.set(key, el);
  return el;
}
