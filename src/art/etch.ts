import { Slab, type Tones } from './carve';
import { DENSITY, Pix, grade, mix, shade, type Ramp } from './pixels';

const known = new WeakMap<Ramp, Tones>();

/** Six tones out of three, drained of colour like everything else here. */
export function tonesFrom(r: Ramp): Tones {
  let t = known.get(r);
  if (!t) {
    const [low, mid, high] = r.map(grade);
    t = [
      mix(shade(low, 0.3), 0x0c0810, 0.6),
      shade(low, 0.55),
      shade(low, 0.95),
      mix(mid, low, 0.22),
      mix(high, mid, 0.3),
      mix(high, 0xfff6dc, 0.5),
    ];
    known.set(r, t);
  }
  return t;
}

const TAU = Math.PI * 2;

/**
 * A `Pix` whose shapes are carved instead of shaded: the same calls, in the look of everything else.
 * It lets pictures written for `Pix` keep their code. `s` is the slab beneath, for direct carving.
 */
export class Etch extends Pix {
  readonly s: Slab;

  constructor(w: number, h: number, k = DENSITY) {
    super(w, h, k);
    this.s = new Slab(w, h, 0, 0, k, this.d);
  }

  override bounds(pad = 0): [number, number, number, number] {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -1, -1];
    for (let y = 0, at = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++, at++)
        if (this.d[at]) {
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = y;
        }
    return [
      Math.max(0, x0 - pad),
      Math.max(0, y0 - pad),
      Math.min(this.w - 1, x1 + pad),
      Math.min(this.h - 1, y1 + pad),
    ];
  }

  // Its colours are drained already, so its pictures are taken as they are.
  override canvas(): HTMLCanvasElement {
    return this.s.canvas();
  }

  override cut(): HTMLCanvasElement {
    return this.s.sprite().img;
  }

  override put(x: number, y: number, v: number): void {
    this.s.put(x, y, v);
  }

  override rect(x: number, y: number, w: number, h: number, c: number): void {
    this.s.fill([x, y, x + w, y, x + w, y + h, x, y + h], grade(c));
  }

  override line(x0: number, y0: number, x1: number, y1: number, c: number): void {
    this.s.line([x0 + 0.5, y0 + 0.5, x1 + 0.5, y1 + 0.5], grade(c));
  }

  private form(o: readonly number[], p: Ramp | number, rim: number): void {
    if (typeof p === 'number') this.s.fill(o, grade(p));
    else if (rim < 1.1) this.s.carve(o, tonesFrom(p), { as: 'ridge', lift: 0.4, top: 5 });
    else this.s.carve(o, tonesFrom(p), { as: 'round', rim, top: 5 });
  }

  override limb(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    r0: number,
    r1: number,
    p: Ramp | number,
  ): void {
    const a = Math.atan2(y1 - y0, x1 - x0);
    const o: number[] = [];
    const cap = (x: number, y: number, r: number, from: number): void => {
      const n = r < 1 ? 3 : 7;
      for (let i = 0; i <= n; i++) {
        const q = from + (i / n) * Math.PI;
        // Shapes of a `Pix` are as wide as their radius and the pixel in their middle.
        o.push(x + 0.5 + Math.cos(q) * (r + 0.2), y + 0.5 + Math.sin(q) * (r + 0.2));
      }
    };
    cap(x0, y0, r0, a + Math.PI / 2);
    cap(x1, y1, r1, a - Math.PI / 2);
    this.form(o, p, Math.max(r0, r1) * 0.8);
  }

  override ellipse(cx: number, cy: number, rx: number, ry: number, p: Ramp | number): void {
    const o: number[] = [];
    const n = Math.max(8, Math.ceil(Math.max(rx, ry) * 4));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      o.push(cx + 0.5 + Math.cos(a) * (rx + 0.2), cy + 0.5 + Math.sin(a) * (ry + 0.2));
    }
    this.form(o, p, Math.min(rx, ry) * 0.8);
  }

  override poly(pts: readonly (readonly [number, number])[], p: Ramp | number): void {
    const o = pts.flatMap(([x, y]) => [x + 0.5, y + 0.5]);
    if (typeof p === 'number') this.s.fill(o, grade(p));
    else this.s.carve(o, tonesFrom(p), { rim: 1.1, top: 5, fall: [0, 1, 0.1], lift: 0.5 });
  }

  override ring(cx: number, cy: number, rx: number, ry: number, c: number, light: number): void {
    const [low, high] = [grade(c), grade(light)];
    const n = Math.ceil((rx + ry) * 3);
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * TAU, ((i + 1) / n) * TAU];
      const o: number[] = [];
      for (const [q, k] of [
        [a, 0],
        [b, 0],
        [b, 1],
        [a, 1],
      ])
        o.push(
          cx + 0.5 + Math.cos(q) * (rx + 0.3 - k),
          cy + 0.5 + Math.sin(q) * Math.max(0, ry + 0.3 - k),
        );
      this.s.fill(o, Math.sin(a) > 0.1 ? low : high);
    }
  }
}
