/**
 * Cloth and hair as a chain of short lengths. Each one turns toward where its weight, the air it is
 * dragged through and the way it was cut would have it, and the farther from the root, the later it
 * gets there. It cannot stretch or tangle. This is only ever looked at: no fight depends on it.
 */
export interface ChainSpec {
  beads: number;
  length: number;
  /** How strongly it hangs. */
  weight: number;
  /** How much of a run's speed pushes against it: a lot for hair, less for heavy cloth. */
  air: number;
  /** How firmly it keeps to the way it was cut, at its root and at its end, next to its weight. */
  stiff: readonly [number, number];
  /** Swings in a second, at the root and at the end. */
  pace: readonly [number, number];
  /** Degrees that the breeze moves its end by. */
  breeze: number;
}

/** Seconds that each step of the cloth takes. */
const STEP = 1 / 120;
/** Farther than this in one picture is a jump through a door, not a movement. */
const LEAP = 60;
/** Most that one length may turn away from the one before, in radians. */
const BEND = 0.62;
/** Below 1, cloth swings past where it is going and comes back. */
const CALM = 0.62;
/** Seconds that the speed of whoever wears it takes to reach the cloth. */
const FEEL = 0.035;

const wrap = (a: number): number => {
  const q = (a + Math.PI) % (Math.PI * 2);
  return (q < 0 ? q + Math.PI * 2 : q) - Math.PI;
};

export class Chain {
  readonly x: Float64Array;
  readonly y: Float64Array;
  /** Direction of each length: 0 is down, a quarter turn is to the right. */
  private readonly a: Float64Array;
  private readonly w: Float64Array;
  private readonly seg: number;
  private left = 0;
  private t: number;
  private fresh = true;
  private vx = 0;
  private vy = 0;

  constructor(
    readonly spec: ChainSpec,
    seed = 0,
  ) {
    const n = spec.beads;
    this.x = new Float64Array(n);
    this.y = new Float64Array(n);
    this.a = new Float64Array(n);
    this.w = new Float64Array(n);
    this.seg = spec.length / (n - 1);
    this.t = seed * 1.7;
  }

  /**
   * Moves on by some seconds with its root at (x, y). `deg` is the way it was cut to fall, 0 for
   * straight down, and `floor` the ground that it cannot pass.
   */
  move(dt: number, x: number, y: number, deg: number, floor = Infinity): void {
    const cut = (deg * Math.PI) / 180;
    if (this.fresh) {
      this.a.fill(cut * 0.6);
      this.fresh = false;
    } else if (dt > 0) {
      const [dx, dy] = [x - this.x[0], y - this.y[0]];
      const leapt = Math.hypot(dx, dy) > LEAP;
      const k = 1 - Math.exp(-dt / FEEL);
      this.vx += ((leapt ? 0 : dx / dt) - this.vx) * k;
      this.vy += ((leapt ? 0 : dy / dt) - this.vy) * k;
      this.left = Math.min(this.left + dt, STEP * 12);
      for (; this.left >= STEP; this.left -= STEP) this.turn(cut);
    }
    this.x[0] = x;
    this.y[0] = y;
    for (let i = 1; i < this.x.length; i++) {
      this.x[i] = this.x[i - 1] + Math.sin(this.a[i]) * this.seg;
      this.y[i] = Math.min(floor, this.y[i - 1] + Math.cos(this.a[i]) * this.seg);
    }
  }

  private turn(cut: number): void {
    const { spec, a, w } = this;
    const n = a.length;
    this.t += STEP;
    const speed = Math.hypot(this.vx, this.vy);
    // Cloth in fast air flutters quicker and wider.
    const gale = Math.min(1, speed / 260);
    for (let i = 1; i < n; i++) {
      const v = (i - 1) / Math.max(1, n - 2);
      const firm = spec.weight * (spec.stiff[0] + (spec.stiff[1] - spec.stiff[0]) * v);
      const fx = Math.sin(cut) * firm - this.vx * spec.air;
      const fy = Math.cos(cut) * firm + spec.weight - this.vy * spec.air;
      const pull = Math.min(2.6, Math.max(0.7, Math.hypot(fx, fy) / spec.weight));
      const wave =
        ((spec.breeze * Math.PI) / 180) *
        (0.35 + 0.65 * v) *
        (Math.sin(this.t * (2.1 + gale * 9) - i * 0.85) +
          0.45 * Math.sin(this.t * (3.7 + gale * 14) - i * 1.4 + 1)) *
        (0.7 + gale * 0.9);
      const want = Math.atan2(fx, fy) + wave;
      const f = Math.PI * 2 * (spec.pace[0] + (spec.pace[1] - spec.pace[0]) * v) * Math.sqrt(pull);
      w[i] += (wrap(want - a[i]) * f * f - w[i] * 2 * CALM * f) * STEP;
      a[i] += w[i] * STEP;
      if (i === 1) continue;
      const off = wrap(a[i] - a[i - 1]);
      if (Math.abs(off) > BEND) {
        a[i] = a[i - 1] + Math.sign(off) * BEND;
        w[i] = w[i - 1];
      }
    }
  }
}
