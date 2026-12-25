import type { Tones } from '../art/carve';
import { mix } from '../art/pixels';

export type G = CanvasRenderingContext2D;

/** A colour as the canvas wants it. */
export const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** A colour of a ramp, or one between two of them. */
export function toned(t: Tones, i: number): number {
  const v = Math.max(0, Math.min(5, i));
  const lo = Math.floor(v);
  return v === lo ? t[lo] : mix(t[lo], t[lo + 1], v - lo);
}

interface Knot {
  x: number;
  y: number;
  sharp: boolean;
}

/**
 * An outline is written as points, "0,0 3,1 !5,6 2,4". A soft curve runs through all of them and
 * breaks where a point is marked with "!".
 */
export type Line = string;

const read = (o: Line): Knot[] =>
  o
    .trim()
    .split(/\s+/)
    .map((word) => {
      const sharp = word[0] === '!';
      const [x, y] = (sharp ? word.slice(1) : word).split(',').map(Number);
      return { x, y, sharp };
    });

/** The way the curve heads as it goes through a point. */
function heading(a: Knot | undefined, b: Knot, c: Knot | undefined): [number, number] {
  if (b.sharp || !a || !c) return [0, 0];
  const dx = c.x - a.x;
  const dy = c.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return [dx / len, dy / len];
}

function trace(k: readonly Knot[], closed: boolean): Path2D {
  const p = new Path2D();
  const n = k.length;
  const at = (i: number): Knot | undefined => (closed ? k[(i + n) % n] : k[i]);
  p.moveTo(k[0].x, k[0].y);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i)!;
    const b = at(i + 1)!;
    const third = Math.hypot(b.x - a.x, b.y - a.y) * 0.36;
    const [ax, ay] = heading(at(i - 1), a, b);
    const [bx, by] = heading(a, b, at(i + 2));
    // A corner looks straight at where the curve goes next.
    const out = ax || ay ? [a.x + ax * third, a.y + ay * third] : [a.x, a.y];
    const into = bx || by ? [b.x - bx * third, b.y - by * third] : [b.x, b.y];
    p.bezierCurveTo(out[0], out[1], into[0], into[1], b.x, b.y);
  }
  if (closed) p.closePath();
  return p;
}

const knots = new Map<Line, Knot[]>();
const knotsOf = (o: Line): Knot[] => {
  let k = knots.get(o);
  if (!k) knots.set(o, (k = read(o)));
  return k;
};
const paths = new Map<Line, Path2D>();
const pathOf = (o: Line): Path2D => {
  let p = paths.get(o);
  if (!p) paths.set(o, (p = trace(knotsOf(o), true)));
  return p;
};

/** Points along an open curve, close enough to each other to look round. */
export function along(o: Line, steps = 8): [number, number][] {
  const k = knotsOf(o);
  const out: [number, number][] = [[k[0].x, k[0].y]];
  for (let i = 0; i < k.length - 1; i++) {
    const [a, b] = [k[i], k[i + 1]];
    const third = Math.hypot(b.x - a.x, b.y - a.y);
    const [ax, ay] = heading(k[i - 1], a, b);
    const [bx, by] = heading(a, b, k[i + 2]);
    const [mx, my] = ax || ay ? [ax * third, ay * third] : [b.x - a.x, b.y - a.y];
    const [nx, ny] = bx || by ? [bx * third, by * third] : [b.x - a.x, b.y - a.y];
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2];
      out.push([
        h[0] * a.x + h[1] * mx + h[2] * b.x + h[3] * nx,
        h[0] * a.y + h[1] * my + h[2] * b.y + h[3] * ny,
      ]);
    }
  }
  return out;
}

export interface Form {
  /** Width of the line around it. 0 leaves it out. */
  ink?: number;
  /** How far the shadow reaches in from the edge that light does not see. */
  shade?: number;
  /** The same for the light on the other edge. */
  glint?: number;
  /** Moves all tones up or down the ramp. */
  lift?: number;
  /** Colour and width of the light that comes from behind. */
  rim?: readonly [number, number];
}

/** Layers that a soft shadow is built from. */
const SOFT = 6;
/** Light comes from above and a little from the front. */
const LIGHT = [0.5, -0.87] as const;

/**
 * Paints shapes the way old masters laid in armour: a dark ground, soft shadow that gathers at the
 * edge turned from the light, and one thin line of light on the other.
 */
