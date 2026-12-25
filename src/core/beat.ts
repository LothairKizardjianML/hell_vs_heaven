/**
 * Steps the game has taken, and how far time has gone on toward the next one. Screens may show more
 * pictures than the game takes steps, and this says where between two steps a picture lies.
 */
export const beat = { n: 0, part: 1 };

/** Longest wait between two steps that still counts as slow motion rather than a pause. */
const SLOWEST = 4;

/** Where a picture lies between the last two steps of whoever keeps this. */
export class Between {
  private at = -Infinity;
  private span = 1;

  /** Call at each step. */
  step(): void {
    const wait = beat.n - this.at;
    this.span = wait > 0 && wait <= SLOWEST ? wait : 1;
    this.at = beat.n;
  }

  /** From 0, the step before the last, to 1, the last one. */
  get k(): number {
    return Math.max(0, Math.min(1, (beat.n - this.at + beat.part) / this.span));
  }
}

interface Spot {
  x: number;
  y: number;
}
/** Farther than this in one step is a leap, which has nothing in between. */
const LEAP = 48;

/** Shows things on their way from one step to the next, and leaves them as they were. */
export class Glide {
  private readonly seen = new WeakMap<Spot, { from: Spot; to: Spot }>();
  private list: readonly Spot[] = [];

  /** Call at the end of each step with everything that moves. */
  mark(list: readonly Spot[]): void {
    this.list = list;
    for (const b of list) {
      const to = { x: b.x, y: b.y };
      const was = this.seen.get(b)?.to;
      const near = was && Math.hypot(was.x - to.x, was.y - to.y) < LEAP;
      this.seen.set(b, { from: near ? was : to, to });
    }
  }

  show(k: number, draw: () => void): void {
    if (k >= 1) return draw();
    const kept = this.list.map(({ x, y }) => ({ x, y }));
    for (const b of this.list) {
      const { from, to } = this.seen.get(b)!;
      b.x += (from.x - to.x) * (1 - k);
      b.y += (from.y - to.y) * (1 - k);
    }
    try {
      draw();
    } finally {
      this.list.forEach((b, i) => Object.assign(b, kept[i]));
    }
  }
}
