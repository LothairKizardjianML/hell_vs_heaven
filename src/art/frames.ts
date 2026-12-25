import { Slab, type Tones } from './carve';
import { dice } from './paint';
import { css, makeCanvas, mix, shade } from './pixels';
import { metal } from './titles';

/**
 * What the interface is made of: cut stone, old metal and dry brush. Each piece is drawn once for its
 * size, never stretched, and has two pixels to a unit like everything else.
 */

/** Room around a frame, for what sticks out of it. */
export const FRAME_PAD = 7;

export interface Frame {
  /** The dark stone one reads on. */
  field: HTMLCanvasElement;
  /** The metal around it. */
  rim: HTMLCanvasElement;
}

const kept = new Map<string, unknown>();
function keep<V>(key: string, make: () => V): V {
  let v = kept.get(key) as V | undefined;
  if (v === undefined) {
    if (kept.size > 500) kept.clear();
    kept.set(key, (v = make()));
  }
  return v;
}

const rimTones = (color: number, lit: boolean): Tones =>
  metal(lit ? mix(color, 0xe0b870, 0.3) : mix(shade(color, 0.55), 0x54463a, 0.55));
const backOf = (color: number): number => mix(shade(color, 0.13), 0x0d0a0b, 0.6);

/** A frame of the right kind for its size: a socket, a strip or a tablet. */
export function frame(w: number, h: number, color: number, lit: boolean): Frame {
  return keep(`f${w}|${h}|${color}|${lit}`, () => {
    if (w <= 46 && h <= 46) return socket(w, h, color, lit);
    return h <= 20 ? strip(w, h, color, lit) : tablet(w, h, color, lit);
  });
}

const slabFor = (w: number, h: number): Slab =>
  new Slab(w + FRAME_PAD * 2, h + FRAME_PAD * 2, FRAME_PAD, FRAME_PAD);

/** A square hole with a metal lip, for things one owns. */
function socket(w: number, h: number, color: number, lit: boolean): Frame {
  const t = rimTones(color, lit);
  const cut = (i: number, c: number): number[] => [
    ...[i + c, i, w - i - c, i, w - i, i + c, w - i, h - i - c],
    ...[w - i - c, h - i, i + c, h - i, i, h - i - c, i, i + c],
  ];
  const field = slabFor(w, h);
  field.fill(cut(0, 2.5), backOf(color));
  const rim = slabFor(w, h);
  rim.carve(cut(0, 2.5), t, { rim: 1, cast: false, top: 5 });
  rim.gouge(cut(1.5, 1.5));
  // The hole is deep: dark under its upper lip, and a thread of light on the lower one.
  rim.line([2.5, 1.5, w - 3, 1.5], 0x050304);
  rim.line([1.5, 2.5, 1.5, h - 3], 0x050304);
  rim.line([3, h - 2, w - 3, h - 2], t[1]);
  if (lit)
    for (const [x, y] of [
      [w / 2, 0],
      [w / 2, h],
    ])
      rim.carve([x, y - 1.8, x + 2.6, y, x, y + 1.8, x - 2.6, y], t, {
        as: 'ridge',
        top: 5,
        cast: false,
      });
  return { field: field.canvas(), rim: rim.canvas() };
}

/** A low bar with pointed ends, for one line of text. */
function strip(w: number, h: number, color: number, lit: boolean): Frame {
  const t = rimTones(color, lit);
  const m = h / 2;
  const cut = (i: number): number[] => [
    ...[3 + i, i, w - 3 - i, i, w - i * 1.4, m],
    ...[w - 3 - i, h - i, 3 + i, h - i, i * 1.4, m],
  ];
  const field = slabFor(w, h);
  field.fill(cut(0), backOf(color));
  const rim = slabFor(w, h);
  rim.carve(cut(0), t, { rim: 0.5, cast: false, lift: lit ? 0 : -1, top: 5 });
  rim.gouge(cut(lit ? 1 : 0.5));
  if (lit)
    for (const x of [0, w])
      rim.carve([x, m - 2.2, x + 2.2, m, x, m + 2.2, x - 2.2, m], t, {
        as: 'ridge',
        top: 5,
        cast: false,
      });
  return { field: field.canvas(), rim: rim.canvas() };
}