export class Brush {
  constructor(
    readonly g: G,
    /** The light that falls on the back of the figure. */
    readonly back: readonly [number, number] = [0x000000, 0],
  ) {}

  /** Draws in a frame moved to a point, turned clockwise by some degrees, and stretched. */
  at(x: number, y: number, deg: number, draw: () => void, sx = 1, sy = sx): void {
    const { g } = this;
    g.save();
    g.translate(x, y);
    g.rotate((deg * Math.PI) / 180);
    g.scale(sx, sy);
    draw();
    g.restore();
  }

  form(o: Line, t: Tones, f: Form = {}): void {
    const { ink = 0.07, shade = 0.8, glint = 0.3, lift = 0, rim = this.back } = f;
    const { g } = this;
    const p = pathOf(o);
    const tone = (i: number): number => toned(t, i + lift);
    const k = knotsOf(o);
    const reach = k.map((q) => q.x * LIGHT[0] + q.y * LIGHT[1]);
    const [lo, hi] = [Math.min(...reach), Math.max(...reach)];
    const [cx, cy] = [
      k.reduce((s, q) => s + q.x, 0) / k.length,
      k.reduce((s, q) => s + q.y, 0) / k.length,
    ];
    const mid = cx * LIGHT[0] + cy * LIGHT[1];
    const end = (v: number): [number, number] => [
      cx + LIGHT[0] * (v - mid),
      cy + LIGHT[1] * (v - mid),
    ];
    const wash = g.createLinearGradient(...end(hi), ...end(lo));
    wash.addColorStop(0, css(tone(3.2)));
    wash.addColorStop(0.4, css(tone(2.6)));
    wash.addColorStop(1, css(tone(1.7)));
    g.save();
    g.fillStyle = wash;
    g.fill(p);
    g.clip(p);
    // Shadow thickens toward the edge in thin layers, the way oil does.
    if (shade)
      for (let i = SOFT; i > 0; i--) {
        const r = (shade * 1.7 * i) / SOFT;
        this.beyond(p, LIGHT[0] * r, LIGHT[1] * r, tone(0.7), 0.2);
      }
    if (glint) {
      for (let i = SOFT; i > 0; i--) {
        const r = (glint * 2.6 * i) / SOFT;
        this.beyond(p, -LIGHT[0] * r, -LIGHT[1] * r, tone(3.9), 0.13);
      }
      this.beyond(p, -LIGHT[0] * glint * 0.42, -LIGHT[1] * glint * 0.42, tone(4.6), 0.7);
    }
    if (rim[1] > 0) {
      this.beyond(p, 0.5, 0, rim[0], rim[1] * 0.3);
      this.beyond(p, 0.2, -0.02, rim[0], rim[1]);
    }
    g.restore();
    if (ink) this.contour(p, t[0], ink);
  }

  /** Fills an outline with one colour, or a wash between two from top to bottom. */
  flat(o: Line, color: number, alpha = 1): void {
    const { g } = this;
    g.globalAlpha = alpha;
    g.fillStyle = css(color);
    g.fill(pathOf(o));
    g.globalAlpha = 1;
  }

  /** Whatever is drawn inside stays within an outline. */
  within(o: Line, draw: () => void): void {
    this.g.save();
    this.g.clip(pathOf(o));
    draw();
    this.g.restore();
  }

