import { css, type G } from './brush';

type Pt = [number, number];

/** A length of cloth or hair laid along a chain, `wide` at each point from its root to its end. */
export class Ribbon {
  private readonly c: Pt[] = [];
  private readonly n: Pt[] = [];

  constructor(
    readonly g: G,
    x: ArrayLike<number>,
    y: ArrayLike<number>,
    /** 1 when the front is to the right. */
    readonly facing: number,
    private readonly wide: (v: number) => number,
    /** Seconds, for the ripples that run through it. */
    readonly time: number,
    private readonly ripple = 0,
    /** Height of the ground, which cloth lies on and does not sink into. */
    private readonly floor = Infinity,
  ) {
    const beads = x.length;
    const fine = 3;
    const at = (i: number): number => Math.max(0, Math.min(beads - 1, i));
    for (let i = 0; i < beads - 1; i++)
      for (let s = 0; s < fine; s++) this.c.push(this.between(x, y, at, i, s / fine));
    this.c.push([x[beads - 1], y[beads - 1]]);
    const m = this.c.length;
    for (let i = 0; i < m; i++) {
      const [a, b] = [this.c[Math.max(0, i - 1)], this.c[Math.min(m - 1, i + 1)]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      // Points to the front of whoever wears it.
      this.n.push([((b[1] - a[1]) / len) * facing, (-(b[0] - a[0]) / len) * facing]);
    }
  }

  private between(
    x: ArrayLike<number>,
    y: ArrayLike<number>,
    at: (i: number) => number,
    i: number,
    t: number,
  ): Pt {
    const f = (a: ArrayLike<number>): number => {
      const [p, q, r, s] = [a[at(i - 1)], a[i], a[at(i + 1)], a[at(i + 2)]];
      return q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));
    };
    return [f(x), f(y)];
  }

  /** A point on it: `u` runs from -1 at the back edge to 1 at the front, `v` from root to end. */
  at(u: number, along: number): Pt {
    const v = Math.max(0, Math.min(1, along));
    const m = this.c.length - 1;
    const q = v * m;
    const i = Math.min(m - 1, Math.floor(q));
    const k = q - i;
    const [a, b] = [this.c[i], this.c[i + 1]];
    const [na, nb] = [this.n[i], this.n[i + 1]];
    const nx = na[0] + (nb[0] - na[0]) * k;
    const ny = na[1] + (nb[1] - na[1]) * k;
    const sway = this.ripple * v * Math.sin(v * 5 - this.time * 4.6 + u * 1.9);
    const half = this.wide(v) * u + sway;
    return [
      a[0] + (b[0] - a[0]) * k + nx * half,
      Math.min(this.floor, a[1] + (b[1] - a[1]) * k + ny * half),
    ];
  }

  /** Lays the outline of a strip. Each end is a list of places, so that hems can be torn. */
  strip(u0: number, u1: number, hem: readonly (readonly [number, number])[], from = 0): void {
    const { g } = this;
    const steps = 9;
    const [first, last] = [hem[0][1], hem[hem.length - 1][1]];
    g.beginPath();
    for (let i = 0; i <= steps; i++) g.lineTo(...this.at(u0, from + ((first - from) * i) / steps));
    for (const [u, v] of hem) g.lineTo(...this.at(u, v));
    for (let i = steps; i >= 0; i--) g.lineTo(...this.at(u1, from + ((last - from) * i) / steps));
    g.closePath();
  }

  fill(color: number, alpha = 1): void {
    this.g.globalAlpha = alpha;
    this.g.fillStyle = css(color);
    this.g.fill();
    this.g.globalAlpha = 1;
  }

  /** Colour that gathers from one place along it to another. */
  wash(color: number, alpha: number, from: number, to: number): void {
    const w = this.g.createLinearGradient(...this.at(0, from), ...this.at(0, to));
    w.addColorStop(0, `${css(color)}00`);
    w.addColorStop(1, css(color));
    this.g.globalAlpha = alpha;
    this.g.fillStyle = w;
    this.g.fill();
    this.g.globalAlpha = 1;
  }

  ink(color: number, w: number): void {
    this.g.strokeStyle = css(color);
    this.g.lineWidth = w;
    this.g.lineJoin = 'round';
    this.g.stroke();
  }

  /** A line across or along it, through places on it. */
  line(o: readonly (readonly [number, number])[], color: number, w: number, alpha = 1): void {
    const { g } = this;
    g.globalAlpha = alpha;
    g.beginPath();
    for (const [u, v] of o) g.lineTo(...this.at(u, v));
    g.strokeStyle = css(color);
    g.lineWidth = w;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.stroke();
    g.globalAlpha = 1;
  }
}
