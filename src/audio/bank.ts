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

/** Opens pieces one by one between frames, so that the first blow of a fight does not have to. */
const cold = new Set<Kept>();
let warming = false;
function warm(...list: Kept[]): void {
  for (const k of list) if (!k.open) cold.add(k);
  if (warming || !cold.size) return;
  warming = true;
  const next = (): void => {
    const [k] = cold;
    if (!k) {
      warming = false;
      return;
    }
    cold.delete(k);
    k.get();
    window.setTimeout(next, 25);
  };
  window.setTimeout(next, 25);
}

const takes = new Map<string, Kept[]>();
const notes = new Map<string, Map<number, Kept>>();
const halls = new Map<string, Kept>();
const asked = new Set<string>();
const hurried = new Set<string>();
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
    if (hurried.has(p.id)) warm(kept);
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

/**
 * Starts making everything but the instruments, since the music is recorded. Call it once, as early as
 * possible.
 */
export function openBank(): void {
  if (!canHear() || asked.size > 0) return;
  queue = orders().filter((o) => o.kind !== 'note');
  for (const o of queue) asked.add(o.id);
  work();
}

/**
 * Moves what is needed right now to the front: everything whose name starts with one of these. Only what
 * every fight needs stays before it. An instrument is only made once a piece is played from the score.
 */
export function hurry(kind: Order['kind'], heads: readonly string[]): void {
  if (kind === 'sound')
    for (const [id, list] of takes) if (heads.some((h) => id.startsWith(h))) warm(...list);
  if (kind === 'note' && canHear() && heads.some((h) => !asked.has(`note ${h}`))) {
    const more = orders().filter(
      (o) => o.kind === kind && !asked.has(`note ${o.id}`) && heads.some((h) => o.id.startsWith(h)),
    );
    for (const o of more) asked.add(`note ${o.id}`);
    queue.push(...more.map((o) => ({ ...o, core: false })));
    if (more.length) work();
  }
  if (!queue.length) return;
  const now = queue.filter(
    (o) => !o.core && o.kind === kind && heads.some((h) => o.id.startsWith(h)),
  );
  if (!now.length) return;
  for (const o of now) hurried.add(o.id);
  const rest = queue.filter((o) => !now.includes(o));
  const at = rest.findIndex((o) => !o.core);
  if (at < 0) queue = [...rest, ...now];
  else queue = [...rest.slice(0, at), ...now, ...rest.slice(at)];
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