/** A dark slab with a moulding above and below, and thorns in its corners. */
function tablet(w: number, h: number, color: number, lit: boolean): Frame {
  const t = rimTones(color, lit);
  const back = backOf(color);
  const seed = Math.round(w * 3 + h * 7);
  const d = (i: number): number => dice(seed + i, 913);
  const c = 3;
  const cut = (i: number): string =>
    `${c + i},${i} ${w - c - i},${i} ~${w - c - i},${c + i} ${w - i},${c + i} ${w - i},${h - c - i} ` +
    `~${w - c - i},${h - c - i} ${w - c - i},${h - i} ${c + i},${h - i} ~${c + i},${h - c - i} ${i},${h - c - i} ` +
    `${i},${c + i} ~${c + i},${c + i} ${c + i},${i}`;
  const field = slabFor(w, h);
  field.fill(cut(0), back);
  // Tool marks of whoever smoothed it, and a paler edge where hands have worn it.
  for (let i = 0; i < (w * h) / 900; i++) {
    const [x, y, l] = [d(i) * w, d(i + 50) * h, 3 + d(i + 90) * 9];
    field.score([x, y, x + l, y - l * 0.35], mix(back, color, i % 3 ? 0.05 : 0.09));
  }
  field.score([c + 1, 1.5, w - c - 1, 1.5], mix(back, color, lit ? 0.4 : 0.14));

  const rim = slabFor(w, h);
  // The sides are only a scratched line, broken here and there.
  for (const x of [0, w - 0.5])
    for (let y = c; y < h - c; y += 1) {
      if (dice(Math.floor(y / 5) + seed, x ? 921 : 922) > 0.86) continue;
      rim.line([x, y, x, y + 0.9], t[lit ? 2 : 1]);
    }
  rim.carve([c, -0.5, w - c, -0.5, w - c + 1, 1, c - 1, 1], t, { rim: 0.5, cast: false, top: 5 });
  rim.carve([c - 1, h - 1, w - c + 1, h - 1, w - c, h + 0.5, c, h + 0.5], t, {
    rim: 0.5,
    cast: false,
    lift: -1,
  });
  const thorn = '-1.5,-1.5 6.5,-.6 ~2.4,.6 2,2 ~.6,2.4 -.6,6.5';
  [
    [0, 0, 1, 1],
    [w, 0, -1, 1],
    [0, h, 1, -1],
    [w, h, -1, -1],
  ].forEach(([x, y, sx, sy], i) => {
    // One of the four was knocked off long ago.
    if (w > 120 && h > 60 && i === seed % 4)
      rim.at(x, y, 0, () => rim.carve('-.8,-.8 3,-.4 1.6,.8 .4,2.6', t, { as: 'ridge' }), sx, sy);
    else rim.at(x, y, 0, () => rim.carve(thorn, t, { as: 'ridge', top: 5, cast: false }), sx, sy);
  });
  if (w >= 90 && h >= 40) {
    const m = w / 2;
    const leaf = '1.6,.2 ~5,-3 12,-1.8 ~7.5,-.6 6.6,.9 2,1.2';
    for (const side of [-1, 1])
      rim.at(m, 0, 0, () => rim.carve(leaf, t, { as: 'ridge', top: 5, cast: false }), side, 1);
    rim.carve([m, -4.2, m + 2.4, -0.4, m, 3.6, m - 2.4, -0.4], lit ? metal(color) : t, {
      as: 'ridge',
      top: 5,
      cast: false,
    });
  }
  rim.ink(0x070506);
  return { field: field.canvas(), rim: rim.canvas() };
}

/**
 * Dark ink laid down with a broad brush: full in the middle, with a swollen outline and a few hairs
 * that let go at both ends.
 */
