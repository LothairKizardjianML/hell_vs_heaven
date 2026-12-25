import {
  drawCharger,
  drawDigger,
  drawFlyer,
  drawHopper,
  drawMound,
  type BeastAnim,
} from './beasts';
import { ask, helped, type Answer } from './background';
import { clipNames, clipOf, cutBeast, type BeastId } from './bosses';
import { spriteOf } from './carve';
import { cutFrame, nameOf } from './cast';
import type { Body } from './heroes';
import { DENSITY, type Sprite } from './pixels';
import { ANIMS, ANIM_FRAMES, type AnimId } from './poses';
import type { Faction } from '../content/factions';

export { heroFor } from './cast';
export { LOOPING } from './poses';

const rigs = new WeakMap<Body, Map<string, Sprite>>();
const beasts = new Map<string, Sprite>();

/** A picture carved larger or smaller than life: its pixels stay as big as all others. */
const sized = (s: Sprite, size: number): Sprite =>
  size === 1 ? s : { img: s.img, ox: s.ox * size, oy: s.oy * size, k: DENSITY };

const framesOf = (look: Body): Map<string, Sprite> => {
  let frames = rigs.get(look);
  if (!frames) rigs.set(look, (frames = new Map()));
  return frames;
};

/** Which frame of an animation shows at `t`, from 0 to 1. */
function indexAt(anim: AnimId, t: number, loops: boolean): number {
  const n = ANIM_FRAMES[anim];
  return loops
    ? ((Math.floor(t * n) % n) + n) % n
    : Math.min(n - 1, Math.max(0, Math.round(t * (n - 1))));
}

/** One frame of a two-legged character, drawn at once if nobody has done so yet. */
export function rigFrame(look: Body, anim: AnimId, t: number, loops = false, size = 1): Sprite {
  const i = indexAt(anim, t, loops);
  const frames = framesOf(look);
  const key = `${anim}${i}|${size}`;
  let s = frames.get(key);
  if (!s) frames.set(key, (s = spriteOf(cutFrame(look, anim, i, size))));
  return s;
}

/**
 * One frame of a character larger than life, for menus. Such pictures take long, so they are made in
 * the background: null until the first one is there.
 */
export function portrait(look: Body, anim: AnimId, t: number, size: number): Sprite | null {
  if (!helped()) return rigFrame(look, anim, t, true, size);
  const frames = framesOf(look);
  const n = ANIM_FRAMES[anim];
  const i = indexAt(anim, t, true);
  if (!frames.has(`${anim}${n - 1}|${size}`)) prepare(look, [anim], true, size);
  // Until all are there, the last one that is stands still.
  for (let k = 0; k < n; k++) {
    const s = frames.get(`${anim}${(i - k + n) % n}|${size}`);
    if (s) return s;
  }
  return null;
}

function beast(key: string, make: () => Sprite): Sprite {
  let s = beasts.get(key);
  if (!s) beasts.set(key, (s = make()));
  return s;
}

const frame = (t: number, n: number): number => ((Math.floor(t * n) % n) + n) % n;

export function chargerFrame(f: Faction, anim: BeastAnim, t: number, size = 1): Sprite {
  const i = frame(t, 8);
  return beast(`c${f}${anim}${i}|${size}`, () => sized(drawCharger(f, anim, i / 8, size), size));
}

export function flyerFrame(f: Faction, anim: BeastAnim, t: number, size = 1): Sprite {
  const i = frame(t, 8);
  return beast(`f${f}${anim}${i}|${size}`, () => sized(drawFlyer(f, anim, i / 8, size), size));
}

export function hopperFrame(f: Faction, squash: number, t: number, size = 1): Sprite {
  const q = Math.round(squash * 3);
  const i = frame(t, 6);
  return beast(`h${f}${q}${i}|${size}`, () => sized(drawHopper(f, q / 3, i / 6, size), size));
}

export function diggerFrame(anim: BeastAnim, t: number, size = 1): Sprite {
  const i = frame(t, 8);
  return beast(`d${anim}${i}|${size}`, () => sized(drawDigger(anim, i / 8, size), size));
}

