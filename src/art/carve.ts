import { DENSITY, makeCanvas, mix, type Sprite } from './pixels';

/**
 * The one drawing tool behind every asset. Shapes are written down by hand as outlines, then carved
 * like a relief: each edge slopes toward the light or away from it, and the slope picks one of a few
 * flat tones. No noise, no dithering, no gradients inside a form.
 */

/** A picture held at a point, as raw pixels. */
export interface Cutout {
  d: Uint32Array;
  w: number;
  h: number;
  ox: number;
  oy: number;
  k: number;
}

/** Six tones of one material: ink, deep, shade, base, light, glint. */
export type Tones = readonly [number, number, number, number, number, number];

/** Towards the light: up, a little to the front, and out of the picture. */
const LX = 0.42;
const LY = -0.72;
const LZ = 0.55;

const shapes = new Map<string, readonly number[]>();

/**
 * Reads an outline: `x,y x,y x,y`. A point written `~x,y` is not on the outline, but bends the line
 * between its two neighbours toward itself.
 */
export function shape(s: string): readonly number[] {
  const known = shapes.get(s);
  if (known) return known;
  const at = s
    .trim()
    .split(/\s+/)
    .map((q) => {
      const bend = q[0] === '~';
      const [x, y] = (bend ? q.slice(1) : q).split(',').map(Number);
      return { x, y, bend };
    });
  const out: number[] = [];
  at.forEach((p, i) => {
    if (!p.bend) {
      out.push(p.x, p.y);
      return;
    }
    const a = at[(i + at.length - 1) % at.length];
    const b = at[(i + 1) % at.length];
    const n = Math.max(3, Math.ceil((Math.hypot(p.x - a.x, p.y - a.y) + 2) / 1.6));
    for (let k = 1; k < n; k++) {
      const t = k / n;
      const q = 1 - t;
      out.push(
        q * q * a.x + 2 * q * t * p.x + t * t * b.x,
        q * q * a.y + 2 * q * t * p.y + t * t * b.y,
      );
    }
  });
  shapes.set(s, out);
  return out;
}

type Outline = string | readonly number[];
const read = (o: Outline): readonly number[] => (typeof o === 'string' ? shape(o) : o);

export interface Cut {
  /**
   * How its edges slope. `ridge`: straight up to a crest, like a blade or a roof. `bevel`: a sloped
   * rim around a flat face, like plate or a block. `round`: swelling, like flesh or a bowl.
   */
  as?: 'ridge' | 'bevel' | 'round';
  /** Width of the slope in units, for `bevel` and `round`. */
  rim?: number;
  /** Steps lighter or darker than the light alone would make it. */
  lift?: number;
  /** The brightest tone allowed: 5 for polished things, 3 for cloth. */
  top?: number;
  /** Darkens toward a direction, in local units: [x, y, tones lost for each unit]. */
  fall?: readonly [number, number, number];
  /** Darkens what it lies on, along its lower edge. */
  cast?: boolean;
}

const pack = (c: number, a = 255): number =>
  ((a << 24) | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 255)) >>> 0;

/** Steps between one tone and the next. */
const FINE = 12;
const ramps = new WeakMap<Tones, Uint32Array>();
/** All the colours from the ink of a material to its glint, ready to be written. */
function rampOf(t: Tones): Uint32Array {
  let r = ramps.get(t);
  if (!r) {
    r = new Uint32Array(5 * FINE + 1);
    for (let i = 0; i < r.length; i++) {
      const lo = Math.min(4, Math.floor(i / FINE));
      r[i] = pack(mix(t[lo], t[lo + 1], i / FINE - lo));
    }
    ramps.set(t, r);
  }
  return r;
}

/** Shared scratch space, grown when needed. */
let mask = new Uint8Array(1 << 14);
let near = new Float32Array(1 << 14);
let outX = new Float32Array(1 << 14);
let outY = new Float32Array(1 << 14);
const room = (n: number): void => {
  if (mask.length < n) {
    mask = new Uint8Array(n * 2);
    near = new Float32Array(n * 2);
    outX = new Float32Array(n * 2);
    outY = new Float32Array(n * 2);
  }
};