export const brush = (w: number, h: number, color: number): HTMLCanvasElement =>
  keep(`b${w}|${h}|${color}`, () => {
    const [pw, ph] = [Math.round(w * 2), Math.round(h * 2)];
    const el = makeCanvas(pw, ph);
    const g = el.getContext('2d')!;
    const seed = 932 + ph;
    const square = ph > 80 ? 3 : 4;
    const thick = Math.max(3, Math.min(11, Math.round(ph / 9)));
    // Three washes, each a little smaller than the one below it.
    [0.3, 0.42, 1].forEach((alpha, layer) => {
      g.fillStyle = css(color, alpha);
      for (let y = 0; y < ph; y++) {
        const inset = layer * 1.5;
        const v = Math.abs(((y + 0.5) / ph) * 2 - 1) * (1 + (inset * 2) / ph);
        if (v >= 1) continue;
        const swell = 0.5 * (1 - (1 - v ** square) ** (1 / square));
        for (let side = 0; side < 2; side++) {
          // Hairs lie together in locks, and each lock ends in a point.
          const lock = Math.floor(y / thick);
          const pull =
            dice(lock * 5 + side, seed) * 0.07 +
            dice(Math.floor(lock / 3) + side * 9, seed + 1) * 0.06;
          const tip = Math.abs((y % thick) - thick / 2) * (3 + dice(lock, seed + 2) * 5);
          const x = Math.round(pw * (0.015 + layer * 0.028 + swell * 0.86 + pull) + tip);
          if (x < pw / 2) g.fillRect(side ? pw / 2 : x, y, pw / 2 - x, 1);
        }
      }
    });
    return el;
  });

/** A thin rule that swells in the middle and ends in points. */
export const rule = (w: number, color: number): HTMLCanvasElement =>
  keep(`r${w}|${color}`, () => {
    const s = new Slab(w, 7, w / 2, 3.5);
    const t = metal(color);
    s.carve([-w / 2, 0, -8, -0.5, 8, -0.5, w / 2, 0, 8, 0.5, -8, 0.5], t, { cast: false });
    s.carve('0,-2.6 3.2,0 0,2.6 -3.2,0', t, { as: 'ridge', top: 5, cast: false });
    for (const x of [-7, 7])
      s.carve([x, -1.2, x + 1.6, 0, x, 1.2, x - 1.6, 0], t, { as: 'ridge', cast: false });
    s.ink(0x070506);
    return s.canvas();
  });

/** A small dagger that points at what is chosen. Its tip is at the right edge. */
export const pointer = (): HTMLCanvasElement =>
  keep('pointer', () => {
    const s = new Slab(22, 11, 21, 5.5);
    const blade = metal(0xd8d0c4);
    const gold = metal(0xd8a040);
    s.carve('0,0 -3.4,1.5 -12,1.3 -12,-1.3 -3.4,-1.5', blade, { as: 'ridge', top: 5 });
    s.carve('-12,-4 ~-13,-1.6 -13,0 ~-13,1.6 -12,4 -14,2.2 -14.4,0 -14,-2.2', gold, { rim: 0.5 });
    s.carve('-14,-1 -18,-.8 -18,.8 -14,1', metal(0x7a3a2a), { as: 'round', rim: 1 });
    s.carve('-18,-1.4 -20,0 -18,1.4 -17.2,0', gold, { as: 'ridge', top: 5 });
    s.ink(0x070506);
    return s.canvas();
  });

