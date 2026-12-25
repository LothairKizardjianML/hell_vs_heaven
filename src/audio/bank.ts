import { forge, orders, type Order, type Piece } from './forge';
import { SOUNDS } from './sounds';
import { unpack, type Take } from './synth/recipe';

/**
 * Holds every finished sound. Workers make them from the moment the page opens, which takes some
 * seconds. Until a sound is there it is silent, and nothing waits for it.
 */

/** One piece, kept small. The browser's own copy is only made when it is first played. */
class Kept {
  private buffer: AudioBuffer | null = null;
  usedAt = 0;

  constructor(private readonly sides: readonly Take[]) {}

  get bytes(): number {
    return this.sides.reduce((n, s) => n + s.data.byteLength, 0);
  }
  get open(): number {
    return this.buffer ? this.bytes * 2 : 0;
  }

  get(): AudioBuffer {
    this.usedAt = performance.now();
    if (this.buffer) return this.buffer;
    const [first] = this.sides;
    const b = new AudioBuffer({
      length: first.data.length,
      numberOfChannels: this.sides.length,
      sampleRate: first.rate,
    });
    this.sides.forEach((s, i) => b.copyToChannel(unpack(s) as Float32Array<ArrayBuffer>, i));
    opened += this.bytes * 2;
    this.buffer = b;
    if (opened > MOST_OPEN) tidy();
    return b;
  }
  drop(): void {
    opened -= this.open;
    this.buffer = null;
  }
}

/** Bytes of ready-made copies to keep at hand. Those unused for longest go first. */
const MOST_OPEN = 48e6;
let opened = 0;
const all: Kept[] = [];
function tidy(): void {
  const old = all.filter((k) => k.open > 0).sort((a, b) => a.usedAt - b.usedAt);
  for (const k of old) {
    if (opened < MOST_OPEN * 0.75) return;
    k.drop();
  }
}

const takes = new Map<string, Kept[]>();
const notes = new Map<string, Map<number, Kept>>();
const halls = new Map<string, Kept>();
const asked = new Set<string>();
let queue: Order[] = [];
let busy = 0;
const listeners = new Set<() => void>();

const canHear = (): boolean => typeof AudioBuffer !== 'undefined';
const tell = (): void => {
  for (const f of listeners) f();
};

function store(p: Piece): void {
  const kept = new Kept(p.sides);
  all.push(kept);
  if (p.kind === 'hall') halls.set(p.id, kept);
  else if (p.kind === 'note') {
    const known = notes.get(p.id);
    if (known) known.set(p.n, kept);
    else notes.set(p.id, new Map([[p.n, kept]]));
  } else {
    const known = takes.get(p.id);
    if (known) known.push(kept);
    else takes.set(p.id, [kept]);
  }
  tell();
}

/** Somebody who takes one order after another. */
interface Smith {
  start(order: Order): void;
  leave(): void;
  idle: boolean;
}
let smiths: Smith[] = [];

/** Without workers, one piece is made in every pause that the page takes. */
function byHand(): Smith {
  const me: Smith = {
    idle: true,
    leave: () => undefined,
    start(order) {
      const pieces = forge(order);
      const more = (): void => {
        const { value, done } = pieces.next();
        if (done) return finished(me);
        store(value);
        window.setTimeout(more, 40);
      };
      window.setTimeout(more, 40);
    },
  };
  return me;
}

function hire(): Smith {
  let current: Order | null = null;
  let worker: Worker;
  try {
    worker = new Worker(new URL('./forge.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return byHand();
  }
  const me: Smith = {
    idle: true,
    leave: () => worker.terminate(),
    start(order) {
      current = order;
      worker.postMessage(order);
    },
  };
  worker.onmessage = (e: MessageEvent<Piece | null>) => {
    if (e.data) store(e.data);
    else finished(me);
  };
  worker.onerror = () => {
    // A worker that cannot run is replaced by hand, once.
    worker.terminate();
    if (!smiths.includes(me)) return;
    smiths = smiths.filter((s) => s !== me);
    if (current) queue.unshift(current);
    busy--;
    if (!smiths.length) smiths.push(byHand());
    share();
  };
  return me;
}

function finished(s: Smith): void {
  s.idle = true;
  busy--;
  share();
}

/** Gives orders to whoever has nothing to do, and sends everybody home when there are none left. */
function share(): void {
  for (const s of smiths) {
    if (!s.idle) continue;
    const next = queue.shift();
    if (!next) break;
    s.idle = false;
    busy++;
    s.start(next);
  }
  if (busy > 0) return;
  for (const s of smiths) s.leave();
  smiths = [];
  tell();
}

function work(): void {
  if (!smiths.length) {
    // On a small machine a single worker leaves more room for the game.
    const cores = navigator.hardwareConcurrency ?? 4;
    const hands = Math.min(queue.length, cores < 4 ? 1 : cores < 8 ? 2 : 3);
    smiths = Array.from({ length: hands }, hire);
  }
  share();
}

/** Starts making everything. Call it once, as early as possible. */
export function openBank(): void {
  if (!canHear() || asked.size > 0) return;
  queue = orders();
  for (const o of queue) asked.add(o.id);
  work();
}

/** Moves what is needed right now to the front. */
export function hurry(kind: Order['kind'], ids: readonly string[]): void {
  const now = queue.filter((o) => o.kind === kind && ids.includes(o.id));
  if (!now.length || now.every((o, i) => queue[i] === o)) return;
  queue = [...now, ...queue.filter((o) => !now.includes(o))];
}

/** How many takes of a sound are ready. Spare sounds are made when somebody first asks for them. */
export function takesOf(id: string): number {
  const found = takes.get(id);
  if (!found && !asked.has(id) && id in SOUNDS && canHear()) {
    asked.add(id);
    queue.unshift({ kind: 'sound', id });
    work();
  }
  return found?.length ?? 0;
}
export const takeOf = (id: string, n: number): AudioBuffer => takes.get(id)![n].get();

/** The pitches of an instrument that are ready. */
export const pitchesOf = (id: string): ReadonlyMap<number, { get(): AudioBuffer }> | undefined =>
  notes.get(id);
export const hallOf = (id: string): AudioBuffer | undefined => halls.get(id)?.get();

/** How far the bank is, and what it weighs in bytes. */
export function bankState(): { made: number; busy: boolean; bytes: number; opened: number } {
  const bytes = all.reduce((n, k) => n + k.bytes, 0);
  return { made: all.length, busy: busy > 0, bytes, opened };
}

/** Runs `f` whenever a piece is finished. Returns a way to stop. */
export function onMade(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
