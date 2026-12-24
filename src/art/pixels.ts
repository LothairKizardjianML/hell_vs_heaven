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

/** Most pictures use few colours, so each is graded once. */
const known = new Map<number, number>();
function graded(d: Uint32Array): Uint32Array {
  const out = new Uint32Array(d.length);
  let last = 0;
  let to = 0;
  for (let i = 0; i < d.length; i++) {
    const v = d[i];
    if (!v) continue;
    if (v !== last) {
      let q = known.get(v);
      if (q === undefined) {
        const c = grade(((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255));
        known.set(v, (q = pack(c, v >>> 24)));
      }
      last = v;
      to = q;
    }
    out[i] = to;
  }
  return out;
}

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
        if (ex * ex + ey * ey <= rad * rad) this.set(x, y, tone(p, ex / rad, ey / rad, rad));
      }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, p: Paint): void {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        if (nx * nx + ny * ny <= 1) this.set(x, y, tone(p, nx, ny, Math.min(rx, ry)));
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
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (src.filled(x, y)) continue;
        const under = src.get(x, y + 1);
        const near = [src.get(x, y - 1), src.get(x - 1, y), src.get(x + 1, y)].find((v) => v >= 0);
        if (under >= 0) this.set(x, y, mix(c, shade(under, 0.5), 0.5));
        else if (near !== undefined) this.set(x, y, mix(c, shade(near, 0.34), 0.35));
      }
  }

  /** Light from behind: brightens the back edge of everything drawn so far. */
  rim(c: number, k: number): void {
    const src = this.copy();
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const v = src.get(x, y);
        if (v < 0 || src.filled(x - 1, y)) continue;
        // Single-pixel lines would turn into light altogether.
        if (src.filled(x + 1, y) && src.filled(x + 2, y)) this.set(x, y, mix(v, c, k));
      }
  }

  /** Lays another picture of the same size on top. Its edge darkens what is just below and behind it. */
  stack(top: Pix, shadow = 0.7): void {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const at = y * this.w + x;
        if (top.d[at]) this.d[at] = top.d[at];
        else if (
          this.d[at] &&
          (top.filled(x + 1, y - 1) || top.filled(x, y - 1) || top.filled(x + 1, y))
        )
          this.set(x, y, mix(shade(this.get(x, y), shadow), 0x20103c, 0.12));
      }
  }

  private copy(): Pix {
    const p = new Pix(this.w, this.h);
    p.d.set(this.d);
    return p;
  }

  canvas(): HTMLCanvasElement {
    const el = makeCanvas(this.w, this.h);
    const img = new ImageData(
      new Uint8ClampedArray(graded(this.d).buffer as ArrayBuffer),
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