const xs = new Float64Array(512);

/** A block of pixels to carve in. Sizes and places are in units of the world. */
export class Slab {
  readonly d: Uint32Array;
  /** Size in pixels. */
  readonly w: number;
  readonly h: number;
  /** Only columns from here, in pixels, up to there are drawn on. */
  clip: readonly [number, number] = [0, Infinity];
  /** Everything drawn next is this many tones lighter or darker, as for a far arm. */
  lift = 0;
  // From local units to pixels.
  private a: number;
  private b = 0;
  private c = 0;
  private e: number;
  private x: number;
  private y: number;

  /** (ox, oy) is where the point (0, 0) lies, from the top left corner. */
  constructor(
    w: number,
    h: number,
    readonly ox = 0,
    readonly oy = 0,
    readonly k = DENSITY,
    /** Pixels to draw on, when they already exist. */
    d?: Uint32Array,
  ) {
    this.w = Math.ceil(w * k);
    this.h = Math.ceil(h * k);
    this.d = d ?? new Uint32Array(this.w * this.h);
    this.a = this.e = k;
    this.x = ox * k;
    this.y = oy * k;
  }

  /** Draws in a frame moved to a point, turned clockwise by some degrees, and stretched. */
  at(x: number, y: number, deg: number, draw: () => void, sx = 1, sy = sx): void {
    const old = [this.a, this.b, this.c, this.e, this.x, this.y] as const;
    const [a, b, c, e] = old;
    this.x += a * x + c * y;
    this.y += b * x + e * y;
    const r = (deg * Math.PI) / 180;
    const cos = Math.cos(r);
    const sin = Math.sin(r);
    this.a = (a * cos + c * sin) * sx;
    this.b = (b * cos + e * sin) * sx;
    this.c = (c * cos - a * sin) * sy;
    this.e = (e * cos - b * sin) * sy;
    draw();
    [this.a, this.b, this.c, this.e, this.x, this.y] = old;
  }

  /** Everything drawn inside is some tones darker, or lighter. */
  shaded(lift: number, draw: () => void): void {
    this.lift += lift;
    draw();
    this.lift -= lift;
  }

  private px(x: number, y: number): number {
    return this.a * x + this.c * y + this.x;
  }
  private py(x: number, y: number): number {
    return this.b * x + this.e * y + this.y;
  }

  /** Marks the pixels inside an outline. Returns its box in pixels, or null when out of sight. */
  private trace(o: readonly number[], pad: number): [number, number, number, number] | null {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    const n = o.length / 2;
    const p = new Float64Array(o.length);
    for (let i = 0; i < n; i++) {
      const x = (p[i * 2] = this.px(o[i * 2], o[i * 2 + 1]));
      const y = (p[i * 2 + 1] = this.py(o[i * 2], o[i * 2 + 1]));
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    x0 = Math.max(this.clip[0], Math.floor(x0) - pad);
    y0 = Math.max(0, Math.floor(y0) - pad);
    x1 = Math.min(this.w - 1, this.clip[1] - 1, Math.ceil(x1) + pad);
    y1 = Math.min(this.h - 1, Math.ceil(y1) + pad);
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    if (w <= 0 || h <= 0) return null;
    room(w * h);
    mask.fill(0, 0, w * h);
    for (let y = y0; y <= y1; y++) {
      const cy = y + 0.5;
      let m = 0;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const ay = p[j * 2 + 1];
        const by = p[i * 2 + 1];
        if (ay <= cy !== by <= cy)
          xs[m++] = p[j * 2] + ((cy - ay) / (by - ay)) * (p[i * 2] - p[j * 2]);
      }
      for (let i = 1; i < m; i++) {
        const v = xs[i];
        let j = i - 1;
        for (; j >= 0 && xs[j] > v; j--) xs[j + 1] = xs[j];
        xs[j + 1] = v;
      }
      const row = (y - y0) * w - x0;
      for (let i = 0; i + 1 < m; i += 2) {
        const from = Math.max(x0, Math.ceil(xs[i] - 0.5));
        const to = Math.min(x1, Math.ceil(xs[i + 1] - 0.5) - 1);
        for (let x = from; x <= to; x++) mask[row + x] = 1;
      }
    }
    this.pts = p;
    return [x0, y0, w, h];
  }
  private pts = new Float64Array(0);

