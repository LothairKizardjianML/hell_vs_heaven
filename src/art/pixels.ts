import { lerp } from '../core/math';

/** Three tones of one material: shadow, base, light. */
export type Ramp = readonly [number, number, number];

const pack = (c: number, a = 255): number =>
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
const tone = (p: Paint, nx: number, ny: number): number => {
  if (typeof p === 'number') return p;
  const l = nx * LX + ny * LY;
  return l > 0.42 ? p[2] : l < -0.28 ? p[0] : p[1];
};

/** A small software canvas. All sprites are drawn with it, pixel by pixel. */
export class Pix {
  readonly d: Uint32Array;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.d = new Uint32Array(w * h);
  }

  set(x: number, y: number, c: number, a = 255): void {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && x < this.w && y >= 0 && y < this.h) this.d[y * this.w + x] = pack(c, a);
  }

  clear(x: number, y: number): void {
    if (x >= 0 && x < this.w && y >= 0 && y < this.h) this.d[y * this.w + x] = 0;
  }

  filled(x: number, y: number): boolean {
    return x >= 0 && x < this.w && y >= 0 && y < this.h && this.d[y * this.w + x] >>> 24 > 0;
  }

  rect(x: number, y: number, w: number, h: number, c: number): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }

  /** One-pixel line. */
  line(x0: number, y0: number, x1: number, y1: number, c: number): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.set(lerp(x0, x1, i / n), lerp(y0, y1, i / n), c);
  }

  /** A rounded, shaded limb whose radius goes from r0 to r1. */
  limb(x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, p: Paint): void {
    const r = Math.max(r0, r1) + 1;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len2 = dx * dx + dy * dy || 1e-6;
    for (let y = Math.floor(Math.min(y0, y1) - r); y <= Math.max(y0, y1) + r; y++)
      for (let x = Math.floor(Math.min(x0, x1) - r); x <= Math.max(x0, x1) + r; x++) {
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / len2));
        const ex = x - (x0 + dx * t);
        const ey = y - (y0 + dy * t);
        const rad = lerp(r0, r1, t);
        if (ex * ex + ey * ey <= rad * rad) this.set(x, y, tone(p, ex / rad, ey / rad));
      }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, p: Paint): void {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        if (nx * nx + ny * ny <= 1) this.set(x, y, tone(p, nx, ny));
      }
  }

  ring(cx: number, cy: number, rx: number, ry: number, c: number, light: number): void {
    const n = Math.ceil((rx + ry) * 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.set(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, Math.sin(a) > 0.1 ? c : light);
    }
  }

  /** Filled polygon. A ramp shades it from light on top to dark at the bottom. */
  poly(pts: readonly (readonly [number, number])[], p: Paint): void {
    const ys = pts.map((q) => q[1]);
    const y0 = Math.floor(Math.min(...ys));
    const y1 = Math.ceil(Math.max(...ys));
    for (let y = y0; y <= y1; y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i];
        const [bx, by] = pts[(i + 1) % pts.length];
        if (ay <= y !== by <= y) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      const k = (y - y0) / Math.max(1, y1 - y0);
      const c = typeof p === 'number' ? p : k < 0.3 ? p[2] : k > 0.72 ? p[0] : p[1];
      for (let i = 0; i + 1 < xs.length; i += 2)
        for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) this.set(x, y, c);
    }
  }

  /** Draws rows of characters, each mapped to a colour. Spaces and dots are skipped. */
  stamp(x: number, y: number, rows: readonly string[], colors: Record<string, number>): void {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++)
        if (colors[row[i]] !== undefined) this.set(x + i, y + j, colors[row[i]]);
    });
  }

  /** Surrounds everything drawn so far with a one-pixel line. */
  outline(c: number): void {
    const src = this.d.slice();
    const on = (x: number, y: number): boolean =>
      x >= 0 && x < this.w && y >= 0 && y < this.h && src[y * this.w + x] !== 0;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)))
          this.set(x, y, c);
  }

  canvas(): HTMLCanvasElement {
    const el = makeCanvas(this.w, this.h);
    const img = new ImageData(
      new Uint8ClampedArray(this.d.buffer.slice(0) as ArrayBuffer),
      this.w,
      this.h,
    );
    el.getContext('2d')!.putImageData(img, 0, 0);
    return el;
  }
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = Math.max(1, Math.ceil(w));
  el.height = Math.max(1, Math.ceil(h));
  return el;
}

/** A picture and the point in it that sits on the entity's position. */
export interface Sprite {
  img: HTMLCanvasElement;
  ox: number;
  oy: number;
}

export const sprite = (p: Pix, ox: number, oy: number): Sprite => ({ img: p.canvas(), ox, oy });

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