/** The trough of a gauge `w` by `h` units, with a point at each end. Pad of 5 all around. */
export const trough = (w: number, h: number): HTMLCanvasElement =>
  keep(`t${w}|${h}`, () => {
    const s = new Slab(w + 10, h + 10, 5, 5);
    const t = metal(0x8c7c68);
    const m = h / 2;
    const e = Math.min(3.5, h * 0.55);
    if (h >= 4) {
      s.carve([-1, -1, w + 1, -1, w + 1, h + 1, -1, h + 1], t, { rim: 0.5, cast: false });
      for (const [x, k] of [
        [-0.5, -1],
        [w + 0.5, 1],
      ])
        s.carve([x, m - e - 1, x + k * 4, m, x, m + e + 1, x - k * 1.5, m], t, {
          as: 'ridge',
          top: 5,
          cast: false,
        });
    } else s.fill([-0.5, -0.5, w + 0.5, -0.5, w + 0.5, h + 0.5, -0.5, h + 0.5], t[1]);
    s.fill([0, 0, w, 0, w, h, 0, h], 0x0b0708);
    s.ink(0x070506);
    return s.canvas();
  });

/** A cut stone in a setting, `r` units from middle to tip, or the empty setting. */
export const gem = (r: number, color: number | null): HTMLCanvasElement =>
  keep(`g${r}|${color}`, () => {
    const s = new Slab(r * 2 + 2, r * 2 + 2, r + 1, r + 1);
    const cut = (q: number): number[] => [0, -q, q, 0, 0, q, -q, 0];
    if (color === null) {
      s.carve(cut(r), metal(0x5c5048), { rim: 0.5, cast: false });
      s.fill(cut(r - 1), 0x0b0708);
    } else s.carve(cut(r), metal(color), { as: 'ridge', top: 5, cast: false });
    s.ink(0x070506);
    return s.canvas();
  });

/**
 * The engraving behind the picture on a card, `r` units wide on each side. The better the thing, the
 * more it shines: a plain ring, points, petals, and at last a broken sun.
 */
export const rosette = (r: number, color: number, rank: number, lit: boolean): HTMLCanvasElement =>
  keep(`o${r}|${color}|${rank}|${lit}`, () => {
    const s = new Slab(r * 2 + 2, r * 2 + 2, r + 1, r + 1);
    const t = metal(mix(color, 0x100c0c, lit ? 0.35 : 0.58));
    const n = [0, 4, 8, 12, 16][rank] ?? 0;
    for (let i = 0; i < n; i++) {
      // The oldest suns have lost a ray or two.
      if (rank > 2 && dice(i, 941 + rank) > 0.86) continue;
      const long = i % 2 && n > 4 ? 0.84 : 1;
      s.at(0, 0, (i * 360) / n, () =>
        s.carve([0, -r * long, r * 0.075, -r * 0.7, 0, -r * 0.62, -r * 0.075, -r * 0.7], t, {
          as: 'ridge',
          cast: false,
        }),
      );
    }
    const ring = (q: number, wide: number): void => {
      const o: number[] = [];
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        o.push(Math.cos(a) * q, Math.sin(a) * q);
      }
      for (let i = 40; i >= 0; i--) {
        const a = (i / 40) * Math.PI * 2;
        o.push(Math.cos(a) * (q - wide), Math.sin(a) * (q - wide));
      }
      s.carve(o, t, { rim: 0.5, cast: false });
    };
    ring(r * 0.66, 1.2);
    if (rank > 1) ring(r * 0.57, 0.6);
    return s.canvas();
  });

/** An iron post from top to bottom, between two pictures. */
export const post = (h: number): HTMLCanvasElement =>
  keep(`p${h}`, () => {
    const s = new Slab(10, h, 5, 0);
    const t = metal(0x6e6468);
    s.carve([-2, 0, 2, 0, 2, h, -2, h], t, { rim: 1, cast: false });
    for (let y = 26, i = 0; y < h; y += 44, i++) {
      s.carve([-3.5, y, 3.5, y, 3.5, y + 6, -3.5, y + 6], t, { rim: 1, top: 5 });
      s.dots([0, y + 2.5, -0.5, y + 2.5], t[5]);
      // Rust runs down from each collar.
      s.score([1, y + 6, 1, y + 10 + dice(i, 961) * 14], 0x6e3a22);
    }
    s.ink(0x070506);
    return s.canvas();
  });
