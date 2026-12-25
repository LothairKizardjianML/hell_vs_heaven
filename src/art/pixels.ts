import { dither, noise } from './noise';
import { lerp } from '../core/math';

/** Fine pixels to each unit of the world, for whatever is drawn in it. */
export const DENSITY = 2;

/** Three tones of one material: shadow, base, light. */
export type Ramp = readonly [number, number, number];

/** A colour as pictures store it. */
export const pack = (c: number, a = 255): number =>
  ((a << 24) | ((c & 0xff) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;

export const shade = (c: number, k: number): number => {
  const f = (v: number): number =>
    Math.max(0, Math.min(255, Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1))));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};

export const mix = (a: number, b: number, t: number): number => {
  const ch = (s: number): number => Math.round(lerp((a >> s) & 255, (b >> s) & 255, t));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

export const dim = (r: Ramp, k = 0.68): Ramp => [shade(r[0], k), shade(r[1], k), shade(r[2], k)];
export const ramp = (c: number): Ramp => [shade(c, 0.62), c, shade(c, 1.35)];
export const css = (c: number, a = 1): string =>
  `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

// Light comes from above and a little in front of the character.
const LX = 0.42;
const LY = -0.9;

type Paint = Ramp | number;

const fives = new WeakMap<Ramp, readonly number[]>();

/** Deep, shadow, base, light, glint. The two ends are worked out from the three given. */
export function five(r: Ramp): readonly number[] {
  let t = fives.get(r);
  if (!t)
    fives.set(
      r,
      (t = [mix(shade(r[0], 0.78), 0x241048, 0.24), r[0], r[1], r[2], mix(r[2], 0xfff6dc, 0.5)]),
    );
  return t;
}

/** `r` is the radius of the shape: thin ones have no room for a glint or a deep edge. */
const tone = (p: Paint, nx: number, ny: number, r: number): number => {
  if (typeof p === 'number') return p;
  const l = nx * LX + ny * LY;
  const t = five(p);
  if (r > 2.4 && l > 0.8) return t[4];
  if (r > 1.8 && l < -0.78) return t[0];
  return l > 0.36 ? t[3] : l < -0.3 ? t[1] : t[2];
};

/** What a surface is made of. It shows only where there are fine pixels for it. */
export type Grain =
  'smooth' | 'plate' | 'mail' | 'cloth' | 'hair' | 'skin' | 'stone' | 'bone' | 'wood' | 'steel';

const fract = (v: number): number => v - Math.floor(v);

/**
 * How much a surface is lighter or darker than its shape alone would make it. `s` runs along the
 * shape and `c` across it, in fine pixels, so that the pattern moves with the limb.
 */
function grainAt(grain: Grain, s: number, c: number): number {
  switch (grain) {
    case 'smooth':
      return 0;
    case 'plate': {
      // Overlapping lames: a dark seam, then the lit lip of the next one.
      const q = fract(s / 9 + 0.35) * 9;
      const seam = q < 1 ? -1.5 : q < 2 ? 0.8 : 0;
      return seam + (noise(s / 1.4, c / 1.4, 4096, 11) > 0.84 ? -0.8 : 0);
    }
    case 'steel':
      return (noise(s / 7, c * 1.3, 4096, 12) - 0.5) * 0.9;
    case 'mail':
      return (Math.floor(s / 1.5) + Math.floor(c / 1.5)) & 1 ? 0.45 : -0.75;
    case 'cloth':
      return Math.sin(c * 1.15 + noise(s / 10, 2, 4096, 13) * 5) * 0.75;
    case 'hair':
      return (noise(c * 0.95, s / 7, 4096, 14) - 0.5) * 2.6;
    case 'skin':
      return (noise(s / 3.2, c / 3.2, 4096, 15) - 0.5) * 1.1;
    case 'stone': {
      const crack = Math.abs(noise(s / 5, c / 5, 4096, 16) - 0.5);
      return crack < 0.035 ? -1.7 : (noise(s / 2.2, c / 2.2, 4096, 17) - 0.5) * 1.5;
    }
    case 'bone':
      return (fract(s / 5) < 0.2 ? -0.7 : 0) + (noise(s / 4, c, 4096, 18) - 0.5) * 1.2;
    case 'wood':
      return (noise(c * 0.9, s / 9, 4096, 19) - 0.5) * 2.2;
  }
}

/**
 * The look of the whole game in one place: colour drains out, shadows cool and lights turn to
 * parchment. Hot, bright colours are fire or magic and keep their strength.
 */
export function grade(c: number): number {
  const r = (c >> 16) & 255;
  const g = (c >> 8) & 255;
  const b = c & 255;
  const max = Math.max(r, g, b);
  const sat = max ? (max - Math.min(r, g, b)) / max : 0;
  const hot =
    Math.max(0, Math.min(1, (max - 205) / 40)) * Math.max(0, Math.min(1, (sat - 0.4) / 0.3));
  const l = r * 0.3 + g * 0.55 + b * 0.15;
  // Gold is the one colour this world still holds on to.
  const gold = max ? Math.max(0, Math.min(1, ((Math.min(r, g) - b) / max) * 3)) : 0;
  const keep = lerp(lerp(0.58, 1, gold), 0.96, hot);
  const k = lerp(0.88, 1, hot);
  const lit = (l / 255) * (1 - hot);
  const ch = (v: number, warm: number, cool: number): number =>
    Math.max(
      0,
      Math.min(255, Math.round((l + (v - l) * keep) * k * lerp(1, warm, lit) + cool * (1 - lit))),
    );
  return (ch(r, 1.03, 1) << 16) | (ch(g, 1, 0) << 8) | ch(b, 0.9, 3);
}

/** Colours already graded, each in the one slot its hash points to: far quicker than a map. */
const SLOTS = 1 << 14;
const slotOf = new Uint32Array(SLOTS);
const slotTo = new Uint32Array(SLOTS);
function graded(d: Uint32Array): Uint32Array {
  const out = new Uint32Array(d.length);
  for (let i = 0; i < d.length; i++) {
    const v = d[i];
    if (!v) continue;
    const at = Math.imul(v, 0x9e3779b1) >>> 18;
    if (slotOf[at] !== v) {
      slotOf[at] = v;
      slotTo[at] = pack(grade(((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255)), v >>> 24);
    }
    out[i] = slotTo[at];
  }
  return out;
}

/**
 * A small software canvas. All sprites are drawn with it, pixel by pixel. Shapes are placed in
 * units; `k` is how many pixels a unit is wide. `w`, `h` and `d` count pixels.
 */
export class Pix {
  readonly d: Uint32Array;
  readonly w: number;
  readonly h: number;
  /** What the next shapes are made of. */
  grain: Grain = 'smooth';
  /** The part that has been drawn on. */
  private x0 = Infinity;
  private y0 = Infinity;
  private x1 = -1;
  private y1 = -1;

  constructor(
    w: number,
    h: number,
    readonly k = 1,
  ) {
    this.w = w * k;
    this.h = h * k;
    this.d = new Uint32Array(this.w * this.h);
  }

  /** From units to pixels, keeping the middle of a unit in the middle. */
  private to(v: number): number {
    return (v + 0.5) * this.k - 0.5;
  }

  /** One pixel, placed in pixels, in a stored colour. */
  put(x: number, y: number, v: number): void {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return;
    this.d[y * this.w + x] = v;
    if (x < this.x0) this.x0 = x;
    if (x > this.x1) this.x1 = x;
    if (y < this.y0) this.y0 = y;
    if (y > this.y1) this.y1 = y;
  }

  /** A square one unit wide. */
  set(x: number, y: number, c: number, a = 255): void {
    const { k } = this;
    const v = pack(c, a);
    x = Math.round(x * k);
    y = Math.round(y * k);
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) this.put(x + i, y + j, v);
  }

  /** The smallest mark there is. */
  dot(x: number, y: number, c: number, a = 255): void {
    this.put(Math.round(this.to(x)), Math.round(this.to(y)), pack(c, a));
  }

  clear(x: number, y: number): void {
    if (x >= 0 && x < this.w && y >= 0 && y < this.h) this.d[y * this.w + x] = 0;
  }

  filled(x: number, y: number): boolean {
    return x >= 0 && x < this.w && y >= 0 && y < this.h && this.d[y * this.w + x] >>> 24 > 0;
  }

  rect(x: number, y: number, w: number, h: number, c: number): void {
    const { k } = this;
    const v = pack(c);
    x = Math.round(x * k);
    y = Math.round(y * k);
    for (let j = 0; j < h * k; j++) for (let i = 0; i < w * k; i++) this.put(x + i, y + j, v);
  }

  /** A line one pixel thin. */
  line(x0: number, y0: number, x1: number, y1: number, c: number): void {
    const v = pack(c);
    x0 = this.to(x0);
    y0 = this.to(y0);
    x1 = this.to(x1);
    y1 = this.to(y1);
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++)
      this.put(Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)), v);
  }

  /** The tone of a point on a rounded surface, dithered where there is room for it. */
  private fine(
    r: Ramp,
    l: number,
    rad: number,
    s: number,
    c: number,
    x: number,
    y: number,
  ): number {
    let v = 2 + l * 1.4 + l * Math.abs(l) * 0.6;
    if (rad > 1.6) v += grainAt(this.grain, s, c) * (rad < 3 ? 0.6 : 1);
    if (rad > 3.5) v += (dither(x, y) - 0.5) * 0.7;
    const top = rad > 3 ? 4 : 3;
    return five(r)[Math.max(0, Math.min(top, Math.round(v)))];
  }

  /** A rounded, shaded limb whose radius goes from r0 to r1. */
  limb(x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, p: Paint): void {
    const { k } = this;
    x0 = this.to(x0);
    y0 = this.to(y0);
    x1 = this.to(x1);
    y1 = this.to(y1);
    // A radius reaches from the middle of a pixel, so half of the first one comes on top.
    r0 = r0 * k + (k - 1) * 0.4;
    r1 = r1 * k + (k - 1) * 0.4;
    const r = Math.max(r0, r1) + 1;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len2 = dx * dx + dy * dy || 1e-6;
    const len = Math.sqrt(len2);
    const flat = typeof p === 'number' ? pack(p) : 0;
    const bottom = Math.min(this.h - 1, Math.max(y0, y1) + r);
    const right = Math.min(this.w - 1, Math.max(x0, x1) + r);
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - r)); y <= bottom; y++)
      for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - r)); x <= right; x++) {
        const raw = ((x - x0) * dx + (y - y0) * dy) / len2;
        const t = Math.max(0, Math.min(1, raw));
        const ex = x - (x0 + dx * t);
        const ey = y - (y0 + dy * t);
        const rad = lerp(r0, r1, t);
        if (ex * ex + ey * ey > rad * rad) continue;
        if (typeof p === 'number') this.put(x, y, flat);
        else if (k === 1) this.put(x, y, pack(tone(p, ex / rad, ey / rad, rad)));
        else {
          const l = (ex * LX + ey * LY) / rad;
          const c = ((x - x0) * dy - (y - y0) * dx) / len;
          this.put(x, y, pack(this.fine(p, l, rad, raw * len, c, x, y)));
        }
      }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, p: Paint): void {
    const { k } = this;
    cx = this.to(cx);
    cy = this.to(cy);
    rx = rx * k + (k - 1) * 0.4;
    ry = ry * k + (k - 1) * 0.4;
    const small = Math.min(rx, ry);
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        if (nx * nx + ny * ny > 1) continue;
        const c =
          typeof p === 'number' || k === 1
            ? tone(p, nx, ny, small)
            : this.fine(p, nx * LX + ny * LY, small, x - cx, y - cy, x, y);
        this.put(x, y, pack(c));
      }
  }

  ring(cx: number, cy: number, rx: number, ry: number, c: number, light: number): void {
    const { k } = this;
    for (let q = 0; q < k; q++) {
      const a0 = rx * k - q;
      const b0 = Math.max(0.5, ry * k - q);
      const n = Math.ceil((a0 + b0) * 4);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        this.put(
          Math.round(this.to(cx) + Math.cos(a) * a0),
          Math.round(this.to(cy) + Math.sin(a) * b0),
          pack(Math.sin(a) > 0.1 ? c : light),
        );
      }
    }
  }

  /** Filled polygon. A ramp shades it from light on top to dark at the bottom. */
  poly(pts: readonly (readonly [number, number])[], p: Paint): void {
    const { k } = this;
    const at = pts.map(([x, y]) => [this.to(x), this.to(y)]);
    const ys = at.map((q) => q[1]);
    const y0 = Math.floor(Math.min(...ys));
    const y1 = Math.ceil(Math.max(...ys));
    const [ox, oy] = at[0];
    for (let y = y0; y <= y1; y++) {
      const xs: number[] = [];
      for (let i = 0; i < at.length; i++) {
        const [ax, ay] = at[i];
        const [bx, by] = at[(i + 1) % at.length];
        if (ay <= y !== by <= y) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      const q = (y - y0) / Math.max(1, y1 - y0);
      const c = typeof p === 'number' ? p : q < 0.3 ? p[2] : q > 0.72 ? p[0] : p[1];
      for (let i = 0; i + 1 < xs.length; i += 2)
        for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++)
          this.put(
            x,
            y,
            pack(
              typeof p === 'number' || k === 1
                ? c
                : this.fine(p, 0.75 - q * 1.5, 9, y - oy, x - ox, x, y),
            ),
          );
    }
  }

  /** Draws rows of characters, each mapped to a colour. Spaces and dots are skipped. */
  stamp(x: number, y: number, rows: readonly string[], colors: Record<string, number>): void {
    const { k } = this;
    const at = (i: number, j: number): string => rows[j]?.[i] ?? '.';
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        if (k === 1) {
          if (colors[row[i]] !== undefined) this.set(x + i, y + j, colors[row[i]]);
          continue;
        }
        // Each character becomes four pixels. A corner takes after its two neighbours if they
        // agree, which turns stairs into slopes.
        const me = row[i];
        const [u, d, l, r] = [at(i, j - 1), at(i, j + 1), at(i - 1, j), at(i + 1, j)];
        const four = [
          l === u && l !== d && u !== r ? u : me,
          u === r && u !== l && r !== d ? r : me,
          d === l && d !== r && l !== u ? l : me,
          r === d && r !== u && d !== l ? d : me,
        ];
        four.forEach((ch, n) => {
          if (colors[ch] !== undefined)
            this.put(
              Math.round(x * k) + i * 2 + (n & 1),
              Math.round(y * k) + j * 2 + (n >> 1),
              pack(colors[ch]),
            );
        });
      }
    });
  }

  /** The colour of a pixel, or -1 where nothing is drawn. */
  get(x: number, y: number): number {
    if (!this.filled(x, y)) return -1;
    const v = this.d[y * this.w + x];
    return ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255);
  }

  /**
   * Surrounds everything drawn so far with a one-pixel line. The line takes after what it
   * borders, and more so above, where the light falls.
   */
  outline(c: number): void {
    const src = this.copy();
    const [x0, y0, x1, y1] = this.bounds(1);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        if (src.filled(x, y)) continue;
        const under = src.get(x, y + 1);
        if (under >= 0) this.put(x, y, pack(mix(c, shade(under, 0.5), 0.5)));
        else {
          const near = [src.get(x, y - 1), src.get(x - 1, y), src.get(x + 1, y)].find(
            (v) => v >= 0,
          );
          if (near !== undefined) this.put(x, y, pack(mix(c, shade(near, 0.34), 0.35)));
        }
      }
  }

  /** Light from behind: brightens the back edge of everything drawn so far. */
  rim(c: number, k: number): void {
    const src = this.copy();
    const [x0, y0, x1, y1] = this.bounds(0);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const v = src.get(x, y);
        if (v < 0) continue;
        const edge = !src.filled(x - 1, y);
        // Where there is room, the light fades out over a second pixel.
        if (!edge && (this.k === 1 || src.filled(x - 2, y))) continue;
        // Thin lines would turn into light altogether.
        let deep = 1;
        while (deep <= 2 * this.k && src.filled(x + deep, y)) deep++;
        if (deep > 2 * this.k) this.put(x, y, pack(mix(v, c, edge ? k : k * 0.4)));
      }
  }

  /** Lays another picture of the same size on top. Its edge darkens what is just below and behind it. */
  stack(top: Pix, shadow = 0.7): void {
    const [x0, y0, x1, y1] = top.bounds(this.k + 1);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const at = y * this.w + x;
        if (top.d[at]) this.put(x, y, top.d[at]);
        else if (this.d[at]) {
          const by = (n: number): boolean =>
            top.filled(x + n, y - n) || top.filled(x, y - n) || top.filled(x + n, y);
          const s = by(1) ? shadow : this.k > 1 && by(2) ? (shadow + 1) / 2 : 1;
          if (s < 1) this.d[at] = pack(mix(shade(this.get(x, y), s), 0x20103c, (1 - s) * 0.4));
        }
      }
  }

  private copy(): Pix {
    const p = new Pix(this.w, this.h);
    p.d.set(this.d);
    return p;
  }

  /** Left, top, right and bottom of what is drawn, with `pad` pixels around it. */
  bounds(pad = 0): [number, number, number, number] {
    return [
      Math.max(0, this.x0 - pad),
      Math.max(0, this.y0 - pad),
      Math.min(this.w - 1, this.x1 + pad),
      Math.min(this.h - 1, this.y1 + pad),
    ];
  }

  canvas(): HTMLCanvasElement {
    return toCanvas(graded(this.d), this.w, this.h);
  }

  /** Copies the columns from `x`, `w` wide, onto a canvas of the same size. */
  show(g: CanvasRenderingContext2D, x: number, w: number): void {
    w = Math.min(w, this.w - x);
    if (w <= 0) return;
    const part = new Uint32Array(w * this.h);
    for (let y = 0; y < this.h; y++) {
      const from = y * this.w + x;
      part.set(this.d.subarray(from, from + w), y * w);
    }
    g.putImageData(toImage(graded(part), w, this.h), x, 0);
  }

  /** Only the part that is drawn on. */
  cut(): HTMLCanvasElement {
    const [x0, y0, x1, y1] = this.bounds();
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    if (w <= 0 || h <= 0) return makeCanvas(1, 1);
    const part = new Uint32Array(w * h);
    for (let y = 0; y < h; y++) {
      const from = (y0 + y) * this.w + x0;
      part.set(this.d.subarray(from, from + w), y * w);
    }
    return toCanvas(graded(part), w, h);
  }
}

const toImage = (d: Uint32Array, w: number, h: number): ImageData =>
  new ImageData(new Uint8ClampedArray(d.buffer as ArrayBuffer), w, h);

function toCanvas(d: Uint32Array, w: number, h: number): HTMLCanvasElement {
  const el = makeCanvas(w, h);
  el.getContext('2d')!.putImageData(toImage(d, w, h), 0, 0);
  return el;
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = Math.max(1, Math.ceil(w));
  el.height = Math.max(1, Math.ceil(h));
  return el;
}

/** A picture and the point in it, in units, that sits on the entity's position. */
export interface Sprite {
  img: HTMLCanvasElement;
  ox: number;
  oy: number;
  /** Pixels to a unit. */
  k: number;
}

export function sprite(p: Pix, ox: number, oy: number): Sprite {
  const [x, y] = p.bounds();
  const drawn = Number.isFinite(x + y);
  return {
    img: p.cut(),
    ox: drawn ? ox - x / p.k : 0,
    oy: drawn ? oy - y / p.k : 0,
    k: p.k,
  };
}

/** Draws a sprite with its point at (x, y). */
export function paste(g: CanvasRenderingContext2D, s: Sprite, x = 0, y = 0, scale = 1): void {
  const u = scale / s.k;
  g.drawImage(s.img, x - s.ox * scale, y - s.oy * scale, s.img.width * u, s.img.height * u);
}

const flashes = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

/** The same sprite as a flat silhouette, for hit flashes. */
export function silhouette(img: HTMLCanvasElement, color = '#fff'): HTMLCanvasElement {
  const known = flashes.get(img);
  if (known) return known;
  const el = makeCanvas(img.width, img.height);
  const g = el.getContext('2d')!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, el.width, el.height);
  flashes.set(img, el);
  return el;
}

const outlines = new WeakMap<HTMLCanvasElement, Map<number, HTMLCanvasElement>>();

/** The rim of a sprite in one colour, to be drawn behind it. */
export function outline(s: Sprite, color: number): Sprite {
  const known = outlines.get(s.img) ?? new Map<number, HTMLCanvasElement>();
  outlines.set(s.img, known);
  let el = known.get(color);
  if (!el) {
    el = makeCanvas(s.img.width + 2, s.img.height + 2);
    const g = el.getContext('2d')!;
    for (const [x, y] of [
      [0, 1],
      [2, 1],
      [1, 0],
      [1, 2],
    ])
      g.drawImage(s.img, x, y);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = css(color);
    g.fillRect(0, 0, el.width, el.height);
    known.set(color, el);
  }
  return { ...s, img: el, ox: s.ox + 1 / s.k, oy: s.oy + 1 / s.k };
}
