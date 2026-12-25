/**
 * Pictures that take long are made by helpers in the background, so that the game never stops
 * for one. What they need is only its name: they know how to draw everything.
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

export interface Answer {
  /** A sheet of a place. */
  img?: ImageBitmap;
  /** A frame of a figure. */
  cut?: Cutout;
}

export interface Job {
  key: string;
  /** What to draw, in words that the helpers in `painter.ts` understand. */
  order: readonly unknown[];
  done(answer: Answer): void;
}

/** One core stays free for the game, and one for whatever shows it. */
const HELPERS = Math.max(1, Math.min(2, (globalThis.navigator?.hardwareConcurrency ?? 4) - 2));
let helpers: { worker: Worker; job: Job | null }[] | null = null;
let queue: Job[] = [];
const known = new Set<string>();

/** Whether there are helpers at all. Without them, callers draw for themselves. */
export function helped(): boolean {
  if (!helpers) hire();
  return helpers!.length > 0;
}

function hire(): void {
  helpers = [];
  if (typeof Worker === 'undefined') return;
  for (let i = 0; i < HELPERS; i++) {
    const worker = new Worker(new URL('./painter.ts', import.meta.url), { type: 'module' });
    const helper: { worker: Worker; job: Job | null } = { worker, job: null };
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      const { job } = helper;
      helper.job = null;
      if (job) {
        known.delete(job.key);
        job.done(data);
      }
      hand();
    };
    worker.onerror = () => {
      helpers = [];
      queue = [];
      known.clear();
    };
    helpers.push(helper);
  }
}

function hand(): void {
  for (const h of helpers ?? []) {
    if (h.job) continue;
    const job = queue.shift();
    if (!job) return;
    h.job = job;
    h.worker.postMessage(job.order);
  }
}

/** Puts pictures in line. Those asked for `first` go before all that wait. */
export function ask(jobs: readonly Job[], first = false): void {
  if (!helped()) return;
  const keys = new Set(jobs.map((j) => j.key));
  if (first) {
    // What already waits only moves up.
    queue = queue.filter((j) => !keys.has(j.key) || !known.delete(j.key));
  }
  const fresh = jobs.filter((j) => !known.has(j.key));
  for (const j of fresh) known.add(j.key);
  queue = first ? [...fresh, ...queue] : [...queue, ...fresh];
  hand();
}

/** How many pictures are still to come. */
export const waiting = (): number => known.size;