  /** A stroke of the pen: thin where it starts and ends, `w` wide in between. */
  stroke(o: Line, color: number, w: number, alpha = 1, blunt = 0): void {
    const pts = along(o);
    const n = pts.length - 1;
    const { g } = this;
    g.globalAlpha = alpha;
    g.fillStyle = css(color);
    g.beginPath();
    const side = (i: number, s: number): [number, number] => {
      const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(n, i + 1)]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const v = i / n;
      const half = (w / 2) * Math.max(blunt, Math.sin(Math.PI * (0.06 + v * 0.9)) ** 0.7) * s;
      return [pts[i][0] - ((b[1] - a[1]) / len) * half, pts[i][1] + ((b[0] - a[0]) / len) * half];
    };
    for (let i = 0; i <= n; i++) g.lineTo(...side(i, 1));
    for (let i = n; i >= 0; i--) g.lineTo(...side(i, -1));
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
  }

  /** A strip of metal with a line of ink on both sides, and light along it. */
  trim(o: Line, t: Tones, w: number): void {
    this.stroke(o, t[0], w + 0.14, 0.9, 0.8);
    this.stroke(o, t[2], w, 1, 0.75);
    this.stroke(o, t[4], w * 0.42, 0.85);
  }

  /** Fine lines cut into metal: a dark one with light caught on its lower lip. */
  engrave(o: Line, t: Tones, w = 0.16): void {
    this.at(0.05, 0.12, 0, () => this.stroke(o, t[4], w, 0.55));
    this.stroke(o, t[0], w, 0.85);
  }

  /** Darkness or colour that gathers toward one side of an outline. */
  veil(
    o: Line,
    color: number,
    alpha: number,
    from: readonly [number, number],
    to: readonly [number, number],
  ): void {
    const { g } = this;
    const w = g.createLinearGradient(...from, ...to);
    w.addColorStop(0, `${css(color)}00`);
    w.addColorStop(1, css(color));
    this.within(o, () => {
      g.globalAlpha = alpha;
      g.fillStyle = w;
      g.fillRect(-60, -60, 120, 120);
      g.globalAlpha = 1;
    });
  }

  /** A round stone in its setting. */
  gem(x: number, y: number, r: number, t: Tones, setting?: Tones): void {
    const { g } = this;
    const disc = (cx: number, cy: number, q: number, c: number, a = 1): void => {
      g.globalAlpha = a;
      g.fillStyle = css(c);
      g.beginPath();
      g.arc(cx, cy, q, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    };
    if (setting) {
      disc(x, y, r * 1.62, setting[0]);
      disc(x, y, r * 1.4, setting[3]);
      disc(x + r * 0.18, y - r * 0.3, r * 1.1, setting[4]);
    }
    disc(x, y, r, t[0]);
    disc(x, y, r * 0.86, t[2]);
    disc(x + r * 0.1, y + r * 0.18, r * 0.6, t[4], 0.9);
    disc(x + r * 0.28, y - r * 0.34, r * 0.24, 0xffffff, 0.95);
  }

  /** A soft light on whatever is painted already. It does not reach past its edges. */
  glow(x: number, y: number, r: number, color: number, alpha: number): void {
    const { g } = this;
    const w = g.createRadialGradient(x, y, 0, x, y, r);
    const hex = css(color);
    w.addColorStop(0, `${hex}ff`);
    w.addColorStop(0.35, `${hex}80`);
    w.addColorStop(1, `${hex}00`);
    g.save();
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = alpha;
    g.fillStyle = w;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.restore();
  }

  /** Scratches, soot and dents, scattered over whatever is painted already. */
  wear(
    box: readonly [number, number, number, number],
    seed: number,
    n: number,
    dark: number,
    light: number,
  ): void {
    const { g } = this;
    let q = (seed * 7919 + 13) % 2147483647;
    const roll = (): number => (q = (q * 48271) % 2147483647) / 2147483647;
    const [x0, y0, x1, y1] = box;
    g.save();
    g.globalCompositeOperation = 'source-atop';
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = x0 + (x1 - x0) * roll();
      const y = y0 + (y1 - y0) * roll();
      const cut = roll() < 0.4;
      const a = cut ? roll() * 1.2 - 0.9 : Math.PI / 2 + (roll() - 0.5) * 0.9;
      const l = cut ? 0.3 + roll() * 0.9 : 0.6 + roll() * 1.8;
      g.globalAlpha = cut ? 0.12 + roll() * 0.22 : 0.06 + roll() * 0.12;
      g.strokeStyle = css(cut && roll() < 0.6 ? light : dark);
      g.lineWidth = cut ? 0.05 : 0.3 + roll() * 0.7;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    g.restore();
  }

  /** Colours what lies inside the clip but outside the outline once it is moved. */
  private beyond(p: Path2D, dx: number, dy: number, color: number, alpha: number): void {
    const { g } = this;
    const q = new Path2D();
    q.rect(-200, -200, 400, 400);
    q.addPath(p, new DOMMatrix([1, 0, 0, 1, dx, dy]));
    g.globalAlpha = alpha;
    g.fillStyle = css(color);
    g.fill(q, 'evenodd');
    g.globalAlpha = 1;
  }

  private contour(p: Path2D, color: number, w: number): void {
    const { g } = this;
    g.strokeStyle = css(color);
    g.lineWidth = w;
    g.lineJoin = 'round';
    g.stroke(p);
  }
}