  /** Fills an outline with one flat colour. */
  fill(o: Outline, color: number, alpha = 1): void {
    const box = this.trace(read(o), 0);
    if (!box) return;
    const [x0, y0, w, h] = box;
    const v = pack(color);
    for (let j = 0, i = 0; j < h; j++) {
      let at = (y0 + j) * this.w + x0;
      for (let k = 0; k < w; k++, i++, at++)
        if (mask[i]) this.d[at] = alpha === 1 ? v : blend(this.d[at], color, alpha);
    }
  }

  /** Carves an outline out of a material. */
  carve(o: Outline, t: Tones, cut: Cut = {}): void {
    const { as = 'bevel', rim = 1, lift = 0, top = 4, fall, cast = true } = cut;
    const box = this.trace(read(o), 2);
    if (!box) return;
    const [x0, y0, w, h] = box;
    const size = w * h;
    const reach = as === 'ridge' ? Infinity : Math.max(1, rim * this.k);
    near.fill(as === 'ridge' ? 1e9 : reach * reach, 0, size);
    outX.fill(0, 0, size);
    outY.fill(0, 0, size);
    const p = this.pts;
    const n = p.length / 2;
    // The closest edge decides which way a pixel slopes.
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = p[j * 2] - x0 - 0.5;
      const ay = p[j * 2 + 1] - y0 - 0.5;
      const dx = p[i * 2] - x0 - 0.5 - ax;
      const dy = p[i * 2 + 1] - y0 - 0.5 - ay;
      const len2 = dx * dx + dy * dy;
      if (len2 < 1e-9) continue;
      const r = as === 'ridge' ? 1e9 : reach;
      const fx = Math.max(0, Math.floor(Math.min(ax, ax + dx) - r));
      const tx = Math.min(w - 1, Math.ceil(Math.max(ax, ax + dx) + r));
      const fy = Math.max(0, Math.floor(Math.min(ay, ay + dy) - r));
      const ty = Math.min(h - 1, Math.ceil(Math.max(ay, ay + dy) + r));
      for (let y = fy; y <= ty; y++)
        for (let x = fx, at = y * w + fx; x <= tx; x++, at++) {
          if (!mask[at]) continue;
          let q = ((x - ax) * dx + (y - ay) * dy) / len2;
          q = q < 0 ? 0 : q > 1 ? 1 : q;
          const ex = ax + dx * q - x;
          const ey = ay + dy * q - y;
          const d = ex * ex + ey * ey;
          if (d < near[at]) {
            near[at] = d;
            outX[at] = ex;
            outY[at] = ey;
          }
        }
    }
    if (cast) this.dim(x0, y0, w, h);
    const ramp = rampOf(t);
    const up = this.lift + lift;
    // How much each pixel to the right or down loses to `fall`.
    let gx = 0;
    let gy = 0;
    let g0 = 0;
    if (fall) {
      const det = this.a * this.e - this.b * this.c || 1;
      const ix = (px: number, py: number): number => (this.e * px - this.c * py) / det;
      const iy = (px: number, py: number): number => (this.a * py - this.b * px) / det;
      const f = (px: number, py: number): number =>
        (ix(px, py) * fall[0] + iy(px, py) * fall[1]) * fall[2];
      gx = f(1, 0);
      gy = f(0, 1);
      g0 = f(x0 + 0.5 - this.x, y0 + 0.5 - this.y);
    }
    for (let j = 0, i = 0; j < h; j++) {
      let at = (y0 + j) * this.w + x0;
      for (let k = 0; k < w; k++, i++, at++) {
        if (!mask[i]) continue;
        let l = LZ;
        const d = Math.sqrt(near[i]);
        if (d < reach) {
          const tilt = as === 'round' ? (1 - d / reach) * 1.25 : 0.98;
          const s = Math.sin(tilt) / (d || 1);
          l = (outX[i] * LX + outY[i] * LY) * s + LZ * Math.cos(tilt);
        }
        let v =
          up +
          (l < -0.07 ? 2 + (l + 0.07) * 1.6 : l < LZ ? 2 + (l + 0.07) * 1.6 : 3 + (l - LZ) * 5);
        if (fall) v -= Math.max(0, g0 + gx * k + gy * j);
        this.d[at] = ramp[v <= 0 ? 0 : ((v > top ? top : v) * FINE) | 0];
      }
    }
  }

  /** Lays a shadow on what is drawn, just under and behind the traced outline. */
  private dim(x0: number, y0: number, w: number, h: number): void {
    for (let j = 1; j < h; j++)
      for (let k = 0; k < w - 1; k++) {
        const i = j * w + k;
        if (mask[i] || !(mask[i - w] || mask[i - w + 1])) continue;
        const at = (y0 + j) * this.w + x0 + k;
        const v = this.d[at];
        if (v) this.d[at] = darker(v);
      }
  }

  /** A line one pixel thin through local points. */
  line(o: Outline, color: number): void {
    const p = read(o);
    const v = pack(color);
    for (let i = 2; i < p.length; i += 2) {
      const ax = this.px(p[i - 2], p[i - 1]);
      const ay = this.py(p[i - 2], p[i - 1]);
      const bx = this.px(p[i], p[i + 1]);
      const by = this.py(p[i], p[i + 1]);
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
      for (let q = 0; q <= n; q++)
        this.put(Math.floor(ax + ((bx - ax) * q) / n), Math.floor(ay + ((by - ay) * q) / n), v);
    }
  }

  /** A line that stays on what is already drawn: seams, folds, engraving. */
  score(o: Outline, color: number): void {
    const p = read(o);
    const v = pack(color);
    for (let i = 2; i < p.length; i += 2) {
      const ax = this.px(p[i - 2], p[i - 1]);
      const ay = this.py(p[i - 2], p[i - 1]);
      const bx = this.px(p[i], p[i + 1]);
      const by = this.py(p[i], p[i + 1]);
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
      for (let q = 0; q <= n; q++) {
        const x = Math.floor(ax + ((bx - ax) * q) / n);
        const y = Math.floor(ay + ((by - ay) * q) / n);
        if (this.has(x, y)) this.put(x, y, v);
      }
    }
  }

  /** Single pixels, for rivets, eyes and glints. */
  dots(o: Outline, color: number): void {
    const p = read(o);
    const v = pack(color);
    for (let i = 0; i < p.length; i += 2)
      this.put(Math.floor(this.px(p[i], p[i + 1])), Math.floor(this.py(p[i], p[i + 1])), v);
  }

  has(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[y * this.w + x] !== 0;
  }

  /** One pixel in a packed colour, placed in pixels. */
  put(x: number, y: number, v: number): void {
    if (x >= this.clip[0] && y >= 0 && x < this.w && x < this.clip[1] && y < this.h)
      this.d[y * this.w + x] = v;
  }

  /** Clears an outline, for holes and bites, or only what of it lies inside another. */
  gouge(o: Outline, inside?: Outline): void {
    const frame = inside && this.trace(read(inside), 0);
    if (inside && !frame) return;
    const [fx, fy, fw, fh] = frame || [0, 0, 0, 0];
    const keep = frame ? mask.slice(0, fw * fh) : null;
    const box = this.trace(read(o), 0);
    if (!box) return;
    const [x0, y0, w, h] = box;
    for (let j = 0, i = 0; j < h; j++)
      for (let k = 0; k < w; k++, i++) {
        if (!mask[i]) continue;
        const [u, v] = [x0 + k - fx, y0 + j - fy];
        if (keep && (u < 0 || v < 0 || u >= fw || v >= fh || !keep[v * fw + u])) continue;
        this.d[(y0 + j) * this.w + x0 + k] = 0;
      }
  }

  /** Light from behind: the back edge of the whole figure catches a colour. */
  rim(color: number, strength: number, from: -1 | 1 = -1): void {
    const { d, w, h } = this;
    const src = d.slice();
    for (let y = 1; y < h - 1; y++)
      for (let x = 3; x < w - 3; x++) {
        const at = y * w + x;
        if (!src[at] || src[at + from]) continue;
        // Thin things would turn into light altogether.
        if (!src[at - from] || !src[at - from * 2] || !src[at - from * 3]) continue;
        d[at] = blend(src[at], color, src[at - w] && src[at + w] ? strength : strength * 0.6);
      }
  }

  /** One dark line around all that is drawn. */
  ink(color: number): void {
    const { d, w, h } = this;
    const src = d.slice();
    const v = pack(color);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const at = y * w + x;
        if (src[at]) continue;
        if (
          (x > 0 && src[at - 1]) ||
          (x < w - 1 && src[at + 1]) ||
          (y > 0 && src[at - w]) ||
          (y < h - 1 && src[at + w])
        )
          d[at] = v;
      }
  }

  /** Puts another picture of the same size on top. */
  lay(top: Slab): void {
    for (let i = 0; i < this.d.length; i++) if (top.d[i]) this.d[i] = top.d[i];
  }

  /** The whole picture. */
  canvas(): HTMLCanvasElement {
    const el = makeCanvas(this.w, this.h);
    const data = new Uint8ClampedArray(this.d.buffer as ArrayBuffer);
    el.getContext('2d')!.putImageData(new ImageData(data, this.w, this.h), 0, 0);
    return el;
  }

  /** The drawn part as raw pixels, held at the point (0, 0). */
  crop(): Cutout {
    const { d, w, h, k } = this;
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < h; y++)
      for (let x = 0, at = y * w; x < w; x++, at++)
        if (d[at]) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          y1 = y;
        }
    if (x1 < 0) return { d: new Uint32Array(1), w: 1, h: 1, ox: 0, oy: 0, k };
    const cw = x1 - x0 + 1;
    const ch = y1 - y0 + 1;
    const part = new Uint32Array(cw * ch);
    for (let y = 0; y < ch; y++) {
      const from = (y0 + y) * w + x0;
      part.set(d.subarray(from, from + cw), y * cw);
    }
    return { d: part, w: cw, h: ch, ox: this.ox - x0 / k, oy: this.oy - y0 / k, k };
  }

  /** The drawn part as a sprite, held at the point (0, 0). */
  sprite(): Sprite {
    return spriteOf(this.crop());
  }
}

export function spriteOf({ d, w, h, ox, oy, k }: Cutout): Sprite {
  const img = makeCanvas(w, h);
  const data = new ImageData(new Uint8ClampedArray(d.buffer as ArrayBuffer), w, h);
  img.getContext('2d')!.putImageData(data, 0, 0);
  return { img, ox, oy, k };
}

/** Mixes a stored pixel with a colour. */
export function blend(v: number, c: number, a: number): number {
  if (!v) return pack(c, Math.round(a * 255));
  const q = Math.round(a * 256);
  const t = pack(c);
  const rb = ((v & 0xff00ff) * (256 - q) + (t & 0xff00ff) * q) >>> 8;
  const g = ((v & 0xff00) * (256 - q) + (t & 0xff00) * q) >>> 8;
  return ((v & 0xff000000) | (rb & 0xff00ff) | (g & 0xff00)) >>> 0;
}

/** A stored pixel in shadow: it loses light, and red before blue. */
const darker = (v: number): number => {
  const r = ((v & 255) * 0.5) | 0;
  const g = (((v >> 8) & 255) * 0.5) | 0;
  const b = (((v >> 16) & 255) * 0.58) | 0;
  return ((v & 0xff000000) | (b << 16) | (g << 8) | r) >>> 0;
};