export const moundSprite = (wide: number): Sprite => beast(`m${wide}`, () => drawMound(wide));

/** Frames to draw ahead of time, a few at each step, where nobody helps. */
let ahead: (() => void)[] = [];

/** Has a character's animations drawn before they are needed. */
export function prepare(look: Body, anims: readonly AnimId[], first = false, size = 1): void {
  const frames = framesOf(look);
  const id = nameOf(look);
  const missing = anims.flatMap((anim) =>
    Array.from({ length: ANIM_FRAMES[anim] }, (_, i) => ({ anim, i, key: `${anim}${i}|${size}` })),
  );
  const todo = missing.filter(({ key }) => !frames.has(key));
  if (id && helped()) {
    const jobs = todo.map(({ anim, i, key }) => ({
      key: `${id.join()}|${key}`,
      order: ['frame', id, anim, i, size],
      done: ({ cut }: Answer) => void (frames.has(key) || frames.set(key, spriteOf(cut!))),
    }));
    ask(jobs, first);
    return;
  }
  const jobs = todo.map(({ anim, i, key }) => () => {
    if (!frames.has(key)) frames.set(key, spriteOf(cutFrame(look, anim, i, size)));
  });
  ahead = first ? [...jobs, ...ahead] : [...ahead, ...jobs];
}

/** Pictures of the great beasts. They are large, so only those of a few are kept. */
const lords = new Map<BeastId, Map<string, Sprite>>();

/** One picture of a great beast. `t` runs from 0 to 1, or round and round. */
export function lordFrame(id: BeastId, clip: string, t: number): Sprite {
  const { n, loops } = clipOf(id, clip);
  const i = loops
    ? ((Math.floor(t * n) % n) + n) % n
    : Math.min(n - 1, Math.max(0, Math.floor(t * n)));
  let frames = lords.get(id);
  if (!frames) lords.set(id, (frames = new Map()));
  let s = frames.get(clip + i);
  if (!s) frames.set(clip + i, (s = spriteOf(cutBeast(id, clip, i))));
  return s;
}

/** Has these beasts drawn before they are met, and lets go of all others. */
export function prepareLords(ids: readonly BeastId[]): void {
  for (const id of lords.keys()) if (!ids.includes(id)) lords.delete(id);
  for (const id of ids) {
    if (lords.has(id)) continue;
    const frames = new Map<string, Sprite>();
    lords.set(id, frames);
    const all = clipNames(id).flatMap((clip) =>
      Array.from({ length: clipOf(id, clip).n }, (_, i) => ({ clip, i })),
    );
    if (helped())
      ask(
        all.map(({ clip, i }) => ({
          key: `${id}|${clip}${i}`,
          order: ['beast', id, clip, i],
          done: ({ cut }) => void (frames.has(clip + i) || frames.set(clip + i, spriteOf(cut!))),
        })),
      );
    else
      ahead.push(
        ...all.map(({ clip, i }) => () => {
          if (!frames.has(clip + i)) frames.set(clip + i, spriteOf(cutBeast(id, clip, i)));
        }),
      );
  }
}

/** Has pieces painted before they are needed, where a worker cannot help. */
export function later(jobs: readonly (() => void)[]): void {
  ahead = [...jobs, ...ahead];
}

/** Draws waiting frames until `ms` milliseconds have gone by. */
export function drawAhead(ms: number): void {
  const end = performance.now() + ms;
  while (ahead.length > 0 && performance.now() < end) ahead.shift()!();
}

/** What a fighter does first and most. */
const URGENT: readonly AnimId[] = ['idle', 'run', 'jump', 'fall', 'dash', 'hurt', 'light1'];

/** Has every frame drawn that a fighter can need, so that none is made mid-fight. */
export function preloadHero(look: Body): void {
  const rest = (Object.keys(ANIMS) as AnimId[]).filter((id) => !URGENT.includes(id));
  prepare(look, [...URGENT, ...rest], true);
}
